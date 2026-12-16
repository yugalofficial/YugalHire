import type {
  Article,
  Job,
  JobType,
  ParsedIntakeItem,
  ValidationCheckItem,
  ValidationReport,
  VerificationStatus,
} from '../types/yugalhire';

/**
 * Deterministic URL, parsing, deduplication, and validation utilities.
 * Runs locally BEFORE any AI model call to minimize token usage and prevent duplicate work.
 */

export function slugify(input: string, maxLen = 110): string {
  const cleaned = (input || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  const sliced = cleaned.slice(0, maxLen).replace(/-+$/, '');
  return sliced || 'opportunity';
}

export function makeSafeDocId(prefix: string, seed?: string): string {
  const base = seed ? slugify(seed, 48).replace(/-/g, '_') : '';
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  const raw = [prefix, base, ts, rand].filter(Boolean).join('_');
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 120);
}

export function isSafeHttpUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeUrl(raw: string): string {
  if (!isSafeHttpUrl(raw)) return raw.trim();
  try {
    const u = new URL(raw.trim());
    const trackingParams = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'fbclid',
      'gclid',
      'ref',
      'src',
    ];
    trackingParams.forEach((p) => u.searchParams.delete(p));
    u.hash = '';
    return u.toString().replace(/\/$/, '');
  } catch {
    return raw.trim();
  }
}

export function computeDedupeKey(company: string, title: string, url: string): string {
  const normUrl = normalizeUrl(url).toLowerCase();
  if (normUrl && normUrl.startsWith('http')) {
    return `url:${normUrl.slice(0, 220)}`;
  }
  return `ct:${slugify(company, 60)}::${slugify(title, 120)}`;
}

export function inferJobType(text: string): JobType {
  const lower = text.toLowerCase();
  if (lower.includes('apprentice')) return 'Apprenticeship';
  if (lower.includes('intern')) return 'Internship';
  if (lower.includes('contract')) return 'Contract';
  if (lower.includes('part-time') || lower.includes('part time')) return 'Part-Time';
  return 'Full-Time';
}

export function inferCategory(text: string, jobType: JobType): string {
  const lower = text.toLowerCase();
  if (jobType === 'Apprenticeship' || lower.includes('apprentice')) return 'Apprenticeships';
  if (jobType === 'Internship' || lower.includes('intern')) return 'Internships';
  if (lower.includes('government') || lower.includes('psu') || lower.includes('upsc') || lower.includes('ssc') || lower.includes('isro') || lower.includes('drdo')) {
    return 'Government Jobs';
  }
  if (lower.includes('work from home') || lower.includes('remote') || lower.includes('wfh')) {
    return 'Work From Home';
  }
  if (lower.includes('fresher') || lower.includes('graduate') || lower.includes('campus') || lower.includes('entry level') || lower.includes('analyst')) {
    return 'Freshers Jobs';
  }
  return 'Latest Jobs';
}

function guessCompanyFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    const known: Record<string, string> = {
      'genpact': 'Genpact',
      'americanexpress': 'American Express',
      'aexp': 'American Express',
      'deloitte': 'Deloitte',
      'google': 'Google',
      'microsoft': 'Microsoft',
      'amazon': 'Amazon',
      'tcs': 'TCS',
      'infosys': 'Infosys',
      'accenture': 'Accenture',
      'wipro': 'Wipro',
      'ibm': 'IBM',
      'goldmansachs': 'Goldman Sachs',
      'jpmorgan': 'JPMorgan Chase',
    };
    for (const [token, name] of Object.entries(known)) {
      if (host.toLowerCase().includes(token)) return name;
    }
    const parts = host.split('.');
    const core = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    return core.charAt(0).toUpperCase() + core.slice(1);
  } catch {
    return 'Unknown Organization';
  }
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Parses WhatsApp / Telegram multi-job announcement blocks into individual openings.
 * Splits by blank-line blocks or numbered bullets containing URLs so each opening becomes an independent record.
 */
