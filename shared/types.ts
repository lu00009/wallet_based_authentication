export type AuthStatus =
  | 'Disconnected'
  | 'Connected'
  | 'Signing'
  | 'Verifying'
  | 'Authenticated'
  | 'Failed';

export type AuthMode = 'metamask' | 'simulated';

export type Participant = 'Frontend' | 'Backend' | 'MetaMask';

export type VerificationCheckId =
  | 'receive'
  | 'structure'
  | 'domain'
  | 'nonce'
  | 'expiration'
  | 'recover'
  | 'compare'
  | 'mark_used';

export type VerificationCheckStatus = 'passed' | 'failed' | 'simulated' | 'pending';

export interface VerificationCheck {
  id: VerificationCheckId;
  label: string;
  status: VerificationCheckStatus;
  detail: string;
}

export interface SiweFields {
  domain: string;
  address: string;
  statement: string;
  uri: string;
  version: string;
  chainId: number;
  nonce: string;
  issuedAt: string;
  expirationTime: string;
}

export interface NonceResponse {
  nonce: string;
  expiresAt: string;
  issuedAt: string;
  ttlSeconds: number;
  expired?: boolean;
}

export interface VerifyResponse {
  success: boolean;
  message: string;
  code?: string;
  mode: AuthMode;
  user?: {
    address: string;
    chainId: number;
    authenticatedAt: string;
  };
  recoveredAddress?: string;
  claimedAddress?: string;
  checks: VerificationCheck[];
}

export interface SessionResponse {
  authenticated: boolean;
  user?: {
    address: string;
    chainId: number;
    authenticatedAt: string;
    mode: AuthMode;
  };
}

export interface InspectorEntry {
  id: string;
  stepNumber: number;
  stepTitle: string;
  timestamp: string;
  sender: Participant;
  receiver: Participant;
  mode: AuthMode;
  summary: string;
  whyItMatters: string;
  request: {
    method: string;
    endpoint: string;
    headers: Record<string, string>;
    body: unknown;
  };
  response: {
    status: number | string;
    statusText: string;
    headers: Record<string, string>;
    body: unknown;
    ok: boolean;
  };
}
