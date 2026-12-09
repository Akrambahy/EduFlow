# EduFlow Demo (Presentation Script)

This is the single runbook for the demo. It is written for this machine's portable Postgres install and for a clean local run. Do not use demo credentials on any public deployment.

## What must be running
- PostgreSQL 16 (local cluster at `D:\Tools\pgdata`, listening on localhost only).
- Backend API (`backend/cmd/server`) on `http://localhost:8080`.
- Frontend (Vite) on `http://localhost:5173`.
- Browser opened to `http://localhost:5173` (use `localhost`, not `127.0.0.1`, so CORS/cookie settings match).

Optional for the blockchain proof section:
- Internet access (to read Sepolia contract/tx on Etherscan and to run `cast` read calls).
- Foundry `cast` available at `C:\Users\C.W\.foundry\bin\cast.exe` (not on PATH by default).

## 1) Start PostgreSQL (portable install, Windows / PowerShell)

Check first:
```powershell
D:\Tools\pgsql\bin\pg_isready.exe -U eduflow -d eduflow
```
Expected when up: `:5432 - accepting connections`

If it is down, start it (hidden window, localhost only):
```powershell
Start-Process -WindowStyle Hidden -FilePath "D:\Tools\pgsql\bin\pg_ctl.exe" -ArgumentList '-D D:\Tools\pgdata -l D:\Tools\pgdata.log -o "-c listen_addresses=localhost" start'
Start-Sleep -Seconds 2
D:\Tools\pgsql\bin\pg_isready.exe -U eduflow -d eduflow
```

If it is still down:
- Check the log: `Get-Content D:\Tools\pgdata.log -Tail 60`
- Confirm the data dir exists: `Test-Path D:\Tools\pgdata` (must be `True`)
- Do not re-run `initdb` against an existing data dir.
- If port 5432 is occupied by another Postgres, stop the conflicting service/process only after confirming it is not needed (do not kill unrelated processes blindly).

## 2) Backend (real mode)

Open a PowerShell terminal:
```powershell
cd D:\Coding\EduFlow\backend

# One-time local config (if backend/.env does not exist):
Copy-Item .env.example .env
# Edit backend/.env and set:
#   JWT_SECRET=<32+ bytes>
#   SEED_PASSWORD=EduFlow2026dev
#   ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
# Keep APP_ENV=development for local demo.

$env:GOCACHE='C:\Users\C.W\AppData\Local\go-build'
go run ./cmd/migrate up
$env:SEED_PASSWORD='EduFlow2026dev'   # only if your .env does not already provide it for the seed process
go run ./cmd/seed
go run ./cmd/server
```

Health check (new terminal):
```powershell
Invoke-RestMethod http://localhost:8080/api/v1/health
```
Expected: `database up`, `status ok`.

## 3) Frontend (real mode, uses real API)

Open a new PowerShell terminal:
```powershell
cd D:\Coding\EduFlow\frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }

# Edit frontend/.env for REAL mode:
# VITE_API_BASE_URL=/api/v1
# VITE_BACKEND_ORIGIN=http://localhost:8080
# VITE_USE_MOCKS=false
# VITE_USE_DEMO=false

npm install
npm run dev
```
Open: `http://localhost:5173`

## 4) Safe mock/demo mode (no backend required for UI walkthrough)

Edit `frontend/.env`:
```env
VITE_USE_MOCKS=true
VITE_USE_DEMO=true
VITE_API_BASE_URL=/api/v1
VITE_BACKEND_ORIGIN=http://localhost:8080
```
Restart Vite after changing env (`Ctrl+C`, then `npm run dev`).

### 30-second real <-> mock switch procedure
1. Stop Vite (`Ctrl+C` in frontend terminal). (about 2s)
2. Edit `frontend/.env`: set `VITE_USE_MOCKS` and `VITE_USE_DEMO` to `false` for REAL, or `true` for MOCK. Save. (about 10s)
3. Start Vite again: `npm run dev`. (about 10s)
4. Hard-refresh browser (`Ctrl+Shift+R`) and confirm mode:
   - REAL: login page does NOT show the "demo" quick-fill hint; API calls hit backend.
   - MOCK: login page shows demo/local-data behavior. (about 8s)

Use REAL for the main demo. Use MOCK only as a safe fallback if backend/Postgres fails.

