import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const researcherSchema = z.object({
  researcher: z.boolean(),
});

function formatAdminRow(p) {
  return {
    id: p.id,
    name: p.name,
    email: p.user?.email || '',
    slug: p.slug,
    consent: p.consent,
    published: p.published,
    researcher: p.researcher,
  };
}

router.get('/profiles', async (req, res, next) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  try {
    const profiles = await prisma.profile.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
              { user: { email: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : undefined,
      include: { user: { select: { email: true } } },
      orderBy: [{ researcher: 'desc' }, { updatedAt: 'desc' }],
    });

    return res.json({ profiles: profiles.map(formatAdminRow) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/profiles/:id/researcher', async (req, res, next) => {
  const parsed = researcherSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  try {
    const updated = await prisma.profile.update({
      where: { id: req.params.id },
      data: { researcher: parsed.data.researcher },
      include: { user: { select: { email: true } } },
    });

    return res.json({ profile: formatAdminRow(updated) });
  } catch (err) {
    if (err?.code === 'P2025') {
      return res.status(404).json({ error: 'Not found' });
    }
    return next(err);
  }
});

export default router;
