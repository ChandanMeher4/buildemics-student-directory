import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { escapeXml } from './render.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, '../assets/fonts');
const FONT_FILES = [
  path.join(FONTS_DIR, 'Inter-Regular.ttf'),
  path.join(FONTS_DIR, 'Inter-Medium.ttf'),
  path.join(FONTS_DIR, 'Inter-SemiBold.ttf'),
  path.join(FONTS_DIR, 'Inter-Bold.ttf'),
];

const MAX_CACHE_ENTRIES = 200;
const ogCache = new Map();

function getCached(key) {
  if (!ogCache.has(key)) return null;
  const val = ogCache.get(key);
  ogCache.delete(key);
  ogCache.set(key, val);
  return val;
}

function setCached(key, val) {
  if (ogCache.has(key)) {
    ogCache.delete(key);
  } else if (ogCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ogCache.keys().next().value;
    ogCache.delete(oldestKey);
  }
  ogCache.set(key, val);
}

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function truncateText(text, maxChars) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
}

function wrapLines(text, maxCharsPerLine, maxLines) {
  const words = String(text || '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  if (words.length === 0) return [];

  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxCharsPerLine) {
      current = next;
    } else {
      if (lines.length === maxLines - 1) {
        const rest = [current, word, ...words.slice(i + 1)].filter(Boolean).join(' ');
        lines.push(truncateText(rest, maxCharsPerLine));
        return lines;
      }
      if (current) {
        lines.push(current);
        current = word.length > maxCharsPerLine ? truncateText(word, maxCharsPerLine) : word;
      } else {
        lines.push(truncateText(word, maxCharsPerLine));
        current = '';
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function buildOgSvg(profile) {
  const initials = escapeXml(getInitials(profile.name));
  const maxNameChars = profile.researcher ? 24 : 34;
  const displayName = escapeXml(truncateText(profile.name, maxNameChars));
  const metaText = [profile.grade, profile.school].filter(Boolean).join(' · ');
  const displayMeta = metaText ? escapeXml(truncateText(metaText, 56)) : '';
  const headlineLines = wrapLines(profile.headline || '', 54, 2);
  const topSkills = (Array.isArray(profile.skills) ? profile.skills : [])
    .slice(0, 3)
    .map((s) => truncateText(s, 22))
    .filter(Boolean);

  let chipX = 104;
  const chipsSvg = topSkills
    .map((skill) => {
      const width = Math.min(310, Math.max(88, Math.round(skill.length * 11.5 + 40)));
      if (chipX + width > 1096) return '';
      const x = chipX;
      chipX += width + 14;
      return `
        <rect x="${x}" y="388" width="${width}" height="44" rx="22" fill="#FFFFFF" stroke="#BA8CEE" stroke-width="1.5" />
        <text x="${x + width / 2}" y="416" text-anchor="middle" font-family="Inter" font-size="18" font-weight="600" fill="#2F1AA3">${escapeXml(skill)}</text>
      `;
    })
    .join('');

  const researcherSvg = profile.researcher
    ? `
      <rect x="832" y="96" width="264" height="44" rx="22" fill="url(#sparkGrad)" />
      <path d="M860 108l2.7 5.7 6.3.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2-4.5-4.4 6.3-.9z" fill="#FFFFFF" />
      <text x="878" y="124" font-family="Inter" font-size="17" font-weight="700" fill="#FFFFFF">Buildemics Researcher</text>
    `
    : '';

  const headlineSvg = headlineLines
    .map(
      (line, idx) =>
        `<text x="104" y="${268 + idx * 42}" font-family="Inter" font-size="28" font-weight="500" fill="#252829">${escapeXml(line)}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="sparkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#BA8CEE" />
      <stop offset="100%" stop-color="#5C1FD0" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#F1F5F6" />
  <rect width="1200" height="10" fill="url(#sparkGrad)" />
  <rect x="56" y="48" width="1088" height="534" rx="24" fill="#F4F2FF" stroke="${
    profile.researcher ? '#5C1FD0' : '#DDD4F8'
  }" stroke-width="${profile.researcher ? '2.5' : '1.5'}" />
  <circle cx="156" cy="144" r="50" fill="url(#sparkGrad)" />
  <text x="156" y="157" text-anchor="middle" font-family="Inter" font-size="34" font-weight="700" fill="#FFFFFF">${initials}</text>
  <text x="232" y="138" font-family="Inter" font-size="40" font-weight="700" fill="#252829">${displayName}</text>
  ${
    displayMeta
      ? `<text x="232" y="178" font-family="Inter" font-size="22" font-weight="500" fill="#5A6266">${displayMeta}</text>`
      : ''
  }
  ${researcherSvg}
  ${headlineSvg}
  ${chipsSvg}
  <line x1="104" y1="490" x2="1096" y2="490" stroke="#DDD4F8" stroke-width="1.5" />
  <text x="104" y="538" font-family="Inter" font-size="21" font-weight="700" fill="#5C1FD0">Buildemics Student Directory</text>
  <text x="1096" y="538" text-anchor="end" font-family="Inter" font-size="18" font-weight="500" fill="#5A6266">${escapeXml(
    `/students/${profile.slug}`
  )}</text>
</svg>`;
}

export function renderProfileOgPng(profile) {
  const version = profile.updatedAt ? new Date(profile.updatedAt).toISOString() : '';
  const cacheKey = `${profile.slug}:${version}`;
  const hit = getCached(cacheKey);
  if (hit) return hit;

  const svg = buildOgSvg(profile);
  const resvg = new Resvg(svg, {
    font: {
      fontFiles: FONT_FILES,
      loadSystemFonts: false,
      defaultFontFamily: 'Inter',
    },
  });
  const png = resvg.render().asPng();
  setCached(cacheKey, png);
  return png;
}
