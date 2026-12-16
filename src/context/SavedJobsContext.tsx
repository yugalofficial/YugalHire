import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

interface SavedJobsContextValue {
  savedIds: string[];
  isSaved: (jobId: string) => boolean;
  toggleSaveJob: (jobId: string, jobTitle?: string) => boolean;
  clearSavedJobs: () => void;
  lastSavedMessage: string | null;
}

const SavedJobsContext = createContext<SavedJobsContextValue | null>(null);

function getStorageKey(uid?: string | null): string {
  return uid ? `yugalhire_saved_jobs_${uid}` : 'yugalhire_saved_jobs_guest';
}

export function SavedJobsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const storageKey = getStorageKey(user?.uid);

  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [lastSavedMessage, setLastSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedIds(parsed.filter((item): item is string => typeof item === 'string'));
          return;
        }
      }
      // If user just signed in and has guest saves, merge once for continuity
      if (user?.uid) {
        const guestRaw = localStorage.getItem(getStorageKey(null));
        if (guestRaw) {
          const guestParsed = JSON.parse(guestRaw);
          if (Array.isArray(guestParsed)) {
            const valid = guestParsed.filter((item): item is string => typeof item === 'string');
            setSavedIds(valid);
            localStorage.setItem(storageKey, JSON.stringify(valid));
            return;
          }
        }
      }
      setSavedIds([]);
    } catch {
      setSavedIds([]);
    }
  }, [storageKey, user?.uid]);

  const persist = useCallback(
    (next: string[]) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    },
    [storageKey]
  );

  const isSaved = useCallback((jobId: string) => savedIds.includes(jobId), [savedIds]);

  const toggleSaveJob = useCallback(
    (jobId: string, jobTitle?: string): boolean => {
      let nowSaved = false;
      setSavedIds((prev) => {
        const exists = prev.includes(jobId);
        nowSaved = !exists;
        const next = exists ? prev.filter((id) => id !== jobId) : [jobId, ...prev];
        persist(next);
        return next;
      });
      const label = jobTitle ? `"${jobTitle}"` : 'Opening';
      const msg = nowSaved ? `Saved ${label} to your shortlist.` : `Removed ${label} from saved jobs.`;
      setLastSavedMessage(msg);
      setTimeout(() => {
        setLastSavedMessage((cur) => (cur === msg ? null : cur));
      }, 3000);
      return nowSaved;
    },
    [persist]
  );

  const clearSavedJobs = useCallback(() => {
    setSavedIds([]);
    persist([]);
  }, [persist]);

  return (
    <SavedJobsContext.Provider
      value={{ savedIds, isSaved, toggleSaveJob, clearSavedJobs, lastSavedMessage }}
    >
      {children}
    </SavedJobsContext.Provider>
  );
}

export function useSavedJobs(): SavedJobsContextValue {
  const ctx = useContext(SavedJobsContext);
  if (!ctx) throw new Error('useSavedJobs must be used inside SavedJobsProvider');
  return ctx;
}
