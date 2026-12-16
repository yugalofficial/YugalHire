import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bookmark, Building2, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useSavedJobs } from '../context/SavedJobsContext';
import { usePublicData } from '../context/PublicDataContext';
import { getAppBasePath } from '../utils/deterministic';

const PRIMARY_NAV = [
  { label: 'Latest Jobs', to: '/latest-jobs' },
  { label: 'Internships', to: '/categories/internships' },
  { label: 'Freshers', to: '/categories/freshers-jobs' },
  { label: 'Apprenticeships', to: '/categories/apprenticeships' },
  { label: 'Companies', to: '/companies' },
  { label: 'Resources', to: '/career-resources' },
];

const MOBILE_NAV = [
  { label: 'Home', to: '/' },
  { label: 'Latest Jobs', to: '/latest-jobs' },
  { label: 'Internships', to: '/categories/internships' },
  { label: 'Freshers Jobs', to: '/categories/freshers-jobs' },
  { label: 'Apprenticeships', to: '/categories/apprenticeships' },
  { label: 'Work From Home', to: '/categories/work-from-home' },
  { label: 'Government Jobs', to: '/categories/government-jobs' },
  { label: 'Companies', to: '/companies' },
  { label: 'Career Resources', to: '/career-resources' },
  { label: 'Saved Jobs', to: '/saved-jobs' },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { savedIds, lastSavedMessage } = useSavedJobs();
  const { jobs, companies } = usePublicData();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 30);
    } else {
      setQuickQuery('');
    }
  }, [searchOpen]);

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const activeJobs = jobs.filter((j) => j.active_status !== 'expired' && j.active_status !== 'closed');
    if (!q) {
      return {
        matchedJobs: activeJobs.slice(0, 5),
        matchedCompanies: companies.slice(0, 4),
      };
    }
    const matchedJobs = activeJobs
      .filter((j) =>
        `${j.title} ${j.company_name} ${j.location} ${j.category} ${(j.skills || []).join(' ')}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
    const matchedCompanies = companies
      .filter((c) => `${c.name} ${c.industry || ''}`.toLowerCase().includes(q))
      .slice(0, 4);
    return { matchedJobs, matchedCompanies };
  }, [quickQuery, jobs, companies]);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/latest-jobs?q=${encodeURIComponent(q)}` : '/latest-jobs');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] dark:bg-[#0B1220] text-[#101828] dark:text-slate-100 transition-colors duration-150">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#101828] focus:text-white focus:rounded-lg focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Sticky 3-Zone Header */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#101828]/95 backdrop-blur-md border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Clean Brand Wordmark */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-[#101828] dark:text-white whitespace-nowrap shrink-0"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="7" className="fill-[#101828] dark:fill-[#13B89A]" />
              <path
                d="M8.5 8.5L14 15.2L19.5 8.5"
                stroke="#13B89A"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="dark:stroke-[#101828]"
              />
              <path
                d="M14 15.2V20"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
                className="dark:stroke-[#101828]"
              />
            </svg>
            <span>YugalHire</span>
          </Link>

          {/* Zone 2: Clean Single-Line Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-[13.5px] font-medium text-[#475467] dark:text-slate-300"
          >
            {PRIMARY_NAV.map((item) => {
              const active =
                location.pathname === item.to ||
                (item.to !== '/' && location.pathname.startsWith(item.to));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative py-5 whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-[#101828] dark:text-white font-semibold'
                      : 'hover:text-[#101828] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#13B89A] rounded-full"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Utility Controls & Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search jobs and companies"
              title="Search (⌘K)"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#475467] dark:text-slate-300 hover:text-[#101828] dark:hover:text-white hover:bg-[#F2F5FA] dark:hover:bg-[#172033] transition-colors"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <Link
              to="/saved-jobs"
              aria-label={`Saved jobs (${savedIds.length})`}
              title="Saved jobs"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#475467] dark:text-slate-300 hover:text-[#101828] dark:hover:text-white hover:bg-[#F2F5FA] dark:hover:bg-[#172033] transition-colors"
            >
              <Bookmark className="w-[18px] h-[18px]" />
              {savedIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#13B89A] text-[#101828] text-[10px] font-bold leading-4 text-center tabular-nums">
                  {savedIds.length > 9 ? '9+' : savedIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#475467] dark:text-slate-300 hover:text-[#101828] dark:hover:text-white hover:bg-[#F2F5FA] dark:hover:bg-[#172033] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 text-xs font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg hover:bg-[#172033] dark:hover:bg-[#0E967D] transition-colors whitespace-nowrap shrink-0 ml-1"
            >
              Admin
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E4E7EC] dark:border-[#232F46] text-[#344054] dark:text-slate-200 hover:bg-[#F2F5FA] dark:hover:bg-[#172033] transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile & Tablet Navigation Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46] shadow-lg">
            <nav aria-label="Mobile navigation" className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-1">
              {MOBILE_NAV.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-[#E9FAF5] dark:bg-[#13B89A]/15 text-[#0B7A66] dark:text-[#2DD4BF] font-semibold'
                        : 'text-[#344054] dark:text-slate-200 hover:bg-[#F7F9FC] dark:hover:bg-[#172033]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.to === '/saved-jobs' && savedIds.length > 0 && (
                      <span className="text-xs font-semibold tabular-nums text-[#0B7A66] dark:text-[#2DD4BF]">
                        {savedIds.length}
                      </span>
                    )}
                  </Link>
                );
              })}
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="sm:col-span-2 mt-2 min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] flex items-center justify-center"
              >
                Open Admin Console
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* Live Quick Search Modal (⌘K) */}
      {searchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick search opportunities and companies"
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24 bg-[#101828]/55 backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleQuickSearchSubmit} className="flex items-center px-4 border-b border-[#E4E7EC] dark:border-[#232F46]">
              <Search className="w-4 h-4 text-[#667085] shrink-0" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search roles, skills, locations, or companies..."
                className="w-full px-3 py-4 text-sm bg-transparent text-[#101828] dark:text-white placeholder:text-[#667085] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 text-[#667085] hover:text-[#101828] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
              {quickResults.matchedJobs.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                    Active Opportunities
                  </div>
                  <div className="space-y-0.5">
                    {quickResults.matchedJobs.map((j) => (
                      <Link
                        key={j.id}
                        to={`/jobs/${j.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-lg hover:bg-[#F7F9FC] dark:hover:bg-[#172033] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#101828] dark:text-white truncate">
                            {j.title}
                          </div>
                          <div className="text-xs text-[#667085] dark:text-slate-400 truncate">
                            {j.company_name} · {j.location} · {j.job_type}
                          </div>
                        </div>
                        <span className="text-xs font-medium text-[#0B7A66] dark:text-[#2DD4BF] shrink-0">
                          View →
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {quickResults.matchedCompanies.length > 0 && (
                <div>
                  <div className="px-2.5 pb-1.5 text-[11px] font-semibold text-[#667085] dark:text-slate-400">
                    Employer Hubs
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {quickResults.matchedCompanies.map((c) => (
                      <Link
                        key={c.id}
                        to={`/companies/${c.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[#F7F9FC] dark:hover:bg-[#172033] transition-colors text-xs font-medium text-[#344054] dark:text-slate-200"
                      >
                        <Building2 className="w-3.5 h-3.5 text-[#667085] shrink-0" />
                        <span className="truncate">{c.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {quickResults.matchedJobs.length === 0 && quickResults.matchedCompanies.length === 0 && (
                <div className="py-8 text-center text-sm text-[#667085] dark:text-slate-400">
                  No active matches for "{quickQuery}". Press Enter to search the full archive.
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#F7F9FC] dark:bg-[#172033] border-t border-[#E4E7EC] dark:border-[#232F46] flex items-center justify-between text-[11px] text-[#667085] dark:text-slate-400">
              <span>Press Enter to search full board</span>
              <span>ESC to close</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Save-Job Toast Notification */}
      {lastSavedMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-50 sm:max-w-sm bg-[#101828] dark:bg-white text-white dark:text-[#101828] px-4 py-3 rounded-lg shadow-xl text-xs font-medium flex items-center justify-between gap-3"
        >
          <span>{lastSavedMessage}</span>
          <Link
            to="/saved-jobs"
            className="font-semibold text-[#13B89A] dark:text-[#0B7A66] underline whitespace-nowrap"
          >
            View Saved
          </Link>
        </div>
      )}

      {/* Institutional Footer */}
      <footer className="bg-[#101828] text-slate-300 mt-16 sm:mt-20 border-t border-[#1D2939]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10 pb-10 border-b border-slate-800">
            <div className="lg:col-span-4">
              <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-display font-bold text-white tracking-tight">
                <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <rect width="28" height="28" rx="7" fill="#13B89A" />
                  <path d="M8.5 8.5L14 15.2L19.5 8.5" stroke="#101828" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M14 15.2V20" stroke="#101828" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
                <span>YugalHire</span>
              </Link>
              <p className="mt-3.5 text-sm text-slate-400 leading-relaxed max-w-sm">
                Your next opportunity starts here. Source-verified corporate jobs, internships,
                and apprenticeships linked directly to official employer portals.
              </p>
              <div className="mt-5 flex items-center gap-4 text-xs text-slate-400">
                <a href="https://www.linkedin.com" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                  LinkedIn
                </a>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <a href="https://x.com" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                  X (Twitter)
                </a>
                <span aria-hidden="true" className="text-slate-700">·</span>
                <a href={`${getAppBasePath()}sitemap.xml`} className="hover:text-white transition-colors">
                  Sitemap
                </a>
              </div>
            </div>

            <div className="lg:col-span-3">
              <h2 className="text-xs font-semibold text-white tracking-wide">Opportunity Tracks</h2>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                <li><Link to="/latest-jobs" className="hover:text-white transition-colors">Latest Jobs</Link></li>
                <li><Link to="/categories/internships" className="hover:text-white transition-colors">Internships</Link></li>
                <li><Link to="/categories/freshers-jobs" className="hover:text-white transition-colors">Freshers Jobs</Link></li>
                <li><Link to="/categories/apprenticeships" className="hover:text-white transition-colors">Apprenticeships</Link></li>
                <li><Link to="/categories/work-from-home" className="hover:text-white transition-colors">Work From Home</Link></li>
                <li><Link to="/categories/government-jobs" className="hover:text-white transition-colors">Government Jobs</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h2 className="text-xs font-semibold text-white tracking-wide">Discovery</h2>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                <li><Link to="/companies" className="hover:text-white transition-colors">Companies</Link></li>
                <li><Link to="/career-resources" className="hover:text-white transition-colors">Career Resources</Link></li>
                <li><Link to="/saved-jobs" className="hover:text-white transition-colors">Saved Jobs</Link></li>
                <li><Link to="/latest-jobs/2026/12/15" className="hover:text-white transition-colors">Date Archives</Link></li>
                <li><Link to="/admin" className="hover:text-white transition-colors">Admin Console</Link></li>
              </ul>
            </div>

            <div className="lg:col-span-3">
              <h2 className="text-xs font-semibold text-white tracking-wide">Company &amp; Policies</h2>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                <li><Link to="/about" className="hover:text-white transition-colors">About YugalHire</Link></li>
                <li><Link to="/editorial-policy" className="hover:text-white transition-colors">Editorial &amp; Verification Policy</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact &amp; Partnerships</Link></li>
                <li><Link to="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-white transition-colors">Terms of Use</Link></li>
                <li><Link to="/disclaimer" className="hover:text-white transition-colors">Recruitment Disclaimer</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
            <p>
              © {new Date().getFullYear()} YugalHire. Independent recruitment discovery portal — verify final details directly on the employer’s official portal.
            </p>
            <p className="tabular-nums text-slate-500">Zero application fees charged to candidates.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
