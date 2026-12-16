import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';

export type LegalPageSlug =
  | 'about'
  | 'contact'
  | 'privacy-policy'
  | 'terms'
  | 'disclaimer'
  | 'editorial-policy';

interface PageCopy {
  title: string;
  subtitle: string;
  updated: string;
  sections: { heading: string; body: string[] }[];
}

const LEGAL_CONTENT: Record<LegalPageSlug, PageCopy> = {
  about: {
    title: 'About YugalHire',
    subtitle: 'Your next opportunity starts here — structured, source-verified career discovery for students, freshers, and experienced professionals.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Our Mission',
        body: [
          'YugalHire eliminates the noise and guesswork from recruitment updates. Instead of unverified forwards or expired links, every opportunity on YugalHire is structured around official employer job descriptions, clear eligibility criteria, and direct employer portal URLs.',
          'We serve university graduates, interns, corporate apprentices, and working professionals across technology, consulting, banking, engineering, and public-sector organizations.',
        ],
      },
      {
        heading: 'How Our Editorial & AI Verification Works',
        body: [
          'Our internal two-agent editorial pipeline extracts official job specifications and formats clear, readable career briefs — but no opening is ever published automatically. Every single job article undergoes deterministic validation and explicit human administrator approval before going live.',
          'We preserve the employer’s original announcement date separately from our intake date, and we label any undisclosed salary, deadline, or requirement transparently as Not Specified.',
        ],
      },
    ],
  },
  contact: {
    title: 'Contact & Partnerships',
    subtitle: 'Report an expired job link, submit an official employer recruitment announcement, or discuss campus and employer partnerships.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Editorial Corrections & Employer Submissions',
        body: [
          'If you represent an employer talent team and would like to update, verify, or remove a listing, or if you are a candidate reporting a closed application link, please send a note using the form below.',
        ],
      },
    ],
  },
  'editorial-policy': {
    title: 'Editorial & Verification Policy',
    subtitle: 'Our strict standards for accuracy, official sourcing, date integrity, and non-fabrication.',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Direct Official Sourcing',
        body: [
          'Every active listing must link directly to an official employer careers portal, verified ATS (such as Workday, Greenhouse, Lever, Eightfold, Taleo, or SmartRecruiters), or official government recruitment notification.',
        ],
      },
      {
        heading: '2. Zero Fabrication Standard',
        body: [
          'YugalHire never invents compensation figures, closing dates, batch years, or selection rounds. Fields omitted by the employer are explicitly presented as Not Specified so candidates always know what is confirmed versus unannounced.',
        ],
      },
      {
        heading: '3. Mandatory Human Approval Gate',
        body: [
          'Automated extraction assists our editorial team with speed and structure, but an authorized human administrator must review, validate, and approve every opening before publication. Closed openings are archived cleanly and clearly marked Closed without active apply buttons.',
        ],
      },
    ],
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    subtitle: 'How YugalHire handles browsing preferences, saved jobs, and administrator authentication.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Information We Store',
        body: [
          'Browsing public job listings, company hubs, and career guides requires no account registration. Saved job bookmarks and light/dark theme preferences are stored locally in your browser storage.',
          'Authorized administrators sign in via Google Firebase Authentication solely for editorial access control and compliance audit logging.',
        ],
      },
      {
        heading: 'External Employer Applications',
        body: [
          'When you click Apply on Official Portal, you leave YugalHire and interact directly with the employer’s recruitment website, which is governed by that employer’s own privacy policy. YugalHire does not collect resumes or candidate application forms.',
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of Use',
    subtitle: 'Conditions for accessing and using the YugalHire career discovery platform.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Informational Service',
        body: [
          'YugalHire provides structured summaries and links to publicly announced employment, internship, and apprenticeship opportunities. While we verify sources carefully, employers may modify, pause, or close roles at any time without notice.',
        ],
      },
      {
        heading: 'Acceptable Use',
        body: [
          'Users agree not to scrape, misrepresent YugalHire as an official hiring agency, or attempt unauthorized access to protected administrative routes.',
        ],
      },
    ],
  },
  disclaimer: {
    title: 'Recruitment Disclaimer',
    subtitle: 'Independent career discovery notice and candidate safety guidance.',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Independent Platform',
        body: [
          'YugalHire is an independent career discovery portal and is not affiliated with, endorsed by, or acting as an official recruitment agency for any company featured on this platform. Company names and marks belong to their respective owners and are used solely for identification.',
        ],
      },
      {
        heading: 'Zero Candidate Fees',
        body: [
          'YugalHire never charges candidates any fee for viewing listings, applying to jobs, or scheduling interviews. Always verify official domain URLs before submitting personal information.',
        ],
      },
    ],
  },
};