## 5) Demo accounts
Password for all accounts: `EduFlow2026dev` (local demo only, NEVER on a public server).

| Role | Email |
|---|---|
| Admin | `admin@eduflow.dev` |
| Instructor | `instructor@eduflow.dev` |
| Mentor | `mentor@eduflow.dev` |
| Tracker | `tracker@eduflow.dev` |
| Student | `student@eduflow.dev` |

Demo certificate code (seeded): `EF-2026-A2B3C4D5` (issued, Marwan Ashour, React Fundamentals).

## 6) Walkthrough (present in this order)

Open `http://localhost:5173/login`. Use `localhost` (not `127.0.0.1`).

### A. Public certificate verification (no login) — 30s
- Page: `http://localhost:5173/verify/EF-2026-A2B3C4D5`
- Say: "Anyone can verify a certificate code; this one is valid and belongs to Marwan Ashour for React Fundamentals." 
- Point out: Status Active, Recipient, Achievement, Code. (This page reads the platform database; the on-chain proof is shown next.)

### B. Student (`student@eduflow.dev`) — ~2 min
- `/` (Overview): "Marwan sees his own workspace, active courses, and next actions."
- `/courses`: "The student sees enrolled courses and progress." 
- `/schedule`: "Upcoming sessions are visible in one place."
- `/assignments`: "Assignments/quizzes and submission status are tracked here."
- `/performance`: "Real grades render from the API (React Fundamentals and Go Backend Basics show published scores; GPA/overall is shown)." 
- `/certificates`: "The student can see earned certificates and the verification code."
- `/profile`: "Profile shows the signed-in student identity."

### C. Instructor (`instructor@eduflow.dev`) — ~2 min
- `/`: "Instructor lands on the teaching workspace with cohort overview."
- `/courses`: "Instructor manages owned courses/content."
- `/schedule`: "Sessions and attendance workflow live here."
- `/assignments`: "Instructor creates and grades assignments/quizzes."
- `/performance`: "Instructor can review learner performance signals."
- `/people`: "Instructor sees course-scoped people." 
- `/certificates`: "Instructor can review certificate-related course outcomes (issue authority remains controlled)."
- `/profile`: "Instructor profile."

### D. Mentor (`mentor@eduflow.dev`) — ~1 min
- `/`, `/courses`, `/schedule`, `/assignments`, `/performance`, `/people`, `/certificates`, `/profile`.
- Say: "Mentor is a track-scoped support role: visibility is limited to assigned scope, not global admin access."

### E. Tracker (`tracker@eduflow.dev`) — ~1 min
- `/`, `/courses`, `/schedule`, `/assignments`, `/performance`, `/people`, `/certificates`, `/profile`.
- Say: "Tracker follows student progress/attendance in scope; same scoped-visibility principle."

### F. Admin (`admin@eduflow.dev`) — ~1 min
- `/`, `/courses`, `/schedule`, `/assignments`, `/performance`, `/people`, `/certificates`, `/profile`.
- Say: "Admin manages users/roles and can issue or revoke certificates; sensitive actions are permissioned."

## 7) Certificates and blockchain (the proof)

### What is on-chain (and what is not)
- Only a `bytes32` commitment is stored on-chain (no PII, no name, no email).
- Commitment formula (Solidity-compatible): `keccak256(abi.encode("EDUFLOW-CERT-V1", certificateCode, courseId, studentId, issuedAtUnix(uint64), salt(bytes32)))`.
- The contract stores status: `0=None, 1=Valid, 2=Revoked` plus timestamps.
- The chain proves a commitment was recorded/revoked by the issuer address. It does NOT prove the real-world claim by itself.
- Students need no wallet because verification is read-only.
- The website `/verify/{code}` page currently reads from the EduFlow database and does NOT query the chain (chain integration is OFF in the app).

### Deployed contract (Sepolia)
- Network: Sepolia (chain id 11155111)
- Contract: `0xCA8f44c292b06Bd44EDFD841f286dB06aBe728c3`
- Deploy tx: `0x88ad0b7d2a1b66798f40e5df6dc6ef0ebcd05f35cbe44168761df7862ab06f3d`
- Etherscan contract: https://sepolia.etherscan.io/address/0xca8f44c292b06bd44edfd841f286db06abe728c3
- Etherscan deploy tx: https://sepolia.etherscan.io/tx/0x88ad0b7d2a1b66798f40e5df6dc6ef0ebcd05f35cbe44168761df7862ab06f3d

