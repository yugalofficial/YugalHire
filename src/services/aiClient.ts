import { auth } from '../lib/firebase';
import type { Job } from '../types/yugalhire';

async function adminFetch<T>(url: string, body: Record<string, unknown>): Promise<T> {
  if (!auth.currentUser) {
    throw new Error('Administrator authentication is required.');
  }
  const token = await auth.currentUser.getIdToken();
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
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
  const res = await adminFetch<{ sanitizedHtml: string }>('/api/admin/sanitize-html', { html });
  return res.sanitizedHtml;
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
