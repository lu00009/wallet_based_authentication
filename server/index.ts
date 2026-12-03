import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import { ethers } from 'ethers';
import type { AuthMode, NonceResponse, SessionResponse } from '../shared/types.js';
import { nonceStore } from './nonceStore.js';
import { verifyAuthPayload } from './verifyService.js';

declare module 'express-session' {
  interface SessionData {
    user?: {
      address: string;
      chainId: number;
      authenticatedAt: string;
      mode: AuthMode;
    };
  }
}

const PORT = Number(process.env.PORT) || 3001;
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-wallet-auth-demo-secret';
const NONCE_TTL_SECONDS = Number(process.env.NONCE_TTL_SECONDS) || 300;

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.use(
    session({
      name: 'wallet_auth_sid',
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: 'auto', // Uses Secure automatically behind HTTPS (e.g. Render), plain HTTP on localhost
        maxAge: 60 * 60 * 1000,
      },
    })
  );

  // Attach request correlation ID and expose custom educational inspector headers
  app.use((_req, res, next) => {
    res.setHeader('X-Request-Id', crypto.randomUUID().slice(0, 8));
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Step 2: Request Nonce
  app.post('/api/auth/nonce', (req, res) => {
    const { address, simulateExpired } = req.body ?? {};
    if (typeof address !== 'string' || !ethers.isAddress(address)) {
      res.status(400).json({
        error: 'INVALID_ADDRESS',
        message: 'A valid Ethereum address (0x...) is required to issue a nonce.',
      });
      return;
    }

    const record = nonceStore.issue(address, {
      simulateExpired: Boolean(simulateExpired),
      ttlSeconds: NONCE_TTL_SECONDS,
    });

    const payload: NonceResponse = {
      nonce: record.nonce,
      expiresAt: record.expiresAt,
      issuedAt: record.issuedAt,
      ttlSeconds: NONCE_TTL_SECONDS,
      ...(simulateExpired ? { expired: true } : {}),
    };

    res.status(200).json(payload);
  });

  // Step 5, 6, 7: Verify Signature & Create Authenticated Session
  app.post('/api/auth/verify', (req, res) => {
    const { message, signature } = req.body ?? {};
    const headerMode = req.header('X-Auth-Mode');
    const mode: AuthMode = headerMode === 'simulated' ? 'simulated' : 'metamask';

    // Accept the request host (via Vite proxy or direct) plus localhost variants
    const hostHeader = req.get('x-forwarded-host') || req.get('host') || 'localhost:5173';
    const expectedHosts = Array.from(
      new Set([
        hostHeader,
        'localhost:5173',
        '127.0.0.1:5173',
        `localhost:${PORT}`,
        `127.0.0.1:${PORT}`,
      ])
    );

    const result = verifyAuthPayload({
      message,
      signature,
      expectedHosts,
      mode,
    });

    res.setHeader('X-Auth-Verification-Mode', mode);

    if (result.body.success && result.body.user) {
      req.session.user = {
        address: result.body.user.address,
        chainId: result.body.user.chainId,
        authenticatedAt: result.body.user.authenticatedAt,
        mode,
      };
      res.setHeader(
        'X-Session-Cookie-Info',
        'wallet_auth_sid=<HttpOnly>; Path=/; HttpOnly; SameSite=Lax'
      );
    }

    res.status(result.httpStatus).json(result.body);
  });

  // Check current session
  app.get('/api/auth/session', (req, res) => {
    const payload: SessionResponse = req.session.user
      ? { authenticated: true, user: req.session.user }
      : { authenticated: false };
    res.status(200).json(payload);
  });

  // Logout & destroy session
  app.post('/api/auth/logout', (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        res.status(500).json({ success: false, message: 'Failed to destroy session.' });
        return;
      }
      res.clearCookie('wallet_auth_sid');
      res.status(200).json({ success: true, message: 'Session terminated.' });
    });
  });

  // Serve production build if present
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const candidateDist = [
    path.resolve(__dirname, '../../dist'),
    path.resolve(__dirname, '../dist'),
  ].find((dir) => fs.existsSync(path.join(dir, 'index.html')));

  if (process.env.NODE_ENV === 'production' && candidateDist) {
    app.use(express.static(candidateDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(candidateDist, 'index.html'));
    });
  }

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Wallet Auth API listening on http://localhost:${PORT}`);
  });
}
