# YugalHire Deployment & Architecture Guide

## Architecture Overview
YugalHire is a full-stack React + Express + Firebase Firestore recruitment and career discovery platform featuring a two-agent Gemini AI editorial workflow.

- **Public Portal (`/`, `/latest-jobs`, `/jobs/:slug`, `/companies/:slug`, `/career-resources`)**: Server-backed SPA with dynamic `<title>`, meta descriptions, canonical URLs, OpenGraph/Twitter tags, `JobPosting` JSON-LD structured data, `/robots.txt`, and `/sitemap.xml`.
- **Protected Admin SaaS Dashboard (`/admin`)**: Isolated workspace behind Google Sign-In + server-verified Firebase ID Token JWKS verification + administrator email allowlist.
- **Database & Security**: Cloud Firestore (`ai-studio-e5378df7-8be5-4d84-b057-ddbd766fc064`) protected by strict schema-validating security rules (`firestore.rules`) that prevent unauthenticated writes, privilege escalation, and unapproved publishing.
- **Backend Server (`server.ts`)**: Express server running on port `3000` (serving Vite middleware in development and `dist/` static assets in production). Keeps `GEMINI_API_KEY` strictly server-side, verifies Firebase Auth tokens via Google's public JWKS endpoint, enforces rate limits, blocks SSRF targets, and sanitizes HTML output.

## Environment Variables
Copy `.env.example` to `.env` (or configure in AI Studio Secrets / Cloud Run):

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server-side Gemini API key used by Agent 1 (Researcher) and Agent 2 (Writer). Never expose to browser code. |
| `APP_URL` | Yes | Canonical public URL of the deployed YugalHire instance (used for canonical tags, OG links, and `sitemap.xml`). |
| `ADMIN_ALLOWLIST_EMAILS` | Optional | Comma-separated list of verified admin Google emails in addition to the bootstrapped owner email. |
| `BLOGGER_ACCESS_TOKEN` | Optional | Server-side OAuth access token if syndicating approved articles to Google Blogger v3 API. |
| `BLOGGER_BLOG_ID` | Optional | Default Google Blogger Blog ID for optional syndication. |

## Build & Production Run
```bash
npm install
npm run build
npm run start
```
- `npm run build` compiles the Vite React bundle into `dist/` and copies generated assets from `src/assets/` into `dist/src/assets/`.
- `npm run start` launches `node server.ts` on `PORT=3000` serving `/api/*`, `/robots.txt`, `/sitemap.xml`, and the built SPA.

## SEO Endpoints
- **`/robots.txt`**: Permits indexing of public job, company, category, and date archive pages while explicitly disallowing `/admin` and `/api/`.
- **`/sitemap.xml`**: Dynamically generated XML sitemap covering core routes, category boards, company hubs, date-wise archives, and active job articles.
- **Expired & Admin Pages**: Expired job listings and `/admin` routes render `<meta name="robots" content="noindex, nofollow" />`.
