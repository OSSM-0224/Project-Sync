export type SyncState = 'pending' | 'ready' | 'updated' | 'needs_update' | 'skipped';

export type PlatformSlug = 'naukri' | 'internshala' | 'superset' | 'cutshort' | 'linkedin';

export type ImportSuggestionStatus =
  | 'pending'
  | 'confirmed_new'
  | 'linked_existing'
  | 'dismissed';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  githubUsername: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectScreenshot {
  url: string;
  caption: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  title: string;
  shortDescription: string;
  detailedDescription: string;
  techStack: string[];
  role: string;
  githubUrl: string;
  liveUrl: string;
  startDate: string;
  endDate: string;
  isOngoing: boolean;
  screenshots: ProjectScreenshot[];
  keyAchievements: string[];
  tags: string[];
  sourceRepo: string;
  createdAt: string;
  updatedAt: string;
}

export interface FieldMappingEntry {
  sourceField: string;
  platformLabel: string;
  required: boolean;
  maxChars: number | null;
}

export interface PlatformRecord {
  id: string;
  slug: PlatformSlug;
  name: string;
  editUrl: string;
  urlPatterns: string[];
  tone: string;
  descriptionLimit: number;
  titleLimit: number;
  summaryLimit: number;
  fieldMapping: FieldMappingEntry[];
  updatedAt: string;
}

export interface PlatformContentRecord {
  id: string;
  userId: string;
  projectId: string;
  platformId: string;
  platformSlug: PlatformSlug;
  generatedTitle: string;
  generatedDescription: string;
  generatedHighlights: string[];
  techStackText: string;
  modelUsed: string;
  updatedAt: string;
  createdAt: string;
}

export interface SyncStatusRecord {
  id: string;
  userId: string;
  projectId: string;
  platformId: string;
  platformSlug: PlatformSlug;
  status: SyncState;
  existsOnPlatform: boolean;
  platformProjectTitle: string;
  platformProjectUrl: string;
  matchConfidence: number | null;
  lastSyncedAt: string | null;
  note: string;
  updatedAt: string;
}

export interface ImportSuggestionRecord {
  id: string;
  userId: string;
  platformSlug: PlatformSlug;
  platformName: string;
  title: string;
  description: string;
  platformProjectUrl: string;
  matchedProjectId: string | null;
  matchedProjectTitle: string | null;
  matchConfidence: number | null;
  status: ImportSuggestionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StagedExtensionPayload {
  userId: string;
  projectId: string;
  platformSlug: PlatformSlug;
  platformName: string;
  editUrl: string;
  stagedAt: string;
  fields: {
    title: string;
    description: string;
    shortDescription: string;
    techStack: string[];
    techStackText: string;
    role: string;
    githubUrl: string;
    liveUrl: string;
    startDate: string;
    endDate: string;
    isOngoing: boolean;
    keyAchievements: string[];
  };
}

export type ProjectAutofillField =
  | 'title'
  | 'description'
  | 'shortDescription'
  | 'techStackText'
  | 'role'
  | 'githubUrl'
  | 'liveUrl'
  | 'startDate'
  | 'endDate'
  | 'isOngoing'
  | 'keyAchievements';

export interface FieldMappingCacheRecord {
  id: string;
  platformSlug: PlatformSlug;
  mapping: Record<string, ProjectAutofillField>;
  modelUsed: string;
  createdAt: string;
  updatedAt: string;
}

