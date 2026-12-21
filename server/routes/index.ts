import { Router } from 'express';
import { requireAuth } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import {
  authController,
  loginSchema,
  signupSchema,
  updateProfileSchema,
} from '../controllers/authController.ts';
import {
  projectController,
  projectSchema,
  projectUpdateSchema,
} from '../controllers/projectController.ts';
import {
  platformController,
  platformUpdateSchema,
} from '../controllers/platformController.ts';
import {
  contentController,
  createSuggestionsSchema,
  extensionController,
  githubController,
  importSuggestionController,
  linkSuggestionSchema,
  mapFieldsSchema,
  matchTitlesSchema,
  saveContentSchema,
  syncController,
  updateSyncSchema,
} from '../controllers/workspaceController.ts';

export const apiRouter = Router();

// Public health check
apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'ProjectSync API' });
});

// Auth routes
apiRouter.post('/auth/signup', validateBody(signupSchema), authController.signup);
apiRouter.post('/auth/login', validateBody(loginSchema), authController.login);
apiRouter.post('/auth/logout', authController.logout);
apiRouter.get('/auth/me', requireAuth, authController.me);
apiRouter.patch('/auth/me', requireAuth, validateBody(updateProfileSchema), authController.updateMe);

// Protected workspace routes
apiRouter.use(requireAuth);

// Dashboard & Sync Matrix & Duplicate Match
apiRouter.get('/dashboard/summary', syncController.dashboard);
apiRouter.get('/sync/matrix', syncController.matrix);
apiRouter.post('/sync/match', validateBody(matchTitlesSchema), syncController.matchTitles);
apiRouter.put(
  '/sync/:projectId/:platformSlug',
  validateBody(updateSyncSchema),
  syncController.updateStatus
);

// Import Suggestions (never auto-create/merge — always user confirmed)
apiRouter.get('/import-suggestions', importSuggestionController.list);
apiRouter.post(
  '/import-suggestions',
  validateBody(createSuggestionsSchema),
  importSuggestionController.create
);
apiRouter.post(
  '/import-suggestions/:id/confirm-new',
  importSuggestionController.confirmNew
);
apiRouter.post(
  '/import-suggestions/:id/link-existing',
  validateBody(linkSuggestionSchema),
  importSuggestionController.linkExisting
);
apiRouter.post('/import-suggestions/:id/dismiss', importSuggestionController.dismiss);

// Projects CRUD
apiRouter.get('/projects', projectController.list);
apiRouter.post('/projects', validateBody(projectSchema), projectController.create);
apiRouter.get('/projects/:id', projectController.getById);
apiRouter.put('/projects/:id', validateBody(projectUpdateSchema), projectController.update);
apiRouter.delete('/projects/:id', projectController.remove);

// Platforms
apiRouter.get('/platforms', platformController.list);
apiRouter.put(
  '/platforms/:slug',
  validateBody(platformUpdateSchema),
  platformController.update
);

// AI Content Generator, AI Field Mapping & Platform Copy
apiRouter.post('/ai/generate/:projectId/:platformSlug', contentController.generate);
apiRouter.get('/ai/map-fields/:platformSlug', contentController.getFieldMapping);
apiRouter.post(
  '/ai/map-fields',
  validateBody(mapFieldsSchema),
  contentController.mapFields
);
apiRouter.put(
  '/content/:projectId/:platformSlug',
  validateBody(saveContentSchema),
  contentController.save
);

// Chrome Extension API
apiRouter.post('/extension/stage/:projectId/:platformSlug', contentController.stage);
apiRouter.get('/extension/staged', extensionController.getStaged);
apiRouter.get('/extension/files', extensionController.listFiles);
apiRouter.get('/extension/files/:filename', extensionController.downloadFile);

// GitHub public repo fetcher
apiRouter.get('/github/repos', githubController.listRepos);
