import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const result = await prisma.user.deleteMany({
    where: {
      email: {
        endsWith: '@seed.buildemics.invalid',
      },
    },
  });

  console.log(`Deleted ${result.count} seed users.`);
}

main()
  .catch((err) => {
    console.error('Seed clear failed:', err.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
