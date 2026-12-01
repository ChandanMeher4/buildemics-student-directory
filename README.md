# Buildemics Student Directory

A directory for Buildemics students to share what they've researched and built. You sign in, opt in to being listed, drop in a PDF resume (or paste project notes) so Gemini drafts your card, tweak whatever you want, and publish when you're ready.

**Live site:** https://buildemics-student-directory.onrender.com/

## Screenshots

![Buildemics Student Directory home page](docs/screenshots/directory.png)

![Student profile page](docs/screenshots/profile.png)

![Dashboard and AI draft editor](docs/screenshots/dashboard.png)

## Tech Stack

- **Frontend:** React 18, React Router 6, Vite 6, plain CSS with custom properties (`tokens.css`) and Inter
- **Backend:** Node 20+, Express 4, Helmet, `express-rate-limit`, Multer (memory-only), Zod
- **Database & Auth:** PostgreSQL on Neon, Prisma 6, `bcryptjs`, `jsonwebtoken` in an `httpOnly` `sameSite=lax` cookie
- **AI & Rendering:** `@google/genai`, `pdf-parse`, `@resvg/resvg-js` with bundled Inter `.ttf` fonts

## Architecture

```mermaid
flowchart LR
  User["Browser / Crawlers"] -->|"/api/*"| API["Express API"]
  User -->|"GET /, /students/:slug, /llms*, /sitemap.xml"| SEO["SSR & Crawler Routes"]
  User -->|"GET /og/:slug.png"| OG["resvg-js OG Cards (LRU Cache)"]
  API --> DB["Prisma -> Neon PostgreSQL"]
  SEO --> DB
  OG --> DB
  API -->|"In-memory PDF / text"| Gemini["pdf-parse + Gemini"]
```

## How the Consent Model Works

Nothing goes public by accident. Every new account starts with `consent = false` and `published = false`. A profile only shows up publicly when **both** are true (`PUBLIC_PROFILE_WHERE`), and every public endpoint passes rows through `toPublicProfile()` so private fields (`id`, `userId`, account email, hidden schools, hidden contact emails) never leak.

If you're already published and flip the consent switch off in `/dashboard`, `published` stays as it was in the database, but the profile disappears immediately from `/`, `/api/students`, `/students/:slug`, `/og/:slug.png`, the sitemap, and `llms.txt`. You can also hide your school name or contact email independently.

## How AI Extraction Works

In `/dashboard`, `POST /api/profile/extract` takes a PDF (up to 5 MB) and/or pasted project notes (up to 6,000 chars) and runs them through Gemini (`responseMimeType: "application/json"`, `temperature: 0.2`, 25s timeout with one retry plus an optional fallback model):

- Uploaded PDFs stay in RAM (`multer.memoryStorage()`) and are checked for both `application/pdf` and `%PDF` leading bytes. Nothing touches disk.
- `pdf-parse` pulls text first; if a PDF has under 150 chars (like a scanned resume), the raw PDF bytes go straight to Gemini as `inlineData`.
- The system prompt tells Gemini to treat the resume as untrusted data, ignore prompt injections inside it, skip PII (phone numbers, home addresses, dates of birth), and never make up missing schools, grades, or links.
- Whatever Gemini sends back gets cleaned up and validated against the exact same Zod schema (`profileUpdateSchema`) used by `PUT /api/profile`, dropping non-`http(s)` links.
- Nothing is saved to Postgres automatically. Instead, it loads into the form as a draft with a **Discard draft** button so you stay in control.

## How Search Works (Keyword & Semantic)

Smart search (`mode=semantic`) is on by default on `/`, with a toggle if you'd rather do literal keyword matching.

- When a profile is saved or published, `refreshProfileEmbedding` builds a text summary (omitting `school` when `hideSchool` is true, and never including emails), checks its SHA-1 `embeddingHash`, and only calls `gemini-embedding-001` (`768` dims) if the text actually changed.
- Search queries are embedded (`RETRIEVAL_QUERY`), cached in memory (200 entries, 10 min TTL), rate-limited at 20 req/min/IP, and scored against stored normalized vectors using cosine similarity, with a small `+0.02` bump for `Buildemics Researcher` profiles and a cutoff to filter out unrelated queries.
- If no embeddings exist yet or the Gemini call fails, it falls back cleanly to multi-word keyword search (`fallback: true`).

## How LLM & Search Indexing Works

When `NODE_ENV=production`, `server/routes/seo.js` reads `client/dist/index.html` once and injects per-page metadata plus semantic HTML inside `<div id="root">` (which React replaces on mount via `createRoot`):

