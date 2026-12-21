import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { store } from '../repositories/store.ts';
import { AppError } from '../utils/errors.ts';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    name: string;
    email: string;
    githubUsername: string;
  };
}

interface TokenPayload {
  sub: string;
  email: string;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication required. Please sign in.');
    }
    const token = header.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'Authentication token missing.');
    }

    let decoded: TokenPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as TokenPayload;
    } catch {
      throw new AppError(401, 'Session expired or invalid. Please sign in again.');
    }

    const user = await store.findUserById(decoded.sub);
    if (!user) {
      throw new AppError(401, 'Account not found. Please sign in again.');
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      githubUsername: user.githubUsername,
    };
    next();
  } catch (err) {
    next(err);
  }
}
