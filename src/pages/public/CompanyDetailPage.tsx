import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { CompanyLogo } from '../../components/CompanyLogo';
import { JobCard } from '../../components/JobCard';
import { SeoHead } from '../../components/SeoHead';
import { formatReadableDate, isSafeHttpUrl } from '../../utils/deterministic';

type CompanyTab = 'all' | 'freshers' | 'internships' | 'apprenticeships';

export function CompanyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { companies, jobs, loading } = usePublicData();
  const [tab, setTab] = useState<CompanyTab>('all');
  const [locationFilter, setLocationFilter] = useState('all');

  const company = useMemo(() => companies.find((c) => c.slug === slug), [companies, slug]);

  const companyJobs = useMemo(
    () => jobs.filter((j) => j.company_slug === slug),
    [jobs, slug]
  );

  const activeJobs = useMemo(
    () => companyJobs.filter((j) => j.active_status !== 'expired' && j.active_status !== 'closed'),
    [companyJobs]
  );

  const expiredJobs = useMemo(
    () => companyJobs.filter((j) => j.active_status === 'expired' || j.active_status === 'closed'),
    [companyJobs]
  );

  const locations = useMemo(() => {
    const set = new Set<string>();
    activeJobs.forEach((j) => {
      if (j.location && j.location !== 'Not Specified') set.add(j.location);
    });
    return Array.from(set).sort();
  }, [activeJobs]);

  const displayedActive = useMemo(() => {
    return activeJobs.filter((j) => {
      if (tab === 'freshers' && !j.is_fresher_friendly && j.category !== 'Freshers Jobs') return false;
      if (tab === 'internships' && j.job_type !== 'Internship') return false;
      if (tab === 'apprenticeships' && j.job_type !== 'Apprenticeship') return false;
      if (locationFilter !== 'all' && j.location !== locationFilter) return false;
      return true;
    });
  }, [activeJobs, tab, locationFilter]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-pulse space-y-6">
        <div className="h-32 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-44 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl" />
          <div className="h-44 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl" />
          <div className="h-44 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl" />
        </div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="text-2xl font-display font-bold text-[#101828] dark:text-white">
          Company Hub Not Found
        </h1>
        <p className="mt-2 text-sm text-[#667085] dark:text-slate-400">
          We couldn’t find an employer page for "{slug}".
        </p>
        <Link
          to="/companies"
          className="mt-6 inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg"
        >
          Browse All Companies
        </Link>
      </div>
    );
  }

  return (
    <>
      <SeoHead
        title={`${company.name} Careers — Active Jobs, Internships & Apprenticeships | YugalHire`}
        description={`Explore verified active openings, fresher jobs, internships, apprenticeships, and archived listings at ${company.name} on YugalHire.`}
        canonicalPath={`/companies/${company.slug}`}
      />

      <section className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <nav aria-label="Breadcrumb" className="text-xs text-[#667085] dark:text-slate-400 flex items-center gap-2">
            <Link to="/" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Home</Link>
            <span>/</span>
            <Link to="/companies" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Companies</Link>
            <span>/</span>
            <span className="text-[#101828] dark:text-white font-medium">{company.name}</span>
          </nav>

          <div className="mt-6 flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="flex items-start gap-4 max-w-3xl">
              <CompanyLogo
                name={company.name}
                logo={company.logo}
                brandColor={company.brand_color}
                size="lg"
              />
              <div>
                <h1 className="yh-page-title font-display font-bold text-[#101828] dark:text-white">
                  {company.name} Careers
                </h1>
                <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">
                  {company.industry || 'Global Employer'}
                  {company.headquarters ? ` · ${company.headquarters}` : ''}
                  {' · '}
                  <span className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF] tabular-nums">
                    {activeJobs.length} active {activeJobs.length === 1 ? 'opening' : 'openings'}
                  </span>
                </p>
                <p className="mt-3 text-sm text-[#475467] dark:text-slate-300 leading-relaxed">
                  {company.description}
                </p>
              </div>
            </div>

            {isSafeHttpUrl(company.official_careers_url) && (
              <a
                href={company.official_careers_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2.5 text-xs font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg hover:bg-[#172033] dark:hover:bg-[#0E967D] transition-colors whitespace-nowrap shrink-0"
              >
                Official {company.name} Careers <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
        <section>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#232F46]">
            <h2 className="yh-section-title font-display font-bold text-[#101828] dark:text-white tabular-nums">
              Active Openings ({activeJobs.length})
            </h2>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F5FA] dark:bg-[#172033] rounded-lg border border-[#E4E7EC] dark:border-[#232F46]">
                {(
                  [
                    { id: 'all', label: 'All Active' },
                    { id: 'freshers', label: 'Freshers' },
                    { id: 'internships', label: 'Internships' },
                    { id: 'apprenticeships', label: 'Apprenticeships' },
                  ] as { id: CompanyTab; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      tab === item.id
                        ? 'bg-white dark:bg-[#101828] text-[#101828] dark:text-white shadow-xs'
                        : 'text-[#667085] dark:text-slate-400 hover:text-[#101828] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {locations.length > 0 && (
                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  aria-label="Filter by location"
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-[#344054] dark:text-slate-200"
                >
                  <option value="all">All Locations</option>
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedActive.length === 0 ? (
              <div className="col-span-full bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-10 text-center text-sm text-[#667085] dark:text-slate-400">
                No active openings match the selected track or location for {company.name}.
              </div>
            ) : (
              displayedActive.map((job) => (
                <JobCard key={job.id} job={job} companyBrandColor={company.brand_color} />
              ))
            )}
          </div>
        </section>

        <section className="pt-8 border-t border-[#E4E7EC] dark:border-[#232F46]">
          <div className="pb-4">
            <h2 className="text-lg font-display font-bold text-[#344054] dark:text-slate-200 tabular-nums">
              Expired &amp; Archived Openings ({expiredJobs.length})
            </h2>
            <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">
              Closed opportunities are kept separate from active listings for historical eligibility reference.
            </p>
          </div>

          {expiredJobs.length === 0 ? (
            <p className="text-sm text-[#667085] dark:text-slate-400 py-4">
              No archived listings recorded for {company.name} yet.
            </p>
          ) : (
            <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl divide-y divide-[#F2F5FA] dark:divide-[#1D2939]">
              {expiredJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <Link
                      to={`/jobs/${job.slug}`}
                      className="font-semibold text-[#344054] dark:text-slate-200 hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]"
                    >
                      {job.title}
                    </Link>
                    <p className="text-xs text-[#667085] dark:text-slate-400 mt-0.5">
                      {job.location} · {job.job_type} · Posted {formatReadableDate(job.original_posted_at)}
                    </p>
                  </div>
                  <div className="text-xs text-[#667085] dark:text-slate-400 tabular-nums shrink-0">
                    Closed {formatReadableDate(job.deadline)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
