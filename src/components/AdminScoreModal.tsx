import React, { useState, useEffect } from 'react';
import { Match, SetScore } from '../types/tournament';
import { useTournament, extractSaveErrorMessage } from '../context/TournamentContext';
import { TeamLogo } from './TeamLogo';
import {
  X,
  Check,
  RotateCcw,
  AlertTriangle,
  MapPin,
  Calendar,
  Clock,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  Save,
} from 'lucide-react';
import { calculateSetsAndPoints } from '../utils/tiebreakerEngine';

interface AdminScoreModalProps {
  match: Match | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

function isRegulationCompletedSet(
  bestOf: 1 | 3 | 5,
  setNumber: number,
  s1: number,
  s2: number
): boolean {
  if (s1 === s2) return false;
  const isDecider = bestOf === 1 || (bestOf === 3 ? setNumber === 3 : setNumber === 5);
  const target = isDecider ? 15 : 25;
  return Math.max(s1, s2) >= target && Math.abs(s1 - s2) >= 2;
}

export const AdminScoreModal: React.FC<AdminScoreModalProps> = ({
  match,
  onClose,
  onSaved,
}) => {
  const { resetMatchScore, updateMatch, teamsMap, tournament, isPreviewMode } = useTournament();

  const dayOptions =
    tournament.dayLabels && tournament.dayLabels.length > 0
      ? tournament.dayLabels
      : [
          { day: 1, label: 'Day 1 - Pool Play', shortLabel: 'Day 1' },
          { day: 2, label: 'Day 2 - Pool & Playoffs', shortLabel: 'Day 2' },
          { day: 3, label: 'Day 3 - Finals', shortLabel: 'Day 3' },
        ];

  const [bestOf, setBestOf] = useState<1 | 3 | 5>(3);
  const [sets, setSets] = useState<SetScore[]>([]);
  const [matchMode, setMatchMode] = useState<'in_progress' | 'final'>('in_progress');
  const [userPinnedMode, setUserPinnedMode] = useState<boolean>(false);
  const [matchNotes, setMatchNotes] = useState<string>('');
  const [court, setCourt] = useState<string>('');
  const [matchDay, setMatchDay] = useState<number>(1);
  const [matchDayLabel, setMatchDayLabel] = useState<string>(dayOptions[0]?.label || 'Day 1');
  const [matchTime, setMatchTime] = useState<string>('9:00 AM');
  const [team1Id, setTeam1Id] = useState<string>('');
  const [team2Id, setTeam2Id] = useState<string>('');
  const [showDetails, setShowDetails] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [liveSavedNotice, setLiveSavedNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const buildSetsForBestOf = (targetBestOf: 1 | 3 | 5, existing: SetScore[]): SetScore[] => {
    const totalPossibleSets = targetBestOf === 1 ? 1 : targetBestOf === 3 ? 3 : 5;
    const fullSets: SetScore[] = [];
    for (let i = 1; i <= totalPossibleSets; i++) {
      const found = existing.find((s) => s.setNumber === i) || existing[i - 1];
      fullSets.push(
        found
          ? { setNumber: i, team1Score: found.team1Score || 0, team2Score: found.team2Score || 0 }
          : { setNumber: i, team1Score: 0, team2Score: 0 }
      );
    }
    return fullSets;
  };

  useEffect(() => {
    if (match) {
      const initialBestOf: 1 | 3 | 5 =
        match.bestOf === 1
          ? 1
          : match.bestOf === 5
          ? 5
          : match.stage === 'tiebreaker_playoff' && match.bestOf !== 3
          ? 1
          : 3;
      setBestOf(initialBestOf);
      const existing = (match.sets || []).map((s) => ({ ...s }));
      setSets(buildSetsForBestOf(initialBestOf, existing));
      setMatchMode(match.status === 'final' ? 'final' : 'in_progress');
      setUserPinnedMode(match.status === 'final');
      setMatchNotes(match.notes || '');
      setCourt(match.court || '');
      const d = match.day || 1;
      setMatchDay(d);
      const matchedDay = dayOptions.find((item) => item.day === d);
      setMatchDayLabel(match.dayLabel || matchedDay?.label || `Day ${d}`);
      setMatchTime(match.time || '9:00 AM');
      setTeam1Id(match.team1Id);
      setTeam2Id(match.team2Id);
      setShowDetails(false);
      setConfirmReset(false);
      setValidationError(null);
      setLiveSavedNotice(null);
      setIsSaving(false);
    }
  }, [match?.id]);

  // Derived sets summary
  const validSets = sets.filter((s) => s.team1Score > 0 || s.team2Score > 0);
  const setsNeeded = bestOf === 1 ? 1 : bestOf === 3 ? 2 : 3;

  const completedSetsList = validSets.filter((s) =>
    isRegulationCompletedSet(bestOf, s.setNumber, s.team1Score, s.team2Score)
  );
  const completedT1Sets = completedSetsList.filter((s) => s.team1Score > s.team2Score).length;
  const completedT2Sets = completedSetsList.filter((s) => s.team2Score > s.team1Score).length;
  const isRegulationMatchDecided =
    completedT1Sets >= setsNeeded || completedT2Sets >= setsNeeded;

  useEffect(() => {
    if (!match || userPinnedMode) return;
    setMatchMode(isRegulationMatchDecided ? 'final' : 'in_progress');
  }, [isRegulationMatchDecided, userPinnedMode, match?.id]);

  if (!match || isPreviewMode) return null;

  const handleChangeBestOf = (nextBestOf: 1 | 3 | 5) => {
    setBestOf(nextBestOf);
    setSets((prev) => buildSetsForBestOf(nextBestOf, prev));
    setLiveSavedNotice(null);
  };

  const team1 = teamsMap.get(team1Id || match.team1Id);
  const team2 = teamsMap.get(team2Id || match.team2Id);

  const t1DisplayName =
    team1?.schoolName || team1?.name || match.team1Placeholder || team1Id || `Seed #${match.team1Id}`;
  const t2DisplayName =
    team2?.schoolName || team2?.name || match.team2Placeholder || team2Id || `Seed #${match.team2Id}`;

  const setScoreValue = (index: number, team: 'team1' | 'team2', num: number) => {
    const clamped = Math.max(0, Math.min(99, num));
    setValidationError(null);
    setLiveSavedNotice(null);
    setSets((prev) =>
      prev.map((s, idx) =>
        idx === index
          ? team === 'team1'
            ? { ...s, team1Score: clamped }
            : { ...s, team2Score: clamped }
          : s
      )
    );
  };

  const handleScoreInput = (index: number, team: 'team1' | 'team2', raw: string) => {
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    const num = digitsOnly === '' ? 0 : parseInt(digitsOnly, 10);
    setScoreValue(index, team, num);
  };

  const adjustScore = (index: number, team: 'team1' | 'team2', delta: number) => {
    const current =
      team === 'team1' ? sets[index]?.team1Score || 0 : sets[index]?.team2Score || 0;
    setScoreValue(index, team, current + delta);
  };

  const previewMatch: Match = {
    ...match,
    team1Id: team1Id || match.team1Id,
    team2Id: team2Id || match.team2Id,
    bestOf,
    status: matchMode,
    sets: validSets,
  };
  const allSetsCalc = calculateSetsAndPoints(previewMatch);

  const isEffectiveFinal = validSets.length > 0 && matchMode === 'final';
  const displayT1Sets = isEffectiveFinal ? allSetsCalc.team1Sets : completedT1Sets;
  const displayT2Sets = isEffectiveFinal ? allSetsCalc.team2Sets : completedT2Sets;

  const performSave = async (options: {
    targetStatus: 'in_progress' | 'final';
    keepOpen: boolean;
    customNotice?: string;
  }) => {
    if (isSaving) return;

    if (options.targetStatus === 'final') {
      if (validSets.length === 0) {
        setValidationError('Enter at least one set score before marking the match as Final.');
        return;
      }
      const tiedSet = validSets.find((s) => s.team1Score === s.team2Score);
      if (tiedSet) {
        setValidationError(
          `Set ${tiedSet.setNumber} is tied (${tiedSet.team1Score}-${tiedSet.team2Score}). Finish the set or save as Live Progress instead.`
        );
        return;
      }
      if (allSetsCalc.team1Sets === allSetsCalc.team2Sets) {
        setValidationError(
          `Match sets are tied (${allSetsCalc.team1Sets}-${allSetsCalc.team2Sets}). Save as Live Progress until a winner is decided.`
        );
        return;
      }
    }

    setValidationError(null);
    setIsSaving(true);

    const matchUpdates: Partial<Match> = {
      bestOf,
      team1Id: team1Id || match.team1Id,
      team2Id: team2Id || match.team2Id,
      court: court.trim() || match.court,
      notes: matchNotes.trim(),
      day: matchDay,
      dayLabel: matchDayLabel.trim(),
      time: matchTime.trim(),
    };

    if (validSets.length > 0) {
      matchUpdates.sets = validSets;
      matchUpdates.status = options.targetStatus;
      if (options.targetStatus === 'final') {
        matchUpdates.team1SetsWon = allSetsCalc.team1Sets;
        matchUpdates.team2SetsWon = allSetsCalc.team2Sets;
        matchUpdates.winnerId = allSetsCalc.winnerId;
        matchUpdates.loserId = allSetsCalc.loserId;
      } else {
        matchUpdates.team1SetsWon = completedT1Sets;
        matchUpdates.team2SetsWon = completedT2Sets;
        matchUpdates.winnerId = undefined;
        matchUpdates.loserId = undefined;
      }
    } else {
      matchUpdates.sets = [];
      matchUpdates.status = 'scheduled';
      matchUpdates.team1SetsWon = 0;
      matchUpdates.team2SetsWon = 0;
      matchUpdates.winnerId = undefined;
      matchUpdates.loserId = undefined;
    }

    try {
      await updateMatch(match.id, matchUpdates);
      const setsText = validSets.map((s) => `${s.team1Score}-${s.team2Score}`).join(', ');
      const summary =
        validSets.length > 0
          ? options.targetStatus === 'final'
            ? `Saved Final: ${t1DisplayName} vs ${t2DisplayName} (${allSetsCalc.team1Sets}-${allSetsCalc.team2Sets}).`
            : `Saved Live: ${t1DisplayName} vs ${t2DisplayName} (${setsText}).`
          : `Updated match info for ${t1DisplayName} vs ${t2DisplayName}.`;
      onSaved?.(summary);

      if (options.keepOpen) {
        setLiveSavedNotice(
          options.customNotice ||
            (validSets.length > 0
              ? `Live score saved (${setsText}). Ready for next update.`
              : 'Match info saved.')
        );
      } else {
        onClose();
      }
    } catch (err) {
      setValidationError(`Failed to save match: ${extractSaveErrorMessage(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await performSave({
      targetStatus: validSets.length > 0 ? matchMode : 'in_progress',
      keepOpen: false,
    });
  };

  const handleReset = async () => {
    if (isSaving || isPreviewMode) return;
    setValidationError(null);
    setLiveSavedNotice(null);
    setIsSaving(true);
    try {
      await resetMatchScore(match.id);
      onSaved?.(`Cleared score for ${t1DisplayName} vs ${t2DisplayName}.`);
      onClose();
    } catch (err) {
      setValidationError(`Failed to reset match: ${extractSaveErrorMessage(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const stageLabel =
    match.stage === 'tiebreaker_playoff'
      ? match.name || (match.pool ? `Pool ${match.pool} · 15-Pt Challenge` : '15-Pt Challenge')
      : match.pool
      ? `${match.stage === 'repool' ? 'Re-Pool' : 'Pool'} ${match.pool}`
      : match.name || match.roundName || 'Playoff';

  const venueOptions =
    tournament.venues && tournament.venues.length > 0
      ? tournament.venues
      : ['Court 1', 'Court 2', 'Court 3', 'Court 4'];

  const sortedTeams = [...tournament.teams].sort((a, b) => a.seed - b.seed);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[94vh] text-slate-800"
      >
        {/* Sticky Header */}
        <div className="bg-t-primary text-t-primary-fg px-4 sm:px-6 py-3.5 flex items-center justify-between border-b-2 border-t-accent shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-white/15 text-t-accent border border-t-accent/40 px-2 py-0.5 rounded">
                {stageLabel}
              </span>
              <span className="text-[11px] opacity-85 truncate">
                {court || match.court || 'Court 1'} • {matchTime}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-extrabold mt-0.5">
              Match Scorekeeper
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="opacity-80 hover:opacity-100 p-1.5 rounded-lg hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close scorekeeper"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Matchup Summary Card */}
          <div className="bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-200 grid grid-cols-7 items-center text-center gap-1">
            {/* Team 1 */}
            <div className="col-span-3 flex items-center gap-2 text-left min-w-0">
              <TeamLogo team={team1} size="sm" className="shrink-0" />
              <div className="min-w-0">
                <span className="text-[10px] text-t-primary font-bold uppercase block">
                  {team1?.poolSlot || match.team1Placeholder || 'Team 1'}
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 block truncate">
                  {t1DisplayName}
                </span>
              </div>
            </div>

            {/* Sets Tally */}
            <div className="col-span-1 flex flex-col items-center">
              <span
                className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded ${
                  isEffectiveFinal
                    ? 'bg-emerald-100 text-emerald-800'
                    : validSets.length > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'text-slate-500'
                }`}
              >
                {isEffectiveFinal ? 'Final' : validSets.length > 0 ? 'Live' : 'Sets'}
              </span>
              <div className="flex items-center gap-1 font-mono text-2xl sm:text-3xl font-black text-t-primary mt-0.5">
                <span>{displayT1Sets}</span>
                <span className="text-slate-400 font-normal">-</span>
                <span>{displayT2Sets}</span>
              </div>
            </div>

            {/* Team 2 */}
            <div className="col-span-3 flex items-center justify-end gap-2 text-right min-w-0">
              <div className="min-w-0">
                <span className="text-[10px] text-t-primary font-bold uppercase block">
                  {team2?.poolSlot || match.team2Placeholder || 'Team 2'}
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 block truncate">
                  {t2DisplayName}
                </span>
              </div>
              <TeamLogo team={team2} size="sm" className="shrink-0" />
            </div>
          </div>

          {/* Match Status & Set Mode Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Submit Mode:
              </span>
              <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setMatchMode('in_progress');
                    setUserPinnedMode(true);
                    setValidationError(null);
                  }}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    matchMode === 'in_progress'
                      ? 'bg-amber-500 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Live (In Progress)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMatchMode('final');
                    setUserPinnedMode(true);
                    setValidationError(null);
                  }}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    matchMode === 'final'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Final Result
                </button>
              </div>
            </div>

            <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => handleChangeBestOf(1)}
                className={`px-2 py-1 rounded transition-colors ${
                  bestOf === 1 ? 'bg-amber-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Single 15-point deciding challenge set (win by 2)"
              >
                1×15
              </button>
              <button
                type="button"
                onClick={() => handleChangeBestOf(3)}
                className={`px-2 py-1 rounded transition-colors ${
                  bestOf === 3 ? 'bg-t-primary text-t-primary-fg' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bo3
              </button>
              <button
                type="button"
                onClick={() => handleChangeBestOf(5)}
                className={`px-2 py-1 rounded transition-colors ${
                  bestOf === 5 ? 'bg-t-primary text-t-primary-fg' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bo5
              </button>
            </div>
          </div>

          {/* Sets Input */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {bestOf === 1
                  ? '15-Point Challenge Set (Win by 2, No Cap)'
                  : 'Set Scores (Submit One Point or One Set at a Time)'}
              </h4>
              <span className="text-[11px] text-slate-500">
                Use <strong className="text-t-primary">+ / -</strong> or quick{' '}
                <strong className="text-t-primary">{bestOf === 1 ? '15' : '25'}</strong>
              </span>
            </div>

            {sets.map((set, idx) => {
              const setNum = idx + 1;
              const isDecider = bestOf === 1 || (bestOf === 3 ? setNum === 3 : setNum === 5);
              const targetPoints = isDecider ? 15 : 25;
              const hasAnyScore = set.team1Score > 0 || set.team2Score > 0;
              const isTied = hasAnyScore && set.team1Score === set.team2Score;
              const isSetComplete =
                hasAnyScore &&
                isRegulationCompletedSet(bestOf, setNum, set.team1Score, set.team2Score);
              const setLeaderName =
                hasAnyScore && !isTied
                  ? set.team1Score > set.team2Score
                    ? t1DisplayName
                    : t2DisplayName
                  : null;
              const isOptionalUnused = isEffectiveFinal && !hasAnyScore;

              return (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border space-y-2.5 transition-colors ${
                    isOptionalUnused
                      ? 'bg-slate-50/50 border-slate-200/70 opacity-75'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-t-primary text-t-accent flex items-center justify-center text-[10px] font-mono">
                        {setNum}
                      </span>
                      <span>Set {setNum}</span>
                      {isDecider && (
                        <span className="text-[10px] text-sky-700 font-semibold">
                          {bestOf === 1 ? '(to 15 · win by 2)' : '(to 15)'}
                        </span>
                      )}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isTied ? (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                          Tied Live ({set.team1Score}-{set.team2Score})
                        </span>
                      ) : setLeaderName ? (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded truncate max-w-[155px] ${
                            isSetComplete || matchMode === 'final'
                              ? 'text-emerald-800 bg-emerald-100'
                              : 'text-amber-800 bg-amber-100'
                          }`}
                        >
                          {isSetComplete ? `${setLeaderName} (${set.team1Score}-${set.team2Score})` : `Leading: ${setLeaderName}`}
                        </span>
                      ) : isOptionalUnused ? (
                        <span className="text-[10px] font-medium text-slate-400">
                          Not needed
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">Optional if unplayed</span>
                      )}

                      {hasAnyScore && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            performSave({
                              targetStatus: 'in_progress',
                              keepOpen: true,
                              customNotice: `Saved Set ${setNum} (${set.team1Score}-${set.team2Score}) live.`,
                            })
                          }
                          className="text-[10px] font-bold px-2 py-0.5 rounded bg-white hover:bg-sky-50 text-sky-800 border border-sky-200 transition-colors disabled:opacity-50"
                          title={`Submit Set ${setNum} live without closing`}
                        >
                          Save Set {setNum}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-11 gap-1.5 sm:gap-2 items-end">
                    {/* Team 1 Score Box + Touch Controls */}
                    <div className="col-span-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-slate-600 font-semibold truncate">
                          {t1DisplayName}
                        </span>
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setScoreValue(idx, 'team1', targetPoints)}
                          className="text-[10px] font-black px-1.5 py-0.5 rounded bg-t-accent-soft hover:opacity-85 text-t-primary border border-t-accent/50 shrink-0 transition-opacity"
                          title={`Quick set ${targetPoints}`}
                        >
                          {targetPoints}
                        </button>
                      </div>

                      <div className="flex items-stretch gap-1">
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => adjustScore(idx, 'team1', -1)}
                          className="w-9 h-12 sm:w-8 sm:h-11 rounded-lg bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-600 shrink-0 touch-manipulation"
                          aria-label={`Decrease Set ${setNum} score for ${t1DisplayName}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={set.team1Score === 0 ? '' : String(set.team1Score)}
                          onChange={(e) => handleScoreInput(idx, 'team1', e.target.value)}
                          onFocus={(e) => e.currentTarget.select()}
                          placeholder="0"
                          aria-label={`Set ${setNum} score for ${t1DisplayName}`}
                          className="w-full min-w-0 h-12 sm:h-11 bg-white border border-slate-300 rounded-lg text-center text-xl font-black font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => adjustScore(idx, 'team1', 1)}
                          className="w-9 h-12 sm:w-8 sm:h-11 rounded-lg bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-700 shrink-0 touch-manipulation"
                          aria-label={`Increase Set ${setNum} score for ${t1DisplayName}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="col-span-1 text-center font-bold text-slate-400 text-xs pb-3.5">
                      -
                    </div>

                    {/* Team 2 Score Box + Touch Controls */}
                    <div className="col-span-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setScoreValue(idx, 'team2', targetPoints)}
                          className="text-[10px] font-black px-1.5 py-0.5 rounded bg-t-accent-soft hover:opacity-85 text-t-primary border border-t-accent/50 shrink-0 transition-opacity"
                          title={`Quick set ${targetPoints}`}
                        >
                          {targetPoints}
                        </button>
                        <span className="text-[10px] text-slate-600 font-semibold truncate text-right">
                          {t2DisplayName}
                        </span>
                      </div>

                      <div className="flex items-stretch gap-1">
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => adjustScore(idx, 'team2', -1)}
                          className="w-9 h-12 sm:w-8 sm:h-11 rounded-lg bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-600 shrink-0 touch-manipulation"
                          aria-label={`Decrease Set ${setNum} score for ${t2DisplayName}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={set.team2Score === 0 ? '' : String(set.team2Score)}
                          onChange={(e) => handleScoreInput(idx, 'team2', e.target.value)}
                          onFocus={(e) => e.currentTarget.select()}
                          placeholder="0"
                          aria-label={`Set ${setNum} score for ${t2DisplayName}`}
                          className="w-full min-w-0 h-12 sm:h-11 bg-white border border-slate-300 rounded-lg text-center text-xl font-black font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => adjustScore(idx, 'team2', 1)}
                          className="w-9 h-12 sm:w-8 sm:h-11 rounded-lg bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-700 shrink-0 touch-manipulation"
                          aria-label={`Increase Set ${setNum} score for ${t2DisplayName}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Collapsible Match Day, Time, Court, Teams & Notes */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/70">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-t-primary hover:bg-slate-100/80 transition-colors"
            >
              <span className="flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span className="truncate">
                  Schedule, Court, Teams &amp; Notes ({court || 'Court 1'} • {matchTime})
                </span>
              </span>
              <span className="flex items-center gap-1 text-[11px] text-sky-700 shrink-0 ml-2">
                <span>{showDetails ? 'Hide' : 'Edit'}</span>
                {showDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>

            {showDetails && (
              <div className="p-3.5 pt-2 border-t border-slate-200 bg-white space-y-3.5">
                {/* Match Date & Time */}
                <div className="bg-t-accent-soft border border-t-accent/40 p-3 rounded-xl space-y-2.5">
                  <span className="text-[11px] font-black text-t-primary uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-sky-600" />
                    <span>Match Day &amp; Start Time</span>
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                        Tournament Day
                      </label>
                      <select
                        value={matchDay}
                        onChange={(e) => {
                          const dayNum = Number(e.target.value);
                          setMatchDay(dayNum);
                          const matched = dayOptions.find((item) => item.day === dayNum);
                          setMatchDayLabel(matched?.label || `Day ${dayNum}`);
                        }}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        {dayOptions.map((d) => (
                          <option key={d.day} value={d.day}>
                            {d.label}
                          </option>
                        ))}
                        {!dayOptions.some((d) => d.day === matchDay) && (
                          <option value={matchDay}>Day {matchDay}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1 mb-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>Start Time</span>
                      </label>
                      <input
                        type="text"
                        list="match-time-presets"
                        value={matchTime}
                        onChange={(e) => setMatchTime(e.target.value)}
                        placeholder="e.g. 9:00 AM"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                      <datalist id="match-time-presets">
                        {[
                          '8:00 AM',
                          '9:00 AM',
                          '10:15 AM',
                          '11:30 AM',
                          '12:00 PM',
                          '1:30 PM',
                          '3:00 PM',
                          '4:30 PM',
                          '6:00 PM',
                          '7:30 PM',
                        ].map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                </div>

                {/* Court / Venue Quick Select */}
                <div>
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between mb-1.5">
                    <span>Match Court / Venue</span>
                    <span className="text-[11px] font-normal text-slate-400">
                      Tap or type custom
                    </span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {venueOptions.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setCourt(v)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          court === v
                            ? 'bg-t-primary text-t-accent ring-2 ring-t-accent/50 shadow-xs'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={court}
                    onChange={(e) => setCourt(e.target.value)}
                    placeholder="e.g. Court 1, Main Gym, Aux Gym"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition"
                  />
                </div>

                {/* Manual Team Assignment Override */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Team 1 Slot Override
                    </label>
                    <select
                      value={team1Id}
                      onChange={(e) => setTeam1Id(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-800"
                    >
                      <option value="TBD">TBD ({match.team1Placeholder || 'Open'})</option>
                      <option value="BYE">BYE (Auto Advance)</option>
                      {sortedTeams.map((t) => (
                        <option key={t.id} value={t.id}>
                          #{t.seed} {t.schoolName || t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Team 2 Slot Override
                    </label>
                    <select
                      value={team2Id}
                      onChange={(e) => setTeam2Id(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-800"
                    >
                      <option value="TBD">TBD ({match.team2Placeholder || 'Open'})</option>
                      <option value="BYE">BYE (Auto Advance)</option>
                      {sortedTeams.map((t) => (
                        <option key={t.id} value={t.id}>
                          #{t.seed} {t.schoolName || t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Convenor Match Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={matchNotes}
                    onChange={(e) => setMatchNotes(e.target.value)}
                    placeholder="e.g. Official timeout note or match comment"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Live Confirmation / Validation Message */}
          {liveSavedNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{liveSavedNotice}</span>
            </div>
          )}

          {validationError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{validationError}</span>
            </div>
          )}
        </div>

        {/* Sticky Modal Footer */}
        <div className="bg-slate-50 px-4 sm:px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleReset}
                disabled={isSaving}
                className="text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 px-3 py-2 rounded-lg transition-colors disabled:opacity-50"
              >
                {isSaving ? 'Clearing...' : 'Confirm Clear'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                disabled={isSaving}
                className="text-xs font-semibold text-slate-600 px-2 py-2 rounded-lg hover:bg-slate-200"
              >
                Keep
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              disabled={isSaving}
              className="text-xs font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-50 px-2.5 py-2 rounded-lg border border-rose-200 flex items-center gap-1 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}

          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {validSets.length > 0 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  performSave({
                    targetStatus: 'in_progress',
                    keepOpen: true,
                  })
                }
                className="text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-3 py-2.5 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5 text-amber-700" />
                <span>Save Live Update</span>
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="text-xs font-bold text-t-primary-fg px-4 sm:px-5 py-2.5 rounded-lg bg-t-primary hover-bg-t-primary-dark shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Check className="w-4 h-4 text-t-accent" />
              <span>
                {isSaving
                  ? 'Saving...'
                  : validSets.length > 0
                  ? matchMode === 'final'
                    ? 'Save Final & Close'
                    : 'Save Live & Close'
                  : 'Save Match Info'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
