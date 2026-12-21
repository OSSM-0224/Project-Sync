import mongoose, { Schema, type Model, type Document } from 'mongoose';
import type {
  FieldMappingEntry,
  ImportSuggestionStatus,
  PlatformSlug,
  ProjectAutofillField,
  ProjectScreenshot,
  SyncState,
} from './types.ts';

export interface UserDoc extends Document {
  name: string;
  email: string;
  passwordHash: string;
  githubUsername: string;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<UserDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    githubUsername: { type: String, default: '', trim: true, maxlength: 60 },
  },
  { timestamps: true }
);

export interface ProjectDoc extends Document {
  userId: mongoose.Types.ObjectId;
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
  createdAt: Date;
  updatedAt: Date;
}

const ScreenshotSchema = new Schema<ProjectScreenshot>(
  {
    url: { type: String, required: true },
    caption: { type: String, default: '' },
  },
  { _id: false }
);

const ProjectSchema = new Schema<ProjectDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    shortDescription: { type: String, default: '', maxlength: 360 },
    detailedDescription: { type: String, default: '', maxlength: 6000 },
    techStack: { type: [String], default: [] },
    role: { type: String, default: '', maxlength: 120 },
    githubUrl: { type: String, default: '' },
    liveUrl: { type: String, default: '' },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    isOngoing: { type: Boolean, default: false },
    screenshots: { type: [ScreenshotSchema], default: [] },
    keyAchievements: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    sourceRepo: { type: String, default: '' },
  },
  { timestamps: true }
);

export interface PlatformDoc extends Document {
  slug: PlatformSlug;
  name: string;
  editUrl: string;
  urlPatterns: string[];
  tone: string;
  descriptionLimit: number;
  titleLimit: number;
  summaryLimit: number;
  fieldMapping: FieldMappingEntry[];
  updatedAt: Date;
}

const FieldMappingSchema = new Schema<FieldMappingEntry>(
  {
    sourceField: { type: String, required: true },
    platformLabel: { type: String, required: true },
    required: { type: Boolean, default: false },
    maxChars: { type: Number, default: null },
  },
  { _id: false }
);

const PlatformSchema = new Schema<PlatformDoc>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      enum: ['naukri', 'internshala', 'superset', 'cutshort', 'linkedin'],
    },
    name: { type: String, required: true, trim: true },
    editUrl: { type: String, required: true },
    urlPatterns: { type: [String], default: [] },
    tone: { type: String, required: true },
    descriptionLimit: { type: Number, required: true, default: 1000 },
    titleLimit: { type: Number, required: true, default: 100 },
    summaryLimit: { type: Number, required: true, default: 250 },
    fieldMapping: { type: [FieldMappingSchema], default: [] },
  },
  { timestamps: true }
);

export interface PlatformContentDoc extends Document {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  platformId: mongoose.Types.ObjectId;
  platformSlug: PlatformSlug;
  generatedTitle: string;
  generatedDescription: string;
  generatedHighlights: string[];
  techStackText: string;
  modelUsed: string;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformContentSchema = new Schema<PlatformContentDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    platformId: { type: Schema.Types.ObjectId, ref: 'Platform', required: true },
    platformSlug: {
      type: String,
      required: true,
      enum: ['naukri', 'internshala', 'superset', 'cutshort', 'linkedin'],
    },
    generatedTitle: { type: String, default: '' },
    generatedDescription: { type: String, default: '' },
    generatedHighlights: { type: [String], default: [] },
    techStackText: { type: String, default: '' },
    modelUsed: { type: String, default: 'manual' },
  },
  { timestamps: true }
);
PlatformContentSchema.index({ projectId: 1, platformSlug: 1 }, { unique: true });

export interface SyncStatusDoc extends Document {
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  platformId: mongoose.Types.ObjectId;
  platformSlug: PlatformSlug;
  status: SyncState;
  existsOnPlatform: boolean;
  platformProjectTitle: string;
  platformProjectUrl: string;
  matchConfidence: number | null;
  lastSyncedAt: Date | null;
  note: string;
  updatedAt: Date;
}

