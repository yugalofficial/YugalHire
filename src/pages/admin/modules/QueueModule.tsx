import { Pause, Play, RefreshCw } from 'lucide-react';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';

export function QueueModule() {
  const {
    jobs,
    agentTasks,
    settings,
    processingJobIds,
    batchProgress,
    runAgent1ForJob,
    runAgent2ForJob,
    runPipelineForJobs,
    toggleQueuePause,
    openJobInModule,
  } = useAdminWorkspace();

  const pendingJobs = jobs.filter((j) =>
    ['queued', 'researched', 'failed'].includes(j.workflow_status)
  );

  const getLatestTask = (jobId: string, agentType: 'agent_1_researcher' | 'agent_2_writer') => {
    const matches = agentTasks.filter((t) => t.job_id === jobId && t.agent_type === agentType);
    return matches[0] || null;
  };

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-display font-bold text-[#0B1F3A]">
            Two-Agent AI Processing Queue
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Agent 1 inspects official URLs &amp; extracts structured JDs. Agent 2 writes semantic HTML articles strictly for approval — never auto-published.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void toggleQueuePause()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              settings.queue_paused
                ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {settings.queue_paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {settings.queue_paused ? 'Resume Queue' : 'Pause Queue'}
          </button>

          <button
            type="button"
            disabled={settings.queue_paused || batchProgress.active || pendingJobs.length === 0}
            onClick={() => void runPipelineForJobs(pendingJobs)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0D9488] disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            Process All Pending ({pendingJobs.length})
          </button>
        </div>
      </div>

      {/* Live Batch Progress Bar */}
      {batchProgress.active && (
        <div className="bg-[#0B1F3A] text-white rounded-xl p-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">{batchProgress.label}</span>
            <span className="tabular-nums font-mono">
              {batchProgress.current} / {batchProgress.total}
            </span>
          </div>
          <div className="mt-3 h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0D9488] transition-all"
              style={{
                width: `${Math.round((batchProgress.current / Math.max(1, batchProgress.total)) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Queue Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Opening &amp; Batch</th>
                <th className="py-3 px-4 font-semibold">Agent 1 (Researcher)</th>
                <th className="py-3 px-4 font-semibold">Agent 2 (Writer)</th>
                <th className="py-3 px-4 font-semibold">Workflow State</th>
                <th className="py-3 px-4 font-semibold text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((job) => {
                const t1 = getLatestTask(job.id, 'agent_1_researcher');
                const t2 = getLatestTask(job.id, 'agent_2_writer');
                const busy = processingJobIds.has(job.id);
                return (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0B1F3A]">{job.title}</div>
                      <div className="text-slate-500 mt-0.5">
                        {job.company_name}
                        {job.batch_id ? ` · Batch ${job.batch_id.slice(-6)}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold capitalize text-slate-800">
                        {t1 ? t1.status : job.workflow_status === 'published' ? 'completed' : 'queued'}
                      </div>
                      {t1 && (
                        <div className="text-slate-500 tabular-nums mt-0.5">
                          {(t1.input_tokens + t1.output_tokens).toLocaleString()} tok
                          {t1.error ? ` · Error: ${t1.error.slice(0, 60)}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold capitalize text-slate-800">
                        {t2 ? t2.status : job.workflow_status === 'published' ? 'completed' : 'pending'}
                      </div>
                      {t2 && (
                        <div className="text-slate-500 tabular-nums mt-0.5">
                          {(t2.input_tokens + t2.output_tokens).toLocaleString()} tok
                          {t2.error ? ` · Error: ${t2.error.slice(0, 60)}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-semibold capitalize ${
                          job.workflow_status === 'published'
                            ? 'text-[#0F766E]'
                            : job.workflow_status === 'failed'
                            ? 'text-red-700'
                            : job.workflow_status === 'pending_approval'
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }`}
                      >
                        {busy ? 'processing...' : job.workflow_status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy || settings.queue_paused}
                          onClick={() => void runAgent1ForJob(job, job.workflow_status === 'failed')}
                          className="px-2.5 py-1 border border-slate-200 rounded font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                        >
                          {job.workflow_status === 'failed' ? (
                            <span className="inline-flex items-center gap-1">
                              <RefreshCw className="w-3 h-3" /> Retry A1
                            </span>
                          ) : (
                            'Run Agent 1'
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busy || settings.queue_paused}
                          onClick={() => void runAgent2ForJob(job)}
                          className="px-2.5 py-1 border border-slate-200 rounded font-semibold text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                        >
                          Run Agent 2
                        </button>
                        <button
                          type="button"
                          onClick={() => openJobInModule(job.id, 'research')}
                          className="text-[#0F766E] font-semibold hover:underline whitespace-nowrap"
                        >
                          Review
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {jobs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Queue is empty. Add openings in the Add Jobs module to start AI processing.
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
