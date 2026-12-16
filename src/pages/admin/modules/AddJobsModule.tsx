import React, { useState } from 'react';
import { FileSpreadsheet, Link2, MessageSquareText, Play, Plus, Upload } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { SAMPLE_WHATSAPP_ANNOUNCEMENT } from '../../../data/seedData';
import { fetchGoogleSheetCsv } from '../../../services/aiClient';
import { createSubmissionAndQueueJobs } from '../../../services/firestoreService';
import type { InputType, JobType, ParsedIntakeItem } from '../../../types/yugalhire';
import {
  computeDedupeKey,
  inferCategory,
  isSafeHttpUrl,
  makeSafeDocId,
  parseBulkUrls,
  parseCsvToIntakeItems,
  parseWhatsAppAnnouncement,
  todayIsoDate,
} from '../../../utils/deterministic';

export function AddJobsModule() {
  const { user } = useAuth();
  const {
    jobs,
    companies,
    settings,
    notify,
    refreshAll,
    runPipelineForJobs,
    setActiveModule,
  } = useAdminWorkspace();

  const [mode, setMode] = useState<InputType>('whatsapp');
  const [rawText, setRawText] = useState('');
  const [sheetUrl, setSheetUrl] = useState('');
  const [fetchingSheet, setFetchingSheet] = useState(false);
  const [parsedItems, setParsedItems] = useState<ParsedIntakeItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Manual entry state
  const [manual, setManual] = useState({
    company_name: '',
    title: '',
    apply_url: '',
    source_url: '',
    location: 'Bengaluru, India',
    job_type: 'Full-Time' as JobType,
    original_posted_at: todayIsoDate(),
    deadline: 'Not Specified',
    notes: '',
  });

  const handleParse = () => {
    if (mode === 'whatsapp') {
      const items = parseWhatsAppAnnouncement(rawText, jobs);
      setParsedItems(items);
      if (items.length === 0) {
        notify('error', 'No valid official URLs detected in the announcement text.');
      } else {
        notify('info', `Parsed ${items.length} opening(s) deterministically (${items.filter((i) => i.is_duplicate).length} duplicate(s) flagged).`);
      }
    } else if (mode === 'urls') {
      const items = parseBulkUrls(rawText, jobs);
      setParsedItems(items);
      if (items.length === 0) notify('error', 'No valid http/https URLs found.');
    }
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setRawText(text);
      const items = parseCsvToIntakeItems(text, jobs);
      setParsedItems(items);
      if (items.length === 0) {
        notify('error', 'No valid rows with official URLs found in CSV. Include headers: company, title, apply_url.');
      } else {
        notify('success', `Parsed ${items.length} rows from ${file.name}.`);
      }
    };
    reader.readAsText(file);
  };

  const handleFetchGoogleSheet = async () => {
    if (!sheetUrl.trim()) return;
    setFetchingSheet(true);
    try {
      const { csvText } = await fetchGoogleSheetCsv(sheetUrl.trim());
      setRawText(csvText);
      const items = parseCsvToIntakeItems(csvText, jobs);
      setParsedItems(items);
      if (items.length === 0) {
        notify('error', 'Fetched Google Sheet but found no rows with valid URLs.');
      } else {
        notify('success', `Imported ${items.length} opening(s) from Google Sheets.`);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Google Sheets import failed.');
    } finally {
      setFetchingSheet(false);
    }
  };

  const handleAddManualToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manual.company_name.trim() || !manual.title.trim() || !isSafeHttpUrl(manual.apply_url)) {
      notify('error', 'Company name, job title, and a valid https:// apply URL are required.');
      return;
    }
    const sourceUrl = isSafeHttpUrl(manual.source_url) ? manual.source_url : manual.apply_url;
    const dedupeKey = computeDedupeKey(manual.company_name, manual.title, manual.apply_url);
    const isDup = jobs.some((j) => j.dedupe_key === dedupeKey);
    const item: ParsedIntakeItem = {
      tempId: makeSafeDocId('manual'),
      company_name: manual.company_name.trim(),
      title: manual.title.trim(),
      apply_url: manual.apply_url.trim(),
      source_url: sourceUrl.trim(),
      location: manual.location.trim() || 'Not Specified',
      job_type: manual.job_type,
      category: inferCategory(`${manual.title} ${manual.location}`, manual.job_type),
      original_posted_at: manual.original_posted_at || todayIsoDate(),
      deadline: manual.deadline.trim() || 'Not Specified',
      raw_segment: manual.notes.trim() || `${manual.company_name} — ${manual.title} (${manual.apply_url})`,
      dedupe_key: dedupeKey,
      is_duplicate: isDup,
      duplicate_reason: isDup ? 'Already exists in database' : undefined,
    };
    setParsedItems((prev) => [...prev, item]);
    setManual({
      company_name: '',
      title: '',
      apply_url: '',
      source_url: '',
      location: 'Bengaluru, India',
      job_type: 'Full-Time',
      original_posted_at: todayIsoDate(),
      deadline: 'Not Specified',
      notes: '',
    });
  };

  const handleSubmitBatch = async (autoRunAgents: boolean) => {
    if (!user) return;
    const uniqueCount = parsedItems.filter((i) => !i.is_duplicate).length;
    if (uniqueCount === 0) {
      notify('error', 'No unique (non-duplicate) openings to submit.');
      return;
    }
    if (uniqueCount > settings.batch_size_limit) {
      notify('error', `Batch exceeds configured limit of ${settings.batch_size_limit} openings.`);
      return;
    }

    setSubmitting(true);
    try {
      const { createdJobs } = await createSubmissionAndQueueJobs({
        inputType: mode,
        rawMessage: rawText || parsedItems.map((i) => i.raw_segment).join('\n\n'),
        items: parsedItems,
        existingCompanies: companies,
        adminId: user.uid,
        adminEmail: user.email || '',
        model: settings.agent_1_model,
      });

      setParsedItems([]);
      setRawText('');
      await refreshAll();
      notify('success', `Queued ${createdJobs.length} opening(s) cleanly. Moving to AI Processing Queue.`);
      setActiveModule('queue');

      if (autoRunAgents && createdJobs.length > 0) {
        void runPipelineForJobs(createdJobs);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Batch submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const downloadCsvTemplate = () => {
    const csv = [
      'company,title,apply_url,source_url,location,job_type,original_posted_at,deadline,notes',
      'Genpact,Apprentice,https://www.genpact.com/careers,https://www.genpact.com/careers,Gurugram / Hyderabad,Apprenticeship,2026-12-15,Not Specified,Fresh graduates eligible',
      'American Express,Apprentice,https://www.americanexpress.com/en-us/careers/,https://www.americanexpress.com/en-us/careers/,Bengaluru,Apprenticeship,2026-12-15,Not Specified,CS / IT / Engineering degree',
      'Deloitte,Analyst – Applied AI and Data Analytics,https://apply.deloitte.com/careers,https://apply.deloitte.com/careers,Hyderabad / Bengaluru,Full-Time,2026-12-15,Not Specified,B.Tech / M.Tech / MCA',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yugalhire-intake-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const uniqueItems = parsedItems.filter((i) => !i.is_duplicate);

  return (
    <div className="space-y-6">
      {/* Intake Channel Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-base font-display font-bold text-[#0B1F3A]">
              Submit Recruitment Announcements
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Deterministic URL extraction and duplicate detection run before any AI tokens are consumed.
              Max batch size: {settings.batch_size_limit} records.
            </p>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'whatsapp', label: 'WhatsApp Paste', icon: MessageSquareText },
                { id: 'urls', label: 'Direct URLs', icon: Link2 },
                { id: 'csv', label: 'CSV Upload', icon: Upload },
                { id: 'google_sheets', label: 'Google Sheets', icon: FileSpreadsheet },
                { id: 'manual', label: 'Manual Entry', icon: Plus },
              ] as { id: InputType; label: string; icon: React.ComponentType<{ className?: string }> }[]
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === tab.id ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600 hover:text-[#0B1F3A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode 1: WhatsApp Paste */}
        {mode === 'whatsapp' && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="wa-input" className="text-xs font-semibold text-slate-700">
                Paste single or multi-opening WhatsApp announcement
              </label>
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_WHATSAPP_ANNOUNCEMENT)}
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                Load Genpact + American Express + Deloitte sample batch
              </button>
            </div>
            <textarea
              id="wa-input"
              rows={9}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste raw WhatsApp hiring message containing one or more job announcements and official links..."
              className="w-full p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0D9488]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleParse}
                disabled={!rawText.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E] disabled:opacity-40"
              >
                Parse &amp; Deduplicate Announcements
              </button>
            </div>
          </div>
        )}

        {/* Mode 2: Direct URLs */}
        {mode === 'urls' && (
          <div className="mt-5 space-y-4">
            <label htmlFor="urls-input" className="text-xs font-semibold text-slate-700 block">
              Paste one or multiple official career URLs (one per line)
            </label>
            <textarea
              id="urls-input"
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="https://apply.deloitte.com/careers/...\nhttps://www.genpact.com/careers/..."
              className="w-full p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#0D9488]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleParse}
                disabled={!rawText.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E] disabled:opacity-40"
              >
                Extract &amp; Validate URLs
              </button>
            </div>
          </div>
        )}

        {/* Mode 3: CSV Upload */}
        {mode === 'csv' && (
          <div className="mt-5 space-y-4">
            <div className="p-8 border-2 border-dashed border-slate-200 rounded-xl bg-[#F8FAFC] text-center">
              <Upload className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="mt-2 text-sm font-semibold text-[#0B1F3A]">
                Upload a CSV file (20–50 records supported per batch)
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Expected columns: company, title, apply_url, source_url, location, job_type, original_posted_at, deadline
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <label className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E] cursor-pointer">
                  Choose CSV File
                  <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={downloadCsvTemplate}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 bg-white rounded-lg hover:bg-slate-50"
                >
                  Download Sample CSV Template
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mode 4: Google Sheets Import */}
        {mode === 'google_sheets' && (
          <div className="mt-5 space-y-4">
            <label htmlFor="sheets-url" className="text-xs font-semibold text-slate-700 block">
              Google Sheets Share URL (set sheet visibility to "Anyone with the link can view")
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="sheets-url"
                type="url"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit#gid=0"
                className="flex-1 px-3.5 py-2.5 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#0D9488]"
              />
              <button
                type="button"
                onClick={() => void handleFetchGoogleSheet()}
                disabled={fetchingSheet || !sheetUrl.trim()}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E] disabled:opacity-40 whitespace-nowrap"
              >
                {fetchingSheet ? 'Fetching Sheet...' : 'Import Sheet Rows'}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Google Sheets acts as an intake &amp; backup source; Firestore remains the canonical YugalHire database.
            </p>
          </div>
        )}

        {/* Mode 5: Manual Entry */}
        {mode === 'manual' && (
          <form onSubmit={handleAddManualToPreview} className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700">Company Name *</label>
              <input
                type="text"
                required
                value={manual.company_name}
                onChange={(e) => setManual({ ...manual, company_name: e.target.value })}
                placeholder="e.g. Deloitte"
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Job Title *</label>
              <input
                type="text"
                required
                value={manual.title}
                onChange={(e) => setManual({ ...manual, title: e.target.value })}
                placeholder="e.g. Analyst – Applied AI and Data Analytics"
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Official Apply URL *</label>
              <input
                type="url"
                required
                value={manual.apply_url}
                onChange={(e) => setManual({ ...manual, apply_url: e.target.value })}
                placeholder="https://apply.deloitte.com/..."
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Source Reference URL</label>
              <input
                type="url"
                value={manual.source_url}
                onChange={(e) => setManual({ ...manual, source_url: e.target.value })}
                placeholder="Defaults to Apply URL if left blank"
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Location</label>
              <input
                type="text"
                value={manual.location}
                onChange={(e) => setManual({ ...manual, location: e.target.value })}
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Employment Type</label>
                <select
                  value={manual.job_type}
                  onChange={(e) => setManual({ ...manual, job_type: e.target.value as JobType })}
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
                <label className="text-xs font-semibold text-slate-700">Original Posted Date</label>
                <input
                  type="date"
                  value={manual.original_posted_at}
                  onChange={(e) => setManual({ ...manual, original_posted_at: e.target.value })}
                  className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-slate-700">Announcement Notes / Context</label>
              <textarea
                rows={3}
                value={manual.notes}
                onChange={(e) => setManual({ ...manual, notes: e.target.value })}
                placeholder="Paste any official text or eligibility details..."
                className="mt-1 w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E]"
              >
                Add to Intake Preview
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Deterministic Intake Preview Table */}
      {parsedItems.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-bold text-[#0B1F3A]">
                Parsed Intake Batch ({uniqueItems.length} unique · {parsedItems.length - uniqueItems.length} duplicate skipped)
              </h3>
              <p className="text-xs text-slate-500">
                Each record becomes an independent job opening and auto-provisions its company hub if new.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={submitting || uniqueItems.length === 0}
                onClick={() => void handleSubmitBatch(false)}
                className="px-4 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40"
              >
                Queue Only
              </button>
              <button
                type="button"
                disabled={submitting || uniqueItems.length === 0}
                onClick={() => void handleSubmitBatch(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0D9488] disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : 'Submit & Run Agent 1 + Agent 2'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-semibold">Company</th>
                  <th className="py-3 px-4 font-semibold">Role / Title</th>
                  <th className="py-3 px-4 font-semibold">Type &amp; Date</th>
                  <th className="py-3 px-4 font-semibold">Official URL</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsedItems.map((item) => (
                  <tr key={item.tempId} className={item.is_duplicate ? 'bg-amber-50/40' : ''}>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={item.company_name}
                        onChange={(e) =>
                          setParsedItems((prev) =>
                            prev.map((p) => (p.tempId === item.tempId ? { ...p, company_name: e.target.value } : p))
                          )
                        }
                        className="w-36 px-2 py-1 border border-slate-200 rounded bg-white text-xs font-semibold"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          setParsedItems((prev) =>
                            prev.map((p) => (p.tempId === item.tempId ? { ...p, title: e.target.value } : p))
                          )
                        }
                        className="w-60 px-2 py-1 border border-slate-200 rounded bg-white text-xs"
                      />
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-600">
                      <div>{item.job_type}</div>
                      <div className="text-slate-400">{item.original_posted_at}</div>
                    </td>
                    <td className="py-3 px-4 max-w-[220px] truncate text-slate-600 font-mono">
                      {item.apply_url}
                    </td>
                    <td className="py-3 px-4">
                      {item.is_duplicate ? (
                        <span className="font-semibold text-amber-700">Duplicate (Skipped)</span>
                      ) : (
                        <span className="font-semibold text-[#0F766E]">Ready</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setParsedItems((prev) => prev.filter((p) => p.tempId !== item.tempId))}
                        className="text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
