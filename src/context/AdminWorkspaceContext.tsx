import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePublicData } from '../context/PublicDataContext';
import { DEFAULT_PLATFORM_SETTINGS } from '../data/seedData';
import { runAgent1Research, runAgent2Write } from '../services/aiClient';
import {
  fetchAdminsList,
  fetchAgentTasksAdmin,
  fetchAiUsageAdmin,
  fetchAllArticlesAdmin,
  fetchAllJobsAdmin,
  fetchAuditLogsAdmin,
  fetchCategories,
  fetchCompanies,
  fetchPlatformSettings,
  fetchSubmissionsAdmin,
  persistAgentTask,
  recordAiTokenUsage,
  recordAuditLog,
  saveArticleRecord,
  savePlatformSettings,
  seedInitialPlatformCatalog,
  updateJobRecord,
} from '../services/firestoreService';
import type {
  AdminUser,
  AgentTask,
  AiUsage,
  Article,
  AuditLog,
  Category,
  Company,
  Job,
  PlatformSettings,
  Submission,
} from '../types/yugalhire';
import { makeSafeDocId, slugify, todayIsoDate, validateJobAndArticle } from '../utils/deterministic';

export type AdminModuleKey =
  | 'overview'
  | 'add-jobs'
  | 'queue'
  | 'research'
  | 'editor'
  | 'approvals'
  | 'published'
  | 'companies'
  | 'ai-usage'
  | 'audit-logs';

interface AdminWorkspaceValue {
  jobs: Job[];
  articles: Article[];
  companies: Company[];
  categories: Category[];
  submissions: Submission[];
  agentTasks: AgentTask[];
  aiUsage: AiUsage[];
  auditLogs: AuditLog[];
  settings: PlatformSettings;
  admins: AdminUser[];
  loading: boolean;
  activeModule: AdminModuleKey;
  selectedJobId: string | null;
  processingJobIds: Set<string>;
  batchProgress: { active: boolean; current: number; total: number; label: string };
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  todayTokensUsed: number;
  setActiveModule: (mod: AdminModuleKey) => void;
  setSelectedJobId: (id: string | null) => void;
  openJobInModule: (jobId: string, mod: AdminModuleKey) => void;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
  refreshAll: () => Promise<void>;
  seedCatalog: () => Promise<void>;
  runAgent1ForJob: (job: Job, skipCache?: boolean) => Promise<Job | null>;
  runAgent2ForJob: (job: Job, revisionInstructions?: string) => Promise<Article | null>;
  runPipelineForJobs: (targetJobs: Job[]) => Promise<void>;
  toggleQueuePause: () => Promise<void>;
}

const AdminWorkspaceContext = createContext<AdminWorkspaceValue | null>(null);

