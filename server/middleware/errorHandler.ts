import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors.ts';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  console.error('[api-error]', err);
  res.status(500).json({ error: message });
}
