import React, { useMemo, useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { Match, PoolId } from '../types/tournament';
import {
  DEFAULT_TIEBREAK_CONFIG,
  POINTS_SYSTEM_META,
  computePoolTiebreakerReport,
  formatRatio,
} from '../utils/tiebreakerEngine';
import { exportTournamentResultsPdf } from '../utils/exportResultsPdf';
import { TournamentLogo } from './TournamentLogo';
import {
  Download,
  Printer,
  X,
  CheckCircle2,
  Trophy,
  Medal,
  TableProperties,
  Loader2,
  Layers,
} from 'lucide-react';

interface ExportResultsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExported?: (msg: string) => void;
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

export const ExportResultsModal: React.FC<ExportResultsModalProps> = ({
  isOpen,
  onClose,
  onExported,
}) => {
  const { tournament, standingsByPool, repoolStandingsByPool, teamsMap, matchesMap } =
    useTournament();

  const pools: PoolId[] = useMemo(() => Object.keys(standingsByPool).sort(), [standingsByPool]);
  const repoolIds: PoolId[] = useMemo(
    () => Object.keys(repoolStandingsByPool).sort(),
    [repoolStandingsByPool]
  );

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
          const named = sorted.find((m) => m.roundName)?.roundName;
          const title =
            named ||
            (sorted.some((m) => m.stage === 'gold' || m.stage === 'bronze')
              ? 'Championship Finals'
              : sorted.some((m) => m.stage === 'consolation_final')
              ? 'Consolation Final'
              : `${side === 'consolation' ? 'Consolation ' : ''}Round ${roundIdx}`);
          return { roundIdx, title, matches: sorted };
        });
    };
    return {
      champRounds: groupSide('championship'),
      consolRounds: groupSide('consolation'),
    };
  }, [tournament.matches]);

  const [includePools, setIncludePools] = useState(true);
  const [includeRepools, setIncludeRepools] = useState(true);
  const [includeChampionshipBracket, setIncludeChampionshipBracket] = useState(true);
  const [includeConsolationBracket, setIncludeConsolationBracket] = useState(true);
  const [includeSetScores, setIncludeSetScores] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastDownloadedFile, setLastDownloadedFile] = useState<string | null>(null);

  if (!isOpen) return null;

  const hasPoolsSection = pools.length > 0 && includePools;
  const hasRepoolsSection = repoolIds.length > 0 && includeRepools;
  const hasChampSection = champRounds.length > 0 && includeChampionshipBracket;
  const hasConsolSection = consolRounds.length > 0 && includeConsolationBracket;
  const hasAnySection =
    hasPoolsSection || hasRepoolsSection || hasChampSection || hasConsolSection;

  const tiebreakConfig = tournament.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG;
  const ptsMeta = POINTS_SYSTEM_META[tiebreakConfig.pointsSystem] || POINTS_SYSTEM_META.match_wins;

  const handleDownloadPdf = async () => {
    if (!hasAnySection || isExporting) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const filename = await exportTournamentResultsPdf(
        tournament,
        standingsByPool,
        teamsMap,
        matchesMap,
        {
          includePools: hasPoolsSection,
          includeRepools: hasRepoolsSection,
          includeChampionshipBracket: hasChampSection,
          includeConsolationBracket: hasConsolSection,
          includeSetScores,
        },
        repoolStandingsByPool
      );
      setLastDownloadedFile(filename);
      onExported?.(`Downloaded ${filename}`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate PDF. Please try Print View.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const renderPreviewBracketCard = (match: Match, isGold = false) => {
    const t1 = teamsMap.get(match.team1Id);
    const t2 = teamsMap.get(match.team2Id);
    const isFinal = match.status === 'final';
    const isBye = match.time === 'BYE' || match.team1Id === 'BYE' || match.team2Id === 'BYE';
    const t1Won = isFinal && match.winnerId === match.team1Id;
    const t2Won = isFinal && match.winnerId === match.team2Id;

    const t1Name =
      match.team1Id === 'BYE'
        ? 'BYE'
        : t1
        ? t1.schoolName || t1.name
        : match.team1Placeholder || 'TBD';
    const t2Name =
      match.team2Id === 'BYE'
        ? 'BYE'
        : t2
        ? t2.schoolName || t2.name
        : match.team2Placeholder || 'TBD';

    return (
      <div
        key={match.id}
        className={`rounded-lg border overflow-hidden bg-white ${
          isGold ? 'border-amber-400 ring-1 ring-amber-200' : 'border-slate-300'
        }`}
      >
        <div
          className={`px-2.5 py-1 flex items-center justify-between text-[10px] font-bold border-b border-slate-200 ${
            isGold ? 'bg-amber-50 text-amber-900' : 'bg-slate-100 text-t-primary'
          }`}
        >
          <span className="truncate">
            {match.matchNumber || match.name || match.id}
            {!isBye ? ` · ${match.time}${match.court ? ` · ${match.court}` : ''}` : ' · BYE'}
          </span>
          <span className={isFinal ? 'text-emerald-700' : 'text-slate-500'}>
            {isFinal ? 'FINAL' : 'SCHED'}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {[
            { team: t1, name: t1Name, won: t1Won, sets: match.team1SetsWon },
            { team: t2, name: t2Name, won: t2Won, sets: match.team2SetsWon },
          ].map((side, idx) => (
            <div
              key={idx}
              className={`px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs ${
                side.won ? 'bg-emerald-50/70 font-bold text-slate-900' : 'text-slate-700'
              }`}
            >
              <div className="min-w-0">
                <div className="truncate leading-tight">{side.name}</div>
                {side.team && (
                  <div className="text-[10px] text-slate-500 font-normal">
                    {side.team.poolSlot} · Seed #{side.team.seed}
                  </div>
                )}
              </div>
              {!isBye && (
                <span
                  className={`font-mono tabular-nums text-xs font-black px-2 py-0.5 rounded shrink-0 ${
                    side.won ? 'bg-t-primary text-t-primary-fg' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {isFinal ? side.sets ?? 0 : '—'}
                </span>
              )}
            </div>
          ))}
        </div>

        {includeSetScores && !isBye && (
          <div className="px-2.5 py-1.5 bg-slate-50 border-t border-slate-200 text-[10px] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            {match.sets && match.sets.length > 0 ? (
              <>
                <span className="font-bold text-slate-500 uppercase">Sets:</span>
                {match.sets.map((s, idx) => (
                  <span key={idx} className="font-mono tabular-nums font-bold text-t-primary">
                    S{idx + 1}: {s.team1Score}-{s.team2Score}
                  </span>
                ))}
              </>
            ) : (
              <span className="text-slate-400">
                {match.bestOf === 1 ? '1 Set to 15' : `Best of ${match.bestOf}`} · {match.dayLabel}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderPoolPreviewBlock = (poolId: PoolId, stage: 'pool' | 'repool') => {
    const standings =
      stage === 'repool' ? repoolStandingsByPool[poolId] || [] : standingsByPool[poolId] || [];
    const poolMatches = tournament.matches.filter(
      (m) => m.pool === poolId && m.stage === stage
    );
    const matrixTeams = [...standings.map((s) => s.team)].sort((a, b) => {
      const slotNumA = parseInt(a.poolSlot.replace(/\D/g, '') || String(a.seed), 10);
      const slotNumB = parseInt(b.poolSlot.replace(/\D/g, '') || String(b.seed), 10);
      if (slotNumA !== slotNumB) return slotNumA - slotNumB;
      return a.seed - b.seed;
    });
    const hasTie = standings.some((s) => s.isTied);
    const tieReport = hasTie
      ? computePoolTiebreakerReport(
          poolId,
          tournament.teams,
          tournament.matches,
          tiebreakConfig,
          stage,
          standings.map((s) => s.team)
        )
      : null;

    const rpMeta =
      stage === 'repool'
        ? tournament.structureConfig?.repools?.find((r) => r.id === poolId)
        : undefined;

    return (
      <div
        key={`${stage}-${poolId}`}
        className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs print:break-inside-avoid"
      >
        <div className="bg-t-primary text-t-primary-fg px-4 py-2 flex items-center justify-between border-b-2 border-t-accent">
          <span className="text-xs sm:text-sm font-black">
            {stage === 'repool'
              ? `${rpMeta?.name || `Re-Pool ${poolId}`} — Standings & Results Matrix`
              : `Pool ${poolId} — Standings & Results Matrix`}
          </span>
          <span className="text-[11px] opacity-85 font-mono tabular-nums">
            {poolMatches.filter((m) => m.status === 'final').length} / {poolMatches.length} Matches Final
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200">
          <div className="xl:col-span-5 overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[10px]">
                <tr>
                  <th className="py-2 px-2 text-center">Rk</th>
                  <th className="py-2 px-2">Team</th>
                  <th className="py-2 px-1.5 text-center">{ptsMeta.colLabel}</th>
                  <th className="py-2 px-1.5 text-center">MW-ML</th>
                  <th className="py-2 px-1.5 text-center">SW-SL</th>
                  <th className="py-2 px-1.5 text-center">Set R</th>
                  <th className="py-2 px-1.5 text-center">Pt R</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standings.map((st) => (
                  <tr
                    key={st.teamId}
                    className={
                      st.advancementStatus === 'championship_qf' ||
                      st.advancementStatus === 'champ_repool'
                        ? 'bg-emerald-50/40'
                        : st.advancementStatus === 'consolation_qf' ||
                          st.advancementStatus === 'consol_repool'
                        ? 'bg-t-accent-soft'
                        : ''
                    }
                  >
                    <td className="py-2 px-2 text-center font-black text-t-primary font-mono tabular-nums">
                      {st.rank}
                    </td>
                    <td className="py-2 px-2">
                      <div className="font-bold text-slate-900 truncate max-w-[160px]">
                        {st.team.schoolName || st.team.name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        #{st.team.seed} · {st.team.association}
                      </div>
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums font-black text-t-primary">
                      {tiebreakConfig.pointsSystem === 'fivb_3210' ||
                      tiebreakConfig.pointsSystem === 'standard_210' ||
                      tiebreakConfig.pointsSystem === 'set_bonus_pts'
                        ? st.leaguePoints
                        : tiebreakConfig.pointsSystem === 'win_pct'
                        ? `${Math.round(st.winPct * 100)}%`
                        : st.matchesWon}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums font-bold">
                      {st.matchesWon}-{st.matchesLost}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums">
                      {st.setsWon}-{st.setsLost}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-600">
                      {formatRatio(st.setRatio)}
                    </td>
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-600">
                      {formatRatio(st.pointRatio)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="xl:col-span-7 overflow-x-auto p-3 bg-slate-50/50">
            <table className="w-full text-center text-[11px] border-collapse bg-white">
              <thead>
                <tr className="bg-slate-100 text-t-primary">
                  <th className="p-1.5 border border-slate-200 text-left font-black min-w-[120px]">
                    Head-to-Head
                  </th>
                  {matrixTeams.map((t) => (
                    <th key={t.id} className="p-1.5 border border-slate-200 font-black min-w-[74px]">
                      {t.poolSlot || `#${t.seed}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixTeams.map((rowTeam) => (
                  <tr key={rowTeam.id}>
                    <td className="p-1.5 border border-slate-200 text-left">
                      <div className="font-bold text-slate-900 truncate max-w-[125px]">
                        <span className="text-t-primary font-black mr-1">{rowTeam.poolSlot}</span>
                        {rowTeam.schoolName || rowTeam.name}
                      </div>
                    </td>
                    {matrixTeams.map((colTeam) => {
                      if (rowTeam.id === colTeam.id) {
                        return (
                          <td
                            key={colTeam.id}
                            className="p-1.5 border border-slate-200 bg-slate-100 text-slate-400 font-bold"
                          >
                            —
                          </td>
                        );
                      }
                      const match = poolMatches.find(
                        (m) =>
                          (m.team1Id === rowTeam.id && m.team2Id === colTeam.id) ||
                          (m.team1Id === colTeam.id && m.team2Id === rowTeam.id)
                      );
                      if (!match) {
                        return (
                          <td key={colTeam.id} className="p-1.5 border border-slate-200 text-slate-300">
                            —
                          </td>
                        );
                      }
                      if (match.status !== 'final') {
                        return (
                          <td
                            key={colTeam.id}
                            className="p-1.5 border border-slate-200 bg-slate-50 text-slate-500"
                          >
                            <div className="font-bold text-[10px]">{match.time}</div>
                            <div className="text-[9px] text-slate-400">
                              {match.court || 'Scheduled'}
                            </div>
                          </td>
                        );
                      }

                      const isRowTeam1 = match.team1Id === rowTeam.id;
                      const rowSetsWon = isRowTeam1
                        ? match.team1SetsWon ?? 0
                        : match.team2SetsWon ?? 0;
                      const colSetsWon = isRowTeam1
                        ? match.team2SetsWon ?? 0
                        : match.team1SetsWon ?? 0;
                      const rowWon = match.winnerId === rowTeam.id;
                      const setScores = (match.sets || []).map((s) =>
                        isRowTeam1 ? `${s.team1Score}-${s.team2Score}` : `${s.team2Score}-${s.team1Score}`
                      );

                      return (
                        <td
                          key={colTeam.id}
                          className={`p-1.5 border border-slate-200 ${
                            rowWon ? 'bg-emerald-50 text-emerald-950' : 'bg-rose-50 text-rose-950'
                          }`}
                        >
                          <div className="font-mono tabular-nums font-black text-xs leading-tight">
                            {rowSetsWon}-{colSetsWon}
                          </div>
                          {includeSetScores && setScores.length > 0 && (
                            <div className="font-mono tabular-nums text-[9.5px] font-semibold text-slate-700 leading-tight mt-0.5">
                              {setScores.join(', ')}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {tieReport && tieReport.reports.length > 0 && (
          <div className="px-4 py-2 bg-amber-50/70 border-t border-amber-200 text-[11px] text-amber-900 font-medium">
            <strong>Tiebreaker Resolution:</strong>{' '}
            {tieReport.reports.map((r) => `${r.ruleCitation} (${r.explanation})`).join(' · ')}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs export-modal-overlay">
      <div className="bg-[#f4f7fb] border border-slate-300 rounded-2xl max-w-6xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[94vh] text-slate-800 export-modal-shell">
        {/* Top Controls Toolbar */}
        <div className="bg-t-primary text-t-primary-fg px-4 sm:px-6 py-3.5 border-b-2 border-t-accent flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <TournamentLogo size="sm" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black truncate">
                Export Official Tournament Results
              </h2>
              <p className="text-[11px] opacity-85 truncate">
                Landscape PDF styled with your custom colors &amp; tournament logo · All set scores included
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!hasAnySection}
              className="px-3.5 py-2 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/20 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 text-t-accent" />
              <span>Print View</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!hasAnySection || isExporting}
              className="px-4 py-2 rounded-lg text-xs font-extrabold bg-t-accent hover:opacity-90 disabled:opacity-40 text-t-accent-fg shadow-sm flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isExporting ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="opacity-80 hover:opacity-100 p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              aria-label="Close export preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Section Selection Strip */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              PDF Sections:
            </span>
            {pools.length > 0 && (
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includePools}
                  onChange={(e) => setIncludePools(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Pool Play &amp; Matrices ({pools.length})</span>
              </label>
            )}
            {repoolIds.length > 0 && (
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeRepools}
                  onChange={(e) => setIncludeRepools(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Re-Pools ({repoolIds.length})</span>
              </label>
            )}
            {champRounds.length > 0 && (
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeChampionshipBracket}
                  onChange={(e) => setIncludeChampionshipBracket(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>
                  {tournament.format === 'double_elimination'
                    ? 'Winners Bracket & Grand Final'
                    : 'Championship Bracket'}
                </span>
              </label>
            )}
            {consolRounds.length > 0 && (
              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeConsolationBracket}
                  onChange={(e) => setIncludeConsolationBracket(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>
                  {tournament.format === 'double_elimination'
                    ? 'Losers Bracket'
                    : tournament.format === 'pool_placement'
                    ? 'Silver / Placement Bracket'
                    : 'Consolation Bracket'}
                </span>
              </label>
            )}
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeSetScores}
                onChange={(e) => setIncludeSetScores(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Show All Set Scores</span>
            </label>
          </div>

          {lastDownloadedFile && (
            <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>PDF saved: {lastDownloadedFile}</span>
            </div>
          )}
          {exportError && (
            <div className="text-rose-700 font-semibold text-xs">{exportError}</div>
          )}
        </div>

        {/* Report Preview Canvas */}
        <div id="export-report-preview" className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {!hasAnySection ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Select at least one section above to preview and export the tournament results PDF.
            </div>
          ) : (
            <>
              {/* Report Title Masthead */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:border-0 print:shadow-none print:p-0 print:pb-3">
                <div className="flex items-center gap-3.5">
                  <TournamentLogo size="lg" />
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-t-primary">
                      {tournament.name}
                    </h3>
                    <p className="text-xs text-slate-600">
                      Host: {tournament.mainVenue} · {tournament.location} · {tournament.dates}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right text-xs text-slate-500">
                  <div className="font-bold text-t-primary">Official Results Summary</div>
                  <div>Landscape US Letter PDF · All Set Scores Included</div>
                </div>
              </div>

              {/* SECTION 1: POOL STANDINGS & MATRICES */}
              {hasPoolsSection && (
                <div className="space-y-5">
                  <div className="flex items-center gap-2 text-sm font-black text-t-primary uppercase tracking-wider">
                    <TableProperties className="w-4 h-4 text-sky-600" />
                    <span>Pool Play Standings &amp; Head-to-Head Matrices</span>
                  </div>
                  {pools.map((poolId) => renderPoolPreviewBlock(poolId, 'pool'))}
                </div>
              )}

              {/* SECTION 1B: STAGE 2 RE-POOLS */}
              {hasRepoolsSection && (
                <div className="space-y-5 print:break-before-page">
                  <div className="flex items-center gap-2 text-sm font-black text-t-primary uppercase tracking-wider">
                    <Layers className="w-4 h-4 text-sky-600" />
                    <span>Stage 2 Championship &amp; Consolation Re-Pools</span>
                  </div>
                  {repoolIds.map((rpId) => renderPoolPreviewBlock(rpId, 'repool'))}
                </div>
              )}

              {/* SECTION 2: CHAMPIONSHIP BRACKET */}
              {hasChampSection && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs space-y-4 print:break-before-page">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                    <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-sky-600" />
                      <span>
                        {tournament.format === 'double_elimination'
                          ? 'Winners Bracket & Grand Final'
                          : 'Championship Playoff Bracket'}{' '}
                        (Best of {tournament.structureConfig?.playoffBestOf || 5} Sets)
                      </span>
                    </h3>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-4 items-center ${
                      champRounds.length === 2
                        ? 'lg:grid-cols-2'
                        : champRounds.length >= 4
                        ? 'lg:grid-cols-2 xl:grid-cols-4'
                        : 'lg:grid-cols-3'
                    }`}
                  >
                    {champRounds.map((round) => (
                      <div key={round.roundIdx} className="space-y-3">
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          {round.title}
                        </div>
                        {round.matches.map((m) =>
                          renderPreviewBracketCard(m, m.stage === 'gold' || m.id === 'GOLD')
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION 3: CONSOLATION BRACKET */}
              {hasConsolSection && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs space-y-4 print:break-before-page">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                    <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                      <Medal className="w-4 h-4 text-sky-600" />
                      <span>
                        {tournament.format === 'double_elimination'
                          ? 'Losers (Elimination) Bracket'
                          : tournament.format === 'pool_placement'
                          ? 'Silver / Placement Bracket'
                          : 'Consolation Playoff Bracket'}{' '}
                        (Best of {tournament.structureConfig?.playoffBestOf || 5} Sets)
                      </span>
                    </h3>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-4 items-center ${
                      consolRounds.length === 2
                        ? 'lg:grid-cols-2'
                        : consolRounds.length >= 4
                        ? 'lg:grid-cols-2 xl:grid-cols-4'
                        : 'lg:grid-cols-3'
                    }`}
                  >
                    {consolRounds.map((round) => (
                      <div key={round.roundIdx} className="space-y-3">
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          {round.title}
                        </div>
                        {round.matches.map((m) => renderPreviewBracketCard(m, false))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