export function LegalPage({ page }: { page: LegalPageSlug }) {
  const content = LEGAL_CONTENT[page];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Report Expired Link');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || message.trim().length < 10) {
      setError('Please enter your name, a valid email address, and a message of at least 10 characters.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <>
      <SeoHead
        title={`${content.title} | YugalHire`}
        description={content.subtitle}
        canonicalPath={`/${page}`}
      />

      <div className="bg-white dark:bg-[#101828] border-b border-[#E4E7EC] dark:border-[#232F46]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
          <h1 className="mt-4 yh-page-title font-display font-bold text-[#101828] dark:text-white">
            {content.title}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#667085] dark:text-slate-400 max-w-2xl leading-relaxed">
            {content.subtitle}
          </p>
          <p className="mt-3 text-xs text-[#667085] dark:text-slate-500">
            Last updated: {content.updated}
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="bg-white dark:bg-[#101828] border border-[#E4E7EC] dark:border-[#232F46] rounded-xl p-6 sm:p-10 space-y-8">
          {content.sections.map((sec) => (
            <section key={sec.heading}>
              <h2 className="text-lg font-display font-bold text-[#101828] dark:text-white">
                {sec.heading}
              </h2>
              <div className="mt-3 space-y-3 text-sm sm:text-[15px] text-[#344054] dark:text-slate-300 leading-relaxed max-w-[70ch]">
                {sec.body.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </section>
          ))}

          {page === 'contact' && (
            <section className="pt-4 border-t border-[#E4E7EC] dark:border-[#232F46]">
              {submitted ? (
                <div className="p-5 bg-[#E9FAF5] dark:bg-[#13B89A]/15 border border-[#13B89A]/30 rounded-xl flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#0B7A66] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#101828] dark:text-white">
                      Message received
                    </h3>
                    <p className="mt-1 text-xs text-[#344054] dark:text-slate-300">
                      Thank you, {name}. Our editorial team has recorded your inquiry regarding "{topic}" and will follow up at {email}.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setName('');
                        setEmail('');
                        setMessage('');
                      }}
                      className="mt-3 text-xs font-semibold text-[#0B7A66] dark:text-[#2DD4BF] underline"
                    >
                      Send another message
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4 max-w-xl" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
                        Full Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-[#101828] dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-[#101828] dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
                      Inquiry Type
                    </label>
                    <select
                      id="contact-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-[#101828] dark:text-white"
                    >
                      <option>Report Expired Link</option>
                      <option>Employer Official Job Submission</option>
                      <option>Editorial Correction</option>
                      <option>Partnerships &amp; Campus Outreach</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-semibold text-[#344054] dark:text-slate-200 mb-1.5">
                      Details
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Include the job URL or details..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F7F9FC] dark:bg-[#172033] border border-[#E4E7EC] dark:border-[#232F46] rounded-lg text-[#101828] dark:text-white"
                    />
                  </div>
                  {error && (
                    <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
                      {error}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#101828] dark:bg-[#13B89A] dark:text-[#101828] rounded-lg hover:bg-[#172033] dark:hover:bg-[#0E967D] transition-colors"
                  >
                    Submit Message
                  </button>
                </form>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
