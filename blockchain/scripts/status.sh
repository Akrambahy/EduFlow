#!/usr/bin/env bash
set -euo pipefail

if [ -z "${SEPOLIA_RPC_URL:-}" ] || [ -z "${CONTRACT_ADDRESS:-}" ]; then
  echo "SEPOLIA_RPC_URL and CONTRACT_ADDRESS must be set" >&2
  exit 1
fi
if [ -z "${1:-}" ]; then
  echo "usage: ./scripts/status.sh <commitment-bytes32>" >&2
  exit 1
fi

cast call "$CONTRACT_ADDRESS" "status(bytes32)(uint8,uint64,uint64)" "$1" --rpc-url "$SEPOLIA_RPC_URL"