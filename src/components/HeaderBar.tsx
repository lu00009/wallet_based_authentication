import { Check, Copy, Globe, ShieldAlert, ShieldCheck, Wallet } from 'lucide-react';
import { useState } from 'react';
import type { AuthMode, AuthStatus } from '../../shared/types';
import { getChainName } from '../constants/steps';

interface HeaderBarProps {
  status: AuthStatus;
  mode: AuthMode;
  metaMaskDetected: boolean;
  address: string | null;
  chainId: number | null;
  onModeChange: (mode: AuthMode) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  isBusy: boolean;
}

const STATUS_STYLES: Record<AuthStatus, string> = {
  Disconnected: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  Connected: 'bg-neutral-950 text-white border-neutral-950',
  Signing: 'bg-orange-50 text-orange-700 border-orange-300',
  Verifying: 'bg-orange-50 text-orange-700 border-orange-300',
  Authenticated: 'bg-emerald-50 text-emerald-700 border-emerald-300',
  Failed: 'bg-red-50 text-red-700 border-red-300',
};

function truncateAddress(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export function HeaderBar({
  status,
  mode,
  metaMaskDetected,
  address,
  chainId,
  onModeChange,
  onConnect,
  onDisconnect,
  isBusy,
}: HeaderBarProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!address) return;
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* Brand & Title */}
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-white">
              <Wallet className="h-5 w-5 text-orange-500" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-tight text-neutral-950 sm:text-2xl">
                  Wallet-Based Authentication
                </h1>
                <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-neutral-600">
                  EIP-4361 / SIWE
                </span>
              </div>
              <p className="mt-0.5 text-sm text-neutral-500">
                Interactive step-by-step visualization of Ethereum wallet login across Frontend, MetaMask, and Backend.
              </p>
            </div>
          </div>

          {/* Mode Toggle + Primary Wallet Action */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
              <button
                type="button"
                onClick={() => onModeChange('metamask')}
                disabled={!metaMaskDetected || isBusy}
                title={
                  metaMaskDetected
                    ? 'Use your browser MetaMask extension'
                    : 'MetaMask extension not detected in browser'
                }
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mode === 'metamask'
                    ? 'bg-neutral-950 text-white'
                    : metaMaskDetected
                      ? 'text-neutral-600 hover:text-neutral-950'
                      : 'cursor-not-allowed text-neutral-400'
                }`}
              >
                MetaMask {metaMaskDetected ? '(Live)' : '(Unavailable)'}
              </button>
              <button
                type="button"
                onClick={() => onModeChange('simulated')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mode === 'simulated'
                    ? 'bg-orange-500 text-white'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                Simulation Mode
              </button>
            </div>

            {address ? (
              <button
                type="button"
                onClick={onDisconnect}
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-900 transition hover:bg-neutral-50 disabled:opacity-50"
              >
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                onClick={onConnect}
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
              >
                <Wallet className="h-4 w-4" />
                Connect Wallet
              </button>
            )}
          </div>
        </div>

        {/* Simulation Banner (Always explicit when active) */}
        {mode === 'simulated' && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs text-orange-950">
            <ShieldAlert className="h-4 w-4 shrink-0 text-orange-600" />
            <span>
              <strong className="font-semibold">SIMULATION MODE ACTIVE:</strong>{' '}
              {metaMaskDetected
                ? 'You selected Simulation Mode.'
                : 'No browser MetaMask wallet detected.'}{' '}
              Wallet interactions and signatures use realistic example data and are explicitly labeled as{' '}
              <span className="font-mono font-semibold">simulated</span> (real ECDSA cryptographic verification requires MetaMask).
            </span>
          </div>
        )}

        {/* Waiting on MetaMask Escape-Hatch Banner */}
        {isBusy && mode === 'metamask' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-950">
            <span>
              <strong className="font-semibold">Waiting for MetaMask extension…</strong>{' '}
              Check your MetaMask popup to approve. If MetaMask is locked or its extension stream stalled, unlock MetaMask or switch to Simulation Mode.
            </span>
            <button
              type="button"
              onClick={() => onModeChange('simulated')}
              className="rounded-md bg-orange-500 px-3 py-1 text-xs font-semibold text-white transition hover:bg-orange-600"
            >
              Switch to Simulation Mode
            </button>
          </div>
        )}

        {/* Status Bar Strip */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-2.5">
            <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Auth Status
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
            >
              {status === 'Authenticated' && <ShieldCheck className="h-3.5 w-3.5" />}
              {status}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-2.5">
            <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Wallet Address
            </span>
            {address ? (
              <button
                type="button"
                onClick={handleCopy}
                title={address}
                className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-neutral-900 hover:text-orange-600"
              >
                <span>{truncateAddress(address)}</span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-neutral-400" />
                )}
              </button>
            ) : (
              <span className="font-mono text-xs text-neutral-400">Not connected</span>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-2.5">
            <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
              Network
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900">
              <Globe className="h-3.5 w-3.5 text-neutral-400" />
              {chainId ? (
                <span>
                  {getChainName(chainId)}{' '}
                  <span className="font-mono text-neutral-500">(#{chainId})</span>
                </span>
              ) : (
                <span className="text-neutral-400">—</span>
              )}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
