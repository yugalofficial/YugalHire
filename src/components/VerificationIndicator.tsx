import { AlertCircle, CheckCircle2, Clock, ExternalLink, Lock } from 'lucide-react';
import type { Job } from '../types/yugalhire';
import { formatReadableDate, isSafeHttpUrl } from '../utils/deterministic';

export interface FreshnessSignal {
  key: 'closed' | 'closing_soon' | 'recently_verified' | 'official_source' | 'application_active' | 'needs_verification';
  label: string;
  description: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
}

/**
 * Computes reliable remaining days ONLY when deadline is a valid YYYY-MM-DD date.
 * Returns null for unknown/non-ISO deadlines so we never fabricate countdowns.
 */
export function getDaysRemaining(deadline?: string | null): number | null {
  if (!deadline || !/^\d{4}-\d{2}-\d{2}$/.test(deadline.trim())) return null;
  const target = new Date(`${deadline.trim()}T23:59:59Z`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getVerificationSignals(job: Job): FreshnessSignal[] {
  const signals: FreshnessSignal[] = [];
  const hasOfficialUrl = isSafeHttpUrl(job.source_url) || isSafeHttpUrl(job.apply_url);
  const isClosed = job.active_status === 'expired' || job.active_status === 'closed';
  const daysLeft = getDaysRemaining(job.deadline);

  if (isClosed) {
    signals.push({
      key: 'closed',
      label: 'Closed',
      description: 'This opening is confirmed closed or past its application window.',
      tone: 'neutral',
    });
  } else if (job.active_status === 'closing_soon' || (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7)) {
    signals.push({
      key: 'closing_soon',
      label:
        daysLeft !== null && daysLeft >= 0
          ? daysLeft === 0
            ? 'Closes today'
            : `Closing in ${daysLeft}d`
          : 'Closing soon',
      description:
        job.deadline && job.deadline !== 'Not Specified'
          ? `Official deadline approaches on ${formatReadableDate(job.deadline)}.`
          : 'Application window is closing soon.',
      tone: 'warning',
    });
  } else if (hasOfficialUrl) {
    signals.push({
      key: 'application_active',
      label: 'Application active',
      description: 'Direct employer recruitment link is available and active.',
      tone: 'success',
    });
  }

  // Never label a job as verified just because AI ran — require explicit verified status
  if (job.verification_status === 'verified') {
    signals.push({
      key: 'recently_verified',
      label: 'Recently verified',
      description: job.last_verified_at
        ? `Source checked on ${formatReadableDate(job.last_verified_at)}.`
        : 'Official employer details confirmed by editorial review.',
      tone: 'success',
    });
  } else if (
    job.verification_status === 'needs_manual_review' ||
    job.verification_status === 'partially_verified' ||
    job.verification_status === 'source_unavailable'
  ) {
    signals.push({
      key: 'needs_verification',
      label: 'Needs verification',
      description: 'Some fields require confirmation directly on the employer portal.',
      tone: 'warning',
    });
  }

  if (hasOfficialUrl) {
    signals.push({
      key: 'official_source',
      label: 'Official source',
      description: 'Links directly to the employer recruitment portal.',
      tone: 'neutral',
    });
  }

  return signals;
}

export function VerificationInlineSummary({ job }: { job: Job }) {
  const signals = getVerificationSignals(job);
  const primary = signals[0];
  const secondary = signals.find((s) => s.key === 'recently_verified' || s.key === 'needs_verification');

  const toneClass = (tone: FreshnessSignal['tone']) => {
    switch (tone) {
      case 'success':
        return 'text-[#0B7A66] dark:text-[#2DD4BF]';
      case 'warning':
        return 'text-amber-700 dark:text-amber-400';
      case 'danger':
        return 'text-red-700 dark:text-red-400';
      default:
        return 'text-[#667085] dark:text-slate-400';
    }
  };

  const renderIcon = (key: FreshnessSignal['key']) => {
    switch (key) {
      case 'closed':
        return <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'closing_soon':
        return <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'needs_verification':
        return <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'official_source':
        return <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      default:
        return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
      {primary && (
        <span
          className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${toneClass(primary.tone)}`}
          title={primary.description}
        >
          {renderIcon(primary.key)}
          <span>{primary.label}</span>
        </span>
      )}
      {secondary && secondary.key !== primary?.key && (
        <>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span
            className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${toneClass(secondary.tone)}`}
            title={secondary.description}
          >
            {secondary.label}
          </span>
        </>
      )}
    </div>
  );
}

export function VerificationDetailList({ job }: { job: Job }) {
  const signals = getVerificationSignals(job);
  return (
    <ul className="space-y-2.5 text-xs">
      {signals.map((sig) => (
        <li key={sig.key} className="flex items-start gap-2.5">
          <span
            className={`mt-0.5 shrink-0 ${
              sig.tone === 'success'
                ? 'text-[#0B7A66] dark:text-[#2DD4BF]'
                : sig.tone === 'warning'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-[#667085] dark:text-slate-400'
            }`}
          >
            {sig.key === 'closed' ? (
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            ) : sig.key === 'closing_soon' ? (
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            ) : sig.key === 'needs_verification' ? (
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
          <div>
            <div className="font-semibold text-[#101828] dark:text-white">{sig.label}</div>
            <div className="text-[#667085] dark:text-slate-400 leading-relaxed">{sig.description}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}
