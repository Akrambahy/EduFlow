# EduFlow Backend: Project Handover and Progress Report

This file explains what EduFlow is, what has been built, how it was built, and what is left. Two kinds of reader use it:

- a teammate joining the backend;
- an AI assistant (for example Claude) taking over the work in a new conversation.

If you are an AI assistant, read the whole file first. Then follow **Section 12, Working agreement**: it describes how the owner (Hassan) expects you to work.

*Last updated: 19 November 2026.*

---

## 1. Project at a glance

| Item | Value |
|---|---|
| Product | EduFlow, a learning management system for DEPI (رواد مصر), Go track |
| Team | Hassan (backend owner) and Mustafa (backend). A separate team owns `frontend/` |
| Repository | https://github.com/Akrambahy/EduFlow |
| Local clone | `D:\Coding\EduFlow` (Windows; Git Bash is the shell) |
| Requirements | SRS v1.0 (`EduFlowSRSv1.0.pdf`, not in the repo) |
| Backend stack | Go 1.27 (toolchain pinned to 1.27.4), Gin, pgx v5 with hand-written SQL (no ORM), golang-migrate, PostgreSQL 16 |
| Architecture | Modular monolith, REST API under `/api/v1` |
| Roles | `admin`, `instructor`, `mentor`, `tracker`, `student` (always lowercase) |

**Status: the MVP backend is feature-complete.** Every SRS module is implemented and tested:

- identity
- learning
- sessions and files
- QR attendance
- assessment
- projects and GitHub
- performance
- certificates
- notifications and dashboards

The OpenAPI contract, CI, Docker image and documentation are pushed and waiting for review in the last PR.

---

## 2. Progress timeline

Each step had its own `feature/...` branch, one or two commits, and a pull request. Branches were stacked: each started from the previous one, and was rebased onto `main` after merging.

| PR | Branch | What it delivered | State |
|---|---|---|---|
| (initial) | add-eduflow-frontend | React frontend from the frontend team | merged |
| #2 | feature/backend-skeleton | Go skeleton: config, pgx pool, Gin server, health check, CORS, graceful shutdown, docker-compose (Postgres) | merged |
| #4 | feature/platform-frontend-compat | Mustafa's "Step 0": no response envelope, error shape `{message,code,details}`, pagination (default 20, max 100), `X-Total-Count` exposed through CORS | merged |
| #5 | feature/identity-schema | Embedded migration runner (`cmd/migrate`); identity schema; `cmd/seed` for demo users; `/api/v1` only | merged |
| #6 | feature/auth | Login, refresh-token rotation with reuse detection, logout, `/auth/me`, RBAC middleware, rate limiting, `docs/security.md` | merged |
| #7 | feature/user-management | Admin user CRUD, roles, activate/deactivate, password change and reset, audit log API | merged |
| #8 | feature/learning | Tracks, courses, modules, lessons, enrollments, progress, sequential lesson unlock, scoped people list | merged |
| #9 | feature/learning-seed | Demo tracks, courses and lessons in `cmd/seed`, matching the frontend demo data | merged |
| #10 | feature/sessions-files | Class sessions, course materials, validated file uploads, local storage adapter | merged |
| #11 | feature/attendance | Dynamic QR attendance (rotating HMAC tokens), late rule, auto-absent, corrections, summaries | merged |
| #12 | feature/assessment | Quizzes with server-side scoring; assignments with late policies, versions and grading | merged |
| #13 | feature/performance | Versioned grade policies, computed grades and GPA, standing, at-risk list, snapshots | merged |
| #14 | feature/projects | Team projects, criteria grading, presentations, GitHub repository linking | merged |
| #15 | feature/certificates | Eligibility, admin issuing, revoke and reinstate, public verification | merged |
| #16 | feature/communication-dashboards | Notifications, announcements, role dashboards | merged |
| (next) | feature/docs-ci | OpenAPI (119 operations) and route-sync test, GitHub Actions CI, Dockerfile, README, docs | **pushed; PR to be opened, CI not yet run** |

