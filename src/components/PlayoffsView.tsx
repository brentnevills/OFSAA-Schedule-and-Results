import React, { useMemo, useState } from 'react';
import { Match } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { TeamLogo } from './TeamLogo';
import { Trophy, Medal, Edit3, Award, Download, Sparkles, ShieldAlert } from 'lucide-react';
import { GymSelector } from './GymSelector';
import { TimeSelector } from './TimeSelector';

interface PlayoffsViewProps {
  onOpenScoreModal: (match: Match) => void;
  onOpenLogin?: () => void;
  onOpenExport?: () => void;
}

function inferBracketSide(m: Match): 'championship' | 'consolation' | null {
  if (m.bracketSide) return m.bracketSide;
  if (
    m.stage === 'championship_qf' ||
    m.stage === 'championship_sf' ||
    m.stage === 'gold' ||
    m.stage === 'bronze' ||
    m.stage === 'bracket'
  ) {
    return 'championship';
  }
  if (
    m.stage === 'consolation_qf' ||
    m.stage === 'consolation_sf' ||
    m.stage === 'consolation_final'
  ) {
    return 'consolation';
  }
  return null;
}

function inferRoundIndex(m: Match): number {
  if (typeof m.roundIndex === 'number' && m.roundIndex > 0) return m.roundIndex;
  if (m.stage === 'championship_qf' || m.stage === 'consolation_qf') return 1;
  if (m.stage === 'championship_sf' || m.stage === 'consolation_sf') return 2;
  if (m.stage === 'gold' || m.stage === 'bronze' || m.stage === 'consolation_final') return 3;
  return 1;
}

function inferRoundTitle(roundIdx: number, matches: Match[], side: 'championship' | 'consolation'): string {
  const named = matches.find((m) => m.roundName)?.roundName;
  if (named) return named;
  if (matches.some((m) => m.stage === 'gold' || m.stage === 'bronze')) {
    return 'Championship Finals';
  }
  if (matches.some((m) => m.stage === 'consolation_final')) {
    return 'Consolation Final';
  }
  const prefix = side === 'consolation' ? 'Consolation ' : '';
  if (matches.length >= 8) return `${prefix}Round ${roundIdx}`;
  if (matches.length === 4) return `${prefix}Quarterfinals`;
  if (matches.length === 2) return `${prefix}Semifinals`;
  return `${prefix}Finals`;
}

