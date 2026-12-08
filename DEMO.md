# EduFlow Demo (quick)

## Prereqs
- PostgreSQL running (portable): `D:\Tools\pgsql\bin\pg_isready.exe -U eduflow -d eduflow`
- Go toolchain + Node/npm installed

## 1) Backend
```bash
cd backend
cp .env.example .env   # set JWT_SECRET (32+ bytes) and SEED_PASSWORD=EduFlow2026dev
go run ./cmd/migrate up
go run ./cmd/seed
go run ./cmd/server
```
Health: `GET http://localhost:8080/api/v1/health`

## 2) Frontend
```bash
cd frontend
cp .env.example .env
# for real backend integration:
# VITE_USE_MOCKS=false
# VITE_USE_DEMO=false
npm install
npm run dev
```
Open: `http://localhost:5173`

## Demo accounts
Password for all: `EduFlow2026dev`
- admin@eduflow.dev
- instructor@eduflow.dev
- mentor@eduflow.dev
- tracker@eduflow.dev
- student@eduflow.dev

## Smoke check
With backend/frontend running:
```bash
bash ./scripts/smoke.sh
```

## Notes
- `VITE_USE_MOCKS=true` uses local demo data; `false` uses real API adapters where wired (with safe fallback on some empty demo lists).
- Do not use the demo seed password on any public deployment.