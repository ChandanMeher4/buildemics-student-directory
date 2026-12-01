import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_HTML_PATH = path.resolve(__dirname, '../../client/dist/index.html');
const SITE_NAME = 'Buildemics Student Directory';
const DEFAULT_DESCRIPTION = 'Discover what Buildemics students have researched and built.';

let cachedTemplate;

export function getSiteUrl() {
  const raw = process.env.SITE_URL || `http://localhost:${process.env.PORT || 3001}`;
  return raw.trim().replace(/\/+$/, '');
}

export function getTemplate() {
  if (process.env.NODE_ENV !== 'production') {
    return null;
  }
  if (cachedTemplate !== undefined) {
    return cachedTemplate;
  }
  try {
    cachedTemplate = fs.readFileSync(DIST_HTML_PATH, 'utf8');
  } catch {
    cachedTemplate = null;
  }
  return cachedTemplate;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function injectIntoTemplate(template, { headTags = '', rootHtml = '' }) {
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*>/i, '');

  if (headTags) {
    html = html.replace('</head>', () => `${headTags}\n  </head>`);
  }
  if (rootHtml) {
    html = html.replace('<div id="root"></div>', () => `<div id="root">${rootHtml}</div>`);
  }
  return html;
}

function buildMetaTags({ title, description, canonicalUrl, ogType, ogImage, extraTags = '' }) {
  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    extraTags,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
  ]
    .filter(Boolean)
    .join('\n    ');
}

function buildStudentSummary(profile) {
  const parts = [];
  if (profile.grade && profile.school) {
    parts.push(`${profile.name} is a ${profile.grade} student at ${profile.school}.`);
  } else if (profile.grade) {
    parts.push(`${profile.name} is a ${profile.grade} student.`);
  } else if (profile.school) {
    parts.push(`${profile.name} studies at ${profile.school}.`);
  } else {
    parts.push(`${profile.name} is a student in the Buildemics Student Directory.`);
  }

  if (profile.skills?.length) {
    parts.push(`Skills: ${profile.skills.join(', ')}.`);
  }
  if (profile.subjects?.length) {
    parts.push(`Research: ${profile.subjects.join(', ')}.`);
  }
  return parts.join(' ');
}

function buildStudentJsonLd(profile, canonicalUrl) {
  const person = {
    '@type': 'Person',
    name: profile.name,
    url: canonicalUrl,
  };

  const description = [profile.headline, profile.bio].filter(Boolean).join(' — ');
  if (description) person.description = description;
  if (profile.headline) person.jobTitle = profile.headline;

  const knowsAbout = [...(profile.skills || []), ...(profile.subjects || [])];
  if (knowsAbout.length > 0) person.knowsAbout = knowsAbout;

  const sameAs = (profile.links || []).map((l) => l?.url).filter(Boolean);
  if (sameAs.length > 0) person.sameAs = sameAs;

  if (profile.school) {
    person.alumniOf = {
      '@type': 'EducationalOrganization',
      name: profile.school,
    };
  }
  if (profile.contactEmail) {
    person.email = profile.contactEmail;
  }
  if (profile.researcher) {
    person.memberOf = {
      '@type': 'Organization',
      name: 'Buildemics',
      url: 'https://buildemics.com',
    };
  }

  const page = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: person,
  };
  if (profile.updatedAt) {
    page.dateModified = new Date(profile.updatedAt).toISOString();
  }
  return page;
}

export function renderStudentPage(template, profile, siteUrl) {
  const canonicalUrl = `${siteUrl}/students/${encodeURIComponent(profile.slug)}`;
  const title = `${profile.name} — ${SITE_NAME}`;
  const description =
    profile.headline ||
    (profile.bio ? profile.bio.slice(0, 160) : `${profile.name} on ${SITE_NAME}.`);

  const jsonLd = buildStudentJsonLd(profile, canonicalUrl);
  const ogImageUrl = `${siteUrl}/og/${encodeURIComponent(profile.slug)}.png`;
  const headTags = [
    buildMetaTags({
      title,
      description,
      canonicalUrl,
      ogType: 'profile',
      ogImage: ogImageUrl,
      extraTags: `<link rel="alternate" type="text/markdown" href="${escapeHtml(`${canonicalUrl}.md`)}" />`,
    }),
    `<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`,
  ].join('\n    ');

  const summary = buildStudentSummary(profile);
  const projectsHtml = (profile.projects || [])
    .map(
      (p) =>
        `<li><h3>${escapeHtml(p.title)}</h3>${p.description ? `<p>${escapeHtml(p.description)}</p>` : ''}${
          p.url ? `<p><a href="${escapeHtml(p.url)}">${escapeHtml(p.url)}</a></p>` : ''
        }</li>`
    )
    .join('');

  const linksHtml = (profile.links || [])
    .map((l) => `<li><a href="${escapeHtml(l.url)}">${escapeHtml(l.label)}</a></li>`)
    .join('');

  const rootHtml = [
    `<main class="container">`,
    `<nav><a href="/">Back to ${escapeHtml(SITE_NAME)}</a></nav>`,
    `<article>`,
    `<h1>${escapeHtml(profile.name)}</h1>`,
    profile.researcher ? `<p><strong>Buildemics Researcher</strong></p>` : '',
    profile.headline ? `<p>${escapeHtml(profile.headline)}</p>` : '',
    `<p>${escapeHtml(summary)}</p>`,
    profile.grade ? `<p>Grade: ${escapeHtml(profile.grade)}</p>` : '',
    profile.school ? `<p>School: ${escapeHtml(profile.school)}</p>` : '',
    profile.bio ? `<section><h2>About</h2><p>${escapeHtml(profile.bio)}</p></section>` : '',
    profile.skills?.length
      ? `<section><h2>Skills</h2><ul>${profile.skills.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul></section>`
      : '',
    profile.subjects?.length
      ? `<section><h2>Subjects</h2><ul>${profile.subjects.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul></section>`
      : '',
    projectsHtml ? `<section><h2>Projects</h2><ul>${projectsHtml}</ul></section>` : '',
    linksHtml ? `<section><h2>Links</h2><ul>${linksHtml}</ul></section>` : '',
    profile.contactEmail
      ? `<section><h2>Contact</h2><p><a href="mailto:${escapeHtml(profile.contactEmail)}">${escapeHtml(profile.contactEmail)}</a></p></section>`
      : '',
    `</article>`,
    `</main>`,
  ]
    .filter(Boolean)
    .join('');

  return injectIntoTemplate(template, { headTags, rootHtml });
}

