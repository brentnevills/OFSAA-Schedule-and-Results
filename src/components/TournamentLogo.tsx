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
      className={`${sizeClass} shrink-0 rounded-xl bg-white border border-slate-200 flex items-center justify-center overflow-hidden shadow-md ${className}`}
    >
      <img
        src="/assets/aistudio/image_af891be9.png"
        alt="ScoreBox logo"
        className="w-full h-full object-contain scale-115"
      />
    </div>
  );
};