export function parseWhatsAppAnnouncement(
  rawText: string,
  existingJobs: Job[] = [],
  defaultPostedDate = todayIsoDate()
): ParsedIntakeItem[] {
  const existingKeys = new Set(
    existingJobs.map((j) => j.dedupe_key || computeDedupeKey(j.company_name, j.title, j.apply_url))
  );
  const existingUrls = new Set(existingJobs.map((j) => normalizeUrl(j.apply_url).toLowerCase()));

  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  const blocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}|(?=^\s*(?:\d+[.)]|[-*•🔹📌🚀💼])\s+)/m)
    .map((b) => b.trim())
    .filter(Boolean);

  // Merge adjacent blocks if a block has no URL and the next block is just a URL
  const mergedBlocks: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const cur = blocks[i];
    const hasUrl = urlRegex.test(cur);
    urlRegex.lastIndex = 0;
    if (!hasUrl && i + 1 < blocks.length) {
      const next = blocks[i + 1];
      const nextUrls = next.match(urlRegex) || [];
      if (nextUrls.length === 1 && next.replace(urlRegex, '').trim().length < 25) {
        mergedBlocks.push(`${cur}\n${next}`);
        i++;
        continue;
      }
    }
    mergedBlocks.push(cur);
  }

  const results: ParsedIntakeItem[] = [];
  const batchKeys = new Set<string>();

  for (const segment of mergedBlocks) {
    const urls = Array.from(new Set((segment.match(urlRegex) || []).map((u) => u.replace(/[),.;]+$/, ''))));
    if (urls.length === 0) continue;

    // Extract explicit date if present (YYYY-MM-DD)
    const dateMatch = segment.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    const postedDate = dateMatch ? dateMatch[1] : defaultPostedDate;

    const lines = segment
      .split('\n')
      .map((l) => l.replace(/^[\s\d.)\-*•🔹📌🚀💼]+/, '').trim())
      .filter((l) => l && !/^https?:\/\//i.test(l));

    let companyName = '';
    let title = '';
    let location = 'Not Specified';
    let deadline = 'Not Specified';

    for (const line of lines) {
      const lower = line.toLowerCase();
      if (/^company\s*[:\-]/i.test(line)) {
        companyName = line.replace(/^company\s*[:\-]\s*/i, '').trim();
      } else if (/^(role|position|job\s*title|profile)\s*[:\-]/i.test(line)) {
        title = line.replace(/^(role|position|job\s*title|profile)\s*[:\-]\s*/i, '').trim();
      } else if (/^location\s*[:\-]/i.test(line)) {
        location = line.replace(/^location\s*[:\-]\s*/i, '').trim();
      } else if (/^(last\s*date|deadline|apply\s*by)\s*[:\-]/i.test(line)) {
        deadline = line.replace(/^(last\s*date|deadline|apply\s*by)\s*[:\-]\s*/i, '').trim();
      } else if (!companyName && !title && !lower.startsWith('apply') && !lower.startsWith('link')) {
        // Parse patterns like "Deloitte – Analyst – Applied AI and Data Analytics" or "Genpact Hiring Apprentice"
        if (/\s+hiring\s+/i.test(line)) {
          const [c, r] = line.split(/\s+hiring\s+/i);
          companyName = c.trim();
          title = r.trim();
        } else if (/\s+[-–—|:]\s+/.test(line)) {
          const parts = line.split(/\s+[-–—|:]\s+/);
          companyName = parts[0].trim();
          title = parts.slice(1).join(' – ').trim();
        } else {
          title = line;
        }
      }
    }

    for (const rawUrl of urls) {
      if (!isSafeHttpUrl(rawUrl)) continue;
      const finalCompany = companyName || guessCompanyFromUrl(rawUrl);
      const finalTitle = title || `${finalCompany} Career Opening`;
      const jobType = inferJobType(`${finalTitle} ${segment}`);
      const category = inferCategory(`${finalTitle} ${segment}`, jobType);
      const dedupeKey = computeDedupeKey(finalCompany, finalTitle, rawUrl);
      const normUrl = normalizeUrl(rawUrl).toLowerCase();

      const isDupDb = existingKeys.has(dedupeKey) || existingUrls.has(normUrl);
      const isDupBatch = batchKeys.has(dedupeKey);
      batchKeys.add(dedupeKey);

      results.push({
        tempId: makeSafeDocId('intake'),
        company_name: finalCompany.slice(0, 140),
        title: finalTitle.slice(0, 220),
        apply_url: rawUrl,
        source_url: rawUrl,
        location: location || 'Not Specified',
        job_type: jobType,
        category,
        original_posted_at: postedDate,
        deadline,
        raw_segment: segment.slice(0, 4000),
        dedupe_key: dedupeKey,
        is_duplicate: isDupDb || isDupBatch,
        duplicate_reason: isDupDb
          ? 'Already exists in YugalHire database'
          : isDupBatch
          ? 'Duplicate inside current submission batch'
          : undefined,
      });
    }
  }

  return results;
}

