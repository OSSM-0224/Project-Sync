import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { platformService } from '../services/platformService.ts';
import type { PlatformSlug } from '../models/types.ts';
import { AppError } from '../utils/errors.ts';

const validSlugs = new Set<PlatformSlug>([
  'naukri',
  'internshala',
  'superset',
  'cutshort',
  'linkedin',
]);

export function parsePlatformSlug(raw: string): PlatformSlug {
  const clean = raw.trim().toLowerCase() as PlatformSlug;
  if (!validSlugs.has(clean)) {
    throw new AppError(400, `Unsupported platform "${raw}".`);
  }
  return clean;
}

const mappingEntrySchema = z.object({
  sourceField: z.string().trim().min(1).max(60),
  platformLabel: z.string().trim().min(1).max(80),
  required: z.boolean(),
  maxChars: z.number().int().positive().max(10000).nullable(),
});

export const platformUpdateSchema = z.object({
  editUrl: z.string().trim().min(1).max(400).optional(),
  tone: z.string().trim().min(4).max(600).optional(),
  descriptionLimit: z.number().int().min(100).max(5000).optional(),
  titleLimit: z.number().int().min(20).max(300).optional(),
  summaryLimit: z.number().int().min(50).max(1000).optional(),
  fieldMapping: z.array(mappingEntrySchema).max(20).optional(),
});

export const platformController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const platforms = await platformService.list();
      res.json({ platforms });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const slug = parsePlatformSlug(String(req.params.slug));
      const platform = await platformService.update(slug, req.body);
      res.json({ platform });
    } catch (err) {
      next(err);
    }
  },
};
