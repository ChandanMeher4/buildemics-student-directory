import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { generateUniqueSlug } from '../lib/slug.js';
import { refreshProfileEmbedding } from '../lib/embeddings.js';

const router = Router();
router.use(requireAuth);

export function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const requiredHttpUrl = z
  .string()
  .trim()
  .refine(isHttpUrl, 'URL must be a valid http(s) URL');

const optionalHttpUrl = z
  .string()
  .trim()
  .refine((val) => val === '' || isHttpUrl(val), 'URL must be a valid http(s) URL')
  .optional()
  .default('');

const projectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required').max(120, 'Project title max 120 characters'),
  description: z.string().trim().max(600, 'Project description max 600 characters').default(''),
  url: optionalHttpUrl,
});

const linkSchema = z.object({
  label: z.string().trim().min(1, 'Link label is required').max(40, 'Link label max 40 characters'),
  url: requiredHttpUrl,
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().max(100, 'Name max 100 characters'),
  school: z.string().trim().max(150, 'School max 150 characters'),
  grade: z.string().trim().max(30, 'Grade max 30 characters'),
  headline: z.string().trim().max(160, 'Headline max 160 characters'),
  bio: z.string().trim().max(1500, 'Bio max 1500 characters'),
  skills: z
    .array(z.string().trim().min(1, 'Skill cannot be empty').max(40, 'Skill max 40 characters'))
    .max(30, 'Maximum 30 skills'),
  subjects: z
    .array(z.string().trim().min(1, 'Subject cannot be empty').max(40, 'Subject max 40 characters'))
    .max(15, 'Maximum 15 subjects'),
  projects: z.array(projectSchema).max(12, 'Maximum 12 projects'),
  links: z.array(linkSchema).max(10, 'Maximum 10 links'),
  contactEmail: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || z.string().email().safeParse(val).success,
      'Contact email must be a valid email address'
    ),
  hideSchool: z.boolean(),
  hideEmail: z.boolean(),
});

const consentSchema = z.object({
  consent: z.boolean(),
});

const publishSchema = z.object({
  published: z.boolean(),
});

async function getOrCreateProfile(userId) {
  return prisma.profile.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });
}

router.get('/', async (req, res, next) => {
  try {
    const profile = await getOrCreateProfile(req.user.id);
    return res.json({ profile });
  } catch (err) {
    return next(err);
  }
});

router.put('/', async (req, res, next) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const {
    name,
    school,
    grade,
    headline,
    bio,
    skills,
    subjects,
    projects,
    links,
    contactEmail,
    hideSchool,
    hideEmail,
  } = parsed.data;

  try {
    await getOrCreateProfile(req.user.id);
    const profile = await prisma.profile.update({
      where: { userId: req.user.id },
      data: {
        name,
        school,
        grade,
        headline,
        bio,
        skills,
        subjects,
        projects,
        links,
        contactEmail,
        hideSchool,
        hideEmail,
      },
    });
    res.json({ profile });
    refreshProfileEmbedding(profile.id);
    return undefined;
  } catch (err) {
    return next(err);
  }
});

router.patch('/consent', async (req, res, next) => {
  const parsed = consentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  try {
    await getOrCreateProfile(req.user.id);
    const profile = await prisma.profile.update({
      where: { userId: req.user.id },
      data: { consent: parsed.data.consent },
    });
    return res.json({ profile });
  } catch (err) {
    return next(err);
  }
});

router.post('/publish', async (req, res, next) => {
  const parsed = publishSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }

  const { published } = parsed.data;

  try {
    const existing = await getOrCreateProfile(req.user.id);

    if (published) {
      if (!existing.consent) {
        return res.status(400).json({
          error: 'Directory consent must be turned on before publishing.',
        });
      }
      if (!existing.name || !existing.name.trim()) {
        return res.status(400).json({
          error: 'Please add and save your name before publishing.',
        });
      }
    }

    const data = { published };
    if (published && !existing.slug) {
      data.slug = await generateUniqueSlug(existing.name, prisma);
    }

    const profile = await prisma.profile.update({
      where: { userId: req.user.id },
      data,
    });
    res.json({ profile });
    if (published) {
      refreshProfileEmbedding(profile.id);
    }
    return undefined;
  } catch (err) {
    return next(err);
  }
});

export default router;