export function parseBulkUrls(rawText: string, existingJobs: Job[] = []): ParsedIntakeItem[] {
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  const matches = Array.from(new Set(rawText.match(urlRegex) || []));
  const existingUrls = new Set(existingJobs.map((j) => normalizeUrl(j.apply_url).toLowerCase()));
  const seen = new Set<string>();

  return matches
    .filter((u) => isSafeHttpUrl(u))
    .map((url) => {
      const cleaned = url.replace(/[),.;]+$/, '');
      const company = guessCompanyFromUrl(cleaned);
      const norm = normalizeUrl(cleaned).toLowerCase();
      const dedupeKey = computeDedupeKey(company, 'Career Opening', cleaned);
      const isDup = existingUrls.has(norm) || seen.has(norm);
      seen.add(norm);
      return {
        tempId: makeSafeDocId('url'),
        company_name: company,
        title: `${company} Recruitment Opening`,
        apply_url: cleaned,
        source_url: cleaned,
        location: 'Not Specified',
        job_type: 'Full-Time' as JobType,
        category: 'Latest Jobs',
        original_posted_at: todayIsoDate(),
        deadline: 'Not Specified',
        raw_segment: `Direct URL submission: ${cleaned}`,
        dedupe_key: dedupeKey,
        is_duplicate: isDup,
        duplicate_reason: isDup ? 'URL already exists in database or batch' : undefined,
      };
    });
}

/**
 * RFC-4180 compliant lightweight CSV parser.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = '';
        if (ch === '\r') i++;
      } else if (ch === '\r') {
        row.push(cell.trim());
        if (row.some((c) => c.length > 0)) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function parseCsvToIntakeItems(csvText: string, existingJobs: Job[] = []): ParsedIntakeItem[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, '_'));
  const colIdx = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const iCompany = colIdx(['company', 'organization', 'employer']);
  const iTitle = colIdx(['title', 'role', 'position', 'job_title']);
  const iUrl = colIdx(['apply_url', 'url', 'link', 'career_url', 'source_url']);
  const iSource = colIdx(['source_url', 'source', 'reference']);
  const iLocation = colIdx(['location', 'city']);
  const iType = colIdx(['job_type', 'type', 'employment_type']);
  const iDate = colIdx(['original_posted_at', 'posted_date', 'date', 'posted_at']);
  const iDeadline = colIdx(['deadline', 'last_date', 'closing_date']);
  const iNotes = colIdx(['notes', 'description', 'announcement', 'message']);

  const existingKeys = new Set(
    existingJobs.map((j) => j.dedupe_key || computeDedupeKey(j.company_name, j.title, j.apply_url))
  );
  const batchKeys = new Set<string>();

  const items: ParsedIntakeItem[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    const rawUrl = (iUrl >= 0 ? cells[iUrl] : '') || (iSource >= 0 ? cells[iSource] : '');
    if (!isSafeHttpUrl(rawUrl)) continue;

    const company = (iCompany >= 0 && cells[iCompany]) || guessCompanyFromUrl(rawUrl);
    const title = (iTitle >= 0 && cells[iTitle]) || `${company} Opening`;
    const location = (iLocation >= 0 && cells[iLocation]) || 'Not Specified';
    const rawType = iType >= 0 ? cells[iType] : '';
    const jobType = inferJobType(`${rawType} ${title}`);
    const category = inferCategory(`${rawType} ${title} ${location}`, jobType);
    const posted =
      iDate >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(cells[iDate]) ? cells[iDate] : todayIsoDate();
    const deadline = (iDeadline >= 0 && cells[iDeadline]) || 'Not Specified';
    const notes = iNotes >= 0 ? cells[iNotes] : '';
    const sourceUrl = iSource >= 0 && isSafeHttpUrl(cells[iSource]) ? cells[iSource] : rawUrl;
    const dedupeKey = computeDedupeKey(company, title, rawUrl);

    const isDup = existingKeys.has(dedupeKey) || batchKeys.has(dedupeKey);
    batchKeys.add(dedupeKey);

    items.push({
      tempId: makeSafeDocId('csv'),
      company_name: company.slice(0, 140),
      title: title.slice(0, 220),
      apply_url: rawUrl,
      source_url: sourceUrl,
      location: location.slice(0, 200),
      job_type: jobType,
      category,
      original_posted_at: posted,
      deadline,
      raw_segment: notes || `${company} — ${title} (${location}) ${rawUrl}`,
      dedupe_key: dedupeKey,
      is_duplicate: isDup,
      duplicate_reason: isDup ? 'Duplicate record detected via URL/title fingerprint' : undefined,
    });
  }
  return items;
}

/**
 * Comprehensive 12-point Validation Engine (Section 11).
 */
