import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_PLATFORMS } from './defaultPlatforms.ts';
import type {
  FieldMappingCacheRecord,
  ImportSuggestionRecord,
  PlatformContentRecord,
  PlatformRecord,
  ProjectRecord,
  StagedExtensionPayload,
  SyncStatusRecord,
  UserRecord,
} from '../models/types.ts';

interface LocalDatabase {
  users: UserRecord[];
  projects: ProjectRecord[];
  platforms: PlatformRecord[];
  platformContents: PlatformContentRecord[];
  syncStatuses: SyncStatusRecord[];
  stagedPayloads: StagedExtensionPayload[];
  importSuggestions: ImportSuggestionRecord[];
  fieldMappingCaches: FieldMappingCacheRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'projectsync.json');

let db: LocalDatabase | null = null;

function nowIso(): string {
  return new Date().toISOString();
}

export function generateId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function createInitialDb(): LocalDatabase {
  const ts = nowIso();
  return {
    users: [],
    projects: [],
    platforms: DEFAULT_PLATFORMS.map((p) => ({
      ...p,
      id: generateId(),
      updatedAt: ts,
    })),
    platformContents: [],
    syncStatuses: [],
    stagedPayloads: [],
    importSuggestions: [],
    fieldMappingCaches: [],
  };
}

function ensureLoaded(): LocalDatabase {
  if (db) return db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
      db = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        platforms: Array.isArray(parsed.platforms) ? parsed.platforms : [],
        platformContents: Array.isArray(parsed.platformContents) ? parsed.platformContents : [],
        syncStatuses: Array.isArray(parsed.syncStatuses) ? parsed.syncStatuses : [],
        stagedPayloads: Array.isArray(parsed.stagedPayloads) ? parsed.stagedPayloads : [],
        importSuggestions: Array.isArray(parsed.importSuggestions) ? parsed.importSuggestions : [],
        fieldMappingCaches: Array.isArray(parsed.fieldMappingCaches)
          ? parsed.fieldMappingCaches
          : [],
      };
    } catch {
      db = createInitialDb();
      persist();
    }
  } else {
    db = createInitialDb();
    persist();
  }
  seedLocalPlatforms();
  return db;
}

function seedLocalPlatforms(): void {
  if (!db) return;
  let changed = false;
  for (const template of DEFAULT_PLATFORMS) {
    if (!db.platforms.some((p) => p.slug === template.slug)) {
      db.platforms.push({
        ...template,
        id: generateId(),
        updatedAt: nowIso(),
      });
      changed = true;
    }
  }
  if (changed) persist();
}

function persist(): void {
  if (!db) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

export function getLocalDb(): LocalDatabase {
  return ensureLoaded();
}

export function saveLocalDb(): void {
  persist();
}
