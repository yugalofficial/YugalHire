import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import sanitizeHtml from 'sanitize-html';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase project ID from provisioned config for cryptographic ID token verification
interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  try {
    const raw = fs.readFileSync(cfgPath, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (parsed.projectId) return parsed;
  } catch {
    // file may be gitignored in external deployments; fall back to env vars
  }
  return {
    projectId: (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
    firestoreDatabaseId: (
      process.env.FIREBASE_FIRESTORE_DATABASE_ID ||
      process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
      ''
    ).trim(),
  };
}

const firebaseCfg = loadFirebaseConfig();
const FIREBASE_PROJECT_ID = firebaseCfg.projectId;

// Google's official JWKS endpoint for Firebase Auth ID tokens (requires zero IAM)
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

const DEFAULT_ADMIN_EMAIL = 'yugalofficial63@gmail.com';
function getAdminAllowlist(): Set<string> {
  const envRaw = process.env.ADMIN_ALLOWLIST_EMAILS || DEFAULT_ADMIN_EMAIL;
  const set = new Set(
    envRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  set.add(DEFAULT_ADMIN_EMAIL);
  return set;
}

interface AuthedAdminRequest extends Request {
  adminUser?: {
    uid: string;
    email: string;
    name?: string;
  };
}

// ==================== SECURITY: RATE LIMITER ====================
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please wait before sending more requests.',
        retryAfterMs: bucket.resetAt - now,
      });
    }
    bucket.count += 1;
    return next();
  };
}

// ==================== SECURITY: ADMIN AUTH MIDDLEWARE ====================
async function requireAdminAuth(req: AuthedAdminRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token.' });
  }
  const token = authHeader.slice(7).trim();
  if (!token || !FIREBASE_PROJECT_ID) {
    return res.status(401).json({ error: 'Authentication configuration unavailable.' });
  }

  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });

    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    const emailVerified = payload.email_verified === true;
    const uid = typeof payload.sub === 'string' ? payload.sub : '';

    if (!uid || !email || !emailVerified) {
      return res.status(403).json({ error: 'Verified Google account is required.' });
    }

    const allowlist = getAdminAllowlist();
    if (!allowlist.has(email)) {
      return res.status(403).json({ error: 'Account is not in the YugalHire administrator allowlist.' });
    }

    req.adminUser = {
      uid,
      email,
      name: typeof payload.name === 'string' ? payload.name : undefined,
    };
    return next();
  } catch (err) {
    console.error('Admin token verification failed:', err instanceof Error ? err.message : String(err));
    return res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

// ==================== SECURITY: SSRF GUARD ====================
function isPrivateIp(host: string): boolean {
  const cleaned = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    cleaned === 'localhost' ||
    cleaned.endsWith('.local') ||
    cleaned.endsWith('.internal') ||
    cleaned === 'metadata.google.internal' ||
    cleaned === '::1' ||
    cleaned.startsWith('fe80:') ||
    cleaned.startsWith('fc') ||
    cleaned.startsWith('fd')
  ) {
    return true;
  }
  if (net.isIPv4(cleaned)) {
    const parts = cleaned.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  return false;
}

function validateSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || isPrivateIp(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

// ==================== SECURITY: HTML SANITIZATION ====================
const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'article', 'section', 'header', 'footer', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
    'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'table', 'thead',
    'tbody', 'tr', 'th', 'td', 'a', 'span', 'div',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel', 'class'],
    '*': ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        target: '_blank',
        rel: 'noopener noreferrer nofollow',
      },
    }),
  },
};

function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html || '', SANITIZE_OPTIONS).trim();
}

// ==================== GEMINI AI CLIENT & QUOTA / CACHE ====================
const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
]);

function resolveSafeModel(requested?: string): string {
  if (requested && ALLOWED_GEMINI_MODELS.has(requested)) return requested;
  return 'gemini-3.5-flash-lite';
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Response cache (prevents duplicate AI spend on retries or repeated inputs)
const aiResponseCache = new Map<string, { data: unknown; inputTokens: number; outputTokens: number; cachedAt: number }>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

function cacheKey(prefix: string, payload: unknown): string {
  return crypto.createHash('sha256').update(`${prefix}:${JSON.stringify(payload)}`).digest('hex');
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil((text || '').length / 4));
}

