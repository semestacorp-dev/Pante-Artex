import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

export interface VerifiedOperator {
  uid: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      operator?: VerifiedOperator;
    }
  }
}

interface JwkKey {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
  use?: string;
}

const JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedProjectId: string | null = null;
let cachedKeys: { keys: Map<string, crypto.KeyObject>; expiresAt: number } = {
  keys: new Map(),
  expiresAt: 0,
};

function getProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId?: string;
  };
  if (!raw.projectId) {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  cachedProjectId = raw.projectId;
  return cachedProjectId;
}

async function getGooglePublicKey(kid: string): Promise<crypto.KeyObject | null> {
  const now = Date.now();
  if (cachedKeys.expiresAt > now && cachedKeys.keys.has(kid)) {
    return cachedKeys.keys.get(kid) ?? null;
  }

  const res = await fetch(JWK_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google signing keys (${res.status})`);
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;

  const body = (await res.json()) as { keys?: JwkKey[] };
  const nextMap = new Map<string, crypto.KeyObject>();
  for (const jwk of body.keys ?? []) {
    if (jwk.kid && jwk.kty === 'RSA' && jwk.n && jwk.e) {
      const keyObj = crypto.createPublicKey({
        key: { kty: jwk.kty, n: jwk.n, e: jwk.e },
        format: 'jwk',
      });
      nextMap.set(jwk.kid, keyObj);
    }
  }

  cachedKeys = { keys: nextMap, expiresAt: now + Math.max(60_000, ttlMs) };
  return nextMap.get(kid) ?? null;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export async function verifyFirebaseIdToken(
  token: string,
): Promise<VerifiedOperator | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (!header || header.alg !== 'RS256' || !header.kid) return null;

  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    name?: string;
  }>(payloadB64);
  if (!payload) return null;

  const projectId = getProjectId();
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (!payload.sub || typeof payload.sub !== 'string') return null;
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

  const publicKey = await getGooglePublicKey(header.kid);
  if (!publicKey) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = Buffer.from(signatureB64, 'base64url');
  const valid = verifier.verify(publicKey, signature);
  if (!valid) return null;

  return {
    uid: payload.sub,
    email: payload.email || payload.sub,
    name: payload.name || payload.email || 'Operator',
  };
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const operator = await verifyFirebaseIdToken(match[1].trim());
    if (!operator) {
      res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
      return;
    }

    req.operator = operator;
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(503).json({ error: 'Unable to verify authentication right now.' });
  }
}
