#!/usr/bin/env bash
set -euo pipefail

if [ -z "${SEPOLIA_RPC_URL:-}" ] || [ -z "${CONTRACT_ADDRESS:-}" ] || [ -z "${PRIVATE_KEY:-}" ]; then
  echo "SEPOLIA_RPC_URL, CONTRACT_ADDRESS, and PRIVATE_KEY must be set" >&2
  exit 1
fi
if [ -z "${1:-}" ]; then
  echo "usage: ./scripts/revoke.sh <commitment-bytes32>" >&2
  exit 1
fi

cast send "$CONTRACT_ADDRESS" "revoke(bytes32)" "$1" --rpc-url "$SEPOLIA_RPC_URL" --private-key "$PRIVATE_KEY"