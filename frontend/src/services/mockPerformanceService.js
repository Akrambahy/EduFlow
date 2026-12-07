import { demoGrades } from "../data/assessments.js";
import { demoAttendanceSummary } from "../data/sessions.js";

export async function getPerformance(userId) {
  return {
    record: demoGrades[userId] || demoGrades.usr_student_01,
    attendanceSummary: demoAttendanceSummary.usr_student_01,
  };
}