The GitHub CLI (`gh`) is not installed on Hassan's machine. PRs are opened from the browser with links like `https://github.com/Akrambahy/EduFlow/compare/main...<branch>?expand=1`.

---

## 3. Repository layout

```
EduFlow/
├── README.md                       quick start, commands, environment variables
├── docker-compose.yml              postgres; profile "api" adds migrate + api
├── .github/workflows/backend.yml   CI
├── .gitleaks.toml                  secret-scan allowlist (only .env.example placeholders)
├── docs/
│   ├── api/openapi.yaml            API contract (a test keeps it in sync with the routes)
│   ├── architecture.md  database.md  security.md  testing.md  deployment.md  decisions.md
│   └── PROJECT_HANDOVER.md         this file
├── frontend/                       owned by the frontend team; do not edit
└── backend/
    ├── cmd/server   cmd/migrate   cmd/seed
    ├── migrations/                 000001 … 000009 (embedded with go:embed)
    ├── Dockerfile  .env.example  staticcheck.conf
    └── internal/
        ├── identity  learning  sessions  attendance  assessment
        ├── projects  performance  certificates  communication  dashboard
        └── platform/{config,database,httpx,audit,files,storage,migrate,server,testdb,testkit}
```

---

## 4. Local setup (Windows, Git Bash, no Docker)

PostgreSQL 16.16 is installed as portable binaries:

| Item | Location / value |
|---|---|
| Binaries | `D:\Tools\pgsql` |
| Data directory | `D:\Tools\pgdata` |
| Authentication | trust, localhost only |
| User / databases | user `eduflow`; databases `eduflow` and `eduflow_test` |

```bash
/d/Tools/pgsql/bin/pg_ctl.exe -D /d/Tools/pgdata -l /d/Tools/pgdata/server.log start
cd /d/Coding/EduFlow/backend
sed "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" .env.example > .env
go run ./cmd/migrate up
go run ./cmd/seed
go run ./cmd/server
curl -s localhost:8080/api/v1/health
go test ./...
```

The `sed` line is only needed the first time, when there is no `.env` yet.

**Demo accounts.** The password is `SEED_PASSWORD` in `.env`:
- admin@eduflow.dev
- instructor@eduflow.dev
- mentor@eduflow.dev
- tracker@eduflow.dev
- student@eduflow.dev

**Demo data.** The seed creates:
- 3 tracks and 6 courses;
- 57 lessons; the React course mirrors the frontend demo and has sequential unlock;
- 4 enrollments for the student, with progress.

**Never commit `.env`.** It is git-ignored, and this has been checked against the git history.

---

## 5. API conventions (agreed with the frontend contract)

**Base URL and response format**
- Base path: `/api/v1`. The frontend must set `VITE_API_BASE_URL=/api/v1`; the Vite proxy forwards `/api` to `:8080`.
- Successful responses return JSON directly, with no `data` wrapper.
- Errors are `{"message": "...", "code": "snake_case_code", "details": {...}?}`. Validation errors return `400 validation_error` with a field→message map in camelCase.
- Lists are plain arrays. Paging uses `?page=&limit=` (default 20, maximum 100). The total is in the `X-Total-Count` header, which CORS exposes.
- Field names are camelCase. IDs are UUID strings. Timestamps are RFC 3339 UTC.
- Display fields such as `date`, `startTime`, `dueDate` and `"6 weeks"` / `"15 min"` are rendered in `APP_TIMEZONE` (Africa/Cairo).

**Status codes**

| Code | Meaning |
|---|---|
| 401 `unauthorized` | No token or a bad token |
| 403 `forbidden` | The resource is visible to you, but you may not perform the action |
| 404 `not_found` | Outside your scope (existence is not revealed), or the ID is malformed |
| 409 | State conflicts, each with a specific code |
| 413 / 415 | File too large / file type not allowed |
| 429 `rate_limited` | Includes a `Retry-After` header |

