import { store } from '../repositories/store.ts';
import type { FieldMappingEntry, PlatformSlug } from '../models/types.ts';
import { AppError, isSafeHttpUrl } from '../utils/errors.ts';

export const platformService = {
  async list() {
    return store.listPlatforms();
  },

  async getBySlug(slug: PlatformSlug) {
    const platform = await store.findPlatformBySlug(slug);
    if (!platform) throw new AppError(404, 'Platform template not found.');
    return platform;
  },

  async update(
    slug: PlatformSlug,
    patch: {
      editUrl?: string;
      tone?: string;
      descriptionLimit?: number;
      titleLimit?: number;
      summaryLimit?: number;
      fieldMapping?: FieldMappingEntry[];
    }
  ) {
    if (patch.editUrl && !isSafeHttpUrl(patch.editUrl)) {
      throw new AppError(400, 'Edit URL must start with https:// or http://.');
    }
    const updated = await store.updatePlatformBySlug(slug, patch);
    if (!updated) throw new AppError(404, 'Platform template not found.');
    return updated;
  },
};
