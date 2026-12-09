# Deployment Notes (Demo / Local-Prod)

This project is demo-ready locally. These notes capture the minimum deployment constraints. No secrets are committed.

## Same-origin requirement (refresh cookie)
- Auth uses a Bearer access token plus a refresh cookie (`eduflow_refresh`).
- The refresh cookie is configured as `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth` (Secure in production).
- Because it is `SameSite=Strict`, the browser frontend and the API must be **same-origin** for refresh to work.
  - Local dev: Vite proxies `/api` to the backend (same browser origin `http://localhost:5173`).
  - Production: serve frontend and proxy `/api/v1` to the Go backend behind the same origin (reverse proxy). Do not deploy frontend and backend on different origins unless you deliberately redesign cookie/CORS/CSRF settings.

## Environment values (backend)
Set via environment / `.env` (never commit `.env`):

| Name | Example / note |
|---|---|
| `APP_ENV` | `production` for real deploy (enables secure cookie; blocks seed and migrate down) |
| `PORT` | `8080` |
| `DATABASE_URL` | `postgres://<user>:<pass>@<host>:5432/eduflow?sslmode=require` (use real creds) |
| `ALLOWED_ORIGINS` | exact frontend origin(s), e.g. `https://eduflow.example.com` |
| `JWT_SECRET` | required, >= 32 bytes, random |
| `ACCESS_TOKEN_TTL` | `15m` recommended after refresh flow is stable (demo used 2h) |
| `REFRESH_TOKEN_TTL` | e.g. `168h` |
| `COOKIE_SECURE` | `true` in production |
| `STORAGE_DIR` | persistent writable path |
| `MAX_UPLOAD_MB` | e.g. `20` |
| `APP_TIMEZONE` | `Africa/Cairo` |
| `SEED_PASSWORD` | local/dev only; do not set/use on public server |

## Environment values (frontend)
- `VITE_API_BASE_URL=/api/v1`
- `VITE_BACKEND_ORIGIN` = backend origin for Vite dev proxy (dev only)
- `VITE_USE_MOCKS=false`
- `VITE_USE_DEMO=false`

## Demo password warning
- The seeded demo password is for local demo only: `EduFlow2026dev`.
- **Never use the demo password on any public deployment.**
- Do not run the demo seed against production data. The seed refuses to run when `APP_ENV=production`, but still treat it as local-only.

## Blockchain
- Chain anchoring is OFF by default and not required for the app runtime.
- Contract/deployment/verify steps are documented in `blockchain/README.md`.
- Never commit `blockchain/.env` or any private key.
