package main

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
)

const demoCertificateCode = "EF-2026-A2B3C4D5"

func seedDemoOperations(ctx context.Context, tx pgx.Tx) (bool, string, error) {
	var exists bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM class_sessions WHERE title = $1)`, "React Components Workshop").Scan(&exists); err != nil {
		return false, "", err
	}
	if exists {
		var code string
		_ = tx.QueryRow(ctx, `SELECT verification_code FROM certificates WHERE verification_code = $1`, demoCertificateCode).Scan(&code)
		if code == "" {
			_ = tx.QueryRow(ctx, `SELECT verification_code FROM certificates WHERE status = 'issued' ORDER BY issued_at DESC LIMIT 1`).Scan(&code)
		}
		return false, code, nil
	}

	ids := map[string]string{}
	for _, email := range []string{"admin@eduflow.dev", "instructor@eduflow.dev", "mentor@eduflow.dev", "tracker@eduflow.dev", "student@eduflow.dev"} {
		var id string
		if err := tx.QueryRow(ctx, `SELECT id FROM users WHERE email = $1`, email).Scan(&id); err != nil {
			return false, "", fmt.Errorf("demo user %s missing: %w", email, err)
		}
		ids[email] = id
	}
	admin, instructor, student := ids["admin@eduflow.dev"], ids["instructor@eduflow.dev"], ids["student@eduflow.dev"]
	mentor, tracker := ids["mentor@eduflow.dev"], ids["tracker@eduflow.dev"]

	var reactCourseID, reactTitle string
	if err := tx.QueryRow(ctx, `SELECT id, title FROM courses WHERE title = $1`, "React Fundamentals").Scan(&reactCourseID, &reactTitle); err != nil {
		return false, "", fmt.Errorf("react course missing: %w", err)
	}
	var goCourseID string
	if err := tx.QueryRow(ctx, `SELECT id FROM courses WHERE title = $1`, "Go Backend Basics").Scan(&goCourseID); err != nil {
		return false, "", fmt.Errorf("go course missing: %w", err)
	}

	now := time.Now().UTC()
	past1Start := now.Add(-7 * 24 * time.Hour).Truncate(time.Hour).Add(10 * time.Hour)
	past1End := past1Start.Add(2 * time.Hour)
	past2Start := now.Add(-3 * 24 * time.Hour).Truncate(time.Hour).Add(14 * time.Hour)
	past2End := past2Start.Add(90 * time.Minute)
	upcoming1Start := now.Add(24 * time.Hour).Truncate(time.Hour).Add(10 * time.Hour)
	upcoming1End := upcoming1Start.Add(2 * time.Hour)
	upcoming2Start := now.Add(3 * 24 * time.Hour).Truncate(time.Hour).Add(12 * time.Hour)
	upcoming2End := upcoming2Start.Add(90 * time.Minute)

	type sess struct {
		title, typ, loc string
		start, end      time.Time
		courseID        string
	}
	sessions := []sess{
		{"React Components Workshop", "workshop", "Room 301", past1Start, past1End, reactCourseID},
		{"Go Concurrency Lab", "lab", "Lab 102", past2Start, past2End, goCourseID},
		{"React State Patterns", "lecture", "Room 301", upcoming1Start, upcoming1End, reactCourseID},
		{"Go API Review", "review", "Room 205", upcoming2Start, upcoming2End, goCourseID},
	}
	sessionIDs := make([]string, 0, len(sessions))
	for _, s := range sessions {
		var id string
		if err := tx.QueryRow(ctx, `
			INSERT INTO class_sessions (course_id, instructor_id, title, description, type, location, starts_at, ends_at, created_by)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
			s.courseID, instructor, s.title, "Demo session for "+s.title+".", s.typ, s.loc, s.start, s.end, admin).Scan(&id); err != nil {
			return false, "", err
		}
		sessionIDs = append(sessionIDs, id)
	}

	for i, sid := range sessionIDs[:2] {
		var windowID string
		tokenSecret := []byte(fmt.Sprintf("demo-attendance-%d", i+1))
		openedAt := sessions[i].start.Add(-10 * time.Minute)
		closedAt := sessions[i].end.Add(10 * time.Minute)
		if err := tx.QueryRow(ctx, `
			INSERT INTO attendance_sessions (session_id, status, token_secret, token_ttl_seconds, grace_minutes, opened_by, opened_at, closed_by, closed_at)
			VALUES ($1,'closed',$2,30,10,$3,$4,$3,$5) RETURNING id`,
			sid, tokenSecret, instructor, openedAt, closedAt).Scan(&windowID); err != nil {
			return false, "", err
		}
		status := "present"
		method := "qr"
		checkedIn := sessions[i].start.Add(5 * time.Minute)
		reason := "Demo attendance record"
		if i == 1 {
			status = "late"
			method = "manual"
			checkedIn = sessions[i].start.Add(20 * time.Minute)
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO attendance_records (attendance_session_id, student_id, status, method, checked_in_at, recorded_by, reason)
			VALUES ($1,$2,$3,$4,$5,$6,$7)
			ON CONFLICT (attendance_session_id, student_id) DO NOTHING`,
			windowID, student, status, method, checkedIn, instructor, reason); err != nil {
			return false, "", err
		}
	}

	var gradedAssignmentID, pendingAssignmentID string
	duePast := now.Add(-48 * time.Hour)
	dueFuture := now.Add(5 * 24 * time.Hour)
	if err := tx.QueryRow(ctx, `
		INSERT INTO assignments (course_id, title, description, status, due_at, max_grade, submission_types, late_policy, created_by)
		VALUES ($1,$2,$3,'published',$4,100,ARRAY['file','url','text'],'accept',$5) RETURNING id`,
		reactCourseID, "React Components Assignment", "Build a small component library and submit your repository link.", duePast, instructor).Scan(&gradedAssignmentID); err != nil {
		return false, "", err
	}
	if err := tx.QueryRow(ctx, `
		INSERT INTO assignments (course_id, title, description, status, due_at, max_grade, submission_types, late_policy, created_by)
		VALUES ($1,$2,$3,'published',$4,100,ARRAY['file','url','text'],'accept',$5) RETURNING id`,
		reactCourseID, "React Hooks Practice", "Submit your hooks exercise before the deadline.", dueFuture, instructor).Scan(&pendingAssignmentID); err != nil {
		return false, "", err
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO assignment_submissions (assignment_id, student_id, version, status, submitted_at, is_late, url, text_body, grade, final_grade, feedback, graded_by, graded_at)
		VALUES ($1,$2,1,'graded',$3,false,$4,$5,92,92,$6,$7,$8)`,
		gradedAssignmentID, student, now.Add(-72*time.Hour), "https://github.com/example/react-components-demo", "Submitted demo implementation.", "Great structure and clean components.", instructor, now.Add(-24*time.Hour)); err != nil {
		return false, "", err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO assignment_submissions (assignment_id, student_id, version, status, submitted_at, is_late, url, text_body)
		VALUES ($1,$2,1,'submitted',$3,false,$4,$5)`,
		pendingAssignmentID, student, now.Add(-2*time.Hour), "https://github.com/example/react-hooks-demo", "First draft submission for review."); err != nil {
		return false, "", err
	}

	var quizID string
	if err := tx.QueryRow(ctx, `
		INSERT INTO quizzes (course_id, title, description, status, time_limit_minutes, due_at, max_attempts, pass_percent, reveal_answers, created_by)
		VALUES ($1,$2,$3,'published',15,$4,2,60,'after_submission',$5) RETURNING id`,
		reactCourseID, "React Basics Quiz", "Quick check on React fundamentals.", now.Add(48*time.Hour), instructor).Scan(&quizID); err != nil {
		return false, "", err
	}
	type qdef struct {
		text    string
		options []string
		correct int
	}
	questions := []qdef{
		{"What hook manages local state in a function component?", []string{"useState", "useClass", "useStyle", "useRoute"}, 0},
		{"Props are used to...", []string{"pass data to components", "compile CSS", "create databases", "run migrations"}, 0},
		{"JSX lets you write...", []string{"UI markup in JavaScript", "SQL queries", "server logs", "binary files"}, 0},
	}
	for qi, q := range questions {
		var qid string
		if err := tx.QueryRow(ctx, `INSERT INTO quiz_questions (quiz_id, text, points, position) VALUES ($1,$2,1,$3) RETURNING id`, quizID, q.text, qi+1).Scan(&qid); err != nil {
			return false, "", err
		}
		for oi, opt := range q.options {
			if _, err := tx.Exec(ctx, `INSERT INTO quiz_options (question_id, text, is_correct, position) VALUES ($1,$2,$3,$4)`, qid, opt, oi == q.correct, oi+1); err != nil {
				return false, "", err
			}
		}
	}

	var attemptID string
	started := now.Add(-30 * time.Minute)
	submitted := now.Add(-20 * time.Minute)
	if err := tx.QueryRow(ctx, `
		INSERT INTO quiz_attempts (quiz_id, student_id, attempt_number, status, started_at, submitted_at, score, max_score, percentage, passed)
		VALUES ($1,$2,1,'submitted',$3,$4,3,3,100,true) RETURNING id`,
		quizID, student, started, submitted).Scan(&attemptID); err != nil {
		return false, "", err
	}
	rows, err := tx.Query(ctx, `SELECT q.id, o.id FROM quiz_questions q JOIN quiz_options o ON o.question_id=q.id AND o.is_correct=true WHERE q.quiz_id=$1 ORDER BY q.position`, quizID)
	if err != nil {
		return false, "", err
	}
	type ans struct{ qid, oid string }
	var answers []ans
	for rows.Next() {
		var a ans
		if err := rows.Scan(&a.qid, &a.oid); err != nil {
			rows.Close()
			return false, "", err
		}
		answers = append(answers, a)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return false, "", err
	}
	for _, a := range answers {
		if _, err := tx.Exec(ctx, `INSERT INTO quiz_answers (attempt_id, quiz_id, question_id, option_id) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, attemptID, quizID, a.qid, a.oid); err != nil {
			return false, "", err
		}
	}

	var policyID string
	if err := tx.QueryRow(ctx, `
		INSERT INTO grade_policies (course_id, version, quiz_weight, assignment_weight, attendance_weight, project_weight, warning_grade, probation_grade, warning_attendance, probation_attendance, warning_missing, reason, created_by)
		VALUES ($1,1,30,40,10,20,70,60,75,60,2,'Demo policy',$2)
		ON CONFLICT (course_id, version) DO UPDATE SET reason=EXCLUDED.reason
		RETURNING id`, reactCourseID, admin).Scan(&policyID); err != nil {
		return false, "", err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO standing_snapshots (student_id, course_id, policy_id, overall, standing, components, factors, computed_by, computed_at)
		VALUES ($1,$2,$3,$4,'good',$5::jsonb,$6::jsonb,$7,$8)`,
		student, reactCourseID, policyID, 92.0,
		`{"quizAvg":100,"assignmentAvg":92,"projectGrade":null,"attendance":100,"missingWork":0,"pendingWork":1}`,
		`[]`, admin, now); err != nil {
		return false, "", err
	}

	notifs := []struct {
		userID, typ, title, msg, link, key string
	}{
		{admin, "system", "Demo data ready", "Demo sessions, assessments, and certificates were seeded.", "/dashboard", "demo:admin:ready"},
		{instructor, "assignment", "New submission to review", "Marwan Ashour submitted React Hooks Practice.", "/assignments", "demo:instructor:submission"},
		{mentor, "attendance", "Attendance updated", "Recent session attendance was recorded for your track.", "/dashboard", "demo:mentor:attendance"},
		{tracker, "system", "Progress snapshot available", "A new standing snapshot is available for review.", "/dashboard", "demo:tracker:snapshot"},
		{student, "grade", "Assignment graded", "Your React Components Assignment was graded: 92/100.", "/assignments", "demo:student:grade"},
		{student, "session", "Upcoming session", "React State Patterns starts soon.", "/schedule", "demo:student:session"},
	}
	for _, n := range notifs {
		if _, err := tx.Exec(ctx, `
			INSERT INTO notifications (user_id, type, title, message, link, dedupe_key)
			VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id, dedupe_key) DO NOTHING`,
			n.userID, n.typ, n.title, n.msg, n.link, n.key); err != nil {
			return false, "", err
		}
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO certificate_requirements (course_id, min_grade, min_attendance, require_all_lessons, allow_probation, updated_by)
		VALUES ($1,60,75,false,true,$2)
		ON CONFLICT (course_id) DO UPDATE SET min_grade=EXCLUDED.min_grade, min_attendance=EXCLUDED.min_attendance, require_all_lessons=EXCLUDED.require_all_lessons, allow_probation=EXCLUDED.allow_probation, updated_by=EXCLUDED.updated_by, updated_at=now()`,
		reactCourseID, admin); err != nil {
		return false, "", err
	}

	var certID string
	issuedAt := now.Add(-24 * time.Hour)
	if err := tx.QueryRow(ctx, `
		INSERT INTO certificates (student_id, course_id, verification_code, status, student_name, course_title, final_grade, issued_by, issued_at)
		VALUES ($1,$2,$3,'issued',$4,$5,$6,$7,$8)
		ON CONFLICT (verification_code) DO UPDATE SET student_name=EXCLUDED.student_name
		RETURNING id`,
		student, reactCourseID, demoCertificateCode, "Marwan Ashour", reactTitle, 92.0, admin, issuedAt).Scan(&certID); err != nil {
		return false, "", err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO certificate_events (certificate_id, action, actor_id, reason)
		SELECT $1,'issued',$2,'Demo certificate seed'
		WHERE NOT EXISTS (SELECT 1 FROM certificate_events WHERE certificate_id=$1 AND action='issued')`,
		certID, admin); err != nil {
		return false, "", err
	}

	return true, demoCertificateCode, nil
}