**Authentication**
- `POST /auth/login` returns `{token, tokenType, expiresIn, user}`.
- `user` contains `{id, name, email, role, roles, avatar, university, isActive, createdAt}`, plus role-specific extras:
  - students: `enrolledCourses`, `track`;
  - instructors: `courses`;
  - mentors and trackers: `tracks`.
- The frontend stores the token in localStorage as `eduflow_token` and sends `Authorization: Bearer <token>`.
- The refresh token is an httpOnly cookie, `eduflow_refresh`, with `SameSite=Strict` and `Path=/api/v1/auth`. It rotates on every refresh, and reusing an old one revokes all of the user's sessions.
- The access token lives 2 hours because the frontend does not yet refresh on 401. Once it does, lower it to 15 minutes.
- Every request reloads the user from the database, so deactivation and role changes take effect immediately.

---

## 6. Modules and endpoints

The full detail (roles, request bodies, error codes) is in `docs/api/openapi.yaml`. All paths below are under `/api/v1`.

**Identity** (`internal/identity`)
- `POST /auth/login`, `/auth/refresh`, `/auth/logout`; `GET /auth/me`
- `GET /users`: admins see everyone; other roles see only the people in their courses and tracks.
- Admin only:
  - `POST /users`
  - `PATCH /users/{id}`
  - `PUT /users/{id}/roles`
  - `POST /users/{id}/password`
  - `GET /audit-logs`
- `GET /users/{id}`: admin, self, or someone in scope.
- Self: `GET|PATCH /users/me` and `POST /users/me/password`.
- Rules: only admins create accounts (DEC-01). Nobody can change their own roles or deactivate themselves (403 `self_modification`). All of these actions are audited.

**Learning** (`internal/learning`)
- Tracks:
  - `GET|POST /tracks`, `GET|PATCH /tracks/{id}`
  - `PUT /tracks/{id}/mentors`, `PUT /tracks/{id}/trackers` (admin only)
- Courses:
  - `GET|POST /courses`, `GET|PATCH /courses/{id}`
  - `GET|POST /courses/{id}/modules`
  - `POST /courses/{id}/enrollments`, `DELETE /courses/{id}/enrollments/{studentId}`
- Content:
  - `PATCH|DELETE /modules/{id}`, `POST /modules/{id}/lessons`
  - `GET|PATCH|DELETE /lessons/{id}`, `POST /lessons/{id}/progress`
- `GET /enrollments`
- Lesson status is computed per student: `completed`, `in_progress`, `available` or `locked`. The course's `sequentialUnlock` flag decides whether lessons lock in order.
- The visibility predicate `learning.CourseVisibility` is shared by every module:
  - admin: all courses;
  - instructor: their own courses;
  - mentor/tracker: published courses in their tracks;
  - student: published courses they are enrolled in.

**Sessions and files** (`internal/sessions`, `internal/platform/files`)
- Sessions: `GET /sessions`, `GET|PATCH /sessions/{id}`, `POST /courses/{id}/sessions`. Status is computed as `upcoming`, `live`, `completed` or `cancelled`.
- Materials: `GET|POST /courses/{id}/materials`, `PATCH|DELETE /materials/{id}`.
- Files:
  - `POST /files` takes a multipart field `file`. The limit is 20 MB, and the extension is checked against the file's actual content.
  - `GET /files/{id}` and `GET /files/{id}/download`.
  - `DELETE /files/{id}`.
  - Downloads are allowed only for the owner, admins, or users who can see the material, recording or submission the file is attached to.

