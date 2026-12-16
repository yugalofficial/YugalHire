import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Cpu,
  ExternalLink,
  FileEdit,
  FileSearch,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Pause,
  Play,
  PlusCircle,
  RefreshCw,
  ScrollText,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { type AdminModuleKey, useAdminWorkspace } from '../../context/AdminWorkspaceContext';
import { OverviewModule } from './modules/OverviewModule';
import { AddJobsModule } from './modules/AddJobsModule';
import { QueueModule } from './modules/QueueModule';
import { ResearchReviewModule } from './modules/ResearchReviewModule';
import { ArticleEditorModule } from './modules/ArticleEditorModule';
import { ApprovalCenterModule } from './modules/ApprovalCenterModule';
import { PublishedContentModule } from './modules/PublishedContentModule';
import { CompaniesCategoriesModule } from './modules/CompaniesCategoriesModule';
import { AiUsageSettingsModule } from './modules/AiUsageSettingsModule';
import { AuditLogsModule } from './modules/AuditLogsModule';

interface NavGroup {
  heading: string;
  items: { key: AdminModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    heading: 'Operations & Intake',
    items: [
      { key: 'overview', label: 'Overview & Analytics', icon: LayoutDashboard },
      { key: 'add-jobs', label: 'Submissions & Import', icon: PlusCircle },
      { key: 'queue', label: 'Processing Queue', icon: Cpu },
    ],
  },
  {
    heading: 'Editorial Pipeline',
    items: [
      { key: 'research', label: 'Agent 1 Research', icon: FileSearch },
      { key: 'editor', label: 'Agent 2 Articles', icon: FileEdit },
      { key: 'approvals', label: 'Approval Center', icon: CheckCircle2 },
      { key: 'published', label: 'Published & Expiry', icon: Globe },
    ],
  },
  {
    heading: 'Directory & Governance',
    items: [
      { key: 'companies', label: 'Companies & Categories', icon: Building2 },
      { key: 'ai-usage', label: 'AI Usage & Settings', icon: Activity },
      { key: 'audit-logs', label: 'Activity Logs', icon: ScrollText },
    ],
  },
];

const MODULE_META: Record<AdminModuleKey, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview & Analytics',
    subtitle: 'Live database metrics, submission trends, employer distribution, and daily AI token budget.',
  },
  'add-jobs': {
    title: 'Submissions & Import',
    subtitle: 'Ingest job announcements via WhatsApp paste, URLs, CSV, Google Sheets, or manual entry with duplicate checks.',
  },
  queue: {
    title: 'Processing Queue',
    subtitle: 'Run, pause, resume, or retry Agent 1 Research and Agent 2 Article Writing tasks.',
  },
  research: {
    title: 'Agent 1 Research Review',
    subtitle: 'Audit extracted qualifications, dates, official apply URLs, and missing field alerts before writing.',
  },
  editor: {
    title: 'Agent 2 Article Editor',
    subtitle: 'Edit semantic HTML, SEO metadata, URL slugs, and preview across desktop and mobile.',
  },
  approvals: {
    title: 'Approval Center',
    subtitle: 'Mandatory editorial approval gate — no opening publishes without explicit administrator sign-off.',
  },
  published: {
    title: 'Published Jobs & Expiry Manager',
    subtitle: 'Manage live openings, expire closed deadlines, unpublish records, or mirror drafts to Blogger.',
  },
  companies: {
    title: 'Companies & Categories',
    subtitle: 'Manage employer profiles, brand colors, careers URLs, and discovery categories.',
  },
  'ai-usage': {
    title: 'AI Usage & Settings',
    subtitle: 'Monitor per-agent token consumption, configure Gemini models, budgets, Blogger sync, and admin access.',
  },
  'audit-logs': {
    title: 'Activity & Audit Logs',
    subtitle: 'Immutable compliance record of every submission, AI run, approval, rejection, and settings change.',
  },
};

