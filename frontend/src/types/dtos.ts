/**
 * EduFlow HTTP wire models (OpenAPI 3.1, docs/api/openapi.yaml).
 * These are response DTOs, not UI/demo models or database records.
 * UUID/date aliases document wire formats; TypeScript does not validate them at runtime.
 * Required nullable fields use | null; omitted fields use ?.
 * This file is type-only: no runtime dependencies or JavaScript migration required.
 */
export type UUID = string;
export type RFC3339 = string;
export type LocalDate = string;
export type RoleName = "admin" | "instructor" | "mentor" | "tracker" | "student";
export type CourseStatus = "draft" | "published" | "archived";
export type LessonType = "video" | "text" | "project";
export type LessonStatus = "completed" | "in_progress" | "available" | "locked";
export type EnrollmentStatus = "enrolled" | "in_progress" | "completed" | "withdrawn";
export type QuizStatus = "draft" | "scheduled" | "open" | "closed";
export type RevealAnswers = "after_submission" | "after_close" | "never";
export type FileExtension = "pdf" | "docx" | "pptx" | "xlsx" | "zip" | "txt" | "md" | "png" | "jpg" | "jpeg";

export interface UserDTO {
  id: UUID;
  name: string;
  email: string;
  role: RoleName;
  roles: RoleName[];
  avatar: string | null;
  university: string | null;
  isActive: boolean;
  createdAt: RFC3339;
}

/** Optional profile extras depend on the user's roles and assigned resources. */
export interface ProfileDTO extends UserDTO {
  enrolledCourses?: UUID[];
  track?: string;
  courses?: UUID[];
  tracks?: UUID[];
}

export interface AuthSessionDTO {
  token: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: ProfileDTO;
}

export interface CourseDTO {
  id: UUID;
  trackId: UUID | null;
  trackName: string | null;
  title: string;
  description: string;
  category: string;
  color: string;
  instructorId: UUID | null;
  instructorName: string | null;
  duration: string;
  durationWeeks: number;
  totalModules: number;
  totalLessons: number;
  enrolledCount: number;
  status: CourseStatus;
  sequentialUnlock: boolean;
  publishedAt: RFC3339 | null;
  createdAt: RFC3339;
  updatedAt: RFC3339;
}

export interface ModuleDTO {
  id: UUID;
  courseId: UUID;
  title: string;
  order: number;
  lessons: LessonDTO[];
}

export interface LessonDTO {
  id: UUID;
  moduleId: UUID;
  courseId: UUID;
  title: string;
  type: LessonType;
  duration: string;
  durationMinutes: number;
  order: number;
  status: LessonStatus;
  /** Detail endpoint only; may be omitted. */
  content?: string;
  /** Detail endpoint only; an external HTTP(S) URL if provided. */
  videoUrl?: string | null;
}

export interface EnrollmentDTO {
  id: UUID;
  studentId: UUID;
  studentName: string;
  courseId: UUID;
  courseTitle: string;
  /** Integer percentage from 0 to 100; server authoritative. */
  progress: number;
  completedLessons: number;
  totalLessons: number;
  status: EnrollmentStatus;
  enrolledAt: RFC3339;
  completedAt: RFC3339 | null;
  withdrawnAt: RFC3339 | null;
}

export interface QuizDTO {
  id: UUID;
  courseId: UUID;
  courseTitle: string;
  title: string;
  description: string;
  status: QuizStatus;
  /** Minutes; null means no time limit. */
  timeLimit: number | null;
  opensAt: RFC3339 | null;
  dueAt: RFC3339 | null;
  dueDate: LocalDate | null;
  maxAttempts: number;
  passPercent: number;
  revealAnswers: RevealAnswers;
  totalQuestions: number;
  totalPoints: number;
  attemptsUsed?: number;
  bestPercentage?: number;
  createdAt: RFC3339;
  updatedAt: RFC3339;
}

export interface QuizOptionDTO {
  id: UUID;
  text: string;
  order: number;
  /** Staff views only; do not assume this is present for students. */
  isCorrect?: boolean;
}

export interface QuizQuestionDTO {
  id: UUID;
  text: string;
  points: number;
  order: number;
  options: QuizOptionDTO[];
}

export interface QuizAnswerDTO {
  questionId: UUID;
  /** Empty string can represent an unanswered question in revealed results. */
  optionId: string;
  correctOptionId?: UUID | null;
  correct?: boolean;
}

export interface QuizAttemptDTO {
  id: UUID;
  quizId: UUID;
  studentId: UUID;
  studentName: string;
  attemptNumber: number;
  status: "in_progress" | "submitted" | "expired";
  startedAt: RFC3339;
  expiresAt: RFC3339 | null;
  submittedAt: RFC3339 | null;
  score: number | null;
  total: number | null;
  percentage: number | null;
  passed: boolean | null;
  answers: QuizAnswerDTO[] | null;
  questions?: QuizQuestionDTO[];
}

export interface FileDTO {
  id: UUID;
  ownerId: UUID;
  name: string;
  contentType: string;
  extension: FileExtension;
  /** File size in bytes. */
  size: number;
  createdAt: RFC3339;
}

export interface ApiErrorDTO {
  message: string;
  code: string;
  details?: Record<string, unknown>;
}

export interface PageQuery {
  page?: number;
  limit?: number;
}

export interface CourseListQuery extends PageQuery {
  status?: CourseStatus;
  trackId?: UUID;
  category?: string;
  q?: string;
}

export interface EnrollmentListQuery extends PageQuery {
  courseId?: UUID;
  studentId?: UUID;
  /** Filter values differ from EnrollmentDTO.status. */
  status?: "active" | "completed" | "withdrawn" | "all";
}

/** Request models deliberately separate writable fields from response-only fields. */
export interface LoginInput {
  email: string;
  password: string;
}

export interface ProfileUpdateInput {
  name?: string;
  university?: string;
  avatar?: string;
}

export interface EnrollmentInput {
  studentId: UUID;
}

export interface LessonProgressInput {
  status: "in_progress" | "completed";
}

export interface QuizSubmitInput {
  answers?: { questionId: UUID; optionId: UUID }[];
}
