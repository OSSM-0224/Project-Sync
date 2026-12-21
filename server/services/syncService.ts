import { store } from '../repositories/store.ts';
import type { PlatformSlug, SyncState } from '../models/types.ts';
import { AppError, isSafeHttpUrl } from '../utils/errors.ts';

export interface SyncStatusUpdateInput {
  status: SyncState;
  existsOnPlatform?: boolean;
  platformProjectTitle?: string;
  platformProjectUrl?: string;
  matchConfidence?: number | null;
  note?: string;
}

export const syncService = {
  async getMatrix(userId: string) {
    const [projects, platforms, syncs, contents] = await Promise.all([
      store.listProjects(userId),
      store.listPlatforms(),
      store.listSyncStatusesForUser(userId),
      store.listContentsForUser(userId),
    ]);

    const rows = projects.map((project) => {
      const cells: Record<
        string,
        {
          status: SyncState;
          existsOnPlatform: boolean;
          platformProjectTitle: string;
          platformProjectUrl: string;
          matchConfidence: number | null;
          lastSyncedAt: string | null;
          hasContent: boolean;
          note: string;
          updatedAt: string;
        }
      > = {};

      for (const platform of platforms) {
        const entry = syncs.find(
          (s) => s.projectId === project.id && s.platformSlug === platform.slug
        );
        const content = contents.find(
          (c) => c.projectId === project.id && c.platformSlug === platform.slug
        );
        cells[platform.slug] = {
          status: entry?.status || 'pending',
          existsOnPlatform: Boolean(entry?.existsOnPlatform),
          platformProjectTitle: entry?.platformProjectTitle || '',
          platformProjectUrl: entry?.platformProjectUrl || '',
          matchConfidence:
            typeof entry?.matchConfidence === 'number' ? entry.matchConfidence : null,
          lastSyncedAt: entry?.lastSyncedAt || null,
          hasContent: Boolean(content),
          note: entry?.note || '',
          updatedAt: entry?.updatedAt || project.updatedAt,
        };
      }

      return {
        project: {
          id: project.id,
          title: project.title,
          role: project.role,
          techStack: project.techStack,
          updatedAt: project.updatedAt,
        },
        cells,
      };
    });

    return { platforms, rows };
  },

  async updateStatus(
    userId: string,
    projectId: string,
    platformSlug: PlatformSlug,
    input: SyncStatusUpdateInput
  ) {
    const [project, platform] = await Promise.all([
      store.findProjectById(userId, projectId),
      store.findPlatformBySlug(platformSlug),
    ]);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!platform) throw new AppError(404, 'Platform not found.');

    if (input.platformProjectUrl && !isSafeHttpUrl(input.platformProjectUrl)) {
      throw new AppError(400, 'Platform project URL must start with https:// or http://.');
    }

    const lastSyncedAt = input.status === 'updated' ? new Date().toISOString() : undefined;
    return store.upsertSyncStatus({
      userId,
      projectId,
      platformId: platform.id,
      platformSlug,
      status: input.status,
      ...(input.existsOnPlatform !== undefined
        ? { existsOnPlatform: input.existsOnPlatform }
        : input.status === 'skipped'
        ? { existsOnPlatform: false }
        : {}),
      ...(input.platformProjectTitle !== undefined
        ? { platformProjectTitle: input.platformProjectTitle.trim() }
        : {}),
      ...(input.platformProjectUrl !== undefined
        ? { platformProjectUrl: input.platformProjectUrl.trim() }
        : {}),
      ...(input.matchConfidence !== undefined
        ? { matchConfidence: input.matchConfidence }
        : {}),
      ...(lastSyncedAt !== undefined ? { lastSyncedAt } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
    });
  },

  async getDashboardSummary(userId: string) {
    const [projects, platforms, syncs, contents, pendingSuggestions] = await Promise.all([
      store.listProjects(userId),
      store.listPlatforms(),
      store.listSyncStatusesForUser(userId),
      store.listContentsForUser(userId),
      store.listImportSuggestions(userId, { status: 'pending' }),
    ]);

    let pendingCount = 0;
    let readyCount = 0;
    let updatedCount = 0;
    let needsUpdateCount = 0;
    let skippedCount = 0;

    for (const project of projects) {
      for (const platform of platforms) {
        const entry = syncs.find(
          (s) => s.projectId === project.id && s.platformSlug === platform.slug
        );
        const state: SyncState = entry?.status || 'pending';
        if (state === 'pending') pendingCount += 1;
        else if (state === 'ready') readyCount += 1;
        else if (state === 'updated') updatedCount += 1;
        else if (state === 'needs_update') needsUpdateCount += 1;
        else if (state === 'skipped') skippedCount += 1;
      }
    }

    const totalSlots = projects.length * platforms.length;

    const platformBreakdown = platforms.map((platform) => {
      let updated = 0;
      let ready = 0;
      let needsUpdate = 0;
      let pending = 0;
      let skipped = 0;
      for (const project of projects) {
        const entry = syncs.find(
          (s) => s.projectId === project.id && s.platformSlug === platform.slug
        );
        const state: SyncState = entry?.status || 'pending';
        if (state === 'updated') updated += 1;
        else if (state === 'ready') ready += 1;
        else if (state === 'needs_update') needsUpdate += 1;
        else if (state === 'skipped') skipped += 1;
        else pending += 1;
      }
      return {
        slug: platform.slug,
        name: platform.name,
        editUrl: platform.editUrl,
        descriptionLimit: platform.descriptionLimit,
        updated,
        ready,
        needsUpdate,
        pending,
        skipped,
      };
    });

    const recentActivity = [...syncs]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 6)
      .map((entry) => {
        const project = projects.find((p) => p.id === entry.projectId);
        const platform = platforms.find((p) => p.slug === entry.platformSlug);
        return {
          id: entry.id,
          projectId: entry.projectId,
          projectTitle: project?.title || 'Untitled Project',
          platformSlug: entry.platformSlug,
          platformName: platform?.name || entry.platformSlug,
          status: entry.status,
          updatedAt: entry.updatedAt,
        };
      })
      .filter((item) => item.projectTitle !== 'Untitled Project');

    return {
      totalProjects: projects.length,
      totalSlots,
      pendingCount,
      readyCount,
      updatedCount,
      needsUpdateCount,
      skippedCount,
      pendingSuggestionsCount: pendingSuggestions.length,
      generatedDrafts: contents.length,
      recentProjects: projects.slice(0, 5),
      platformBreakdown,
      recentActivity,
    };
  },
};
