#!/usr/bin/env bash
set -euo pipefail

BACKEND_BASE="${BACKEND_BASE:-http://127.0.0.1:8080/api/v1}"
FRONTEND_BASE="${FRONTEND_BASE:-http://127.0.0.1:5173}"
PASSWORD="${SEED_PASSWORD:-EduFlow2026dev}"

echo "== health =="
curl -fsS "$BACKEND_BASE/health"
echo

login() {
  local email="$1"
  curl -fsS -X POST "$BACKEND_BASE/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$email\",\"password\":\"$PASSWORD\"}"
}

echo "== role logins =="
for role in admin instructor mentor tracker student; do
  resp=$(login "$role@eduflow.dev")
  token=$(printf '%s' "$resp" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
  if [ -z "$token" ]; then
    echo "login failed for $role" >&2
    exit 1
  fi
  echo "$role ok"
done

echo "== sample authenticated reads =="
student=$(login "student@eduflow.dev")
student_token=$(printf '%s' "$student" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
student_id=$(printf '%s' "$student" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p' | head -n1)
auth="Authorization: Bearer $student_token"
curl -fsS "$BACKEND_BASE/courses?limit=5" -H "$auth" >/dev/null && echo "courses ok"
curl -fsS "$BACKEND_BASE/enrollments?studentId=$student_id&limit=20" -H "$auth" >/dev/null && echo "enrollments ok"
curl -fsS "$BACKEND_BASE/notifications?limit=5" -H "$auth" >/dev/null && echo "notifications ok"
curl -fsS "$BACKEND_BASE/certificates?limit=5" -H "$auth" >/dev/null && echo "certificates ok"

echo "== frontend =="
curl -fsS "$FRONTEND_BASE/login" >/dev/null && echo "frontend login page ok"

echo "smoke passed"