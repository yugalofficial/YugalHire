import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SeoHead } from '../../components/SeoHead';

export function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const { user, authReady, isAdmin, verifyingAdmin, authError, signInWithGoogle, signOutUser } =
    useAuth();

  return (
    <>
      <SeoHead
        title="YugalHire Admin Console"
        description="Protected editorial and AI pipeline workspace for authorized YugalHire administrators."
        noIndex={true}
      />

      {!authReady || verifyingAdmin ? (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-sm w-full text-center">
            <div className="w-8 h-8 border-2 border-[#0B1F3A] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="mt-4 text-sm font-medium text-slate-700">
              Verifying administrator credentials...
            </p>
          </div>
        </div>
      ) : !user ? (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
            <div className="w-11 h-11 rounded-lg bg-[#0B1F3A] text-white flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="mt-5 text-2xl font-display font-bold text-[#0B1F3A]">
              YugalHire Admin Console
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Sign in with an allowlisted Google administrator account to access job intake, AI
              research agents, editorial approvals, and publishing controls.
            </p>

            {authError && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="mt-6 w-full py-2.5 px-4 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg hover:bg-[#132C4E] transition-colors flex items-center justify-center gap-2.5"
            >
              Sign in with Google
            </button>

            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Server-verified RBAC allowlist</span>
              <Link to="/" className="font-semibold text-[#0F766E] hover:underline">
                ← Public Portal
              </Link>
            </div>
          </div>
        </div>
      ) : !isAdmin ? (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
            <div className="w-11 h-11 rounded-lg bg-red-50 text-red-700 border border-red-200 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h1 className="mt-5 text-xl font-display font-bold text-[#0B1F3A]">
              Administrator Access Restricted
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Signed in as <span className="font-semibold text-slate-900">{user.email}</span>. This
              account is not authorized in the YugalHire administrator allowlist.
            </p>
            {authError && (
              <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                {authError}
              </p>
            )}
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E]"
              >
                <LogOut className="w-4 h-4" /> Sign out &amp; switch account
              </button>
              <Link
                to="/"
                className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Return Home
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>{children}</>
      )}
    </>
  );
}
