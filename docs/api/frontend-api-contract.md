# EduFlow frontend API contract and integration handoff

**Status:** proposed baseline for frontend/backend review; not yet team-approved or runtime-tested.
**Source of truth:** [OpenAPI 3.1 specification](openapi.yaml), version 1.0.0, reviewed at commit `af60614664413665c9c126f80ef85807076c97a2`.
This document is a frontend-oriented index and implementation agreement, not a second independent specification. The OpenAPI file defines the exact methods, parameters, request/response schemas, permissions and status codes for all 119 operations across 94 paths. If any discrepancy is found, reconcile it with the backend owner before freezing the contract. Do not silently invent an endpoint or change the backend.

## 1. Transport and common conventions

- Backend prefix: `/api/v1`. Use relative endpoint paths from the table below against that base. The current frontend default and .env.example use `/api`, which needs correction by Member 2.
- JSON request bodies use `Content-Type: application/json`, except multipart file uploads. Success returns the object or array directly, not a {data: ...} envelope. A 204 response has no body.
- Every protected request sends `Authorization: Bearer <access token>`. Login/refresh return `AuthSessionDTO` (token, tokenType, expiresIn, user); login and refresh set the HttpOnly `eduflow_refresh` cookie scoped to `/api/v1/auth` with SameSite=Strict. Logout clears it. Member 2 owns token handling and credentials configuration. See OpenAPI for public routes.
- Roles are admin, instructor, mentor, tracker and student. Users can have multiple roles; `role` is the primary role. Dashboard role selection is restricted to roles actually held by the caller. UI role switching is not authorization.
- IDs are UUID strings; fields are camelCase; timestamps are RFC 3339 UTC, local display dates follow server timezone. Demo identifiers are not valid backend resource IDs.
- Paginated lists return arrays with `X-Total-Count`. Query `page` defaults to 1, `limit` defaults to 20 and is capped at 100. Invalid or less-than-one values fall back/clamp as described in OpenAPI and the Go pagination helper. Read the response header separately rather than wrapping the wire response in a fictional envelope. Not every GET is paginated: use its documented parameters.
- Errors use `{ "message": string, "code": string, "details"?: object }`. Validation errors can contain field-specific messages. Handle 400 (invalid input), 401 (unauthenticated), 403 (forbidden), 404 (not found or not visible), 409 (conflict), 413 (file size), 415 (file type), 429 (rate limited), 500 (server error), and other operation-specific statuses as documented. Respect Retry-After on 429.

## 2. Screen-to-API mapping

Paths are relative to `/api/v1`. The first few read operations in each row cover the existing screen; write/staff operations are available contract options and do not imply that every action is implemented in the current UI. See the linked specification for each operation's request, response, query and role constraints. Some domains share a page (assignments, quizzes and projects). Notifications belong to the shell/dashboard. Health and files are shared infrastructure.