// Track per-model sliding RPM timestamps and upstream 429 cooldowns
const modelRequestHistory = new Map<string, number[]>();
const modelCooldownUntil = new Map<string, number>();

const MODEL_RPM_SOFT_LIMIT: Record<string, number> = {
  'gemini-4-hydrogen': 4, // Free tier cap is 5 RPM; proactively switch or pace at 4/min
  'gemini-3.5-flash-lite': 14,
};

function parseRetryDelayMs(message: string): number | null {
  const secMatch = message.match(/retry\s+in\s+(\d+(?:\.\d+)?)\s*s/i);
  if (secMatch) {
    return Math.ceil(Number(secMatch[1]) * 1000) + 1200;
  }
  const msMatch = message.match(/retry\s+in\s+(\d+)\s*ms/i);
  if (msMatch) {
    return Number(msMatch[1]) + 500;
  }
  return null;
}

function isModelRateLimitedOrCooling(model: string): boolean {
  const now = Date.now();
  const cooldown = modelCooldownUntil.get(model) || 0;
  if (now < cooldown) return true;

  const limit = MODEL_RPM_SOFT_LIMIT[model];
  if (!limit) return false;

  const recent = (modelRequestHistory.get(model) || []).filter((ts) => now - ts < 62_000);
  modelRequestHistory.set(model, recent);
  return recent.length >= limit;
}

function recordModelAttempt(model: string): void {
  const now = Date.now();
  const recent = (modelRequestHistory.get(model) || []).filter((ts) => now - ts < 62_000);
  recent.push(now);
  modelRequestHistory.set(model, recent);
}

async function callGeminiJsonWithRetry<T>(opts: {
  model: string;
  systemInstruction: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxRetries?: number;
  thinkingLevel?: 'low' | 'medium';
}): Promise<{ data: T; inputTokens: number; outputTokens: number; retryCount: number; usedModel: string }> {
  const ai = getGeminiClient();
  const maxRetries = Math.min(Math.max(opts.maxRetries ?? 2, 1), 5);
  let lastError: unknown;
  let activeModel = opts.model;

  // If primary model is currently cooling down or at its Free Tier RPM cap, proactively route to flash-lite
  if (activeModel === 'gemini-4-hydrogen' && isModelRateLimitedOrCooling(activeModel)) {
    activeModel = 'gemini-3.5-flash-lite';
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      recordModelAttempt(activeModel);
      const generationConfig: Record<string, unknown> = {};
      if (activeModel === 'gemini-4-hydrogen' && opts.thinkingLevel) {
        generationConfig.thinking_level = opts.thinkingLevel;
      }

      const interaction = await ai.interactions.create({
        model: activeModel,
        input: opts.prompt,
        system_instruction: opts.systemInstruction,
        ...(Object.keys(generationConfig).length > 0 ? { generation_config: generationConfig } : {}),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: opts.schema,
        },
        store: false,
      });

      const rawOutput = (interaction.output_text || '').trim();
      if (!rawOutput) {
        throw new Error('Gemini returned an empty response payload.');
      }

      const parsed = JSON.parse(rawOutput) as T;
      const usageObj = (interaction as unknown as { usage?: { total_input_tokens?: number; total_output_tokens?: number; input_tokens?: number; output_tokens?: number } }).usage;
      const inputTokens =
        usageObj?.total_input_tokens ?? usageObj?.input_tokens ?? estimateTokens(opts.systemInstruction + opts.prompt);
      const outputTokens =
        usageObj?.total_output_tokens ?? usageObj?.output_tokens ?? estimateTokens(rawOutput);

      return { data: parsed, inputTokens, outputTokens, retryCount: attempt, usedModel: activeModel };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('rate limit');
      const isRetryable = isRateLimit || msg.includes('503') || msg.includes('UNAVAILABLE');

      if (isRateLimit) {
        const retryMs = parseRetryDelayMs(msg) ?? 60_000;
        modelCooldownUntil.set(activeModel, Date.now() + Math.min(retryMs, 65_000));
      }

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }

      // On Free Tier 429 for gemini-4-hydrogen, switch immediately to gemini-3.5-flash-lite with minimal delay
      if (isRateLimit && activeModel === 'gemini-4-hydrogen') {
        activeModel = 'gemini-3.5-flash-lite';
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }

      const requestedWait = isRateLimit ? parseRetryDelayMs(msg) : null;
      const backoffMs = requestedWait
        ? Math.min(requestedWait, 62_000)
        : Math.min(1500 * 2 ** attempt, 12_000);
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('AI invocation failed.');
}

