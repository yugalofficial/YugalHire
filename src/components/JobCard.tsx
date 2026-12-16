import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark } from 'lucide-react';
import type { Job } from '../types/yugalhire';
import { formatReadableDate } from '../utils/deterministic';
import { useSavedJobs } from '../context/SavedJobsContext';
import { CompanyLogo } from './CompanyLogo';
import { VerificationInlineSummary } from './VerificationIndicator';

interface JobCardProps {
  job: Job;
  companyBrandColor?: string;
}

export function JobCard({ job, companyBrandColor }: JobCardProps) {
  const { isSaved, toggleSaveJob } = useSavedJobs();
  const saved = isSaved(job.id);

  const minQualification =
    job.qualifications && job.qualifications.length > 0
      ? job.qualifications[0]
      : 'Not Specified';

  const isClosed = job.active_status === 'expired' || job.active_status === 'closed';

  return (
    <article className="group yh-card-interactive bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] hover:border-[#D0D5DD] dark:hover:border-slate-600 rounded-xl p-5 flex flex-col justify-between gap-4">
      <div>
        {/* Top Row: Logo + Company + Title + Save Bookmark */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <CompanyLogo
              name={job.company_name}
              logo={job.company_logo}
              brandColor={companyBrandColor}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#667085] dark:text-slate-400">
                <Link
                  to={`/companies/${job.company_slug}`}
                  className="font-semibold text-[#344054] dark:text-slate-200 hover:text-[#0B7A66] dark:hover:text-[#2DD4BF] transition-colors truncate"
                >
                  {job.company_name}
                </Link>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span className="truncate">{job.category}</span>
              </div>
              <h3 className="mt-1 text-[15.5px] font-display font-semibold text-[#101828] dark:text-white group-hover:text-[#0B7A66] dark:group-hover:text-[#2DD4BF] transition-colors leading-snug break-words">
                <Link to={`/jobs/${job.slug}`}>{job.title}</Link>
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleSaveJob(job.id, job.title)}
            aria-label={saved ? `Remove ${job.title} from saved jobs` : `Save ${job.title}`}
            aria-pressed={saved}
            title={saved ? 'Saved' : 'Save job'}
            className={`shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
              saved
                ? 'bg-[#E9FAF5] dark:bg-[#13B89A]/15 border-[#13B89A]/40 text-[#0B7A66] dark:text-[#2DD4BF]'
                : 'border-transparent text-[#667085] dark:text-slate-400 hover:bg-[#F2F5FA] dark:hover:bg-[#172033] hover:text-[#101828] dark:hover:text-white'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Verification & Freshness Signal */}
        <div className="mt-3">
          <VerificationInlineSummary job={job} />
        </div>

        {/* Clean Unboxed Metadata Line */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475467] dark:text-slate-300">
          <span>{job.location || 'Not Specified'}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span>{job.job_type}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span>{job.work_mode || 'Not Specified'}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span>Exp: {job.experience || 'Not Specified'}</span>
        </div>

        {/* Concise Eligibility Summary */}
        <p className="mt-2.5 text-xs text-[#667085] dark:text-slate-400 line-clamp-2 leading-relaxed">
          <span className="font-semibold text-[#344054] dark:text-slate-200">Qualification: </span>
          {minQualification}
        </p>
      </div>

      {/* Footer Row: Dates + View Details Action */}
      <div className="pt-3.5 border-t border-[#F2F5FA] dark:border-[#1D2939] flex items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#667085] dark:text-slate-400 tabular-nums">
          <span>Posted {formatReadableDate(job.original_posted_at)}</span>
          {job.deadline && job.deadline !== 'Not Specified' && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span
                className={
                  isClosed
                    ? 'line-through'
                    : job.active_status === 'closing_soon'
                    ? 'text-amber-700 dark:text-amber-400 font-semibold'
                    : ''
                }
              >
                Closes {formatReadableDate(job.deadline)}
              </span>
            </>
          )}
        </div>

        <Link
          to={`/jobs/${job.slug}`}
          className="inline-flex items-center gap-1 font-semibold text-[#101828] dark:text-white group-hover:text-[#0B7A66] dark:group-hover:text-[#2DD4BF] transition-colors whitespace-nowrap shrink-0"
        >
          <span>View details</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}

export function JobCardSkeleton() {
  return (
    <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-5 animate-pulse">
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      </div>
      <div className="mt-3.5 h-3 w-40 bg-slate-100 dark:bg-slate-800/80 rounded" />
      <div className="mt-3 h-3 w-2/3 bg-slate-100 dark:bg-slate-800/80 rounded" />
      <div className="mt-3 h-3 w-5/6 bg-slate-100 dark:bg-slate-800/80 rounded" />
      <div className="mt-4 pt-3.5 border-t border-[#F2F5FA] dark:border-[#1D2939] flex justify-between">
        <div className="h-3 w-28 bg-slate-100 dark:bg-slate-800/80 rounded" />
        <div className="h-3 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
      </div>
    </div>
  );
}
