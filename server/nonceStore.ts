import crypto from 'node:crypto';
import { ethers } from 'ethers';

export interface NonceRecord {
  nonce: string;
  address: string;
  issuedAt: string;
  expiresAt: string;
  used: boolean;
  usedAt?: string;
}

const DEFAULT_TTL_SECONDS = Number(process.env.NONCE_TTL_SECONDS) || 300;

class NonceStore {
  private readonly records = new Map<string, NonceRecord>();

  /**
   * Issues a cryptographically random single-use nonce bound to a wallet address.
   * When `simulateExpired` is true (used by the Expired Nonce security experiment),
   * the nonce is issued with an expiration timestamp 60 seconds in the past.
   */
  issue(rawAddress: string, options?: { simulateExpired?: boolean; ttlSeconds?: number }): NonceRecord {
    const address = ethers.getAddress(rawAddress);
    const nonce = crypto.randomBytes(6).toString('hex'); // 12-char alphanumeric hex
    const now = Date.now();
    const ttlSeconds = options?.ttlSeconds ?? DEFAULT_TTL_SECONDS;

    const issuedAt = options?.simulateExpired
      ? new Date(now - 360_000).toISOString()
      : new Date(now).toISOString();

    const expiresAt = options?.simulateExpired
      ? new Date(now - 60_000).toISOString()
      : new Date(now + ttlSeconds * 1000).toISOString();

    const record: NonceRecord = {
      nonce,
      address,
      issuedAt,
      expiresAt,
      used: false,
    };

    this.records.set(nonce, record);
    this.pruneOldRecords();
    return record;
  }

  get(nonce: string): NonceRecord | undefined {
    return this.records.get(nonce);
  }

  markUsed(nonce: string): void {
    const record = this.records.get(nonce);
    if (record) {
      record.used = true;
      record.usedAt = new Date().toISOString();
    }
  }

  private pruneOldRecords(): void {
    // Keep up to 500 recent nonces so replay demonstrations remain inspectable
    if (this.records.size <= 500) return;
    const cutoff = Date.now() - 3_600_000;
    for (const [key, rec] of this.records.entries()) {
      if (Date.parse(rec.expiresAt) < cutoff && this.records.size > 500) {
        this.records.delete(key);
      }
    }
  }
}

export const nonceStore = new NonceStore();
