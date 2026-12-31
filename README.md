# EduFlow

EduFlow is a learning management system built for the DEPI Go track. It has a Go + Gin REST API, PostgreSQL, and a React (Vite) frontend. The demo also includes a small Sepolia certificate-registry contract for on-chain commitment verification (kept OFF in the app runtime by default).

| Area | Location |
|---|---|
| Backend (Go, Gin, pgx v5, golang-migrate) | `backend/` |
| Frontend (React + Vite) | `frontend/` |
| API contract | `docs/api/openapi.yaml` |
| Demo runbook (presentation script) | `DEMO.md` |
| Blockchain (Foundry, Sepolia registry) | `blockchain/` / `blockchain/README.md` |
| Deployment notes | `docs/deployment.md` |

## Demo Video

[![EduFlow demo video thumbnail](docs/media/demo-thumbnail.png)](https://drive.google.com/file/d/14DufyOPG-3JmisTHHD40ZoXb9DuFxXtx/view?usp=sharing)

[Watch the EduFlow demo video on Google Drive (3:17)](https://drive.google.com/file/d/14DufyOPG-3JmisTHHD40ZoXb9DuFxXtx/view?usp=sharing)

A captioned walkthrough of the real app: public certificate verification, the student, instructor, admin, mentor and tracker views, the Go backend modules and test suite, and the Sepolia certificate registry.

## Quick start (Windows, no Docker)

Prerequisites: Go, PostgreSQL 16, Node/npm. This repo is usually run on Windows with a portable Postgres install.

### 1) PostgreSQL (portable, localhost only)
```powershell
D:\Tools\pgsql\bin\pg_isready.exe -U eduflow -d eduflow
# if down:
Start-Process -WindowStyle Hidden -FilePath "D:\Tools\pgsql\bin\pg_ctl.exe" -ArgumentList '-D D:\Tools\pgdata -l D:\Tools\pgdata.log -o "-c listen_addresses=localhost" start'
```

### 2) Backend
```powershell
cd backend
Copy-Item .env.example .env   # set JWT_SECRET (32+ bytes), SEED_PASSWORD, ALLOWED_ORIGINS
$env:GOCACHE='C:\Users\C.W\AppData\Local\go-build'
go run ./cmd/migrate up
$env:SEED_PASSWORD='EduFlow2026dev'
go run ./cmd/seed
go run ./cmd/server
```
Health: `GET http://localhost:8080/api/v1/health`

### 3) Frontend (real API mode)
```powershell
cd frontend
Copy-Item .env.example .env
# set:
# VITE_API_BASE_URL=/api/v1
# VITE_BACKEND_ORIGIN=http://localhost:8080
# VITE_USE_MOCKS=false
# VITE_USE_DEMO=false
npm install
npm run dev
```
Open `http://localhost:5173` (use `localhost`, not `127.0.0.1`).

For the full step-by-step demo script (what to say, role walkthrough, blockchain proof commands, troubleshooting, shutdown, and pre-demo checklist), see **[DEMO.md](./DEMO.md)**.

## Demo accounts (local only)
Password for all: `EduFlow2026dev` (never use on a public server).

| Role | Email |
|---|---|
| Admin | `admin@eduflow.dev` |
| Instructor | `instructor@eduflow.dev` |
| Mentor | `mentor@eduflow.dev` |
| Tracker | `tracker@eduflow.dev` |
| Student | `student@eduflow.dev` |

## Blockchain (Sepolia certificate commitment registry)
- Contract + scripts + deployments: [`blockchain/README.md`](./blockchain/README.md)
- Deployed contract: `0xCA8f44c292b06Bd44EDFD841f286dB06aBe728c3` (Sepolia)
- Demo certificate: `EF-2026-A2B3C4D5` (commitment + status verifiable via `cast`/Etherscan)
- Design: only a commitment hash on-chain (no PII); students need no wallet; chain proves recorded/revoked commitment, not the real-world claim. App runtime chain integration is OFF.

## Frontend integration notes
- `VITE_API_BASE_URL=/api/v1` (Vite proxies `/api` to the backend origin).
- Login: `POST /auth/login` returns `{token, user}`; frontend stores token as `eduflow_token` and sends `Authorization: Bearer <token>`.
- Real mode: `VITE_USE_MOCKS=false`, `VITE_USE_DEMO=false`. Mock mode: set both `true` (safe fallback, no backend).
- Refresh cookie is `SameSite=Strict; Path=/api/v1/auth` so frontend and API must be same-origin in the browser (Vite proxy in dev; reverse proxy in prod). See `docs/deployment.md`.

## Commands

| Command | Purpose |
|---|---|
| `go run ./cmd/migrate up` | Apply migrations |
| `go run ./cmd/migrate version` | Show migration version |
| `go run ./cmd/seed` | Create demo users/data (idempotent, refuses in production) |
| `go run ./cmd/server` | Run API |
| `go test ./...` | Backend tests |
| `npm run dev` / `npm run build` | Frontend dev/build |

## Documentation
- `DEMO.md` - full presentation script / runbook
- `docs/api/openapi.yaml` - API contract
- `docs/architecture.md`, `docs/database.md`, `docs/security.md`, `docs/testing.md`, `docs/decisions.md`
- `docs/deployment.md` - same-origin/cookie/env notes
- `blockchain/README.md` - registry, verify commands, deployment record
