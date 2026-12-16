import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Globe, RotateCcw, Send } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { usePublicData } from '../../../context/PublicDataContext';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { checkOfficialLink, publishToBloggerAdapter } from '../../../services/aiClient';
import { saveArticleRecord, updatePublishedOpeningStatus } from '../../../services/firestoreService';
import type { ActiveStatus, Job } from '../../../types/yugalhire';
import { exportJobsToCsv, formatReadableDate } from '../../../utils/deterministic';

export function PublishedContentModule() {
  const { user } = useAuth();
  const { refreshPublicData } = usePublicData();
  const { jobs, articles, settings, openJobInModule, refreshAll, notify } = useAdminWorkspace();

  const [filter, setFilter] = useState<'all' | 'active' | 'closing_soon' | 'expired'>('all');
  const [search, setSearch] = useState('');
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const publishedJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      if (!j.is_published) return false;
      if (filter === 'active' && j.active_status !== 'active') return false;
      if (filter === 'closing_soon' && j.active_status !== 'closing_soon') return false;
      if (filter === 'expired' && j.active_status !== 'expired' && j.active_status !== 'closed') return false;
      if (q && !`${j.company_name} ${j.title} ${j.location}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [jobs, filter, search]);

  const handleStatusChange = async (
    job: Job,
    nextStatus: ActiveStatus,
    isPublished: boolean,
    actionLabel: string
  ) => {
    if (!user) return;
    try {
      const art = articles.find((a) => a.job_id === job.id) || null;
      await updatePublishedOpeningStatus({
        job,
        article: art,
        activeStatus: nextStatus,
        isPublished,
        adminId: user.uid,
        adminEmail: user.email || '',
        actionLabel,
      });
      notify('success', `Updated "${job.title}" (${actionLabel.replace(/_/g, ' ')}).`);
      await Promise.all([refreshAll(), refreshPublicData()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleCheckExpiryLink = async (job: Job) => {
    setCheckingId(job.id);
    try {
      const res = await checkOfficialLink(job.apply_url);
      if (res.status === 'confirmed_expired') {
        notify('error', `Confirmed expired signal on "${job.title}": ${res.note}`);
      } else if (res.status === 'reachable') {
        notify('success', `Official link verified reachable (HTTP ${res.httpStatus}) for "${job.title}".`);
      } else {
        notify('info', `Link check inconclusive (not automatically expired): ${res.note}`);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Link check failed.');
    } finally {
      setCheckingId(null);
    }
  };

  const handleMirrorBlogger = async (job: Job) => {
    if (!user) return;
    const art = articles.find((a) => a.job_id === job.id);
    if (!art) return;
    try {
      const res = await publishToBloggerAdapter({
        title: art.title,
        html_content: art.html_content,
        tags: art.tags || [],
        blog_id: settings.blogger_blog_id,
        existing_post_id: art.blogger_post_id || undefined,
        publish_live: false,
      });
      await saveArticleRecord(
        { ...art, blogger_post_id: res.blogger_post_id, blogger_url: res.blogger_url },
        false,
        user.uid,
        user.email || '',
        'sync_blogger_draft'
      );
      await refreshAll();
      notify('success', `Synced "${job.title}" to Blogger (Post ID: ${res.blogger_post_id}).`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Blogger sync failed.');
    }
  };

  const handleCsvExport = () => {
    const csv = exportJobsToCsv(publishedJobs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yugalhire-published-jobs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter published openings..."
            className="w-60 px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
          />
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'All Published' },
                { id: 'active', label: 'Active' },
                { id: 'closing_soon', label: 'Closing Soon' },
                { id: 'expired', label: 'Expired' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded ${
                  filter === f.id ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCsvExport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV ({publishedJobs.length})
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Published Opening</th>
                <th className="py-3 px-4 font-semibold">Original Date</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Live URL</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {publishedJobs.map((job) => {
                const isExpired = job.active_status === 'expired' || job.active_status === 'closed';
                return (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0B1F3A]">{job.title}</div>
                      <div className="text-slate-500">
                        {job.company_name} · {job.location}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums text-slate-600">
                      {formatReadableDate(job.original_posted_at)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-semibold capitalize ${
                          job.active_status === 'active'
                            ? 'text-[#0F766E]'
                            : job.active_status === 'closing_soon'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {job.active_status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/jobs/${job.slug}`}
                        className="inline-flex items-center gap-1 text-[#0F766E] font-medium hover:underline"
                      >
                        /jobs/{job.slug.slice(0, 26)}... <ExternalLink className="w-3 h-3" />
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openJobInModule(job.id, 'editor')}
                          className="text-slate-700 font-semibold hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={checkingId === job.id}
                          onClick={() => void handleCheckExpiryLink(job)}
                          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0B1F3A]"
                          title="Verify official link health"
                        >
                          <Globe className="w-3.5 h-3.5" />
                        </button>
                        {isExpired ? (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(job, 'active', true, 'restore_opening')}
                            className="inline-flex items-center gap-1 text-[#0F766E] font-semibold hover:underline"
                          >
                            <RotateCcw className="w-3 h-3" /> Restore
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatusChange(
                                  job,
                                  job.active_status === 'closing_soon' ? 'active' : 'closing_soon',
                                  true,
                                  'toggle_closing_soon'
                                )
                              }
                              className="text-amber-700 font-semibold hover:underline"
                            >
                              {job.active_status === 'closing_soon' ? 'Mark Active' : 'Closing Soon'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleStatusChange(job, 'expired', true, 'mark_expired')}
                              className="text-slate-600 font-semibold hover:underline"
                            >
                              Expire
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(job, job.active_status, false, 'unpublish_opening')}
                          className="text-red-600 font-semibold hover:underline"
                        >
                          Unpublish
                        </button>
                        {settings.blogger_enabled && (
                          <button
                            type="button"
                            onClick={() => void handleMirrorBlogger(job)}
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0B1F3A]"
                            title="Sync draft to Blogger API v3"
                          >
                            <Send className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {publishedJobs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No published openings match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
