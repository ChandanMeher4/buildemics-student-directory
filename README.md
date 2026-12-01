# Buildemics Student Directory

A full-stack, consent-first student builder and researcher directory built for Buildemics. Students can draft their profile from a PDF resume or project notes using Gemini, edit and control privacy settings, and publish a clean, crawler-ready public page with dynamic Open Graph preview cards.

- **Live URL:** `https://your-app.onrender.com` *(placeholder — replace with deployed URL)*

## Screenshots

- *Directory (`/`)* — `docs/screenshots/directory.png` *(placeholder)*
- *Student Profile (`/students/:slug`)* — `docs/screenshots/profile.png` *(placeholder)*
- *Dashboard & AI Draft (`/dashboard`)* — `docs/screenshots/dashboard.png` *(placeholder)*

## Tech Stack

- **Frontend:** React 18, React Router 6, Vite 6, Inter font, custom CSS design tokens
- **Backend:** Node.js (ESM), Express 4, Helmet, `express-rate-limit`, Multer (memory storage), Zod
- **Database & Auth:** PostgreSQL (Neon), Prisma 6, `bcryptjs`, `jsonwebtoken` (`httpOnly` `sameSite=lax` cookie)
- **AI & Rendering:** `@google/genai`, `pdf-parse`, `@resvg/resvg-js` (with bundled SIL OFL Inter `.ttf` fonts)

## Architecture

```mermaid
flowchart LR
  Browser["React 18 SPA / Crawlers"] -->|"/api/*"| API["Express API Routes"]
  Browser -->|"GET /, /students/:slug, /llms*, /sitemap.xml"| SEO["SSR & Crawler Routes"]
  Browser -->|"GET /og/:slug.png"| OG["resvg-js OG Generator (LRU Cache)"]
  API --> DB["Prisma -> Neon PostgreSQL"]
  SEO --> DB
  OG --> DB
  API -->|"In-memory PDF / text"| AI["pdf-parse + Gemini API"]
```

## How the Consent Model Works

