import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AuthMode,
  AuthStatus,
  SessionResponse,
  SiweFields,
  VerificationCheck,
} from '../../shared/types';
import { AUTH_STEPS, SIWE_FIELD_EXPLANATIONS, getChainName } from '../constants/steps';

interface StepDetailsPanelProps {
  currentStep: number;
  status: AuthStatus;
  mode: AuthMode;
  address: string | null;
  chainId: number | null;
  siweFields: SiweFields | null;
  siweMessage: string | null;
  signature: string | null;
  awaitingSimulatedApproval: boolean;
  verificationChecks: VerificationCheck[];
  sessionData: SessionResponse | null;
  onApproveSimulatedSign: () => void;
  onRejectSimulatedSign: () => void;
  onCheckSession: () => void;
  onLogout: () => void;
}

function CheckStatusBadge({ status }: { status: VerificationCheck['status'] }) {
  if (status === 'passed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3 w-3" />
        Passed
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
        <XCircle className="h-3 w-3" />
        Failed
      </span>
    );
  }
  if (status === 'simulated') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-800 ring-1 ring-orange-300">
        <AlertTriangle className="h-3 w-3" />
        Simulated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-500">
      <Clock className="h-3 w-3" />
      Pending
    </span>
  );
}

export function StepDetailsPanel({
  currentStep,
  status,
  mode,
  address,
  chainId,
  siweFields,
  siweMessage,
  signature,
  awaitingSimulatedApproval,
  verificationChecks,
  sessionData,
  onApproveSimulatedSign,
  onRejectSimulatedSign,
  onCheckSession,
  onLogout,
}: StepDetailsPanelProps) {
  const stepDef = AUTH_STEPS.find((s) => s.number === currentStep) ?? AUTH_STEPS[0];

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex flex-col gap-2 border-b border-neutral-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-orange-600">
            Step {stepDef.number} of 7 · Deep Dive
          </span>
          <h2 className="mt-0.5 text-lg font-bold text-neutral-950">{stepDef.title}</h2>
          <p className="mt-0.5 text-sm text-neutral-600">{stepDef.summary}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs text-neutral-700">
          <span className="font-semibold text-neutral-950">Actor: </span>
          <span className="font-mono">
            {stepDef.sender === stepDef.receiver
              ? `${stepDef.sender} (internal)`
              : `${stepDef.sender} → ${stepDef.receiver}`}
          </span>
        </div>
      </div>

      {/* Step 3: Complete SIWE Message & Field Breakdown */}
      {currentStep === 3 && (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Constructed EIP-4361 Sign-In Message
            </h3>
            {siweMessage ? (
              <pre className="mt-2 overflow-x-auto rounded-xl border border-neutral-800 bg-neutral-950 p-4 font-mono text-xs leading-relaxed text-neutral-100">
                {siweMessage}
              </pre>
            ) : (
              <div className="mt-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-xs text-neutral-500">
                Advance to Step 3 to generate the EIP-4361 message using the server nonce.
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              EIP-4361 Field Breakdown
            </h3>
            <div className="mt-2 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-neutral-50/50">
              {SIWE_FIELD_EXPLANATIONS.map((item) => {
                const value = siweFields ? String(siweFields[item.key]) : '—';
                return (
                  <div key={item.key} className="px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-950">
                        {item.label}
                      </span>
                      <span className="max-w-[60%] truncate font-mono text-[11px] text-orange-700">
                        {value}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Wallet Signing + Simulated MetaMask Popup + Private Key Security Callout */}
      {currentStep === 4 && (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  JSON-RPC Signing Method
                </span>
                <code className="rounded bg-neutral-950 px-2 py-0.5 font-mono text-xs font-semibold text-orange-400">
                  personal_sign
                </code>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div>
                  <span className="font-medium text-neutral-500">Signing Address: </span>
                  <span className="font-mono font-semibold text-neutral-900">
                    {address ?? 'Not connected'}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-neutral-500">Message Preview:</span>
                  <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-neutral-200 bg-white p-2.5 font-mono text-[11px] text-neutral-800">
                    {siweMessage ?? 'Pending Step 3...'}
                  </pre>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-neutral-900 bg-neutral-950 p-4 text-white">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  Private Key Never Leaves the Wallet
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                  The frontend sends the human-readable message to MetaMask via{' '}
                  <code className="text-orange-300">personal_sign</code>. MetaMask prefixes the message with{' '}
                  <code className="text-neutral-200">\x19Ethereum Signed Message:\n&lt;length&gt;</code>, signs the hash internally using your secp256k1 private key, and returns only the 65-byte signature.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Simulated MetaMask Approval Window OR Returned Signature */}
          <div>
            {awaitingSimulatedApproval ? (
              <div className="overflow-hidden rounded-2xl border-2 border-orange-500 bg-white">
                <div className="flex items-center justify-between border-b border-orange-200 bg-orange-50 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-500 text-white">
                      <KeyRound className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-neutral-950">
                        Signature Request
                      </div>
                      <div className="font-mono text-[10px] font-semibold uppercase text-orange-700">
                        Simulated MetaMask Approval Window
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-neutral-700 ring-1 ring-neutral-200">
                    {getChainName(chainId)}
                  </span>
                </div>

                <div className="p-4">
                  <div className="text-xs text-neutral-500">Account signing:</div>
                  <div className="mt-0.5 font-mono text-xs font-semibold text-neutral-950">
                    {address}
                  </div>

                  <div className="mt-3 text-xs font-medium text-neutral-700">Message:</div>
                  <pre className="mt-1 max-h-40 overflow-auto rounded-lg border border-neutral-200 bg-neutral-50 p-3 font-mono text-[11px] leading-relaxed text-neutral-800">
                    {siweMessage}
                  </pre>

                  <div className="mt-4 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={onRejectSimulatedSign}
                      className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={onApproveSimulatedSign}
                      className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-orange-600"
                    >
                      Sign (Simulated)
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    Returned Signature Payload
                  </h3>
                  {mode === 'simulated' && signature && (
                    <span className="rounded bg-orange-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-orange-800">
                      SIMULATED SIGNATURE
                    </span>
                  )}
                </div>
                {signature ? (
                  <pre className="mt-3 overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-950 p-3 font-mono text-xs text-emerald-300">
                    {JSON.stringify({ signature }, null, 2)}
                  </pre>
                ) : (
                  <div className="mt-3 rounded-lg border border-dashed border-neutral-300 bg-white p-5 text-xs text-neutral-500">
                    {status === 'Failed'
                      ? 'Signing was rejected by the user (RPC error 4001).'
                      : 'Advance to Step 4 to prompt the wallet for a signature.'}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 6: Individual Backend Verification Operations */}
      {currentStep === 6 && (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Backend Verification Pipeline (8 Individual Checks)
            </h3>
            {mode === 'simulated' && (
              <span className="rounded-full border border-orange-300 bg-orange-50 px-2.5 py-0.5 text-[11px] font-medium text-orange-900">
                Simulation Mode: ECDSA ecrecover is clearly marked as simulated
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {verificationChecks.map((check, idx) => (
              <div
                key={check.id}
                className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                  check.status === 'failed'
                    ? 'border-red-300 bg-red-50/50'
                    : check.status === 'passed'
                      ? 'border-neutral-200 bg-white'
                      : check.status === 'simulated'
                        ? 'border-orange-200 bg-orange-50/40'
                        : 'border-neutral-200 bg-neutral-50/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-950 font-mono text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-semibold text-neutral-950">
                      {check.label}
                    </span>
                  </div>
                  <CheckStatusBadge status={check.status} />
                </div>
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-neutral-600">
                  {check.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 7: Authenticated Session Dashboard */}
      {currentStep === 7 && (
        <div className="mt-5">
          {status === 'Authenticated' && sessionData?.authenticated && sessionData.user ? (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50/50 p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-neutral-950">
                        Authenticated User Session Active
                      </h3>
                      {sessionData.user.mode === 'simulated' && (
                        <span className="rounded-full border border-orange-300 bg-orange-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-orange-900">
                          SIMULATED SESSION
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-600">
                      Express created an <code className="font-mono">HttpOnly</code> session cookie (`wallet_auth_sid`). Subsequent requests authenticate automatically without re-signing.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onCheckSession}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Verify GET /api/auth/session
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-200 bg-white p-3">
                  <div className="text-[11px] font-medium uppercase text-neutral-500">
                    Authenticated Address
                  </div>
                  <div className="mt-1 truncate font-mono text-xs font-semibold text-neutral-950">
                    {sessionData.user.address}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-white p-3">
                  <div className="text-[11px] font-medium uppercase text-neutral-500">
                    Chain ID
                  </div>
                  <div className="mt-1 font-mono text-xs font-semibold text-neutral-950">
                    {sessionData.user.chainId} ({getChainName(sessionData.user.chainId)})
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-white p-3">
                  <div className="text-[11px] font-medium uppercase text-neutral-500">
                    Session Issued At
                  </div>
                  <div className="mt-1 font-mono text-xs font-semibold text-neutral-950">
                    {new Date(sessionData.user.authenticatedAt).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-xs text-neutral-500">
              Complete Steps 1–6 to establish an authenticated backend session.
            </div>
          )}
        </div>
      )}

      {/* Steps 1, 2, 5 concise educational notes */}
      {(currentStep === 1 || currentStep === 2 || currentStep === 5) && (
        <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-700">
          <span className="font-semibold text-neutral-950">Key Takeaway: </span>
          {stepDef.whyItMatters}
        </div>
      )}
    </section>
  );
}
