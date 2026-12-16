# YugalHire Administrator Setup & Editorial Workflow Guide

## 1. Signing In to the Admin Console
1. Navigate to `/admin`.
2. Click **Sign in with Google** and authenticate with an allowlisted administrator email.
3. Both Firestore Security Rules (`firestore.rules`) and the Express backend (`server.ts`) cryptographically verify your Google ID token and confirm your email is authorized.
4. On a fresh database, click **Initialize Sample Catalog** in **Overview** to load verified sample companies (Genpact, American Express, Deloitte, Google, Microsoft, Amazon, ISRO) and openings into Firestore.

## 2. Adding Additional Administrators
1. Open **AI Usage & Settings** → **Authorized Administrators**.
2. Add the teammate's Google UID, verified email, display name, and role (`super_admin`, `editor`, or `reviewer`).
3. To grant server-side AI endpoint access immediately, also include their email in the `ADMIN_ALLOWLIST_EMAILS` environment variable if not using Firestore admin records alone.

## 3. End-to-End Two-Agent Editorial Workflow
YugalHire enforces strict human editorial oversight. **No AI-generated article is ever published automatically.**

1. **Add Jobs (Module B)**:
   - **WhatsApp Announcement**: Paste multi-job WhatsApp messages (or click *Load Genpact / AmEx / Deloitte Sample*). YugalHire parses each opening, extracts company/role/official URL, preserves the original announcement date separately from intake date, and flags duplicates via normalized URL + company/title deduplication keys.
   - **Direct URLs**: Paste one or multiple career portal URLs.
   - **CSV Upload / Google Sheets**: Upload a CSV or import a published Google Sheet CSV URL.
   - **Manual Entry**: Enter structured details directly.
2. **AI Processing Queue (Module C)**:
   - Run **Agent 1 (Job Researcher)** and **Agent 2 (Article Writer)** individually or in batch.
   - Pause/resume the queue at any time. Token consumption is tracked per day and automatically pauses the queue when the daily budget is reached.
3. **Research Review (Module D)**:
   - Inspect Agent 1's extracted fields (qualifications, graduation year, experience, skills, responsibilities, eligibility, salary/stipend, deadline, official apply URL).
   - Unknown details are explicitly labeled `Not Specified` rather than fabricated. Edit any field directly before sending to Agent 2.
4. **Article Editor (Module E)**:
   - Review Agent 2's semantic HTML article, SEO meta title, meta description, URL slug, and live rendered preview.
   - Trigger AI revisions with custom instructions or edit HTML directly (automatically sanitized).
5. **Approval Center (Module F)**:
   - Review the automated 12-point validation checklist (required fields, official URL validity, original date integrity, duplicate check, SEO length checks).
   - **Approve & Publish**, **Reject**, **Request Revision**, or run **Bulk Approve / Bulk Reject** (every record gets its own immutable audit log entry).
6. **Published Content (Module G)**:
   - Update live openings, mark closed roles as expired (preserving archive pages with `noindex`), unpublish back to review, or syndicate to Google Blogger if configured.
7. **Audit Logs (Module J)**:
   - Filter and export the append-only compliance log of every admin action.
