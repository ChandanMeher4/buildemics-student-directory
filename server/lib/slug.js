import crypto from 'node:crypto';

export function slugifyName(name) {
  const base = String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return base || 'student';
}

export async function generateUniqueSlug(name, prisma) {
  const base = slugifyName(name);

  const existingBase = await prisma.profile.findUnique({
    where: { slug: base },
    select: { id: true },
  });
  if (!existingBase) {
    return base;
  }

  for (let i = 0; i < 10; i++) {
    const suffix = crypto.randomBytes(2).toString('hex');
    const candidate = `${base}-${suffix}`;
    const taken = await prisma.profile.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!taken) {
      return candidate;
    }
  }

  return `${base}-${crypto.randomBytes(4).toString('hex')}`;
}
