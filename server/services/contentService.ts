import { store } from '../repositories/store.ts';
import type { PlatformSlug, StagedExtensionPayload } from '../models/types.ts';
import { AppError } from '../utils/errors.ts';

export const contentService = {
  async listForProject(userId: string, projectId: string) {
    const project = await store.findProjectById(userId, projectId);
    if (!project) throw new AppError(404, 'Project not found.');
    return store.listContentsForProject(userId, projectId);
  },

  async save(
    userId: string,
    projectId: string,
    platformSlug: PlatformSlug,
    input: {
      generatedTitle: string;
      generatedDescription: string;
      generatedHighlights?: string[];
      techStackText?: string;
      modelUsed?: string;
    }
  ) {
    const [project, platform] = await Promise.all([
      store.findProjectById(userId, projectId),
      store.findPlatformBySlug(platformSlug),
    ]);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!platform) throw new AppError(404, 'Platform not found.');

    const saved = await store.upsertContent({
      userId,
      projectId,
      platformId: platform.id,
      platformSlug,
      generatedTitle: input.generatedTitle.trim(),
      generatedDescription: input.generatedDescription.trim(),
      generatedHighlights: (input.generatedHighlights || [])
        .map((h) => h.trim())
        .filter(Boolean),
      techStackText: (input.techStackText ?? project.techStack.join(', ')).trim(),
      modelUsed: input.modelUsed || 'manual',
    });

    await store.upsertSyncStatus({
      userId,
      projectId,
      platformId: platform.id,
      platformSlug,
      status: 'ready',
    });

    return saved;
  },

  async stageForExtension(
    userId: string,
    projectId: string,
    platformSlug: PlatformSlug
  ): Promise<StagedExtensionPayload> {
    const [project, platform, content] = await Promise.all([
      store.findProjectById(userId, projectId),
      store.findPlatformBySlug(platformSlug),
      store.findContent(userId, projectId, platformSlug),
    ]);
    if (!project) throw new AppError(404, 'Project not found.');
    if (!platform) throw new AppError(404, 'Platform not found.');

    const payload: StagedExtensionPayload = {
      userId,
      projectId: project.id,
      platformSlug: platform.slug,
      platformName: platform.name,
      editUrl: platform.editUrl,
      stagedAt: new Date().toISOString(),
      fields: {
        title: content?.generatedTitle || project.title,
        description:
          content?.generatedDescription || project.detailedDescription || project.shortDescription,
        shortDescription: project.shortDescription,
        techStack: project.techStack,
        techStackText: content?.techStackText || project.techStack.join(', '),
        role: project.role,
        githubUrl: project.githubUrl,
        liveUrl: project.liveUrl,
        startDate: project.startDate,
        endDate: project.isOngoing ? '' : project.endDate,
        isOngoing: project.isOngoing,
        keyAchievements: content?.generatedHighlights?.length
          ? content.generatedHighlights
          : project.keyAchievements,
      },
    };

    return store.setStagedPayload(payload);
  },
};
