import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Calendar, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { usePublicData } from '../../context/PublicDataContext';
import { JobCard, JobCardSkeleton } from '../../components/JobCard';
import { SeoHead } from '../../components/SeoHead';
import { getDaysRemaining } from '../../components/VerificationIndicator';
import { formatReadableDate, todayIsoDate } from '../../utils/deterministic';

const CATEGORY_MAP: Record<string, { label: string; description: string }> = {
  'latest-jobs': {
    label: 'Latest Jobs & Chronological Board',
    description:
      'Verified active openings, internships, and apprenticeships ordered by original employer announcement date.',
  },
  internships: {
    label: 'Internships',
    description: 'Verified industrial, engineering, and seasonal internship opportunities.',
  },
  'freshers-jobs': {
    label: 'Freshers Jobs',
    description: 'Entry-level graduate roles and off-campus drives suited for 0–2 years experience.',
  },
  apprenticeships: {
    label: 'Apprenticeships',
    description: 'Structured corporate apprenticeship programs across leading multinational companies.',
  },
  'work-from-home': {
    label: 'Work From Home',
    description: 'Verified remote and distributed roles across software, analytics, and operations.',
  },
  'computer-science-jobs': {
    label: 'Computer Science & Technology Jobs',
    description: 'Software engineering, applied AI, cloud, and data roles from verified employers.',
  },
  'graduate-opportunities': {
    label: 'Graduate Opportunities',
    description: 'Degree-qualified openings for B.Tech, B.E., and university graduates.',
  },
  'government-jobs': {
    label: 'Government Jobs',
    description: 'Verified PSU, scientific institute, and official public-sector recruitment notices.',
  },
};

type DateRangePreset = 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'year';
const PAGE_SIZE = 9;

