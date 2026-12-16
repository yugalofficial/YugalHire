import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Search } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { CompanyLogo } from '../../components/CompanyLogo';
import { SeoHead } from '../../components/SeoHead';
import { isSafeHttpUrl } from '../../utils/deterministic';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function CompaniesDirectoryPage() {
  const { companies, jobs, loading } = usePublicData();
  const [search, setSearch] = useState('');
  const [letter, setLetter] = useState<string>('ALL');
  const [industryFilter, setIndustryFilter] = useState<string>('all');

  const industries = useMemo(
    () => Array.from(new Set(companies.map((c) => c.industry).filter((i): i is string => Boolean(i)))).sort(),
    [companies]
  );

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    companies.forEach((c) => {
      const ch = c.name.trim().charAt(0).toUpperCase();
      if (/[A-Z]/.test(ch)) set.add(ch);
    });
    return set;
  }, [companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies
      .filter((c) => {
        if (letter !== 'ALL' && c.name.trim().charAt(0).toUpperCase() !== letter) return false;
        if (industryFilter !== 'all' && c.industry !== industryFilter) return false;
        if (q) {
          const hay = `${c.name} ${c.industry || ''} ${c.headquarters || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [companies, search, letter, industryFilter]);

  return (
    <>
      <SeoHead
        title="Companies Hiring — Employer Career Hubs | YugalHire"
        description="Browse verified company career pages including Genpact, American Express, Deloitte, Google, Microsoft, and Amazon on YugalHire."
        canonicalPath="/companies"
      />

      <div className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <nav aria-label="Breadcrumb" className="text-xs text-[#667085] dark:text-slate-400 flex items-center gap-2">
            <Link to="/" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Home</Link>
            <span>/</span>
            <span className="text-[#101828] dark:text-white font-medium">Companies</span>
          </nav>

          <h1 className="mt-3 yh-page-title font-display font-bold text-[#101828] dark:text-white">
            Company Career Hubs
          </h1>
          <p className="mt-2 text-sm text-[#667085] dark:text-slate-400 max-w-2xl">
            Database-driven employer hubs automatically organizing active roles, fresher tracks, internships, apprenticeships, and archived listings.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-2xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search companies by name, industry, or HQ..."
                aria-label="Search companies"
                className="w-full min-h-[42px] pl-10 pr-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
              />
            </div>

            {industries.length > 0 && (
              <select
                value={industryFilter}
                onChange={(e) => setIndustryFilter(e.target.value)}
                aria-label="Filter by industry"
                className="min-h-[42px] px-3.5 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-xs font-semibold text-[#344054] dark:text-slate-200"
              >
                <option value="all">All Industries</option>
                {industries.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Alphabetical Browser */}
          <div className="mt-6 pt-5 border-t border-[#F2F5FA] dark:border-[#1D2939] flex flex-wrap items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => setLetter('ALL')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                letter === 'ALL'
                  ? 'bg-[#101828] dark:bg-[#13B89A] text-white dark:text-[#101828]'
                  : 'text-[#475467] dark:text-slate-300 hover:bg-[#F2F5FA] dark:hover:bg-[#172033]'
              }`}
            >
              All
            </button>
            {ALPHABET.map((ch) => {
              const hasMatch = availableLetters.has(ch);
              const active = letter === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  disabled={!hasMatch}
                  onClick={() => setLetter(ch)}
                  className={`w-7 h-7 rounded-md font-semibold transition-colors ${
                    active
                      ? 'bg-[#0B7A66] text-white'
                      : hasMatch
                      ? 'text-[#344054] dark:text-slate-200 hover:bg-[#F2F5FA] dark:hover:bg-[#172033]'
                      : 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-44 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-10 text-center">
            <p className="text-sm text-[#667085] dark:text-slate-400">
              No companies match your current search or letter filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setLetter('ALL');
                setIndustryFilter('all');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg"
            >
              Reset directory filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((company) => {
              const companyJobs = jobs.filter((j) => j.company_slug === company.slug);
              const activeList = companyJobs.filter(
                (j) => j.active_status !== 'expired' && j.active_status !== 'closed'
              );
              const expiredCount = companyJobs.length - activeList.length;
              const types = Array.from(new Set(activeList.map((j) => j.job_type)));

              return (
                <div
                  key={company.id}
                  className="yh-card-interactive bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start gap-3.5">
                      <CompanyLogo
                        name={company.name}
                        logo={company.logo}
                        brandColor={company.brand_color}
                        size="md"
                      />
                      <div className="min-w-0">
                        <h2 className="text-base font-display font-bold text-[#101828] dark:text-white truncate">
                          <Link
                            to={`/companies/${company.slug}`}
                            className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]"
                          >
                            {company.name}
                          </Link>
                        </h2>
                        <p className="text-xs text-[#667085] dark:text-slate-400 truncate">
                          {company.industry || 'Global Employer'}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs text-[#475467] dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {company.description}
                    </p>
                    {types.length > 0 && (
                      <p className="mt-2.5 text-[11px] font-medium text-[#667085] dark:text-slate-400">
                        Tracks: {types.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#F2F5FA] dark:border-[#1D2939] flex items-center justify-between text-xs">
                    <div className="tabular-nums text-[#667085] dark:text-slate-400">
                      <span className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF]">
                        {activeList.length} active
                      </span>
                      {expiredCount > 0 && <span> · {expiredCount} archived</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      {isSafeHttpUrl(company.official_careers_url) && (
                        <a
                          href={company.official_careers_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#667085] hover:text-[#101828] dark:hover:text-white"
                          aria-label={`Official ${company.name} Careers`}
                          title={`Official ${company.name} Careers`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <Link
                        to={`/companies/${company.slug}`}
                        className="font-semibold text-[#101828] dark:text-white hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]"
                      >
                        View Hub →
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
