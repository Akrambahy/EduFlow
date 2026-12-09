# EduFlow Certificate Registry (Blockchain)

This folder is a small, standalone Foundry module for the EduFlow final project demo. It anchors certificate authenticity on Sepolia by storing a commitment hash on-chain. It is intentionally simple.

## What this proves (and what it does not)

- Proves (on-chain): a commitment was recorded by the issuer and whether it was later revoked.
- Does **not** prove: that the original off-chain certificate claim was true, that the issuer key was not misused, or anything about the holder beyond what the off-chain system already asserts.
- Students have **no wallets** and never interact with the chain. A single issuer key (testnet, from environment variables) is the only account that writes.

## Why a registry, not one NFT per certificate

- Students have no wallets, so minting to them adds friction and support risk.
- NFTs/tokens are transferable by default; a certificate is not meant to be tradable.
- Public token metadata would leak personal data; this design puts **no personal data on chain**.
- A tiny owner-controlled registry is cheaper and easier to audit than a token contract.

## Privacy and commitment (SRS 14 / 10.3)

Nothing personal goes on chain (no name, no email, no grade). Only a `bytes32` commitment. Each certificate includes a random 32-byte `salt` stored in our database, so the hash cannot be guessed/brute-forced from public certificate fields.

Commitment (identical in Solidity tests, the scripts, and the Go backend):

```
commitment = keccak256(
  abi.encode(
    "EDUFLOW-CERT-V1",
    certificateCode,   // string, e.g. EF-2026-A2B3C4D5
    courseId,          // string UUID
    studentId,         // string UUID
    issuedAtUnix,      // uint64 (unix seconds)
    salt               // bytes32 (random, stored in DB)
  )
)
```

Fixed test vector (must match Solidity and Go):

- certificateCode = `EF-2026-A2B3C4D5`
- courseId        = `aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa`
- studentId       = `bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb`
- issuedAtUnix    = `1765065600`
- salt            = `0x0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20`
- commitment      = `0xe8e89f59a8fb9ce26e169d88b0a6dc9eba441686ff93c7813693eecfa2171524`

## Contract

`src/CertificateRegistry.sol` (Solidity ^0.8.24, no external deps besides forge-std for tests/scripts):

- `owner` + `onlyOwner` + custom errors + `transferOwnership`
- `issue(bytes32 commitment)` -> stores `issuedAt`, emits `Issued`
- `revoke(bytes32 commitment)` -> stores `revokedAt`, emits `Revoked`
- `status(bytes32 commitment)` -> `(Status {None,Valid,Revoked}, issuedAt, revokedAt)`

No NFT, no batch, no upgradeability.

## Run tests

```bash
cd blockchain
forge install          # installs forge-std into lib/ (fresh clone)
forge test -vv
forge fmt --check
```

## Deploy (Sepolia)

The feature is OFF by default in the app; deploying the contract does not change app behavior.

1. Copy the example env and fill values (never commit `.env`):
   ```bash
   cp .env.example .env
   # set SEPOLIA_RPC_URL, PRIVATE_KEY (throwaway testnet key), CHAIN_ID=11155111
   # optional: ETHERSCAN_API_KEY for verification
   ```
   On Windows PowerShell you can copy with `Copy-Item .env.example .env`. You can also keep secrets outside the repo and copy them in: `Copy-Item D:\Coding\blockchain.env .env`.
2. Confirm the deployer and network (never print the private key):
   ```bash
   cast wallet address --private-key $PRIVATE_KEY
   cast chain-id --rpc-url $SEPOLIA_RPC_URL        # must be 11155111
   cast balance <DEPLOYER_ADDRESS> --rpc-url $SEPOLIA_RPC_URL
   ```
3. Broadcast (only after confirming address + chain id + balance):
   ```bash
   forge script script/Deploy.s.sol:Deploy --rpc-url $SEPOLIA_RPC_URL --broadcast
   ```
4. (Optional) verify source on Etherscan:
   ```bash
   forge verify-contract <CONTRACT_ADDRESS> src/CertificateRegistry.sol:CertificateRegistry \
     --chain sepolia --etherscan-api-key $ETHERSCAN_API_KEY
   ```
5. Record the deployed address and tx hash in `deployments/sepolia.json` and in the "Deployment" section below.

## Manual verify / demo scripts (cast)

All scripts read `SEPOLIA_RPC_URL` and `CONTRACT_ADDRESS` from the environment (and `PRIVATE_KEY` for write scripts). Run from `blockchain/` after loading `.env`.

```bash
# status by raw commitment
./scripts/status.sh 0x<commitment>

# issue / revoke (owner only; broadcasts a tx)
./scripts/issue.sh  0x<commitment>
./scripts/revoke.sh 0x<commitment>

# compute commitment from certificate fields + salt, then query status
./scripts/verify.sh EF-2026-A2B3C4D5 <course-uuid> <student-uuid> <issuedAtUnix> 0x<salt>
```

`verify.sh` recomputes the commitment with the exact formula above and calls `status(commitment)` on the contract.

## Deployment

- Network: Sepolia (chain id 11155111)
- Contract address: _pending deployment_
- Deployment tx: _pending_
- Etherscan: _pending_

## Limitations

- Single issuer key is a trust/operational risk (testnet demo only).
- On-chain state only reflects what the issuer recorded; it does not validate off-chain data.
- Revocation is permanent in this simple design.
- RPC availability affects reads; the backend must treat chain as optional and non-blocking.