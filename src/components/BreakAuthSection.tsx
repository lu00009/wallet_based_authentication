import { AlertOctagon, Clock, CopyCheck, FileWarning, Play, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { useState } from 'react';
import { formatSiweMessage } from '../../shared/siwe';
import type { AuthMode, InspectorEntry, SiweFields, VerifyResponse } from '../../shared/types';
import { SIMULATED_CHAIN_ID, SIMULATED_WALLET_ADDRESS } from '../constants/steps';
import {
  requestNonceFromBackend,
  signWithWallet,
  verifySignatureWithBackend,
} from '../services/authClient';

interface BreakAuthSectionProps {
  mode: AuthMode;
  address: string | null;
  chainId: number | null;
  lastValidAuth: {
    message: string;
    signature: string;
    mode: AuthMode;
  } | null;
  onInspectEntry: (entry: InspectorEntry) => void;
}

interface ExperimentResult {
  status: number;
  body: VerifyResponse;
  requestBody: { message: string; signature: string };
}

function flipOneHexChar(sig: string): string {
  if (!sig || sig.length < 10) return sig;
  const idx = 10;
  const current = sig[idx].toLowerCase();
  const replacement = current === 'a' ? 'b' : 'a';
  return sig.slice(0, idx) + replacement + sig.slice(idx + 1);
}

export function BreakAuthSection({
  mode,
  address,
  chainId,
  lastValidAuth,
  onInspectEntry,
}: BreakAuthSectionProps) {
  const activeAddress = address ?? SIMULATED_WALLET_ADDRESS;
  const activeChainId = chainId ?? SIMULATED_CHAIN_ID;

  // Experiment 1: Replay Attack
  const [replayLoading, setReplayLoading] = useState(false);
  const [replayResult, setReplayResult] = useState<ExperimentResult | null>(null);
  const [replayNote, setReplayNote] = useState<string | null>(null);

  // Experiment 2: Signature Tampering
  const [tamperLoading, setTamperLoading] = useState(false);
  const [tamperMessage, setTamperMessage] = useState<string>('');
  const [tamperSignature, setTamperSignature] = useState<string>('');
  const [originalSignature, setOriginalSignature] = useState<string>('');
  const [tamperMode, setTamperMode] = useState<AuthMode>(mode);
  const [tamperResult, setTamperResult] = useState<ExperimentResult | null>(null);

  // Experiment 3: Expired Nonce
  const [expiredLoading, setExpiredLoading] = useState(false);
  const [expiredResult, setExpiredResult] = useState<ExperimentResult | null>(null);

  const buildMessage = (nonce: string, issuedAt: string, expiresAt: string): string => {
    const fields: SiweFields = {
      domain: window.location.host,
      address: activeAddress,
      statement:
        'Sign in to Wallet-Based Authentication Demo. This request will not trigger a blockchain transaction or cost any gas fees.',
      uri: window.location.origin,
      version: '1',
      chainId: activeChainId,
      nonce,
      issuedAt,
      expirationTime: expiresAt,
    };
    return formatSiweMessage(fields);
  };

  const pushToInspector = (
    title: string,
    summary: string,
    whyItMatters: string,
    reqBody: unknown,
    resCapture: { status: number; statusText: string; ok: boolean; responseHeaders: Record<string, string>; body: VerifyResponse },
    usedMode: AuthMode
  ) => {
    onInspectEntry({
      id: `attack-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      stepNumber: 6,
      stepTitle: title,
      timestamp: new Date().toISOString(),
      sender: 'Frontend',
      receiver: 'Backend',
      mode: usedMode,
      summary,
      whyItMatters,
      request: {
        method: 'POST',
        endpoint: '/api/auth/verify',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Auth-Mode': usedMode,
        },
        body: reqBody,
      },
      response: {
        status: resCapture.status,
        statusText: resCapture.statusText,
        headers: resCapture.responseHeaders,
        body: resCapture.body,
        ok: resCapture.ok,
      },
    });
  };

  // Experiment 1 handler
  const runReplayAttack = async () => {
    setReplayLoading(true);
    setReplayNote(null);
    try {
      let target = lastValidAuth;

      // If user hasn't completed a login yet, perform one real consumed login first
      if (!target) {
        const simMode: AuthMode = mode === 'metamask' && address ? 'metamask' : 'simulated';
        const nonceRes = await requestNonceFromBackend(activeAddress);
        const msg = buildMessage(
          nonceRes.body.nonce,
          nonceRes.body.issuedAt,
          nonceRes.body.expiresAt
        );
        const sig = await signWithWallet({
          mode: simMode,
          message: msg,
          address: activeAddress,
        });
        await verifySignatureWithBackend({ message: msg, signature: sig, mode: simMode });
        target = { message: msg, signature: sig, mode: simMode };
        setReplayNote(
          'Auto-executed one valid login first to consume a fresh nonce, then immediately replayed that exact payload.'
        );
      } else {
        setReplayNote('Replaying the previously authenticated message and signature.');
      }

      const replayRes = await verifySignatureWithBackend({
        message: target.message,
        signature: target.signature,
        mode: target.mode,
      });

      const reqBody = { message: target.message, signature: target.signature };
      setReplayResult({
        status: replayRes.status,
        body: replayRes.body,
        requestBody: reqBody,
      });

      pushToInspector(
        'Experiment 1: Replay Attack',
        'Re-submitted previously used signature to POST /api/auth/verify',
        'Single-use nonces are marked as used after the first successful verification, so intercepted payloads cannot be replayed.',
        reqBody,
        replayRes,
        target.mode
      );
    } finally {
      setReplayLoading(false);
    }
  };

  // Experiment 2 handlers
  const prepareTamperPayload = async () => {
    setTamperLoading(true);
    setTamperResult(null);
    try {
      const usedMode: AuthMode = mode === 'metamask' && address ? 'metamask' : 'simulated';
      const nonceRes = await requestNonceFromBackend(activeAddress);
      const msg = buildMessage(
        nonceRes.body.nonce,
        nonceRes.body.issuedAt,
        nonceRes.body.expiresAt
      );
      const sig = await signWithWallet({
        mode: usedMode,
        message: msg,
        address: activeAddress,
      });
      setTamperMessage(msg);
      setOriginalSignature(sig);
      setTamperSignature(flipOneHexChar(sig));
      setTamperMode(usedMode);
    } finally {
      setTamperLoading(false);
    }
  };

  const runTamperAttack = async () => {
    setTamperLoading(true);
    try {
      let msg = tamperMessage;
      let sig = tamperSignature;
      let usedMode = tamperMode;

      if (!msg || !sig) {
        usedMode = mode === 'metamask' && address ? 'metamask' : 'simulated';
        const nonceRes = await requestNonceFromBackend(activeAddress);
        msg = buildMessage(
          nonceRes.body.nonce,
          nonceRes.body.issuedAt,
          nonceRes.body.expiresAt
        );
        const validSig = await signWithWallet({
          mode: usedMode,
          message: msg,
          address: activeAddress,
        });
        sig = flipOneHexChar(validSig);
        setTamperMessage(msg);
        setOriginalSignature(validSig);
        setTamperSignature(sig);
        setTamperMode(usedMode);
      }

      const res = await verifySignatureWithBackend({
        message: msg,
        signature: sig,
        mode: usedMode,
      });

      const reqBody = { message: msg, signature: sig };
      setTamperResult({
        status: res.status,
        body: res.body,
        requestBody: reqBody,
      });

      pushToInspector(
        'Experiment 2: Signature Tampering',
        'Submitted modified signature with 1 altered hex character',
        'Changing even a single bit of a cryptographic signature causes ecrecover to fail or derive an unrelated address.',
        reqBody,
        res,
        usedMode
      );
    } finally {
      setTamperLoading(false);
    }
  };

  // Experiment 3 handler
  const runExpiredNonceAttack = async () => {
    setExpiredLoading(true);
    try {
      const usedMode: AuthMode = mode === 'metamask' && address ? 'metamask' : 'simulated';
      const nonceRes = await requestNonceFromBackend(activeAddress, {
        simulateExpired: true,
      });
      const msg = buildMessage(
        nonceRes.body.nonce,
        nonceRes.body.issuedAt,
        nonceRes.body.expiresAt
      );
      const sig = await signWithWallet({
        mode: usedMode,
        message: msg,
        address: activeAddress,
      });

      const verifyRes = await verifySignatureWithBackend({
        message: msg,
        signature: sig,
        mode: usedMode,
      });

      const reqBody = { message: msg, signature: sig };
      setExpiredResult({
        status: verifyRes.status,
        body: verifyRes.body,
        requestBody: reqBody,
      });

      pushToInspector(
        'Experiment 3: Expired Nonce',
        'Submitted SIWE challenge signed with an expired nonce',
        'Strict server-side expiration checks ensure stale or abandoned sign-in challenges become permanently unusable after a short TTL.',
        reqBody,
        verifyRes,
        usedMode
      );
    } finally {
      setExpiredLoading(false);
    }
  };

  const renderOutcome = (result: ExperimentResult | null) => {
    if (!result) return null;
    const failedCheck = result.body.checks.find((c) => c.status === 'failed');

    return (
      <div className="mt-4 space-y-2.5 rounded-xl border border-red-200 bg-red-50/60 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-800">
            <XCircle className="h-4 w-4 text-red-600" />
            Rejected by Backend
          </span>
          <span className="rounded bg-red-950 px-2 py-0.5 font-mono text-[11px] font-semibold text-red-200">
            HTTP {result.status} · {result.body.code ?? 'REJECTED'}
          </span>
        </div>

        {failedCheck && (
          <div className="rounded-lg border border-red-200 bg-white px-3 py-2 text-[11px]">
            <div className="font-semibold text-neutral-950">
              Failed Check: {failedCheck.label}
            </div>
            <div className="mt-0.5 font-mono text-red-700">{failedCheck.detail}</div>
          </div>
        )}

        <pre className="max-h-40 overflow-auto rounded-lg bg-neutral-950 p-2.5 font-mono text-[11px] text-red-200">
          {JSON.stringify(
            {
              success: result.body.success,
              code: result.body.code,
              message: result.body.message,
              ...(result.body.recoveredAddress
                ? { recoveredAddress: result.body.recoveredAddress }
                : {}),
              ...(result.body.claimedAddress
                ? { claimedAddress: result.body.claimedAddress }
                : {}),
            },
            null,
            2
          )}
        </pre>
      </div>
    );
  };

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-col gap-2 border-b border-neutral-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-orange-500">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-neutral-950">
              Break the Authentication
            </h2>
            <p className="text-xs text-neutral-500">
              Launch live attacks against the Express verification endpoint to see why nonces, cryptographic signatures, and expirations are essential.
            </p>
          </div>
        </div>
        <span className="self-start rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-mono text-[11px] text-neutral-600">
          3 Security Experiments
        </span>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Experiment 1: Replay Attack */}
        <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-orange-600">
                <CopyCheck className="h-3.5 w-3.5" />
                Experiment 1
              </span>
              <span className="rounded bg-neutral-200 px-2 py-0.5 font-mono text-[10px] font-medium text-neutral-700">
                NONCE_ALREADY_USED
              </span>
            </div>
            <h3 className="mt-2 text-base font-bold text-neutral-950">Replay Attack</h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600">
              An attacker intercepts a valid signed login payload and re-sends it to{' '}
              <code className="font-mono text-neutral-900">POST /api/auth/verify</code> to impersonate the user.
            </p>

            {replayNote && (
              <div className="mt-3 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[11px] text-neutral-600">
                {replayNote}
              </div>
            )}

            {renderOutcome(replayResult)}
          </div>

          <div className="mt-4 space-y-3 border-t border-neutral-200 pt-3">
            <p className="text-[11px] leading-relaxed text-neutral-600">
              <strong className="text-neutral-950">Why it fails: </strong>
              The backend marks every nonce as used immediately after its first verification, rejecting any duplicate submission.
            </p>
            <button
              type="button"
              onClick={runReplayAttack}
              disabled={replayLoading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 text-orange-500" />
              {replayLoading ? 'Executing Replay...' : 'Attempt Replay Attack'}
            </button>
          </div>
        </div>

        {/* Experiment 2: Signature Tampering */}
        <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-orange-600">
                <FileWarning className="h-3.5 w-3.5" />
                Experiment 2
              </span>
              <span className="rounded bg-neutral-200 px-2 py-0.5 font-mono text-[10px] font-medium text-neutral-700">
                INVALID_SIGNATURE
              </span>
            </div>
            <h3 className="mt-2 text-base font-bold text-neutral-950">Signature Tampering</h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600">
              Modify a single character in a valid signature and submit it with an unused nonce to observe cryptographic verification failing.
            </p>

            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[10px] font-semibold uppercase text-neutral-500">
                  Signature Hex (Editable)
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={prepareTamperPayload}
                    disabled={tamperLoading}
                    className="inline-flex items-center gap-1 rounded border border-neutral-300 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-700 hover:bg-neutral-50"
                  >
                    <RefreshCw className="h-2.5 w-2.5" />
                    Fresh Sig
                  </button>
                  {tamperSignature && (
                    <button
                      type="button"
                      onClick={() => setTamperSignature((s) => flipOneHexChar(s))}
                      className="rounded border border-orange-300 bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-800 hover:bg-orange-100"
                    >
                      Flip 1 Char
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={2}
                value={tamperSignature}
                onChange={(e) => setTamperSignature(e.target.value)}
                placeholder="Click 'Attempt Tampered Signature' or 'Fresh Sig' to generate & flip 1 char..."
                className="w-full rounded-lg border border-neutral-300 bg-white p-2 font-mono text-[11px] text-neutral-900 focus:border-orange-500 focus:outline-none"
              />
              {originalSignature && tamperSignature !== originalSignature && (
                <div className="text-[10px] font-medium text-orange-700">
                  Modified from original signature (differs from wallet output).
                </div>
              )}
            </div>

            {renderOutcome(tamperResult)}
          </div>

          <div className="mt-4 space-y-3 border-t border-neutral-200 pt-3">
            <p className="text-[11px] leading-relaxed text-neutral-600">
              <strong className="text-neutral-950">Why it fails: </strong>
              ECDSA signatures are mathematically bound to the exact message hash and private key. Altering one hex character produces an invalid signature or wrong recovered address.
            </p>
            <button
              type="button"
              onClick={runTamperAttack}
              disabled={tamperLoading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              {tamperLoading ? 'Verifying Tampered...' : 'Attempt Tampered Signature'}
            </button>
          </div>
        </div>

        {/* Experiment 3: Expired Nonce */}
        <div className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase text-orange-600">
                <Clock className="h-3.5 w-3.5" />
                Experiment 3
              </span>
              <span className="rounded bg-neutral-200 px-2 py-0.5 font-mono text-[10px] font-medium text-neutral-700">
                NONCE_EXPIRED
              </span>
            </div>
            <h3 className="mt-2 text-base font-bold text-neutral-950">Expired Nonce</h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600">
              Simulate a sign-in challenge whose{' '}
              <code className="font-mono text-neutral-900">Expiration Time</code> is in the past and submit it to the backend.
            </p>

            {renderOutcome(expiredResult)}
          </div>

          <div className="mt-4 space-y-3 border-t border-neutral-200 pt-3">
            <p className="text-[11px] leading-relaxed text-neutral-600">
              <strong className="text-neutral-950">Why it fails: </strong>
              Even with a valid signature and unused nonce, the backend compares the expiration timestamp against server UTC time and rejects stale challenges.
            </p>
            <button
              type="button"
              onClick={runExpiredNonceAttack}
              disabled={expiredLoading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
            >
              <Clock className="h-3.5 w-3.5 text-orange-500" />
              {expiredLoading ? 'Testing Expired Nonce...' : 'Simulate Expired Nonce'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