export function AdminWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const { refreshPublicData } = usePublicData();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [agentTasks, setAgentTasks] = useState<AgentTask[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsage[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeModule, setActiveModule] = useState<AdminModuleKey>('overview');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [processingJobIds, setProcessingJobIds] = useState<Set<string>>(new Set());
  const [batchProgress, setBatchProgress] = useState({ active: false, current: 0, total: 0, label: '' });
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const pausedRef = useRef(false);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5500);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [j, a, c, cat, sub, tasks, usage, logs, cfg, adm] = await Promise.all([
        fetchAllJobsAdmin(200),
        fetchAllArticlesAdmin(200),
        fetchCompanies(100),
        fetchCategories(50),
        fetchSubmissionsAdmin(100),
        fetchAgentTasksAdmin(200),
        fetchAiUsageAdmin(100),
        fetchAuditLogsAdmin(150),
        fetchPlatformSettings(),
        fetchAdminsList(),
      ]);
      setJobs(j);
      setArticles(a);
      setCompanies(c);
      setCategories(cat);
      setSubmissions(sub);
      setAgentTasks(tasks);
      setAiUsage(usage);
      setAuditLogs(logs);
      setSettings(cfg);
      pausedRef.current = Boolean(cfg.queue_paused);
      setAdmins(adm);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load admin workspace.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, notify]);

  useEffect(() => {
    if (isAdmin) {
      void refreshAll();
    }
  }, [isAdmin, refreshAll]);

  const todayStr = todayIsoDate();
  const todayTokensUsed = aiUsage
    .filter((u) => u.date === todayStr)
    .reduce((acc, u) => acc + (u.input_tokens || 0) + (u.output_tokens || 0), 0);

  const openJobInModule = useCallback((jobId: string, mod: AdminModuleKey) => {
    setSelectedJobId(jobId);
    setActiveModule(mod);
  }, []);

  const seedCatalog = useCallback(async () => {
    if (!user) return;
    try {
      const res = await seedInitialPlatformCatalog(user.uid, user.email || '');
      notify('success', `Initialized Firestore with ${res.companies} companies and ${res.jobs} verified openings.`);
      await Promise.all([refreshAll(), refreshPublicData()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to initialize catalog.');
    }
  }, [user, notify, refreshAll, refreshPublicData]);

  const toggleQueuePause = useCallback(async () => {
    if (!user) return;
    const nextPaused = !settings.queue_paused;
    pausedRef.current = nextPaused;
    const updated = { ...settings, queue_paused: nextPaused };
    setSettings(updated);
    try {
      await savePlatformSettings(updated, user.uid, user.email || '');
      notify('info', nextPaused ? 'AI processing queue paused.' : 'AI processing queue resumed.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update queue state.');
    }
  }, [user, settings, notify]);

  const runAgent1ForJob = useCallback(
    async (job: Job, skipCache = false): Promise<Job | null> => {
      if (!user) return null;
      if (pausedRef.current) {
        notify('info', 'Queue is currently paused. Resume the queue to run Agent 1.');
        return null;
      }
      if (settings.auto_pause_on_quota && todayTokensUsed >= settings.daily_token_budget) {
        pausedRef.current = true;
        await savePlatformSettings({ ...settings, queue_paused: true }, user.uid, user.email || '');
        setSettings((prev) => ({ ...prev, queue_paused: true }));
        notify('error', 'Daily AI token budget exhausted. Queue automatically paused.');
        return null;
      }

      const taskId = makeSafeDocId('task1', job.id);
      setProcessingJobIds((prev) => new Set(prev).add(job.id));

      try {
        await updateJobRecord(job.id, { workflow_status: 'researching' });
        await persistAgentTask(
          {
            id: taskId,
            job_id: job.id,
            batch_id: job.batch_id || '',
            agent_type: 'agent_1_researcher',
            status: 'running',
            input_tokens: 0,
            output_tokens: 0,
            model: settings.agent_1_model,
            provider: settings.active_provider,
            retry_count: 0,
            error: '',
            result_summary: 'Inspecting official URL and extracting structured JD...',
            completed_at: '',
          },
          true
        );

        const res = await runAgent1Research({
          company_name: job.company_name,
          title: job.title,
          apply_url: job.apply_url,
          source_url: job.source_url,
          raw_announcement: job.raw_announcement,
          original_posted_at: job.original_posted_at,
          location: job.location,
          model: settings.agent_1_model,
          max_retries: settings.max_retries,
          skip_cache: skipCache,
        });

        const ext = res.extracted;
        const nextSlug = slugify(`${ext.company_name || job.company_name}-${ext.title || job.title}-${job.id.slice(-5)}`, 160);
        const mergedUpdates: Partial<Job> = {
          title: (ext.title || job.title).slice(0, 215),
          slug: nextSlug,
          location: (ext.location || 'Not Specified').slice(0, 195),
          job_type: ext.job_type || job.job_type,
          category: (ext.category || job.category).slice(0, 75),
          work_mode: ext.work_mode || 'Not Specified',
          is_fresher_friendly: Boolean(ext.is_fresher_friendly),
          qualifications: ext.qualifications || [],
          graduation_year: (ext.graduation_year || 'Not Specified').slice(0, 115),
          experience: (ext.experience || 'Not Specified').slice(0, 155),
          skills: ext.skills || [],
          salary: (ext.salary || 'Not Specified').slice(0, 155),
          stipend: (ext.stipend || 'Not Specified').slice(0, 155),
          deadline: (ext.deadline || 'Not Specified').slice(0, 75),
          original_posted_at: ext.original_posted_at || job.original_posted_at,
          summary: (ext.summary || '').slice(0, 1950),
          full_jd: (ext.full_jd || '').slice(0, 24000),
          responsibilities: ext.responsibilities || [],
          eligibility_criteria: ext.eligibility_criteria || [],
          selection_process: ext.selection_process || [],
          documents_required: ext.documents_required || [],
          application_steps: ext.application_steps || [],
          source_reference: (ext.source_reference || job.source_reference || '').slice(0, 480),
          verification_status: ext.verification_status || 'needs_manual_review',
          active_status: ext.verification_status === 'expired' ? 'expired' : job.active_status,
          workflow_status: 'researched',
          field_verification: ext.field_verification || {},
          validation_issues: [
            ...(ext.missing_or_conflicting_notes || []),
            ...(res.inspection.reachable ? [] : [res.inspection.note]),
          ],
          last_verified_at: new Date().toISOString(),
        };

        await updateJobRecord(job.id, mergedUpdates);
        await persistAgentTask(
          {
            id: taskId,
            job_id: job.id,
            batch_id: job.batch_id || '',
            agent_type: 'agent_1_researcher',
            status: 'completed',
            input_tokens: res.input_tokens,
            output_tokens: res.output_tokens,
            model: res.model,
            provider: res.provider,
            retry_count: res.retry_count,
            error: '',
            result_summary: `${res.cached ? '[Cached] ' : ''}Status: ${ext.verification_status}. ${res.inspection.note}`,
            completed_at: new Date().toISOString(),
          },
          false
        );

        if (!res.cached) {
          await recordAiTokenUsage({
            provider: res.provider,
            model: res.model,
            agentType: 'agent_1_researcher',
            inputTokens: res.input_tokens,
            outputTokens: res.output_tokens,
          });
        }

        await recordAuditLog({
          adminId: user.uid,
          adminEmail: user.email || '',
          action: 'run_agent_1_research',
          resourceType: 'job',
          resourceId: job.id,
          metadata: {
            verification_status: ext.verification_status,
            tokens: res.input_tokens + res.output_tokens,
            cached: res.cached,
          },
        });

        const updatedJob: Job = { ...job, ...mergedUpdates };
        setJobs((prev) => prev.map((j) => (j.id === job.id ? updatedJob : j)));
        notify('success', `Agent 1 completed research for ${updatedJob.company_name} — ${updatedJob.title}.`);
        return updatedJob;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Agent 1 failed';
        await updateJobRecord(job.id, { workflow_status: 'failed' }).catch(() => undefined);
        await persistAgentTask(
          {
            id: taskId,
            job_id: job.id,
            batch_id: job.batch_id || '',
            agent_type: 'agent_1_researcher',
            status: 'failed',
            input_tokens: 0,
            output_tokens: 0,
            model: settings.agent_1_model,
            provider: settings.active_provider,
            retry_count: settings.max_retries,
            error: msg.slice(0, 1900),
            result_summary: 'Agent 1 failed. Retry available.',
            completed_at: new Date().toISOString(),
          },
          false
        ).catch(() => undefined);
        notify('error', `Agent 1 error (${job.title}): ${msg}`);
        return null;
      } finally {
        setProcessingJobIds((prev) => {
          const next = new Set(prev);
          next.delete(job.id);
          return next;
        });
      }
    },
    [user, settings, todayTokensUsed, notify]
  );

  const runAgent2ForJob = useCallback(
    async (job: Job, revisionInstructions?: string): Promise<Article | null> => {
      if (!user) return null;
      if (pausedRef.current) {
        notify('info', 'Queue is paused. Resume queue before running Agent 2.');
        return null;
      }
      if (settings.auto_pause_on_quota && todayTokensUsed >= settings.daily_token_budget) {
        pausedRef.current = true;
        await savePlatformSettings({ ...settings, queue_paused: true }, user.uid, user.email || '');
        setSettings((prev) => ({ ...prev, queue_paused: true }));
        notify('error', 'Daily AI token budget exhausted. Queue automatically paused.');
        return null;
      }

      const taskId = makeSafeDocId('task2', job.id);
      setProcessingJobIds((prev) => new Set(prev).add(job.id));

      try {
        await updateJobRecord(job.id, { workflow_status: 'writing' });
        await persistAgentTask(
          {
            id: taskId,
            job_id: job.id,
            batch_id: job.batch_id || '',
            agent_type: 'agent_2_writer',
            status: 'running',
            input_tokens: 0,
            output_tokens: 0,
            model: settings.agent_2_model,
            provider: settings.active_provider,
            retry_count: 0,
            error: '',
            result_summary: revisionInstructions
              ? 'Revising editorial HTML article per admin feedback...'
              : 'Drafting SEO metadata and semantic HTML article...',
            completed_at: '',
          },
          true
        );

        const res = await runAgent2Write({
          job,
          revision_instructions: revisionInstructions,
          model: settings.agent_2_model,
          max_retries: settings.max_retries,
          skip_cache: Boolean(revisionInstructions),
        });

        const existingArt = articles.find((a) => a.job_id === job.id);
        const articleId = existingArt?.id || `art_${job.id}`.slice(0, 120);
        const artSlug = slugify(res.article.slug || job.slug, 180);

        const nextArticle: Article = {
          id: articleId,
          job_id: job.id,
          title: res.article.title,
          slug: artSlug,
          meta_title: res.article.meta_title,
          meta_description: res.article.meta_description,
          html_content: res.article.html_content,
          original_html_content: existingArt?.original_html_content || res.article.html_content,
          tags: res.article.tags,
          status: 'pending_approval', // CRITICAL: Never auto-published without explicit admin approval
          approved_by: '',
          approved_at: '',
          published_at: '',
          published_url: '',
          blogger_post_id: existingArt?.blogger_post_id || '',
          blogger_url: existingArt?.blogger_url || '',
        };

        await saveArticleRecord(nextArticle, !existingArt);

        // Run deterministic 12-point validation engine
        const report = validateJobAndArticle(job, nextArticle, jobs);
        await updateJobRecord(job.id, {
          slug: artSlug,
          workflow_status: 'pending_approval',
          is_published: false,
          verification_status:
            job.verification_status === 'source_unavailable' || job.verification_status === 'expired'
              ? job.verification_status
              : report.recommendedStatus,
          validation_issues: report.issues,
        });

        await persistAgentTask(
          {
            id: taskId,
            job_id: job.id,
            batch_id: job.batch_id || '',
            agent_type: 'agent_2_writer',
            status: 'completed',
            input_tokens: res.input_tokens,
            output_tokens: res.output_tokens,
            model: res.model,
            provider: res.provider,
            retry_count: res.retry_count,
            error: '',
            result_summary: `${res.cached ? '[Cached] ' : ''}Article drafted and sent to Approval Center (${report.score}% validation score).`,
            completed_at: new Date().toISOString(),
          },
          false
        );

        if (!res.cached) {
          await recordAiTokenUsage({
            provider: res.provider,
            model: res.model,
            agentType: 'agent_2_writer',
            inputTokens: res.input_tokens,
            outputTokens: res.output_tokens,
          });
        }

        await recordAuditLog({
          adminId: user.uid,
          adminEmail: user.email || '',
          action: revisionInstructions ? 'agent_2_revision' : 'run_agent_2_writer',
          resourceType: 'article',
          resourceId: articleId,
          metadata: {
            job_id: job.id,
            tokens: res.input_tokens + res.output_tokens,
            validation_score: report.score,
          },
        });

        setArticles((prev) => {
          const exists = prev.some((a) => a.id === nextArticle.id);
          return exists ? prev.map((a) => (a.id === nextArticle.id ? nextArticle : a)) : [nextArticle, ...prev];
        });
        setJobs((prev) =>
          prev.map((j) =>
            j.id === job.id
              ? {
                  ...j,
                  slug: artSlug,
                  workflow_status: 'pending_approval',
                  validation_issues: report.issues,
                }
              : j
          )
        );

        notify('success', `Agent 2 generated article for "${job.title}". Ready in Approval Center.`);
        return nextArticle;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Agent 2 failed';
        const fallbackStatus = job.full_jd || job.summary ? 'researched' : 'failed';
        await updateJobRecord(job.id, { workflow_status: fallbackStatus }).catch(() => undefined);
        setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, workflow_status: fallbackStatus } : j)));
        await persistAgentTask(
          {
            id: taskId,
            job_id: job.id,
            batch_id: job.batch_id || '',
            agent_type: 'agent_2_writer',
            status: 'failed',
            input_tokens: 0,
            output_tokens: 0,
            model: settings.agent_2_model,
            provider: settings.active_provider,
            retry_count: settings.max_retries,
            error: msg.slice(0, 1900),
            result_summary: 'Agent 2 article generation failed. Retry Agent 2 available.',
            completed_at: new Date().toISOString(),
          },
          false
        ).catch(() => undefined);
        notify('error', `Agent 2 error (${job.title}): ${msg}`);
        return null;
      } finally {
        setProcessingJobIds((prev) => {
          const next = new Set(prev);
          next.delete(job.id);
          return next;
        });
      }
    },
    [user, settings, todayTokensUsed, articles, jobs, notify]
  );

  const runPipelineForJobs = useCallback(
    async (targetJobs: Job[]) => {
      if (targetJobs.length === 0) return;
      setBatchProgress({
        active: true,
        current: 0,
        total: targetJobs.length,
        label: 'Starting two-agent AI pipeline...',
      });

      for (let i = 0; i < targetJobs.length; i++) {
        if (pausedRef.current) {
          notify('info', `Batch paused after ${i} of ${targetJobs.length} openings.`);
          break;
        }
        const job = targetJobs[i];
        let currentJob: Job | null = job;

        const needsResearch =
          job.workflow_status === 'queued' ||
          (job.workflow_status === 'failed' && !job.full_jd && !job.summary);

        if (needsResearch) {
          setBatchProgress({
            active: true,
            current: i + 1,
            total: targetJobs.length,
            label: `Agent 1 researching: ${job.company_name} — ${job.title}`,
          });
          currentJob = await runAgent1ForJob(job);
        }

        if (currentJob && !pausedRef.current) {
          setBatchProgress({
            active: true,
            current: i + 1,
            total: targetJobs.length,
            label: `Agent 2 drafting article: ${currentJob.company_name} — ${currentJob.title}`,
          });
          await runAgent2ForJob(currentJob);
        }

        if (i < targetJobs.length - 1 && !pausedRef.current) {
          await new Promise((r) => setTimeout(r, 400));
        }
      }

      setBatchProgress({ active: false, current: 0, total: 0, label: '' });
      await refreshAll();
    },
    [runAgent1ForJob, runAgent2ForJob, refreshAll, notify]
  );

  return (
    <AdminWorkspaceContext.Provider
      value={{
        jobs,
        articles,
        companies,
        categories,
        submissions,
        agentTasks,
        aiUsage,
        auditLogs,
        settings,
        admins,
        loading,
        activeModule,
        selectedJobId,
        processingJobIds,
        batchProgress,
        toast,
        todayTokensUsed,
        setActiveModule,
        setSelectedJobId,
        openJobInModule,
        notify,
        refreshAll,
        seedCatalog,
        runAgent1ForJob,
        runAgent2ForJob,
        runPipelineForJobs,
        toggleQueuePause,
      }}
    >
      {children}
    </AdminWorkspaceContext.Provider>
  );
}

export function useAdminWorkspace(): AdminWorkspaceValue {
  const ctx = useContext(AdminWorkspaceContext);
  if (!ctx) throw new Error('useAdminWorkspace must be used inside AdminWorkspaceProvider');
  return ctx;
}
