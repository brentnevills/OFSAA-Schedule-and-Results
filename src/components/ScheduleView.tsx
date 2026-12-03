import React, { useState, useMemo, useEffect } from 'react';
import { Match, PoolId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { TeamLogo } from './TeamLogo';
import { Clock, Edit3, Calendar, CheckCircle2, ShieldCheck, ArrowLeft, Users } from 'lucide-react';
import { GymSelector } from './GymSelector';
import { TimeSelector } from './TimeSelector';
import { parseTimeToMinutesSafe } from '../utils/tournamentGenerator';

interface ScheduleViewProps {
  onOpenScoreModal: (match: Match) => void;
  onOpenLogin?: () => void;
  highlightedMatchId?: string | null;
  onClearHighlight?: () => void;
  returnToStandingsPool?: PoolId | null;
  onReturnToStandings?: () => void;
}

export const parseTimeToMinutes = parseTimeToMinutesSafe;

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  onOpenScoreModal,
  onOpenLogin,
  highlightedMatchId,
  onClearHighlight,
  returnToStandingsPool,
  onReturnToStandings,
}) => {
  const { tournament, teamsMap, isAdmin, isPreviewMode, standingsByPool, repoolStandingsByPool } =
    useTournament();
  const [selectedDay, setSelectedDay] = useState<number | 'ALL'>('ALL');
  const [selectedStage, setSelectedStage] = useState<
    'ALL' | 'pool' | 'repool' | 'challenge' | 'playoffs'
  >('ALL');
  const [selectedPool, setSelectedPool] = useState<PoolId | 'ALL'>('ALL');
  const [selectedCourt, setSelectedCourt] = useState<string>('ALL');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('ALL');

  const availableDays = useMemo(() => {
    const daySet = new Map<number, string>();
    (tournament.dayLabels || []).forEach((d) => {
      daySet.set(d.day, d.shortLabel || `Day ${d.day}`);
    });
    tournament.matches.forEach((m) => {
      if (m.day && !daySet.has(m.day)) {
        daySet.set(m.day, `Day ${m.day}`);
      }
    });
    return Array.from(daySet.entries())
      .sort(([a], [b]) => a - b)
      .map(([day, shortLabel]) => ({ day, shortLabel }));
  }, [tournament.dayLabels, tournament.matches]);

  const hasRepools = useMemo(
    () => tournament.matches.some((m) => m.stage === 'repool'),
    [tournament.matches]
  );

  const hasPools = useMemo(
    () => tournament.matches.some((m) => m.stage === 'pool' || m.stage === 'repool'),
    [tournament.matches]
  );

  const hasChallenges = useMemo(
    () => tournament.matches.some((m) => m.stage === 'tiebreaker_playoff'),
    [tournament.matches]
  );

  const hasPlayoffs = useMemo(
    () =>
      tournament.matches.some(
        (m) => m.stage !== 'pool' && m.stage !== 'repool' && m.stage !== 'tiebreaker_playoff'
      ),
    [tournament.matches]
  );

  const availablePools = useMemo(() => {
    const set = new Set<string>([
      ...Object.keys(standingsByPool),
      ...Object.keys(repoolStandingsByPool),
    ]);
    tournament.matches.forEach((m) => {
      if (m.pool) set.add(m.pool);
    });
    return Array.from(set).sort();
  }, [standingsByPool, repoolStandingsByPool, tournament.matches]);

  const allAvailableCourts = useMemo(() => {
    const defaultVenues =
      tournament.venues && tournament.venues.length > 0 ? tournament.venues : ['Court 1'];
    const set = new Set<string>(defaultVenues);
    for (const m of tournament.matches) {
      if (m.court && m.court.trim() && m.time !== 'BYE') {
        set.add(m.court.trim());
      }
    }
    return Array.from(set);
  }, [tournament.venues, tournament.matches]);

  // Smooth scroll when coming from pool H2H matrix
  useEffect(() => {
    if (!highlightedMatchId) return;

    const targetMatch = tournament.matches.find((m) => m.id === highlightedMatchId);
    if (!targetMatch) return;

    setSelectedDay('ALL');
    setSelectedStage('ALL');
    setSelectedPool('ALL');
    setSelectedCourt('ALL');
    setSelectedTeamId('ALL');

    const timer = setTimeout(() => {
      const el = document.getElementById(`match-${highlightedMatchId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [highlightedMatchId, tournament.matches]);

  const filteredMatches = useMemo(() => {
    return tournament.matches.filter((m) => {
      if (m.time === 'BYE' && m.team1Id === 'BYE' && m.team2Id === 'BYE') return false;
      if (selectedDay !== 'ALL' && m.day !== selectedDay) return false;
      if (selectedStage === 'pool' && m.stage !== 'pool') return false;
      if (selectedStage === 'repool' && m.stage !== 'repool') return false;
      if (selectedStage === 'challenge' && m.stage !== 'tiebreaker_playoff') return false;
      if (
        selectedStage === 'playoffs' &&
        (m.stage === 'pool' || m.stage === 'repool')
      ) {
        return false;
      }
      if (selectedPool !== 'ALL' && m.pool !== selectedPool) return false;
      if (selectedCourt !== 'ALL' && m.court !== selectedCourt) return false;
      if (
        selectedTeamId !== 'ALL' &&
        m.team1Id !== selectedTeamId &&
        m.team2Id !== selectedTeamId
      ) {
        return false;
      }
      return true;
    });
  }, [
    tournament.matches,
    selectedDay,
    selectedStage,
    selectedPool,
    selectedCourt,
    selectedTeamId,
  ]);

  const sortedMatches = useMemo(() => {
    return [...filteredMatches].sort((a, b) => {
      const dayDiff = (a.day || 1) - (b.day || 1);
      if (dayDiff !== 0) return dayDiff;

      const timeA = a.time === 'BYE' ? 9999 : parseTimeToMinutes(a.time);
      const timeB = b.time === 'BYE' ? 9999 : parseTimeToMinutes(b.time);
      if (timeA !== timeB) return timeA - timeB;

      const numA =
        typeof a.matchNumber === 'number'
          ? a.matchNumber
          : parseInt(String(a.matchNumber || a.id).replace(/\D/g, ''), 10) || 0;
      const numB =
        typeof b.matchNumber === 'number'
          ? b.matchNumber
          : parseInt(String(b.matchNumber || b.id).replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });
  }, [filteredMatches]);

  const groupedByTime = useMemo(() => {
    const groups: { [key: string]: Match[] } = {};
    for (const match of sortedMatches) {
      const key =
        match.time === 'BYE'
          ? `${match.dayLabel || `Day ${match.day}`} • Auto-Advance BYEs`
          : `${match.dayLabel || `Day ${match.day}`} • ${match.time}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(match);
    }
    return groups;
  }, [sortedMatches]);

  return (
    <div className="space-y-6">
      {/* Schedule Controls & Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-t-primary flex items-center gap-2">
              <Calendar className="w-5 h-5 text-sky-600" />
              <span>Tournament Schedule &amp; Scores</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {hasPools
                ? `Pool matches: Best of ${tournament.structureConfig?.poolBestOf || 3}`
                : ''}
              {hasPools && hasChallenges ? ' • ' : ''}
              {hasChallenges ? 'Challenge games: 1 set to 15' : ''}
              {(hasPools || hasChallenges) && hasPlayoffs ? ' • ' : ''}
              {hasPlayoffs
                ? `Playoffs: Best of ${tournament.structureConfig?.playoffBestOf || 5}`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {/* Team Quick Filter */}
            <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl px-2.5 py-1.5 border border-slate-200">
              <Users className="w-3.5 h-3.5 text-t-primary shrink-0" />
              <select
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                aria-label="Filter schedule by team"
                className="bg-transparent text-xs font-bold text-slate-800 outline-none max-w-[180px]"
              >
                <option value="ALL">All Teams</option>
                {[...tournament.teams]
                  .sort((a, b) => a.seed - b.seed)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      #{t.seed} {t.schoolName || t.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="text-xs font-semibold text-slate-500">
              Showing <strong className="text-slate-900 font-bold">{filteredMatches.length}</strong>{' '}
              matches
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="bg-t-accent-soft border border-t-accent/40 rounded-xl px-3.5 py-2 text-xs text-t-primary flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
              <span>
                {isPreviewMode ? (
                  <>
                    <strong>Setup Preview:</strong> Click any match time or gym badge to preview schedule adjustments. Score entry is locked until uploaded live.
                  </>
                ) : (
                  <>
                    <strong>Convenor Control:</strong> Click any match time or gym badge to update it inline, or click <strong>Score</strong> to enter set results.
                  </>
                )}
              </span>
            </span>
          </div>
        )}

        {/* Filter Groups */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 overflow-x-auto no-scrollbar pb-0.5">
          {/* Day Filters */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setSelectedDay('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                selectedDay === 'ALL'
                  ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Days
            </button>
            {availableDays.map((d) => (
              <button
                key={d.day}
                onClick={() => setSelectedDay(d.day)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedDay === d.day
                    ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d.shortLabel}
              </button>
            ))}
          </div>

          {/* Stage Filters */}
          {(hasPools || hasPlayoffs || hasChallenges) && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setSelectedStage('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedStage === 'ALL'
                    ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Stages
              </button>
              {hasPools && (
                <button
                  onClick={() => setSelectedStage('pool')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    selectedStage === 'pool'
                      ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pool Play
                </button>
              )}
              {hasRepools && (
                <button
                  onClick={() => setSelectedStage('repool')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    selectedStage === 'repool'
                      ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Re-Pools
                </button>
              )}
              {hasChallenges && (
                <button
                  onClick={() => setSelectedStage('challenge')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    selectedStage === 'challenge'
                      ? 'bg-amber-600 text-white shadow-2xs'
                      : 'text-amber-900 hover:text-amber-950'
                  }`}
                >
                  15-Pt Challenges
                </button>
              )}
              {hasPlayoffs && (
                <button
                  onClick={() => setSelectedStage('playoffs')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    selectedStage === 'playoffs'
                      ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Playoffs
                </button>
              )}
            </div>
          )}

          {/* Pool Filters */}
          {availablePools.length > 0 && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setSelectedPool('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedPool === 'ALL'
                    ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Pools
              </button>
              {availablePools.map((p) => (
                <button
                  key={p}
                  onClick={() => setSelectedPool(p)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    selectedPool === p
                      ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          {/* Location / Court Filters */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setSelectedCourt('ALL')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                selectedCourt === 'ALL'
                  ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Courts
            </button>
            {allAvailableCourts.map((gym) => (
              <button
                key={gym}
                onClick={() => setSelectedCourt(gym)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedCourt === gym
                    ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {gym}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Match Listings Grouped by Time */}
      <div className="space-y-6">
        {Object.entries(groupedByTime).map(([timeHeader, matches]) => (
          <div key={timeHeader} className="space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-600" />
              <h3 className="text-sm font-black text-t-primary uppercase tracking-wider">
                {timeHeader}
              </h3>
              <div className="h-px bg-slate-200 flex-1 ml-2" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {matches.map((match) => {
                const isBye =
                  match.time === 'BYE' ||
                  match.team1Id === 'BYE' ||
                  match.team2Id === 'BYE';
                const team1 = teamsMap.get(match.team1Id);
                const team2 = teamsMap.get(match.team2Id);
                const isFinal = match.status === 'final';
                const isLive = match.status === 'in_progress';
                const hasScoresToDisplay = isFinal || isLive;
                const isT1Winner = match.winnerId && match.winnerId === match.team1Id;
                const isT2Winner = match.winnerId && match.winnerId === match.team2Id;
                const isHighlighted = highlightedMatchId === match.id;

                const t1Name =
                  match.team1Id === 'BYE'
                    ? 'BYE'
                    : team1?.schoolName ||
                      team1?.name ||
                      match.team1Placeholder ||
                      `Seed #${match.team1Id}`;
                const t2Name =
                  match.team2Id === 'BYE'
                    ? 'BYE'
                    : team2?.schoolName ||
                      team2?.name ||
                      match.team2Placeholder ||
                      `Seed #${match.team2Id}`;

                return (
                  <div
                    key={match.id}
                    id={`match-${match.id}`}
                    className={`bg-white border rounded-2xl p-4 shadow-xs transition-all duration-300 ${
                      isHighlighted
                        ? 'ring-4 ring-sky-500 shadow-xl bg-t-accent-soft/60 border-t-accent scale-[1.01]'
                        : isFinal
                        ? 'border-slate-300'
                        : 'border-slate-200 hover:border-t-accent'
                    }`}
                  >
                    {isHighlighted && (
                      <div className="bg-t-primary text-t-primary-fg px-3.5 py-2 rounded-xl flex items-center justify-between text-xs font-bold mb-3 shadow-sm border border-t-accent">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>
                            {isFinal ? 'Game Results' : 'Game Schedule'}:{' '}
                            <strong>
                              {match.stage === 'tiebreaker_playoff'
                                ? match.name ||
                                  (match.pool
                                    ? `Pool ${match.pool} · 15-Pt Challenge`
                                    : '15-Pt Challenge')
                                : match.pool
                                ? `${match.stage === 'repool' ? 'Re-Pool' : 'Pool'} ${match.pool}`
                                : match.name || ''}{' '}
                              Match #{match.matchNumber || match.id}
                            </strong>
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          {returnToStandingsPool && onReturnToStandings && (
                            <button
                              type="button"
                              onClick={onReturnToStandings}
                              className="bg-t-accent text-t-accent-fg px-2.5 py-1 rounded-md text-[11px] font-black flex items-center gap-1"
                            >
                              <ArrowLeft className="w-3 h-3" />
                              <span>Back to Matrix</span>
                            </button>
                          )}
                          {onClearHighlight && (
                            <button
                              type="button"
                              onClick={onClearHighlight}
                              className="opacity-70 hover:opacity-100 text-xs px-1"
                              title="Dismiss highlight"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Card Top */}
                    <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-100 flex-wrap gap-2">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <span
                          className={`font-extrabold px-2.5 py-0.5 rounded-md text-[11px] ${
                            match.stage === 'tiebreaker_playoff'
                              ? 'bg-amber-100 text-amber-950 border border-amber-300'
                              : 'text-t-primary bg-t-accent-soft border border-t-accent/40'
                          }`}
                        >
                          {match.stage === 'tiebreaker_playoff'
                            ? match.name ||
                              (match.pool
                                ? `Pool ${match.pool} · 15-Pt Challenge`
                                : '15-Pt Challenge')
                            : match.pool
                            ? `${match.stage === 'repool' ? 'Re-Pool' : 'Pool'} ${match.pool}`
                            : match.name || match.matchNumber}
                        </span>
                        {match.stage === 'tiebreaker_playoff' && (
                          <span className="text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                            {match.bestOf === 1 ? '1 Set to 15' : `Bo${match.bestOf}`}
                            {match.challengeTargetRank
                              ? ` · Winner #${match.challengeTargetRank}`
                              : ''}
                          </span>
                        )}
                        {!isBye && (
                          <>
                            <TimeSelector
                              matchId={match.id}
                              currentTime={match.time}
                              currentDay={match.day}
                              currentDayLabel={match.dayLabel}
                              onOpenLogin={onOpenLogin}
                            />
                            <GymSelector
                              matchId={match.id}
                              currentCourt={match.court}
                              onOpenLogin={onOpenLogin}
                            />
                          </>
                        )}
                        <span className="text-slate-500 font-semibold text-[11px]">
                          #{match.matchNumber || match.id}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isBye ? (
                          <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                            BYE Advance
                          </span>
                        ) : isFinal ? (
                          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Final
                          </span>
                        ) : isLive ? (
                          <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                            Live
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                            Scheduled
                          </span>
                        )}

                        {isAdmin && !isPreviewMode && !isBye && (
                          <button
                            onClick={() => onOpenScoreModal(match)}
                            className="text-xs font-bold text-t-primary hover:bg-t-accent-soft bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200 flex items-center gap-1 transition-colors"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Score</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Team Matchup with Large Bold Scores */}
                    <div className="py-3 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <TeamLogo team={team1} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-sm sm:text-base truncate leading-snug ${
                                  isT1Winner
                                    ? 'font-black text-slate-900'
                                    : 'font-semibold text-slate-800'
                                }`}
                              >
                                {t1Name}
                              </span>
                              {team1 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                  #{team1.seed}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-slate-500 block truncate">
                              {team1?.association || match.team1Placeholder || 'Qualifier'}
                            </span>
                          </div>
                        </div>

                        <div className="text-right pl-2 shrink-0">
                          <span
                            className={`min-w-[42px] h-10 sm:min-w-[48px] sm:h-12 px-2.5 flex items-center justify-center font-mono font-black text-2xl sm:text-3xl rounded-xl transition-all ${
                              isT1Winner
                                ? 'bg-t-primary text-t-accent shadow-sm ring-1 ring-t-accent/40'
                                : isFinal
                                ? 'bg-slate-100 text-slate-600'
                                : isLive
                                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                : 'bg-slate-50 text-slate-300 border border-dashed border-slate-200 text-xl'
                            }`}
                          >
                            {hasScoresToDisplay ? match.team1SetsWon ?? 0 : '—'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <TeamLogo team={team2} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-sm sm:text-base truncate leading-snug ${
                                  isT2Winner
                                    ? 'font-black text-slate-900'
                                    : 'font-semibold text-slate-800'
                                }`}
                              >
                                {t2Name}
                              </span>
                              {team2 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                  #{team2.seed}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] sm:text-[11px] text-slate-500 block truncate">
                              {team2?.association || match.team2Placeholder || 'Qualifier'}
                            </span>
                          </div>
                        </div>

                        <div className="text-right pl-2 shrink-0">
                          <span
                            className={`min-w-[42px] h-10 sm:min-w-[48px] sm:h-12 px-2.5 flex items-center justify-center font-mono font-black text-2xl sm:text-3xl rounded-xl transition-all ${
                              isT2Winner
                                ? 'bg-t-primary text-t-accent shadow-sm ring-1 ring-t-accent/40'
                                : isFinal
                                ? 'bg-slate-100 text-slate-600'
                                : isLive
                                ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                : 'bg-slate-50 text-slate-300 border border-dashed border-slate-200 text-xl'
                            }`}
                          >
                            {hasScoresToDisplay ? match.team2SetsWon ?? 0 : '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Set-by-Set Breakdown */}
                    {hasScoresToDisplay && match.sets && match.sets.length > 0 && (
                      <div className="pt-2.5 mt-1 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
                          {isLive ? 'Live Set Scores:' : 'Set Scores:'}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          {match.sets.map((s, idx) => {
                            const isT1SetWinner = s.team1Score > s.team2Score;
                            const isT2SetWinner = s.team2Score > s.team1Score;
                            return (
                              <div
                                key={idx}
                                className="bg-slate-100/90 border border-slate-200/90 rounded-lg px-2.5 py-1 sm:py-1.5 flex items-center gap-1 text-xs sm:text-sm font-mono font-extrabold text-slate-800 shadow-2xs"
                              >
                                <span className="text-[10px] text-slate-400 font-sans font-semibold mr-0.5">
                                  S{idx + 1}
                                </span>
                                <span
                                  className={
                                    isT1SetWinner ? 'text-t-primary font-black' : 'text-slate-600'
                                  }
                                >
                                  {s.team1Score}
                                </span>
                                <span className="text-slate-300">-</span>
                                <span
                                  className={
                                    isT2SetWinner ? 'text-t-primary font-black' : 'text-slate-600'
                                  }
                                >
                                  {s.team2Score}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {filteredMatches.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
            <p className="text-sm font-semibold">
              No matches match your current filter criteria.
            </p>
            <button
              onClick={() => {
                setSelectedDay('ALL');
                setSelectedStage('ALL');
                setSelectedPool('ALL');
                setSelectedCourt('ALL');
                setSelectedTeamId('ALL');
              }}
              className="mt-3 text-xs font-bold text-sky-700 hover:underline"
            >
              Reset All Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
