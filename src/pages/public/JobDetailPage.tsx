import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { useSavedJobs } from '../../context/SavedJobsContext';
import { fetchPublishedArticleByJobId, fetchPublishedJobBySlug } from '../../services/firestoreService';
import type { Article, Job } from '../../types/yugalhire';
import { CompanyLogo } from '../../components/CompanyLogo';
import { JobCard } from '../../components/JobCard';
import { SeoHead } from '../../components/SeoHead';
import {
  VerificationDetailList,
  VerificationInlineSummary,
  getDaysRemaining,
} from '../../components/VerificationIndicator';
import { formatReadableDate, isSafeHttpUrl } from '../../utils/deterministic';

function displayValue(val?: string | null): string {
  if (!val || !val.trim()) return 'Not Specified';
  return val.trim();
}

export function JobDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { jobs, companies, previewArticles, isPreviewFallback } = usePublicData();
  const { isSaved, toggleSaveJob } = useSavedJobs();

  const [job, setJob] = useState<Job | null>(null);
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'structured' | 'article'>('structured');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function resolve() {
      setLoading(true);
      const fromContext = jobs.find((j) => j.slug === slug) || null;
      let resolvedJob = fromContext;
      if (!resolvedJob && slug && !isPreviewFallback) {
        try {
          resolvedJob = await fetchPublishedJobBySlug(slug);
        } catch {
          resolvedJob = null;
        }
      }

      if (!mounted) return;
      setJob(resolvedJob);

      if (resolvedJob) {
        if (isPreviewFallback) {
          const previewArt = previewArticles.find((a) => a.job_id === resolvedJob!.id) || null;
          setArticle(previewArt);
        } else {
          try {
            const dbArt = await fetchPublishedArticleByJobId(resolvedJob.id);
            if (mounted) setArticle(dbArt);
          } catch {
            if (mounted) setArticle(null);
          }
        }
      }
      if (mounted) setLoading(false);
    }
    void resolve();
    return () => {
      mounted = false;
    };
  }, [slug, jobs, previewArticles, isPreviewFallback]);

  const company = useMemo(
    () => (job ? companies.find((c) => c.slug === job.company_slug) : undefined),
    [companies, job]
  );

  const relatedJobs = useMemo(() => {
    if (!job) return [];
    return jobs
      .filter(
        (other) =>
          other.id !== job.id &&
          other.active_status !== 'expired' &&
          other.active_status !== 'closed' &&
          (other.company_slug === job.company_slug ||
            other.category === job.category ||
            other.job_type === job.job_type)
      )
      .slice(0, 3);
  }, [jobs, job]);

  const sanitizedArticleHtml = useMemo(() => {
    if (!article?.html_content) return '';
    return DOMPurify.sanitize(article.html_content, {
      ALLOWED_TAGS: [
        'article', 'section', 'header', 'footer', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
        'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'blockquote', 'table', 'thead',
        'tbody', 'tr', 'th', 'td', 'a', 'span', 'div',
      ],
      ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
    });
  }, [article]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleShare = async () => {
    if (!job) return;
    const shareUrl = window.location.href;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${job.company_name} — ${job.title} | YugalHire`,
          text: `${job.company_name} is hiring ${job.title} (${job.location}). View verified details on YugalHire.`,
          url: shareUrl,
        });
        return;
      } catch {
        // user dismissed or unsupported; fall back to copy
      }
    }
    await handleCopyLink();
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-pulse space-y-6">
        <div className="h-4 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-10 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-72 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="text-2xl font-display font-bold text-[#101828] dark:text-white">
          Opening Not Found
        </h1>
        <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">
          This opportunity may have been unpublished or moved. Browse all currently active verified openings.
        </p>
        <Link
          to="/latest-jobs"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" /> Browse Latest Jobs
        </Link>
      </div>
    );
  }

  const isExpired = job.active_status === 'expired' || job.active_status === 'closed';
  const safeApplyUrl = isSafeHttpUrl(job.apply_url) ? job.apply_url : '#';
  const safeSourceUrl = isSafeHttpUrl(job.source_url) ? job.source_url : '#';
  const saved = isSaved(job.id);
  const daysLeft = getDaysRemaining(job.deadline);

  const dateParts = (job.original_posted_at || '').split('-');
  const dateBoardUrl =
    dateParts.length === 3
      ? `/latest-jobs/${dateParts[0]}/${dateParts[1]}/${dateParts[2]}`
      : '/latest-jobs';

  return (
    <>
      <SeoHead
        title={article?.meta_title || `${job.company_name} — ${job.title} | YugalHire`}
        description={
          article?.meta_description ||
          `${job.company_name} is hiring ${job.title} (${job.location}). View verified eligibility, complete JD, selection process, and official apply link.`
        }
        canonicalPath={`/jobs/${job.slug}`}
        noIndex={isExpired}
        jobPosting={job}
      />

      {/* Editorial Job Header */}
      <section className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          <nav aria-label="Breadcrumb" className="text-xs text-[#667085] dark:text-slate-400 flex flex-wrap items-center gap-2">
            <Link to="/" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Home</Link>
            <span>/</span>
            <Link to="/latest-jobs" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Jobs</Link>
            <span>/</span>
            <Link to={`/companies/${job.company_slug}`} className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">
              {job.company_name}
            </Link>
            <span>/</span>
            <span className="text-[#101828] dark:text-white font-medium truncate max-w-[220px] sm:max-w-sm">
              {job.title}
            </span>
          </nav>

          <div className="mt-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="flex items-start gap-4 min-w-0">
              <CompanyLogo
                name={job.company_name}
                logo={job.company_logo || company?.logo}
                brandColor={company?.brand_color}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#667085] dark:text-slate-400">
                  <Link
                    to={`/companies/${job.company_slug}`}
                    className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline"
                  >
                    {job.company_name}
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span>{job.job_type}</span>
                  <span aria-hidden="true">·</span>
                  <span>{job.category}</span>
                </div>

                <h1 className="mt-2 yh-page-title font-display font-bold text-[#101828] dark:text-white break-words">
                  {job.title}
                </h1>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#475467] dark:text-slate-300">
                  <span>{displayValue(job.location)}</span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <span>{displayValue(job.work_mode)}</span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                  <span>
                    Posted{' '}
                    <Link to={dateBoardUrl} className="underline hover:text-[#0B7A66] dark:hover:text-[#2DD4BF] tabular-nums">
                      {formatReadableDate(job.original_posted_at)}
                    </Link>
                  </span>
                </div>

                <div className="mt-3">
                  <VerificationInlineSummary job={job} />
                </div>
              </div>
            </div>

            {/* Action Controls (Save, Share, Copy Link) */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => toggleSaveJob(job.id, job.title)}
                aria-pressed={saved}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  saved
                    ? 'bg-[#E9FAF5] dark:bg-[#13B89A]/15 border-[#13B89A]/40 text-[#0B7A66] dark:text-[#2DD4BF]'
                    : 'bg-white dark:bg-[#172033] border-[#D0D5DD] dark:border-[#232F46] text-[#344054] dark:text-slate-200 hover:bg-[#F7F9FC]'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
                <span>{saved ? 'Saved' : 'Save job'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border bg-white dark:bg-[#172033] border-[#D0D5DD] dark:border-[#232F46] text-[#344054] dark:text-slate-200 hover:bg-[#F7F9FC]"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border bg-white dark:bg-[#172033] border-[#D0D5DD] dark:border-[#232F46] text-[#344054] dark:text-slate-200 hover:bg-[#F7F9FC]"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#0B7A66]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Link copied' : 'Copy link'}</span>
              </button>
            </div>
          </div>

          {isExpired && (
            <div className="mt-6 px-4 py-3.5 bg-[#F2F5FA] dark:bg-[#172033] border border-[#D0D5DD] dark:border-[#232F46] rounded-lg text-sm text-[#344054] dark:text-slate-300">
              <span className="font-semibold text-[#101828] dark:text-white">Applications Closed:</span>{' '}
              This opening is confirmed closed or past its deadline and is preserved for historical eligibility reference only.
            </div>
          )}
        </div>
      </section>

      {/* Main Article Body + Sticky Summary Panel */}
      <div className={`max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-9 ${!isExpired ? 'pb-24 lg:pb-12' : ''}`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Primary Editorial Content Column */}
          <article className="lg:col-span-8 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-6 sm:p-8 space-y-8 min-w-0">
            {sanitizedArticleHtml && (
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F2F5FA] dark:border-[#1D2939]">
                <span className="text-xs font-medium text-[#667085] dark:text-slate-400">
                  Reading View
                </span>
                <div className="inline-flex items-center gap-1 p-1 bg-[#F2F5FA] dark:bg-[#172033] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setViewMode('structured')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      viewMode === 'structured'
                        ? 'bg-white dark:bg-[#101828] text-[#101828] dark:text-white shadow-xs'
                        : 'text-[#667085] dark:text-slate-400'
                    }`}
                  >
                    Structured Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('article')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      viewMode === 'article'
                        ? 'bg-white dark:bg-[#101828] text-[#101828] dark:text-white shadow-xs'
                        : 'text-[#667085] dark:text-slate-400'
                    }`}
                  >
                    Editorial Article
                  </button>
                </div>
              </div>
            )}

            {viewMode === 'article' && sanitizedArticleHtml ? (
              <div
                className="yugalhire-prose"
                dangerouslySetInnerHTML={{ __html: sanitizedArticleHtml }}
              />
            ) : (
              <>
                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Job Overview
                  </h2>
                  <p className="mt-2.5 text-sm sm:text-[15.5px] text-[#344054] dark:text-slate-300 leading-relaxed max-w-[70ch]">
                    {displayValue(job.summary)}
                  </p>
                </section>

                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Key Highlights &amp; Specifications
                  </h2>
                  <div className="mt-3.5 overflow-x-auto border border-[#E4E7EC] dark:border-[#232F46] rounded-xl">
                    <table className="w-full text-sm text-left border-collapse">
                      <tbody className="divide-y divide-[#E4E7EC] dark:divide-[#232F46]">
                        {[
                          ['Organization', job.company_name],
                          ['Location & Work Mode', `${displayValue(job.location)} (${displayValue(job.work_mode)})`],
                          ['Employment Type', displayValue(job.job_type)],
                          [
                            'Educational Qualification',
                            job.qualifications && job.qualifications.length > 0
                              ? job.qualifications.join('; ')
                              : 'Not Specified',
                          ],
                          ['Graduation Year', displayValue(job.graduation_year)],
                          ['Experience Requirements', displayValue(job.experience)],
                          ['Salary / Compensation', displayValue(job.salary)],
                          ['Stipend', displayValue(job.stipend)],
                          ['Original Posted Date', formatReadableDate(job.original_posted_at)],
                          ['Application Deadline', formatReadableDate(job.deadline)],
                        ].map(([label, val]) => (
                          <tr key={label}>
                            <th className="py-3 px-4 bg-[#F7F9FC] dark:bg-[#172033] font-semibold text-[#101828] dark:text-slate-200 w-2/5 text-xs sm:text-sm">
                              {label}
                            </th>
                            <td className="py-3 px-4 text-[#344054] dark:text-slate-300 text-xs sm:text-sm tabular-nums">
                              {val}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Required Skills
                  </h2>
                  {job.skills && job.skills.length > 0 ? (
                    <p className="mt-2.5 text-sm text-[#344054] dark:text-slate-300 leading-relaxed">
                      {job.skills.join(' · ')}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">Not Specified</p>
                  )}
                </section>

                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Complete Job Description
                  </h2>
                  <div className="mt-2.5 text-sm sm:text-[15.5px] text-[#344054] dark:text-slate-300 leading-relaxed whitespace-pre-line max-w-[70ch]">
                    {displayValue(job.full_jd)}
                  </div>
                </section>

                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Job Responsibilities
                  </h2>
                  {job.responsibilities && job.responsibilities.length > 0 ? (
                    <ul className="mt-2.5 list-disc pl-5 space-y-2 text-sm text-[#344054] dark:text-slate-300 leading-relaxed max-w-[70ch]">
                      {job.responsibilities.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">Not Specified</p>
                  )}
                </section>

                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Eligibility Criteria
                  </h2>
                  {job.eligibility_criteria && job.eligibility_criteria.length > 0 ? (
                    <ul className="mt-2.5 list-disc pl-5 space-y-2 text-sm text-[#344054] dark:text-slate-300 leading-relaxed max-w-[70ch]">
                      {job.eligibility_criteria.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">Not Specified</p>
                  )}
                </section>

                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Selection Process
                  </h2>
                  {job.selection_process && job.selection_process.length > 0 ? (
                    <ol className="mt-2.5 list-decimal pl-5 space-y-2 text-sm text-[#344054] dark:text-slate-300 leading-relaxed max-w-[70ch]">
                      {job.selection_process.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">Not Specified</p>
                  )}
                </section>

                <section>
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    Documents Required
                  </h2>
                  {job.documents_required && job.documents_required.length > 0 ? (
                    <ul className="mt-2.5 list-disc pl-5 space-y-1.5 text-sm text-[#344054] dark:text-slate-300">
                      {job.documents_required.map((docItem, idx) => (
                        <li key={idx}>{docItem}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">Not Specified</p>
                  )}
                </section>

                <section className="pt-6 border-t border-[#E4E7EC] dark:border-[#232F46]">
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    How to Apply
                  </h2>
                  {job.application_steps && job.application_steps.length > 0 ? (
                    <ol className="mt-2.5 list-decimal pl-5 space-y-2 text-sm text-[#344054] dark:text-slate-300 leading-relaxed max-w-[70ch]">
                      {job.application_steps.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm text-[#475467] dark:text-slate-300">
                      Submit your application directly via the official employer recruitment portal linked below.
                    </p>
                  )}

                  {!isExpired && safeApplyUrl !== '#' && (
                    <div className="mt-5">
                      <a
                        href={safeApplyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-6 py-3 bg-[#101828] dark:bg-[#13B89A] text-white dark:text-[#101828] text-sm font-semibold rounded-lg hover:bg-[#172033] dark:hover:bg-[#0E967D] transition-colors"
                      >
                        Apply on Official {job.company_name} Portal
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                </section>
              </>
            )}

            {/* Official Source & Editorial Disclaimer */}
            <footer className="pt-6 border-t border-[#E4E7EC] dark:border-[#232F46] space-y-3 text-xs text-[#667085] dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0B7A66] dark:text-[#2DD4BF] shrink-0" />
                <span className="font-semibold text-[#101828] dark:text-white">Original Source:</span>
                {safeSourceUrl !== '#' ? (
                  <a
                    href={safeSourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0B7A66] dark:text-[#2DD4BF] underline break-all"
                  >
                    {job.source_reference || job.source_url}
                  </a>
                ) : (
                  <span>{job.source_reference || 'Not Specified'}</span>
                )}
              </div>
              <p className="tabular-nums">
                Original Posted Date: {formatReadableDate(job.original_posted_at)} · Platform Intake:{' '}
                {formatReadableDate(job.received_at)} · Last Verified:{' '}
                {formatReadableDate(job.last_verified_at)}
              </p>
              <p className="leading-relaxed">
                Disclaimer: YugalHire is an independent career discovery platform and is not affiliated with{' '}
                {job.company_name}. We never charge candidates any fee. Undisclosed details are transparently labeled Not Specified.
              </p>
            </footer>
          </article>

          {/* Right Sticky Summary & Application Rail */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-5">
            <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-6 space-y-5">
              <div>
                <h2 className="text-sm font-display font-bold text-[#101828] dark:text-white">
                  Application Summary
                </h2>
                <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">
                  {isExpired
                    ? 'This position is closed and no longer accepting applications.'
                    : 'Direct employer portal — opens safely in a new tab.'}
                </p>
              </div>

              {!isExpired && safeApplyUrl !== '#' ? (
                <a
                  href={safeApplyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#101828] dark:bg-[#13B89A] text-white dark:text-[#101828] text-sm font-semibold rounded-lg hover:bg-[#172033] dark:hover:bg-[#0E967D] transition-colors"
                >
                  Apply Now
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <div className="w-full py-3 px-4 bg-[#F2F5FA] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] text-[#667085] dark:text-slate-400 text-sm font-semibold rounded-lg text-center">
                  Opening Closed
                </div>
              )}

              <dl className="pt-4 border-t border-[#F2F5FA] dark:border-[#1D2939] space-y-2.5 text-xs tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#667085] dark:text-slate-400">Original Posted</dt>
                  <dd className="font-semibold text-[#101828] dark:text-white">
                    {formatReadableDate(job.original_posted_at)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#667085] dark:text-slate-400">Deadline</dt>
                  <dd className="font-semibold text-[#101828] dark:text-white">
                    {formatReadableDate(job.deadline)}
                    {!isExpired && daysLeft !== null && daysLeft >= 0 && daysLeft <= 14
                      ? ` (${daysLeft === 0 ? 'today' : `${daysLeft}d left`})`
                      : ''}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#667085] dark:text-slate-400">Experience</dt>
                  <dd className="font-semibold text-[#101828] dark:text-white text-right">
                    {displayValue(job.experience)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#667085] dark:text-slate-400">Last Verified</dt>
                  <dd className="font-semibold text-[#101828] dark:text-white">
                    {formatReadableDate(job.last_verified_at)}
                  </dd>
                </div>
              </dl>

              <div className="pt-4 border-t border-[#F2F5FA] dark:border-[#1D2939]">
                <h3 className="text-xs font-semibold text-[#101828] dark:text-white mb-3">
                  Verification &amp; Freshness
                </h3>
                <VerificationDetailList job={job} />
              </div>
            </div>

            {company && (
              <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-6">
                <h2 className="text-sm font-display font-bold text-[#101828] dark:text-white pb-3 border-b border-[#F2F5FA] dark:border-[#1D2939]">
                  About {company.name}
                </h2>
                <p className="mt-3 text-xs text-[#475467] dark:text-slate-300 leading-relaxed">
                  {company.description}
                </p>
                <div className="mt-4 flex flex-col gap-2 text-xs">
                  <Link
                    to={`/companies/${company.slug}`}
                    className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline"
                  >
                    Visit {company.name} Career Hub →
                  </Link>
                  {isSafeHttpUrl(company.official_careers_url) && (
                    <a
                      href={company.official_careers_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#667085] dark:text-slate-400 hover:text-[#101828] dark:hover:text-white inline-flex items-center gap-1"
                    >
                      Official Careers Website <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Related Opportunities */}
        {relatedJobs.length > 0 && (
          <section className="mt-14 pt-10 border-t border-[#E4E7EC] dark:border-[#232F46]">
            <h2 className="yh-section-title font-display font-bold text-[#101828] dark:text-white">
              Related Opportunities
            </h2>
            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedJobs.map((rel) => (
                <JobCard key={rel.id} job={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Compact Mobile Sticky Bottom Apply Bar (Active openings only; ≤60px height) */}
      {!isExpired && safeApplyUrl !== '#' && (
        <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 dark:bg-[#101828]/95 backdrop-blur-md border-t border-[#E4E7EC] dark:border-[#232F46] px-4 py-2.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => toggleSaveJob(job.id, job.title)}
            aria-label={saved ? 'Remove from saved jobs' : 'Save job'}
            aria-pressed={saved}
            className={`inline-flex items-center justify-center w-11 h-11 rounded-lg border shrink-0 ${
              saved
                ? 'bg-[#E9FAF5] dark:bg-[#13B89A]/15 border-[#13B89A]/40 text-[#0B7A66] dark:text-[#2DD4BF]'
                : 'border-[#D0D5DD] dark:border-[#232F46] text-[#344054] dark:text-slate-200'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
          </button>
          <a
            href={safeApplyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#101828] dark:bg-[#13B89A] text-white dark:text-[#101828] text-sm font-semibold rounded-lg"
          >
            Apply on Official Portal <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      )}
    </>
  );
}
