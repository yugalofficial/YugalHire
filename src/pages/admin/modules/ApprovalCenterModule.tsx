import { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { CheckCircle2, Edit3, Eye, Sparkles, XCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { usePublicData } from '../../../context/PublicDataContext';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { publishToBloggerAdapter } from '../../../services/aiClient';
import { approveAndPublishOpening, rejectOpening } from '../../../services/firestoreService';
import type { Job } from '../../../types/yugalhire';
import { validateJobAndArticle } from '../../../utils/deterministic';

interface ConfirmActionState {
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
}

export function ApprovalCenterModule() {
  const { user } = useAuth();
  const { refreshPublicData } = usePublicData();
  const {
    jobs,
    articles,
    settings,
    openJobInModule,
    runAgent2ForJob,
    refreshAll,
    notify,
  } = useAdminWorkspace();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rejectReason, setRejectReason] = useState('Incomplete or unverifiable official source');
  const [mirrorBlogger, setMirrorBlogger] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmActionState | null>(null);

  const pendingQueue = useMemo(
    () =>
      jobs.filter(
        (j) =>
          !j.is_published &&
          j.workflow_status !== 'rejected' &&
          (j.workflow_status === 'pending_approval' ||
            j.workflow_status === 'researched' ||
            j.workflow_status === 'approved')
      ),
    [jobs]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const approveSingle = async (job: Job) => {
    if (!user) return;
    const article = articles.find((a) => a.job_id === job.id);
    if (!article) {
      notify('error', `Generate an Agent 2 article before approving "${job.title}".`);
      return;
    }

    let bloggerPostId = article.blogger_post_id || '';
    let bloggerUrl = article.blogger_url || '';

    if (mirrorBlogger && settings.blogger_enabled) {
      try {
        const res = await publishToBloggerAdapter({
          title: article.title,
          html_content: article.html_content,
          tags: article.tags || [],
          blog_id: settings.blogger_blog_id,
          existing_post_id: article.blogger_post_id || undefined,
          publish_live: false,
        });
        bloggerPostId = res.blogger_post_id;
        bloggerUrl = res.blogger_url;
      } catch (err) {
        notify(
          'info',
          `Published to YugalHire; Blogger mirror skipped (${err instanceof Error ? err.message : 'not configured'}).`
        );
      }
    }

    await approveAndPublishOpening({
      job,
      article,
      adminId: user.uid,
      adminEmail: user.email || '',
      bloggerPostId,
      bloggerUrl,
    });
  };

  const handleApproveOne = async (job: Job) => {
    setBusy(true);
    try {
      await approveSingle(job);
      notify('success', `Approved and published "${job.title}" to YugalHire.`);
      await Promise.all([refreshAll(), refreshPublicData()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRejectOne = async (job: Job) => {
    if (!user) return;
    setBusy(true);
    try {
      const article = articles.find((a) => a.job_id === job.id) || null;
      await rejectOpening({
        job,
        article,
        reason: rejectReason.trim() || 'Rejected during editorial review',
        adminId: user.uid,
        adminEmail: user.email || '',
      });
      notify('info', `Rejected "${job.title}" and recorded audit log.`);
      await refreshAll();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Rejection failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkApprove = async () => {
    if (selectedIds.size === 0) return;
    setBusy(true);
    let approved = 0;
    try {
      for (const id of Array.from(selectedIds)) {
        const job = pendingQueue.find((j) => j.id === id);
        if (!job) continue;
        const art = articles.find((a) => a.job_id === job.id);
        if (!art) continue;
        await approveSingle(job);
        approved++;
      }
      setSelectedIds(new Set());
      notify('success', `Bulk approved ${approved} opening(s) with individual audit records.`);
      await Promise.all([refreshAll(), refreshPublicData()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Bulk approval encountered an error.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkReject = async () => {
    if (!user || selectedIds.size === 0) return;
    setBusy(true);
    let rejected = 0;
    try {
      for (const id of Array.from(selectedIds)) {
        const job = pendingQueue.find((j) => j.id === id);
        if (!job) continue;
        const art = articles.find((a) => a.job_id === job.id) || null;
        await rejectOpening({
          job,
          article: art,
          reason: rejectReason.trim() || 'Bulk rejected by admin',
          adminId: user.uid,
          adminEmail: user.email || '',
        });
        rejected++;
      }
      setSelectedIds(new Set());
      notify('info', `Bulk rejected ${rejected} opening(s) with individual audit records.`);
      await refreshAll();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Bulk rejection failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Bulk Actions */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-display font-bold text-[#101828] tabular-nums">
            Approval Center ({pendingQueue.length} Awaiting Decision)
          </h2>
          <p className="mt-1 text-xs text-[#667085]">
            No AI-generated article publishes automatically. Inspect validation checks and preview HTML before approving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {settings.blogger_enabled && (
            <label className="inline-flex items-center gap-1.5 text-xs text-[#344054]">
              <input
                type="checkbox"
                checked={mirrorBlogger}
                onChange={(e) => setMirrorBlogger(e.target.checked)}
                className="rounded border-[#D0D5DD] accent-[#13B89A]"
              />
              Mirror approved draft to Blogger
            </label>
          )}
          <button
            type="button"
            disabled={busy || selectedIds.size === 0}
            onClick={() =>
              setConfirmState({
                title: `Approve & publish ${selectedIds.size} opening(s)?`,
                description:
                  'Each selected opening will go live on the public YugalHire portal with an individual immutable audit log record.',
                confirmLabel: 'Approve & Publish All',
                tone: 'primary',
                onConfirm: handleBulkApprove,
              })
            }
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B7A66] rounded-lg hover:bg-[#0E967D] disabled:opacity-40"
          >
            Bulk Approve ({selectedIds.size})
          </button>
          <button
            type="button"
            disabled={busy || selectedIds.size === 0}
            onClick={() =>
              setConfirmState({
                title: `Reject ${selectedIds.size} opening(s)?`,
                description: `All selected records will be marked rejected with reason "${rejectReason}" and logged individually.`,
                confirmLabel: 'Confirm Bulk Reject',
                tone: 'danger',
                onConfirm: handleBulkReject,
              })
            }
            className="px-3.5 py-2 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-40"
          >
            Bulk Reject ({selectedIds.size})
          </button>
        </div>
      </div>

      {/* Rejection Reason Note */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <label htmlFor="reject-reason" className="text-xs font-semibold text-[#344054] whitespace-nowrap">
          Default rejection note (stored in audit log):
        </label>
        <input
          id="reject-reason"
          type="text"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          className="flex-1 px-3 py-1.5 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-xs"
        />
      </div>

      {/* Pending Items List */}
      {pendingQueue.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-12 text-center">
          <h3 className="text-base font-display font-bold text-[#101828]">Approval queue is clear</h3>
          <p className="mt-1.5 text-sm text-[#667085]">
            All researched and drafted openings have been reviewed. Submit a new batch in Submissions &amp; Import to continue.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingQueue.map((job) => {
            const art = articles.find((a) => a.job_id === job.id) || null;
            const report = validateJobAndArticle(job, art, jobs);
            const isSelected = selectedIds.has(job.id);
            const expanded = expandedJobId === job.id;
            const showingPreview = previewJobId === job.id;

            return (
              <div key={job.id} className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(job.id)}
                      aria-label={`Select ${job.title}`}
                      className="mt-1 rounded border-[#D0D5DD] accent-[#13B89A]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs text-[#667085]">
                        <span className="font-semibold text-[#101828]">{job.company_name}</span>
                        {' · '}
                        <span>{job.job_type}</span>
                        {' · '}
                        <span className="tabular-nums">Posted {job.original_posted_at}</span>
                        {' · '}
                        <span
                          className={`font-semibold ${
                            report.passed ? 'text-[#0B7A66]' : 'text-amber-700'
                          }`}
                        >
                          Validation {report.score}% ({report.recommendedStatus.replace(/_/g, ' ')})
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-display font-bold text-[#101828]">
                        {job.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#475467] break-all">
                        {job.location} · Apply URL:{' '}
                        <a
                          href={job.apply_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[#0B7A66] underline"
                        >
                          {job.apply_url}
                        </a>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {art && (
                      <button
                        type="button"
                        onClick={() => setPreviewJobId(showingPreview ? null : job.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#344054] border border-[#E4E7EC] rounded-lg hover:bg-[#F7F9FC]"
                      >
                        <Eye className="w-3.5 h-3.5" /> {showingPreview ? 'Hide Preview' : 'Preview'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedJobId(expanded ? null : job.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#344054] border border-[#E4E7EC] rounded-lg hover:bg-[#F7F9FC]"
                    >
                      {expanded ? 'Hide Checklist' : 'Checklist'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openJobInModule(job.id, 'editor')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#344054] border border-[#E4E7EC] rounded-lg hover:bg-[#F7F9FC]"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAgent2ForJob(
                          job,
                          'Improve clarity, ensure all missing fields are labeled Not Specified, and preserve exact official apply link.'
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#344054] border border-[#E4E7EC] rounded-lg hover:bg-[#F7F9FC]"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> AI Revise
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setConfirmState({
                          title: `Reject "${job.title}"?`,
                          description: `This record will be removed from the approval queue with reason "${rejectReason}".`,
                          confirmLabel: 'Confirm Reject',
                          tone: 'danger',
                          onConfirm: () => handleRejectOne(job),
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                    <button
                      type="button"
                      disabled={busy || !art}
                      onClick={() =>
                        setConfirmState({
                          title: `Approve & publish "${job.title}"?`,
                          description:
                            'This opening will become live on the public YugalHire portal and an audit record will be logged under your administrator account.',
                          confirmLabel: 'Approve & Publish',
                          tone: 'primary',
                          onConfirm: () => handleApproveOne(job),
                        })
                      }
                      className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-semibold text-white bg-[#0B7A66] rounded-lg hover:bg-[#0E967D] disabled:opacity-40"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Publish
                    </button>
                  </div>
                </div>

                {/* Inline Sanitized Article Preview */}
                {showingPreview && art && (
                  <div className="mt-4 pt-4 border-t border-[#F2F5FA]">
                    <div className="bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg p-5 max-h-96 overflow-y-auto yugalhire-prose">
                      <div
                        dangerouslySetInnerHTML={{
                          __html: DOMPurify.sanitize(art.html_content, {
                            ALLOWED_TAGS: [
                              'article', 'section', 'header', 'footer', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
                              'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'table', 'thead',
                              'tbody', 'tr', 'th', 'td', 'a', 'span', 'div',
                            ],
                            ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
                          }),
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* 12-Point Validation Breakdown */}
                {expanded && (
                  <div className="mt-4 pt-4 border-t border-[#F2F5FA] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                    {report.checks.map((c) => (
                      <div
                        key={c.key}
                        className={`p-2.5 rounded-lg border ${
                          c.passed
                            ? 'bg-[#F7F9FC] border-[#E4E7EC] text-[#344054]'
                            : c.severity === 'error'
                            ? 'bg-red-50 border-red-200 text-red-800'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <div className="font-semibold">
                          {c.passed ? 'PASS' : c.severity.toUpperCase()} · {c.label}
                        </div>
                        <div className="mt-0.5 text-[11px] opacity-90">{c.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Dialog for High-Impact Actions */}
      {confirmState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={confirmState.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101828]/55"
        >
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-base font-display font-bold text-[#101828]">{confirmState.title}</h3>
            <p className="mt-2 text-xs text-[#475467] leading-relaxed">{confirmState.description}</p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmState(null)}
                className="px-3.5 py-2 text-xs font-semibold text-[#344054] border border-[#D0D5DD] rounded-lg hover:bg-[#F7F9FC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg ${
                  confirmState.tone === 'danger'
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#0B7A66] hover:bg-[#0E967D]'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
