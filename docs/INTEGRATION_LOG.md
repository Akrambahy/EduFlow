# EduFlow Integration Log

## Checkpoint

- **Date**: 2026-12-03
- **Official rollback checkpoint**: `checkpoint/main-72f948d` @ `72f948dc4e1ef0c61035397279e66f5669576801` (pushed to origin). This is the safe return point before integration work on the current `main`.
- **Historical reference only**: `checkpoint/pre-integration` @ `3e9be40626325396e49752cd07a5e542320e4e79` (pushed earlier). Do **not** use it as the normal rollback target; returning to it discards the backend MVP modules merged into main.
- **Origin/main at checkpoint time**: `72f948dc4e1ef0c61035397279e66f5669576801`
- **Current branch at start**: `feature/docs-ci` @ `5c56c47011b236614b93bcff5794f19a0278cff8`
- **Untracked files left untouched**: `beznak-website/`, `Beznak_Images_and_Website.pdf` (not present in repo now), `Beznak_Website.zip` (not present in repo now)

## Rollback

- **Official rollback target**: `git reset --hard 72f948dc4e1ef0c61035397279e66f5669576801` or `git reset --hard checkpoint/main-72f948d` (after confirming with Hassan). This preserves the backend MVP state on main.
- **Historical only**: `checkpoint/pre-integration` (`3e9be406...`) predates merged backend modules; avoid using it unless Hassan explicitly wants to discard that backend work.
- Do not force-push without Hassan approval; use `--force-with-lease` only with explicit approval.

## Phase 0 - Safety checkpoint and sync

- `git fetch --all --prune` pulled new `origin/main` commits up to `72f948d` (29 commits ahead of old local main).
- `git pull --ff-only origin main` fast-forwarded local `main` from `3e9be40` to `72f948d`.
- New commits on origin/main since checkpoint (summary): PRs #6-#16 backend modules (auth, users, learning, seed, sessions/files, attendance, assessment, performance, projects, certificates, communication/dashboards) plus docs-ci/contract/frontend updates merged into main.
- Areas changed: `backend/` (large, all MVP modules), `frontend/` (UI/style/page updates, `frontend/src/types/dtos.ts` added), `docs/` (api/openapi, architecture, security, testing, deployment, decisions), CI/docker files.
- Frontend changed files observed in pull: `frontend/index.html`, common components, `AppShell.jsx`, pages (Assignments, Certificates, CourseDetail, Courses, Dashboard, Login, Profile, Schedule), many styles, `frontend/src/types/dtos.ts`.
- Backend changed: full module implementation, migrations 000002-000009, openapi spec, tests, CI workflow, Dockerfile.

### Verification

- Git checkpoint branch pushed: `origin/checkpoint/pre-integration` -> `3e9be40626325396e49752cd07a5e542320e4e79`.
- `main` fast-forwarded cleanly; working tree has only pre-existing untracked files (`beznak-website/`, `docs/PROJECT_HANDOVER.md`, `docs/INTEGRATION_LOG.md`).

### Next

- Phase 1: verify toolchain, start PostgreSQL, configure backend env, run migrations/seed/server, run frontend, prove login through Vite proxy.
## Phase 1 - Local stack bring-up (2026-12-03)

### Branch
- `chore/integration-docs` (from `main@72f948d`), commit `650aae9` added docs.

### Docs/CI state verification
- Present in `main`: `.github/workflows/backend.yml`, `backend/Dockerfile`, `backend/.dockerignore`, `docs/api/openapi.yaml`, `docs/architecture.md`, `docs/database.md`, `docs/decisions.md`, `docs/deployment.md`, `docs/security.md`, `docs/testing.md`.

### Toolchain / env
- Go: `go1.27.1 windows/amd64`; `backend/go.mod` declares `go 1.27.1` + `toolchain go1.27.4`. `GOCACHE=C:\Users\C.W\AppData\Local\go-build`.
- Node: `v26.13.0`, npm: `11.20.0`. `frontend/package-lock.json` exists.
- Postgres: verified `pg_isready -h localhost -p 5432 -U eduflow -d eduflow` => accepting connections. Did not start/stop/touch pgdata.
- `backend/.env` already existed; reviewed keys (APP_ENV, PORT, DATABASE_URL, ALLOWED_ORIGINS, JWT_SECRET, COOKIE_SECURE, SEED_PASSWORD). Did not commit it.

### Commands run / results
- `cd backend; go run ./cmd/migrate up` => `version=9 dirty=false`.
- `cd backend; go run ./cmd/seed` => `users: 5 created, 0 already present; learning: 3 tracks and 6 courses created`.
- Backend server: `go run ./cmd/server` on :8080; `GET /api/v1/health` => `{"database":"up","status":"ok"}` (200).
- Frontend: `npm.cmd ci --silent --no-audit --no-fund --loglevel=error` => added 50 packages; `npm.cmd run build --silent` => built successfully (dist generated, 578ms). Vite dev server started on 127.0.0.1:5173.
- Proxy check: `GET http://127.0.0.1:5173/api/v1/health` => `{"database":"up","status":"ok"}` through Vite proxy.
- Login checks through Vite proxy (`POST /api/v1/auth/login`, body from file to avoid PowerShell quoting issue): admin/instructor/mentor/tracker/student all returned 200 with token and expected role/name.

### Issues found
- Initial login checks hit 429 rate_limited because repeated bad-body probes from PowerShell quoting consumed limit; restarted backend server (test-only) and retested with `--data-binary @file` body. Final login checks all passed.
- `frontend/.env.example` has commented `VITE_API_BASE_URL=http://localhost:8080/api`; Vite config defaults target to `http://localhost:8080` and proxies `/api` - works, but env example needs clarification for proxy vs direct base URL. To fix in Phase 2/4.

### Not verified yet
- Full browser UI flows, role-specific pages, file upload/download, QR, quiz/assignment flows, refresh-on-401 behavior in frontend.

### Cleanup
- Stopped backend/vite processes started for checks; ports 8080/5173 free (TIME_WAIT only).
