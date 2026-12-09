#!/usr/bin/env bash
set -euo pipefail

if [ -z "${SEPOLIA_RPC_URL:-}" ] || [ -z "${CONTRACT_ADDRESS:-}" ]; then
  echo "SEPOLIA_RPC_URL and CONTRACT_ADDRESS must be set" >&2
  exit 1
fi
if [ "$#" -ne 5 ]; then
  echo "usage: ./scripts/verify.sh <certificateCode> <courseId-uuid> <studentId-uuid> <issuedAtUnix> <salt-bytes32>" >&2
  exit 1
fi

CODE="$1"
COURSE_ID="$2"
STUDENT_ID="$3"
ISSUED_AT_UNIX="$4"
SALT="$5"

ENCODED=$(cast abi-encode "f(string,string,string,string,uint64,bytes32)" "EDUFLOW-CERT-V1" "$CODE" "$COURSE_ID" "$STUDENT_ID" "$ISSUED_AT_UNIX" "$SALT")
COMMITMENT=$(cast keccak "$ENCODED")

echo "commitment: $COMMITMENT"
echo "status (0=None,1=Valid,2=Revoked), issuedAt, revokedAt:"
cast call "$CONTRACT_ADDRESS" "status(bytes32)(uint8,uint64,uint64)" "$COMMITMENT" --rpc-url "$SEPOLIA_RPC_URL"