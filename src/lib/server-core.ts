import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { cookies } from 'next/headers';
import { systemClock } from '@/core/adapters';
import { createAppCore, type AppCore } from '@/core/app-core';
import {
  getSessionSecret,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from './session';

const globalForServer = globalThis as unknown as {
  __altazimDb?: DatabaseSync;
  __altazimCore?: AppCore;
};

export function getDatabasePath(): string {
  if (process.env.ALTAZIM_DB_PATH) {
    return process.env.ALTAZIM_DB_PATH;
  }
  if (process.env.VERCEL) {
    return '/tmp/altazim.db';
  }
  return path.join(process.cwd(), '.data', 'altazim.db');
}

export function getServerCore(): AppCore {
  if (globalForServer.__altazimCore) {
    return globalForServer.__altazimCore;
  }

  const dbPath = getDatabasePath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const core = createAppCore(db, systemClock);

  globalForServer.__altazimDb = db;
  globalForServer.__altazimCore = core;
  return core;
}

export async function getAuthenticatedUserId(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(raw, getSessionSecret());
  return payload?.userId ?? null;
}

export function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  try {
    return new URL(req.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSessionCookie(userId: string, req: Request) {
  const token = signSessionToken(userId, getSessionSecret());
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: isHttpsRequest(req),
  };
}

export function buildClearedSessionCookie(req: Request) {
  return {
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
    secure: isHttpsRequest(req),
  };
}
