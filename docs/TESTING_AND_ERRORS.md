# YugalHire Testing Walkthrough & Error Handling Guide

## 1. End-to-End Verification Walkthrough (Sample Announcements)
Test the complete ingestion-to-publication workflow using the built-in sample announcements:

1. **Public Portal Verification**:
   - Visit `/` and confirm the hero global search, Latest Active Openings, Closing Soon, Featured Companies, Freshers, Internships, Apprenticeships, Work From Home, and Career Resources sections load cleanly.
   - Click any opening (e.g., *Genpact — Apprentice*, *American Express — Apprentice*, *Deloitte — Analyst – Applied AI and Data Analytics*) and verify all 21 structured template sections, `Not Specified` labeling for undisclosed fields, direct official apply link, disclaimer, and related jobs.
   - Visit `/companies/genpact`, `/companies/american-express`, and `/companies/deloitte` to verify employer hub profiles and open/archive tabs.
   - Visit `/latest-jobs/2026/12/15` to verify date-wise archiving using original announcement dates.
2. **Admin Intake & Two-Agent Pipeline**:
   - Sign in at `/admin`.
   - Open **Add Jobs** → **WhatsApp Paste** → click **Load Sample Announcement** (includes Genpact, American Express, and Deloitte).
   - Verify automatic parsing separates all 3 openings, extracts their official career URLs, and runs real-time duplicate detection.
   - Submit to queue, open **AI Processing Queue**, and run **Agent 1 (Research)** followed by **Agent 2 (Article Writer)**.
   - Inspect extracted structured fields in **Research Review**, preview HTML & SEO fields in **Article Editor**, and publish via **Approval Center**.
   - Confirm the individual audit entries appear in **Audit Logs**.

## 2. Error Handling & Resilience Patterns
- **Firestore Permission & Connectivity Diagnostics**: `src/lib/firebase.ts` tests database connectivity on boot and formats structured diagnostics (`handleFirestoreError`) caught gracefully by `ErrorBoundary`.
- **AI Rate Limits & Transient Failures**: `server.ts` implements exponential backoff retries (`max_retries` configurable in Settings), SHA-256 response caching for identical research/writing prompts to conserve quota, and automatic queue pausing when daily token budgets are reached.
- **Unreachable Employer Career Pages**: Some ATS portals block automated scrapers or require login. When Agent 1 cannot fetch a URL directly, it does **not** fabricate details; it extracts strictly from the verified announcement text, marks `verification_status` as `needs_manual_review` or `source_unavailable`, and alerts the admin in Research Review and Approval Center.
- **SSRF & XSS Defenses**: All admin-submitted URLs are checked against a private-network/loopback SSRF denylist before server-side fetching. All AI-generated and admin-edited HTML is sanitized both server-side (`sanitize-html`) and client-side (`DOMPurify`) before rendering.
- **Security Rules Verification**: Validate `firestore.rules` with `npx eslint firestore.rules` and audit against the 12 test invariants documented in `security_spec.md` and `firestore.rules.test.ts`.
