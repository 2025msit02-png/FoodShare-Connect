import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { SafeUser, UserRole } from './types';
import { getDbSnapshot } from './db';
import { toSafeUser } from './utils';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SECRET;
}

export interface JwtPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: SafeUser;
}

export function signAuthToken(user: { _id: string; role: UserRole; email: string }): string {
  const payload: JwtPayload = {
    sub: user._id,
    role: user.role,
    email: user.email,
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '24h' });
}

export function verifyAuthToken(token: string): JwtPayload | null {
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;
    if (!decoded || typeof decoded.sub !== 'string') return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = header.slice(7).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
    return;
  }

  const db = await getDbSnapshot();
  const user = db.users.find((u) => u._id === payload.sub);
  if (!user || !user.isActive) {
    res.status(403).json({ error: 'Account is inactive or unavailable.' });
    return;
  }

  req.user = toSafeUser(user);
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. This action requires one of: ${allowedRoles.join(', ')}.`,
      });
      return;
    }
    next();
  };
}