**Attendance** (`internal/attendance`)
- `POST /sessions/{id}/attendance/start | close`, `GET /sessions/{id}/attendance/token`
- `GET /sessions/{id}/attendance`, `GET|POST /sessions/{id}/attendance/records`
- `PATCH /attendance/records/{id}`, `POST /attendance/check-in`
- `GET /students/{id}/attendance` and `/attendance/summary`
- How the QR token works: `base64url(windowId ‖ step ‖ HMAC)`.
  - It rotates every 30 seconds, and the previous step is also accepted.
  - Check-ins more than 10 minutes after the session starts are `late`.
  - Closing the window marks absent students and invalidates the tokens.
  - A unique constraint guarantees one record per student; it was tested with 10 concurrent check-ins.

**Assessment** (`internal/assessment`)
- Quizzes:
  - `GET /quizzes`, `POST /courses/{id}/quizzes`, `GET|PATCH /quizzes/{id}`
  - `GET|PUT /quizzes/{id}/questions`, `GET|POST /quizzes/{id}/attempts`
  - `GET /attempts/{id}`, `POST /attempts/{id}/submit`
  - Scoring happens on the server only. Students never receive `isCorrect`.
  - Correct answers are revealed according to the quiz setting: `after_submission`, `after_close` or `never`.
  - The number of attempts is limited; an attempt expires 2 minutes after its deadline.
- Assignments:
  - `GET /assignments`, `POST /courses/{id}/assignments`, `GET|PATCH /assignments/{id}`
  - `POST /assignments/{id}/submissions`, `GET /submissions`, `GET /submissions/{id}`, `POST /submissions/{id}/grade`
  - Late policies: `reject`, `accept`, or `penalty` with a cutoff date and a penalty percentage.
  - Submissions are versioned. Students can resubmit until the work is graded, unless the grader returns it for revision.
  - Changing an existing grade requires a reason and is audited as `grade.changed`.

**Projects** (`internal/projects`)
- `GET /projects`, `POST /courses/{id}/projects`, `GET|PATCH /projects/{id}`
- `GET|POST /projects/{id}/teams`, `POST /projects/{id}/submissions`
- `GET /teams/{id}`, `POST /teams/{id}/members`, `DELETE /teams/{id}/members/{studentId}`
- `PUT /teams/{id}/repository`, `POST /teams/{id}/repository/sync`
- `PUT /teams/{id}/presentation`, `PATCH /presentations/{id}`
- `GET /project-submissions`, `POST /project-submissions/{id}/grade`
- Rules:
  - A student belongs to one team per project.
  - Team membership locks after the first submission.
  - Projects with a team size of 1 get an automatic one-person team.
  - Grades can be broken down per criterion.
  - GitHub metadata is optional. A GitHub failure is recorded and never blocks the workflow.

**Performance** (`internal/performance`)
- `GET|PUT /courses/{id}/grade-policy`, `GET /courses/{id}/grade-policy/versions`
- `GET /courses/{id}/standing`, `POST /courses/{id}/standing/snapshots`
- `GET /students/{id}/grades`, `GET /students/{id}/standing`, `GET /at-risk`
- The grade response has the shape the frontend expects: `{courses: [{courseId, courseName, quizAvg, assignmentAvg, projectGrade, attendance, overall, standing, factors, ...}], gpa, standing}`.

**Certificates** (`internal/certificates`)
- `GET|PUT /courses/{id}/certificate-requirements`, `GET /courses/{id}/certificate-eligibility`
- `GET /students/{id}/certificate-eligibility?courseId=`
- `POST /certificates/issue` (admin only)
- `GET /certificates`, `GET /certificates/{id}`
- `POST /certificates/{id}/revoke | reinstate`, `GET /certificates/{id}/events`
- **Public:** `GET /certificates/verify/{code}`. It requires no login and is rate limited. It returns the code, status, student name, course and issue date only.
- Codes look like `EF-2026-XXXXXXXX`. A student can hold at most one active certificate per course.

