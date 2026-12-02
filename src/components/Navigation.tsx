import React from 'react';
import {
  BarChart3,
  Trophy,
  CalendarDays,
  ListOrdered,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import { useTournament } from '../context/TournamentContext';

export type TabKey =
  | 'standings'
  | 'schedule'
  | 'playoffs'
  | 'seeding'
  | 'tiebreakers'
  | 'admin';

interface NavigationProps {
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  onOpenLogin: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab }) => {
  const { tournament, isAdmin, isPreviewMode, exitTournamentPreview, goHome, siteDefaults } =
    useTournament();
  const formatMode =
    tournament.structureConfig?.formatMode ||
    (tournament.format === '20-team' || tournament.format === '16-team'
      ? 'pool_then_bracket'
      : tournament.format);

  const hasPools = formatMode !== 'bracket_only' && formatMode !== 'double_elimination';
  const hasBrackets = formatMode !== 'pool_only' && formatMode !== 'round_robin_double';

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [];

  if (hasPools) {
    tabs.push({
      key: 'standings',
      label:
        formatMode === 'pool_repool_bracket'
          ? 'Pools & Re-Pools'
          : formatMode === 'power_pools_bracket'
          ? 'Power Pools & Standings'
          : 'Pools & Standings',
      icon: <BarChart3 className="w-4 h-4" />,
    });
  }

  tabs.push({
    key: 'schedule',
    label: isPreviewMode ? 'Schedule (Setup)' : 'Schedule & Scores',
    icon: <CalendarDays className="w-4 h-4" />,
  });

  if (hasBrackets) {
    tabs.push({
      key: 'playoffs',
      label:
        formatMode === 'double_elimination'
          ? 'Double-Elim Bracket'
          : formatMode === 'bracket_only'
          ? 'Tournament Bracket'
          : formatMode === 'pool_placement'
          ? 'Placement Brackets'
          : 'Playoff Brackets',
      icon: <Trophy className="w-4 h-4" />,
    });
  }

  tabs.push({
    key: 'seeding',
    label: hasPools ? 'Seeding & Pools' : 'Seeds & Teams',
    icon: <ListOrdered className="w-4 h-4" />,
  });

  tabs.push({
    key: 'tiebreakers',
    label: 'Rules & Info',
    icon: <FileText className="w-4 h-4" />,
  });

  if (isAdmin && !isPreviewMode) {
    tabs.push({
      key: 'admin',
      label: 'Convenor Studio',
      icon: <SlidersHorizontal className="w-4 h-4 text-t-accent" />,
    });
  }

  return (
    <nav className="bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex space-x-1 sm:space-x-2 overflow-x-auto py-2.5 no-scrollbar min-w-0">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            const isConvenorTab = tab.key === 'admin';

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-150 ${
                  isActive
                    ? isConvenorTab
                      ? 'bg-t-primary text-t-accent shadow-sm ring-2 ring-sky-400/40'
                      : 'bg-t-primary text-t-primary-fg shadow-sm'
                    : isConvenorTab
                    ? 'text-t-primary bg-t-accent-soft hover:opacity-90 border border-t-accent/40'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => (isPreviewMode ? exitTournamentPreview() : goHome())}
          className="hidden lg:flex items-center gap-2 pl-4 border-l border-slate-200 shrink-0 hover:opacity-80 transition-opacity"
          title={isPreviewMode ? 'Back to Create Studio' : 'Powered by ScoreBox'}
        >
          <img
            src="/assets/aistudio/image_af891be9.png"
            alt="ScoreBox logo"
            className="h-5 w-auto object-contain shrink-0"
          />
          <span className="font-display text-xs font-extrabold tracking-tight text-[#0b2341]">
            {siteDefaults.hubTitle || 'ScoreBox'}
          </span>
        </button>
      </div>
    </nav>
  );
};
