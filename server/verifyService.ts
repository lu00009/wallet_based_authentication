import { ethers } from 'ethers';
import { createSimulatedSignature, parseSiweMessage } from '../shared/siwe.js';
import type {
  AuthMode,
  VerificationCheck,
  VerifyResponse,
} from '../shared/types.js';
import { nonceStore } from './nonceStore.js';

interface VerifyParams {
  message: string;
  signature: string;
  expectedHosts: string[];
  mode: AuthMode;
}

function buildInitialChecks(): VerificationCheck[] {
  return [
    {
      id: 'receive',
      label: 'Receive message & signature',
      status: 'pending',
      detail: 'Waiting for payload',
    },
    {
      id: 'structure',
      label: 'Validate EIP-4361 message structure',
      status: 'pending',
      detail: 'Pending',
    },
    {
      id: 'domain',
      label: 'Validate domain binding',
      status: 'pending',
      detail: 'Pending',
    },
    {
      id: 'nonce',
      label: 'Validate single-use nonce',
      status: 'pending',
      detail: 'Pending',
    },
    {
      id: 'expiration',
      label: 'Check expiration timestamp',
      status: 'pending',
      detail: 'Pending',
    },
    {
      id: 'recover',
      label: 'Recover Ethereum address from signature',
      status: 'pending',
      detail: 'Pending',
    },
    {
      id: 'compare',
      label: 'Compare recovered vs claimed address',
      status: 'pending',
      detail: 'Pending',
    },
    {
      id: 'mark_used',
      label: 'Mark nonce as used (invalidate replay)',
      status: 'pending',
      detail: 'Pending',
    },
  ];
}

function updateCheck(
  checks: VerificationCheck[],
  id: VerificationCheck['id'],
  status: VerificationCheck['status'],
  detail: string
): void {
  const item = checks.find((c) => c.id === id);
  if (item) {
    item.status = status;
    item.detail = detail;
  }
}

/**
 * Verifies an EIP-4361 sign-in payload and produces a step-by-step audit trail
 * for every security check on the backend.
 */
