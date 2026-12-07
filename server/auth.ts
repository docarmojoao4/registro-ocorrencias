import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  createSessionRecord,
  deleteSessionRecord,
  findCollaboratorBySessionToken,
  mapCollaborator,
} from './db.ts';
import type { Collaborator } from '../shared/types.ts';

export const SESSION_COOKIE_NAME = 'ocorrencias_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthenticatedRequest extends Request {
  collaborator?: Collaborator;
  sessionToken?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedKey = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedKey.length) return false;
  return crypto.timingSafeEqual(derived, storedKey);
}

export async function createSession(collaboratorId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  await createSessionRecord(
    token,
    collaboratorId,
    now.toISOString(),
    expiresAt.toISOString()
  );

  return token;
}

export async function deleteSession(token: string): Promise<void> {
  await deleteSessionRecord(token);
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL),
    path: '/',
  });
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      res.status(401).json({ error: 'Sessão não autenticada.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const row = await findCollaboratorBySessionToken(token, nowIso);

    if (!row) {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
      return;
    }

    req.collaborator = mapCollaborator(row);
    req.sessionToken = token;
    next();
  } catch (err) {
    next(err);
  }
}
