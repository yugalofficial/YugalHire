import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2 } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { useSavedJobs } from '../../context/SavedJobsContext';
import { JobCard } from '../../components/JobCard';
import { SeoHead } from '../../components/SeoHead';

export function SavedJobsPage() {
  const { jobs, companies } = usePublicData();
  const { savedIds, clearSavedJobs } = useSavedJobs();

  const companyColors = useMemo(() => {
    const m = new Map<string, string>();
    companies.forEach((c) => m.set(c.slug, c.brand_color || '#101828'));
    return m;
  }, [companies]);

  const savedJobs = useMemo(
    () =>
      savedIds
        .map((id) => jobs.find((j) => j.id === id))
        .filter((j): j is NonNullable<typeof j> => Boolean(j)),
    [savedIds, jobs]
  );

  return (
    <>
      <SeoHead
        title="Saved Jobs | YugalHire"
        description="Your shortlisted opportunities, internships, and apprenticeships saved on YugalHire."
        canonicalPath="/saved-jobs"
        noIndex={true}
      />

      <div className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-[#667085] dark:text-slate-400 flex items-center gap-2">
              <Link to="/" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Home</Link>
              <span>/</span>
              <span className="text-[#101828] dark:text-white font-medium">Saved Jobs</span>
            </nav>
            <h1 className="mt-3 yh-page-title font-display font-bold text-[#101828] dark:text-white">
              Saved Opportunities
            </h1>
            <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">
              Keep track of roles you plan to apply for. Your shortlist stays saved across visits.
            </p>
          </div>
          {savedJobs.length > 0 && (
            <button
              type="button"
              onClick={clearSavedJobs}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#475467] dark:text-slate-300 border border-[#E4E7EC] dark:border-[#232F46] rounded-lg hover:bg-[#F2F5FA] dark:hover:bg-[#172033] self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear shortlist
            </button>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {savedJobs.length === 0 ? (
          <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-12 text-center max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-xl bg-[#E9FAF5] dark:bg-[#13B89A]/15 text-[#0B7A66] dark:text-[#2DD4BF] flex items-center justify-center mx-auto">
              <Bookmark className="w-5 h-5" />
            </div>
            <h2 className="mt-4 text-lg font-display font-bold text-[#101828] dark:text-white">
              No saved opportunities yet
            </h2>
            <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">
              Click the bookmark icon on any job card or opening page to save it here for quick comparison and application.
            </p>
            <Link
              to="/latest-jobs"
              className="mt-6 inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg hover:bg-[#172033]"
            >
              Browse Latest Openings
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {savedJobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                companyBrandColor={companyColors.get(job.company_slug)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