**Communication and dashboards** (`internal/communication`, `internal/dashboard`)
- `GET /notifications` (includes the `X-Unread-Count` header), `PATCH /notifications/{id}/read`, `POST /notifications/read-all`
- `GET|POST /announcements`, `DELETE /announcements/{id}`
- Notifications are created automatically, inside the same transaction as the event, for:
  - sessions created, changed or cancelled;
  - assignments and quizzes published;
  - grades and returned submissions;
  - graded projects;
  - issued certificates.

  Each one has a per-user deduplication key, so retries never create duplicates.
- `GET /dashboard` (optionally `?role=`) returns a summary for the user's role (student, instructor, mentor/tracker or admin), using the same scope rules as the other endpoints.

**Platform**
- `GET /health` checks the database.
- Every request gets an `X-Request-ID`. Logs are key=value lines. Audit events are stored in the `audit_logs` table.

---

## 7. Database

There are nine migrations in `backend/migrations`. `docs/database.md` lists every table.

**Key rules**
- UUID primary keys and `timestamptz` timestamps.
- Foreign keys use `ON DELETE RESTRICT`: academic records are never cascade-deleted. They are archived, withdrawn, superseded or revoked instead.
- Partial unique indexes enforce:
  - one current enrollment per student and course;
  - one attendance record per student and window;
  - one open quiz attempt;
  - one current submission;
  - one active certificate.
- Composite foreign keys ensure a quiz answer can only reference an option of the same question in the same quiz.
- Demo users are created only by `cmd/seed`, which refuses to run when `APP_ENV=production`. Migrations seed only the five roles.

---

## 8. Confirmed decisions (all approved by Hassan)

| Topic | Decision |
|---|---|
| API prefix | `/api/v1` only |
| Accounts / roles | Admin-managed; nobody can elevate themselves |
| Track ↔ course | One track per course (DEC-03) |
| Lesson locking | `sequential_unlock` flag on each course; locking is computed, never stored |
| Refresh token | httpOnly cookie plus a 2-hour access token until the frontend adds refresh-on-401 |
| QR | 30-second tokens; late after 10 minutes (configurable per window); absent recorded on close; corrections need a reason |
| Files | 20 MB; pdf, docx, pptx, xlsx, zip, txt, md, png, jpg; local storage now, S3 later |
| Late assignments | Policy per assignment (reject / accept / penalty with a cutoff) |
| Resubmission | Allowed until graded, unless returned for revision |
| Quiz answers | Reveal setting per quiz; default `after_close` |
| Grade weights | Quizzes 20 / assignments 40 / attendance 20 / projects 20; a component with no data has its weight redistributed |
| Missing work | Counts as 0 after the deadline; pending work is excluded |
| Standing | Probation: grade < 50 or attendance < 60. Warning: grade < 60, attendance < 75, or 2 or more missing items |
| Certificate eligibility | All lessons complete, grade ≥ 60, attendance ≥ 75, not on probation (configurable per course); admins issue |
| Public certificate data | Code, status, name, course, date (no email, no grades) |
| GitHub | Repository linking plus metadata; OAuth deferred; never affects grades |
| Toolchain | go1.27.4, because govulncheck flagged the stdlib in 1.27.1 |

`docs/decisions.md` maps these to the SRS decision IDs DEC-01 to DEC-15.

---

## 9. Testing and quality

**What is tested**
- Unit tests cover the pure rules: tokens, scoring, late penalties, grade and standing, eligibility, URL parsing, file type detection.
- HTTP integration tests run against a real router and a real PostgreSQL database, and cover 400, 401, 403, 404, 409, 413, 415 and 429.
- Concurrency tests cover check-in, enrollment and quiz starts.
- `internal/platform/server/openapi_test.go` fails if any route is missing from `docs/api/openapi.yaml`, or if the spec documents an operation that does not exist.

**How the tests run**
- `testdb` builds a migrated template database once per run, then clones a fresh database for each test. Tests run in parallel.
- On Windows the full suite takes about 2 minutes. `docs/testing.md` explains how to speed up the development cluster.

