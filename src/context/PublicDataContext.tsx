import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  INITIAL_ARTICLES,
  INITIAL_CAREER_RESOURCES,
  INITIAL_CATEGORIES,
  INITIAL_COMPANIES,
  INITIAL_JOBS,
} from '../data/seedData';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  fetchCategories,
  fetchCompanies,
  fetchPublishedCareerResources,
  fetchPublishedJobs,
} from '../services/firestoreService';
import type { Article, CareerResource, Category, Company, Job } from '../types/yugalhire';

interface PublicDataContextValue {
  jobs: Job[];
  companies: Company[];
  categories: Category[];
  careerResources: CareerResource[];
  previewArticles: Article[];
  loading: boolean;
  isPreviewFallback: boolean;
  error: string | null;
  refreshPublicData: () => Promise<void>;
}

const PublicDataContext = createContext<PublicDataContextValue | null>(null);

export function PublicDataProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [careerResources, setCareerResources] = useState<CareerResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPreviewFallback, setIsPreviewFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isFirebaseConfigured) {
      setJobs(INITIAL_JOBS as Job[]);
      setCompanies(INITIAL_COMPANIES as Company[]);
      setCategories(INITIAL_CATEGORIES as Category[]);
      setCareerResources(INITIAL_CAREER_RESOURCES as CareerResource[]);
      setIsPreviewFallback(true);
      setLoading(false);
      return;
    }
    try {
      const [dbJobs, dbCompanies, dbCategories, dbResources] = await Promise.all([
        fetchPublishedJobs(120),
        fetchCompanies(100),
        fetchCategories(50),
        fetchPublishedCareerResources(30),
      ]);

      if (dbJobs.length === 0 && dbCompanies.length === 0) {
        // Fresh database before first admin catalog seed: show read-only verified starter dataset
        setJobs(INITIAL_JOBS as Job[]);
        setCompanies(INITIAL_COMPANIES as Company[]);
        setCategories(INITIAL_CATEGORIES as Category[]);
        setCareerResources(INITIAL_CAREER_RESOURCES as CareerResource[]);
        setIsPreviewFallback(true);
      } else {
        setJobs(dbJobs);
        setCompanies(dbCompanies);
        setCategories(dbCategories.length > 0 ? dbCategories : (INITIAL_CATEGORIES as Category[]));
        setCareerResources(
          dbResources.length > 0 ? dbResources : (INITIAL_CAREER_RESOURCES as CareerResource[])
        );
        setIsPreviewFallback(false);
      }
    } catch (err) {
      console.error('Public data fetch failed:', err);
      setError(err instanceof Error ? err.message : 'Unable to load published listings.');
      setJobs(INITIAL_JOBS as Job[]);
      setCompanies(INITIAL_COMPANIES as Company[]);
      setCategories(INITIAL_CATEGORIES as Category[]);
      setCareerResources(INITIAL_CAREER_RESOURCES as CareerResource[]);
      setIsPreviewFallback(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <PublicDataContext.Provider
      value={{
        jobs,
        companies,
        categories,
        careerResources,
        previewArticles: INITIAL_ARTICLES as Article[],
        loading,
        isPreviewFallback,
        error,
        refreshPublicData: loadData,
      }}
    >
      {children}
    </PublicDataContext.Provider>
  );
}

export function usePublicData(): PublicDataContextValue {
  const ctx = useContext(PublicDataContext);
  if (!ctx) throw new Error('usePublicData must be used inside PublicDataProvider');
  return ctx;
}
