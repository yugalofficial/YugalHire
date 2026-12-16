import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PLATFORM_SETTINGS,
  INITIAL_ARTICLES,
  INITIAL_CAREER_RESOURCES,
  INITIAL_CATEGORIES,
  INITIAL_COMPANIES,
  INITIAL_JOBS,
} from '../data/seedData';
import type {
  ActiveStatus,
  AdminUser,
  AgentTask,
  AgentType,
  AiUsage,
  Article,
  AuditLog,
  CareerResource,
  Category,
  Company,
  InputType,
  Job,
  ParsedIntakeItem,
  PlatformSettings,
  Submission,
} from '../types/yugalhire';
import { makeSafeDocId, slugify, todayIsoDate } from '../utils/deterministic';

// ==================== HELPERS ====================
function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function clampStringList(arr: string[] | undefined, maxItems: number, maxLen = 1400): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => String(s || '').trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

// ==================== AUDIT LOGGING ====================
export async function recordAuditLog(params: {
  adminId: string;
  adminEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const id = makeSafeDocId('audit');
  const path = `audit_logs/${id}`;
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      id,
      admin_id: params.adminId,
      admin_email: params.adminEmail.slice(0, 254),
      action: params.action.slice(0, 120),
      resource_type: params.resourceType.slice(0, 80),
      resource_id: params.resourceId.slice(0, 128),
      timestamp: serverTimestamp(),
      metadata: params.metadata || {},
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// ==================== PUBLIC QUERIES ====================
export async function fetchPublishedJobs(maxDocs = 100): Promise<Job[]> {
  const path = 'jobs';
  try {
    const q = query(collection(db, path), where('is_published', '==', true), limit(maxDocs));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as Job);
    return items.sort((a, b) => (b.original_posted_at || '').localeCompare(a.original_posted_at || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublishedJobBySlug(slug: string): Promise<Job | null> {
  const path = 'jobs';
  try {
    const q = query(
      collection(db, path),
      where('is_published', '==', true),
      where('slug', '==', slug),
      limit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as Job);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublishedArticleByJobId(jobId: string): Promise<Article | null> {
  const path = 'articles';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      where('job_id', '==', jobId),
      limit(1)
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as Article);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchCompanies(maxDocs = 100): Promise<Company[]> {
  const path = 'companies';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Company)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchCompanyBySlug(slug: string): Promise<Company | null> {
  const path = 'companies';
  try {
    const q = query(collection(db, path), where('slug', '==', slug), limit(1));
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as Company);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchCategories(maxDocs = 50): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Category)
      .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPublishedCareerResources(maxDocs = 30): Promise<CareerResource[]> {
  const path = 'career_resources';
  try {
    const q = query(collection(db, path), where('is_published', '==', true), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CareerResource)
      .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ==================== ADMIN QUERIES ====================
export async function fetchAllJobsAdmin(maxDocs = 200): Promise<Job[]> {
  const path = 'jobs';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Job)
      .sort((a, b) => (b.received_at || '').localeCompare(a.received_at || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAllArticlesAdmin(maxDocs = 200): Promise<Article[]> {
  const path = 'articles';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Article);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchSubmissionsAdmin(maxDocs = 100): Promise<Submission[]> {
  const path = 'submissions';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Submission);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAgentTasksAdmin(maxDocs = 200): Promise<AgentTask[]> {
  const path = 'agent_tasks';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AgentTask);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAiUsageAdmin(maxDocs = 100): Promise<AiUsage[]> {
  const path = 'ai_usage';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AiUsage)
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchAuditLogsAdmin(maxDocs = 150): Promise<AuditLog[]> {
  const path = 'audit_logs';
  try {
    const q = query(collection(db, path), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  const path = 'settings/platform';
  try {
    const snap = await getDoc(doc(db, 'settings', 'platform'));
    if (!snap.exists()) return DEFAULT_PLATFORM_SETTINGS;
    return { ...DEFAULT_PLATFORM_SETTINGS, ...(snap.data() as PlatformSettings) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchAdminsList(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => d.data() as AdminUser);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ==================== ADMIN SEEDING (EXPLICIT USER ACTION ONLY) ====================
async function getExistingDocIds(collectionName: string, ids: string[]): Promise<Set<string>> {
  const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, collectionName, id))));
  const existing = new Set<string>();
  snaps.forEach((snap, idx) => {
    if (snap.exists()) existing.add(ids[idx]);
  });
  return existing;
}

export async function seedInitialPlatformCatalog(adminId: string, adminEmail: string): Promise<{
  companies: number;
  jobs: number;
  articles: number;
}> {
  let stepPath = 'seed_catalog';
  try {
    stepPath = 'seed_catalog/check_existing';
    const [existingCompanies, existingCategories, existingResources, existingJobs, existingArticles, settingsSnap] =
      await Promise.all([
        getExistingDocIds(
          'companies',
          INITIAL_COMPANIES.map((c) => c.id)
        ),
        getExistingDocIds(
          'categories',
          INITIAL_CATEGORIES.map((cat) => cat.id)
        ),
        getExistingDocIds(
          'career_resources',
          INITIAL_CAREER_RESOURCES.map((res) => res.id)
        ),
        getExistingDocIds(
          'jobs',
          INITIAL_JOBS.map((j) => j.id)
        ),
        getExistingDocIds(
          'articles',
          INITIAL_ARTICLES.map((a) => a.id)
        ),
        getDoc(doc(db, 'settings', 'platform')),
      ]);

    // Step 1: Companies, Categories, Career Resources, and Platform Settings (individual writes per document)
    stepPath = 'seed_catalog/foundation';
    const foundationWrites: Promise<void>[] = [];

    for (const c of INITIAL_COMPANIES) {
      if (!existingCompanies.has(c.id)) {
        foundationWrites.push(
          setDoc(doc(db, 'companies', c.id), {
            ...stripUndefined(c as unknown as Record<string, unknown>),
            created_at: serverTimestamp(),
            updated_at: serverTimestamp(),
          })
        );
      }
    }
    for (const cat of INITIAL_CATEGORIES) {
      if (!existingCategories.has(cat.id)) {
        foundationWrites.push(
          setDoc(doc(db, 'categories', cat.id), {
            ...stripUndefined(cat as unknown as Record<string, unknown>),
            created_at: serverTimestamp(),
          })
        );
      }
    }
    for (const res of INITIAL_CAREER_RESOURCES) {
      if (!existingResources.has(res.id)) {
        foundationWrites.push(
          setDoc(doc(db, 'career_resources', res.id), {
            ...stripUndefined(res as unknown as Record<string, unknown>),
            created_at: serverTimestamp(),
          })
        );
      }
    }
    if (!settingsSnap.exists()) {
      foundationWrites.push(
        setDoc(doc(db, 'settings', 'platform'), {
          ...DEFAULT_PLATFORM_SETTINGS,
          updated_at: serverTimestamp(),
        })
      );
    }
    if (foundationWrites.length > 0) {
      await Promise.all(foundationWrites);
    }

    // Step 2: Jobs (individual setDoc per job so each write gets its own full Firestore rule expression budget)
    stepPath = 'seed_catalog/jobs';
    const jobsToCreate = INITIAL_JOBS.filter((j) => !existingJobs.has(j.id));
    for (const j of jobsToCreate) {
      stepPath = `seed_catalog/jobs/${j.id}`;
      await setDoc(doc(db, 'jobs', j.id), {
        ...stripUndefined(j as unknown as Record<string, unknown>),
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    // Step 3: Articles (jobs already committed; individual setDoc per article)
    stepPath = 'seed_catalog/articles';
    const articlesToCreate = INITIAL_ARTICLES.filter((a) => !existingArticles.has(a.id));
    for (const a of articlesToCreate) {
      stepPath = `seed_catalog/articles/${a.id}`;
      await setDoc(doc(db, 'articles', a.id), {
        ...stripUndefined(a as unknown as Record<string, unknown>),
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    stepPath = 'seed_catalog/audit_log';
    await recordAuditLog({
      adminId,
      adminEmail,
      action: 'seed_initial_catalog',
      resourceType: 'system',
      resourceId: 'initial_catalog',
      metadata: {
        companies: INITIAL_COMPANIES.length,
        jobs: INITIAL_JOBS.length,
        articles: INITIAL_ARTICLES.length,
        newly_created_jobs: jobsToCreate.length,
        newly_created_articles: articlesToCreate.length,
      },
    });

    return {
      companies: INITIAL_COMPANIES.length,
      jobs: INITIAL_JOBS.length,
      articles: INITIAL_ARTICLES.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, stepPath);
  }
}

// ==================== COMPANY & CATEGORY MANAGEMENT ====================
export async function ensureCompanyExists(
  companyName: string,
  careersUrl: string,
  existingCompanies: Company[],
  adminId: string,
  adminEmail: string
): Promise<Company> {
  const slug = slugify(companyName, 80);
  const found = existingCompanies.find(
    (c) => c.slug === slug || c.name.toLowerCase() === companyName.trim().toLowerCase()
  );
  if (found) return found;

  const id = `comp_${slug.replace(/-/g, '_')}`.slice(0, 120);
  const safeUrl = careersUrl && /^https?:\/\//.test(careersUrl) ? careersUrl : `https://www.google.com/search?q=${encodeURIComponent(companyName + ' careers')}`;
  const companyDoc: Company = {
    id,
    name: companyName.trim().slice(0, 140),
    slug,
    brand_color: '#0B1F3A',
    industry: 'Corporate & Technology',
    headquarters: 'Global',
    description: `${companyName.trim()} career opportunities, internships, apprenticeships, and verified official recruitment announcements curated on YugalHire.`,
    official_careers_url: safeUrl.slice(0, 990),
  };

  try {
    const existingSnap = await getDoc(doc(db, 'companies', id));
    if (existingSnap.exists()) {
      return existingSnap.data() as Company;
    }

    await setDoc(doc(db, 'companies', id), {
      ...companyDoc,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    await recordAuditLog({
      adminId,
      adminEmail,
      action: 'auto_create_company',
      resourceType: 'company',
      resourceId: id,
      metadata: { name: companyDoc.name, slug },
    });
    return companyDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `companies/${id}`);
  }
}

export async function upsertCompany(
  company: Omit<Company, 'created_at' | 'updated_at'>,
  isNew: boolean,
  adminId: string,
  adminEmail: string
): Promise<void> {
  const path = `companies/${company.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'companies', company.id), {
        ...stripUndefined(company as unknown as Record<string, unknown>),
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'companies', company.id), {
        ...stripUndefined(company as unknown as Record<string, unknown>),
        updated_at: serverTimestamp(),
      });
    }
    await recordAuditLog({
      adminId,
      adminEmail,
      action: isNew ? 'create_company' : 'update_company',
      resourceType: 'company',
      resourceId: company.id,
      metadata: { name: company.name },
    });
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertCategory(
  category: Omit<Category, 'created_at'>,
  isNew: boolean,
  adminId: string,
  adminEmail: string
): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', category.id), {
        ...stripUndefined(category as unknown as Record<string, unknown>),
        created_at: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', category.id), {
        ...stripUndefined(category as unknown as Record<string, unknown>),
      });
    }
    await recordAuditLog({
      adminId,
      adminEmail,
      action: isNew ? 'create_category' : 'update_category',
      resourceType: 'category',
      resourceId: category.id,
      metadata: { name: category.name },
    });
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCategoryDoc(id: string, adminId: string, adminEmail: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
    await recordAuditLog({
      adminId,
      adminEmail,
      action: 'delete_category',
      resourceType: 'category',
      resourceId: id,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
  }
}

// ==================== SUBMISSION & QUEUE CREATION ====================
export async function createSubmissionAndQueueJobs(params: {
  inputType: InputType;
  rawMessage: string;
  items: ParsedIntakeItem[];
  existingCompanies: Company[];
  adminId: string;
  adminEmail: string;
  model: string;
}): Promise<{ submissionId: string; batchId: string; createdJobs: Job[] }> {
  const uniqueItems = params.items.filter((i) => !i.is_duplicate);
  const duplicatesSkipped = params.items.length - uniqueItems.length;
  const submissionId = makeSafeDocId('sub');
  const batchId = makeSafeDocId('batch');
  const nowIso = new Date().toISOString();

  const knownCompanies = [...params.existingCompanies];
  const createdJobs: Job[] = [];

  try {
    // Create submission record first (never lose raw source message)
    await setDoc(doc(db, 'submissions', submissionId), {
      id: submissionId,
      input_type: params.inputType,
      raw_message: (params.rawMessage || '').slice(0, 39000),
      submitted_urls: clampStringList(
        params.items.map((i) => i.apply_url),
        60,
        1000
      ),
      batch_id: batchId,
      submitted_by: params.adminId,
      submitted_by_email: params.adminEmail.slice(0, 254),
      total_parsed: uniqueItems.length,
      duplicates_skipped: duplicatesSkipped,
      status: uniqueItems.length > 0 ? 'received' : 'completed',
      created_at: serverTimestamp(),
    });

    for (const item of uniqueItems) {
      const company = await ensureCompanyExists(
        item.company_name,
        item.source_url,
        knownCompanies,
        params.adminId,
        params.adminEmail
      );
      if (!knownCompanies.some((c) => c.id === company.id)) {
        knownCompanies.push(company);
      }

      const jobId = makeSafeDocId('job', `${company.slug}_${item.title}`);
      const jobSlug = slugify(`${company.name}-${item.title}-${jobId.slice(-5)}`, 160);
      const jobData: Job = {
        id: jobId,
        company_id: company.id,
        company_name: company.name,
        company_slug: company.slug,
        company_logo: company.logo || '',
        title: item.title.slice(0, 215),
        slug: jobSlug,
        location: (item.location || 'Not Specified').slice(0, 195),
        job_type: item.job_type,
        category: item.category.slice(0, 75),
        work_mode: item.location.toLowerCase().includes('remote') ? 'Remote' : 'Not Specified',
        is_fresher_friendly:
          item.job_type === 'Apprenticeship' ||
          item.job_type === 'Internship' ||
          item.category === 'Freshers Jobs',
        qualifications: [],
        graduation_year: 'Not Specified',
        experience: 'Not Specified',
        skills: [],
        salary: 'Not Specified',
        stipend: 'Not Specified',
        deadline: (item.deadline || 'Not Specified').slice(0, 75),
        original_posted_at: item.original_posted_at || todayIsoDate(),
        received_at: nowIso,
        summary: '',
        full_jd: '',
        responsibilities: [],
        eligibility_criteria: [],
        selection_process: [],
        documents_required: [],
        application_steps: [],
        apply_url: item.apply_url.slice(0, 1450),
        source_url: (item.source_url || item.apply_url).slice(0, 1450),
        source_reference: `${company.name} Official Recruitment Announcement`,
        raw_announcement: (item.raw_segment || '').slice(0, 9500),
        verification_status: 'needs_manual_review',
        active_status: 'active',
        workflow_status: 'queued',
        is_published: false,
        submission_id: submissionId,
        batch_id: batchId,
        dedupe_key: item.dedupe_key.slice(0, 250),
        validation_issues: ['Awaiting AI Agent 1 research & Agent 2 article generation'],
        last_verified_at: nowIso,
      };

      const task1Id = makeSafeDocId('task1', jobId);
      const batch = writeBatch(db);
      batch.set(doc(db, 'jobs', jobId), {
        ...jobData,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
      batch.set(doc(db, 'agent_tasks', task1Id), {
        id: task1Id,
        job_id: jobId,
        batch_id: batchId,
        agent_type: 'agent_1_researcher',
        status: 'queued',
        input_tokens: 0,
        output_tokens: 0,
        model: params.model,
        provider: 'gemini',
        retry_count: 0,
        error: '',
        result_summary: 'Queued for Agent 1 official URL inspection & structured JD extraction.',
        created_at: serverTimestamp(),
        completed_at: '',
      });
      await batch.commit();
      createdJobs.push(jobData);
    }

    await recordAuditLog({
      adminId: params.adminId,
      adminEmail: params.adminEmail,
      action: 'submit_job_batch',
      resourceType: 'submission',
      resourceId: submissionId,
      metadata: {
        input_type: params.inputType,
        batch_id: batchId,
        created_count: createdJobs.length,
        duplicates_skipped: duplicatesSkipped,
      },
    });

    return { submissionId, batchId, createdJobs };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `submissions/${submissionId}`);
  }
}

// ==================== AI USAGE ACCOUNTING ====================
export async function recordAiTokenUsage(params: {
  provider: string;
  model: string;
  agentType: AgentType;
  inputTokens: number;
  outputTokens: number;
}): Promise<void> {
  const date = todayIsoDate();
  const docId = `${date}_${params.provider}_${params.agentType}_${slugify(params.model, 32).replace(/-/g, '_')}`.slice(0, 120);
  const ref = doc(db, 'ai_usage', docId);
  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        id: docId,
        provider: params.provider,
        model: params.model,
        agent_type: params.agentType,
        date,
        input_tokens: Math.max(0, params.inputTokens),
        output_tokens: Math.max(0, params.outputTokens),
        request_count: 1,
        updated_at: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        input_tokens: increment(Math.max(0, params.inputTokens)),
        output_tokens: increment(Math.max(0, params.outputTokens)),
        request_count: increment(1),
        updated_at: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `ai_usage/${docId}`);
  }
}

// ==================== AGENT TASK + JOB / ARTICLE UPDATES ====================
export async function persistAgentTask(task: Omit<AgentTask, 'created_at'>, isNew = true): Promise<void> {
  const path = `agent_tasks/${task.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'agent_tasks', task.id), {
        ...task,
        created_at: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'agent_tasks', task.id), {
        ...task,
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateJobRecord(
  jobId: string,
  updates: Partial<Job>,
  adminId?: string,
  adminEmail?: string,
  auditAction?: string
): Promise<void> {
  const path = `jobs/${jobId}`;
  try {
    const clean = stripUndefined({
      ...updates,
      qualifications: updates.qualifications ? clampStringList(updates.qualifications, 20) : undefined,
      skills: updates.skills ? clampStringList(updates.skills, 30) : undefined,
      responsibilities: updates.responsibilities ? clampStringList(updates.responsibilities, 30) : undefined,
      eligibility_criteria: updates.eligibility_criteria ? clampStringList(updates.eligibility_criteria, 30) : undefined,
      selection_process: updates.selection_process ? clampStringList(updates.selection_process, 20) : undefined,
      documents_required: updates.documents_required ? clampStringList(updates.documents_required, 20) : undefined,
      application_steps: updates.application_steps ? clampStringList(updates.application_steps, 20) : undefined,
      validation_issues: updates.validation_issues ? clampStringList(updates.validation_issues, 30) : undefined,
      updated_at: serverTimestamp(),
    });
    delete clean.created_at;
    delete clean.id;
    await updateDoc(doc(db, 'jobs', jobId), clean);

    if (adminId && adminEmail && auditAction) {
      await recordAuditLog({
        adminId,
        adminEmail,
        action: auditAction,
        resourceType: 'job',
        resourceId: jobId,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveArticleRecord(
  article: Omit<Article, 'created_at' | 'updated_at'>,
  isNew: boolean,
  adminId?: string,
  adminEmail?: string,
  auditAction?: string
): Promise<void> {
  const path = `articles/${article.id}`;
  try {
    const base: Record<string, unknown> = {
      ...stripUndefined(article as unknown as Record<string, unknown>),
      title: article.title.slice(0, 215),
      slug: slugify(article.slug || article.title, 180),
      meta_title: article.meta_title.slice(0, 118),
      meta_description: article.meta_description.slice(0, 315),
      html_content: article.html_content.slice(0, 59000),
      original_html_content: (article.original_html_content || article.html_content).slice(0, 59000),
      tags: clampStringList(article.tags, 20, 100),
      updated_at: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'articles', article.id), {
        ...base,
        created_at: serverTimestamp(),
      });
    } else {
      delete base.created_at;
      delete base.id;
      delete base.job_id;
      await updateDoc(doc(db, 'articles', article.id), base);
    }
    if (adminId && adminEmail && auditAction) {
      await recordAuditLog({
        adminId,
        adminEmail,
        action: auditAction,
        resourceType: 'article',
        resourceId: article.id,
        metadata: { job_id: article.job_id, slug: article.slug },
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// ==================== APPROVAL & PUBLISHING WORKFLOW ====================
export async function approveAndPublishOpening(params: {
  job: Job;
  article: Article;
  adminId: string;
  adminEmail: string;
  bloggerPostId?: string;
  bloggerUrl?: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const slug = slugify(params.article.slug || params.job.slug, 180);
  const publishedUrl = `/jobs/${slug}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'jobs', params.job.id), {
      slug,
      workflow_status: 'published',
      is_published: true,
      active_status: params.job.active_status === 'expired' ? 'expired' : 'active',
      verification_status:
        params.job.verification_status === 'needs_manual_review'
          ? 'partially_verified'
          : params.job.verification_status,
      last_verified_at: nowIso,
      updated_at: serverTimestamp(),
    });
    batch.update(doc(db, 'articles', params.article.id), {
      slug,
      status: 'published',
      approved_by: params.adminEmail,
      approved_at: nowIso,
      published_at: nowIso,
      published_url: publishedUrl,
      ...(params.bloggerPostId ? { blogger_post_id: params.bloggerPostId } : {}),
      ...(params.bloggerUrl ? { blogger_url: params.bloggerUrl } : {}),
      updated_at: serverTimestamp(),
    });
    await batch.commit();

    await recordAuditLog({
      adminId: params.adminId,
      adminEmail: params.adminEmail,
      action: 'approve_and_publish_job',
      resourceType: 'job',
      resourceId: params.job.id,
      metadata: {
        article_id: params.article.id,
        published_url: publishedUrl,
        company: params.job.company_name,
        title: params.job.title,
        blogger_post_id: params.bloggerPostId || null,
      },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jobs/${params.job.id}`);
  }
}

export async function rejectOpening(params: {
  job: Job;
  article?: Article | null;
  reason: string;
  adminId: string;
  adminEmail: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'jobs', params.job.id), {
      workflow_status: 'rejected',
      verification_status: 'rejected',
      is_published: false,
      validation_issues: clampStringList([`Rejected: ${params.reason}`, ...(params.job.validation_issues || [])], 30),
      updated_at: serverTimestamp(),
    });
    if (params.article) {
      batch.update(doc(db, 'articles', params.article.id), {
        status: 'rejected',
        updated_at: serverTimestamp(),
      });
    }
    await batch.commit();

    await recordAuditLog({
      adminId: params.adminId,
      adminEmail: params.adminEmail,
      action: 'reject_job',
      resourceType: 'job',
      resourceId: params.job.id,
      metadata: { reason: params.reason, title: params.job.title },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jobs/${params.job.id}`);
  }
}

export async function updatePublishedOpeningStatus(params: {
  job: Job;
  article?: Article | null;
  activeStatus: ActiveStatus;
  isPublished: boolean;
  adminId: string;
  adminEmail: string;
  actionLabel: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'jobs', params.job.id), {
      active_status: params.activeStatus,
      is_published: params.isPublished,
      workflow_status: params.isPublished ? 'published' : 'pending_approval',
      verification_status:
        params.activeStatus === 'expired' ? 'expired' : params.job.verification_status === 'expired' ? 'verified' : params.job.verification_status,
      updated_at: serverTimestamp(),
    });
    if (params.article) {
      batch.update(doc(db, 'articles', params.article.id), {
        status: params.isPublished ? 'published' : 'unpublished',
        updated_at: serverTimestamp(),
      });
    }
    await batch.commit();

    await recordAuditLog({
      adminId: params.adminId,
      adminEmail: params.adminEmail,
      action: params.actionLabel,
      resourceType: 'job',
      resourceId: params.job.id,
      metadata: { active_status: params.activeStatus, is_published: params.isPublished },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jobs/${params.job.id}`);
  }
}

// ==================== SETTINGS & ADMIN ALLOWLIST ====================
export async function savePlatformSettings(
  settings: Omit<PlatformSettings, 'updated_at'>,
  adminId: string,
  adminEmail: string
): Promise<void> {
  const path = 'settings/platform';
  try {
    await setDoc(doc(db, 'settings', 'platform'), {
      ...settings,
      id: 'platform',
      updated_at: serverTimestamp(),
    });
    await recordAuditLog({
      adminId,
      adminEmail,
      action: 'update_platform_settings',
      resourceType: 'settings',
      resourceId: 'platform',
      metadata: {
        active_provider: settings.active_provider,
        agent_1_model: settings.agent_1_model,
        agent_2_model: settings.agent_2_model,
        daily_token_budget: settings.daily_token_budget,
        queue_paused: settings.queue_paused,
      },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function addAdminUser(
  adminRecord: Omit<AdminUser, 'createdAt'>,
  addedByUid: string,
  addedByEmail: string
): Promise<void> {
  const path = `admins/${adminRecord.uid}`;
  try {
    const ref = doc(db, 'admins', adminRecord.uid);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        ...stripUndefined({
          email: adminRecord.email,
          displayName: adminRecord.displayName,
          role: adminRecord.role,
          addedBy: addedByUid,
        }),
      });
    } else {
      await setDoc(ref, {
        ...stripUndefined(adminRecord as unknown as Record<string, unknown>),
        addedBy: addedByUid,
        createdAt: serverTimestamp(),
      });
    }
    await recordAuditLog({
      adminId: addedByUid,
      adminEmail: addedByEmail,
      action: existingSnap.exists() ? 'update_admin_user' : 'add_admin_user',
      resourceType: 'admin',
      resourceId: adminRecord.uid,
      metadata: { email: adminRecord.email, role: adminRecord.role },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
