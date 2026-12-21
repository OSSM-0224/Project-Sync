import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from '../utils/errors.ts';

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({
        field: i.path.join('.') || 'body',
        message: i.message,
      }));
      next(new AppError(400, issues[0]?.message || 'Invalid request payload.', issues));
      return;
    }
    req.body = result.data;
    next();
  };
}
