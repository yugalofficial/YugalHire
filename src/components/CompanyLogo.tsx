import { useState } from 'react';
import { isSafeHttpUrl } from '../utils/deterministic';

interface CompanyLogoProps {
  name: string;
  logo?: string;
  brandColor?: string;
  size?: 'sm' | 'md' | 'lg';
}

const COLOR_MAP: Record<string, string> = {
  genpact: '#0D9488',
  'american express': '#0369A1',
  deloitte: '#1E293B',
  google: '#1D4ED8',
  microsoft: '#0F172A',
  amazon: '#334155',
  isro: '#0F766E',
};

function getInitials(name: string): string {
  const words = (name || 'YH')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'YH';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function CompanyLogo({ name, logo, brandColor, size = 'md' }: CompanyLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 text-xs rounded-lg'
      : size === 'lg'
      ? 'w-14 h-14 text-lg rounded-xl'
      : 'w-11 h-11 text-sm rounded-lg';

  const resolvedColor =
    brandColor ||
    COLOR_MAP[name.toLowerCase()] ||
    Object.entries(COLOR_MAP).find(([k]) => name.toLowerCase().includes(k))?.[1] ||
    '#0B1F3A';

  if (logo && isSafeHttpUrl(logo) && !imgFailed) {
    return (
      <div
        className={`${sizeClass} shrink-0 bg-white border border-slate-200 flex items-center justify-center overflow-hidden p-1.5`}
      >
        <img
          src={logo}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 flex items-center justify-center font-display font-bold tracking-tight text-white select-none`}
      style={{ backgroundColor: resolvedColor }}
      aria-label={`${name} monogram`}
    >
      {getInitials(name)}
    </div>
  );
}
