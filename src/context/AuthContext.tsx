import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  googleProvider,
  isFirebaseConfigured,
  testFirestoreConnection,
} from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminRole: string | null;
  verifyingAdmin: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  getIdToken: () => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<string | null>(null);
  const [verifyingAdmin, setVerifyingAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setIsAdmin(false);
      setAdminRole(null);
      setVerifyingAdmin(false);
      setAuthReady(true);
      return;
    }
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setIsAdmin(false);
        setAdminRole(null);
        setVerifyingAdmin(false);
        setAuthReady(true);
        return;
      }

      setVerifyingAdmin(true);
      try {
        const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
        const token = await nextUser.getIdToken();
        const resp = await fetch(`${apiBase}/api/admin/verify-session`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        });
        const isJson = (resp.headers.get('content-type') || '').includes('application/json');
        if (resp.ok && isJson) {
          const data = (await resp.json()) as { authorized: boolean; role?: string };
          setIsAdmin(Boolean(data.authorized));
          setAdminRole(data.role || 'editor');
        } else if (!isJson && (resp.status === 404 || resp.status === 405)) {
          // Static hosting (e.g. GitHub Pages) without Express backend: Firestore security rules still verify admin claims
          const isBootstrapped =
            nextUser.emailVerified &&
            nextUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
          setIsAdmin(Boolean(isBootstrapped));
          setAdminRole(isBootstrapped ? 'super_admin' : null);
          if (!isBootstrapped) {
            setAuthError(
              `Signed in as ${nextUser.email}, which is not authorized for the YugalHire Admin workspace.`
            );
          }
        } else {
          const errData = (isJson ? await resp.json().catch(() => ({})) : {}) as { error?: string };
          setIsAdmin(false);
          setAdminRole(null);
          setAuthError(
            errData.error ||
              `Signed in as ${nextUser.email}, which is not authorized for the YugalHire Admin workspace.`
          );
        }
      } catch (err) {
        // Fallback check only if network momentarily dropped; server routes still verify cryptographically
        const isBootstrapped =
          nextUser.emailVerified &&
          nextUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
        setIsAdmin(Boolean(isBootstrapped));
        setAdminRole(isBootstrapped ? 'super_admin' : null);
        if (!isBootstrapped) {
          setAuthError(err instanceof Error ? err.message : 'Unable to verify administrator session.');
        }
      } finally {
        setVerifyingAdmin(false);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!isFirebaseConfigured || !auth) {
      const msg =
        'Firebase Web configuration is not set for this build. Configure VITE_FIREBASE_API_KEY and related VITE_FIREBASE_* values in GitHub Actions Secrets/Variables.';
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    if (auth) {
      await signOut(auth);
    }
    setIsAdmin(false);
    setAdminRole(null);
  }, []);

  const getIdToken = useCallback(async (): Promise<string> => {
    if (!auth?.currentUser) {
      throw new Error('Administrator sign-in required.');
    }
    return auth.currentUser.getIdToken();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        adminRole,
        verifyingAdmin,
        authError,
        signInWithGoogle,
        signOutUser,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