### Verify EF-2026-A2B3C4D5 from terminal (reads the recorded commitment)
The demo commitment values are recorded in `blockchain/deployments/demo-certificate.json` (not secrets). The verify script recomputes the commitment and reads on-chain status.

Git Bash (recommended, uses `blockchain/scripts/verify.sh`):
```bash
cd /d/Coding/EduFlow
export PATH="/c/Users/C.W/.foundry/bin:$PATH"
export SEPOLIA_RPC_URL="https://ethereum-sepolia-rpc.publicnode.com"
export CONTRACT_ADDRESS="0xCA8f44c292b06Bd44EDFD841f286dB06aBe728c3"
bash blockchain/scripts/verify.sh EF-2026-A2B3C4D5 6ef4e627-7d34-4d00-8b28-aa308c67a3e4 ca8adb64-b7a7-4912-8e85-0c5b32b94c47 1796655282 0xf57c61f308b580920c21242daf7b60ad0dcf7f8ee751df742ff3c72b6d6238ec
```
Expected:
- commitment: `0x4ceea4cd0c6f3422bf1211e7e5180a32e65ac1c55b3044efa29cfa5886e3205f`
- status: `1` (Valid), issuedAt non-zero, revokedAt `0`

PowerShell equivalent (no bash needed):
```powershell
$env:Path = "C:\Users\C.W\.foundry\bin;$env:Path"
$rpc = "https://ethereum-sepolia-rpc.publicnode.com"
$cert = Get-Content D:\Coding\EduFlow\blockchain\deployments\demo-certificate.json -Raw | ConvertFrom-Json
$registry = (Get-Content D:\Coding\EduFlow\blockchain\deployments\sepolia.json -Raw | ConvertFrom-Json).contractAddress
$encoded = cast abi-encode "f(string,string,string,string,uint64,bytes32)" "EDUFLOW-CERT-V1" $cert.certificateCode $cert.courseId $cert.studentId ([uint64]$cert.issuedAtUnix) $cert.salt
$commit = (cast keccak $encoded).Trim()
"commitment: $commit"
cast call $registry "status(bytes32)((uint8,uint64,uint64))" $commit --rpc-url $rpc
```

### Revoke a THROWAWAY test commitment (do NOT revoke EF-2026-A2B3C4D5)
IMPORTANT: do NOT revoke `EF-2026-A2B3C4D5`. Revoking it on-chain would make the chain say Revoked while the website `/verify/EF-2026-A2B3C4D5` still shows the DB-issued certificate as Active.

Use the already-tested throwaway commitment from the demo record (safe, not the real cert):
```powershell
$env:Path = "C:\Users\C.W\.foundry\bin;$env:Path"
$rpc = "https://ethereum-sepolia-rpc.publicnode.com"
$registry = "0xCA8f44c292b06Bd44EDFD841f286dB06aBe728c3"
$test = "0x6cc1bb5df8349899bdcf3f4e855ebb6e95aa8f37170480a63d9f2fd267a06d11"
# read status (should be Revoked now: 2)
cast call $registry "status(bytes32)((uint8,uint64,uint64))" $test --rpc-url $rpc
```
Expected for that throwaway: status `2` (Revoked) with issuedAt/revokedAt timestamps. Reference txs:
- issue: https://sepolia.etherscan.io/tx/0xa20eceeb9dbfc26bc5be23319b1e4b5897a8cb2737db3f65067e907f4b7cd667
- revoke: https://sepolia.etherscan.io/tx/0x939b5e395f14c44917c90e5115f8c5576b6c2caf9b38c751e1ecdaed791ea950

If you need to demonstrate a live revoke during the talk, issue a NEW random throwaway commitment (not the EF-2026 code), show status 1, revoke it, show status 2 — and never touch the EF-2026-A2B3C4D5 commitment.

