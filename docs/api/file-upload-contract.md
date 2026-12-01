# EduFlow file and video upload contract

**Status:** proposed integration baseline pending backend/frontend owner approval and runtime testing.
Canonical reference: [OpenAPI](openapi.yaml), specifically Files, Learning, Sessions, Assessment and Projects.
This document describes existing behavior, not a new storage implementation.

## 1. Decision

Use the existing authenticated multipart endpoint for supported documents, archives and images. The server stores files locally by default (STORAGE_DIR, default ./storage). MAX_UPLOAD_MB defaults to 20 (20 MiB = 20,971,520 bytes); actual deployments may override it. No presigned URL API exists in the current contract. Keep external HTTP(S) URLs for lesson videos and session recordings. Direct MP4/WebM/MOV upload is not supported by the existing file extension allowlist; changing only the size limit does not add video support.

## 2. Upload and retrieval

| Method | Path (including prefix) | Input | Success |
| --- | --- | --- | --- |
| POST | /api/v1/files | multipart/form-data, one part named file | 201 FileDTO, Location header |
| GET | /api/v1/files/{id} | file UUID | 200 FileDTO |
| GET | /api/v1/files/{id}/download | file UUID, optional Range | 200 binary or 206 partial content |
| DELETE | /api/v1/files/{id} | file UUID | 204, no body |

All four operations require a Bearer access token. The uploader owns the file. Metadata and downloads are visible to the owner, admin or users authorized through the attached resource. Delete is limited to owner/admin and fails if still referenced. The backend enforces permissions; knowing a file ID is not sufficient.

Supported extensions: pdf, docx, pptx, xlsx, zip, txt, md, png, jpg, jpeg. The server checks both extension and sniffed file content, sanitizes filenames, rejects empty files and enforces the configured size limit. Client-side validation is only a convenience.

## 3. Request example

```js
// Illustrative usage for Member 2, not a replacement of the shared API client.
const body = new FormData();
body.append("file", selectedFile);
const response = await fetch("/api/v1/files", {
  method: "POST",
  headers: { Authorization: `Bearer ${accessToken}` },
  body,
});
if (!response.ok) {
  const error = await response.json();
  throw new Error(error.message);
}
const uploaded = await response.json(); // FileDTO
// Use uploaded.id when attaching the file to a resource.
```

Do not JSON.stringify FormData, and do not set Content-Type manually: the browser sets the multipart boundary. For downloads, use an authenticated request and read binary data (e.g. response.blob()), not response.json(). The backend serves attachments with Content-Disposition. When cross-origin, use the file metadata name if Content-Disposition is not exposed by CORS.

Illustrative 201 response:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "ownerId": "550e8400-e29b-41d4-a716-446655440001",
  "name": "notes.pdf",
  "contentType": "application/pdf",
  "extension": "pdf",
  "size": 1024,
  "createdAt": "2026-11-26T12:00:00Z"
}
```

## 4. Attach uploaded files using JSON

Upload first, then use the returned file UUID in the relevant request. Upload success alone does not create a material or submission.

| Resource | Endpoint | JSON attachment |
| --- | --- | --- |
| Course material | POST /api/v1/courses/{id}/materials | title and exactly one of fileId or url; optional description/sessionId |
| Assignment submission | POST /api/v1/assignments/{id}/submissions | at least one of fileId, url, text, allowed by submissionTypes |
| Project submission | POST /api/v1/projects/{id}/submissions | repoUrl and/or fileId; optional notes |
| Session recording reference | PATCH /api/v1/sessions/{id} | recordingUrl or recordingFileId as supported by SessionInput; a referenced file still has to satisfy the upload allowlist |

The file must have been uploaded by the caller where required by the operation. Role, enrollment, deadline and ownership constraints are defined in OpenAPI. If attachment creation fails, retain the file ID for a retry; remove unused uploads only when explicitly appropriate and authorized.

## 5. Video lessons

For a video lesson use an externally hosted HTTP(S) URL in LessonInput.videoUrl (up to 2048 characters). Create using POST /api/v1/modules/{id}/lessons or update using PATCH /api/v1/lessons/{id}. Course-manager permissions apply. The create operation returns the updated outline (ModuleDTO[]), not a single lesson. GET /api/v1/lessons/{id} returns LessonDTO and may include videoUrl/content; outline entries need not include them.

Illustrative create payload:

```json
{
  "title": "Introduction to Go",
  "type": "video",
  "durationMinutes": 15,
  "videoUrl": "https://example.com/videos/intro"
}
```

The API does not promise video transcoding, streaming storage, signed playback or an embeddable player for every URL. Hosting/provider access and playback behavior require team agreement. Do not send video binaries to the current upload endpoint. If direct video upload is a new requirement, obtain backend approval for storage, MIME validation, size, access control and delivery before changing the contract.

## 6. Error handling

| HTTP status | Code / meaning |
| --- | --- |
| 400 | invalid_body (malformed multipart) or validation_error (missing/empty file) |
| 401 | unauthorized |
| 404 | not_found, including inaccessible file |
| 409 | file_in_use on deletion |
| 413 | file_too_large; details may contain maxBytes |
| 415 | unsupported_file_type; details may contain allowed |
| 500 | internal_error |

All JSON errors follow the standard message/code/details contract. File download success is binary, not a JSON response.

## 7. Integration acceptance checks (pending execution)

- Upload a small valid PDF with an authenticated account; confirm 201, file metadata and Location.
- Retrieve metadata and download with the owner or an authorized attached-resource viewer.
- Check an unrelated user is denied access (404).
- Check unauthenticated upload returns 401; empty/missing file returns 400; an unsupported video file returns 415; oversized supported file returns 413.
- Attach the uploaded ID to a role-appropriate material or submission and confirm deletion while referenced returns 409.
- Create a video lesson with an HTTP(S) URL and verify it appears on the lesson detail endpoint.
- Confirm configured size and external video hosting with backend owner, and hand multipart/binary support to Member 2.

No backend, shared API client, authentication code, configuration or upload dependencies are changed by this contract.
