import Fuse from 'fuse.js';
import { store } from '../repositories/store.ts';
import { projectService } from './projectService.ts';
import type { PlatformSlug, ProjectRecord } from '../models/types.ts';
import { AppError, isSafeHttpUrl } from '../utils/errors.ts';

export interface PlatformItemInput {
  title: string;
  description?: string;
  platformProjectUrl?: string;
}

function computeBestMatch(
  targetTitle: string,
  projects: ProjectRecord[]
): { project: ProjectRecord | null; confidence: number | null } {
  if (!targetTitle.trim() || projects.length === 0) {
    return { project: null, confidence: null };
  }

  const fuse = new Fuse(projects, {
    keys: ['title'],
    includeScore: true,
    threshold: 0.3,
    ignoreLocation: true,
  });

  const hits = fuse.search(targetTitle.trim());
  if (hits.length === 0) {
    return { project: null, confidence: null };
  }

  const best = hits[0];
  const score = typeof best.score === 'number' ? best.score : 1;
  const confidence = Math.max(0, Math.min(1, Number((1 - score).toFixed(2))));
  return { project: best.item, confidence };
}

export const importSuggestionService = {
  /**
   * Read-only fuzzy matching against dashboard projects. Never mutates state.
   */
  async matchTitles(
    userId: string,
    platformSlug: PlatformSlug,
    items: PlatformItemInput[]
  ) {
    const [platform, projects] = await Promise.all([
      store.findPlatformBySlug(platformSlug),
      store.listProjects(userId),
    ]);
    if (!platform) throw new AppError(404, 'Platform template not found.');

    return items.map((item) => {
      const cleanTitle = item.title.trim();
      const { project, confidence } = computeBestMatch(cleanTitle, projects);
      return {
        platformSlug,
        platformName: platform.name,
        platformProjectTitle: cleanTitle,
        platformProjectUrl: isSafeHttpUrl(item.platformProjectUrl || '')
          ? (item.platformProjectUrl || '').trim()
          : '',
        matchedProject: project
          ? { id: project.id, title: project.title, role: project.role }
          : null,
        matchConfidence: confidence,
      };
    });
  },

  /**
   * Stores platform project items as pending suggestions for explicit user review.
   * Never auto-creates or auto-merges into existing dashboard projects.
   */
  async createSuggestions(
    userId: string,
    platformSlug: PlatformSlug,
    items: PlatformItemInput[]
  ) {
    const [platform, projects, existingPending] = await Promise.all([
      store.findPlatformBySlug(platformSlug),
      store.listProjects(userId),
      store.listImportSuggestions(userId, { status: 'pending', platformSlug }),
    ]);
    if (!platform) throw new AppError(404, 'Platform template not found.');

    const seenTitles = new Set(
      existingPending.map((s) => s.title.trim().toLowerCase())
    );
    const created = [];
    let skippedDuplicates = 0;

    for (const raw of items) {
      const title = raw.title.trim();
      if (!title) continue;
      const lower = title.toLowerCase();
      if (seenTitles.has(lower)) {
        skippedDuplicates += 1;
        continue;
      }
      seenTitles.add(lower);

      const safeUrl =
        raw.platformProjectUrl && isSafeHttpUrl(raw.platformProjectUrl)
          ? raw.platformProjectUrl.trim()
          : '';
      const { project, confidence } = computeBestMatch(title, projects);

      const saved = await store.createImportSuggestion({
        userId,
        platformSlug,
        platformName: platform.name,
        title: title.slice(0, 200),
        description: (raw.description || '').trim().slice(0, 4000),
        platformProjectUrl: safeUrl,
        matchedProjectId: project ? project.id : null,
        matchedProjectTitle: project ? project.title : null,
        matchConfidence: confidence,
        status: 'pending',
      });
      created.push(saved);
    }

    return { created, skippedDuplicates };
  },

  async list(userId: string, platformSlug?: PlatformSlug) {
    return store.listImportSuggestions(userId, {
      status: 'pending',
      ...(platformSlug ? { platformSlug } : {}),
    });
  },

  async confirmNew(userId: string, suggestionId: string) {
    const suggestion = await store.findImportSuggestionById(userId, suggestionId);
    if (!suggestion) throw new AppError(404, 'Import suggestion not found.');
    if (suggestion.status !== 'pending') {
      throw new AppError(409, 'This suggestion has already been reviewed.');
    }

    const project = await projectService.create(userId, {
      title: suggestion.title,
      shortDescription: suggestion.description.slice(0, 240),
      detailedDescription: suggestion.description,
      platformChoices: [
        {
          platformSlug: suggestion.platformSlug,
          choice: 'exists',
          platformProjectTitle: suggestion.title,
          platformProjectUrl: suggestion.platformProjectUrl,
        },
      ],
    });

    const updatedSuggestion = await store.updateImportSuggestion(userId, suggestionId, {
      status: 'confirmed_new',
      matchedProjectId: project.id,
      matchedProjectTitle: project.title,
      matchConfidence: 1,
    });

    return { project, suggestion: updatedSuggestion };
  },

  async linkExisting(userId: string, suggestionId: string, projectId: string) {
    const [suggestion, project] = await Promise.all([
      store.findImportSuggestionById(userId, suggestionId),
      store.findProjectById(userId, projectId),
    ]);
    if (!suggestion) throw new AppError(404, 'Import suggestion not found.');
    if (!project) throw new AppError(404, 'Target project not found.');
    if (suggestion.status !== 'pending') {
      throw new AppError(409, 'This suggestion has already been reviewed.');
    }

    const platform = await store.findPlatformBySlug(suggestion.platformSlug);
    if (!platform) throw new AppError(404, 'Platform template not found.');

    const confidence =
      suggestion.matchedProjectId === project.id && suggestion.matchConfidence !== null
        ? suggestion.matchConfidence
        : computeBestMatch(suggestion.title, [project]).confidence ?? 1;

    const syncStatus = await store.upsertSyncStatus({
      userId,
      projectId: project.id,
      platformId: platform.id,
      platformSlug: suggestion.platformSlug,
      status: 'updated',
      existsOnPlatform: true,
      platformProjectTitle: suggestion.title,
      platformProjectUrl: suggestion.platformProjectUrl,
      matchConfidence: confidence,
      lastSyncedAt: new Date().toISOString(),
    });

    const updatedSuggestion = await store.updateImportSuggestion(userId, suggestionId, {
      status: 'linked_existing',
      matchedProjectId: project.id,
      matchedProjectTitle: project.title,
      matchConfidence: confidence,
    });

    return { syncStatus, suggestion: updatedSuggestion };
  },

  async dismiss(userId: string, suggestionId: string) {
    const suggestion = await store.findImportSuggestionById(userId, suggestionId);
    if (!suggestion) throw new AppError(404, 'Import suggestion not found.');
    const updated = await store.updateImportSuggestion(userId, suggestionId, {
      status: 'dismissed',
    });
    return { suggestion: updated };
  },
};
