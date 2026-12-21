import mongoose from 'mongoose';
import { connectDatabase, getStorageMode, seedMongoPlatforms } from './config/db.ts';
import { getLocalDb } from './data/localStore.ts';

async function runSeed() {
  const mode = await connectDatabase();
  if (mode === 'mongodb') {
    await seedMongoPlatforms();
    console.log('[seed] Seeded 5 platform templates into MongoDB successfully.');
    await mongoose.disconnect();
  } else {
    const db = getLocalDb();
    console.log(
      `[seed] Local persistent store ready with ${db.platforms.length} platform templates (.data/projectsync.json).`
    );
  }
}

runSeed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