**CI** (`.github/workflows/backend.yml`)
- Checks: gofmt, go vet, staticcheck, `go test -race` on Postgres 16, build, govulncheck, gitleaks, docker build.
- **It has not run yet.** It will run for the first time on the docs-ci PR.

Locally, `staticcheck` and `govulncheck` both report clean.

---

## 10. What is left / open items

| Item | Owner / next step |
|---|---|
| Open the PR for `feature/docs-ci`, watch the first CI run, fix anything red | Hassan opens the PR; the AI fixes failures on the same branch |
| Verify the Docker image builds | Docker is not installed locally; CI covers it |
| Frontend integration | Frontend team (details below) |
| Password recovery by email (FR-AUTH-004) | Waiting on the choice of email provider (DEC-10) |
| S3-compatible storage adapter | When hosting is chosen (DEC-13) |
| GitHub OAuth | Deferred (MVP allows this) |
| Production readiness | HTTPS, a same-origin reverse proxy, shared rate-limit store, backups and restore test, performance targets (DEC-14). See `docs/deployment.md` |
| Optional: frontend brief (which endpoints each page needs) | Offered; Hassan said "not now" |

**Changes the frontend team needs to make:**
1. Set `VITE_API_BASE_URL=/api/v1`.
2. Replace the demo data with API calls.
3. Add refresh-on-401: call `POST /auth/refresh`.
4. Handle the lesson status `available` (an unlocked lesson the student hasn't started).
5. Fix `DashboardPage`, which crashes when there is no upcoming session.

**Housekeeping**
- Three untracked files in the repo root don't belong to EduFlow: `Beznak_Website.zip`, `beznak-website/` and `Beznak_Images_and_Website.pdf`. Never commit them.
- `BACKEND_ROADMAP.md`, written by Mustafa's Claude, was never added to the repo. This file and `docs/decisions.md` replace it.

---

## 11. Environment variables

The defaults and notes for every variable are in `backend/.env.example` and the README:

| Group | Variables |
|---|---|
| App | `APP_ENV`, `PORT`, `DATABASE_URL`, `ALLOWED_ORIGINS` |
| Authentication | `JWT_SECRET`, `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL`, `COOKIE_SECURE` |
| Files | `STORAGE_DIR`, `MAX_UPLOAD_MB` |
| Time and attendance | `APP_TIMEZONE`, `ATTENDANCE_TOKEN_TTL`, `ATTENDANCE_GRACE_MINUTES` |
| GitHub | `GITHUB_TOKEN` |
| Development and tests | `SEED_PASSWORD`, `TEST_DATABASE_URL` |

---

## 12. Working agreement (for whoever continues, human or AI)

**Language and style**
- Talk to Hassan in Egyptian Arabic. Code, commits, PR descriptions and docs are in English.
- No comments in Go code; Hassan prefers self-explanatory code.
- Give terminal commands for Git Bash on Windows, one per block, step by step.

**Git workflow**
- One `feature/...` branch per step. Before every commit, run `go build ./...`, `go vet ./...` and `go test ./...`.
- Ask Hassan before every push, PR or merge. He opens PRs himself from the GitHub compare link.
- Commit messages end with a `Co-Authored-By` line when an AI made the commit.

**Boundaries**
- Never edit `frontend/` (another team owns it). Read it only to match the API contract.
- Never commit `.env`, secrets or the Beznak files.

**How to make changes**
- When a policy decision is open, ask Hassan instead of guessing.
- Keep `docs/api/openapi.yaml` in sync: the route-sync test will fail otherwise.
- A new module follows the existing pattern:
  - repository/service/handler split;
  - `learning.Viewer` for scope;
  - `learning.CourseVisibility` for course scope;
  - `httpx` helpers for errors and pagination;
  - audit and notification writes inside the same transaction;
  - an HTTP test using `testkit.NewApp(t)`.
- Database changes go in a new migration with a matching `down`. Never edit a merged migration.
