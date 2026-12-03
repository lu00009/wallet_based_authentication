import { ethers } from 'ethers';
import { createSimulatedSignature } from '../../shared/siwe';
import type {
  AuthMode,
  NonceResponse,
  SessionResponse,
  VerifyResponse,
} from '../../shared/types';
import { SIMULATED_CHAIN_ID, SIMULATED_WALLET_ADDRESS } from '../constants/steps';

export interface HttpCapture<T> {
  status: number;
  statusText: string;
  ok: boolean;
  responseHeaders: Record<string, string>;
  body: T;
}

export function hasMetaMask(): boolean {
  return typeof window !== 'undefined' && Boolean(window.ethereum);
}

async function requestWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function collectHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

export async function connectWallet(mode: AuthMode): Promise<{
  address: string;
  chainId: number;
  rawAccounts: string[];
  rawChainIdHex: string;
}> {
  if (mode === 'simulated' || !window.ethereum) {
    return {
      address: SIMULATED_WALLET_ADDRESS,
      chainId: SIMULATED_CHAIN_ID,
      rawAccounts: [SIMULATED_WALLET_ADDRESS],
      rawChainIdHex: '0x1',
    };
  }

  const accounts = (await requestWithTimeout(
    window.ethereum.request({
      method: 'eth_requestAccounts',
      params: [],
    }),
    15_000,
    'MetaMask did not respond within 15s (extension may be locked or its background stream disconnected). Unlock MetaMask and try again, or switch to Simulation Mode.'
  )) as string[];

  if (!accounts || accounts.length === 0) {
    throw new Error('MetaMask returned no accounts.');
  }

  const chainIdHex = (await requestWithTimeout(
    window.ethereum.request({
      method: 'eth_chainId',
      params: [],
    }),
    10_000,
    'Timed out reading MetaMask network chainId.'
  )) as string;

  return {
    address: ethers.getAddress(accounts[0]),
    chainId: parseInt(chainIdHex, 16) || 1,
    rawAccounts: accounts.map((a) => ethers.getAddress(a)),
    rawChainIdHex: chainIdHex,
  };
}

export async function signWithWallet(params: {
  mode: AuthMode;
  message: string;
  address: string;
}): Promise<string> {
  if (params.mode === 'simulated' || !window.ethereum) {
    return createSimulatedSignature(params.message, params.address);
  }

  const signature = (await requestWithTimeout(
    window.ethereum.request({
      method: 'personal_sign',
      params: [params.message, params.address],
    }),
    60_000,
    'MetaMask personal_sign timed out after 60s. Open the MetaMask extension or switch to Simulation Mode.'
  )) as string;

  return signature;
}

export async function requestNonceFromBackend(
  address: string,
  options?: { simulateExpired?: boolean }
): Promise<HttpCapture<NonceResponse & { error?: string; message?: string }>> {
  const res = await fetch('/api/auth/nonce', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      address,
      ...(options?.simulateExpired ? { simulateExpired: true } : {}),
    }),
  });

  const body = (await res.json()) as NonceResponse & { error?: string; message?: string };
  return {
    status: res.status,
    statusText: res.statusText || (res.ok ? 'OK' : 'Error'),
    ok: res.ok,
    responseHeaders: collectHeaders(res.headers),
    body,
  };
}

export async function verifySignatureWithBackend(params: {
  message: string;
  signature: string;
  mode: AuthMode;
}): Promise<HttpCapture<VerifyResponse>> {
  const res = await fetch('/api/auth/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Auth-Mode': params.mode,
    },
    credentials: 'include',
    body: JSON.stringify({
      message: params.message,
      signature: params.signature,
    }),
  });

  const body = (await res.json()) as VerifyResponse;
  return {
    status: res.status,
    statusText: res.statusText || (res.ok ? 'OK' : 'Unauthorized'),
    ok: res.ok,
    responseHeaders: collectHeaders(res.headers),
    body,
  };
}

export async function fetchSessionStatus(): Promise<HttpCapture<SessionResponse>> {
  const res = await fetch('/api/auth/session', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });
  const body = (await res.json()) as SessionResponse;
  return {
    status: res.status,
    statusText: res.statusText || 'OK',
    ok: res.ok,
    responseHeaders: collectHeaders(res.headers),
    body,
  };
}

export async function logoutSession(): Promise<HttpCapture<{ success: boolean; message: string }>> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    headers: { Accept: 'application/json' },
    credentials: 'include',
  });
  const body = (await res.json()) as { success: boolean; message: string };
  return {
    status: res.status,
    statusText: res.statusText || 'OK',
    ok: res.ok,
    responseHeaders: collectHeaders(res.headers),
    body,
  };
}