// ==================== LIVE SOURCE PAGE INSPECTOR ====================
async function inspectOfficialUrl(urlStr: string): Promise<{
  reachable: boolean;
  httpStatus: number | null;
  expiredSignal: boolean;
  pageTitle: string;
  extractedText: string;
  error?: string;
}> {
  const safeUrl = validateSafeExternalUrl(urlStr);
  if (!safeUrl) {
    return {
      reachable: false,
      httpStatus: null,
      expiredSignal: false,
      pageTitle: '',
      extractedText: '',
      error: 'URL failed safety validation (only public http/https hosts permitted).',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const resp = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; YugalHireBot/1.0; +https://yugalhire.com)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
      },
    });
    clearTimeout(timer);

    const status = resp.status;
    if (status === 404 || status === 410) {
      return {
        reachable: false,
        httpStatus: status,
        expiredSignal: true,
        pageTitle: '',
        extractedText: '',
        error: `Official page returned HTTP ${status} (listing may be removed or expired).`,
      };
    }

    if (!resp.ok) {
      return {
        reachable: false,
        httpStatus: status,
        expiredSignal: false,
        pageTitle: '',
        extractedText: '',
        error: `Official portal returned HTTP ${status} (access restricted or temporary error; manual review required).`,
      };
    }

    const html = (await resp.text()).slice(0, 120000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 200) : '';

    const stripped = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 12000);

    const lower = stripped.toLowerCase();
    const expiredPatterns = [
      'this job is no longer available',
      'no longer accepting applications',
      'position has been filled',
      'job has expired',
      'requisition is closed',
      'this posting has closed',
    ];
    const expiredSignal = expiredPatterns.some((p) => lower.includes(p));

    return {
      reachable: stripped.length > 80,
      httpStatus: status,
      expiredSignal,
      pageTitle,
      extractedText: stripped,
      error: stripped.length <= 80 ? 'Page loaded with minimal static text (likely client-rendered ATS portal); verify manually.' : undefined,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      reachable: false,
      httpStatus: null,
      expiredSignal: false,
      pageTitle: '',
      extractedText: '',
      error: `Failed to fetch official URL (${err instanceof Error ? err.message : 'network error'}). Distinguished from confirmed expiry — flagged for manual review.`,
    };
  }
}

