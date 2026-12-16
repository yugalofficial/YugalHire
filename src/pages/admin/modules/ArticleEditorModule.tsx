import { useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { Code2, Eye, Monitor, Save, Smartphone, Sparkles } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { sanitizeHtmlServer } from '../../../services/aiClient';
import { saveArticleRecord, updateJobRecord } from '../../../services/firestoreService';
import type { Article } from '../../../types/yugalhire';
import { slugify } from '../../../utils/deterministic';

export function ArticleEditorModule() {
  const { user } = useAuth();
  const {
    jobs,
    articles,
    selectedJobId,
    setSelectedJobId,
    runAgent2ForJob,
    openJobInModule,
    refreshAll,
    notify,
  } = useAdminWorkspace();

  const activeJob = jobs.find((j) => j.id === selectedJobId) || jobs[0] || null;
  const activeArticle = activeJob ? articles.find((a) => a.job_id === activeJob.id) || null : null;

  const [draft, setDraft] = useState<Article | null>(activeArticle);
  const [view, setView] = useState<'split' | 'code' | 'preview'>('split');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [revisionNote, setRevisionNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [pendingSwitchJobId, setPendingSwitchJobId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(activeArticle);
  }, [activeArticle?.id, activeJob?.id]);

  const hasUnsavedChanges = useMemo(() => {
    if (!draft || !activeArticle) return false;
    return (
      draft.title !== activeArticle.title ||
      draft.slug !== activeArticle.slug ||
      draft.meta_title !== activeArticle.meta_title ||
      draft.meta_description !== activeArticle.meta_description ||
      draft.html_content !== activeArticle.html_content ||
      (draft.tags || []).join(',') !== (activeArticle.tags || []).join(',')
    );
  }, [draft, activeArticle]);

  const sanitizedPreview = useMemo(() => {
    if (!draft?.html_content) return '';
    return DOMPurify.sanitize(draft.html_content, {
      ALLOWED_TAGS: [
        'article', 'section', 'header', 'footer', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
        'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'table', 'thead',
        'tbody', 'tr', 'th', 'td', 'a', 'span', 'div',
      ],
      ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
    });
  }, [draft?.html_content]);

  if (!activeJob) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center text-sm text-[#667085]">
        No jobs available to edit.
      </div>
    );
  }

  const handleSelectJob = (nextId: string) => {
    if (nextId === activeJob.id) return;
    if (hasUnsavedChanges) {
      setPendingSwitchJobId(nextId);
      return;
    }
    setSelectedJobId(nextId);
  };

  const insertSnippet = (snippet: string) => {
    if (!draft) return;
    setDraft({ ...draft, html_content: `${draft.html_content}\n${snippet}` });
  };

  const handleSave = async () => {
    if (!user || !draft) return;
    setSaving(true);
    try {
      const cleanHtml = await sanitizeHtmlServer(draft.html_content);
      const cleanSlug = slugify(draft.slug || activeJob.slug, 180);
      await saveArticleRecord(
        {
          ...draft,
          slug: cleanSlug,
          html_content: cleanHtml,
        },
        false,
        user.uid,
        user.email || '',
        'edit_article_manual'
      );
      await updateJobRecord(activeJob.id, { slug: cleanSlug });
      await refreshAll();
      notify('success', 'Article sanitized and saved.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save article.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestRevision = async () => {
    if (!revisionNote.trim()) {
      notify('error', 'Enter revision instructions for Agent 2.');
      return;
    }
    const updated = await runAgent2ForJob(activeJob, revisionNote.trim());
    if (updated) {
      setDraft(updated);
      setRevisionNote('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Unsaved Edits Guard Banner */}
      {hasUnsavedChanges && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <span className="font-medium">
            You have unsaved edits in "{draft?.title}". Save before switching articles.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft(activeArticle)}
              className="px-3 py-1.5 font-semibold text-amber-900 border border-amber-300 rounded-lg hover:bg-amber-100"
            >
              Discard changes
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="px-3 py-1.5 font-semibold text-white bg-[#101828] rounded-lg hover:bg-[#172033]"
            >
              {saving ? 'Saving...' : 'Save now'}
            </button>
          </div>
        </div>
      )}

      {/* Selector & Primary Actions */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <label htmlFor="editor-job-select" className="text-xs font-semibold text-[#667085] block">
            Article Editor (Agent 2 Output)
          </label>
          <select
            id="editor-job-select"
            value={activeJob.id}
            onChange={(e) => handleSelectJob(e.target.value)}
            className="mt-1 w-full max-w-xl px-3 py-2 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-sm font-semibold text-[#101828]"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.company_name} — {j.title} ({j.workflow_status})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!draft ? (
            <button
              type="button"
              onClick={async () => {
                const art = await runAgent2ForJob(activeJob);
                if (art) setDraft(art);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7A66] rounded-lg hover:bg-[#0E967D]"
            >
              <Sparkles className="w-3.5 h-3.5" /> Generate Article with Agent 2
            </button>
          ) : (
            <>
              <div className="inline-flex p-1 bg-[#F2F5FA] rounded-lg">
                {(
                  [
                    { id: 'split', label: 'Split' },
                    { id: 'code', label: 'HTML' },
                    { id: 'preview', label: 'Preview' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setView(m.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded ${
                      view === m.id ? 'bg-white text-[#101828] shadow-xs' : 'text-[#667085]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-lg hover:bg-[#172033]"
              >
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Article'}
              </button>
              <button
                type="button"
                onClick={() => openJobInModule(activeJob.id, 'approvals')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B7A66] rounded-lg hover:bg-[#0E967D]"
              >
                Approval Center →
              </button>
            </>
          )}
        </div>
      </div>

      {!draft ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center">
          <p className="text-sm text-[#475467]">
            No Agent 2 article has been drafted yet for <strong>{activeJob.title}</strong>.
          </p>
        </div>
      ) : (
        <>
          {/* SEO Metadata & Source Verification */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#344054]">Article H1 Title</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#344054]">URL Slug (/jobs/...)</label>
              <input
                type="text"
                value={draft.slug}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <label className="font-semibold text-[#344054]">SEO Meta Title</label>
                <span className="text-[#667085] tabular-nums">{draft.meta_title.length}/120</span>
              </div>
              <input
                type="text"
                value={draft.meta_title}
                onChange={(e) => setDraft({ ...draft, meta_title: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#344054]">Tags (comma separated)</label>
              <input
                type="text"
                value={(draft.tags || []).join(', ')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tags: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 w-full px-3 py-2 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <div className="flex justify-between text-xs">
                <label className="font-semibold text-[#344054]">SEO Meta Description</label>
                <span className="text-[#667085] tabular-nums">{draft.meta_description.length}/320</span>
              </div>
              <textarea
                rows={2}
                value={draft.meta_description}
                onChange={(e) => setDraft({ ...draft, meta_description: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-sm"
              />
            </div>
            <div className="md:col-span-2 pt-3 border-t border-[#F2F5FA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475467]">
              <span>
                <strong>Verified Official Apply URL:</strong>{' '}
                <span className="font-mono text-[#0B7A66] break-all">{activeJob.apply_url}</span>
              </span>
              <span>
                Link preserved in HTML:{' '}
                <strong
                  className={
                    draft.html_content.includes(activeJob.apply_url) ? 'text-[#0B7A66]' : 'text-red-600'
                  }
                >
                  {draft.html_content.includes(activeJob.apply_url) ? 'Yes' : 'Missing'}
                </strong>
              </span>
            </div>
          </div>

          {/* HTML Editor + Live Desktop/Mobile Sanitized Preview */}
          <div className={`grid grid-cols-1 ${view === 'split' ? 'lg:grid-cols-2' : ''} gap-6`}>
            {(view === 'split' || view === 'code') && (
              <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 bg-[#F7F9FC] border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101828]">
                    <Code2 className="w-3.5 h-3.5" /> Semantic HTML Editor
                  </span>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        insertSnippet('<section>\n  <h2>Section Heading</h2>\n  <p>Details here.</p>\n</section>')
                      }
                      className="px-2 py-1 border border-[#E4E7EC] bg-white rounded hover:bg-[#F7F9FC]"
                    >
                      + Section
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        insertSnippet('<ul>\n  <li>Requirement 1</li>\n  <li>Requirement 2</li>\n</ul>')
                      }
                      className="px-2 py-1 border border-[#E4E7EC] bg-white rounded hover:bg-[#F7F9FC]"
                    >
                      + List
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        insertSnippet(
                          `<p><a href="${activeJob.apply_url}" target="_blank" rel="noopener noreferrer">Apply on Official Portal</a></p>`
                        )
                      }
                      className="px-2 py-1 border border-[#E4E7EC] bg-white rounded hover:bg-[#F7F9FC]"
                    >
                      + Apply Link
                    </button>
                  </div>
                </div>
                <textarea
                  rows={22}
                  value={draft.html_content}
                  onChange={(e) => setDraft({ ...draft, html_content: e.target.value })}
                  className="w-full flex-1 p-4 text-xs font-mono text-[#172033] focus:outline-none resize-y"
                />
              </div>
            )}

            {(view === 'split' || view === 'preview') && (
              <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 bg-[#F7F9FC] border-b border-[#E4E7EC] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101828]">
                    <Eye className="w-3.5 h-3.5 text-[#0B7A66]" /> Sanitized Preview
                  </span>
                  <div className="inline-flex items-center gap-1 p-0.5 bg-[#E4E7EC]/60 rounded-md">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('desktop')}
                      aria-label="Desktop preview"
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded ${
                        previewDevice === 'desktop' ? 'bg-white text-[#101828]' : 'text-[#667085]'
                      }`}
                    >
                      <Monitor className="w-3 h-3" /> Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('mobile')}
                      aria-label="Mobile preview"
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded ${
                        previewDevice === 'mobile' ? 'bg-white text-[#101828]' : 'text-[#667085]'
                      }`}
                    >
                      <Smartphone className="w-3 h-3" /> Mobile
                    </button>
                  </div>
                </div>
                <div className="p-6 max-h-[600px] overflow-y-auto bg-[#F7F9FC]/60 flex justify-center">
                  <div
                    className={`bg-white border border-[#E4E7EC] rounded-lg p-6 yugalhire-prose transition-all ${
                      previewDevice === 'mobile' ? 'w-[375px] max-w-full' : 'w-full'
                    }`}
                    dangerouslySetInnerHTML={{ __html: sanitizedPreview }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Request AI Revision */}
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
            <h3 className="text-xs font-display font-bold text-[#101828]">
              Request AI Revision (Agent 2)
            </h3>
            <div className="mt-2.5 flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                placeholder="e.g. Highlight graduation year requirements clearly and keep salary labeled Not Specified..."
                className="flex-1 px-3 py-2 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-sm"
              />
              <button
                type="button"
                onClick={() => void handleRequestRevision()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#101828] rounded-lg hover:bg-[#172033] whitespace-nowrap"
              >
                Run AI Revision
              </button>
            </div>
          </div>
        </>
      )}

      {/* Unsaved Changes Confirmation Dialog */}
      {pendingSwitchJobId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Unsaved changes confirmation"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101828]/55"
        >
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-base font-display font-bold text-[#101828]">
              Discard unsaved article edits?
            </h3>
            <p className="mt-2 text-xs text-[#475467] leading-relaxed">
              You have unsaved changes in the current article. Save your changes first or confirm to switch without saving.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingSwitchJobId(null)}
                className="px-3.5 py-2 text-xs font-semibold text-[#344054] border border-[#D0D5DD] rounded-lg hover:bg-[#F7F9FC]"
              >
                Stay &amp; Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingSwitchJobId;
                  setPendingSwitchJobId(null);
                  setSelectedJobId(target);
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800"
              >
                Discard &amp; Switch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