export function JobBoardPage() {
  const { year, month, day, categorySlug } = useParams<{
    year?: string;
    month?: string;
    day?: string;
    categorySlug?: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { jobs, companies, loading, error, refreshPublicData } = usePublicData();

  const dateFilter =
    year && month && day
      ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
      : '';

  const [keyword, setKeyword] = useState(searchParams.get('q') || '');
  const [locationFilter, setLocationFilter] = useState(searchParams.get('loc') || '');
  const [qualificationFilter, setQualificationFilter] = useState(searchParams.get('qual') || '');
  const [gradYearFilter, setGradYearFilter] = useState(searchParams.get('grad') || '');
  const [companyFilter, setCompanyFilter] = useState(searchParams.get('company') || 'all');
  const [jobTypeFilter, setJobTypeFilter] = useState(searchParams.get('type') || 'all');
  const [experienceLevel, setExperienceLevel] = useState(searchParams.get('exp') || 'all');
  const [workModeFilter, setWorkModeFilter] = useState(searchParams.get('mode') || 'all');
  const [dateRange, setDateRange] = useState<DateRangePreset>(
    (searchParams.get('range') as DateRangePreset) || 'all'
  );
  const [deadlineFilter, setDeadlineFilter] = useState(searchParams.get('deadline') || 'all');
  const [includeExpired, setIncludeExpired] = useState(searchParams.get('expired') === '1');
  const [sortBy, setSortBy] = useState<'newest' | 'deadline' | 'relevance'>(
    (searchParams.get('sort') as 'newest' | 'deadline' | 'relevance') || 'newest'
  );
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync key filters to URL query parameters so searches remain shareable
  useEffect(() => {
    const next = new URLSearchParams();
    if (keyword.trim()) next.set('q', keyword.trim());
    if (locationFilter.trim()) next.set('loc', locationFilter.trim());
    if (qualificationFilter.trim()) next.set('qual', qualificationFilter.trim());
    if (gradYearFilter.trim()) next.set('grad', gradYearFilter.trim());
    if (companyFilter !== 'all') next.set('company', companyFilter);
    if (jobTypeFilter !== 'all') next.set('type', jobTypeFilter);
    if (experienceLevel !== 'all') next.set('exp', experienceLevel);
    if (workModeFilter !== 'all') next.set('mode', workModeFilter);
    if (dateRange !== 'all') next.set('range', dateRange);
    if (deadlineFilter !== 'all') next.set('deadline', deadlineFilter);
    if (includeExpired) next.set('expired', '1');
    if (sortBy !== 'newest') next.set('sort', sortBy);
    setSearchParams(next, { replace: true });
  }, [
    keyword,
    locationFilter,
    qualificationFilter,
    gradYearFilter,
    companyFilter,
    jobTypeFilter,
    experienceLevel,
    workModeFilter,
    dateRange,
    deadlineFilter,
    includeExpired,
    sortBy,
    setSearchParams,
  ]);

  const companyColors = useMemo(() => {
    const m = new Map<string, string>();
    companies.forEach((c) => m.set(c.slug, c.brand_color || '#101828'));
    return m;
  }, [companies]);

  const availableDates = useMemo(() => {
    const counts = new Map<string, number>();
    jobs.forEach((j) => {
      if (j.original_posted_at) {
        counts.set(j.original_posted_at, (counts.get(j.original_posted_at) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 10);
  }, [jobs]);

  const distinctLocations = useMemo(() => {
    const s = new Set<string>();
    jobs.forEach((j) => {
      if (j.location && j.location !== 'Not Specified') s.add(j.location);
    });
    return Array.from(s).sort();
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const qual = qualificationFilter.trim().toLowerCase();
    const grad = gradYearFilter.trim().toLowerCase();
    const today = todayIsoDate();
    const nowDate = new Date(`${today}T00:00:00Z`);

    const list = jobs.filter((job) => {
      if (
        !includeExpired &&
        !dateFilter &&
        (job.active_status === 'expired' || job.active_status === 'closed')
      ) {
        return false;
      }
      if (dateFilter && job.original_posted_at !== dateFilter) return false;

      if (categorySlug && categorySlug !== 'latest-jobs') {
        if (categorySlug === 'internships' && job.job_type !== 'Internship' && job.category !== 'Internships')
          return false;
        if (categorySlug === 'freshers-jobs' && !job.is_fresher_friendly && job.category !== 'Freshers Jobs')
          return false;
        if (
          categorySlug === 'apprenticeships' &&
          job.job_type !== 'Apprenticeship' &&
          job.category !== 'Apprenticeships'
        )
          return false;
        if (categorySlug === 'work-from-home' && job.work_mode !== 'Remote' && job.category !== 'Work From Home')
          return false;
        if (categorySlug === 'government-jobs' && job.category !== 'Government Jobs') return false;
        if (
          categorySlug === 'computer-science-jobs' &&
          !/software|developer|engineer|ai|data|cloud|python|java|computer|tech/i.test(
            `${job.title} ${job.category} ${(job.skills || []).join(' ')} ${(job.qualifications || []).join(' ')}`
          )
        )
          return false;
        if (
          categorySlug === 'graduate-opportunities' &&
          !/b\.?tech|b\.?e\.?|bachelor|graduate|degree|m\.?tech|mca|any graduate/i.test(
            `${(job.qualifications || []).join(' ')} ${job.title} ${job.experience}`
          )
        )
          return false;
      }

      if (companyFilter !== 'all' && job.company_slug !== companyFilter) return false;
      if (jobTypeFilter !== 'all' && job.job_type !== jobTypeFilter) return false;
      if (workModeFilter !== 'all' && job.work_mode !== workModeFilter) return false;
      if (experienceLevel === 'fresher' && !job.is_fresher_friendly) return false;
      if (experienceLevel === 'experienced' && job.is_fresher_friendly) return false;

      if (dateRange !== 'all' && job.original_posted_at) {
        const posted = new Date(`${job.original_posted_at}T00:00:00Z`);
        if (!Number.isNaN(posted.getTime())) {
          const diffDays = Math.floor((nowDate.getTime() - posted.getTime()) / (1000 * 60 * 60 * 24));
          if (dateRange === 'today' && diffDays !== 0) return false;
          if (dateRange === 'yesterday' && diffDays !== 1) return false;
          if (dateRange === 'week' && (diffDays < 0 || diffDays > 7)) return false;
          if (dateRange === 'month' && (diffDays < 0 || diffDays > 31)) return false;
          if (dateRange === 'year' && posted.getUTCFullYear() !== nowDate.getUTCFullYear()) return false;
        }
      }

      if (deadlineFilter === 'has_deadline' && (!job.deadline || job.deadline === 'Not Specified')) {
        return false;
      }
      if (deadlineFilter === 'closing_7d') {
        const d = getDaysRemaining(job.deadline);
        if (job.active_status !== 'closing_soon' && (d === null || d < 0 || d > 7)) return false;
      }

      if (q) {
        const hay = [
          job.title,
          job.company_name,
          job.location,
          job.category,
          job.job_type,
          job.summary,
          ...(job.skills || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (loc && !job.location.toLowerCase().includes(loc)) return false;
      if (qual) {
        const qHay = [...(job.qualifications || []), ...(job.eligibility_criteria || [])]
          .join(' ')
          .toLowerCase();
        if (!qHay.includes(qual)) return false;
      }
      if (grad && !(job.graduation_year || '').toLowerCase().includes(grad)) return false;
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'deadline') {
        const da = a.deadline && /^\d{4}-\d{2}-\d{2}$/.test(a.deadline) ? a.deadline : '9999-12-31';
        const db = b.deadline && /^\d{4}-\d{2}-\d{2}$/.test(b.deadline) ? b.deadline : '9999-12-31';
        return da.localeCompare(db);
      }
      if (sortBy === 'relevance' && q) {
        const score = (j: typeof a) =>
          (j.title.toLowerCase().includes(q) ? 3 : 0) +
          (j.company_name.toLowerCase().includes(q) ? 2 : 0) +
          (j.verification_status === 'verified' ? 1 : 0);
        return score(b) - score(a);
      }
      return (b.original_posted_at || '').localeCompare(a.original_posted_at || '');
    });
  }, [
    jobs,
    includeExpired,
    dateFilter,
    categorySlug,
    companyFilter,
    jobTypeFilter,
    workModeFilter,
    experienceLevel,
    dateRange,
    deadlineFilter,
    keyword,
    locationFilter,
    qualificationFilter,
    gradYearFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedJobs = filteredJobs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const meta = dateFilter
    ? {
        label: `Openings Announced ${formatReadableDate(dateFilter)}`,
        description: `Chronological archive for ${formatReadableDate(dateFilter)} based on original official posting dates (never substituted with upload date).`,
      }
    : CATEGORY_MAP[categorySlug || 'latest-jobs'] || CATEGORY_MAP['latest-jobs'];

  const activeChips: { key: string; label: string; clear: () => void }[] = [];
  if (keyword.trim()) activeChips.push({ key: 'q', label: `Keyword: ${keyword}`, clear: () => setKeyword('') });
  if (locationFilter.trim())
    activeChips.push({ key: 'loc', label: `Location: ${locationFilter}`, clear: () => setLocationFilter('') });
  if (companyFilter !== 'all') {
    const compName = companies.find((c) => c.slug === companyFilter)?.name || companyFilter;
    activeChips.push({ key: 'company', label: `Company: ${compName}`, clear: () => setCompanyFilter('all') });
  }
  if (jobTypeFilter !== 'all')
    activeChips.push({ key: 'type', label: `Type: ${jobTypeFilter}`, clear: () => setJobTypeFilter('all') });
  if (experienceLevel !== 'all')
    activeChips.push({
      key: 'exp',
      label: experienceLevel === 'fresher' ? 'Fresher-Friendly' : 'Experienced',
      clear: () => setExperienceLevel('all'),
    });
  if (workModeFilter !== 'all')
    activeChips.push({ key: 'mode', label: `Mode: ${workModeFilter}`, clear: () => setWorkModeFilter('all') });
  if (qualificationFilter.trim())
    activeChips.push({
      key: 'qual',
      label: `Degree: ${qualificationFilter}`,
      clear: () => setQualificationFilter(''),
    });
  if (gradYearFilter.trim())
    activeChips.push({
      key: 'grad',
      label: `Batch: ${gradYearFilter}`,
      clear: () => setGradYearFilter(''),
    });
  if (dateRange !== 'all')
    activeChips.push({ key: 'range', label: `Posted: ${dateRange}`, clear: () => setDateRange('all') });
  if (deadlineFilter !== 'all')
    activeChips.push({
      key: 'deadline',
      label: deadlineFilter === 'closing_7d' ? 'Closing in 7 days' : 'Has official deadline',
      clear: () => setDeadlineFilter('all'),
    });
  if (includeExpired)
    activeChips.push({
      key: 'expired',
      label: 'Including expired archive',
      clear: () => setIncludeExpired(false),
    });

  const resetFilters = () => {
    setKeyword('');
    setLocationFilter('');
    setQualificationFilter('');
    setGradYearFilter('');
    setCompanyFilter('all');
    setJobTypeFilter('all');
    setExperienceLevel('all');
    setWorkModeFilter('all');
    setDateRange('all');
    setDeadlineFilter('all');
    setIncludeExpired(false);
    setSortBy('newest');
    setPage(1);
  };

  const filterFormBody = (
    <div className="space-y-5 text-xs">
      <div>
        <label htmlFor="f-company" className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
          Company
        </label>
        <select
          id="f-company"
          value={companyFilter}
          onChange={(e) => {
            setCompanyFilter(e.target.value);
            setPage(1);
          }}
          className="w-full min-h-[40px] px-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
        >
          <option value="all">All companies</option>
          {companies.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="f-type" className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
          Employment Type
        </label>
        <select
          id="f-type"
          value={jobTypeFilter}
          onChange={(e) => {
            setJobTypeFilter(e.target.value);
            setPage(1);
          }}
          className="w-full min-h-[40px] px-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
        >
          <option value="all">All types</option>
          <option value="Full-Time">Full-Time</option>
          <option value="Internship">Internship</option>
          <option value="Apprenticeship">Apprenticeship</option>
          <option value="Contract">Contract</option>
        </select>
      </div>

      <div>
        <span className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
          Experience Track
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F5FA] dark:bg-[#172033] rounded-lg">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'fresher', label: 'Fresher' },
              { id: 'experienced', label: 'Exp.' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setExperienceLevel(opt.id);
                setPage(1);
              }}
              className={`py-1.5 rounded-md font-semibold transition-colors ${
                experienceLevel === opt.id
                  ? 'bg-white dark:bg-[#101828] text-[#101828] dark:text-white shadow-xs'
                  : 'text-[#667085] dark:text-slate-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
          Work Mode
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {(['all', 'Remote', 'Hybrid', 'On-Site'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setWorkModeFilter(mode);
                setPage(1);
              }}
              className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border font-semibold transition-colors ${
                workModeFilter === mode
                  ? 'bg-[#101828] dark:bg-[#13B89A] text-white dark:text-[#101828] border-transparent'
                  : 'bg-white dark:bg-[#172033] border-[#E4E7EC] dark:border-[#232F46] text-[#344054] dark:text-slate-300 hover:bg-[#F7F9FC]'
              }`}
            >
              {mode === 'all' ? 'Any Mode' : mode}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="f-location" className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
          Location
        </label>
        <input
          id="f-location"
          list="yh-locations-list"
          type="text"
          value={locationFilter}
          onChange={(e) => {
            setLocationFilter(e.target.value);
            setPage(1);
          }}
          placeholder="City or Remote"
          className="w-full min-h-[40px] px-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
        />
        <datalist id="yh-locations-list">
          {distinctLocations.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="f-qual" className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
            Qualification
          </label>
          <input
            id="f-qual"
            type="text"
            value={qualificationFilter}
            onChange={(e) => {
              setQualificationFilter(e.target.value);
              setPage(1);
            }}
            placeholder="B.Tech, MBA"
            className="w-full min-h-[40px] px-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
          />
        </div>
        <div>
          <label htmlFor="f-grad" className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
            Grad Year
          </label>
          <input
            id="f-grad"
            type="text"
            value={gradYearFilter}
            onChange={(e) => {
              setGradYearFilter(e.target.value);
              setPage(1);
            }}
            placeholder="2025, 2026"
            className="w-full min-h-[40px] px-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
          />
        </div>
      </div>

      <div>
        <label htmlFor="f-date" className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
          Date Posted (Original Announcement)
        </label>
        <select
          id="f-date"
          value={dateRange}
          onChange={(e) => {
            setDateRange(e.target.value as DateRangePreset);
            setPage(1);
          }}
          className="w-full min-h-[40px] px-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
        >
          <option value="all">Any date</option>
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="week">This week (7 days)</option>
          <option value="month">This month (31 days)</option>
          <option value="year">This year</option>
        </select>
      </div>

      <div>
        <label htmlFor="f-deadline" className="block font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
          Application Deadline
        </label>
        <select
          id="f-deadline"
          value={deadlineFilter}
          onChange={(e) => {
            setDeadlineFilter(e.target.value);
            setPage(1);
          }}
          className="w-full min-h-[40px] px-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white"
        >
          <option value="all">Any deadline</option>
          <option value="closing_7d">Closing within 7 days</option>
          <option value="has_deadline">Official deadline listed</option>
        </select>
      </div>

      <label className="flex items-center gap-2.5 pt-2 border-t border-[#E4E7EC] dark:border-[#232F46] text-xs font-medium text-[#344054] dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={includeExpired}
          onChange={(e) => {
            setIncludeExpired(e.target.checked);
            setPage(1);
          }}
          className="w-4 h-4 rounded border-[#D0D5DD] accent-[#13B89A]"
        />
        <span>Include expired &amp; closed archive</span>
      </label>

      {activeChips.length > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold text-[#344054] dark:text-slate-200 border border-[#D0D5DD] dark:border-[#232F46] rounded-lg hover:bg-[#F7F9FC] dark:hover:bg-[#172033]"
        >
          Clear all filters ({activeChips.length})
        </button>
      )}
    </div>
  );

  return (
    <>
      <SeoHead title={`${meta.label} | YugalHire`} description={meta.description} />

      {/* Page Header & Chronological Archive Strip */}
      <div className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9">
          <nav aria-label="Breadcrumb" className="text-xs text-[#667085] dark:text-slate-400 flex items-center gap-2">
            <Link to="/" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Home</Link>
            <span>/</span>
            <Link to="/latest-jobs" className="hover:text-[#0B7A66] dark:hover:text-[#2DD4BF]">Jobs</Link>
            {(categorySlug || dateFilter) && (
              <>
                <span>/</span>
                <span className="text-[#101828] dark:text-white font-medium">{meta.label}</span>
              </>
            )}
          </nav>

          <div className="mt-3.5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h1 className="yh-page-title font-display font-bold text-[#101828] dark:text-white">
                {meta.label}
              </h1>
              <p className="mt-2 text-sm text-[#667085] dark:text-slate-400 max-w-2xl">
                {meta.description}
              </p>
            </div>
            <div className="text-xs text-[#667085] dark:text-slate-400 tabular-nums">
              Showing <span className="font-semibold text-[#101828] dark:text-white">{filteredJobs.length}</span>{' '}
              verified {filteredJobs.length === 1 ? 'opening' : 'openings'}
            </div>
          </div>

          {/* Date-Wise Chronological Archive Navigation */}
          <div className="mt-6 pt-5 border-t border-[#F2F5FA] dark:border-[#1D2939] flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#344054] dark:text-slate-200 mr-1">
              <Calendar className="w-3.5 h-3.5 text-[#0B7A66] dark:text-[#2DD4BF]" />
              Date Archive:
            </span>
            <Link
              to="/latest-jobs"
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                !dateFilter && !categorySlug
                  ? 'bg-[#101828] dark:bg-[#13B89A] text-white dark:text-[#101828]'
                  : 'bg-[#F2F5FA] dark:bg-[#172033] text-[#344054] dark:text-slate-300 hover:bg-[#E4E7EC] dark:hover:bg-[#232F46]'
              }`}
            >
              All Dates
            </Link>
            {availableDates.map(([dateStr, count]) => {
              const [y, m, d] = dateStr.split('-');
              const isSelected = dateFilter === dateStr;
              return (
                <Link
                  key={dateStr}
                  to={`/latest-jobs/${y}/${m}/${d}`}
                  className={`px-3 py-1.5 rounded-lg font-medium tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-[#0B7A66] text-white'
                      : 'bg-[#F2F5FA] dark:bg-[#172033] text-[#344054] dark:text-slate-300 hover:bg-[#E4E7EC] dark:hover:bg-[#232F46]'
                  }`}
                >
                  {formatReadableDate(dateStr)} ({count})
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Discovery Grid: Left Filter Sidebar (Desktop) + Results Column */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-20 bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-5">
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[#F2F5FA] dark:border-[#1D2939]">
              <h2 className="text-sm font-display font-bold text-[#101828] dark:text-white">
                Refine Results
              </h2>
              {activeChips.length > 0 && (
                <span className="text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] tabular-nums">
                  {activeChips.length} active
                </span>
              )}
            </div>
            {filterFormBody}
          </aside>

          {/* Results Column */}
          <div className="lg:col-span-9 space-y-5 min-w-0">
            {/* Search & Sort Bar */}
            <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => {
                    setKeyword(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by job title, company, or skill..."
                  aria-label="Search job title, company, or skill"
                  className="w-full min-h-[42px] pl-10 pr-3 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-sm text-[#101828] dark:text-white placeholder:text-[#667085]"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 py-2 text-xs font-semibold text-[#101828] dark:text-white bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Filters</span>
                  {activeChips.length > 0 && (
                    <span className="tabular-nums text-[#0B7A66] dark:text-[#2DD4BF]">
                      ({activeChips.length})
                    </span>
                  )}
                </button>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'deadline' | 'relevance')}
                  aria-label="Sort results"
                  className="flex-1 sm:flex-initial min-h-[42px] px-3.5 py-2 bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-xs font-semibold text-[#344054] dark:text-slate-200"
                >
                  <option value="newest">Sort: Newest Posted</option>
                  <option value="deadline">Sort: Closing Soonest</option>
                  <option value="relevance">Sort: Relevance</option>
                </select>
              </div>
            </div>

            {/* Active Interactive Filter Chips */}
            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                      chip.clear();
                      setPage(1);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E9FAF5] dark:bg-[#13B89A]/15 text-[#0B7A66] dark:text-[#2DD4BF] border border-[#13B89A]/30 rounded-lg text-xs font-semibold hover:bg-[#d7f5ec] dark:hover:bg-[#13B89A]/25 transition-colors"
                  >
                    <span>{chip.label}</span>
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-[#667085] dark:text-slate-400 hover:text-[#101828] dark:hover:text-white px-2 py-1"
                >
                  Clear all
                </button>
              </div>
            )}

            {/* Error Recovery */}
            {error && (
              <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-red-800 dark:text-red-300">{error}</p>
                <button
                  type="button"
                  onClick={() => void refreshPublicData()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 whitespace-nowrap"
                >
                  Retry loading
                </button>
              </div>
            )}

            {/* Job Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => <JobCardSkeleton key={i} />)
              ) : pagedJobs.length === 0 ? (
                <div className="col-span-full bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-12 text-center">
                  <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                    No matching openings found
                  </h2>
                  <p className="mt-2 text-sm text-[#667085] dark:text-slate-400 max-w-md mx-auto">
                    Try adjusting one of your filters, switching the date range, or including archived listings.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg hover:bg-[#172033]"
                  >
                    Clear all filters
                  </button>
                </div>
              ) : (
                pagedJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    companyBrandColor={companyColors.get(job.company_slug)}
                  />
                ))
              )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pt-6 border-t border-[#E4E7EC] dark:border-[#232F46] flex items-center justify-between">
                <span className="text-xs text-[#667085] dark:text-slate-400 tabular-nums">
                  Page {currentPage} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-2 text-xs font-semibold border border-[#E4E7EC] dark:border-[#232F46] bg-white dark:bg-[#101828] text-[#101828] dark:text-white rounded-lg disabled:opacity-40 hover:bg-[#F7F9FC] dark:hover:bg-[#172033]"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-2 text-xs font-semibold border border-[#E4E7EC] dark:border-[#232F46] bg-white dark:bg-[#101828] text-[#101828] dark:text-white rounded-lg disabled:opacity-40 hover:bg-[#F7F9FC] dark:hover:bg-[#172033]"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Slide-Over Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter opportunities"
          className="fixed inset-0 z-50 lg:hidden flex justify-end bg-[#101828]/55 backdrop-blur-xs"
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#101828] h-full flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E4E7EC] dark:border-[#232F46] flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-[#101828] dark:text-white">
                Filters
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="p-2 rounded-lg text-[#667085] hover:bg-[#F2F5FA] dark:hover:bg-[#172033]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filterFormBody}</div>
            <div className="p-4 border-t border-[#E4E7EC] dark:border-[#232F46] bg-[#F7F9FC] dark:bg-[#172033]">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full min-h-[44px] py-2.5 text-sm font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg"
              >
                Show {filteredJobs.length} results
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
