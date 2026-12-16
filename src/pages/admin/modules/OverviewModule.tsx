import { useMemo } from 'react';
import { ArrowRight, Database, PlayCircle, PlusCircle } from 'lucide-react';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { formatReadableDate } from '../../../utils/deterministic';

export function OverviewModule() {
  const {
    jobs,
    articles,
    agentTasks,
    aiUsage,
    settings,
    todayTokensUsed,
    loading,
    setActiveModule,
    openJobInModule,
    seedCatalog,
  } = useAdminWorkspace();

  const metrics = useMemo(() => {
    const totalReceived = jobs.length;
    const processing = jobs.filter(
      (j) => j.workflow_status === 'researching' || j.workflow_status === 'writing'
    ).length;
    const extracted = jobs.filter(
      (j) => !['queued', 'researching', 'failed'].includes(j.workflow_status)
    ).length;
    const articlesGenerated = articles.length;
    const pendingApproval = jobs.filter((j) => j.workflow_status === 'pending_approval').length;
    const published = jobs.filter((j) => j.is_published).length;
    const active = jobs.filter(
      (j) => j.is_published && (j.active_status === 'active' || j.active_status === 'closing_soon')
    ).length;
    const expired = jobs.filter(
      (j) => j.active_status === 'expired' || j.active_status === 'closed'
    ).length;
    const failedTasks = agentTasks.filter((t) => t.status === 'failed').length;
    return {
      totalReceived,
      processing,
      extracted,
      articlesGenerated,
      pendingApproval,
      published,
      active,
      expired,
      failedTasks,
    };
  }, [jobs, articles, agentTasks]);

  // Real data visualization 1: Company-wise distribution
  const companyDist = useMemo(() => {
    const counts = new Map<string, number>();
    jobs.forEach((j) => {
      counts.set(j.company_name, (counts.get(j.company_name) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [jobs]);

  // Real data visualization 2: Category-wise distribution
  const categoryDist = useMemo(() => {
    const counts = new Map<string, number>();
    jobs.forEach((j) => {
      const cat = j.category || 'Uncategorized';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [jobs]);

  // Real data visualization 3: Date-wise intake & published volume
  const dailyTimeline = useMemo(() => {
    const map = new Map<string, { total: number; published: number }>();
    jobs.forEach((j) => {
      const d = (j.original_posted_at || j.received_at || '').slice(0, 10);
      if (!d) return;
      const cur = map.get(d) || { total: 0, published: 0 };
      cur.total += 1;
      if (j.is_published) cur.published += 1;
      map.set(d, cur);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-7);
  }, [jobs]);

  const maxDaily = Math.max(1, ...dailyTimeline.map(([, v]) => v.total));
  const maxComp = Math.max(1, ...companyDist.map(([, v]) => v));
  const maxCat = Math.max(1, ...categoryDist.map(([, v]) => v));

  const agentTokenTotals = useMemo(() => {
    let a1 = 0;
    let a2 = 0;
    aiUsage.forEach((u) => {
      const sum = (u.input_tokens || 0) + (u.output_tokens || 0);
      if (u.agent_type === 'agent_1_researcher') a1 += sum;
      else a2 += sum;
    });
    return { a1, a2 };
  }, [aiUsage]);

  const budgetPct = Math.min(
    100,
    Math.round((todayTokensUsed / Math.max(1, settings.daily_token_budget)) * 100)
  );

  const kpiCards = [
    { label: 'Total Submitted', value: metrics.totalReceived, accent: 'text-[#101828]' },
    { label: 'Processing Now', value: metrics.processing, accent: 'text-[#101828]' },
    { label: 'Extracted (Agent 1)', value: metrics.extracted, accent: 'text-[#101828]' },
    { label: 'Article Drafts', value: metrics.articlesGenerated, accent: 'text-[#101828]' },
    { label: 'Pending Approval', value: metrics.pendingApproval, accent: 'text-amber-700' },
    { label: 'Published Active', value: metrics.active, accent: 'text-[#0B7A66]' },
    { label: 'Expired / Closed', value: metrics.expired, accent: 'text-[#667085]' },
    {
      label: 'Failed Tasks',
      value: metrics.failedTasks,
      accent: metrics.failedTasks > 0 ? 'text-red-700' : 'text-[#667085]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* First-Run Firestore Initialization Prompt */}
      {!loading && jobs.length === 0 && (
        <div className="bg-white border border-[#13B89A]/40 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-bold text-[#101828]">
              Initialize Your YugalHire Firestore Catalog
            </h2>
            <p className="mt-1 text-sm text-[#475467] max-w-2xl">
              Your Firestore database is ready. Populate the starter catalog (Genpact, American Express, Deloitte, Google, Microsoft, Amazon, ISRO) or jump to Submissions &amp; Import to run a live batch.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void seedCatalog()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#0B7A66] rounded-lg hover:bg-[#0E967D] whitespace-nowrap"
            >
              <Database className="w-4 h-4" /> Initialize Sample Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('add-jobs')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#101828] border border-[#D0D5DD] rounded-lg hover:bg-[#F7F9FC] whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" /> Add Jobs
            </button>
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div key={card.label} className="bg-white border border-[#E4E7EC] rounded-xl p-5">
            <div className="text-xs font-medium text-[#667085]">{card.label}</div>
            <div className={`mt-2 text-2xl sm:text-3xl font-display font-bold tabular-nums ${card.accent}`}>
              {loading ? '—' : card.value.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      {/* Real-Data Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Activity Bar Chart */}
        <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-display font-bold text-[#101828]">
                Announcement &amp; Publication Volume
              </h2>
              <p className="text-xs text-[#667085] mt-0.5">
                Total received vs published by original posting date
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#667085] shrink-0">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#101828]" /> Total
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#13B89A]" /> Published
              </span>
            </div>
          </div>

          {dailyTimeline.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#667085]">
              Submit or initialize openings to populate activity trends.
            </div>
          ) : (
            <div className="mt-6 grid grid-flow-col auto-cols-fr gap-3 items-end h-44 pt-4">
              {dailyTimeline.map(([dateStr, vals]) => {
                const totalH = Math.max(8, Math.round((vals.total / maxDaily) * 100));
                const pubH = vals.published > 0 ? Math.max(8, Math.round((vals.published / maxDaily) * 100)) : 0;
                return (
                  <div key={dateStr} className="flex flex-col items-center h-full justify-end gap-2">
                    <div className="w-full flex items-end justify-center gap-1 h-32">
                      <div
                        className="w-3.5 sm:w-4 bg-[#101828] rounded-t"
                        style={{ height: `${totalH}%` }}
                        title={`${dateStr}: ${vals.total} total`}
                      />
                      <div
                        className="w-3.5 sm:w-4 bg-[#13B89A] rounded-t"
                        style={{ height: `${pubH}%` }}
                        title={`${dateStr}: ${vals.published} published`}
                      />
                    </div>
                    <span className="text-[10px] text-[#667085] tabular-nums truncate max-w-full">
                      {dateStr.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Company-Wise Distribution */}
        <div className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-xl p-6">
          <h2 className="text-sm font-display font-bold text-[#101828]">
            Company-Wise Distribution
          </h2>
          <p className="text-xs text-[#667085] mt-0.5">Openings per organization in Firestore</p>

          <div className="mt-5 space-y-3">
            {companyDist.length === 0 ? (
              <p className="text-xs text-[#667085] py-8 text-center">No company records yet.</p>
            ) : (
              companyDist.map(([name, count]) => (
                <div key={name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#344054] truncate pr-2">{name}</span>
                    <span className="font-semibold text-[#101828] tabular-nums">{count}</span>
                  </div>
                  <div className="h-2 bg-[#F2F5FA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#101828] rounded-full"
                      style={{ width: `${Math.round((count / maxComp) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Category-Wise Distribution */}
        <div className="lg:col-span-3 bg-white border border-[#E4E7EC] rounded-xl p-6">
          <h2 className="text-sm font-display font-bold text-[#101828]">
            Category Breakdown
          </h2>
          <p className="text-xs text-[#667085] mt-0.5">Active &amp; draft tracks</p>

          <div className="mt-5 space-y-3">
            {categoryDist.length === 0 ? (
              <p className="text-xs text-[#667085] py-8 text-center">No categories yet.</p>
            ) : (
              categoryDist.map(([cat, count]) => (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#344054] truncate pr-2">{cat}</span>
                    <span className="font-semibold text-[#0B7A66] tabular-nums">{count}</span>
                  </div>
                  <div className="h-2 bg-[#F2F5FA] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#13B89A] rounded-full"
                      style={{ width: `${Math.round((count / maxCat) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Daily AI Token Consumption Bar */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-display font-bold text-[#101828]">
              AI Token Consumption ({settings.active_provider.toUpperCase()} · {settings.agent_1_model})
            </h2>
            <p className="mt-0.5 text-xs text-[#667085] tabular-nums">
              Agent 1 Research total: {agentTokenTotals.a1.toLocaleString()} tokens · Agent 2 Writer total:{' '}
              {agentTokenTotals.a2.toLocaleString()} tokens
            </p>
          </div>
          <div className="text-left sm:text-right tabular-nums">
            <span className="text-lg font-display font-bold text-[#101828]">
              {todayTokensUsed.toLocaleString()}
            </span>
            <span className="text-xs text-[#667085]">
              {' '}
              / {settings.daily_token_budget.toLocaleString()} daily tokens ({budgetPct}%)
            </span>
          </div>
        </div>
        <div className="mt-4 h-2.5 bg-[#F2F5FA] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all ${
              budgetPct >= 90 ? 'bg-red-600' : budgetPct >= 70 ? 'bg-amber-600' : 'bg-[#13B89A]'
            }`}
            style={{ width: `${budgetPct}%` }}
          />
        </div>
      </div>

      {/* Recent Pipeline Records & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between">
            <h2 className="text-sm font-display font-bold text-[#101828]">Recent Pipeline Records</h2>
            <button
              type="button"
              onClick={() => setActiveModule('queue')}
              className="text-xs font-semibold text-[#0B7A66] hover:underline"
            >
              Open Queue →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F9FC] border-b border-[#E4E7EC] text-[#667085]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Opening</th>
                  <th className="py-3 px-4 font-semibold">Posted</th>
                  <th className="py-3 px-4 font-semibold">Workflow</th>
                  <th className="py-3 px-4 font-semibold">Verification</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F5FA]">
                {jobs.slice(0, 8).map((job) => (
                  <tr key={job.id} className="hover:bg-[#F7F9FC]">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#101828]">{job.title}</div>
                      <div className="text-[#667085]">{job.company_name} · {job.job_type}</div>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#475467] whitespace-nowrap">
                      {formatReadableDate(job.original_posted_at)}
                    </td>
                    <td className="py-3 px-4 capitalize font-medium text-[#344054] whitespace-nowrap">
                      {job.workflow_status.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 px-4 capitalize text-[#667085] whitespace-nowrap">
                      {job.verification_status.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          openJobInModule(
                            job.id,
                            job.workflow_status === 'pending_approval' ? 'approvals' : 'research'
                          )
                        }
                        className="font-semibold text-[#0B7A66] hover:underline whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
                {jobs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#667085]">
                      No job records yet. Submit a batch or initialize the sample catalog.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-display font-bold text-[#101828]">Workflow Shortcuts</h2>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setActiveModule('add-jobs')}
              className="w-full p-3.5 text-left border border-[#E4E7EC] rounded-lg hover:border-[#D0D5DD] hover:bg-[#F7F9FC] transition-colors flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-semibold text-[#101828]">Submit WhatsApp / URL / CSV</div>
                <div className="text-xs text-[#667085] mt-0.5">Parse, deduplicate &amp; queue batch</div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#667085]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('approvals')}
              className="w-full p-3.5 text-left border border-[#E4E7EC] rounded-lg hover:border-[#D0D5DD] hover:bg-[#F7F9FC] transition-colors flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-semibold text-[#101828]">Review Approval Center</div>
                <div className="text-xs text-[#667085] mt-0.5 tabular-nums">
                  {metrics.pendingApproval} awaiting approval
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#667085]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('queue')}
              className="w-full p-3.5 text-left border border-[#E4E7EC] rounded-lg hover:border-[#D0D5DD] hover:bg-[#F7F9FC] transition-colors flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-semibold text-[#101828]">Manage Two-Agent AI Queue</div>
                <div className="text-xs text-[#667085] mt-0.5">Run, pause, or retry Agent 1 &amp; 2</div>
              </div>
              <PlayCircle className="w-4 h-4 text-[#0B7A66]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
