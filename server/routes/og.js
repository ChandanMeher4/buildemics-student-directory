import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { PUBLIC_PROFILE_WHERE, toPublicProfile } from '../lib/profile.js';
import { renderProfileOgPng } from '../lib/og.js';

const router = Router();

router.get('/:slug.png', async (req, res, next) => {
  try {
    const row = await prisma.profile.findFirst({
      where: {
        ...PUBLIC_PROFILE_WHERE,
        slug: req.params.slug,
      },
    });

    if (!row) {
      return res.status(404).json({ error: 'Not found' });
    }

    const png = renderProfileOgPng(toPublicProfile(row));
    res.set('Cache-Control', 'public, max-age=300');
    return res.type('image/png').send(png);
  } catch (err) {
    return next(err);
  }
});

export default router;
