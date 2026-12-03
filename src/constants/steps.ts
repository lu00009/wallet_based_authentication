import type { Participant, SiweFields } from '../../shared/types';

export interface StepDefinition {
  number: number;
  title: string;
  shortTitle: string;
  sender: Participant;
  receiver: Participant;
  summary: string;
  whyItMatters: string;
}

export const AUTH_STEPS: StepDefinition[] = [
  {
    number: 1,
    title: 'Connect Wallet',
    shortTitle: 'Connect',
    sender: 'Frontend',
    receiver: 'MetaMask',
    summary: 'Frontend requests permission to read the user’s public Ethereum address and active network chain ID.',
    whyItMatters:
      'Sharing a public address only identifies who the user claims to be — it does NOT prove ownership or authenticate the user yet.',
  },
  {
    number: 2,
    title: 'Request Nonce',
    shortTitle: 'Nonce',
    sender: 'Frontend',
    receiver: 'Backend',
    summary: 'Frontend asks the backend server for a fresh, single-use random nonce bound to the wallet address.',
    whyItMatters:
      'A server-generated, time-limited nonce ensures every sign-in challenge is unique and prevents attackers from replaying old signatures.',
  },
  {
    number: 3,
    title: 'Generate Sign-In Message',
    shortTitle: 'SIWE Msg',
    sender: 'Frontend',
    receiver: 'Frontend',
    summary: 'Frontend constructs a standardized EIP-4361 (Sign-In with Ethereum) message embedding domain, chain ID, nonce, and timestamps.',
    whyItMatters:
      'Structured human-readable messages let users verify what website they are signing into, stopping phishing sites from reusing signatures across domains.',
  },
  {
    number: 4,
    title: 'Request Wallet Signature',
    shortTitle: 'Sign',
    sender: 'Frontend',
    receiver: 'MetaMask',
    summary: 'Frontend invokes personal_sign so MetaMask prompts the user to sign the EIP-4361 message with their private key.',
    whyItMatters:
      'Cryptographic signing happens entirely inside the wallet. The private key never leaves MetaMask and no blockchain gas is spent.',
  },
  {
    number: 5,
    title: 'Send Signature to Backend',
    shortTitle: 'Submit',
    sender: 'Frontend',
    receiver: 'Backend',
    summary: 'Frontend sends both the exact SIWE message text and the returned ECDSA signature to POST /api/auth/verify.',
    whyItMatters:
      'The backend needs both the original message and the signature in order to independently validate fields and mathematically recover the signer.',
  },
  {
    number: 6,
    title: 'Verify Signature',
    shortTitle: 'Verify',
    sender: 'Backend',
    receiver: 'Backend',
    summary: 'Backend validates format, domain, nonce, and expiration, recovers the signer address via ecrecover, and marks the nonce as used.',
    whyItMatters:
      'Cryptographic verification proves the caller controls the private key for the claimed address, while invalidating the nonce blocks future replays.',
  },
  {
    number: 7,
    title: 'Create Authenticated Session',
    shortTitle: 'Session',
    sender: 'Backend',
    receiver: 'Frontend',
    summary: 'Backend issues an HttpOnly session cookie and returns the authenticated user profile to the frontend.',
    whyItMatters:
      'Once verified, standard HTTP session cookies maintain the logged-in state without asking the user to sign every subsequent API request.',
  },
];

export const CHAIN_NAMES: Record<number, string> = {
  1: 'Ethereum Mainnet',
  5: 'Goerli Testnet',
  10: 'Optimism',
  137: 'Polygon Mainnet',
  8453: 'Base',
  42161: 'Arbitrum One',
  11155111: 'Sepolia Testnet',
  31337: 'Hardhat / Localhost',
};

export function getChainName(chainId: number | null): string {
  if (!chainId) return 'Not connected';
  return CHAIN_NAMES[chainId] ?? `EVM Network (${chainId})`;
}

export interface SiweFieldExplanation {
  key: keyof SiweFields;
  label: string;
  description: string;
}

export const SIWE_FIELD_EXPLANATIONS: SiweFieldExplanation[] = [
  {
    key: 'domain',
    label: 'Domain',
    description: 'The RFC 3986 host requesting sign-in. Wallets and backends check this to block cross-site phishing.',
  },
  {
    key: 'address',
    label: 'Ethereum Address',
    description: 'EIP-55 checksummed public address claiming identity. Must match the address recovered from the signature.',
  },
  {
    key: 'statement',
    label: 'Statement',
    description: 'Human-readable purpose shown in the wallet prompt so users know signing is off-chain and costs zero gas.',
  },
  {
    key: 'uri',
    label: 'URI',
    description: 'Origin URI of the application issuing the sign-in request.',
  },
  {
    key: 'version',
    label: 'Version',
    description: 'EIP-4361 specification version ("1") for deterministic message parsing.',
  },
  {
    key: 'chainId',
    label: 'Chain ID',
    description: 'Active EVM network ID (e.g., 1 for Ethereum Mainnet) binding the login context to a specific chain.',
  },
  {
    key: 'nonce',
    label: 'Nonce',
    description: 'Single-use random token issued by the backend to guarantee freshness and stop replay attacks.',
  },
  {
    key: 'issuedAt',
    label: 'Issued At',
    description: 'ISO-8601 UTC timestamp recording when the sign-in message was created.',
  },
  {
    key: 'expirationTime',
    label: 'Expiration Time',
    description: 'ISO-8601 UTC deadline after which the backend rejects the signed challenge.',
  },
];

export const SIMULATED_WALLET_ADDRESS = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
export const SIMULATED_CHAIN_ID = 1;
