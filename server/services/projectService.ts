import { store } from '../repositories/store.ts';
import type { PlatformSlug, ProjectScreenshot } from '../models/types.ts';
import { AppError, isSafeHttpUrl, isSafeImageSource } from '../utils/errors.ts';

export interface PlatformChoiceInput {
  platformSlug: PlatformSlug;
  choice: 'exists' | 'not_added' | 'skip';
  platformProjectTitle?: string;
  platformProjectUrl?: string;
}

export interface ProjectInput {
  title: string;
  shortDescription?: string;
  detailedDescription?: string;
  techStack?: string[];
  role?: string;
  githubUrl?: string;
  liveUrl?: string;
  startDate?: string;
  endDate?: string;
  isOngoing?: boolean;
  screenshots?: ProjectScreenshot[];
  keyAchievements?: string[];
  tags?: string[];
  sourceRepo?: string;
  platformChoices?: PlatformChoiceInput[];
}

function normalizeStringList(items: string[] | undefined): string[] {
  if (!items) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      out.push(clean);
    }
  }
  return out;
}

function validateProjectLinks(input: Partial<ProjectInput>) {
  if (input.githubUrl && !isSafeHttpUrl(input.githubUrl)) {
    throw new AppError(400, 'GitHub URL must start with https:// or http://.');
  }
  if (input.liveUrl && !isSafeHttpUrl(input.liveUrl)) {
    throw new AppError(400, 'Live URL must start with https:// or http://.');
  }
  if (input.screenshots) {
    for (const s of input.screenshots) {
      if (!isSafeImageSource(s.url)) {
        throw new AppError(400, 'Each screenshot must be a valid http(s) URL or uploaded image.');
      }
    }
  }
}

