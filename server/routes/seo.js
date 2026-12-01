import crypto from 'node:crypto';
import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { PUBLIC_PROFILE_WHERE, toPublicProfile } from '../lib/profile.js';
import {
  escapeXml,
  formatProfileMarkdown,
  getSiteUrl,
  getTemplate,
  renderDirectoryPage,
  renderNoindexPage,
  renderNotFoundPage,
  renderStudentPage,
} from '../lib/render.js';

const router = Router();
const MAX_LLMS_FULL_BYTES = 1024 * 1024;
const CRAWLER_AGENTS = [
  '*',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Google-Extended',
  'Applebot-Extended',
  'Googlebot',
  'Bingbot',
];
const DISALLOWED_PATHS = ['/api/', '/dashboard', '/admin', '/login', '/signup'];

router.get('/robots.txt', (_req, res) => {
  const siteUrl = getSiteUrl();
  const blocks = CRAWLER_AGENTS.map((agent) => {
    const lines = [`User-agent: ${agent}`, 'Allow: /'];
    for (const p of DISALLOWED_PATHS) {
      lines.push(`Disallow: ${p}`);
    }
    return lines.join('\n');
  });

  const body = `${blocks.join('\n\n')}\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
  res.set('Cache-Control', 'no-cache');
  res.type('text/plain; charset=utf-8').send(body);
});

router.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const siteUrl = getSiteUrl();
    const profiles = await prisma.profile.findMany({
      where: { ...PUBLIC_PROFILE_WHERE, slug: { not: null } },
      select: { slug: true, updatedAt: true },
      orderBy: [{ updatedAt: 'desc' }],
    });

    const urls = [
      `<url><loc>${escapeXml(`${siteUrl}/`)}</loc></url>`,
      ...profiles.map(
        (p) =>
          `<url><loc>${escapeXml(`${siteUrl}/students/${encodeURIComponent(p.slug)}`)}</loc><lastmod>${escapeXml(
            new Date(p.updatedAt).toISOString()
          )}</lastmod></url>`
      ),
    ];

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
      '',
    ].join('\n');

    res.set('Cache-Control', 'no-cache');
    res.type('application/xml; charset=utf-8').send(xml);
  } catch (err) {
    return next(err);
  }
});

router.get('/llms.txt', async (_req, res, next) => {
  try {
    const siteUrl = getSiteUrl();
    const rows = await prisma.profile.findMany({
      where: { ...PUBLIC_PROFILE_WHERE, slug: { not: null } },
      orderBy: [{ researcher: 'desc' }, { updatedAt: 'desc' }],
    });

    const publicProfiles = rows.map(toPublicProfile);
    const researchers = publicProfiles.filter((p) => p.researcher);
    const students = publicProfiles.filter((p) => !p.researcher).slice(0, 200);

    const formatBullet = (p) => {
      const url = `${siteUrl}/students/${encodeURIComponent(p.slug)}`;
      return p.headline ? `- [${p.name}](${url}): ${p.headline}` : `- [${p.name}](${url})`;
    };

    const sections = [
      '# Buildemics Student Directory',
      '',
      '> Discover what Buildemics students have researched and built. All listed students gave explicit consent to appear in this public directory.',
      '',
      '## Directory',
      '',
      `Browse the directory at ${siteUrl}/.`,
      'Supported search and filter query parameters: `?q=` (keyword search), `?skill=` (exact skill), `?subject=` (exact research/subject area), `?grade=` (grade level).',
      `JSON API: ${siteUrl}/api/students and ${siteUrl}/api/students/facets.`,
      `Full markdown export: ${siteUrl}/llms-full.txt.`,
      '',
      '## Featured Researchers',
      '',
      ...(researchers.length > 0 ? researchers.map(formatBullet) : ['- None listed yet.']),
      '',
      '## Students',
      '',
      'Note: All listed students gave explicit consent to share their profile publicly.',
      '',
      ...(students.length > 0 ? students.map(formatBullet) : ['- None listed yet.']),
      '',
    ];

    res.set('Cache-Control', 'no-cache');
    res.type('text/plain; charset=utf-8').send(sections.join('\n'));
  } catch (err) {
    return next(err);
  }
});

router.get('/llms-full.txt', async (_req, res, next) => {
  try {
    const siteUrl = getSiteUrl();
    const rows = await prisma.profile.findMany({
      where: { ...PUBLIC_PROFILE_WHERE, slug: { not: null } },
      orderBy: [{ researcher: 'desc' }, { updatedAt: 'desc' }],
    });

    const separator = '\n---\n\n';
    let output = '';
    for (const row of rows) {
      const entry = formatProfileMarkdown(toPublicProfile(row), siteUrl);
      const addition = output ? `${separator}${entry}` : entry;
      if (Buffer.byteLength(output + addition, 'utf8') > MAX_LLMS_FULL_BYTES) {
        break;
      }
      output += addition;
    }

    res.set('Cache-Control', 'no-cache');
    res.type('text/plain; charset=utf-8').send(output);
  } catch (err) {
    return next(err);
  }
});

router.get('/students/:slug.md', async (req, res, next) => {
  try {
    const profile = await prisma.profile.findFirst({
      where: {
        ...PUBLIC_PROFILE_WHERE,
        slug: req.params.slug,
      },
    });

    res.set('Cache-Control', 'no-cache');
    if (!profile) {
      return res.status(404).type('text/markdown; charset=utf-8').send('# Not found\n');
    }

    const md = formatProfileMarkdown(toPublicProfile(profile), getSiteUrl());
    return res.type('text/markdown; charset=utf-8').send(md);
  } catch (err) {
    return next(err);
  }
});

router.get('/students/:slug', async (req, res, next) => {
  const template = getTemplate();
  if (!template) {
    return next();
  }

  const lowerSlug = req.params.slug.toLowerCase();
  if (req.path.endsWith('/') || req.params.slug !== lowerSlug) {
    return res.redirect(301, `/students/${encodeURIComponent(lowerSlug)}`);
  }

  try {
    const row = await prisma.profile.findFirst({
      where: {
        ...PUBLIC_PROFILE_WHERE,
        slug: lowerSlug,
      },
    });

    res.set('Cache-Control', 'no-cache');
    if (!row) {
      return res.status(404).type('html').send(renderNotFoundPage(template));
    }

    const html = renderStudentPage(template, toPublicProfile(row), getSiteUrl());
    const etag = `"${crypto.createHash('sha1').update(html).digest('hex')}"`;
    res.set('ETag', etag);

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    return res.status(200).type('html').send(html);
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (_req, res, next) => {
  const template = getTemplate();
  if (!template) {
    return next();
  }

  try {
    const rows = await prisma.profile.findMany({
      where: { ...PUBLIC_PROFILE_WHERE, slug: { not: null } },
      orderBy: [{ researcher: 'desc' }, { updatedAt: 'desc' }],
      take: 24,
    });

    const html = renderDirectoryPage(template, rows.map(toPublicProfile), getSiteUrl());
    res.set('Cache-Control', 'no-cache');
    return res.status(200).type('html').send(html);
  } catch (err) {
    return next(err);
  }
});

router.get(['/dashboard', '/admin', '/login', '/signup'], (_req, res, next) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  const template = getTemplate();
  if (!template) {
    return next();
  }
  res.set('Cache-Control', 'no-cache');
  return res.status(200).type('html').send(renderNoindexPage(template));
});

export default router;
