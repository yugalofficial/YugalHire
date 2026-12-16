export type JobType = 'Full-Time' | 'Internship' | 'Apprenticeship' | 'Contract' | 'Part-Time';
export type WorkMode = 'On-Site' | 'Hybrid' | 'Remote' | 'Not Specified';
export type VerificationStatus =
  | 'verified'
  | 'partially_verified'
  | 'needs_manual_review'
  | 'source_unavailable'
  | 'expired'
  | 'rejected';

export type ActiveStatus = 'active' | 'closing_soon' | 'expired' | 'closed';

export type WorkflowStatus =
  | 'queued'
  | 'researching'
  | 'researched'
  | 'writing'
  | 'pending_approval'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'failed';

export type ArticleStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'unpublished';

export type InputType = 'whatsapp' | 'urls' | 'csv' | 'google_sheets' | 'manual';
export type AgentType = 'agent_1_researcher' | 'agent_2_writer';

export interface Company {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  brand_color?: string;
  description: string;
  industry?: string;
  headquarters?: string;
  official_careers_url: string;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sort_order?: number;
  created_at?: unknown;
}

export interface FieldVerificationMap {
  [field: string]: 'verified_source' | 'from_announcement' | 'not_specified' | 'conflict' | 'unverified';
}

export interface Job {
  id: string;
  company_id: string;
  company_name: string;
  company_slug: string;
  company_logo?: string;
  title: string;
  slug: string;
  location: string;
  job_type: JobType;
  category: string;
  work_mode: WorkMode;
  is_fresher_friendly: boolean;
  qualifications: string[];
  graduation_year: string;
  experience: string;
  skills: string[];
  salary: string;
  stipend: string;
  deadline: string;
  original_posted_at: string; // YYYY-MM-DD
  received_at: string; // ISO string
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
  raw_announcement?: string;
  verification_status: VerificationStatus;
  active_status: ActiveStatus;
  workflow_status: WorkflowStatus;
  is_published: boolean;
  submission_id?: string;
  batch_id?: string;
  dedupe_key?: string;
  validation_issues?: string[];
  field_verification?: FieldVerificationMap;
  last_verified_at?: string;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface Article {
  id: string;
  job_id: string;
  title: string;
  slug: string;
  meta_title: string;
  meta_description: string;
  html_content: string;
  original_html_content?: string;
  tags: string[];
  status: ArticleStatus;
  approved_by?: string;
  approved_at?: string;
  published_at?: string;
  published_url?: string;
  blogger_post_id?: string;
  blogger_url?: string;
  created_at?: unknown;
  updated_at?: unknown;
}

export interface Submission {
  id: string;
  input_type: InputType;
  raw_message?: string;
  submitted_urls: string[];
  batch_id: string;
  submitted_by: string;
  submitted_by_email?: string;
  total_parsed: number;
  duplicates_skipped: number;
  status: 'received' | 'processing' | 'completed' | 'partial' | 'paused' | 'failed';
  created_at?: unknown;
}

export interface AgentTask {
  id: string;
  job_id: string;
  batch_id?: string;
  agent_type: AgentType;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'paused';
  input_tokens: number;
  output_tokens: number;
  model: string;
  provider?: string;
  retry_count: number;
  error?: string;
  result_summary?: string;
  created_at?: unknown;
  completed_at?: string;
}

export interface AiUsage {
  id: string;
  provider: string;
  model: string;
  agent_type: AgentType;
  date: string; // YYYY-MM-DD
  input_tokens: number;
  output_tokens: number;
  request_count: number;
  updated_at?: unknown;
}

export interface AuditLog {
  id: string;
  admin_id: string;
  admin_email: string;
  action: string;
  resource_type: string;
  resource_id: string;
  timestamp?: unknown;
  metadata?: Record<string, unknown>;
}

export interface PlatformSettings {
  id: string;
  active_provider: string;
  agent_1_model: string;
  agent_2_model: string;
  daily_token_budget: number;
  per_job_token_budget: number;
  max_retries: number;
  batch_size_limit: number;
  queue_paused: boolean;
  auto_pause_on_quota: boolean;
  blogger_enabled: boolean;
  blogger_blog_id: string;
  updated_at?: unknown;
}

export interface CareerResource {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  read_time?: string;
  image_url?: string;
  published_at: string;
  is_published: boolean;
  created_at?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  displayName?: string;
  role: 'super_admin' | 'editor' | 'reviewer';
  addedBy?: string;
  createdAt?: unknown;
}

export interface ParsedIntakeItem {
  tempId: string;
  company_name: string;
  title: string;
  apply_url: string;
  source_url: string;
  location: string;
  job_type: JobType;
  category: string;
  original_posted_at: string;
  deadline: string;
  raw_segment: string;
  dedupe_key: string;
  is_duplicate?: boolean;
  duplicate_reason?: string;
}

export interface ValidationCheckItem {
  key: string;
  label: string;
  passed: boolean;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface ValidationReport {
  passed: boolean;
  score: number;
  recommendedStatus: VerificationStatus;
  checks: ValidationCheckItem[];
  issues: string[];
}