export const projectService = {
  async list(userId: string, filters: { search?: string; tag?: string; tech?: string }) {
    const [projects, syncs, platforms] = await Promise.all([
      store.listProjects(userId),
      store.listSyncStatusesForUser(userId),
      store.listPlatforms(),
    ]);

    const search = (filters.search || '').trim().toLowerCase();
    const tag = (filters.tag || '').trim().toLowerCase();
    const tech = (filters.tech || '').trim().toLowerCase();

    const filtered = projects.filter((project) => {
      if (search) {
        const haystack = [
          project.title,
          project.shortDescription,
          project.detailedDescription,
          project.role,
          ...project.techStack,
          ...project.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      if (tag && !project.tags.some((t) => t.toLowerCase() === tag)) return false;
      if (tech && !project.techStack.some((t) => t.toLowerCase() === tech)) return false;
      return true;
    });

    return filtered.map((project) => {
      const projectSyncs = syncs.filter((s) => s.projectId === project.id);
      const counts = {
        pending: 0,
        ready: 0,
        updated: 0,
        needs_update: 0,
        skipped: 0,
      };
      for (const platform of platforms) {
        const entry = projectSyncs.find((s) => s.platformSlug === platform.slug);
        const state = entry ? entry.status : 'pending';
        counts[state] += 1;
      }
      return { ...project, syncSummary: counts };
    });
  },

  async getById(userId: string, projectId: string) {
    const project = await store.findProjectById(userId, projectId);
    if (!project) {
      throw new AppError(404, 'Project not found.');
    }
    const [platforms, contents, syncs] = await Promise.all([
      store.listPlatforms(),
      store.listContentsForProject(userId, projectId),
      store.listSyncStatusesForProject(userId, projectId),
    ]);

    return {
      project,
      platforms,
      contents,
      syncs,
    };
  },

  async create(userId: string, input: ProjectInput) {
    validateProjectLinks(input);
    const project = await store.createProject({
      userId,
      title: input.title.trim(),
      shortDescription: (input.shortDescription || '').trim(),
      detailedDescription: (input.detailedDescription || '').trim(),
      techStack: normalizeStringList(input.techStack),
      role: (input.role || '').trim(),
      githubUrl: (input.githubUrl || '').trim(),
      liveUrl: (input.liveUrl || '').trim(),
      startDate: (input.startDate || '').trim(),
      endDate: input.isOngoing ? '' : (input.endDate || '').trim(),
      isOngoing: Boolean(input.isOngoing),
      screenshots: (input.screenshots || []).map((s) => ({
        url: s.url.trim(),
        caption: (s.caption || '').trim(),
      })),
      keyAchievements: normalizeStringList(input.keyAchievements),
      tags: normalizeStringList(input.tags),
      sourceRepo: (input.sourceRepo || '').trim(),
    });

    const choiceMap = new Map(
      (input.platformChoices || []).map((c) => [c.platformSlug, c])
    );
    const platforms = await store.listPlatforms();
    const nowIso = new Date().toISOString();

    await Promise.all(
      platforms.map((platform) => {
        const selected = choiceMap.get(platform.slug);
        if (selected?.choice === 'exists') {
          const safeUrl =
            selected.platformProjectUrl && isSafeHttpUrl(selected.platformProjectUrl)
              ? selected.platformProjectUrl.trim()
              : '';
          return store.upsertSyncStatus({
            userId,
            projectId: project.id,
            platformId: platform.id,
            platformSlug: platform.slug,
            status: 'updated',
            existsOnPlatform: true,
            platformProjectTitle: (selected.platformProjectTitle || project.title).trim(),
            platformProjectUrl: safeUrl,
            matchConfidence: 1,
            lastSyncedAt: nowIso,
          });
        }
        if (selected?.choice === 'skip') {
          return store.upsertSyncStatus({
            userId,
            projectId: project.id,
            platformId: platform.id,
            platformSlug: platform.slug,
            status: 'skipped',
            existsOnPlatform: false,
            platformProjectTitle: '',
            platformProjectUrl: '',
            matchConfidence: null,
            lastSyncedAt: null,
          });
        }
        return store.upsertSyncStatus({
          userId,
          projectId: project.id,
          platformId: platform.id,
          platformSlug: platform.slug,
          status: 'pending',
          existsOnPlatform: false,
          platformProjectTitle: '',
          platformProjectUrl: '',
          matchConfidence: null,
          lastSyncedAt: null,
        });
      })
    );

    return project;
  },

  async update(userId: string, projectId: string, input: Partial<ProjectInput>) {
    validateProjectLinks(input);
    const existing = await store.findProjectById(userId, projectId);
    if (!existing) {
      throw new AppError(404, 'Project not found.');
    }

    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title.trim();
    if (input.shortDescription !== undefined) patch.shortDescription = input.shortDescription.trim();
    if (input.detailedDescription !== undefined)
      patch.detailedDescription = input.detailedDescription.trim();
    if (input.techStack !== undefined) patch.techStack = normalizeStringList(input.techStack);
    if (input.role !== undefined) patch.role = input.role.trim();
    if (input.githubUrl !== undefined) patch.githubUrl = input.githubUrl.trim();
    if (input.liveUrl !== undefined) patch.liveUrl = input.liveUrl.trim();
    if (input.startDate !== undefined) patch.startDate = input.startDate.trim();
    if (input.isOngoing !== undefined) {
      patch.isOngoing = input.isOngoing;
      if (input.isOngoing) patch.endDate = '';
    }
    if (input.endDate !== undefined && !input.isOngoing) patch.endDate = input.endDate.trim();
    if (input.screenshots !== undefined) {
      patch.screenshots = input.screenshots.map((s) => ({
        url: s.url.trim(),
        caption: (s.caption || '').trim(),
      }));
    }
    if (input.keyAchievements !== undefined) {
      patch.keyAchievements = normalizeStringList(input.keyAchievements);
    }
    if (input.tags !== undefined) patch.tags = normalizeStringList(input.tags);

    const updated = await store.updateProject(userId, projectId, patch);
    if (!updated) throw new AppError(404, 'Project not found.');

    // Editing a project automatically marks previously Ready/Updated platform entries as "needs_update".
    await store.markProjectNeedsUpdate(userId, projectId);
    return updated;
  },

  async remove(userId: string, projectId: string) {
    const deleted = await store.deleteProject(userId, projectId);
    if (!deleted) {
      throw new AppError(404, 'Project not found.');
    }
    return { deleted: true, id: projectId };
  },
};