## 8) Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `pg_isready` fails / connection refused | Postgres not running | Start with the `Start-Process pg_ctl` command above; check `D:\Tools\pgdata.log`; confirm port 5432 not used by another Postgres. |
| `password authentication failed for user "eduflow"` | wrong DB creds / wrong local DB | Check `backend/.env` `DATABASE_URL`; use the local `eduflow` user/DB created for this machine. |
| Login returns "Invalid email or password" | Wrong password, or DB not seeded, or backend on wrong DB | Use `EduFlow2026dev`; re-run `go run ./cmd/seed`; confirm backend health and DB. |
| Login page has no "demo" quick-fill | You are in REAL mode (`VITE_USE_MOCKS/DEMO=false`) | This is expected in real mode; enter credentials manually. Switch to mock only if needed. |
| 429 Too Many Requests on login/refresh | Rate limit hit during repeated retries | Wait a minute and retry once; avoid hammering login; confirm correct password before retrying. |
| Browser calls fail / CORS error | Frontend opened as `127.0.0.1` but `ALLOWED_ORIGINS` allows only `localhost` (or vice versa) | Open `http://localhost:5173`; ensure `backend/.env` `ALLOWED_ORIGINS` includes the exact origin; restart backend after env change. |
| Frontend shows demo/fake data unexpectedly | Mock mode still enabled | Set `VITE_USE_MOCKS=false` and `VITE_USE_DEMO=false`, restart Vite, hard-refresh. |
| `go` / `npm` / `cast` not found | Tool not on PATH in current terminal | Use full paths: `D:\Tools\pgsql\bin\...`, `C:\Users\C.W\.foundry\bin\cast.exe`; reopen terminal after PATH changes. |
| `forge`/`cast` not on PATH (Git Bash) | Foundry installed but not exported in bash | `export PATH="/c/Users/C.W/.foundry/bin:$PATH"` |
| Port 8080 / 5173 / 5432 already in use | Previous process still running | Find with `Get-NetTCPConnection -LocalPort 8080,5173,5432 -State Listen`; stop only the conflicting EduFlow/Postgres process. |
| `migrate`/`seed` fails | DB down or bad env | Confirm `pg_isready`; confirm `backend/.env` `DATABASE_URL`; run from `backend/` dir. |

## 9) Shut down (after demo)
1. Stop frontend: `Ctrl+C` in Vite terminal.
2. Stop backend: `Ctrl+C` in `go run ./cmd/server` terminal.
3. Stop PostgreSQL (portable):
```powershell
D:\Tools\pgsql\bin\pg_ctl.exe -D D:\Tools\pgdata stop -m fast
```
4. Confirm down:
```powershell
D:\Tools\pgsql\bin\pg_isready.exe -U eduflow -d eduflow
```
(should report no response / not accepting connections)

## 10) 10-item checklist (10 minutes before presenting)

- [ ] Postgres up: `D:\Tools\pgsql\bin\pg_isready.exe -U eduflow -d eduflow` => accepting connections.
- [ ] `backend/.env` has real `JWT_SECRET` and `SEED_PASSWORD=EduFlow2026dev` (local only); no secrets shown on screen.
- [ ] `ALLOWED_ORIGINS` includes `http://localhost:5173`.
- [ ] Backend running: `Invoke-RestMethod http://localhost:8080/api/v1/health` => ok/up.
- [ ] DB migrated/seeded: `go run ./cmd/migrate version` shows current version; seed prints demo certificate `EF-2026-A2B3C4D5`.
- [ ] Frontend `.env` is REAL mode: `VITE_USE_MOCKS=false`, `VITE_USE_DEMO=false`; Vite restarted after edits.
- [ ] Browser open at `http://localhost:5173` (localhost, not 127.0.0.1), hard-refreshed.
- [ ] Quick smoke login works for `student@eduflow.dev` / `EduFlow2026dev`; Performance shows grade rows.
- [ ] Public verify page works: `/verify/EF-2026-A2B3C4D5` shows Active / Marwan Ashour / React Fundamentals.
- [ ] Blockchain proof ready: `cast` command ready (Foundry bin on PATH in terminal) and Etherscan contract/tx links open; do NOT revoke EF-2026-A2B3C4D5.

## Notes / honest limits
- The on-chain record is a commitment hash only (privacy-preserving). It proves the commitment was issued/revoked by the contract owner, not the human meaning of the certificate.
- The web verify page is DB-backed today; chain status is verified via `cast`/Etherscan. Chain integration in app runtime is OFF by design for demo safety.
- Never commit `backend/.env`, `blockchain/.env`, private keys, uploads, or node_modules.
