import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Clock, MapPin, Search } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { CompanyLogo } from '../../components/CompanyLogo';
import { JobCard, JobCardSkeleton } from '../../components/JobCard';
import { SeoHead } from '../../components/SeoHead';
import { getDaysRemaining } from '../../components/VerificationIndicator';
import { formatReadableDate, resolvePublicAssetUrl } from '../../utils/deterministic';

const QUICK_SHORTCUTS = [
  { label: 'Freshers', to: '/categories/freshers-jobs' },
  { label: 'Internships', to: '/categories/internships' },
  { label: 'Apprenticeships', to: '/categories/apprenticeships' },
  { label: 'Work From Home', to: '/categories/work-from-home' },
  { label: 'Government Jobs', to: '/categories/government-jobs' },
];

export function HomePage() {
  const navigate = useNavigate();
  const { jobs, companies, careerResources, loading, isPreviewFallback } = usePublicData();

  const [queryText, setQueryText] = useState('');
  const [locationText, setLocationText] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [latestSort, setLatestSort] = useState<'newest' | 'deadline' | 'company'>('newest');
  const [visibleLatestCount, setVisibleLatestCount] = useState(6);

  const companyColors = useMemo(() => {
    const m = new Map<string, string>();
    companies.forEach((c) => m.set(c.slug, c.brand_color || '#101828'));
    return m;
  }, [companies]);

  const activeJobs = useMemo(
    () => jobs.filter((j) => j.active_status !== 'expired' && j.active_status !== 'closed'),
    [jobs]
  );

  const fresherCount = useMemo(
    () => activeJobs.filter((j) => j.is_fresher_friendly || j.category === 'Freshers Jobs').length,
    [activeJobs]
  );

  const companiesHiringCount = useMemo(() => {
    const slugs = new Set(activeJobs.map((j) => j.company_slug));
    return slugs.size || companies.length;
  }, [activeJobs, companies.length]);

  const latestVerifiedDate = useMemo(() => {
    const dates = activeJobs
      .map((j) => j.original_posted_at || j.received_at)
      .filter((d): d is string => Boolean(d && d !== 'Not Specified'))
      .sort((a, b) => b.localeCompare(a));
    return dates[0] || '';
  }, [activeJobs]);

  const availableLocations = useMemo(() => {
    const set = new Set<string>();
    activeJobs.forEach((j) => {
      if (j.location && j.location !== 'Not Specified') {
        set.add(j.location);
      }
    });
    return Array.from(set).sort();
  }, [activeJobs]);

  // Real database autocomplete suggestions for Hero Search
  const autocompleteSuggestions = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (q.length < 1) return [];
    const results: { label: string; sub: string; to: string }[] = [];

    companies
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) => {
        results.push({ label: c.name, sub: 'Company Hub', to: `/companies/${c.slug}` });
      });

    activeJobs
      .filter((j) =>
        `${j.title} ${j.company_name} ${(j.skills || []).join(' ')}`.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .forEach((j) => {
        results.push({ label: j.title, sub: `${j.company_name} · ${j.location}`, to: `/jobs/${j.slug}` });
      });

    return results.slice(0, 6);
  }, [queryText, companies, activeJobs]);

  const sortedLatestJobs = useMemo(() => {
    const list = [...activeJobs];
    if (latestSort === 'company') {
      return list.sort((a, b) => a.company_name.localeCompare(b.company_name));
    }
    if (latestSort === 'deadline') {
      return list.sort((a, b) => {
        const da = a.deadline && /^\d{4}-\d{2}-\d{2}$/.test(a.deadline) ? a.deadline : '9999-12-31';
        const db = b.deadline && /^\d{4}-\d{2}-\d{2}$/.test(b.deadline) ? b.deadline : '9999-12-31';
        return da.localeCompare(db);
      });
    }
    return list.sort((a, b) => (b.original_posted_at || '').localeCompare(a.original_posted_at || ''));
  }, [activeJobs, latestSort]);

  const closingSoonJobs = useMemo(() => {
    return activeJobs
      .filter((j) => {
        if (j.active_status === 'closing_soon') return true;
        const d = getDaysRemaining(j.deadline);
        return d !== null && d >= 0 && d <= 14;
      })
      .sort((a, b) => {
        const da = a.deadline && /^\d{4}-\d{2}-\d{2}$/.test(a.deadline) ? a.deadline : '9999-12-31';
        const db = b.deadline && /^\d{4}-\d{2}-\d{2}$/.test(b.deadline) ? b.deadline : '9999-12-31';
        return da.localeCompare(db);
      });
  }, [activeJobs]);

  // Featured categories computed strictly from real database records
  const featuredCategories = useMemo(() => {
    const isCs = (j: (typeof activeJobs)[number]) =>
      /software|developer|engineer|ai|data|cloud|python|java|computer|tech/i.test(
        `${j.title} ${j.category} ${(j.skills || []).join(' ')} ${(j.qualifications || []).join(' ')}`
      );
    const isGrad = (j: (typeof activeJobs)[number]) =>
      /b\.?tech|b\.?e\.?|bachelor|graduate|degree|m\.?tech|mca|any graduate/i.test(
        `${(j.qualifications || []).join(' ')} ${j.title} ${j.experience}`
      );

    return [
      {
        title: 'Freshers Jobs',
        description: 'Entry-level corporate roles for 0–2 years experience.',
        count: activeJobs.filter((j) => j.is_fresher_friendly || j.category === 'Freshers Jobs').length,
        to: '/categories/freshers-jobs',
      },
      {
        title: 'Internships',
        description: 'Structured industrial, software, and research internships.',
        count: activeJobs.filter((j) => j.job_type === 'Internship' || j.category === 'Internships').length,
        to: '/categories/internships',
      },
      {
        title: 'Apprenticeships',
        description: 'Paid multinational apprenticeship tracks with mentorship.',
        count: activeJobs.filter((j) => j.job_type === 'Apprenticeship' || j.category === 'Apprenticeships').length,
        to: '/categories/apprenticeships',
      },
      {
        title: 'Work From Home',
        description: 'Remote-first roles across engineering and operations.',
        count: activeJobs.filter((j) => j.work_mode === 'Remote' || j.category === 'Work From Home').length,
        to: '/categories/work-from-home',
      },
      {
        title: 'Computer Science Jobs',
        description: 'Software, applied AI, cloud, and data analytics tracks.',
        count: activeJobs.filter(isCs).length,
        to: '/categories/computer-science-jobs',
      },
      {
        title: 'Graduate Opportunities',
        description: 'Verified B.Tech, B.E., and university graduate drives.',
        count: activeJobs.filter(isGrad).length,
        to: '/categories/graduate-opportunities',
      },
      {
        title: 'Government Jobs',
        description: 'Official PSU, scientific research, and public-sector notices.',
        count: activeJobs.filter((j) => j.category === 'Government Jobs').length,
        to: '/categories/government-jobs',
      },
    ];
  }, [activeJobs]);

  const uniqueDates = useMemo(() => {
    const dates = Array.from(new Set(jobs.map((j) => j.original_posted_at).filter(Boolean)));
    return dates.sort((a, b) => b.localeCompare(a)).slice(0, 5);
  }, [jobs]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const params = new URLSearchParams();
    if (queryText.trim()) params.set('q', queryText.trim());
    if (locationText.trim()) params.set('loc', locationText.trim());
    navigate(`/latest-jobs${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <>
      <SeoHead
        title="YugalHire — Find Opportunities. Make Your Next Move."
        description="Your next opportunity starts here. Discover source-verified jobs, internships, apprenticeships, and company career boards on YugalHire."
        canonicalPath="/"
      />

      {/* Hero Section */}
      <section className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Editorial Headline & Discovery Search */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Your next opportunity starts here</span>
                {latestVerifiedDate && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="text-[#667085] dark:text-slate-400 font-medium tabular-nums">
                      Updated {formatReadableDate(latestVerifiedDate)}
                    </span>
                  </>
                )}
              </div>

              <h1 className="mt-3.5 yh-hero-title font-display font-bold text-[#101828] dark:text-white">
                Find opportunities. Make your next move.
              </h1>

              <p className="mt-4 text-base sm:text-[17px] text-[#475467] dark:text-slate-300 max-w-xl leading-relaxed">
                Discover the latest jobs, internships and apprenticeship opportunities from leading
                companies — structured with official eligibility details and direct employer links.
              </p>

              {/* Elevated Integrated Search Bar with Autocomplete */}
              <form
                onSubmit={handleHeroSearch}
                className="mt-7 relative bg-white dark:bg-[#172033] border border-[#D0D5DD] dark:border-[#2C3A57] rounded-xl p-2 shadow-sm grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <div className="sm:col-span-6 relative">
                  <Search className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={queryText}
                    onChange={(e) => {
                      setQueryText(e.target.value);
                      setShowSuggestions(true);
                    }}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                    placeholder="Role, company, or skill (e.g. Deloitte, AI)"
                    aria-label="Search by role, company, or keyword"
                    className="w-full min-h-[44px] pl-10 pr-3 py-2.5 bg-transparent rounded-lg text-sm text-[#101828] dark:text-white placeholder:text-[#667085] dark:placeholder:text-slate-400 focus:outline-none focus:bg-[#F7F9FC] dark:focus:bg-[#101828]"
                  />

                  {showSuggestions && autocompleteSuggestions.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Search suggestions"
                      className="absolute left-0 right-0 top-full mt-2 z-30 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl shadow-xl overflow-hidden py-1.5"
                    >
                      {autocompleteSuggestions.map((item) => (
                        <Link
                          key={`${item.to}-${item.label}`}
                          to={item.to}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#F7F9FC] dark:hover:bg-[#172033] transition-colors"
                        >
                          <span className="text-xs font-semibold text-[#101828] dark:text-white truncate">
                            {item.label}
                          </span>
                          <span className="text-[11px] text-[#667085] dark:text-slate-400 truncate shrink-0">
                            {item.sub}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-4 relative sm:border-l border-[#E4E7EC] dark:border-[#232F46] sm:pl-2">
                  <MapPin className="w-4 h-4 text-[#667085] absolute left-3.5 sm:left-5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    aria-label="Select location"
                    className="w-full min-h-[44px] pl-10 pr-3 py-2.5 bg-transparent rounded-lg text-sm text-[#344054] dark:text-slate-200 focus:outline-none focus:bg-[#F7F9FC] dark:focus:bg-[#101828]"
                  >
                    <option value="">All locations</option>
                    {availableLocations.map((loc) => (
                      <option key={loc} value={loc} className="dark:bg-[#101828]">
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#101828] dark:bg-[#13B89A] text-white dark:text-[#101828] text-sm font-semibold rounded-lg hover:bg-[#172033] dark:hover:bg-[#0E967D] transition-colors whitespace-nowrap"
                  >
                    Search
                  </button>
                </div>
              </form>

              {/* Quick Category Shortcuts */}
              <div className="mt-5 flex items-center gap-x-4 gap-y-2 text-xs overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <span className="text-[#667085] dark:text-slate-400 font-medium whitespace-nowrap shrink-0">
                  Quick tracks:
                </span>
                {QUICK_SHORTCUTS.map((track) => (
                  <Link
                    key={track.to}
                    to={track.to}
                    className="font-semibold text-[#344054] dark:text-slate-200 hover:text-[#0B7A66] dark:hover:text-[#2DD4BF] transition-colors whitespace-nowrap shrink-0"
                  >
                    {track.label}
                  </Link>
                ))}
              </div>

              {/* Compact Mobile Spotlight Card (mirrors desktop right panel on <640px screens) */}
              {activeJobs.length > 0 && (
                <div className="sm:hidden mt-6 rounded-xl bg-[#101828] dark:bg-[#172033] border border-[#1D2939] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#2DD4BF]">Direct Employer Verification</span>
                    <Link to="/latest-jobs" className="text-slate-300 font-medium underline">
                      Browse all
                    </Link>
                  </div>
                  <div className="space-y-2">
                    {activeJobs.slice(0, 2).map((item) => (
                      <Link
                        key={item.id}
                        to={`/jobs/${item.slug}`}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-white/6 border border-white/10"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {item.company_name} · {item.location}
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-[#2DD4BF] whitespace-nowrap shrink-0">
                          {item.job_type}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Restrained Abstract Geometric Brand Visual (Precision SVG — No Generic Stock Photos) */}
            <div className="lg:col-span-5 hidden sm:flex">
              <div className="w-full h-full min-h-[300px] rounded-xl bg-[#101828] dark:bg-[#172033] border border-[#1D2939] dark:border-[#232F46] p-7 flex flex-col justify-between relative overflow-hidden">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 420 320"
                  fill="none"
                  className="absolute inset-0 w-full h-full opacity-90 pointer-events-none"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <defs>
                    <pattern id="yh-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#1E293B" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="420" height="320" fill="url(#yh-grid)" />
                  <circle cx="330" cy="86" r="110" stroke="#13B89A" strokeOpacity="0.22" strokeWidth="1" />
                  <circle cx="330" cy="86" r="66" stroke="#13B89A" strokeOpacity="0.35" strokeWidth="1" />
                  <path
                    d="M44 252 L138 188 L224 208 L330 86"
                    stroke="#13B89A"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="138" cy="188" r="4" fill="#13B89A" />
                  <circle cx="224" cy="208" r="4" fill="#13B89A" />
                  <circle cx="330" cy="86" r="6" fill="#13B89A" />
                  <rect x="44" y="54" width="136" height="10" rx="3" fill="#1E293B" />
                  <rect x="44" y="74" width="92" height="8" rx="3" fill="#1E293B" />
                </svg>

                <div className="relative z-10">
                  <div className="text-xs font-medium text-[#2DD4BF]">
                    Direct Employer Verification
                  </div>
                  <p className="mt-2 text-lg font-display font-semibold text-white leading-snug max-w-xs">
                    Every listing links directly to the employer’s official career portal.
                  </p>
                </div>

                {/* Live Sample Preview Rows Derived From Real Database */}
                <div className="relative z-10 mt-6 space-y-2.5">
                  {activeJobs.slice(0, 3).map((item) => (
                    <Link
                      key={item.id}
                      to={`/jobs/${item.slug}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white/6 hover:bg-white/10 border border-white/10 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                        <div className="text-[11px] text-slate-300 truncate">
                          {item.company_name} · {item.location}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#2DD4BF] whitespace-nowrap shrink-0">
                        {item.job_type}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Trust & Discovery Strip (100% Real Database Statistics) */}
          <div className="mt-10 pt-8 border-t border-[#E4E7EC] dark:border-[#232F46] grid grid-cols-2 lg:grid-cols-4 gap-6 tabular-nums">
            <div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-[#101828] dark:text-white">
                {loading ? '—' : activeJobs.length}
              </div>
              <div className="mt-1 text-xs font-medium text-[#667085] dark:text-slate-400">
                Active opportunities
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-[#101828] dark:text-white">
                {loading ? '—' : companiesHiringCount}
              </div>
              <div className="mt-1 text-xs font-medium text-[#667085] dark:text-slate-400">
                Companies hiring
              </div>
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-display font-bold text-[#0B7A66] dark:text-[#2DD4BF]">
                {loading ? '—' : fresherCount}
              </div>
              <div className="mt-1 text-xs font-medium text-[#667085] dark:text-slate-400">
                Fresher-friendly openings
              </div>
            </div>
            <div>
              <div className="text-lg sm:text-xl font-display font-bold text-[#101828] dark:text-white leading-9">
                {latestVerifiedDate ? formatReadableDate(latestVerifiedDate) : 'Live'}
              </div>
              <div className="mt-1 text-xs font-medium text-[#667085] dark:text-slate-400">
                Latest verified update
              </div>
            </div>
          </div>

          {isPreviewFallback && (
            <div className="mt-7 px-4 py-3 bg-[#E9FAF5] dark:bg-[#13B89A]/12 border border-[#13B89A]/30 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#101828] dark:text-slate-200">
              <span>
                Showing starter catalog while Firestore initializes. Sign in to the Admin Console to seed or publish live AI-researched openings.
              </span>
              <Link to="/admin" className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF] underline whitespace-nowrap">
                Open Admin Console
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Date-Wise Chronological Archive Strip */}
      {uniqueDates.length > 0 && (
        <section className="bg-[#F2F5FA] dark:bg-[#0E1626] border-b border-[#E4E7EC] dark:border-[#232F46]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-x-4 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#101828] dark:text-white whitespace-nowrap shrink-0">
                <Calendar className="w-3.5 h-3.5 text-[#0B7A66] dark:text-[#2DD4BF]" />
                Date-Wise Archive:
              </span>
              {uniqueDates.map((d) => {
                const [y, m, day] = d.split('-');
                return (
                  <Link
                    key={d}
                    to={`/latest-jobs/${y}/${m}/${day}`}
                    className="text-[#475467] dark:text-slate-300 hover:text-[#0B7A66] dark:hover:text-[#2DD4BF] font-medium tabular-nums transition-colors whitespace-nowrap shrink-0"
                  >
                    {formatReadableDate(d)}
                  </Link>
                );
              })}
            </div>
            <Link
              to="/latest-jobs"
              className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline whitespace-nowrap self-start sm:self-auto"
            >
              Full chronological board →
            </Link>
          </div>
        </section>
      )}

      {/* Main Discovery Sections */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 lg:py-16 space-y-12 sm:space-y-16 lg:space-y-20">
        {/* 1. Latest Active Openings */}
        <section>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#232F46]">
            <div>
              <h2 className="yh-section-title font-display font-bold text-[#101828] dark:text-white">
                Latest Active Openings
              </h2>
              <p className="mt-1 text-sm text-[#667085] dark:text-slate-400">
                Verified opportunities ordered by original employer announcement date.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F2F5FA] dark:bg-[#172033] rounded-lg border border-[#E4E7EC] dark:border-[#232F46]">
                {(
                  [
                    { id: 'newest', label: 'Newest' },
                    { id: 'deadline', label: 'Closing Soon' },
                    { id: 'company', label: 'Company A–Z' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLatestSort(opt.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      latestSort === opt.id
                        ? 'bg-white dark:bg-[#101828] text-[#101828] dark:text-white shadow-xs'
                        : 'text-[#667085] dark:text-slate-400 hover:text-[#101828] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <Link
                to="/latest-jobs"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
              >
                View all openings <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {loading
              ? Array.from({ length: 6 }).map((_, idx) => <JobCardSkeleton key={idx} />)
              : sortedLatestJobs.slice(0, visibleLatestCount).map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    companyBrandColor={companyColors.get(job.company_slug)}
                  />
                ))}
          </div>

          {!loading && sortedLatestJobs.length > visibleLatestCount && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleLatestCount((c) => c + 6)}
                className="px-5 py-2.5 text-sm font-semibold text-[#101828] dark:text-white bg-white dark:bg-[#101828] border border-[#D0D5DD] dark:border-[#232F46] rounded-lg hover:bg-[#F7F9FC] dark:hover:bg-[#172033] transition-colors"
              >
                Load more openings ({sortedLatestJobs.length - visibleLatestCount} remaining)
              </button>
            </div>
          )}
        </section>

        {/* 2. Featured Categories (Real Filtered Counts) */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#232F46]">
            <div>
              <h2 className="yh-section-title font-display font-bold text-[#101828] dark:text-white">
                Browse by Category
              </h2>
              <p className="mt-1 text-sm text-[#667085] dark:text-slate-400">
                Real-time active counts across career stages, work modes, and technical tracks.
              </p>
            </div>
            <Link
              to="/latest-jobs"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
            >
              Advanced filters <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredCategories.map((cat) => (
              <Link
                key={cat.title}
                to={cat.to}
                className="group yh-card-interactive bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] hover:border-[#13B89A]/60 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-display font-bold text-[#101828] dark:text-white group-hover:text-[#0B7A66] dark:group-hover:text-[#2DD4BF] transition-colors">
                      {cat.title}
                    </h3>
                    <span className="text-xs font-semibold tabular-nums text-[#0B7A66] dark:text-[#2DD4BF]">
                      {cat.count}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#667085] dark:text-slate-400 leading-relaxed">
                    {cat.description}
                  </p>
                </div>
                <div className="text-xs font-semibold text-[#344054] dark:text-slate-300 group-hover:text-[#101828] dark:group-hover:text-white inline-flex items-center gap-1">
                  Explore track
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 3. Top Companies Hiring */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#232F46]">
            <div>
              <h2 className="yh-section-title font-display font-bold text-[#101828] dark:text-white">
                Top Companies Hiring
              </h2>
              <p className="mt-1 text-sm text-[#667085] dark:text-slate-400">
                Dedicated employer career hubs organizing active roles, internships, and apprenticeships.
              </p>
            </div>
            <Link
              to="/companies"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
            >
              View all companies <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {companies.slice(0, 8).map((company) => {
              const companyActive = activeJobs.filter((j) => j.company_slug === company.slug);
              const types = Array.from(new Set(companyActive.map((j) => j.job_type))).slice(0, 2);
              return (
                <Link
                  key={company.id}
                  to={`/companies/${company.slug}`}
                  className="group yh-card-interactive bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] hover:border-[#D0D5DD] dark:hover:border-slate-600 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <CompanyLogo
                      name={company.name}
                      logo={company.logo}
                      brandColor={company.brand_color}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-display font-bold text-[#101828] dark:text-white group-hover:text-[#0B7A66] dark:group-hover:text-[#2DD4BF] transition-colors truncate">
                        {company.name}
                      </h3>
                      <p className="text-xs text-[#667085] dark:text-slate-400 truncate mt-0.5">
                        {company.industry || 'Global Employer'}
                      </p>
                      {types.length > 0 && (
                        <p className="text-[11px] text-[#475467] dark:text-slate-300 mt-1.5 truncate">
                          {types.join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#F2F5FA] dark:border-[#1D2939] flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF] tabular-nums">
                      {companyActive.length} active {companyActive.length === 1 ? 'opening' : 'openings'}
                    </span>
                    <span className="text-[#667085] dark:text-slate-400 group-hover:text-[#101828] dark:group-hover:text-white">
                      Visit hub →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 4. Closing Soon (Honest Deadlines Only) */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#232F46]">
            <div>
              <h2 className="yh-section-title font-display font-bold text-[#101828] dark:text-white">
                Closing Soon
              </h2>
              <p className="mt-1 text-sm text-[#667085] dark:text-slate-400">
                Active roles approaching their verified official application deadline.
              </p>
            </div>
            <Link
              to="/latest-jobs?sort=deadline"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
            >
              View all upcoming deadlines <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {closingSoonJobs.length === 0 ? (
            <div className="mt-6 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-8 text-sm text-[#667085] dark:text-slate-400 text-center">
              No active openings currently have an imminent closing deadline.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {closingSoonJobs.slice(0, 4).map((job) => {
                const daysLeft = getDaysRemaining(job.deadline);
                return (
                  <Link
                    key={job.id}
                    to={`/jobs/${job.slug}`}
                    className="group yh-card-interactive bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] hover:border-amber-300 dark:hover:border-amber-700 rounded-xl p-5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <CompanyLogo
                        name={job.company_name}
                        logo={job.company_logo}
                        brandColor={companyColors.get(job.company_slug)}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs text-[#667085] dark:text-slate-400 truncate">
                          <span className="font-semibold text-[#344054] dark:text-slate-200">
                            {job.company_name}
                          </span>
                          {' · '}
                          <span>{job.location}</span>
                        </div>
                        <h3 className="mt-0.5 text-sm font-display font-bold text-[#101828] dark:text-white group-hover:text-[#0B7A66] dark:group-hover:text-[#2DD4BF] truncate">
                          {job.title}
                        </h3>
                        <div className="mt-1.5 text-xs text-[#0B7A66] dark:text-[#2DD4BF] font-medium">
                          {job.verification_status === 'verified' ? 'Verified active' : 'Active opening'}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {daysLeft !== null && daysLeft >= 0
                            ? daysLeft === 0
                              ? 'Closes today'
                              : `${daysLeft}d left`
                            : 'Closing soon'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#667085] dark:text-slate-400">
                        {formatReadableDate(job.deadline)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. Career Resources */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#232F46]">
            <div>
              <h2 className="yh-section-title font-display font-bold text-[#101828] dark:text-white">
                Career Resources &amp; Preparation Guides
              </h2>
              <p className="mt-1 text-sm text-[#667085] dark:text-slate-400">
                Actionable guides on application workflows, ATS readiness, and technical interviews.
              </p>
            </div>
            <Link
              to="/career-resources"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
            >
              All guides <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {careerResources.slice(0, 3).map((article) => (
              <Link
                key={article.id}
                to={`/career-resources/${article.slug}`}
                className="group yh-card-interactive bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#F2F5FA] dark:bg-[#172033] overflow-hidden">
                  {article.image_url ? (
                    <img
                      src={resolvePublicAssetUrl(article.image_url)}
                      alt={article.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#101828]" />
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-xs text-[#667085] dark:text-slate-400">
                      <span className="font-semibold text-[#0B7A66] dark:text-[#2DD4BF]">
                        {article.category}
                      </span>
                      {' · '}
                      <span>{article.read_time || '5 min read'}</span>
                      {' · '}
                      <span className="tabular-nums">{formatReadableDate(article.published_at)}</span>
                    </div>
                    <h3 className="mt-2 text-base font-display font-bold text-[#101828] dark:text-white group-hover:text-[#0B7A66] dark:group-hover:text-[#2DD4BF] transition-colors leading-snug">
                      {article.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#475467] dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#F2F5FA] dark:border-[#1D2939] text-xs font-semibold text-[#101828] dark:text-white">
                    Read guide →
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
