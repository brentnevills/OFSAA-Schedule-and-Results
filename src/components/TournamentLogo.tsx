import React, { useEffect, useState } from 'react';
import { useTournament } from '../context/TournamentContext';

interface TournamentLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const TournamentLogo: React.FC<TournamentLogoProps> = ({ size = 'md', className = '' }) => {
  const { tournament } = useTournament();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [tournament.logoUrl]);

  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8'
      : size === 'lg'
      ? 'w-14 h-14'
      : 'w-10 h-10 sm:w-12 sm:h-12';

  const hasValidLogoUrl = Boolean(
    tournament.logoUrl &&
      !tournament.logoUrl.startsWith('cloud-logo://') &&
      !imgError
  );

  if (hasValidLogoUrl) {
    return (
      <img
        src={tournament.logoUrl}
        alt={tournament.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} object-contain shrink-0 rounded-xl bg-white/95 p-1 shadow-md ${className}`}
      />
    );
  }

  const initials =
    (tournament.name || 'SB')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || '')
      .join('')
      .toUpperCase() || 'SB';

  return (
    <div
      aria-label={`${tournament.name} emblem`}
      className={`${sizeClass} shrink-0 rounded-xl bg-white/15 border-2 border-t-accent text-t-primary-fg flex items-center justify-center font-display font-extrabold tracking-tight ${
        size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm'
      } ${className}`}
    >
      {initials}
    </div>
  );
};