| UI area | Available API operations |
| --- | --- |
| Login and session | `POST /auth/login`; `POST /auth/refresh`; `POST /auth/logout`; `GET /auth/me` |
| Dashboard | `GET /dashboard`; `GET /notifications`; `PATCH /notifications/{id}/read`; `POST /notifications/read-all`; `GET /announcements` |
| Course catalog | `GET /courses`; `GET /tracks`; `GET /enrollments`; `POST /courses`; `PATCH /courses/{id}` |
| Course details / outline | `GET /courses/{id}`; `GET /courses/{id}/modules`; `POST /courses/{id}/modules`; `PATCH /modules/{id}`; `DELETE /modules/{id}`; `POST /modules/{id}/lessons`; `GET /lessons/{id}`; `PATCH /lessons/{id}`; `DELETE /lessons/{id}`; `POST /lessons/{id}/progress`; `POST /courses/{id}/enrollments`; `DELETE /courses/{id}/enrollments/{studentId}`; `GET /courses/{id}/materials`; `POST /courses/{id}/materials`; `PATCH /materials/{id}`; `DELETE /materials/{id}` |
| Schedule and attendance | `GET /sessions`; `GET /sessions/{id}`; `POST /courses/{id}/sessions`; `PATCH /sessions/{id}`; `POST /sessions/{id}/attendance/start`; `GET /sessions/{id}/attendance/token`; `POST /sessions/{id}/attendance/close`; `GET /sessions/{id}/attendance`; `GET /sessions/{id}/attendance/records`; `POST /sessions/{id}/attendance/records`; `PATCH /attendance/records/{id}`; `POST /attendance/check-in`; `GET /students/{id}/attendance`; `GET /students/{id}/attendance/summary` |
| Assignments | `GET /assignments`; `GET /assignments/{id}`; `POST /courses/{id}/assignments`; `PATCH /assignments/{id}`; `POST /assignments/{id}/submissions`; `GET /submissions`; `GET /submissions/{id}`; `POST /submissions/{id}/grade` |
| Quizzes | `GET /quizzes`; `GET /quizzes/{id}`; `POST /courses/{id}/quizzes`; `PATCH /quizzes/{id}`; `GET /quizzes/{id}/questions`; `PUT /quizzes/{id}/questions`; `POST /quizzes/{id}/attempts`; `GET /quizzes/{id}/attempts`; `GET /attempts/{id}`; `POST /attempts/{id}/submit` |
| Projects | `GET /projects`; `GET /projects/{id}`; `POST /courses/{id}/projects`; `PATCH /projects/{id}`; `GET /projects/{id}/teams`; `POST /projects/{id}/teams`; `GET /teams/{id}`; `POST /teams/{id}/members`; `DELETE /teams/{id}/members/{studentId}`; `PUT /teams/{id}/repository`; `POST /teams/{id}/repository/sync`; `PUT /teams/{id}/presentation`; `PATCH /presentations/{id}`; `POST /projects/{id}/submissions`; `GET /project-submissions`; `POST /project-submissions/{id}/grade` |
| Performance | `GET /students/{id}/grades`; `GET /students/{id}/standing`; `GET /students/{id}/attendance/summary`; `GET /courses/{id}/standing`; `GET /courses/{id}/grade-policy`; `PUT /courses/{id}/grade-policy`; `GET /courses/{id}/grade-policy/versions`; `POST /courses/{id}/standing/snapshots`; `GET /at-risk` |
| People and tracks | `GET /users`; `GET /users/{id}`; `POST /users`; `PATCH /users/{id}`; `PUT /users/{id}/roles`; `POST /users/{id}/password`; `GET /tracks`; `GET /tracks/{id}`; `POST /tracks`; `PATCH /tracks/{id}`; `PUT /tracks/{id}/mentors`; `PUT /tracks/{id}/trackers`; `GET /audit-logs` |
| Certificates | `GET /certificates`; `GET /certificates/{id}`; `GET /courses/{id}/certificate-requirements`; `PUT /courses/{id}/certificate-requirements`; `GET /courses/{id}/certificate-eligibility`; `GET /students/{id}/certificate-eligibility`; `POST /certificates/issue`; `POST /certificates/{id}/revoke`; `POST /certificates/{id}/reinstate`; `GET /certificates/{id}/events` |
| Public verification | `GET /certificates/verify/{code}` |
| Profile | `GET /users/me`; `PATCH /users/me`; `POST /users/me/password` |
| File handling | `POST /files`; `GET /files/{id}`; `GET /files/{id}/download`; `DELETE /files/{id}` |
| Health | `GET /health` |

## 3. Core request/response examples

Examples are illustrative, not live records. Replace UUID placeholders with real backend IDs.

