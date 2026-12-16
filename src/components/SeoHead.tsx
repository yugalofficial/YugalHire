import { useEffect } from 'react';
import type { Job } from '../types/yugalhire';
import { getAppBasePath } from '../utils/deterministic';

interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  noIndex?: boolean;
  jobPosting?: Job | null;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function SeoHead({ title, description, canonicalPath, noIndex = false, jobPosting }: SeoHeadProps) {
  useEffect(() => {
    document.title = title;
    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:title', title);
    setMetaTag('property', 'og:description', description);
    setMetaTag('name', 'twitter:title', title);
    setMetaTag('name', 'twitter:description', description);
    setMetaTag('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    const basePrefix = getAppBasePath().replace(/\/+$/, '');
    const resolvedPath = canonicalPath
      ? `${basePrefix}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`
      : window.location.pathname;
    const canonicalHref = `${window.location.origin}${resolvedPath}`;
    setMetaTag('property', 'og:url', canonicalHref);

    let linkCanonical = document.querySelector('link[rel="canonical"]');
    if (!linkCanonical) {
      linkCanonical = document.createElement('link');
      linkCanonical.setAttribute('rel', 'canonical');
      document.head.appendChild(linkCanonical);
    }
    linkCanonical.setAttribute('href', canonicalHref);

    // JobPosting JSON-LD only when job is published, active, and satisfies Google JobPosting required properties
    const existingScript = document.getElementById('yugalhire-jobposting-ldjson');
    if (existingScript) existingScript.remove();

    if (
      jobPosting &&
      !noIndex &&
      jobPosting.is_published &&
      jobPosting.active_status !== 'expired' &&
      jobPosting.active_status !== 'closed' &&
      jobPosting.title &&
      jobPosting.company_name &&
      jobPosting.original_posted_at &&
      (jobPosting.full_jd || jobPosting.summary)
    ) {
      const empMap: Record<string, string> = {
        'Full-Time': 'FULL_TIME',
        'Part-Time': 'PART_TIME',
        'Contract': 'CONTRACTOR',
        'Internship': 'INTERN',
        'Apprenticeship': 'INTERN',
      };
      const ld: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: jobPosting.title,
        description: jobPosting.full_jd || jobPosting.summary,
        datePosted: jobPosting.original_posted_at,
        employmentType: empMap[jobPosting.job_type] || 'OTHER',
        hiringOrganization: {
          '@type': 'Organization',
          name: jobPosting.company_name,
          sameAs: jobPosting.source_url,
        },
        jobLocation:
          jobPosting.work_mode === 'Remote'
            ? {
                '@type': 'Place',
                address: { '@type': 'PostalAddress', addressCountry: 'IN' },
              }
            : {
                '@type': 'Place',
                address: {
                  '@type': 'PostalAddress',
                  addressLocality: jobPosting.location,
                },
              },
        directApply: true,
        url: canonicalHref,
      };
      if (jobPosting.work_mode === 'Remote') {
        ld.jobLocationType = 'TELECOMMUTE';
      }
      if (jobPosting.deadline && /^\d{4}-\d{2}-\d{2}$/.test(jobPosting.deadline)) {
        ld.validThrough = `${jobPosting.deadline}T23:59:59Z`;
      }

      const script = document.createElement('script');
      script.id = 'yugalhire-jobposting-ldjson';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(ld);
      document.head.appendChild(script);
    }

    return () => {
      const s = document.getElementById('yugalhire-jobposting-ldjson');
      if (s) s.remove();
    };
  }, [title, description, canonicalPath, noIndex, jobPosting]);

  return null;
}
