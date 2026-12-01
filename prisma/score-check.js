import prisma from '../server/lib/prisma.js';
import { PUBLIC_PROFILE_WHERE } from '../server/lib/profile.js';
import { cosine, embedText } from '../server/lib/embeddings.js';

const TEST_QUERIES = [
  'climate research',
  'students who built robots',
  'machine learning projects',
  'understanding the brain',
  'economics',
  'banana bread recipe',
];

async function main() {
  const profiles = await prisma.profile.findMany({
    where: PUBLIC_PROFILE_WHERE,
    select: { slug: true, name: true, embedding: true },
  });

  const embedded = profiles.filter((p) => Array.isArray(p.embedding) && p.embedding.length > 0);
  console.log(`Scoring ${embedded.length} public profiles with embeddings:\n`);

  for (const q of TEST_QUERIES) {
    const qVec = await embedText(q, 'RETRIEVAL_QUERY');
    const ranked = embedded
      .map((p) => ({ slug: p.slug, score: cosine(qVec, p.embedding) }))
      .sort((a, b) => b.score - a.score);

    console.log(`Query: "${q}"`);
    for (const r of ranked) {
      console.log(`  ${r.score.toFixed(4)}  ${r.slug}`);
    }
    console.log('');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
