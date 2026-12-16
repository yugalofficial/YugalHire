import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { getRouterBasename } from './utils/deterministic';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { SavedJobsProvider } from './context/SavedJobsContext';
import { PublicDataProvider } from './context/PublicDataContext';
import { PublicLayout } from './components/PublicLayout';
import { HomePage } from './pages/public/HomePage';
import { JobBoardPage } from './pages/public/JobBoardPage';
import { JobDetailPage } from './pages/public/JobDetailPage';
import { CompaniesDirectoryPage } from './pages/public/CompaniesDirectoryPage';
import { CompanyDetailPage } from './pages/public/CompanyDetailPage';
import { CareerResourcesPage } from './pages/public/CareerResourcesPage';
import { SavedJobsPage } from './pages/public/SavedJobsPage';
import { LegalPage } from './pages/public/LegalPage';

// Code-split the protected Admin SaaS experience so public pages stay lightweight and fast
const AdminAppBundle = lazy(async () => {
  const [{ AdminAuthGate }, { AdminWorkspaceProvider }, { AdminDashboardShell }] = await Promise.all([
    import('./pages/admin/AdminAuthGate'),
    import('./context/AdminWorkspaceContext'),
    import('./pages/admin/AdminDashboardShell'),
  ]);
  return {
    default: function AdminEntry() {
      return (
        <AdminAuthGate>
          <AdminWorkspaceProvider>
            <AdminDashboardShell />
          </AdminWorkspaceProvider>
        </AdminAuthGate>
      );
    },
  };
});

function AdminFallbackLoader() {
  return (
    <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-6">
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 max-w-sm w-full text-center">
        <div className="w-7 h-7 border-2 border-[#101828] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="mt-4 text-xs font-semibold text-[#475467]">Loading YugalHire Admin Console...</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter basename={getRouterBasename()}>
          <AuthProvider>
            <SavedJobsProvider>
              <PublicDataProvider>
                <Routes>
                  {/* Protected Code-Split Admin SaaS Experience */}
                  <Route
                    path="/admin/*"
                    element={
                      <Suspense fallback={<AdminFallbackLoader />}>
                        <AdminAppBundle />
                      </Suspense>
                    }
                  />

                  {/* Public Jobs & Internships Portal */}
                  <Route
                    path="/"
                    element={
                      <PublicLayout>
                        <HomePage />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/latest-jobs"
                    element={
                      <PublicLayout>
                        <JobBoardPage />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/latest-jobs/:year/:month/:day"
                    element={
                      <PublicLayout>
                        <JobBoardPage />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/categories/:categorySlug"
                    element={
                      <PublicLayout>
                        <JobBoardPage />
                      </PublicLayout>
                    }
                  />

                  {/* Clean direct category aliases */}
                  <Route path="/internships" element={<Navigate to="/categories/internships" replace />} />
                  <Route path="/freshers-jobs" element={<Navigate to="/categories/freshers-jobs" replace />} />
                  <Route path="/apprenticeships" element={<Navigate to="/categories/apprenticeships" replace />} />
                  <Route path="/work-from-home" element={<Navigate to="/categories/work-from-home" replace />} />
                  <Route path="/government-jobs" element={<Navigate to="/categories/government-jobs" replace />} />

                  {/* SEO Job Detail Article Page */}
                  <Route
                    path="/jobs/:slug"
                    element={
                      <PublicLayout>
                        <JobDetailPage />
                      </PublicLayout>
                    }
                  />

                  {/* Saved Jobs Shortlist */}
                  <Route
                    path="/saved-jobs"
                    element={
                      <PublicLayout>
                        <SavedJobsPage />
                      </PublicLayout>
                    }
                  />

                  {/* Company-Wise Hubs */}
                  <Route
                    path="/companies"
                    element={
                      <PublicLayout>
                        <CompaniesDirectoryPage />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/companies/:slug"
                    element={
                      <PublicLayout>
                        <CompanyDetailPage />
                      </PublicLayout>
                    }
                  />

                  {/* Career Resources */}
                  <Route
                    path="/career-resources"
                    element={
                      <PublicLayout>
                        <CareerResourcesPage />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/career-resources/:slug"
                    element={
                      <PublicLayout>
                        <CareerResourcesPage />
                      </PublicLayout>
                    }
                  />

                  {/* Institutional & Legal Pages */}
                  <Route
                    path="/about"
                    element={
                      <PublicLayout>
                        <LegalPage page="about" />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/contact"
                    element={
                      <PublicLayout>
                        <LegalPage page="contact" />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/privacy-policy"
                    element={
                      <PublicLayout>
                        <LegalPage page="privacy-policy" />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/terms"
                    element={
                      <PublicLayout>
                        <LegalPage page="terms" />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/disclaimer"
                    element={
                      <PublicLayout>
                        <LegalPage page="disclaimer" />
                      </PublicLayout>
                    }
                  />
                  <Route
                    path="/editorial-policy"
                    element={
                      <PublicLayout>
                        <LegalPage page="editorial-policy" />
                      </PublicLayout>
                    }
                  />

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </PublicDataProvider>
            </SavedJobsProvider>
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
