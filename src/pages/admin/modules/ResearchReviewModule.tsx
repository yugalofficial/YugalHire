import { useEffect, useState } from 'react';
import { ExternalLink, Globe, Save, Sparkles } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { checkOfficialLink, type LinkCheckResponse } from '../../../services/aiClient';
import { updateJobRecord } from '../../../services/firestoreService';
import type { Job, JobType, VerificationStatus, WorkMode } from '../../../types/yugalhire';

export function ResearchReviewModule() {
  const { user } = useAuth();
  const {
    jobs,
    selectedJobId,
    setSelectedJobId,
    openJobInModule,
    runAgent1ForJob,
    runAgent2ForJob,
    refreshAll,
    notify,
  } = useAdminWorkspace();

  const activeJob = jobs.find((j) => j.id === selectedJobId) || jobs[0] || null;
  const [form, setForm] = useState<Job | null>(activeJob);
  const [saving, setSaving] = useState(false);
  const [linkResult, setLinkResult] = useState<LinkCheckResponse | null>(null);
  const [checkingLink, setCheckingLink] = useState(false);

  useEffect(() => {
    setForm(activeJob);
    setLinkResult(null);
  }, [activeJob?.id]);

  if (!form) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        No openings available for Research Review yet.
      </div>
    );
  }

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await updateJobRecord(form.id, form, user.uid, user.email || '', 'edit_research_extraction');
      await refreshAll();
      notify('success', 'Structured JD research changes saved.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save research form.');
    } finally {
      setSaving(false);
    }
  };

  const handleLinkCheck = async () => {
    setCheckingLink(true);
    try {
      const res = await checkOfficialLink(form.apply_url);
      setLinkResult(res);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Link check failed.');
    } finally {
      setCheckingLink(false);
    }
  };

  const linesToArray = (v: string) =>
    v
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Job Selector & Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <label htmlFor="research-job-select" className="text-xs font-semibold text-slate-500 block">
            Inspecting Agent 1 Structured Output
          </label>
          <select
            id="research-job-select"
            value={form.id}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="mt-1 w-full max-w-xl px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm font-semibold text-[#0B1F3A]"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.company_name} — {j.title} ({j.workflow_status})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleLinkCheck()}
            disabled={checkingLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Globe className="w-3.5 h-3.5" />
            {checkingLink ? 'Checking URL...' : 'Check Official Link'}
          </button>
          <button
            type="button"
            onClick={() => void runAgent1ForJob(form, true)}
            className="px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Re-Run Agent 1
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E]"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={async () => {
              await handleSave();
              const art = await runAgent2ForJob(form);
              if (art) openJobInModule(form.id, 'editor');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0D9488]"
          >
            <Sparkles className="w-3.5 h-3.5" /> Save &amp; Generate Article
          </button>
        </div>
      </div>

      {/* Link Check Diagnostic Banner */}
      {linkResult && (
        <div
          className={`p-4 rounded-xl border text-xs ${
            linkResult.status === 'reachable'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : linkResult.status === 'confirmed_expired'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <span className="font-semibold uppercase">{linkResult.status.replace(/_/g, ' ')}:</span>{' '}
          {linkResult.note} {linkResult.httpStatus ? `(HTTP ${linkResult.httpStatus})` : ''}
        </div>
      )}

      {/* Field Verification Provenance & Raw Announcement */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700">Job Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Employment Type</label>
              <select
                value={form.job_type}
                onChange={(e) => setForm({ ...form, job_type: e.target.value as JobType })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Internship">Internship</option>
                <option value="Apprenticeship">Apprenticeship</option>
                <option value="Contract">Contract</option>
                <option value="Part-Time">Part-Time</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Work Mode</label>
              <select
                value={form.work_mode}
                onChange={(e) => setForm({ ...form, work_mode: e.target.value as WorkMode })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              >
                <option value="On-Site">On-Site</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote</option>
                <option value="Not Specified">Not Specified</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Verification Status</label>
              <select
                value={form.verification_status}
                onChange={(e) =>
                  setForm({ ...form, verification_status: e.target.value as VerificationStatus })
                }
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              >
                <option value="verified">Verified</option>
                <option value="partially_verified">Partially Verified</option>
                <option value="needs_manual_review">Needs Manual Review</option>
                <option value="source_unavailable">Source Unavailable</option>
                <option value="expired">Expired</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Original Posted Date (YYYY-MM-DD)</label>
              <input
                type="date"
                value={form.original_posted_at}
                onChange={(e) => setForm({ ...form, original_posted_at: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Application Deadline</label>
              <input
                type="text"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                placeholder="YYYY-MM-DD or Not Specified"
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Experience Requirement</label>
              <input
                type="text"
                value={form.experience}
                onChange={(e) => setForm({ ...form, experience: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Graduation Year Requirement</label>
              <input
                type="text"
                value={form.graduation_year}
                onChange={(e) => setForm({ ...form, graduation_year: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Salary (Only if Officially Disclosed)</label>
              <input
                type="text"
                value={form.salary}
                onChange={(e) => setForm({ ...form, salary: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Stipend (If Disclosed)</label>
              <input
                type="text"
                value={form.stipend}
                onChange={(e) => setForm({ ...form, stipend: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Brief Opportunity Summary</label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700">Complete Job Description (Verified Source Only)</label>
            <textarea
              rows={6}
              value={form.full_jd}
              onChange={(e) => setForm({ ...form, full_jd: e.target.value })}
              className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700">Qualifications (one per line)</label>
              <textarea
                rows={4}
                value={(form.qualifications || []).join('\n')}
                onChange={(e) => setForm({ ...form, qualifications: linesToArray(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Skills (one per line)</label>
              <textarea
                rows={4}
                value={(form.skills || []).join('\n')}
                onChange={(e) => setForm({ ...form, skills: linesToArray(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Responsibilities (one per line)</label>
              <textarea
                rows={4}
                value={(form.responsibilities || []).join('\n')}
                onChange={(e) => setForm({ ...form, responsibilities: linesToArray(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Eligibility Criteria (one per line)</label>
              <textarea
                rows={4}
                value={(form.eligibility_criteria || []).join('\n')}
                onChange={(e) => setForm({ ...form, eligibility_criteria: linesToArray(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Selection Process (one per line)</label>
              <textarea
                rows={3}
                value={(form.selection_process || []).join('\n')}
                onChange={(e) => setForm({ ...form, selection_process: linesToArray(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Application Steps (one per line)</label>
              <textarea
                rows={3}
                value={(form.application_steps || []).join('\n')}
                onChange={(e) => setForm({ ...form, application_steps: linesToArray(e.target.value) })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label className="text-xs font-semibold text-slate-700">Direct Official Apply URL (Preserved)</label>
              <input
                type="url"
                value={form.apply_url}
                onChange={(e) => setForm({ ...form, apply_url: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Official Source URL</label>
              <input
                type="url"
                value={form.source_url}
                onChange={(e) => setForm({ ...form, source_url: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
          </div>
        </div>

        {/* Traceability & Provenance Rail */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-xs font-display font-bold text-[#0B1F3A] pb-2.5 border-b border-slate-100">
              Source Traceability
            </h3>
            <dl className="mt-3 space-y-2 text-xs">
              <div>
                <dt className="text-slate-500">Official URL</dt>
                <dd className="mt-0.5">
                  <a
                    href={form.apply_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0F766E] underline break-all inline-flex items-center gap-1"
                  >
                    Open official page <ExternalLink className="w-3 h-3" />
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Intake Received Timestamp</dt>
                <dd className="font-mono text-slate-800">{form.received_at}</dd>
              </div>
              {form.submission_id && (
                <div>
                  <dt className="text-slate-500">Submission ID</dt>
                  <dd className="font-mono text-slate-800">{form.submission_id}</dd>
                </div>
              )}
            </dl>
          </div>

          {form.field_verification && Object.keys(form.field_verification).length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-xs font-display font-bold text-[#0B1F3A] pb-2.5 border-b border-slate-100">
                Agent 1 Field Provenance
              </h3>
              <dl className="mt-3 space-y-2 text-xs">
                {Object.entries(form.field_verification).map(([field, status]) => (
                  <div key={field} className="flex justify-between gap-2">
                    <dt className="text-slate-600 capitalize">{field.replace(/_/g, ' ')}</dt>
                    <dd className="font-semibold text-slate-800">{String(status).replace(/_/g, ' ')}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {form.validation_issues && form.validation_issues.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
              <h3 className="text-xs font-display font-bold text-amber-900">
                Flags &amp; Manual Review Notes
              </h3>
              <ul className="mt-2 list-disc pl-4 space-y-1 text-xs text-amber-800">
                {form.validation_issues.map((issue, idx) => (
                  <li key={idx}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          {form.raw_announcement && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-xs font-display font-bold text-[#0B1F3A] pb-2 border-b border-slate-100">
                Original Raw Announcement
              </h3>
              <pre className="mt-2.5 text-xs font-mono text-slate-600 whitespace-pre-wrap break-words">
                {form.raw_announcement}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
