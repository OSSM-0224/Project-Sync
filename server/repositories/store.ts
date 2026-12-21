import { getStorageMode } from '../config/db.ts';
import { getLocalDb, saveLocalDb, generateId } from '../data/localStore.ts';
import {
  FieldMappingCacheModel,
  ImportSuggestionModel,
  PlatformContentModel,
  PlatformModel,
  ProjectModel,
  SyncStatusModel,
  UserModel,
} from '../models/mongoose.ts';
import type {
  FieldMappingCacheRecord,
  ImportSuggestionRecord,
  ImportSuggestionStatus,
  PlatformContentRecord,
  PlatformRecord,
  PlatformSlug,
  ProjectAutofillField,
  ProjectRecord,
  StagedExtensionPayload,
  SyncState,
  SyncStatusRecord,
  UserRecord,
} from '../models/types.ts';

// Staged extension payloads are kept in memory when MongoDB is active too, scoped per user.
const memoryStaged = new Map<string, StagedExtensionPayload>();

function toIso(value: Date | string | null | undefined): string {
  if (!value) return new Date().toISOString();
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapUser(doc: any): UserRecord {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    passwordHash: doc.passwordHash,
    githubUsername: doc.githubUsername || '',
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

function mapProject(doc: any): ProjectRecord {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    title: doc.title,
    shortDescription: doc.shortDescription || '',
    detailedDescription: doc.detailedDescription || '',
    techStack: Array.isArray(doc.techStack) ? doc.techStack : [],
    role: doc.role || '',
    githubUrl: doc.githubUrl || '',
    liveUrl: doc.liveUrl || '',
    startDate: doc.startDate || '',
    endDate: doc.endDate || '',
    isOngoing: Boolean(doc.isOngoing),
    screenshots: Array.isArray(doc.screenshots) ? doc.screenshots : [],
    keyAchievements: Array.isArray(doc.keyAchievements) ? doc.keyAchievements : [],
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    sourceRepo: doc.sourceRepo || '',
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

function mapPlatform(doc: any): PlatformRecord {
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    editUrl: doc.editUrl,
    urlPatterns: Array.isArray(doc.urlPatterns) ? doc.urlPatterns : [],
    tone: doc.tone,
    descriptionLimit: doc.descriptionLimit,
    titleLimit: doc.titleLimit,
    summaryLimit: doc.summaryLimit,
    fieldMapping: Array.isArray(doc.fieldMapping) ? doc.fieldMapping : [],
    updatedAt: toIso(doc.updatedAt),
  };
}

function mapContent(doc: any): PlatformContentRecord {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    projectId: String(doc.projectId),
    platformId: String(doc.platformId),
    platformSlug: doc.platformSlug,
    generatedTitle: doc.generatedTitle || '',
    generatedDescription: doc.generatedDescription || '',
    generatedHighlights: Array.isArray(doc.generatedHighlights) ? doc.generatedHighlights : [],
    techStackText: doc.techStackText || '',
    modelUsed: doc.modelUsed || 'manual',
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

function mapSync(doc: any): SyncStatusRecord {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    projectId: String(doc.projectId),
    platformId: String(doc.platformId),
    platformSlug: doc.platformSlug,
    status: doc.status as SyncState,
    existsOnPlatform: Boolean(doc.existsOnPlatform),
    platformProjectTitle: doc.platformProjectTitle || '',
    platformProjectUrl: doc.platformProjectUrl || '',
    matchConfidence:
      typeof doc.matchConfidence === 'number' ? doc.matchConfidence : null,
    lastSyncedAt: doc.lastSyncedAt ? toIso(doc.lastSyncedAt) : null,
    note: doc.note || '',
    updatedAt: toIso(doc.updatedAt),
  };
}

function mapImportSuggestion(doc: any): ImportSuggestionRecord {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    platformSlug: doc.platformSlug,
    platformName: doc.platformName,
    title: doc.title,
    description: doc.description || '',
    platformProjectUrl: doc.platformProjectUrl || '',
    matchedProjectId: doc.matchedProjectId ? String(doc.matchedProjectId) : null,
    matchedProjectTitle: doc.matchedProjectTitle || null,
    matchConfidence:
      typeof doc.matchConfidence === 'number' ? doc.matchConfidence : null,
    status: (doc.status || 'pending') as ImportSuggestionStatus,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

function mapFieldMappingCache(doc: any): FieldMappingCacheRecord {
  return {
    id: String(doc._id),
    platformSlug: doc.platformSlug,
    mapping:
      doc.mapping && typeof doc.mapping === 'object'
        ? (doc.mapping as Record<string, ProjectAutofillField>)
        : {},
    modelUsed: doc.modelUsed || 'gemini-helium',
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

export const store = {
  // ---------------- USERS ----------------
  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.findOne({ email: normalized }).lean();
      return doc ? mapUser(doc) : null;
    }
    const db = getLocalDb();
    return db.users.find((u) => u.email === normalized) || null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (getStorageMode() === 'mongodb') {
      try {
        const doc = await UserModel.findById(id).lean();
        return doc ? mapUser(doc) : null;
      } catch {
        return null;
      }
    }
    const db = getLocalDb();
    return db.users.find((u) => u.id === id) || null;
  },

  async createUser(input: { name: string; email: string; passwordHash: string }): Promise<UserRecord> {
    const normalized = input.email.trim().toLowerCase();
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.create({
        name: input.name.trim(),
        email: normalized,
        passwordHash: input.passwordHash,
      });
      return mapUser(doc);
    }
    const db = getLocalDb();
    const ts = new Date().toISOString();
    const record: UserRecord = {
      id: generateId(),
      name: input.name.trim(),
      email: normalized,
      passwordHash: input.passwordHash,
      githubUsername: '',
      createdAt: ts,
      updatedAt: ts,
    };
    db.users.push(record);
    saveLocalDb();
    return record;
  },

  async updateUser(
    id: string,
    patch: Partial<Pick<UserRecord, 'name' | 'githubUsername'>>
  ): Promise<UserRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true }).lean();
      return doc ? mapUser(doc) : null;
    }
    const db = getLocalDb();
    const user = db.users.find((u) => u.id === id);
    if (!user) return null;
    if (typeof patch.name === 'string') user.name = patch.name;
    if (typeof patch.githubUsername === 'string') user.githubUsername = patch.githubUsername;
    user.updatedAt = new Date().toISOString();
    saveLocalDb();
    return user;
  },

  // ---------------- PLATFORMS ----------------
  async listPlatforms(): Promise<PlatformRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await PlatformModel.find().sort({ name: 1 }).lean();
      return docs.map(mapPlatform);
    }
    const db = getLocalDb();
    return [...db.platforms].sort((a, b) => a.name.localeCompare(b.name));
  },

  async findPlatformBySlug(slug: PlatformSlug): Promise<PlatformRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await PlatformModel.findOne({ slug }).lean();
      return doc ? mapPlatform(doc) : null;
    }
    const db = getLocalDb();
    return db.platforms.find((p) => p.slug === slug) || null;
  },

  async updatePlatformBySlug(
    slug: PlatformSlug,
    patch: Partial<Omit<PlatformRecord, 'id' | 'slug' | 'updatedAt'>>
  ): Promise<PlatformRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await PlatformModel.findOneAndUpdate(
        { slug },
        { $set: patch },
        { new: true }
      ).lean();
      return doc ? mapPlatform(doc) : null;
    }
    const db = getLocalDb();
    const platform = db.platforms.find((p) => p.slug === slug);
    if (!platform) return null;
    Object.assign(platform, patch, { updatedAt: new Date().toISOString() });
    saveLocalDb();
    return platform;
  },

  // ---------------- PROJECTS ----------------
  async listProjects(userId: string): Promise<ProjectRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await ProjectModel.find({ userId }).sort({ updatedAt: -1 }).lean();
      return docs.map(mapProject);
    }
    const db = getLocalDb();
    return db.projects
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async findProjectById(userId: string, projectId: string): Promise<ProjectRecord | null> {
    if (getStorageMode() === 'mongodb') {
      try {
        const doc = await ProjectModel.findOne({ _id: projectId, userId }).lean();
        return doc ? mapProject(doc) : null;
      } catch {
        return null;
      }
    }
    const db = getLocalDb();
    return db.projects.find((p) => p.id === projectId && p.userId === userId) || null;
  },

  async createProject(
    data: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ProjectRecord> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ProjectModel.create(data);
      return mapProject(doc);
    }
    const db = getLocalDb();
    const ts = new Date().toISOString();
    const record: ProjectRecord = {
      ...data,
      id: generateId(),
      createdAt: ts,
      updatedAt: ts,
    };
    db.projects.push(record);
    saveLocalDb();
    return record;
  },

  async updateProject(
    userId: string,
    projectId: string,
    patch: Partial<Omit<ProjectRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>
  ): Promise<ProjectRecord | null> {
    if (getStorageMode() === 'mongodb') {
      try {
        const doc = await ProjectModel.findOneAndUpdate(
          { _id: projectId, userId },
          { $set: patch },
          { new: true }
        ).lean();
        return doc ? mapProject(doc) : null;
      } catch {
        return null;
      }
    }
    const db = getLocalDb();
    const project = db.projects.find((p) => p.id === projectId && p.userId === userId);
    if (!project) return null;
    Object.assign(project, patch, { updatedAt: new Date().toISOString() });
    saveLocalDb();
    return project;
  },

  async deleteProject(userId: string, projectId: string): Promise<boolean> {
    if (getStorageMode() === 'mongodb') {
      try {
        const res = await ProjectModel.deleteOne({ _id: projectId, userId });
        if (res.deletedCount > 0) {
          await PlatformContentModel.deleteMany({ userId, projectId });
          await SyncStatusModel.deleteMany({ userId, projectId });
          return true;
        }
        return false;
      } catch {
        return false;
      }
    }
    const db = getLocalDb();
    const idx = db.projects.findIndex((p) => p.id === projectId && p.userId === userId);
    if (idx === -1) return false;
    db.projects.splice(idx, 1);
    db.platformContents = db.platformContents.filter(
      (c) => !(c.userId === userId && c.projectId === projectId)
    );
    db.syncStatuses = db.syncStatuses.filter(
      (s) => !(s.userId === userId && s.projectId === projectId)
    );
    saveLocalDb();
    return true;
  },

  // ---------------- PLATFORM CONTENT ----------------
  async listContentsForProject(userId: string, projectId: string): Promise<PlatformContentRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await PlatformContentModel.find({ userId, projectId }).lean();
      return docs.map(mapContent);
    }
    const db = getLocalDb();
    return db.platformContents.filter((c) => c.userId === userId && c.projectId === projectId);
  },

  async listContentsForUser(userId: string): Promise<PlatformContentRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await PlatformContentModel.find({ userId }).lean();
      return docs.map(mapContent);
    }
    const db = getLocalDb();
    return db.platformContents.filter((c) => c.userId === userId);
  },

  async findContent(
    userId: string,
    projectId: string,
    platformSlug: PlatformSlug
  ): Promise<PlatformContentRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await PlatformContentModel.findOne({ userId, projectId, platformSlug }).lean();
      return doc ? mapContent(doc) : null;
    }
    const db = getLocalDb();
    return (
      db.platformContents.find(
        (c) => c.userId === userId && c.projectId === projectId && c.platformSlug === platformSlug
      ) || null
    );
  },

  async upsertContent(input: {
    userId: string;
    projectId: string;
    platformId: string;
    platformSlug: PlatformSlug;
    generatedTitle: string;
    generatedDescription: string;
    generatedHighlights: string[];
    techStackText: string;
    modelUsed: string;
  }): Promise<PlatformContentRecord> {
    if (getStorageMode() === 'mongodb') {
      const doc = await PlatformContentModel.findOneAndUpdate(
        { projectId: input.projectId, platformSlug: input.platformSlug },
        {
          $set: {
            userId: input.userId,
            platformId: input.platformId,
            generatedTitle: input.generatedTitle,
            generatedDescription: input.generatedDescription,
            generatedHighlights: input.generatedHighlights,
            techStackText: input.techStackText,
            modelUsed: input.modelUsed,
          },
        },
        { upsert: true, new: true }
      ).lean();
      return mapContent(doc);
    }
    const db = getLocalDb();
    const ts = new Date().toISOString();
    const existing = db.platformContents.find(
      (c) =>
        c.userId === input.userId &&
        c.projectId === input.projectId &&
        c.platformSlug === input.platformSlug
    );
    if (existing) {
      Object.assign(existing, input, { updatedAt: ts });
      saveLocalDb();
      return existing;
    }
    const record: PlatformContentRecord = {
      ...input,
      id: generateId(),
      createdAt: ts,
      updatedAt: ts,
    };
    db.platformContents.push(record);
    saveLocalDb();
    return record;
  },

  // ---------------- SYNC STATUS ----------------
  async listSyncStatusesForUser(userId: string): Promise<SyncStatusRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await SyncStatusModel.find({ userId }).lean();
      return docs.map(mapSync);
    }
    const db = getLocalDb();
    return db.syncStatuses.filter((s) => s.userId === userId);
  },

  async listSyncStatusesForProject(userId: string, projectId: string): Promise<SyncStatusRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const docs = await SyncStatusModel.find({ userId, projectId }).lean();
      return docs.map(mapSync);
    }
    const db = getLocalDb();
    return db.syncStatuses.filter((s) => s.userId === userId && s.projectId === projectId);
  },

  async upsertSyncStatus(input: {
    userId: string;
    projectId: string;
    platformId: string;
    platformSlug: PlatformSlug;
    status: SyncState;
    existsOnPlatform?: boolean;
    platformProjectTitle?: string;
    platformProjectUrl?: string;
    matchConfidence?: number | null;
    lastSyncedAt?: string | null;
    note?: string;
  }): Promise<SyncStatusRecord> {
    if (getStorageMode() === 'mongodb') {
      const update: Record<string, unknown> = {
        userId: input.userId,
        platformId: input.platformId,
        status: input.status,
      };
      if (input.existsOnPlatform !== undefined) update.existsOnPlatform = input.existsOnPlatform;
      if (input.platformProjectTitle !== undefined)
        update.platformProjectTitle = input.platformProjectTitle;
      if (input.platformProjectUrl !== undefined)
        update.platformProjectUrl = input.platformProjectUrl;
      if (input.matchConfidence !== undefined) update.matchConfidence = input.matchConfidence;
      if (input.lastSyncedAt !== undefined) {
        update.lastSyncedAt = input.lastSyncedAt ? new Date(input.lastSyncedAt) : null;
      }
      if (input.note !== undefined) update.note = input.note;
      const doc = await SyncStatusModel.findOneAndUpdate(
        { projectId: input.projectId, platformSlug: input.platformSlug },
        { $set: update },
        { upsert: true, new: true }
      ).lean();
      return mapSync(doc);
    }
    const db = getLocalDb();
    const ts = new Date().toISOString();
    const existing = db.syncStatuses.find(
      (s) =>
        s.userId === input.userId &&
        s.projectId === input.projectId &&
        s.platformSlug === input.platformSlug
    );
    if (existing) {
      existing.status = input.status;
      if (input.existsOnPlatform !== undefined) existing.existsOnPlatform = input.existsOnPlatform;
      if (input.platformProjectTitle !== undefined)
        existing.platformProjectTitle = input.platformProjectTitle;
      if (input.platformProjectUrl !== undefined)
        existing.platformProjectUrl = input.platformProjectUrl;
      if (input.matchConfidence !== undefined) existing.matchConfidence = input.matchConfidence;
      if (input.lastSyncedAt !== undefined) existing.lastSyncedAt = input.lastSyncedAt;
      if (input.note !== undefined) existing.note = input.note;
      existing.updatedAt = ts;
      saveLocalDb();
      return {
        ...existing,
        existsOnPlatform: Boolean(existing.existsOnPlatform),
        platformProjectTitle: existing.platformProjectTitle || '',
        platformProjectUrl: existing.platformProjectUrl || '',
        matchConfidence:
          typeof existing.matchConfidence === 'number' ? existing.matchConfidence : null,
      };
    }
    const record: SyncStatusRecord = {
      id: generateId(),
      userId: input.userId,
      projectId: input.projectId,
      platformId: input.platformId,
      platformSlug: input.platformSlug,
      status: input.status,
      existsOnPlatform: Boolean(input.existsOnPlatform),
      platformProjectTitle: input.platformProjectTitle || '',
      platformProjectUrl: input.platformProjectUrl || '',
      matchConfidence:
        typeof input.matchConfidence === 'number' ? input.matchConfidence : null,
      lastSyncedAt: input.lastSyncedAt ?? null,
      note: input.note ?? '',
      updatedAt: ts,
    };
    db.syncStatuses.push(record);
    saveLocalDb();
    return record;
  },

  async markProjectNeedsUpdate(userId: string, projectId: string): Promise<void> {
    if (getStorageMode() === 'mongodb') {
      await SyncStatusModel.updateMany(
        { userId, projectId, status: { $in: ['updated', 'ready'] } },
        { $set: { status: 'needs_update' } }
      );
      return;
    }
    const db = getLocalDb();
    const ts = new Date().toISOString();
    let changed = false;
    for (const s of db.syncStatuses) {
      if (
        s.userId === userId &&
        s.projectId === projectId &&
        (s.status === 'updated' || s.status === 'ready')
      ) {
        s.status = 'needs_update';
        s.updatedAt = ts;
        changed = true;
      }
    }
    if (changed) saveLocalDb();
  },

  // ---------------- IMPORT SUGGESTIONS ----------------
  async listImportSuggestions(
    userId: string,
    filters?: { status?: ImportSuggestionStatus; platformSlug?: PlatformSlug }
  ): Promise<ImportSuggestionRecord[]> {
    if (getStorageMode() === 'mongodb') {
      const query: Record<string, unknown> = { userId };
      if (filters?.status) query.status = filters.status;
      if (filters?.platformSlug) query.platformSlug = filters.platformSlug;
      const docs = await ImportSuggestionModel.find(query).sort({ createdAt: -1 }).lean();
      return docs.map(mapImportSuggestion);
    }
    const db = getLocalDb();
    return db.importSuggestions
      .filter((s) => {
        if (s.userId !== userId) return false;
        if (filters?.status && s.status !== filters.status) return false;
        if (filters?.platformSlug && s.platformSlug !== filters.platformSlug) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async findImportSuggestionById(
    userId: string,
    id: string
  ): Promise<ImportSuggestionRecord | null> {
    if (getStorageMode() === 'mongodb') {
      try {
        const doc = await ImportSuggestionModel.findOne({ _id: id, userId }).lean();
        return doc ? mapImportSuggestion(doc) : null;
      } catch {
        return null;
      }
    }
    const db = getLocalDb();
    return db.importSuggestions.find((s) => s.id === id && s.userId === userId) || null;
  },

  async createImportSuggestion(
    input: Omit<ImportSuggestionRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<ImportSuggestionRecord> {
    if (getStorageMode() === 'mongodb') {
      const doc = await ImportSuggestionModel.create(input);
      return mapImportSuggestion(doc);
    }
    const db = getLocalDb();
    const ts = new Date().toISOString();
    const record: ImportSuggestionRecord = {
      ...input,
      id: generateId(),
      createdAt: ts,
      updatedAt: ts,
    };
    db.importSuggestions.push(record);
    saveLocalDb();
    return record;
  },

  async updateImportSuggestion(
    userId: string,
    id: string,
    patch: Partial<Pick<ImportSuggestionRecord, 'status' | 'matchedProjectId' | 'matchedProjectTitle' | 'matchConfidence'>>
  ): Promise<ImportSuggestionRecord | null> {
    if (getStorageMode() === 'mongodb') {
      try {
        const doc = await ImportSuggestionModel.findOneAndUpdate(
          { _id: id, userId },
          { $set: patch },
          { new: true }
        ).lean();
        return doc ? mapImportSuggestion(doc) : null;
      } catch {
        return null;
      }
    }
    const db = getLocalDb();
    const item = db.importSuggestions.find((s) => s.id === id && s.userId === userId);
    if (!item) return null;
    Object.assign(item, patch, { updatedAt: new Date().toISOString() });
    saveLocalDb();
    return item;
  },

  // ---------------- STAGED EXTENSION PAYLOAD ----------------
  async setStagedPayload(payload: StagedExtensionPayload): Promise<StagedExtensionPayload> {
    if (getStorageMode() === 'mongodb') {
      memoryStaged.set(payload.userId, payload);
      return payload;
    }
    const db = getLocalDb();
    const idx = db.stagedPayloads.findIndex((p) => p.userId === payload.userId);
    if (idx >= 0) db.stagedPayloads[idx] = payload;
    else db.stagedPayloads.push(payload);
    saveLocalDb();
    return payload;
  },

  async getStagedPayload(userId: string): Promise<StagedExtensionPayload | null> {
    if (getStorageMode() === 'mongodb') {
      return memoryStaged.get(userId) || null;
    }
    const db = getLocalDb();
    return db.stagedPayloads.find((p) => p.userId === userId) || null;
  },

  // ---------------- AI FIELD MAPPING CACHE ----------------
  async getFieldMappingCache(platformSlug: PlatformSlug): Promise<FieldMappingCacheRecord | null> {
    if (getStorageMode() === 'mongodb') {
      const doc = await FieldMappingCacheModel.findOne({ platformSlug }).lean();
      return doc ? mapFieldMappingCache(doc) : null;
    }
    const db = getLocalDb();
    return db.fieldMappingCaches.find((c) => c.platformSlug === platformSlug) || null;
  },

  async upsertFieldMappingCache(input: {
    platformSlug: PlatformSlug;
    mapping: Record<string, ProjectAutofillField>;
    modelUsed: string;
  }): Promise<FieldMappingCacheRecord> {
    if (getStorageMode() === 'mongodb') {
      const doc = await FieldMappingCacheModel.findOneAndUpdate(
        { platformSlug: input.platformSlug },
        {
          $set: {
            mapping: input.mapping,
            modelUsed: input.modelUsed,
          },
        },
        { upsert: true, new: true }
      ).lean();
      return mapFieldMappingCache(doc);
    }
    const db = getLocalDb();
    const ts = new Date().toISOString();
    const existing = db.fieldMappingCaches.find((c) => c.platformSlug === input.platformSlug);
    if (existing) {
      existing.mapping = input.mapping;
      existing.modelUsed = input.modelUsed;
      existing.updatedAt = ts;
      saveLocalDb();
      return existing;
    }
    const record: FieldMappingCacheRecord = {
      id: generateId(),
      platformSlug: input.platformSlug,
      mapping: input.mapping,
      modelUsed: input.modelUsed,
      createdAt: ts,
      updatedAt: ts,
    };
    db.fieldMappingCaches.push(record);
    saveLocalDb();
    return record;
  },
};