export function validateJobAndArticle(
  job: Job,
  article?: Article | null,
  allJobs: Job[] = []
): ValidationReport {
  const checks: ValidationCheckItem[] = [];

  const hasCompany = Boolean(job.company_name && job.company_name.trim().length >= 2 && job.company_name !== 'Unknown Organization');
  checks.push({
    key: 'company',
    label: 'Required company field',
    passed: hasCompany,
    severity: 'error',
    message: hasCompany ? `Verified company: ${job.company_name}` : 'Company name is missing or unresolved.',
  });

  const hasTitle = Boolean(job.title && job.title.trim().length >= 3);
  checks.push({
    key: 'title',
    label: 'Job title completeness',
    passed: hasTitle,
    severity: 'error',
    message: hasTitle ? `Title: ${job.title}` : 'Job title is missing.',
  });

  const validSourceUrl = isSafeHttpUrl(job.source_url);
  checks.push({
    key: 'source_url',
    label: 'Official source URL',
    passed: validSourceUrl,
    severity: 'error',
    message: validSourceUrl ? 'Valid HTTPS/HTTP source URL recorded.' : 'Source URL is missing or invalid.',
  });

  const validApplyUrl = isSafeHttpUrl(job.apply_url);
  checks.push({
    key: 'apply_url',
    label: 'Direct official apply URL',
    passed: validApplyUrl,
    severity: 'error',
    message: validApplyUrl ? 'Valid official application URL preserved.' : 'Apply URL is missing or unsafe.',
  });

  const hasQualification = Array.isArray(job.qualifications) && job.qualifications.length > 0 && job.qualifications[0] !== 'Not Specified';
  checks.push({
    key: 'qualification',
    label: 'Educational qualification',
    passed: hasQualification,
    severity: 'warning',
    message: hasQualification
      ? `${job.qualifications.length} qualification requirement(s) specified.`
      : 'Qualification marked Not Specified — confirm before approval.',
  });

  const hasJd = Boolean(job.full_jd && job.full_jd.trim().length >= 80 && !job.full_jd.toLowerCase().includes('not specified'));
  checks.push({
    key: 'jd_availability',
    label: 'Job description availability',
    passed: hasJd,
    severity: 'warning',
    message: hasJd
      ? `Complete JD present (${job.full_jd.length} characters).`
      : 'Full JD is short or unavailable; manual source check recommended.',
  });

  const duplicateMatch = allJobs.find(
    (other) =>
      other.id !== job.id &&
      other.workflow_status !== 'rejected' &&
      (normalizeUrl(other.apply_url).toLowerCase() === normalizeUrl(job.apply_url).toLowerCase() ||
        (other.dedupe_key && job.dedupe_key && other.dedupe_key === job.dedupe_key))
  );
  checks.push({
    key: 'duplicate',
    label: 'Duplicate detection',
    passed: !duplicateMatch,
    severity: 'error',
    message: duplicateMatch
      ? `Matches existing opening "${duplicateMatch.title}" (${duplicateMatch.id}).`
      : 'No duplicate opening found in database.',
  });

  const isExpired =
    job.active_status === 'expired' ||
    job.active_status === 'closed' ||
    job.verification_status === 'expired' ||
    Boolean(job.deadline && /^\d{4}-\d{2}-\d{2}$/.test(job.deadline) && job.deadline < todayIsoDate());
  checks.push({
    key: 'expiry',
    label: 'Expiry status check',
    passed: !isExpired,
    severity: 'error',
    message: isExpired ? 'Opening deadline has passed or listing is marked expired.' : 'Opening is currently active.',
  });

  const hasArticle = Boolean(article && article.html_content && article.html_content.trim().length >= 200);
  checks.push({
    key: 'article_completeness',
    label: 'Article completeness',
    passed: hasArticle,
    severity: 'error',
    message: hasArticle ? 'Generated article meets minimum editorial length.' : 'Article has not been generated or is incomplete.',
  });

  const htmlUnsafe = Boolean(
    article?.html_content &&
      (/<script\b/i.test(article.html_content) ||
        /on\w+\s*=/i.test(article.html_content) ||
        /javascript:/i.test(article.html_content))
  );
  checks.push({
    key: 'valid_html',
    label: 'Safe semantic HTML',
    passed: Boolean(article) && !htmlUnsafe,
    severity: 'error',
    message: !article
      ? 'No HTML article available yet.'
      : htmlUnsafe
      ? 'Unsafe HTML pattern detected; must sanitize before publishing.'
      : 'HTML passed structural and XSS safety checks.',
  });

  const hasSeo = Boolean(
    article &&
      article.meta_title &&
      article.meta_title.length >= 15 &&
      article.meta_title.length <= 120 &&
      article.meta_description &&
      article.meta_description.length >= 50 &&
      article.meta_description.length <= 320 &&
      article.slug &&
      /^[a-z0-9\-]+$/.test(article.slug)
  );
  checks.push({
    key: 'seo_metadata',
    label: 'SEO metadata & URL slug',
    passed: hasSeo,
    severity: 'warning',
    message: hasSeo
      ? `Meta title (${article!.meta_title.length} chars) and description (${article!.meta_description.length} chars) valid.`
      : 'SEO meta title, meta description, or URL slug needs attention.',
  });

  const applyUrlPreserved = Boolean(
    !article ||
      article.html_content.includes(job.apply_url) ||
      article.html_content.includes(encodeURI(job.apply_url))
  );
  checks.push({
    key: 'source_consistency',
    label: 'Source & apply link consistency',
    passed: applyUrlPreserved && validApplyUrl,
    severity: 'error',
    message: applyUrlPreserved
      ? 'Article preserves the exact official application URL.'
      : 'Article does not contain the exact official apply URL.',
  });

  const errors = checks.filter((c) => !c.passed && c.severity === 'error');
  const warnings = checks.filter((c) => !c.passed && c.severity === 'warning');
  const passedCount = checks.filter((c) => c.passed).length;

  let recommendedStatus: VerificationStatus = 'verified';
  if (isExpired) {
    recommendedStatus = 'expired';
  } else if (job.verification_status === 'source_unavailable') {
    recommendedStatus = 'source_unavailable';
  } else if (job.verification_status === 'rejected') {
    recommendedStatus = 'rejected';
  } else if (errors.length > 0) {
    recommendedStatus = 'needs_manual_review';
  } else if (warnings.length > 0) {
    recommendedStatus = 'partially_verified';
  }

  return {
    passed: errors.length === 0,
    score: Math.round((passedCount / checks.length) * 100),
    recommendedStatus,
    checks,
    issues: checks.filter((c) => !c.passed).map((c) => `${c.label}: ${c.message}`),
  };
}