export function verifyAuthPayload({
  message,
  signature,
  expectedHosts,
  mode,
}: VerifyParams): { httpStatus: number; body: VerifyResponse } {
  const checks = buildInitialChecks();

  // 1. Receive message and signature
  if (
    typeof message !== 'string' ||
    !message.trim() ||
    typeof signature !== 'string' ||
    !signature.trim()
  ) {
    updateCheck(
      checks,
      'receive',
      'failed',
      'Missing or empty "message" or "signature" field in request body.'
    );
    return {
      httpStatus: 400,
      body: {
        success: false,
        message: 'Both message and signature are required.',
        code: 'MISSING_FIELDS',
        mode,
        checks,
      },
    };
  }
  updateCheck(
    checks,
    'receive',
    'passed',
    `Received ${message.length} byte SIWE message and ${signature.length} char signature.`
  );

  // 2. Validate EIP-4361 message structure
  const parsed = parseSiweMessage(message);
  if (!parsed.valid || !parsed.fields) {
    updateCheck(checks, 'structure', 'failed', parsed.error ?? 'Invalid SIWE message structure.');
    return {
      httpStatus: 400,
      body: {
        success: false,
        message: parsed.error ?? 'Invalid SIWE message format.',
        code: 'INVALID_SIWE_FORMAT',
        mode,
        checks,
      },
    };
  }
  const fields = parsed.fields;
  updateCheck(
    checks,
    'structure',
    'passed',
    `Parsed EIP-4361 message (version ${fields.version}, chainId ${fields.chainId}).`
  );

  // 3. Validate domain
  const normalizedDomain = fields.domain.toLowerCase();
  const domainAllowed = expectedHosts.some((h) => h.toLowerCase() === normalizedDomain);
  if (!domainAllowed) {
    updateCheck(
      checks,
      'domain',
      'failed',
      `Domain "${fields.domain}" does not match expected server host(s): ${expectedHosts.join(', ')}.`
    );
    return {
      httpStatus: 401,
      body: {
        success: false,
        message: `Domain mismatch: expected ${expectedHosts[0]}, got ${fields.domain}.`,
        code: 'DOMAIN_MISMATCH',
        mode,
        claimedAddress: fields.address,
        checks,
      },
    };
  }
  updateCheck(checks, 'domain', 'passed', `Domain "${fields.domain}" matches application host.`);

  // 4. Validate nonce exists and is unused
  const nonceRecord = nonceStore.get(fields.nonce);
  if (!nonceRecord) {
    updateCheck(
      checks,
      'nonce',
      'failed',
      `Nonce "${fields.nonce}" was not issued by this server or has expired from memory.`
    );
    return {
      httpStatus: 401,
      body: {
        success: false,
        message: 'Unknown or unrecognized nonce.',
        code: 'NONCE_NOT_FOUND',
        mode,
        claimedAddress: fields.address,
        checks,
      },
    };
  }

  if (nonceRecord.address.toLowerCase() !== fields.address.toLowerCase()) {
    updateCheck(
      checks,
      'nonce',
      'failed',
      `Nonce "${fields.nonce}" was issued for ${nonceRecord.address}, not ${fields.address}.`
    );
    return {
      httpStatus: 401,
      body: {
        success: false,
        message: 'Nonce does not belong to the claimed Ethereum address.',
        code: 'NONCE_ADDRESS_MISMATCH',
        mode,
        claimedAddress: fields.address,
        checks,
      },
    };
  }

  if (nonceRecord.used) {
    updateCheck(
      checks,
      'nonce',
      'failed',
      `Replay detected: nonce "${fields.nonce}" was already consumed at ${nonceRecord.usedAt}.`
    );
    return {
      httpStatus: 401,
      body: {
        success: false,
        message: 'Replay attack rejected: this nonce has already been used.',
        code: 'NONCE_ALREADY_USED',
        mode,
        claimedAddress: fields.address,
        checks,
      },
    };
  }
  updateCheck(
    checks,
    'nonce',
    'passed',
    `Nonce "${fields.nonce}" found in store and has not been used.`
  );

  // 5. Check expiration
  const now = Date.now();
  const messageExpiryMs = Date.parse(fields.expirationTime);
  const serverExpiryMs = Date.parse(nonceRecord.expiresAt);
  if (Number.isNaN(messageExpiryMs) || messageExpiryMs <= now || serverExpiryMs <= now) {
    const expiredAt = !Number.isNaN(messageExpiryMs) ? fields.expirationTime : nonceRecord.expiresAt;
    updateCheck(
      checks,
      'expiration',
      'failed',
      `Nonce expired at ${expiredAt} (current server time: ${new Date(now).toISOString()}).`
    );
    return {
      httpStatus: 401,
      body: {
        success: false,
        message: 'Authentication failed: sign-in message or nonce has expired.',
        code: 'NONCE_EXPIRED',
        mode,
        claimedAddress: fields.address,
        checks,
      },
    };
  }
  updateCheck(
    checks,
    'expiration',
    'passed',
    `Valid until ${fields.expirationTime} (${Math.round((serverExpiryMs - now) / 1000)}s remaining).`
  );

  // 6 & 7. Recover Ethereum address and compare against claimed address
  if (mode === 'simulated') {
    const expectedSimSig = createSimulatedSignature(message, fields.address);
    const sigFormatValid = /^0x[0-9a-fA-F]{130}$/.test(signature);

    if (!sigFormatValid || signature.toLowerCase() !== expectedSimSig.toLowerCase()) {
      updateCheck(
        checks,
        'recover',
        'failed',
        sigFormatValid
          ? 'Simulated verification: signature bytes do not match the expected simulated signature for this message (tampering detected).'
          : 'Invalid signature format: expected a 65-byte (132-char) hex string.'
      );
      updateCheck(
        checks,
        'compare',
        'failed',
        'Verification aborted because signature payload was altered or malformed.'
      );
      return {
        httpStatus: 401,
        body: {
          success: false,
          message: 'Signature verification failed: signature does not match the signed message.',
          code: 'INVALID_SIGNATURE',
          mode: 'simulated',
          claimedAddress: fields.address,
          checks,
        },
      };
    }

    updateCheck(
      checks,
      'recover',
      'simulated',
      'SIMULATED MODE: Mock signature matched demo digest. Real ECDSA ecrecover skipped (connect MetaMask for cryptographic verification).'
    );
    updateCheck(
      checks,
      'compare',
      'simulated',
      `SIMULATED MODE: Address ${fields.address} accepted for educational walkthrough only (not cryptographically verified).`
    );
  } else {
    // Real MetaMask / ECDSA cryptographic signature recovery via ethers.verifyMessage
    let recoveredAddress: string;
    try {
      recoveredAddress = ethers.getAddress(ethers.verifyMessage(message, signature));
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Malformed ECDSA signature.';
      updateCheck(
        checks,
        'recover',
        'failed',
        `ECDSA ecrecover failed: ${reason}`
      );
      updateCheck(
        checks,
        'compare',
        'failed',
        'Cannot compare addresses because signature could not be recovered.'
      );
      return {
        httpStatus: 401,
        body: {
          success: false,
          message: 'Cryptographic signature recovery failed (tampered or malformed signature).',
          code: 'INVALID_SIGNATURE',
          mode: 'metamask',
          claimedAddress: fields.address,
          checks,
        },
      };
    }

    updateCheck(
      checks,
      'recover',
      'passed',
      `ECDSA ecrecover derived signer address ${recoveredAddress}.`
    );

    if (recoveredAddress.toLowerCase() !== fields.address.toLowerCase()) {
      updateCheck(
        checks,
        'compare',
        'failed',
        `Mismatch: recovered ${recoveredAddress} != claimed ${fields.address}.`
      );
      return {
        httpStatus: 401,
        body: {
          success: false,
          message: `Signature verification failed: recovered ${recoveredAddress}, expected ${fields.address}.`,
          code: 'SIGNATURE_MISMATCH',
          mode: 'metamask',
          recoveredAddress,
          claimedAddress: fields.address,
          checks,
        },
      };
    }

    updateCheck(
      checks,
      'compare',
      'passed',
      `Recovered address ${recoveredAddress} matches claimed address.`
    );
  }

  // 8. Mark nonce as used so it can never be replayed
  nonceStore.markUsed(fields.nonce);
  updateCheck(
    checks,
    'mark_used',
    'passed',
    `Nonce "${fields.nonce}" invalidated in store (single-use enforced).`
  );

  const authenticatedAt = new Date().toISOString();
  return {
    httpStatus: 200,
    body: {
      success: true,
      message:
        mode === 'simulated'
          ? 'Authentication successful (Simulated Mode — not cryptographically verified)'
          : 'Authentication successful',
      mode,
      user: {
        address: fields.address,
        chainId: fields.chainId,
        authenticatedAt,
      },
      claimedAddress: fields.address,
      checks,
    },
  };
}