1. Every account starts with an empty profile where `consent = false` and `published = false`.
2. **Public visibility invariant:** A profile is public **only** when `consent === true && published === true` (`PUBLIC_PROFILE_WHERE`).
3. Every public endpoint (`/api/students`, `/api/students/facets`, `/api/students/:slug`, SSR `/`, SSR `/students/:slug`, `/students/:slug.md`, `/og/:slug.png`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`) enforces `PUBLIC_PROFILE_WHERE` and serializes via `toPublicProfile()`.
4. Turning off the consent toggle (`PATCH /api/profile/consent`) immediately hides the profile across the directory, API, SSR pages, OG images, and crawler endpoints without deleting data or changing `published`.
5. `hideSchool` and `hideEmail` independently strip `school` and `contactEmail` from public responses, JSON-LD, Markdown, and OG images.

## How AI Extraction Works

- `POST /api/profile/extract` accepts `multipart/form-data` using `multer.memoryStorage()` (no files are written to disk) with a 5 MB PDF cap, MIME type check, and `%PDF` magic-byte check, rate-limited to 10 requests/hour/user.
- `pdf-parse` extracts text from uploaded PDFs. If fewer than 150 characters are extracted (e.g. scanned/image PDFs), the PDF buffer is sent directly to Gemini as `inlineData` (`application/pdf`).
- **Prompt-injection & PII guardrails:** Gemini's `systemInstruction` treats all resume and project text as untrusted data, ignores embedded instructions, forbids inventing missing facts, and explicitly excludes phone numbers, home addresses, and dates of birth.
- **Validation & non-persistence:** Outputs use structured JSON (`responseSchema`, `temperature: 0.2`), 25s timeout with 1 retry and optional `GEMINI_FALLBACK_MODEL` fallback, and are sanitized/validated through the same `profileUpdateSchema` Zod schema used by `PUT /api/profile` (dropping non-`http(s)` URLs). Nothing is saved or published automatically—the client loads a reviewable draft with a **Discard draft** option.

## How LLM & Search Indexing Works

In production (`NODE_ENV=production`), `server/routes/seo.js` reads `client/dist/index.html` once and injects page metadata plus semantic HTML inside `<div id="root">` (replaced cleanly by React `createRoot`):

- **SSR Pages:** `/` (`WebSite` + `ItemList` JSON-LD + links to top 24 public profiles) and `/students/:slug` (`ProfilePage` + `Person` JSON-LD, OG/Twitter tags pointing to `/og/:slug.png`, `<link rel="alternate" type="text/markdown">`, `ETag`, `Cache-Control: no-cache`, `301` lowercase/no-slash redirects, `404` with `noindex` for non-public/missing slugs).
- **Escaping:** Every dynamic value is HTML/XML-escaped and JSON-LD escapes `<`, `>`, `&`, U+2028, and U+2029.
- **Crawler Endpoints:** `/robots.txt` (explicit `Allow: /` rules for major AI and search bots, disallows private paths), `/sitemap.xml`, `/llms.txt`, `/llms-full.txt` (1 MB cap), and `/students/:slug.md`.
- **Private Pages:** `/dashboard`, `/admin`, `/login`, and `/signup` return `X-Robots-Tag: noindex, nofollow`.

## How Search Works (Keyword & Semantic)

- **Smart search (`mode=semantic`, on by default in the UI):** Embeds the query (`q`, max 200 chars) using `gemini-embedding-001` (`RETRIEVAL_QUERY`, 768 dimensions) with a 200-entry, 10-minute in-memory LRU cache and a separate 20 req/min/IP rate limit. Scores public profiles by cosine similarity, applies exact `skill`/`subject`/`grade` filters, drops matches below the relevance cutoff, and ranks by score with a `+0.02` boost for `Buildemics Researcher` profiles.
- **Profile embeddings:** `PUT /api/profile` and `POST /api/profile/publish` trigger `refreshProfileEmbedding` asynchronously after the HTTP response. It embeds `name`, `headline`, `bio`, `skills`, `subjects`, `projects`, `grade`, and `school` (only if `hideSchool=false`), never emails, skips re-embedding when the SHA-1 `embeddingHash` is unchanged, and stores normalized vectors in `Float[]`.
- **Automatic fallback:** If embeddings are missing or the query embedding request fails, `GET /api/students` falls back to multi-word keyword matching (`fallback: true`).

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Neon `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, and optional `ADMIN_EMAIL` / `ADMIN_PASSWORD`:
   ```bash
   cp .env.example .env
   ```
3. Push the Prisma schema and generate the client:
   ```bash
   npx prisma db push
   ```
4. Run the API server and Vite dev client in two terminals:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Open `http://localhost:5173`.

## Environment Variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string (Neon with `?sslmode=require`) |
| `JWT_SECRET` | Yes | — | Secret used to sign `httpOnly` session cookies |
| `GEMINI_API_KEY` | For AI | — | Google Gemini API key for `@google/genai` |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Primary Gemini model name |
| `GEMINI_FALLBACK_MODEL` | No | — | Optional fallback model on 404/429/5xx |
| `GEMINI_EMBEDDING_MODEL` | No | `gemini-embedding-001` | Embedding model for semantic search |
| `PORT` | No | `3001` | Express HTTP port |
| `NODE_ENV` | No | `development` | Set to `production` to enable SSR and `secure` cookies |
| `SITE_URL` | Prod | `http://localhost:3001` | Canonical public base URL (no trailing slash) |
| `ADMIN_EMAIL` | Seed | — | Email for seeded admin account (skipped if unset) |
| `ADMIN_PASSWORD` | Seed | — | Password for seeded admin (`>= 12` chars in production) |

## Seeding & Clearing Seed Data

- **Seed fictional students (and optional admin):**
  ```bash
  npm run seed
  ```
  Idempotently upserts 10 fictional student profiles (`seed-01@seed.buildemics.invalid` through `seed-10@seed.buildemics.invalid`) with unusable random password hashes, plus the admin account if `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set. Never modifies real users.
- **Backfill missing/stale embeddings:**
  ```bash
  npm run embed
  ```
  Sequentially embeds any profiles with missing or stale `embeddingHash` values (also runs automatically at the end of `npm run seed`).
- **Clear seed students only:**
  ```bash
  npm run seed:clear
  ```
  Deletes only users whose email ends with `@seed.buildemics.invalid` (profiles cascade delete).

## Deployment Notes (Render + Neon)

1. Provision a **Neon** PostgreSQL database and copy the pooled SSL connection string into `DATABASE_URL`.
2. Create a **Render Web Service** connected to the repository:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start` (`prisma db push --skip-generate && node server/index.js`)
3. Set `NODE_ENV=production`, `SITE_URL=https://your-service.onrender.com`, `JWT_SECRET`, `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GEMINI_FALLBACK_MODEL` in Render environment variables.
4. Optionally run `npm run seed` via Render Shell with `ADMIN_EMAIL` and a 12+ char `ADMIN_PASSWORD` set.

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
│   ├── embed.js             # Sequential embedding backfill script
│   ├── score-check.js       # Semantic score diagnostics for seed queries
│   ├── seed.js              # Admin + 10 fictional student seeds
│   └── seed-clear.js        # Removes @seed.buildemics.invalid accounts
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

- Migrate in-memory cosine similarity over `Float[]` to PostgreSQL `pgvector` HNSW indexes once the directory grows past a few thousand profiles (trading zero-extension simplicity now for sub-linear ANN lookup at scale).
- Email verification and password-reset flows via a transactional mailer.
- Endorsement or mentor-verification notes attached to Buildemics Researcher profiles.
- Automated Playwright end-to-end tests covering consent withdrawal, AI draft review, and responsive layouts.
- Custom Open Graph badge variants and dark-mode token support.
