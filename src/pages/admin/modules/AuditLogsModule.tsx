import { useMemo, useState } from 'react';
import { Download, Search, ShieldCheck } from 'lucide-react';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { exportRowsToCsv } from '../../../utils/deterministic';

function formatAuditTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  }
  if (typeof ts === 'object' && ts !== null) {
    const maybeSeconds = (ts as { seconds?: number; toDate?: () => Date });
    if (typeof maybeSeconds.toDate === 'function') {
      return maybeSeconds.toDate().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
    }
    if (typeof maybeSeconds.seconds === 'number') {
      return new Date(maybeSeconds.seconds * 1000).toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    }
  }
  return 'Recorded';
}

function summarizeMetadata(meta?: Record<string, unknown>): string {
  if (!meta || Object.keys(meta).length === 0) return '—';
  return Object.entries(meta)
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ');
}

export function AuditLogsModule() {
  const { auditLogs } = useAdminWorkspace();
  const [query, setQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [resourceFilter, setResourceFilter] = useState('all');

  const distinctActions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.action).filter(Boolean))).sort(),
    [auditLogs]
  );

  const distinctResources = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.resource_type).filter(Boolean))).sort(),
    [auditLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      if (resourceFilter !== 'all' && log.resource_type !== resourceFilter) return false;
      if (q) {
        const hay = `${log.admin_email} ${log.action} ${log.resource_type} ${log.resource_id} ${summarizeMetadata(
          log.metadata
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, query, actionFilter, resourceFilter]);

  const handleExportCsv = () => {
    const rows = filteredLogs.map((l) => ({
      timestamp: formatAuditTimestamp(l.timestamp),
      admin_email: l.admin_email,
      action: l.action,
      resource_type: l.resource_type,
      resource_id: l.resource_id,
      details: summarizeMetadata(l.metadata),
    }));
    exportRowsToCsv('yugalhire-audit-logs.csv', rows);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0B1F3A] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0B1F3A]">Immutable Editorial &amp; Publishing Audit Trail</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Every submission, AI pipeline run, bulk approval, rejection, unpublish, and settings change is permanently logged per individual record. Logs are append-only in Firestore security rules.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredLogs.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 shrink-0"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by admin email, action, job ID, or metadata..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          aria-label="Filter by action"
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
        >
          <option value="all">All actions ({auditLogs.length})</option>
          {distinctActions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <select
          value={resourceFilter}
          onChange={(e) => setResourceFilter(e.target.value)}
          aria-label="Filter by resource type"
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
        >
          <option value="all">All resources</option>
          {distinctResources.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {/* Log Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No audit events match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Administrator</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Resource</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap tabular-nums">
                      {formatAuditTimestamp(log.timestamp)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                      {log.admin_email || log.admin_id}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-mono text-[11px] font-semibold text-[#0B1F3A] bg-slate-100 px-2 py-0.5 rounded">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      <span className="font-semibold text-slate-700">{log.resource_type}</span>
                      {' · '}
                      <span className="font-mono text-[11px] text-slate-500">{log.resource_id}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-md truncate" title={summarizeMetadata(log.metadata)}>
                      {summarizeMetadata(log.metadata)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
