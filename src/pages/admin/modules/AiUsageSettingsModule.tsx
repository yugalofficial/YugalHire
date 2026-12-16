import React, { useEffect, useState } from 'react';
import { Save, UserPlus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { addAdminUser, savePlatformSettings } from '../../../services/firestoreService';
import type { PlatformSettings } from '../../../types/yugalhire';

export function AiUsageSettingsModule() {
  const { user } = useAuth();
  const { aiUsage, agentTasks, settings, admins, todayTokensUsed, refreshAll, notify } =
    useAdminWorkspace();

  const [form, setForm] = useState<PlatformSettings>(settings);
  const [saving, setSaving] = useState(false);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'super_admin' | 'editor' | 'reviewer'>('editor');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await savePlatformSettings(form, user.uid, user.email || '');
      await refreshAll();
      notify('success', 'AI quota budgets, provider configuration, and publishing adapter settings saved.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newAdminUid.trim() || !newAdminEmail.trim()) return;
    try {
      await addAdminUser(
        {
          uid: newAdminUid.trim(),
          email: newAdminEmail.trim().toLowerCase(),
          role: newAdminRole,
          displayName: newAdminEmail.split('@')[0],
        },
        user.uid,
        user.email || ''
      );
      setNewAdminUid('');
      setNewAdminEmail('');
      await refreshAll();
      notify('success', 'Administrator added to Firestore RBAC collection. Also add their email to ADMIN_ALLOWLIST_EMAILS on the server.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to add admin.');
    }
  };

  const failedTasks = agentTasks.filter((t) => t.status === 'failed');

  return (
    <div className="space-y-6">
      {/* Provider & Token Budget Settings */}
      <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-bold text-[#0B1F3A]">
              AI Provider, Quota &amp; Publishing Configuration
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              API credentials remain strictly on the backend server. Today’s usage:{' '}
              <span className="font-semibold tabular-nums text-[#0B1F3A]">
                {todayTokensUsed.toLocaleString()} / {form.daily_token_budget.toLocaleString()} tokens
              </span>
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E] whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>

        { (form.agent_1_model !== 'gemini-3.5-flash-lite' || form.agent_2_model !== 'gemini-3.5-flash-lite') && (
          <div className="p-3.5 rounded-lg bg-[#E9FAF5] border border-[#13B89A]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#101828]">
              <span className="font-semibold">Recommended Free-Tier Setup:</span> Switch both agents to{' '}
              <code className="font-mono font-semibold">gemini-3.5-flash-lite</code> for higher requests-per-minute quota and fast, free-tier processing.
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!user) return;
                const next = {
                  ...form,
                  agent_1_model: 'gemini-3.5-flash-lite',
                  agent_2_model: 'gemini-3.5-flash-lite',
                };
                setForm(next);
                setSaving(true);
                try {
                  await savePlatformSettings(next, user.uid, user.email || '');
                  await refreshAll();
                  notify('success', 'Switched both Agent 1 and Agent 2 to Gemini 3.5 Flash-Lite (Free Tier).');
                } catch (err) {
                  notify('error', err instanceof Error ? err.message : 'Failed to update models.');
                } finally {
                  setSaving(false);
                }
              }}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B7A66] hover:bg-[#0E967D] rounded-lg whitespace-nowrap shrink-0"
            >
              Use Gemini 3.5 Flash-Lite for Both
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700">Active AI Provider</label>
            <select
              value={form.active_provider}
              onChange={(e) => setForm({ ...form, active_provider: e.target.value })}
              className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            >
              <option value="gemini">Google Gemini (Free Tier Default)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">Agent 1 (Researcher) Model</label>
            <select
              value={form.agent_1_model}
              onChange={(e) => setForm({ ...form, agent_1_model: e.target.value })}
              className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            >
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Free Tier — High Quota)</option>
              <option value="gemini-4-hydrogen">gemini-4-hydrogen (Balanced Flash — 5 RPM Free)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">Agent 2 (Writer) Model</label>
            <select
              value={form.agent_2_model}
              onChange={(e) => setForm({ ...form, agent_2_model: e.target.value })}
              className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            >
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Free Tier — High Quota)</option>
              <option value="gemini-4-hydrogen">gemini-4-hydrogen (Balanced Flash — 5 RPM Free)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">Daily Token Budget</label>
            <input
              type="number"
              min={1000}
              step={5000}
              value={form.daily_token_budget}
              onChange={(e) => setForm({ ...form, daily_token_budget: Number(e.target.value) })}
              className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">Per-Job Token Budget</label>
            <input
              type="number"
              min={500}
              step={500}
              value={form.per_job_token_budget}
              onChange={(e) => setForm({ ...form, per_job_token_budget: Number(e.target.value) })}
              className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">Max Retries</label>
              <input
                type="number"
                min={0}
                max={5}
                value={form.max_retries}
                onChange={(e) => setForm({ ...form, max_retries: Number(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Batch Limit</label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.batch_size_limit}
                onChange={(e) => setForm({ ...form, batch_size_limit: Number(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.auto_pause_on_quota}
                onChange={(e) => setForm({ ...form, auto_pause_on_quota: e.target.checked })}
                className="rounded border-slate-300 text-[#0F766E]"
              />
              Automatically pause AI queue when daily token budget is reached
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.blogger_enabled}
                onChange={(e) => setForm({ ...form, blogger_enabled: e.target.checked })}
                className="rounded border-slate-300 text-[#0F766E]"
              />
              Enable optional Blogger API v3 draft mirroring on approval
            </label>
          </div>
          {form.blogger_enabled && (
            <div>
              <label className="text-xs font-semibold text-slate-700">Blogger Blog ID (Token configured in server env)</label>
              <input
                type="text"
                value={form.blogger_blog_id}
                onChange={(e) => setForm({ ...form, blogger_blog_id: e.target.value })}
                placeholder="e.g. 2399953"
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm font-mono"
              />
            </div>
          )}
        </div>
      </form>

      {/* Daily Token Ledger */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-display font-bold text-[#0B1F3A]">Daily AI Token Ledger</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Agent</th>
                <th className="py-3 px-4 font-semibold">Model</th>
                <th className="py-3 px-4 font-semibold text-right">Requests</th>
                <th className="py-3 px-4 font-semibold text-right">Input Tokens</th>
                <th className="py-3 px-4 font-semibold text-right">Output Tokens</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {aiUsage.map((row) => (
                <tr key={row.id}>
                  <td className="py-3 px-4 font-mono">{row.date}</td>
                  <td className="py-3 px-4 capitalize">{row.agent_type.replace(/_/g, ' ')}</td>
                  <td className="py-3 px-4 font-mono">{row.model}</td>
                  <td className="py-3 px-4 text-right">{row.request_count.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right">{row.input_tokens.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right">{row.output_tokens.toLocaleString()}</td>
                </tr>
              ))}
              {aiUsage.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No AI token usage recorded yet. Process a queued opening to see live per-agent metrics.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Error Monitoring + Admin RBAC */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-display font-bold text-[#0B1F3A]">
            Recent Processing Errors ({failedTasks.length})
          </h3>
          {failedTasks.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No failed agent tasks recorded.</p>
          ) : (
            <div className="mt-3 space-y-2.5 max-h-60 overflow-y-auto">
              {failedTasks.slice(0, 10).map((t) => (
                <div key={t.id} className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs">
                  <div className="font-semibold text-red-900">
                    {t.agent_type} · Job {t.job_id}
                  </div>
                  <div className="mt-1 text-red-700 break-words">{t.error}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-display font-bold text-[#0B1F3A]">
            Administrator RBAC Allowlist ({admins.length + 1})
          </h3>
          <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={newAdminUid}
              onChange={(e) => setNewAdminUid(e.target.value)}
              placeholder="Firebase User UID"
              className="px-2.5 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded text-xs"
            />
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="Admin Google Email"
              className="px-2.5 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded text-xs"
            />
            <div className="flex gap-1.5">
              <select
                value={newAdminRole}
                onChange={(e) => setNewAdminRole(e.target.value as 'super_admin' | 'editor' | 'reviewer')}
                className="flex-1 px-2 py-1.5 bg-[#F8FAFC] border border-slate-200 rounded text-xs"
              >
                <option value="editor">Editor</option>
                <option value="reviewer">Reviewer</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <button
                type="submit"
                className="px-2.5 py-1.5 bg-[#0B1F3A] text-white rounded text-xs font-semibold"
                aria-label="Add admin"
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex justify-between">
              <span className="font-semibold text-[#0B1F3A]">yugalofficial63@gmail.com</span>
              <span className="text-[#0F766E] font-semibold">super_admin (bootstrapped)</span>
            </div>
            {admins.map((a) => (
              <div key={a.uid} className="py-2 flex justify-between">
                <span>{a.email}</span>
                <span className="text-slate-600">{a.role}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
