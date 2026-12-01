import { fileURLToPath } from 'node:url';
import prisma from '../server/lib/prisma.js';
import {
  buildEmbeddingText,
  embedText,
  hashEmbeddingText,
} from '../server/lib/embeddings.js';

const DELAY_MS = 350;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function backfillEmbeddings() {
  if (!process.env.GEMINI_API_KEY) {
    console.log('Skipping embedding backfill: GEMINI_API_KEY is not set.');
    return { updated: 0, skipped: 0 };
  }

  const profiles = await prisma.profile.findMany({
    select: {
      id: true,
      name: true,
      headline: true,
      bio: true,
      skills: true,
      subjects: true,
      projects: true,
      grade: true,
      school: true,
      hideSchool: true,
      embedding: true,
      embeddingHash: true,
    },
  });

  let updated = 0;
  let skipped = 0;

  for (const profile of profiles) {
    const text = buildEmbeddingText(profile);
    if (!text) {
      skipped++;
      continue;
    }

    const hash = hashEmbeddingText(text);
    const hasEmbedding = Array.isArray(profile.embedding) && profile.embedding.length > 0;
    if (hasEmbedding && hash === profile.embeddingHash) {
      skipped++;
      continue;
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const embedding = await embedText(text, 'RETRIEVAL_DOCUMENT');
        await prisma.profile.update({
          where: { id: profile.id },
          data: { embedding, embeddingHash: hash },
        });
        updated++;
        break;
      } catch (err) {
        const status = Number(err?.status ?? err?.statusCode);
        if (status === 429 && attempt < 2) {
          await sleep(2000 * (attempt + 1));
          continue;
        }
        console.error('[embed] failed for profile', profile.id, status || err?.message || 'error');
        break;
      }
    }

    await sleep(DELAY_MS);
  }

  console.log(`Embeddings backfill complete: ${updated} updated, ${skipped} skipped.`);
  return { updated, skipped };
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirectRun) {
  backfillEmbeddings()
    .catch((err) => {
      console.error('Embedding backfill failed:', err?.message || err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
