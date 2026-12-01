import React from 'react';
import { useTournament } from '../context/TournamentContext';

interface TournamentLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const TournamentLogo: React.FC<TournamentLogoProps> = ({ size = 'md', className = '' }) => {
  const { tournament } = useTournament();

  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8'
      : size === 'lg'
      ? 'w-14 h-14'
      : 'w-10 h-10 sm:w-12 sm:h-12';

  if (tournament.logoUrl) {
    return (
      <img
        src={tournament.logoUrl}
        alt={tournament.name}
        className={`${sizeClass} object-contain shrink-0 rounded-xl bg-white/95 p-1 shadow-md ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-xl bg-t-primary-dark border border-t-accent/50 flex items-center justify-center shadow-md ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="w-[78%] h-[78%]">
        <circle
          cx="32"
          cy="32"
          r="24"
          fill="none"
          stroke="var(--t-accent)"
          strokeWidth="4"
        />
        <path
          d="M12 24c11 3 22 13 26 30M52 24c-11 3-22 13-26 30M18 14c8 8 20 8 28 0"
          fill="none"
          stroke="var(--t-primary-fg)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
