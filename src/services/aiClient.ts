import DOMPurify from 'dompurify';
import { auth } from '../lib/firebase';
import type { Job } from '../types/yugalhire';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function adminFetch<T>(url: string, body: Record<string, unknown>): Promise<T> {
  if (!auth?.currentUser) {
    throw new Error('Administrator authentication is required.');
  }
  const token = await auth.currentUser.getIdToken();
  const targetUrl = `${API_BASE_URL}${url}`;
  const resp = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const isJson = (resp.headers.get('content-type') || '').includes('application/json');
  const data = (isJson ? await resp.json().catch(() => ({})) : {}) as T & { error?: string };
  if (!resp.ok) {
    if (!isJson && (resp.status === 404 || resp.status === 405)) {
      throw new Error(
        'Static hosting mode detected (no backend API at this origin). Configure VITE_API_BASE_URL to enable server-side AI agents on GitHub Pages.'
      );
    }
    throw new Error(data.error || `Server returned HTTP ${resp.status}`);
  }
  return data;
}

export interface Agent1Response {
  extracted: {
    company_name: string;
    title: string;
    location: string;
    job_type: Job['job_type'];
    category: string;
    work_mode: Job['work_mode'];
    is_fresher_friendly: boolean;
    qualifications: string[];
    graduation_year: string;
    experience: string;
    skills: string[];
    salary: string;
    stipend: string;
    deadline: string;
    original_posted_at: string;
    summary: string;
    full_jd: string;
    responsibilities: string[];
    eligibility_criteria: string[];
    selection_process: string[];
    documents_required: string[];
    application_steps: string[];
    apply_url: string;
    source_url: string;
    source_reference?: string;
    verification_status: Job['verification_status'];
    missing_or_conflicting_notes: string[];
    field_verification: Record<string, 'verified_source' | 'from_announcement' | 'not_specified' | 'conflict' | 'unverified'>;
  };
  inspection: {
    reachable: boolean;
    httpStatus: number | null;
    expiredSignal: boolean;
    pageTitle: string;
    note: string;
  };
  cached: boolean;
  input_tokens: number;
  output_tokens: number;
  retry_count: number;
  model: string;
  provider: string;
}

export interface Agent2Response {
  article: {
    title: string;
    slug: string;
    meta_title: string;
    meta_description: string;
    tags: string[];
    html_content: string;
  };
  cached: boolean;
  input_tokens: number;
  output_tokens: number;
  retry_count: number;
  model: string;
  provider: string;
}

export interface LinkCheckResponse {
  url: string;
  status: 'reachable' | 'confirmed_expired' | 'check_failed';
  httpStatus: number | null;
  pageTitle: string;
  note: string;
}

export async function runAgent1Research(payload: {
  company_name: string;
  title: string;
  apply_url: string;
  source_url: string;
  raw_announcement?: string;
  original_posted_at?: string;
  location?: string;
  model?: string;
  max_retries?: number;
  skip_cache?: boolean;
}): Promise<Agent1Response> {
  return adminFetch<Agent1Response>('/api/admin/agent1/research', payload);
}

export async function runAgent2Write(payload: {
  job: Partial<Job>;
  revision_instructions?: string;
  model?: string;
  max_retries?: number;
  skip_cache?: boolean;
}): Promise<Agent2Response> {
  return adminFetch<Agent2Response>('/api/admin/agent2/write', payload);
}

export async function checkOfficialLink(url: string): Promise<LinkCheckResponse> {
  return adminFetch<LinkCheckResponse>('/api/admin/check-link', { url });
}

export async function fetchGoogleSheetCsv(sheetUrl: string): Promise<{ csvText: string; sheetId: string }> {
  return adminFetch<{ csvText: string; sheetId: string }>('/api/admin/fetch-sheet', { sheetUrl });
}

export async function sanitizeHtmlServer(html: string): Promise<string> {
  try {
    const res = await adminFetch<{ sanitizedHtml: string }>('/api/admin/sanitize-html', { html });
    return res.sanitizedHtml;
  } catch (err) {
    if (err instanceof Error && err.message.includes('Static hosting mode detected')) {
      return DOMPurify.sanitize(html || '', {
        ALLOWED_TAGS: [
          'article', 'section', 'header', 'footer', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
          'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'table', 'thead',
          'tbody', 'tr', 'th', 'td', 'a', 'span', 'div',
        ],
        ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
      });
    }
    throw err;
  }
}

export async function publishToBloggerAdapter(payload: {
  title: string;
  html_content: string;
  tags: string[];
  blog_id?: string;
  existing_post_id?: string;
  publish_live?: boolean;
}): Promise<{ configured: boolean; blogger_post_id: string; blogger_url: string; status: string }> {
  return adminFetch('/api/admin/publish/blogger', payload);
}