export function AdminDashboardShell() {
  const { user, signOutUser } = useAuth();
  const {
    jobs,
    agentTasks,
    activeModule,
    setActiveModule,
    openJobInModule,
    loading,
    batchProgress,
    settings,
    toast,
    refreshAll,
    toggleQueuePause,
  } = useAdminWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const pendingApprovalJobs = useMemo(
    () => jobs.filter((j) => j.workflow_status === 'pending_approval'),
    [jobs]
  );
  const failedTasks = useMemo(() => agentTasks.filter((t) => t.status === 'failed'), [agentTasks]);
  const queuedCount = useMemo(
    () =>
      jobs.filter(
        (j) =>
          j.workflow_status === 'queued' ||
          j.workflow_status === 'researched' ||
          j.workflow_status === 'failed'
      ).length,
    [jobs]
  );

  const searchMatches = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return [];
    return jobs
      .filter((j) =>
        `${j.title} ${j.company_name} ${j.location} ${j.workflow_status}`.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [adminSearch, jobs]);

  const alertCount = pendingApprovalJobs.length + failedTasks.length;

  const badgeCount = (key: AdminModuleKey): number | null => {
    if (key === 'approvals' && pendingApprovalJobs.length > 0) return pendingApprovalJobs.length;
    if (key === 'queue' && queuedCount > 0) return queuedCount;
    return null;
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'overview':
        return <OverviewModule />;
      case 'add-jobs':
        return <AddJobsModule />;
      case 'queue':
        return <QueueModule />;
      case 'research':
        return <ResearchReviewModule />;
      case 'editor':
        return <ArticleEditorModule />;
      case 'approvals':
        return <ApprovalCenterModule />;
      case 'published':
        return <PublishedContentModule />;
      case 'companies':
        return <CompaniesCategoriesModule />;
      case 'ai-usage':
        return <AiUsageSettingsModule />;
      case 'audit-logs':
        return <AuditLogsModule />;
      default:
        return <OverviewModule />;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#101828] text-slate-300 border-r border-[#1D2939]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#1D2939] shrink-0">
        <Link
          to="/admin"
          onClick={() => setActiveModule('overview')}
          className="flex items-center gap-2.5"
        >
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="7" fill="#13B89A" />
            <path d="M8.5 8.5L14 15.2L19.5 8.5" stroke="#101828" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M14 15.2V20" stroke="#101828" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
          <div>
            <div className="text-sm font-display font-bold text-white leading-none">YugalHire</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Admin Console</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden text-slate-400 hover:text-white p-1.5"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Admin modules" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.heading}>
            <div className="px-3 mb-2 text-[11px] font-semibold text-slate-400">
              {group.heading}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.key;
                const count = badgeCount(item.key);
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModule(item.key);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[38px] flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors ${
                        active
                          ? 'bg-white/10 text-white font-semibold'
                          : 'text-slate-300 font-medium hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#13B89A]' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {count !== null && (
                        <span className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded bg-[#13B89A]/20 text-[#2DD4BF]">
                          {count}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Admin Identity Footer */}
      <div className="p-4 border-t border-[#1D2939] space-y-3 shrink-0">
        <div className="text-xs">
          <div className="font-semibold text-white truncate">
            {user?.displayName || 'Administrator'}
          </div>
          <div className="text-slate-400 truncate text-[11px]">{user?.email}</div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="flex-1 min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 bg-white/8 hover:bg-white/15 rounded-lg transition-colors"
          >
            <ExternalLink className="w-3 h-3" /> Public Portal
          </Link>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="min-h-[36px] inline-flex items-center justify-center px-2.5 py-1.5 text-slate-300 hover:text-white bg-white/5 hover:bg-red-500/20 rounded-lg transition-colors"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  const meta = MODULE_META[activeModule];

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] text-[#101828]">
      {/* Fixed 260px Enterprise Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[272px] max-w-[85vw] h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Dismiss sidebar backdrop"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-[#101828]/50"
          />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E4E7EC] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden p-2 rounded-lg border border-[#E4E7EC] text-[#344054] hover:bg-[#F7F9FC]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#667085]">
                <span>YugalHire Admin</span>
                <span>/</span>
                <span className="font-semibold text-[#101828] truncate">{meta.title}</span>
              </div>
              <h1 className="text-sm sm:text-base font-display font-bold text-[#101828] truncate">
                {meta.title}
              </h1>
            </div>
          </div>

          {/* Center-Right Live Record Search */}
          <div className="hidden md:block relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={adminSearch}
              onChange={(e) => setAdminSearch(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Jump to job or company..."
              aria-label="Search admin job records"
              className="w-full h-9 pl-8 pr-3 bg-[#F7F9FC] border border-[#E4E7EC] rounded-lg text-xs text-[#101828] placeholder:text-[#667085] focus:bg-white focus:border-[#13B89A] focus:outline-none"
            />
            {searchFocused && searchMatches.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white border border-[#E4E7EC] rounded-xl shadow-lg overflow-hidden py-1">
                {searchMatches.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onMouseDown={() => {
                      openJobInModule(
                        j.id,
                        j.workflow_status === 'pending_approval' ? 'approvals' : 'research'
                      );
                      setAdminSearch('');
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#F7F9FC] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#101828] truncate">{j.title}</div>
                      <div className="text-[11px] text-[#667085] truncate">{j.company_name}</div>
                    </div>
                    <span className="text-[10px] font-medium text-[#0B7A66] capitalize shrink-0">
                      {j.workflow_status.replace(/_/g, ' ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={`Pipeline alerts (${alertCount})`}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E4E7EC] text-[#344054] hover:bg-[#F7F9FC]"
            >
              <Bell className="w-4 h-4" />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white text-[10px] font-bold leading-4 text-center tabular-nums">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-[#E4E7EC] rounded-xl shadow-xl p-4 z-40 text-xs space-y-3">
                <div className="flex items-center justify-between border-b border-[#F2F5FA] pb-2">
                  <span className="font-semibold text-[#101828]">Operational Alerts</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-[#667085] hover:text-[#101828]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('approvals');
                    setNotifOpen(false);
                  }}
                  className="w-full text-left p-2.5 rounded-lg bg-[#F7F9FC] hover:bg-[#F2F5FA] flex items-center justify-between"
                >
                  <span className="font-medium text-[#344054]">Awaiting editorial approval</span>
                  <span className="font-bold tabular-nums text-[#0B7A66]">
                    {pendingApprovalJobs.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('queue');
                    setNotifOpen(false);
                  }}
                  className="w-full text-left p-2.5 rounded-lg bg-[#F7F9FC] hover:bg-[#F2F5FA] flex items-center justify-between"
                >
                  <span className="font-medium text-[#344054]">Failed AI agent tasks</span>
                  <span
                    className={`font-bold tabular-nums ${
                      failedTasks.length > 0 ? 'text-red-700' : 'text-[#667085]'
                    }`}
                  >
                    {failedTasks.length}
                  </span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void toggleQueuePause()}
              className={`hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                settings.queue_paused
                  ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                  : 'bg-white border-[#E4E7EC] text-[#344054] hover:bg-[#F7F9FC]'
              }`}
            >
              {settings.queue_paused ? (
                <>
                  <Play className="w-3.5 h-3.5" /> Resume
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" /> Pause Queue
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={loading}
              aria-label="Refresh workspace data"
              className="inline-flex items-center justify-center h-9 px-3 text-xs font-semibold text-[#344054] bg-white border border-[#E4E7EC] rounded-lg hover:bg-[#F7F9FC] disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setActiveModule('add-jobs')}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#101828] rounded-lg hover:bg-[#172033] whitespace-nowrap"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Jobs</span>
            </button>
          </div>
        </header>

        {/* Live Batch Progress Bar */}
        {batchProgress.active && (
          <div className="bg-[#101828] text-white px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-3.5 h-3.5 border-2 border-[#13B89A] border-t-transparent rounded-full animate-spin" />
              <span className="font-medium">{batchProgress.label}</span>
            </div>
            <span className="tabular-nums text-slate-300 font-semibold">
              {batchProgress.current} / {batchProgress.total} openings
            </span>
          </div>
        )}

        {/* Toast Banner */}
        {toast && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <div
              role="status"
              className={`rounded-lg px-4 py-3 text-xs font-medium border flex items-center justify-between gap-3 ${
                toast.type === 'success'
                  ? 'bg-[#E9FAF5] border-[#13B89A]/30 text-[#101828]'
                  : toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-[#F2F5FA] border-[#E4E7EC] text-[#344054]'
              }`}
            >
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <p className="text-xs text-[#667085] mb-5">{meta.subtitle}</p>
          {renderModule()}
        </main>
      </div>
    </div>
  );
}
