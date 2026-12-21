import type { NextFunction, Response } from 'express';
import { z } from 'zod';
import { aiService } from '../services/aiService.ts';
import { contentService } from '../services/contentService.ts';
import { store } from '../repositories/store.ts';
import { extensionBundleService } from '../services/extensionBundleService.ts';
import { githubService } from '../services/githubService.ts';
import { syncService } from '../services/syncService.ts';
import { importSuggestionService } from '../services/importSuggestionService.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { parsePlatformSlug } from './platformController.ts';

export const saveContentSchema = z.object({
  generatedTitle: z.string().trim().min(1, 'Title is required.').max(300),
  generatedDescription: z.string().trim().min(1, 'Description is required.').max(5000),
  generatedHighlights: z.array(z.string().max(300)).max(10).optional().default([]),
  techStackText: z.string().max(400).optional(),
  modelUsed: z.string().max(80).optional().default('manual'),
});

export const updateSyncSchema = z.object({
  status: z.enum(['pending', 'ready', 'updated', 'needs_update', 'skipped']),
  existsOnPlatform: z.boolean().optional(),
  platformProjectTitle: z.string().max(200).optional(),
  platformProjectUrl: z.string().max(500).optional(),
  matchConfidence: z.number().min(0).max(1).nullable().optional(),
  note: z.string().max(400).optional(),
});

const platformItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional().default(''),
  platformProjectUrl: z.string().max(500).optional().default(''),
});

export const matchTitlesSchema = z.object({
  platformSlug: z.enum(['naukri', 'internshala', 'superset', 'cutshort', 'linkedin']),
  items: z.array(platformItemSchema).max(100),
});

export const createSuggestionsSchema = z.object({
  platformSlug: z.enum(['naukri', 'internshala', 'superset', 'cutshort', 'linkedin']),
  items: z.array(platformItemSchema).min(1).max(100),
});

export const linkSuggestionSchema = z.object({
  projectId: z.string().trim().min(1),
});

const formFieldStructureSchema = z.object({
  identifier: z.string().trim().min(1).max(160),
  tag: z.string().trim().min(1).max(30),
  type: z.string().trim().max(30).optional().default('text'),
  name: z.string().trim().max(120).optional(),
  id: z.string().trim().max(120).optional(),
  placeholder: z.string().trim().max(160).optional(),
  label: z.string().trim().max(160).optional(),
  ariaLabel: z.string().trim().max(160).optional(),
});

export const mapFieldsSchema = z.object({
  platformSlug: z.enum(['naukri', 'internshala', 'superset', 'cutshort', 'linkedin']),
  fields: z.array(formFieldStructureSchema).min(1).max(60),
  forceRefresh: z.boolean().optional().default(false),
});

export const contentController = {
  async save(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const projectId = String(req.params.projectId);
      const platformSlug = parsePlatformSlug(String(req.params.platformSlug));
      const content = await contentService.save(req.user!.id, projectId, platformSlug, req.body);
      res.json({ content });
    } catch (err) {
      next(err);
    }
  },

  async generate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const projectId = String(req.params.projectId);
      const platformSlug = parsePlatformSlug(String(req.params.platformSlug));
      const generated = await aiService.generateForPlatform(req.user!.id, projectId, platformSlug);
      res.json({ generated });
    } catch (err) {
      next(err);
    }
  },

  async stage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const projectId = String(req.params.projectId);
      const platformSlug = parsePlatformSlug(String(req.params.platformSlug));
      const payload = await contentService.stageForExtension(
        req.user!.id,
        projectId,
        platformSlug
      );
      res.json({ payload });
    } catch (err) {
      next(err);
    }
  },

  async getFieldMapping(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const platformSlug = parsePlatformSlug(String(req.params.platformSlug));
      const result = await aiService.getCachedFieldMapping(platformSlug);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async mapFields(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await aiService.mapFormFields({
        platformSlug: req.body.platformSlug,
        fields: req.body.fields,
        forceRefresh: Boolean(req.body.forceRefresh),
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};

export const syncController = {
  async dashboard(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const summary = await syncService.getDashboardSummary(req.user!.id);
      res.json(summary);
    } catch (err) {
      next(err);
    }
  },

  async matrix(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = await syncService.getMatrix(req.user!.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const projectId = String(req.params.projectId);
      const platformSlug = parsePlatformSlug(String(req.params.platformSlug));
      const syncStatus = await syncService.updateStatus(
        req.user!.id,
        projectId,
        platformSlug,
        req.body
      );
      res.json({ syncStatus });
    } catch (err) {
      next(err);
    }
  },

  async matchTitles(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const matches = await importSuggestionService.matchTitles(
        req.user!.id,
        req.body.platformSlug,
        req.body.items
      );
      res.json({ matches });
    } catch (err) {
      next(err);
    }
  },
};

export const importSuggestionController = {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const rawSlug =
        typeof req.query.platformSlug === 'string' ? req.query.platformSlug : '';
      const platformSlug = rawSlug ? parsePlatformSlug(rawSlug) : undefined;
      const suggestions = await importSuggestionService.list(req.user!.id, platformSlug);
      res.json({ suggestions });
    } catch (err) {
      next(err);
    }
  },

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await importSuggestionService.createSuggestions(
        req.user!.id,
        req.body.platformSlug,
        req.body.items
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async confirmNew(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await importSuggestionService.confirmNew(
        req.user!.id,
        String(req.params.id)
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async linkExisting(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await importSuggestionService.linkExisting(
        req.user!.id,
        String(req.params.id),
        req.body.projectId
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  async dismiss(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await importSuggestionService.dismiss(
        req.user!.id,
        String(req.params.id)
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};

export const extensionController = {
  async getStaged(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const payload = await store.getStagedPayload(req.user!.id);
      res.json({ payload });
    } catch (err) {
      next(err);
    }
  },

  async listFiles(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const files = extensionBundleService.listFiles();
      res.json({ files });
    } catch (err) {
      next(err);
    }
  },

  async downloadFile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const file = extensionBundleService.readSingleFile(String(req.params.filename));
      res.setHeader('Content-Disposition', `attachment; filename="${pathBasename(file.filename)}"`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(file.content);
    } catch (err) {
      next(err);
    }
  },
};

function pathBasename(name: string): string {
  const parts = name.split('/');
  return parts[parts.length - 1] || name;
}

export const githubController = {
  async listRepos(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const username = typeof req.query.username === 'string' ? req.query.username : '';
      const repos = await githubService.listUserRepos(username);
      res.json({ repos });
    } catch (err) {
      next(err);
    }
  },
};
