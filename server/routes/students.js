import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import prisma from '../lib/prisma.js';
import { PUBLIC_PROFILE_WHERE, toPublicProfile } from '../lib/profile.js';
import { cosine, embedText } from '../lib/embeddings.js';

const router = Router();

const MAX_QUERY_CHARS = 200;
const RESEARCHER_BOOST = 0.02;
// Calibrated against Gemini embedding cosine similarity scores for directory profiles.
export const SEMANTIC_MIN_SCORE = 0.56;
export const SEMANTIC_RELATIVE_DELTA = 0.045;

const studentsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});

const semanticLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many smart search requests, please try again in a minute.' },
});

router.use(studentsLimiter);

function applySemanticRateLimit(req, res, next) {
  if (req.query.mode === 'semantic') {
    return semanticLimiter(req, res, next);
  }
  return next();
}

function parsePositiveInt(val, fallback) {
  const n = Number.parseInt(val, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function buildSearchText(profile) {
  const projects = Array.isArray(profile.projects) ? profile.projects : [];
  const projectText = projects
    .map((p) => `${p?.title || ''} ${p?.description || ''}`)
    .join(' ');

  return [
    profile.name,
    profile.headline,
    profile.bio,
    ...(Array.isArray(profile.skills) ? profile.skills : []),
    ...(Array.isArray(profile.subjects) ? profile.subjects : []),
    projectText,
  ]
    .join(' ')
    .toLowerCase();
}

function matchesFilters(profile, skill, subject, grade) {
  if (skill) {
    const skills = Array.isArray(profile.skills) ? profile.skills : [];
    if (!skills.some((s) => s.toLowerCase() === skill)) return false;
  }

  if (subject) {
    const subjects = Array.isArray(profile.subjects) ? profile.subjects : [];
    if (!subjects.some((s) => s.toLowerCase() === subject)) return false;
  }

  if (grade) {
    if ((profile.grade || '').trim().toLowerCase() !== grade) return false;
  }

  return true;
}

function matchesKeywordQuery(profile, words, skill, subject, grade) {
  if (!matchesFilters(profile, skill, subject, grade)) return false;

  if (words.length > 0) {
    const haystack = buildSearchText(profile);
    for (const word of words) {
      if (!haystack.includes(word)) return false;
    }
  }

  return true;
}

function runKeywordSearch(profiles, qRaw, skill, subject, grade, page, pageSize, extra = {}) {
  const words = qRaw.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = profiles.filter((p) => matchesKeywordQuery(p, words, skill, subject, grade));
  const total = filtered.length;
  const offset = (page - 1) * pageSize;
  const items = filtered.slice(offset, offset + pageSize).map(toPublicProfile);
  return { items, total, page, pageSize, ...extra };
}

function tallyFacet(map, rawVal) {
  const clean = typeof rawVal === 'string' ? rawVal.trim() : '';
  if (!clean) return;
  const key = clean.toLowerCase();
  const entry = map.get(key);
  if (entry) {
    entry.count += 1;
  } else {
    map.set(key, { value: clean, count: 1 });
  }
}

function topFacets(map, limit = 40) {
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
    .slice(0, limit);
}

router.get('/', applySemanticRateLimit, async (req, res, next) => {
  const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (qRaw.length > MAX_QUERY_CHARS) {
    return res.status(400).json({ error: `Search query must be ${MAX_QUERY_CHARS} characters or fewer.` });
  }

  const mode = req.query.mode === 'semantic' ? 'semantic' : 'keyword';
  const skill = typeof req.query.skill === 'string' ? req.query.skill.trim().toLowerCase() : '';
  const subject = typeof req.query.subject === 'string' ? req.query.subject.trim().toLowerCase() : '';
  const grade = typeof req.query.grade === 'string' ? req.query.grade.trim().toLowerCase() : '';
  const page = parsePositiveInt(req.query.page, 1);
  const pageSize = Math.min(50, parsePositiveInt(req.query.pageSize, 12));

  try {
    const profiles = await prisma.profile.findMany({
      where: PUBLIC_PROFILE_WHERE,
      orderBy: [{ researcher: 'desc' }, { updatedAt: 'desc' }],
    });

    if (mode !== 'semantic' || !qRaw) {
      return res.json(runKeywordSearch(profiles, qRaw, skill, subject, grade, page, pageSize));
    }

    const embeddedPublic = profiles.filter(
      (p) => Array.isArray(p.embedding) && p.embedding.length > 0
    );
    if (embeddedPublic.length === 0) {
      return res.json(
        runKeywordSearch(profiles, qRaw, skill, subject, grade, page, pageSize, { fallback: true })
      );
    }

    let queryVector;
    try {
      queryVector = await embedText(qRaw, 'RETRIEVAL_QUERY');
    } catch {
      return res.json(
        runKeywordSearch(profiles, qRaw, skill, subject, grade, page, pageSize, { fallback: true })
      );
    }

    const candidates = embeddedPublic.filter((p) => matchesFilters(p, skill, subject, grade));
    const scored = candidates.map((profile) => {
      const score = cosine(queryVector, profile.embedding);
      const sortScore = score + (profile.researcher ? RESEARCHER_BOOST : 0);
      return { profile, score, sortScore };
    });

    const topScore = scored.reduce((max, r) => (r.score > max ? r.score : max), 0);
    const cutoff = Math.max(SEMANTIC_MIN_SCORE, topScore - SEMANTIC_RELATIVE_DELTA);

    const relevant = scored
      .filter((r) => r.score >= cutoff)
      .sort((a, b) => b.sortScore - a.sortScore);

    const total = relevant.length;
    const offset = (page - 1) * pageSize;
    const items = relevant.slice(offset, offset + pageSize).map((r) => ({
      ...toPublicProfile(r.profile),
      score: Number(r.score.toFixed(4)),
    }));

    return res.json({ items, total, page, pageSize });
  } catch (err) {
    return next(err);
  }
});

// Registered before /:slug so "facets" is never treated as a slug.
router.get('/facets', async (_req, res, next) => {
  try {
    const profiles = await prisma.profile.findMany({
      where: PUBLIC_PROFILE_WHERE,
      select: { skills: true, subjects: true, grade: true },
    });

    const skillsMap = new Map();
    const subjectsMap = new Map();
    const gradesMap = new Map();

    for (const p of profiles) {
      for (const s of p.skills || []) tallyFacet(skillsMap, s);
      for (const s of p.subjects || []) tallyFacet(subjectsMap, s);
      tallyFacet(gradesMap, p.grade);
    }

    return res.json({
      skills: topFacets(skillsMap),
      subjects: topFacets(subjectsMap),
      grades: topFacets(gradesMap),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const profile = await prisma.profile.findFirst({
      where: {
        ...PUBLIC_PROFILE_WHERE,
        slug: req.params.slug,
      },
    });

    if (!profile) {
      return res.status(404).json({ error: 'Not found' });
    }

    return res.json(toPublicProfile(profile));
  } catch (err) {
    return next(err);
  }
});

export default router;
