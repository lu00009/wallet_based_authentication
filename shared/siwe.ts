import { ethers } from 'ethers';
import type { SiweFields } from './types.js';

/**
 * Formats an EIP-4361 (Sign-In with Ethereum) compliant human-readable message.
 */
export function formatSiweMessage(fields: SiweFields): string {
  return [
    `${fields.domain} wants you to sign in with your Ethereum account:`,
    fields.address,
    '',
    fields.statement,
    '',
    `URI: ${fields.uri}`,
    `Version: ${fields.version}`,
    `Chain ID: ${fields.chainId}`,
    `Nonce: ${fields.nonce}`,
    `Issued At: ${fields.issuedAt}`,
    `Expiration Time: ${fields.expirationTime}`,
  ].join('\n');
}

export interface ParsedSiweResult {
  valid: boolean;
  fields?: SiweFields;
  error?: string;
}

/**
 * Parses and structurally validates an EIP-4361 sign-in message.
 */
export function parseSiweMessage(message: string): ParsedSiweResult {
  if (typeof message !== 'string' || !message.trim()) {
    return { valid: false, error: 'Message must be a non-empty string.' };
  }

  const lines = message.replace(/\r\n/g, '\n').split('\n');
  if (lines.length < 11) {
    return { valid: false, error: 'Message does not contain all required EIP-4361 lines.' };
  }

  const headerMatch = lines[0].match(/^(.+) wants you to sign in with your Ethereum account:$/);
  if (!headerMatch) {
    return { valid: false, error: 'Missing EIP-4361 header line ("<domain> wants you to sign in...").' };
  }
  const domain = headerMatch[1].trim();
  const address = lines[1].trim();

  if (!ethers.isAddress(address)) {
    return { valid: false, error: `Invalid Ethereum address in message: "${address}".` };
  }

  if (lines[2] !== '') {
    return { valid: false, error: 'Expected blank line after Ethereum address.' };
  }

  // Find blank line separating statement from key-value attributes
  const separatorIdx = lines.indexOf('', 3);
  if (separatorIdx === -1 || separatorIdx === 3) {
    return { valid: false, error: 'Missing statement or separating blank line.' };
  }

  const statement = lines.slice(3, separatorIdx).join('\n').trim();
  const kvLines = lines.slice(separatorIdx + 1).filter((l) => l.trim().length > 0);
  const kv: Record<string, string> = {};

  for (const line of kvLines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      return { valid: false, error: `Malformed attribute line: "${line}".` };
    }
    const key = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    kv[key] = value;
  }

  const requiredKeys = ['URI', 'Version', 'Chain ID', 'Nonce', 'Issued At', 'Expiration Time'];
  for (const key of requiredKeys) {
    if (!kv[key]) {
      return { valid: false, error: `Missing required EIP-4361 field: "${key}".` };
    }
  }

  const chainId = Number(kv['Chain ID']);
  if (!Number.isInteger(chainId) || chainId <= 0) {
    return { valid: false, error: `Invalid Chain ID: "${kv['Chain ID']}".` };
  }

  return {
    valid: true,
    fields: {
      domain,
      address: ethers.getAddress(address),
      statement,
      uri: kv['URI'],
      version: kv['Version'],
      chainId,
      nonce: kv['Nonce'],
      issuedAt: kv['Issued At'],
      expirationTime: kv['Expiration Time'],
    },
  };
}

/**
 * Generates a deterministic, realistic-looking 65-byte hex mock signature ONLY for
 * Simulation Mode. This is NOT a real ECDSA signature and is never treated as
 * cryptographically verified.
 */
export function createSimulatedSignature(message: string, address: string): string {
  const normalized = ethers.getAddress(address);
  const part1 = ethers.keccak256(ethers.toUtf8Bytes(`SIMULATED_R:${normalized}:${message}`)).slice(2);
  const part2 = ethers.keccak256(ethers.toUtf8Bytes(`SIMULATED_S:${message}:${normalized}`)).slice(2);
  return `0x${part1}${part2}1b`;
}