export const PlayoffsView: React.FC<PlayoffsViewProps> = ({
  onOpenScoreModal,
  onOpenLogin,
  onOpenExport,
}) => {
  const { tournament, teamsMap, isAdmin, isPreviewMode } = useTournament();
  const [activePlayoffTab, setActivePlayoffTab] = useState<'championship' | 'consolation'>(
    'championship'
  );
  const formatMode =
    tournament.structureConfig?.formatMode ||
    (tournament.format === '20-team' || tournament.format === '16-team'
      ? 'pool_then_bracket'
      : tournament.format);
  const isDoubleElim = formatMode === 'double_elimination';
  const isPlacement = formatMode === 'pool_placement';

  const { champRounds, consolRounds } = useMemo(() => {
    const groupSide = (side: 'championship' | 'consolation') => {
      const sideMatches = tournament.matches.filter((m) => inferBracketSide(m) === side);
      const byRound = new Map<number, Match[]>();
      sideMatches.forEach((m) => {
        const r = inferRoundIndex(m);
        const list = byRound.get(r) || [];
        list.push(m);
        byRound.set(r, list);
      });

      return Array.from(byRound.entries())
        .sort(([a], [b]) => a - b)
        .map(([roundIdx, rMatches]) => {
          const sorted = [...rMatches].sort((a, b) => {
            if (a.stage === 'gold' && b.stage === 'bronze') return -1;
            if (a.stage === 'bronze' && b.stage === 'gold') return 1;
            return (a.bracketSlot || 0) - (b.bracketSlot || 0);
          });
          return {
            roundIdx,
            title: inferRoundTitle(roundIdx, sorted, side),
            matches: sorted,
          };
        });
    };

    return {
      champRounds: groupSide('championship'),
      consolRounds: groupSide('consolation'),
    };
  }, [tournament.matches]);

  const goldMatch = tournament.matches.find(
    (m) => m.id === 'GOLD' || m.stage === 'gold'
  );
  const bronzeMatch = tournament.matches.find(
    (m) => m.id === 'BRONZE' || m.stage === 'bronze'
  );
  const champTeam =
    goldMatch?.status === 'final' && goldMatch.winnerId
      ? teamsMap.get(goldMatch.winnerId)
      : undefined;
  const silverTeam =
    goldMatch?.status === 'final' && goldMatch.loserId
      ? teamsMap.get(goldMatch.loserId)
      : undefined;
  const bronzeTeam =
    bronzeMatch?.status === 'final' && bronzeMatch.winnerId
      ? teamsMap.get(bronzeMatch.winnerId)
      : undefined;

  const hasConsolation = consolRounds.length > 0;
  const effectiveTab =
    activePlayoffTab === 'consolation' && !hasConsolation
      ? 'championship'
      : activePlayoffTab;

  const pendingChallengeMatches = useMemo(
    () =>
      tournament.matches.filter(
        (m) => m.stage === 'tiebreaker_playoff' && m.status !== 'final'
      ),
    [tournament.matches]
  );

  const roundsToRender = effectiveTab === 'championship' ? champRounds : consolRounds;

  const renderTeamCard = (
    teamId: string,
    placeholder: string = 'TBD',
    isWinner: boolean = false,
    setsWon: number = 0,
    isByeMatch: boolean = false
  ) => {
    if (teamId === 'BYE') {
      return (
        <div className="flex items-center justify-between p-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400">
          <span className="font-bold tracking-wider uppercase text-[11px]">BYE</span>
          <span className="text-[10px] font-medium">Auto-Advance</span>
        </div>
      );
    }

    const team = teamsMap.get(teamId);

    return (
      <div
        className={`flex items-center justify-between p-2.5 rounded-xl border text-xs transition-colors ${
          isWinner
            ? 'bg-t-accent-soft border-t-accent text-slate-900 font-extrabold shadow-2xs'
            : 'bg-white border-slate-200 text-slate-700'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {team ? (
            <>
              <TeamLogo team={team} size="sm" />
              <div className="truncate min-w-0 flex-1">
                <span className="font-bold text-slate-900 truncate block text-xs sm:text-sm">
                  {team.schoolName || team.name}
                </span>
                <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold">
                  {team.poolSlot} • Seed #{team.seed}
                </span>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 text-slate-400 italic">
              <span className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center text-[10px] font-bold not-italic text-t-primary shrink-0">
                TBD
              </span>
              <span className="text-xs font-medium text-slate-500 truncate">{placeholder}</span>
            </div>
          )}
        </div>

        {!isByeMatch && (
          <span
            className={`font-mono text-base sm:text-lg min-w-[36px] sm:min-w-[42px] h-9 sm:h-10 px-2 flex items-center justify-center rounded-lg font-black shrink-0 transition-all ${
              isWinner
                ? 'bg-t-primary text-t-accent shadow-2xs ring-1 ring-t-accent/40'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {setsWon}
          </span>
        )}
      </div>
    );
  };

  const renderMatchCard = (match: Match) => {
    const isByeMatch =
      match.time === 'BYE' || match.team1Id === 'BYE' || match.team2Id === 'BYE';
    const t1Wins = match.team1SetsWon || 0;
    const t2Wins = match.team2SetsWon || 0;
    const isFinal = match.status === 'final';
    const isLive = match.status === 'in_progress';
    const t1Won = isFinal && match.winnerId === match.team1Id;
    const t2Won = isFinal && match.winnerId === match.team2Id;

    const isGold = match.id === 'GOLD' || match.stage === 'gold';
    const isBronze = match.id === 'BRONZE' || match.stage === 'bronze';

    return (
      <div
        key={match.id}
        className={`rounded-2xl shadow-xs p-3.5 sm:p-4 relative transition-all ${
          isGold
            ? 'border-2 border-amber-300 bg-gradient-to-br from-amber-50/70 to-white'
            : isBronze
            ? 'border border-amber-200 bg-white'
            : 'bg-white border border-slate-200 hover:border-t-accent'
        }`}
      >
        {(isGold || isBronze) && (
          <div className="flex items-center justify-between mb-2 text-xs font-extrabold text-t-primary">
            <span className="flex items-center gap-1.5">
              {isGold ? (
                <Award className="w-4 h-4 text-amber-500" />
              ) : (
                <Medal className="w-4 h-4 text-slate-400" />
              )}
              <span>{isGold ? 'Championship Final' : '3rd Place / Bronze Match'}</span>
            </span>
            {isGold && (
              <span className="text-[10px] bg-amber-200 text-amber-950 px-2 py-0.5 rounded font-bold">
                Title Match
              </span>
            )}
          </div>
        )}

        {/* Match Header */}
        <div className="flex items-center justify-between text-xs text-slate-500 mb-2.5 border-b border-slate-100 pb-2 gap-1.5">
          <div className="flex items-center gap-1.5 font-bold flex-wrap">
            <span className="text-t-primary uppercase tracking-wider font-black">
              {match.matchNumber || match.name || match.id}
            </span>
            {!isByeMatch && isLive && (
              <span className="text-[10px] font-bold uppercase tracking-wide text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                Live
              </span>
            )}
            {!isByeMatch && (
              <>
                <span className="text-slate-300">•</span>
                <TimeSelector
                  matchId={match.id}
                  currentTime={match.time}
                  currentDay={match.day}
                  currentDayLabel={match.dayLabel}
                  onOpenLogin={onOpenLogin}
                />
                <span className="text-slate-300">•</span>
                <GymSelector
                  matchId={match.id}
                  currentCourt={match.court}
                  onOpenLogin={onOpenLogin}
                />
              </>
            )}
          </div>

          {isAdmin && !isPreviewMode && !isByeMatch && (
            <button
              onClick={() => onOpenScoreModal(match)}
              className="text-xs font-bold text-t-primary bg-t-accent-soft px-2.5 py-1 rounded-md border border-t-accent/40 flex items-center gap-1 transition-opacity hover:opacity-85 shrink-0"
            >
              <Edit3 className="w-3 h-3" />
              <span>Score</span>
            </button>
          )}
        </div>

        {/* Teams */}
        <div className="space-y-2.5">
          {renderTeamCard(match.team1Id, match.team1Placeholder, t1Won, t1Wins, isByeMatch)}
          {renderTeamCard(match.team2Id, match.team2Placeholder, t2Won, t2Wins, isByeMatch)}
        </div>

        {/* Set breakdown */}
        {!isByeMatch && match.sets && match.sets.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs text-slate-600">
            <span className="font-bold text-[11px] uppercase tracking-wider text-slate-500">
              {isLive ? 'Live Sets:' : 'Sets:'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs sm:text-sm font-extrabold text-slate-800">
              {match.sets.map((s, idx) => {
                const isT1SetWinner = s.team1Score > s.team2Score;
                const isT2SetWinner = s.team2Score > s.team1Score;
                return (
                  <span
                    key={idx}
                    className="bg-slate-100/90 border border-slate-200 px-2 py-0.5 rounded-lg shadow-2xs flex items-center gap-1"
                  >
                    <span className="text-[10px] text-slate-400 font-sans font-semibold mr-0.5">
                      S{idx + 1}
                    </span>
                    <span className={isT1SetWinner ? 'text-t-primary font-black' : 'text-slate-600'}>
                      {s.team1Score}
                    </span>
                    <span className="text-slate-300">-</span>
                    <span
                      className={isT2SetWinner ? 'text-t-primary font-black' : 'text-slate-600'}
                    >
                      {s.team2Score}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Bracket Side Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-t-primary flex items-center gap-2">
            <Trophy className="w-5 h-5 text-sky-600" />
            <span>
              {isDoubleElim
                ? 'Double-Elimination Championship Bracket'
                : isPlacement
                ? 'Championship & Placement Brackets'
                : hasConsolation
                ? 'Championship & Consolation Brackets'
                : 'Tournament Playoff Bracket'}
            </span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {isDoubleElim
              ? `Two-loss elimination format (Best of ${
                  tournament.structureConfig?.playoffBestOf || 5
                }): Winners Bracket champ meets Losers Bracket survivor in the Grand Final.`
              : `Playoff matches are Best of ${
                  tournament.structureConfig?.playoffBestOf || 5
                } sets. Advancing teams populate automatically.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActivePlayoffTab('championship')}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              effectiveTab === 'championship'
                ? 'bg-t-primary text-t-accent shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>
              {isDoubleElim ? 'Winners Bracket & Grand Final' : 'Championship Bracket'}
            </span>
          </button>

          {hasConsolation && (
            <button
              onClick={() => setActivePlayoffTab('consolation')}
              className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                effectiveTab === 'consolation'
                  ? 'bg-t-primary text-t-accent shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Medal className="w-3.5 h-3.5" />
              <span>
                {isDoubleElim
                  ? 'Losers (Elimination) Bracket'
                  : isPlacement
                  ? 'Placement / Silver Bracket'
                  : 'Consolation Bracket'}
              </span>
            </button>
          )}

          {onOpenExport && (
            <button
              type="button"
              onClick={onOpenExport}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-t-accent-soft hover:opacity-85 text-t-primary border border-t-accent/40 flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-sky-600" />
              <span>Export Bracket PDF</span>
            </button>
          )}
        </div>
      </div>

      {pendingChallengeMatches.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-amber-950 uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
            <span>Pending 15-Point Challenge Match — Winner Advances Automatically</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {pendingChallengeMatches.map((cm) => {
              const t1 = teamsMap.get(cm.team1Id);
              const t2 = teamsMap.get(cm.team2Id);
              const t1Name = t1?.schoolName || t1?.name || cm.team1Id;
              const t2Name = t2?.schoolName || t2?.name || cm.team2Id;
              return (
                <div
                  key={cm.id}
                  className="bg-white border border-amber-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">
                      {cm.pool ? `Pool ${cm.pool}: ` : ''}
                      {t1Name} vs {t2Name}
                    </div>
                    <div className="text-[11px] text-amber-900">
                      {cm.dayLabel || `Day ${cm.day}`} · {cm.time} · {cm.court}
                      {cm.challengeTargetRank ? ` · Winner takes #${cm.challengeTargetRank}` : ''}
                    </div>
                  </div>
                  {isAdmin && !isPreviewMode && (
                    <button
                      type="button"
                      onClick={() => onOpenScoreModal(cm)}
                      className="px-2.5 py-1 rounded-lg bg-t-primary text-t-primary-fg font-bold text-[11px] shrink-0"
                    >
                      Score
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Podium Banner when Champion Crowned */}
      {effectiveTab === 'championship' && champTeam && (
        <div className="bg-t-primary text-t-primary-fg rounded-2xl p-5 border-2 border-amber-400/80 shadow-md flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                Tournament Champions
              </div>
              <div className="text-lg sm:text-xl font-black">
                {champTeam.schoolName || champTeam.name}
              </div>
              {silverTeam && (
                <p className="text-xs opacity-85 mt-0.5">
                  Silver Medalist: <strong>{silverTeam.schoolName || silverTeam.name}</strong>
                  {bronzeTeam ? (
                    <>
                      {' '}
                      • Bronze: <strong>{bronzeTeam.schoolName || bronzeTeam.name}</strong>
                    </>
                  ) : null}
                </p>
              )}
            </div>
          </div>
          <TeamLogo team={champTeam} size="lg" />
        </div>
      )}

      {/* Multi-Round Responsive Bracket Grid */}
      {roundsToRender.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500 text-sm">
          No playoff bracket matches are configured in this tournament format.
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-6 items-start ${
            roundsToRender.length === 2
              ? 'lg:grid-cols-2'
              : roundsToRender.length >= 4
              ? 'lg:grid-cols-2 xl:grid-cols-4'
              : 'lg:grid-cols-3'
          }`}
        >
          {roundsToRender.map((round) => (
            <div key={round.roundIdx} className="space-y-4">
              <div className="bg-t-primary text-t-primary-fg px-4 py-2.5 rounded-xl border-b-2 border-t-accent">
                <h3 className="text-xs font-black uppercase tracking-wider text-t-accent">
                  {round.title}
                </h3>
                <span className="text-[10px] opacity-80">
                  {round.matches.length} {round.matches.length === 1 ? 'Match' : 'Matches'} • Best of{' '}
                  {round.matches[0]?.bestOf || tournament.structureConfig?.playoffBestOf || 5}
                </span>
              </div>

              <div className="space-y-4">
                {round.matches.map((m) => renderMatchCard(m))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