// ==================== AGENT 1 & AGENT 2 SCHEMAS ====================
const AGENT_1_SCHEMA = {
  type: 'object',
  properties: {
    company_name: { type: 'string' },
    title: { type: 'string' },
    location: { type: 'string' },
    job_type: { type: 'string', enum: ['Full-Time', 'Internship', 'Apprenticeship', 'Contract', 'Part-Time'] },
    category: { type: 'string' },
    work_mode: { type: 'string', enum: ['On-Site', 'Hybrid', 'Remote', 'Not Specified'] },
    is_fresher_friendly: { type: 'boolean' },
    qualifications: { type: 'array', items: { type: 'string' } },
    graduation_year: { type: 'string' },
    experience: { type: 'string' },
    skills: { type: 'array', items: { type: 'string' } },
    salary: { type: 'string' },
    stipend: { type: 'string' },
    deadline: { type: 'string' },
    original_posted_at: { type: 'string' },
    summary: { type: 'string' },
    full_jd: { type: 'string' },
    responsibilities: { type: 'array', items: { type: 'string' } },
    eligibility_criteria: { type: 'array', items: { type: 'string' } },
    selection_process: { type: 'array', items: { type: 'string' } },
    documents_required: { type: 'array', items: { type: 'string' } },
    application_steps: { type: 'array', items: { type: 'string' } },
    apply_url: { type: 'string' },
    source_url: { type: 'string' },
    source_reference: { type: 'string' },
    verification_status: {
      type: 'string',
      enum: ['verified', 'partially_verified', 'needs_manual_review', 'source_unavailable', 'expired'],
    },
    missing_or_conflicting_notes: { type: 'array', items: { type: 'string' } },
    field_verification: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        location: { type: 'string' },
        qualifications: { type: 'string' },
        experience: { type: 'string' },
        salary: { type: 'string' },
        deadline: { type: 'string' },
        full_jd: { type: 'string' },
      },
      required: ['title', 'location', 'qualifications', 'experience', 'salary', 'deadline', 'full_jd'],
    },
  },
  required: [
    'company_name',
    'title',
    'location',
    'job_type',
    'category',
    'work_mode',
    'is_fresher_friendly',
    'qualifications',
    'graduation_year',
    'experience',
    'skills',
    'salary',
    'stipend',
    'deadline',
    'original_posted_at',
    'summary',
    'full_jd',
    'responsibilities',
    'eligibility_criteria',
    'selection_process',
    'documents_required',
    'application_steps',
    'apply_url',
    'source_url',
    'verification_status',
    'missing_or_conflicting_notes',
    'field_verification',
  ],
};

const AGENT_2_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    slug: { type: 'string' },
    meta_title: { type: 'string' },
    meta_description: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    html_content: { type: 'string' },
  },
  required: ['title', 'slug', 'meta_title', 'meta_description', 'tags', 'html_content'],
};

