import mongoose from 'mongoose';
import { env } from './env.ts';
import { DEFAULT_PLATFORMS } from '../data/defaultPlatforms.ts';
import { PlatformModel } from '../models/mongoose.ts';
import { getLocalDb } from '../data/localStore.ts';

export type StorageMode = 'mongodb' | 'local';

let activeMode: StorageMode = 'local';

export function getStorageMode(): StorageMode {
  return activeMode;
}

export async function connectDatabase(): Promise<StorageMode> {
  if (!env.mongoUri) {
    getLocalDb();
    activeMode = 'local';
    return activeMode;
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    activeMode = 'mongodb';
    await seedMongoPlatforms();
    return activeMode;
  } catch (err) {
    console.error('[db] MongoDB connection failed; falling back to local persistent store:', err);
    getLocalDb();
    activeMode = 'local';
    return activeMode;
  }
}

export async function seedMongoPlatforms(): Promise<void> {
  for (const template of DEFAULT_PLATFORMS) {
    await PlatformModel.updateOne(
      { slug: template.slug },
      { $setOnInsert: template },
      { upsert: true }
    );
  }
}