| Method and path | Query / body | Success body |
| --- | --- | --- |
| POST /auth/login | JSON email, password | 200 AuthSessionDTO |
| GET /courses | page, limit, status, trackId, category, q | 200 CourseDTO[] plus X-Total-Count |
| POST /courses | JSON CourseInput, title required | 201 CourseDTO |
| GET /courses/{id}/modules | course UUID in path | 200 ModuleDTO[] |
| GET /lessons/{id} | lesson UUID in path | 200 LessonDTO (detail fields may be present) |
| POST /courses/{id}/enrollments | JSON studentId (UUID); course manager only | 201 EnrollmentDTO |
| GET /enrollments | page, limit, courseId, studentId, status (active/completed/withdrawn/all) | 200 EnrollmentDTO[] plus X-Total-Count |
| POST /lessons/{id}/progress | JSON status: in_progress or completed | 200 EnrollmentDTO |
| GET /quizzes | See OpenAPI list parameters | 200 QuizDTO[] |
| POST /quizzes/{id}/attempts | No body; start/resume | 200 or 201 QuizAttemptDTO |
| POST /attempts/{id}/submit | JSON answers array of questionId and optionId | 200 QuizAttemptDTO, scored server-side |
| PATCH /users/me | JSON optional name, university, avatar | 200 ProfileDTO |
| POST /files | multipart form field file | 201 FileDTO; see [upload contract](file-upload-contract.md) |

Example enrollment request:

```json
{"studentId":"550e8400-e29b-41d4-a716-446655440000"}
```

Example quiz submission request:

```json
{"answers":[{"questionId":"550e8400-e29b-41d4-a716-446655440001","optionId":"550e8400-e29b-41d4-a716-446655440002"}]}
```

Example validation response (400):

```json
{"message":"Some fields are invalid","code":"validation_error","details":{"title":"is required"}}
```

## 4. DTOs and UI mapping

Type-only interfaces are in [frontend/src/types/dtos.ts](../../frontend/src/types/dtos.ts). They mirror the OpenAPI wire format for User, Course, Lesson, Enrollment and Quiz, with supporting profile, authentication, module, quiz attempt, file and error models. They do not change the current JS/JSX build or introduce a runtime validator. UI view models may differ and should be adapted explicitly.

## 5. Integration findings for Member 2

| Finding | Required integration action |
| --- | --- |
| API client uses /api by default | Set /api/v1 as the API base; keep proxy target as backend origin, not a URL that duplicates the prefix. |
| Client serializes all objects as JSON | Handle FormData without JSON serialization or manually setting a multipart boundary. Return Blob/stream for downloads; preserve response headers for pagination. |
| Demo auth and role switching | Use real auth session, cookie refresh and logout; restrict role selection to actual assigned roles. Backend remains authoritative. |
| Demo IDs such as crs_react | Use UUIDs returned by the real API; separate mock and real IDs. |
| Demo quiz options are strings with correctIndex | Use option objects with IDs; submit questionId/optionId pairs. Never rely on correctIndex or expose hidden answers. |
| Demo data uses fewer fields | Account for nullable and optional fields; keep DTOs separate from presentation models. |
| Course catalog/enrollment UI | Backend course listing is scoped by caller. Enrollment creation is course-manager-only, not student self-enrollment; confirm whether the UI should show an enrollment request or restrict itself to assigned courses. |
| Existing demo fallbacks | Explicit mock mode should not hide real API failures. |
| Recording/media assumptions | Documents use multipart; videos are external URLs under current file allowlist. No presigned upload endpoint. |
| Browser-origin and proxy settings | Confirm credentials, CORS, cookie security and actual local ports with backend team. |

Member 1 supplies the contract and DTOs. Member 2 owns edits to api.js, useAuth.jsx, Vite proxy, .env configuration, service adapters and route protection. No existing files are changed here.

## 6. Freeze / acceptance checklist

- [x] Use the existing OpenAPI spec as the canonical contract.
- [x] Map the existing UI areas to documented routes and identify compatibility gaps.
- [x] Define the five core DTOs and supporting wire types.
- [x] Document existing multipart upload and video-link behavior.
- [ ] Backend owner confirms paths, response schemas, role scoping and upload limitations.
- [ ] Frontend owner confirms mapping and handles noted integration gaps.
- [ ] Run backend contract coverage test and frontend build/type checks in a complete checkout.
- [ ] Exercise login/refresh, a paginated list, lesson progress, a quiz attempt and an allowed file upload/download against a running backend with role-appropriate test accounts.
- [ ] Record team approval and the frozen contract version/commit before merging.

No runtime tests or team sign-off are claimed by this document.