export function renderDirectoryPage(template, profiles, siteUrl) {
  const canonicalUrl = `${siteUrl}/`;
  const webSiteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: canonicalUrl,
    description: DEFAULT_DESCRIPTION,
  };
  const itemListLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: profiles.map((p, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: `${siteUrl}/students/${encodeURIComponent(p.slug)}`,
      name: p.name,
    })),
  };

  const headTags = [
    buildMetaTags({
      title: SITE_NAME,
      description: DEFAULT_DESCRIPTION,
      canonicalUrl,
      ogType: 'website',
      ogImage: `${siteUrl}/og-default.png`,
    }),
    `<script type="application/ld+json">${safeJsonLd(webSiteLd)}</script>`,
    `<script type="application/ld+json">${safeJsonLd(itemListLd)}</script>`,
  ].join('\n    ');

  const itemsHtml = profiles
    .map(
      (p) =>
        `<li><a href="/students/${escapeHtml(encodeURIComponent(p.slug))}">${escapeHtml(p.name)}</a>${
          p.researcher ? ' (Buildemics Researcher)' : ''
        }${p.headline ? ` — <p>${escapeHtml(p.headline)}</p>` : ''}</li>`
    )
    .join('');

  const rootHtml = [
    `<main class="container">`,
    `<section>`,
    `<h1>${escapeHtml(SITE_NAME)}</h1>`,
    `<p>${escapeHtml(DEFAULT_DESCRIPTION)}</p>`,
    `<p><a href="/signup">Create your profile</a></p>`,
    `</section>`,
    `<section>`,
    `<h2>Students</h2>`,
    itemsHtml ? `<ul>${itemsHtml}</ul>` : `<p>No public student profiles yet.</p>`,
    `</section>`,
    `</main>`,
  ].join('');

  return injectIntoTemplate(template, { headTags, rootHtml });
}

export function renderNotFoundPage(template) {
  return template.replace(
    '</head>',
    () => `  <meta name="robots" content="noindex" />\n  </head>`
  );
}

export function renderNoindexPage(template) {
  return template.replace(
    '</head>',
    () => `  <meta name="robots" content="noindex, nofollow" />\n  </head>`
  );
}

export function formatProfileMarkdown(profile, siteUrl) {
  const url = `${siteUrl}/students/${encodeURIComponent(profile.slug)}`;
  const lines = [`# ${profile.name}`];

  if (profile.researcher) lines.push('Badge: Buildemics Researcher');
  if (profile.headline) lines.push(`Headline: ${profile.headline}`);
  if (profile.grade) lines.push(`Grade: ${profile.grade}`);
  if (profile.school) lines.push(`School: ${profile.school}`);
  lines.push(`URL: ${url}`);

  if (profile.bio) {
    lines.push('', '## Bio', profile.bio);
  }
  if (profile.skills?.length) {
    lines.push('', '## Skills', profile.skills.join(', '));
  }
  if (profile.subjects?.length) {
    lines.push('', '## Subjects', profile.subjects.join(', '));
  }
  if (profile.projects?.length) {
    lines.push('', '## Projects');
    for (const p of profile.projects) {
      lines.push(`- **${p.title}**${p.url ? ` (${p.url})` : ''}${p.description ? `: ${p.description}` : ''}`);
    }
  }
  if (profile.links?.length) {
    lines.push('', '## Links');
    for (const l of profile.links) {
      lines.push(`- [${l.label}](${l.url})`);
    }
  }
  if (profile.contactEmail) {
    lines.push('', '## Contact', profile.contactEmail);
  }

  return lines.join('\n') + '\n';
}
