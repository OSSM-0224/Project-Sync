export type SyncState = 'pending' | 'ready' | 'updated' | 'needs_update' | 'skipped';

export type PlatformSlug = 'naukri' | 'internshala' | 'superset' | 'cutshort' | 'linkedin';

export type PlatformChoiceValue = 'not_added' | 'exists' | 'skip';

export interface PlatformChoiceItem {
  platformSlug: PlatformSlug;
  choice: PlatformChoiceValue;
  platformProjectTitle: string;
  platformProjectUrl: string;
}

export type NavSection = 'dashboard' | 'projects' | 'platforms' | 'sync' | 'settings';

export interface User {
  id: string;
  name: string;
  email: string;
  githubUsername: string;
  createdAt: string;
}

export interface ProjectScreenshot {
  url: string;
  caption: string;
}

export interface SyncSummaryCounts {
  pending: number;
  ready: number;
  updated: number;
  needs_update: number;
  skipped: number;
}

export interface Project {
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
  syncSummary?: SyncSummaryCounts;
}

export interface FieldMappingEntry {
  sourceField: string;
  platformLabel: string;
  required: boolean;
  maxChars: number | null;
}

export interface Platform {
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

export interface PlatformContent {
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

export interface SyncStatus {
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

export interface ImportSuggestion {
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
  status: 'pending' | 'confirmed_new' | 'linked_existing' | 'dismissed';
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalProjects: number;
  totalSlots: number;
  pendingCount: number;
  readyCount: number;
  updatedCount: number;
  needsUpdateCount: number;
  skippedCount: number;
  pendingSuggestionsCount: number;
  generatedDrafts: number;
  recentProjects: Project[];
  platformBreakdown: Array<{
    slug: PlatformSlug;
    name: string;
    editUrl: string;
    descriptionLimit: number;
    updated: number;
    ready: number;
    needsUpdate: number;
    pending: number;
    skipped: number;
  }>;
  recentActivity: Array<{
    id: string;
    projectId: string;
    projectTitle: string;
    platformSlug: PlatformSlug;
    platformName: string;
    status: SyncState;
    updatedAt: string;
  }>;
}

export interface MatrixRow {
  project: {
    id: string;
    title: string;
    role: string;
    techStack: string[];
    updatedAt: string;
  };
  cells: Record<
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
  >;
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

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  description: string;
  htmlUrl: string;
  homepage: string;
  language: string | null;
  topics: string[];
  stargazersCount: number;
  updatedAt: string;
  fork: boolean;
}

export interface ExtensionFileItem {
  filename: string;
  language: string;
  content: string;
}