export function exportJobsToCsv(jobs: Job[]): string {
  const cols = [
    'id',
    'company_name',
    'title',
    'location',
    'job_type',
    'category',
    'work_mode',
    'experience',
    'graduation_year',
    'salary',
    'stipend',
    'original_posted_at',
    'received_at',
    'deadline',
    'verification_status',
    'active_status',
    'workflow_status',
    'is_published',
    'apply_url',
    'source_url',
  ] as const;

  const esc = (val: unknown) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const lines = [
    cols.join(','),
    ...jobs.map((j) => cols.map((c) => esc(j[c])).join(',')),
  ];
  return lines.join('\n');
}

export function exportRowsToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (val: unknown) => {
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csv = [
    cols.join(','),
    ...rows.map((r) => cols.map((c) => esc(r[c])).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatReadableDate(dateStr?: string): string {
  if (!dateStr || dateStr === 'Not Specified') return 'Not Specified';
  const parsed = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00Z` : dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function getAppBasePath(): string {
  if (typeof window !== 'undefined' && !import.meta.env.DEV) {
    try {
      const scriptPathname = new URL(import.meta.url).pathname;
      const assetsIdx = scriptPathname.lastIndexOf('/assets/');
      if (assetsIdx !== -1) {
        const prefix = pathnameNormalize(scriptPathname.slice(0, assetsIdx + 1));
        return prefix;
      }
    } catch {
      // ignore URL parsing errors
    }
  }
  const envBase = import.meta.env.BASE_URL || '/';
  if (envBase.startsWith('/')) {
    return envBase.endsWith('/') ? envBase : `${envBase}/`;
  }
  return '/';
}

function pathnameNormalize(p: string): string {
  const withLeading = p.startsWith('/') ? p : `/${p}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export function getRouterBasename(): string {
  const base = getAppBasePath();
  return base === '/' ? '/' : base.replace(/\/+$/, '');
}

export function resolvePublicAssetUrl(url?: string): string {
  if (!url) return '';
  if (/^(https?:\/\/|data:|blob:)/i.test(url)) return url;
  const normalizedBase = getAppBasePath();
  if (normalizedBase !== '/' && url.startsWith(normalizedBase)) return url;
  if (url.startsWith('./')) {
    return `${normalizedBase}${url.slice(2)}`;
  }
  if (url.startsWith('/')) {
    return `${normalizedBase}${url.slice(1)}`;
  }
  return `${normalizedBase}${url}`;
}