// ==================== EXPRESS APP SETUP ====================
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Basic security headers (iframe-compatible: no X-Frame-Options) + optional CORS for GitHub Pages
  const allowedCorsOrigins = new Set(
    (process.env.ALLOWED_CORS_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const origin = req.headers.origin;
    if (
      origin &&
      (allowedCorsOrigins.has(origin) ||
        /^https:\/\/[a-z0-9-]+\.github\.io$/i.test(origin))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
    }
    next();
  });

  // Public health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'YugalHire', timestamp: new Date().toISOString() });
  });

  // SEO: robots.txt (explicitly blocks /admin and /api from indexing)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /admin/',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  // SEO: XML sitemap
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const today = new Date().toISOString().slice(0, 10);
    const urls = [
      '/',
      '/latest-jobs',
      `/latest-jobs/${today.replace(/-/g, '/')}`,
      '/categories/internships',
      '/categories/freshers-jobs',
      '/categories/apprenticeships',
      '/categories/work-from-home',
      '/categories/government-jobs',
      '/companies',
      '/companies/genpact',
      '/companies/american-express',
      '/companies/deloitte',
      '/companies/google',
      '/companies/microsoft',
      '/companies/amazon',
      '/career-resources',
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${baseUrl}${u}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Protected Admin Session Verification
  app.post('/api/admin/verify-session', rateLimit(60, 60_000), requireAdminAuth, (req: AuthedAdminRequest, res) => {
    res.json({
      authorized: true,
      uid: req.adminUser!.uid,
      email: req.adminUser!.email,
      name: req.adminUser!.name || 'Administrator',
      role: req.adminUser!.email === DEFAULT_ADMIN_EMAIL ? 'super_admin' : 'editor',
    });
  });

  // Protected: Google Sheets public CSV export fetch (strict host allowlist)
  app.post('/api/admin/fetch-sheet', rateLimit(20, 60_000), requireAdminAuth, async (req, res) => {
    const { sheetUrl } = req.body as { sheetUrl?: string };
    if (!sheetUrl || typeof sheetUrl !== 'string') {
      return res.status(400).json({ error: 'sheetUrl is required.' });
    }
    const parsed = validateSafeExternalUrl(sheetUrl);
    if (!parsed || parsed.hostname !== 'docs.google.com') {
      return res.status(400).json({ error: 'Only docs.google.com Google Sheets URLs are permitted.' });
    }
    const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (!match) {
      return res.status(400).json({ error: 'Could not extract Google Sheet ID from URL.' });
    }
    const sheetId = match[1];
    const gidMatch = sheetUrl.match(/[?#&]gid=(\d+)/);
    const gid = gidMatch ? gidMatch[1] : '0';
    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;

    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 10000);
      const resp = await fetch(exportUrl, { signal: controller.signal });
      clearTimeout(t);
      if (!resp.ok) {
        return res.status(400).json({
          error: `Google Sheets returned HTTP ${resp.status}. Ensure the sheet sharing is set to "Anyone with the link can view".`,
        });
      }
      const csvText = await resp.text();
      return res.json({ csvText: csvText.slice(0, 500000), sheetId });
    } catch (err) {
      return res.status(502).json({
        error: `Failed to fetch Google Sheet: ${err instanceof Error ? err.message : 'network error'}`,
      });
    }
  });

  // Protected: External link health & expiry check (distinguishes failed check vs confirmed expiry)
  app.post('/api/admin/check-link', rateLimit(40, 60_000), requireAdminAuth, async (req, res) => {
    const { url } = req.body as { url?: string };
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'url is required.' });
    }
    const inspection = await inspectOfficialUrl(url);
    return res.json({
      url,
      status: inspection.expiredSignal
        ? 'confirmed_expired'
        : inspection.reachable
        ? 'reachable'
        : 'check_failed',
      httpStatus: inspection.httpStatus,
      pageTitle: inspection.pageTitle,
      note: inspection.error || 'Official link responded normally.',
    });
  });

  // Protected: Server-side HTML sanitizer
  app.post('/api/admin/sanitize-html', rateLimit(60, 60_000), requireAdminAuth, (req, res) => {
    const { html } = req.body as { html?: string };
    res.json({ sanitizedHtml: sanitizeArticleHtml(typeof html === 'string' ? html : '') });
  });

  // ==================== AI AGENT 1: JOB RESEARCHER ====================
  app.post('/api/admin/agent1/research', rateLimit(30, 60_000), requireAdminAuth, async (req, res) => {
    const {
      company_name,
      title,
      apply_url,
      source_url,
      raw_announcement,
      original_posted_at,
      location,
      model,
      max_retries,
      skip_cache,
    } = req.body as {
      company_name?: string;
      title?: string;
      apply_url?: string;
      source_url?: string;
      raw_announcement?: string;
      original_posted_at?: string;
      location?: string;
      model?: string;
      max_retries?: number;
      skip_cache?: boolean;
    };

    const targetUrl = source_url || apply_url || '';
    if (!targetUrl || !validateSafeExternalUrl(targetUrl)) {
      return res.status(400).json({ error: 'A valid official http(s) apply_url or source_url is required.' });
    }

    const safeModel = resolveSafeModel(model);
    const key = cacheKey('agent1', { company_name, title, targetUrl, raw_announcement, safeModel });
    if (!skip_cache) {
      const hit = aiResponseCache.get(key);
      if (hit && Date.now() - hit.cachedAt < CACHE_TTL_MS) {
        return res.json({
          ...(hit.data as Record<string, unknown>),
          cached: true,
          input_tokens: 0,
          output_tokens: 0,
          model: safeModel,
          provider: 'gemini',
        });
      }
    }

    // Step 1: Inspect the official recruitment URL server-side
    const pageInspection = await inspectOfficialUrl(targetUrl);

    const systemInstruction = `You are YugalHire AI Agent 1 (Job Researcher).
Your job is to extract strictly verified structured recruitment data from an official job page and announcement.

CRITICAL ANTI-HALLUCINATION RULES:
1. NEVER invent, guess, or fabricate salary, stipend, application deadlines, qualifications, graduation years, experience, selection steps, or job descriptions that are NOT present in the provided official page content or announcement.
2. For any missing text field, write exact string "Not Specified". For missing arrays, return an empty array [].
3. NEVER alter or replace the original apply_url (${apply_url || targetUrl}) or source_url (${targetUrl}).
4. Preserve all material conditions, eligibility nuances, degree/stream rules, and batch criteria accurately.
5. If the official page was inaccessible (reachable: false), set verification_status to "source_unavailable" or "needs_manual_review" and do NOT fabricate a full_jd from the announcement alone — summarize only what is strictly stated in the announcement and clearly note in missing_or_conflicting_notes that the official page must be reviewed manually.
6. If the page explicitly states the job is closed/expired, set verification_status to "expired".
7. Preserve original_posted_at as YYYY-MM-DD (do NOT substitute today's date if an earlier official date is present; use "${original_posted_at || new Date().toISOString().slice(0, 10)}" if none is in the source).
8. For field_verification values, use one of: "verified_source", "from_announcement", "not_specified", "conflict", "unverified".`;

    const prompt = `Analyze this recruitment opening and return structured JSON:

SUBMITTED ANNOUNCEMENT:
${raw_announcement || '(None provided)'}

INITIAL METADATA:
- Company Hint: ${company_name || 'Not Specified'}
- Role Hint: ${title || 'Not Specified'}
- Location Hint: ${location || 'Not Specified'}
- Official Apply URL (MUST PRESERVE VERBATIM): ${apply_url || targetUrl}
- Official Source URL (MUST PRESERVE VERBATIM): ${targetUrl}
- Original Posted Date Hint: ${original_posted_at || new Date().toISOString().slice(0, 10)}

OFFICIAL URL INSPECTION RESULT:
- Reachable: ${pageInspection.reachable}
- HTTP Status: ${pageInspection.httpStatus ?? 'Unavailable'}
- Expired Signal Detected: ${pageInspection.expiredSignal}
- Page Title: ${pageInspection.pageTitle || 'N/A'}
- Fetch Note: ${pageInspection.error || 'Page fetched cleanly'}

EXTRACTED OFFICIAL PAGE TEXT:
${pageInspection.extractedText || '(Official page content could not be retrieved automatically; rely strictly on submitted announcement and flag for manual review.)'}`;

    try {
      const result = await callGeminiJsonWithRetry<Record<string, unknown>>({
        model: safeModel,
        systemInstruction,
        prompt,
        schema: AGENT_1_SCHEMA,
        maxRetries: max_retries ?? 2,
        thinkingLevel: 'low',
      });

      // Enforce immutable official URLs post-AI
      const extracted: Record<string, unknown> = {
        ...result.data,
        apply_url: apply_url || targetUrl,
        source_url: targetUrl,
      };

      // If official page was unreachable, ensure verification status never falsely claims "verified"
      if (!pageInspection.reachable && extracted.verification_status === 'verified') {
        extracted.verification_status = pageInspection.expiredSignal ? 'expired' : 'source_unavailable';
      }

      const payload = {
        extracted,
        inspection: {
          reachable: pageInspection.reachable,
          httpStatus: pageInspection.httpStatus,
          expiredSignal: pageInspection.expiredSignal,
          pageTitle: pageInspection.pageTitle,
          note: pageInspection.error || 'Official page inspected.',
        },
        retry_count: result.retryCount,
      };

      aiResponseCache.set(key, {
        data: payload,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        cachedAt: Date.now(),
      });

      return res.json({
        ...payload,
        cached: false,
        input_tokens: result.inputTokens,
        output_tokens: result.outputTokens,
        model: result.usedModel,
        provider: 'gemini',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Agent 1 research failed.';
      console.error('Agent 1 error:', message);
      const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 502;
      return res.status(status).json({ error: message });
    }
  });

  // ==================== AI AGENT 2: ARTICLE WRITER ====================
  app.post('/api/admin/agent2/write', rateLimit(30, 60_000), requireAdminAuth, async (req, res) => {
    const {
      job,
      revision_instructions,
      model,
      max_retries,
      skip_cache,
    } = req.body as {
      job?: Record<string, unknown>;
      revision_instructions?: string;
      model?: string;
      max_retries?: number;
      skip_cache?: boolean;
    };

    if (!job || typeof job !== 'object' || !job.title || !job.apply_url) {
      return res.status(400).json({ error: 'Verified structured job record with title and apply_url is required.' });
    }

    const applyUrl = String(job.apply_url);
    if (!validateSafeExternalUrl(applyUrl)) {
      return res.status(400).json({ error: 'Job apply_url failed URL safety validation.' });
    }

    const safeModel = resolveSafeModel(model);
    const key = cacheKey('agent2', { job, revision_instructions, safeModel });
    if (!skip_cache && !revision_instructions) {
      const hit = aiResponseCache.get(key);
      if (hit && Date.now() - hit.cachedAt < CACHE_TTL_MS) {
        return res.json({
          ...(hit.data as Record<string, unknown>),
          cached: true,
          input_tokens: 0,
          output_tokens: 0,
          model: safeModel,
          provider: 'gemini',
        });
      }
    }

    const systemInstruction = `You are YugalHire AI Agent 2 (Career Editorial Article Writer).
Transform Agent 1's verified structured job record into a clean, accurate, SEO-friendly semantic HTML recruitment article.

EDITORIAL & SAFETY RULES:
1. Tone: Authoritative, calm, MNC-grade career journalism in clear, accessible English.
2. Zero Fabrication: NEVER invent salary, stipend, deadlines, selection rounds, or eligibility requirements not present in the structured input. Explicitly display "Not Specified" for undisclosed fields.
3. No Misleading Claims: Never write "guaranteed job", "100% selection", "apply fast before link expires", or keyword-stuffed copy.
4. Preserve Official URL: Insert the EXACT official apply_url verbatim inside an accessible anchor tag: <a href="${applyUrl}" target="_blank" rel="noopener noreferrer">Apply on Official Portal</a>. Never modify or shorten apply_url.
5. Semantic HTML Structure: Use clean <section>, <h2>, <h3>, <p>, <ul>, <ol>, <li>, <table> elements ONLY. Do NOT include <html>, <head>, <body>, <script>, <style>, or inline event attributes.
6. Required Sections in html_content:
   - Opportunity Summary
   - Key Job Highlights (table with Company, Role, Location, Employment Type, Experience, Qualification, Graduation Year, Salary/Stipend, Original Posted Date, Application Deadline)
   - Complete Job Description
   - Key Responsibilities
   - Eligibility Criteria & Skills
   - Selection Procedure & Documents Required
   - Step-by-Step Application Process (with the exact official apply link)
   - Official Source Reference & Verification Disclaimer
7. meta_title: 45-65 characters. meta_description: 120-160 characters. slug: lowercase hyphenated (e.g. deloitte-analyst-applied-ai-hyderabad).`;

    const prompt = `Generate the SEO metadata and clean semantic HTML article for this verified opening:

STRUCTURED JOB DATA:
${JSON.stringify(job, null, 2)}

${revision_instructions ? `ADMIN REVISION INSTRUCTIONS:\n${revision_instructions}` : ''}`;

    try {
      const result = await callGeminiJsonWithRetry<{
        title: string;
        slug: string;
        meta_title: string;
        meta_description: string;
        tags: string[];
        html_content: string;
      }>({
        model: safeModel,
        systemInstruction,
        prompt,
        schema: AGENT_2_SCHEMA,
        maxRetries: max_retries ?? 2,
        thinkingLevel: 'low',
      });

      const cleanHtml = sanitizeArticleHtml(result.data.html_content);
      const ensuredHtml = cleanHtml.includes(applyUrl)
        ? cleanHtml
        : `${cleanHtml}\n<section><h2>Direct Official Application</h2><p><a href="${applyUrl}" target="_blank" rel="noopener noreferrer nofollow">Apply on the Official Careers Portal</a></p></section>`;

      const cleanSlug = (result.data.slug || `${job.company_name}-${job.title}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);

      const articlePayload = {
        article: {
          title: String(result.data.title || `${job.company_name} — ${job.title}`).slice(0, 215),
          slug: cleanSlug || 'job-opening',
          meta_title: String(result.data.meta_title || `${job.company_name} ${job.title} | YugalHire`).slice(0, 118),
          meta_description: String(result.data.meta_description || `Explore verified eligibility and official apply link for ${job.title} at ${job.company_name}.`).slice(0, 315),
          tags: Array.isArray(result.data.tags) ? result.data.tags.slice(0, 15).map(String) : [],
          html_content: ensuredHtml,
        },
        retry_count: result.retryCount,
      };

      aiResponseCache.set(key, {
        data: articlePayload,
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        cachedAt: Date.now(),
      });

      return res.json({
        ...articlePayload,
        cached: false,
        input_tokens: result.inputTokens,
        output_tokens: result.outputTokens,
        model: result.usedModel,
        provider: 'gemini',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Agent 2 article generation failed.';
      console.error('Agent 2 error:', message);
      const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 502;
      return res.status(status).json({ error: message });
    }
  });

  // ==================== OPTIONAL BLOGGER API v3 PUBLISHING ADAPTER ====================
  app.post('/api/admin/publish/blogger', rateLimit(20, 60_000), requireAdminAuth, async (req, res) => {
    const { title, html_content, tags, blog_id, existing_post_id, publish_live } = req.body as {
      title?: string;
      html_content?: string;
      tags?: string[];
      blog_id?: string;
      existing_post_id?: string;
      publish_live?: boolean;
    };

    const accessToken = process.env.BLOGGER_ACCESS_TOKEN;
    const targetBlogId = (blog_id || process.env.BLOGGER_BLOG_ID || '').trim();

    if (!accessToken || !targetBlogId) {
      return res.status(400).json({
        configured: false,
        error:
          'Blogger API v3 is optional and not configured. Set BLOGGER_ACCESS_TOKEN in Settings > Secrets and enter your Blogger Blog ID in Admin Settings to enable mirroring.',
      });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(targetBlogId)) {
      return res.status(400).json({ error: 'Invalid Blogger Blog ID format.' });
    }

    const safeHtml = sanitizeArticleHtml(html_content || '');
    const isUpdate = Boolean(existing_post_id && /^[a-zA-Z0-9_-]+$/.test(existing_post_id));
    const endpoint = isUpdate
      ? `https://www.googleapis.com/blogger/v3/blogs/${targetBlogId}/posts/${existing_post_id}`
      : `https://www.googleapis.com/blogger/v3/blogs/${targetBlogId}/posts/?isDraft=${publish_live ? 'false' : 'true'}`;

    try {
      const resp = await fetch(endpoint, {
        method: isUpdate ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          kind: 'blogger#post',
          title: (title || '').slice(0, 220),
          content: safeHtml,
          labels: Array.isArray(tags) ? tags.slice(0, 10) : [],
        }),
      });

      const body = (await resp.json()) as { id?: string; url?: string; error?: { message?: string } };
      if (!resp.ok) {
        return res.status(resp.status).json({
          error: body.error?.message || `Blogger API returned HTTP ${resp.status}`,
        });
      }

      return res.json({
        configured: true,
        blogger_post_id: body.id || existing_post_id || '',
        blogger_url: body.url || '',
        status: publish_live ? 'published' : 'draft',
      });
    } catch (err) {
      return res.status(502).json({
        error: `Blogger API request failed: ${err instanceof Error ? err.message : 'network error'}`,
      });
    }
  });

  // Catch unmatched /api/* routes so they never fall through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // ==================== VITE DEV / STATIC PRODUCTION SERVING ====================
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.resolve(__dirname, 'dist/index.html'));
  const useViteDev = process.env.NODE_ENV !== 'production';

  if (useViteDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use((req, res, next) => {
      const assetsMarker = '/assets/';
      const srcAssetsMarker = '/src/assets/';
      const idxAssets = req.path.indexOf(assetsMarker);
      const idxSrcAssets = req.path.indexOf(srcAssetsMarker);
      if (idxSrcAssets > 0) {
        const candidate = path.resolve(distDir, 'src/assets', req.path.slice(idxSrcAssets + srcAssetsMarker.length));
        if (candidate.startsWith(path.resolve(distDir, 'src/assets')) && fs.existsSync(candidate)) {
          return res.sendFile(candidate);
        }
      } else if (idxAssets > 0) {
        const candidate = path.resolve(distDir, 'assets', req.path.slice(idxAssets + assetsMarker.length));
        if (candidate.startsWith(path.resolve(distDir, 'assets')) && fs.existsSync(candidate)) {
          return res.sendFile(candidate);
        }
      }
      return next();
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YugalHire server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start YugalHire server:', err);
  process.exit(1);
});