const SyncStatusSchema = new Schema<SyncStatusDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    platformId: { type: Schema.Types.ObjectId, ref: 'Platform', required: true },
    platformSlug: {
      type: String,
      required: true,
      enum: ['naukri', 'internshala', 'superset', 'cutshort', 'linkedin'],
    },
    status: {
      type: String,
      enum: ['pending', 'ready', 'updated', 'needs_update', 'skipped'],
      default: 'pending',
    },
    existsOnPlatform: { type: Boolean, default: false },
    platformProjectTitle: { type: String, default: '', maxlength: 200 },
    platformProjectUrl: { type: String, default: '', maxlength: 500 },
    matchConfidence: { type: Number, default: null, min: 0, max: 1 },
    lastSyncedAt: { type: Date, default: null },
    note: { type: String, default: '', maxlength: 400 },
  },
  { timestamps: true }
);
SyncStatusSchema.index({ projectId: 1, platformSlug: 1 }, { unique: true });

export interface ImportSuggestionDoc extends Document {
  userId: mongoose.Types.ObjectId;
  platformSlug: PlatformSlug;
  platformName: string;
  title: string;
  description: string;
  platformProjectUrl: string;
  matchedProjectId: mongoose.Types.ObjectId | null;
  matchedProjectTitle: string | null;
  matchConfidence: number | null;
  status: ImportSuggestionStatus;
  createdAt: Date;
  updatedAt: Date;
}

const ImportSuggestionSchema = new Schema<ImportSuggestionDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    platformSlug: {
      type: String,
      required: true,
      enum: ['naukri', 'internshala', 'superset', 'cutshort', 'linkedin'],
    },
    platformName: { type: String, required: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 4000 },
    platformProjectUrl: { type: String, default: '', maxlength: 500 },
    matchedProjectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    matchedProjectTitle: { type: String, default: null, maxlength: 200 },
    matchConfidence: { type: Number, default: null, min: 0, max: 1 },
    status: {
      type: String,
      enum: ['pending', 'confirmed_new', 'linked_existing', 'dismissed'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

export const UserModel: Model<UserDoc> =
  mongoose.models.User || mongoose.model<UserDoc>('User', UserSchema);
export const ProjectModel: Model<ProjectDoc> =
  mongoose.models.Project || mongoose.model<ProjectDoc>('Project', ProjectSchema);
export const PlatformModel: Model<PlatformDoc> =
  mongoose.models.Platform || mongoose.model<PlatformDoc>('Platform', PlatformSchema);
export const PlatformContentModel: Model<PlatformContentDoc> =
  mongoose.models.PlatformContent ||
  mongoose.model<PlatformContentDoc>('PlatformContent', PlatformContentSchema);
export const SyncStatusModel: Model<SyncStatusDoc> =
  mongoose.models.SyncStatus || mongoose.model<SyncStatusDoc>('SyncStatus', SyncStatusSchema);
export const ImportSuggestionModel: Model<ImportSuggestionDoc> =
  mongoose.models.ImportSuggestion ||
  mongoose.model<ImportSuggestionDoc>('ImportSuggestion', ImportSuggestionSchema);

export interface FieldMappingCacheDoc extends Document {
  platformSlug: PlatformSlug;
  mapping: Record<string, ProjectAutofillField>;
  modelUsed: string;
  createdAt: Date;
  updatedAt: Date;
}

const FieldMappingCacheSchema = new Schema<FieldMappingCacheDoc>(
  {
    platformSlug: {
      type: String,
      required: true,
      unique: true,
      enum: ['naukri', 'internshala', 'superset', 'cutshort', 'linkedin'],
    },
    mapping: { type: Schema.Types.Mixed, default: {} },
    modelUsed: { type: String, default: 'gemini-helium' },
  },
  { timestamps: true }
);

export const FieldMappingCacheModel: Model<FieldMappingCacheDoc> =
  mongoose.models.FieldMappingCache ||
  mongoose.model<FieldMappingCacheDoc>('FieldMappingCache', FieldMappingCacheSchema);

