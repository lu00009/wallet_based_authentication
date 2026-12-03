# Wallet-Based Authentication (Interactive EIP-4361 Demo)

An educational, interactive developer dashboard demonstrating the complete Ethereum (MetaMask) wallet authentication lifecycle step by step across Frontend, MetaMask Wallet, and Express Backend.

## Features

- **7-Step Lifecycle Walkthrough**:
  1. Connect Wallet (`eth_requestAccounts`)
  2. Request Single-Use Nonce (`POST /api/auth/nonce`)
  3. Generate EIP-4361 (SIWE) Sign-In Message with 9-field breakdown
  4. Request Wallet Signature (`personal_sign`, with interactive Simulated MetaMask Approval Window when MetaMask is unavailable)
  5. Send Signature to Backend (`POST /api/auth/verify`)
  6. Granular 8-Check Backend Verification (`ecrecover` in live MetaMask mode; clearly labeled simulated check in Simulation Mode)
  7. Create Authenticated Session (`express-session` `HttpOnly` cookie + `GET /api/auth/session` / `POST /api/auth/logout`)
- **Two-Panel API Request & Response Inspector**: Inspects every HTTP/JSON-RPC request and response (method, endpoint, headers, status code, JSON body, chronological timeline, expand/collapse controls).
- **Visual Communication Flow Diagram**: Animated directional arrows highlighting the active participant and data direction.
- **Break the Authentication (Security Experiments)**:
  - **Experiment 1: Replay Attack** — Attempts to reuse a consumed nonce (`NONCE_ALREADY_USED`).
  - **Experiment 2: Signature Tampering** — Modifies one hex character of the signature (`INVALID_SIGNATURE`).
  - **Experiment 3: Expired Nonce** — Tests a challenge with an expired timestamp (`NONCE_EXPIRED`).
- **MetaMask & Simulation Mode**: Uses real MetaMask + `ethers.verifyMessage` when MetaMask is available, and provides an explicitly labeled Simulation Mode when MetaMask is absent.

## Running Locally

```bash
pnpm install
pnpm dev
```

- Frontend (Vite + React + Tailwind): `http://localhost:5173`
- Backend API (Express + Ethers.js): `http://localhost:3001`

## Build & Typecheck

```bash
pnpm typecheck
pnpm build
pnpm start
```
