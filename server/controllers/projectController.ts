import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import { projectService } from '../services/projectService.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';

const screenshotSchema = z.object({
  url: z.string().trim().min(1).max(2_500_000),
  caption: z.string().trim().max(200).optional().default(''),
});

const platformChoiceSchema = z.object({
  platformSlug: z.enum(['naukri', 'internshala', 'superset', 'cutshort', 'linkedin']),
  choice: z.enum(['exists', 'not_added', 'skip']),
  platformProjectTitle: z.string().trim().max(200).optional().default(''),
  platformProjectUrl: z.string().trim().max(500).optional().default(''),
});

export const projectSchema = z.object({
  title: z.string().trim().min(2, 'Project title is required.').max(160),
  shortDescription: z.string().max(360).optional().default(''),
  detailedDescription: z.string().max(6000).optional().default(''),
  techStack: z.array(z.string().max(60)).max(40).optional().default([]),
  role: z.string().max(120).optional().default(''),
  githubUrl: z.string().max(500).optional().default(''),
  liveUrl: z.string().max(500).optional().default(''),
  startDate: z.string().max(40).optional().default(''),
  endDate: z.string().max(40).optional().default(''),
  isOngoing: z.boolean().optional().default(false),
  screenshots: z.array(screenshotSchema).max(8).optional().default([]),
  keyAchievements: z.array(z.string().max(300)).max(15).optional().default([]),
  tags: z.array(z.string().max(50)).max(25).optional().default([]),
  sourceRepo: z.string().max(200).optional().default(''),
  platformChoices: z.array(platformChoiceSchema).max(10).optional(),
});

export const projectUpdateSchema = projectSchema.omit({ platformChoices: true }).partial();

export const projectController = {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const tag = typeof req.query.tag === 'string' ? req.query.tag : '';
      const tech = typeof req.query.tech === 'string' ? req.query.tech : '';
      const projects = await projectService.list(req.user!.id, { search, tag, tech });
      res.json({ projects });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await projectService.getById(req.user!.id, String(req.params.id));
      res.json(data);
    } catch (err) {
      next(err);
    }
  },

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const project = await projectService.create(req.user!.id, req.body);
      res.status(201).json({ project });
    } catch (err) {
      next(err);
    }
  },

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const project = await projectService.update(req.user!.id, String(req.params.id), req.body);
      res.json({ project });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await projectService.remove(req.user!.id, String(req.params.id));
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