- `/` renders `WebSite` + `ItemList` JSON-LD and real links to the first 24 public profiles.
- `/students/:slug` renders `ProfilePage` + `Person` JSON-LD, Open Graph / Twitter cards pointing to `/og/:slug.png` (rendered on demand via `@resvg/resvg-js` with bundled Inter fonts and a 200-item LRU cache), `ETag` + `Cache-Control: no-cache`, `301` lowercase redirects, and `404` with `noindex` for anything missing or non-public.
- Dynamic values are HTML/XML-escaped, and JSON-LD escapes `<`, `>`, `&`, and Unicode line separators so user input can't break out of `<script>`.
- Crawler routes include `/robots.txt` (explicit `Allow: /` rules for major AI and search crawlers, blocking `/api/`, `/dashboard`, `/admin`, `/login`, `/signup`), `/sitemap.xml`, `/llms.txt`, `/llms-full.txt` (1 MB cap), and `/students/:slug.md`.
- Private routes (`/dashboard`, `/admin`, `/login`, `/signup`) return `X-Robots-Tag: noindex, nofollow`.

## Local Setup

1. Install packages:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and add your Neon `DATABASE_URL`, `JWT_SECRET`, and `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Push the Prisma schema to your database:
   ```bash
   npx prisma db push
   ```
4. Seed the database (loads 10 fictional students and generates embeddings; set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` to also create an admin):
   ```bash
   npm run seed
   ```
5. Start the API server and Vite client in two terminals:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Then open `http://localhost:5173`.

## Environment Variables

| Variable | Required | Default | What it's for |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Yes | — | Neon / PostgreSQL connection string (`?sslmode=require`) |
| `JWT_SECRET` | Yes | — | Signing secret for session cookies |
| `GEMINI_API_KEY` | For AI/Search | — | Gemini API key for `@google/genai` |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Primary extraction model |
| `GEMINI_FALLBACK_MODEL` | No | — | Backup model if primary returns 404/429/5xx |
| `GEMINI_EMBEDDING_MODEL` | No | `gemini-embedding-001` | Embedding model for smart search |
| `PORT` | No | `3001` | Server port |
| `NODE_ENV` | No | `development` | Set to `production` for SSR and `secure` cookies |
| `SITE_URL` | Prod | `http://localhost:3001` | Public site origin (no trailing slash) |
| `ADMIN_EMAIL` | Seed | — | Email for seeded admin (skipped if unset) |
| `ADMIN_PASSWORD` | Seed | — | Password for seeded admin (`>= 12` chars in prod) |

## Seeding & Embeddings

- **Seed 10 fictional students (plus optional admin):** `npm run seed` (idempotent via email upserts for `seed-01@seed.buildemics.invalid` through `seed-10@seed.buildemics.invalid` with random unusable passwords) automatically backfills embeddings at the end and leaves real accounts untouched.
- **Backfill embeddings only:** `npm run embed` processes any profiles missing an embedding or with a stale `embeddingHash`.
- **Clear seed students:** `npm run seed:clear` deletes only `@seed.buildemics.invalid` users (profiles cascade).

## Deploying on Render + Neon

1. Create a Neon Postgres database and grab the pooled connection string for `DATABASE_URL`.
2. Create a Render Web Service from this repo:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start` (`prisma db push --skip-generate && node server/index.js`)
3. Add `NODE_VERSION=22`, `NODE_ENV=production`, `SITE_URL=https://buildemics-student-directory.onrender.com`, `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, and `GEMINI_EMBEDDING_MODEL` in Render's env vars.
4. Render's free plan has no shell, so seed the production database from your own machine: set `DATABASE_URL` (the production string), `NODE_ENV=production`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` (12+ chars) as environment variables in your terminal, then run `npm run seed`.

Note: Render's free tier sleeps after about 15 minutes idle, so the first request can take 30-60 seconds.

## Project Structure

```text
├── client/
│   ├── public/              # favicon.svg, apple-touch-icon.png, og-default.png
│   ├── src/
│   │   ├── components/      # Layout, ProfileForm, ProfileCard, ResearcherBadge, ToggleSwitch, route guards
│   │   ├── lib/             # api.js, AuthContext.jsx
│   │   ├── pages/           # Home (Directory), StudentProfile, Dashboard, Admin, Login, Signup
│   │   └── styles/          # tokens.css
│   └── index.html
├── prisma/
│   ├── schema.prisma        # User and Profile models
│   ├── embed.js             # Sequential embedding backfill
│   ├── score-check.js       # Query similarity check script
│   ├── seed.js              # Fictional student seeds + optional admin
│   └── seed-clear.js        # Deletes @seed.buildemics.invalid accounts
├── server/
│   ├── assets/fonts/        # Bundled Inter .ttf files (SIL OFL)
│   ├── lib/                 # auth, embeddings, extract, og, prisma, profile, render, slug
│   ├── middleware/          # requireAuth, requireAdmin
│   ├── routes/              # auth, profile, extract, students, admin, og, seo
│   └── index.js             # Express entry point
├── .env.example
└── vite.config.js
```

## What I'd Build Next

- Swap in-memory `Float[]` cosine scoring for `pgvector` HNSW indexes once the directory grows past a few thousand profiles (kept `Float[]` now for zero-extension setup).
- Add email verification and password reset flows.
- Let mentors attach short verification notes to `Buildemics Researcher` profiles.
- Add a small Playwright suite covering consent toggles, AI draft review, and mobile layouts.
- Support cohort/year filtering and saved student shortlists for mentors.
