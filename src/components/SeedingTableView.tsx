import React, { useMemo, useState } from 'react';
import { useTournament, extractSaveErrorMessage } from '../context/TournamentContext';
import { TeamLogo } from './TeamLogo';
import { ListOrdered, Edit3, CheckCircle2, Clock, UserPlus, RefreshCw } from 'lucide-react';

interface SeedingTableViewProps {
  onOpenTeamModal: (teamId: string) => void;
}

export const SeedingTableView: React.FC<SeedingTableViewProps> = ({ onOpenTeamModal }) => {
  const {
    tournament,
    isAdmin,
    updateTeamSeed,
    updateTeam,
    rebalancePoolsBySeed,
    standingsByPool,
  } = useTournament();
  const [seedingNotice, setSeedingNotice] = useState<{ text: string; error?: boolean } | null>(
    null
  );
  const [isRebalancing, setIsRebalancing] = useState(false);

  const sortedTeams = useMemo(
    () => [...tournament.teams].sort((a, b) => a.seed - b.seed),
    [tournament.teams]
  );

  const formatMode =
    tournament.structureConfig?.formatMode ||
    (tournament.format === '20-team' || tournament.format === '16-team'
      ? 'pool_then_bracket'
      : tournament.format);
  const isBracketOnly =
    formatMode === 'bracket_only' || formatMode === 'double_elimination';
  const poolLetters = useMemo(() => Object.keys(standingsByPool).sort(), [standingsByPool]);

  const poolMatrixRows = useMemo(() => {
    if (isBracketOnly || poolLetters.length === 0) return [];
    const byPool: Record<string, typeof sortedTeams> = {};
    let maxDepth = 0;
    for (const p of poolLetters) {
      const list = sortedTeams
        .filter((t) => t.pool === p)
        .sort((a, b) => {
          const sa = parseInt(a.poolSlot.replace(/\D/g, '') || String(a.seed), 10);
          const sb = parseInt(b.poolSlot.replace(/\D/g, '') || String(b.seed), 10);
          return sa - sb;
        });
      byPool[p] = list;
      if (list.length > maxDepth) maxDepth = list.length;
    }
    return Array.from({ length: maxDepth }, (_, rowIdx) => ({
      rowIdx,
      cells: poolLetters.map((p) => byPool[p][rowIdx] || null),
    }));
  }, [isBracketOnly, poolLetters, sortedTeams]);

  const handleSeedChange = async (teamId: string, label: string, newSeed: number) => {
    try {
      await updateTeamSeed(teamId, newSeed);
      setSeedingNotice({ text: `Moved ${label} to Seed #${newSeed} and updated draw.` });
      setTimeout(() => setSeedingNotice(null), 3500);
    } catch (err) {
      setSeedingNotice({
        text: `Failed to change seed: ${extractSaveErrorMessage(err)}`,
        error: true,
      });
    }
  };

  const handleToggleQualified = async (teamId: string, label: string, current: boolean) => {
    try {
      await updateTeam(teamId, { isQualified: !current });
      setSeedingNotice({
        text: `${label} marked as ${!current ? 'Confirmed' : 'Pending'}.`,
      });
      setTimeout(() => setSeedingNotice(null), 3500);
    } catch (err) {
      setSeedingNotice({
        text: `Failed to update status: ${extractSaveErrorMessage(err)}`,
        error: true,
      });
    }
  };

  const handleRebalancePools = async () => {
    if (isRebalancing) return;
    setIsRebalancing(true);
    try {
      await rebalancePoolsBySeed();
      setSeedingNotice({
        text: 'Pools re-balanced to seed order and match schedule updated.',
      });
      setTimeout(() => setSeedingNotice(null), 3500);
    } catch (err) {
      setSeedingNotice({
        text: `Failed to sync pools: ${extractSaveErrorMessage(err)}`,
        error: true,
      });
    } finally {
      setIsRebalancing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-t-primary flex items-center gap-2">
              <ListOrdered className="w-5 h-5 text-sky-600" />
              <span>Tournament Seeding &amp; {isBracketOnly ? 'Bracket Order' : 'Pool Draw'}</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl">
              {formatMode === 'double_elimination'
                ? `${tournament.teams.length} teams seeded #1 through #${tournament.teams.length} into the Double-Elimination Winners & Losers Bracket.`
                : isBracketOnly
                ? `${tournament.teams.length} teams seeded #1 through #${tournament.teams.length} into the Single-Elimination Bracket draw.`
                : formatMode === 'power_pools_bracket'
                ? `${tournament.teams.length} teams tiered with top seeds in Power Pool A and remaining seeds balanced across Pools ${poolLetters.slice(1).join(', ') || 'B+'}.`
                : `${tournament.teams.length} teams seeded #1 through #${tournament.teams.length} and balanced across ${poolLetters.length} pool${
                    poolLetters.length === 1 ? '' : 's'
                  } (${poolLetters.join(', ')}) via serpentine seeding.`}
            </p>
          </div>
          <div className="text-xs font-bold bg-t-accent-soft text-t-primary px-3.5 py-1.5 rounded-xl border border-t-accent/40 self-start">
            {tournament.teams.filter((t) => t.isQualified).length} of {tournament.teams.length} Teams
            Confirmed
          </div>
        </div>

        {seedingNotice && (
          <div
            className={`mt-3 px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
              seedingNotice.error
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <span>{seedingNotice.text}</span>
            <button
              type="button"
              onClick={() => setSeedingNotice(null)}
              className="underline text-[11px]"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Dynamic Serpentine Pool Allocation Matrix */}
      {!isBracketOnly && poolMatrixRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black text-t-primary uppercase tracking-wider">
                Pool Allocation Matrix ({poolLetters.length} Pools)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live serpentine pool placement reflecting every seeded team.
              </p>
            </div>
            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2 self-start">
                <button
                  type="button"
                  onClick={handleRebalancePools}
                  disabled={isRebalancing}
                  className="text-[11px] font-bold text-slate-700 hover:text-t-primary bg-slate-100 hover:bg-t-accent-soft border border-slate-200 hover:border-t-accent/40 px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isRebalancing ? 'animate-spin' : ''}`} />
                  <span>{isRebalancing ? 'Syncing...' : 'Sync Pools by Seed'}</span>
                </button>
                <span className="text-[11px] font-bold text-t-primary bg-t-accent-soft border border-t-accent/40 px-2.5 py-1 rounded-lg">
                  Click any slot to edit team
                </span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs border border-slate-200 rounded-xl overflow-hidden min-w-[480px]">
              <thead className="bg-t-primary text-t-primary-fg font-extrabold uppercase text-[11px] border-b border-t-accent">
                <tr>
                  {poolLetters.map((p, idx) => (
                    <th
                      key={p}
                      className={`py-2.5 px-3 text-t-accent ${
                        idx < poolLetters.length - 1 ? 'border-r border-white/15' : ''
                      }`}
                    >
                      Pool {p}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700 text-xs">
                {poolMatrixRows.map((row) => (
                  <tr key={row.rowIdx} className={row.rowIdx % 2 === 0 ? 'bg-slate-50/40' : 'bg-white'}>
                    {row.cells.map((team, colIdx) => {
                      const isRightBorder = colIdx < poolLetters.length - 1;
                      if (!team) {
                        return (
                          <td
                            key={`empty-${colIdx}`}
                            className={`p-3 text-slate-300 italic ${
                              isRightBorder ? 'border-r border-slate-200' : ''
                            }`}
                          >
                            —
                          </td>
                        );
                      }

                      return (
                        <td
                          key={team.id}
                          onClick={() => {
                            if (isAdmin) onOpenTeamModal(team.id);
                          }}
                          className={`p-3 text-left align-top transition-colors ${
                            isRightBorder ? 'border-r border-slate-200' : ''
                          } ${isAdmin ? 'cursor-pointer hover:bg-t-accent-soft/70' : ''}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <TeamLogo team={team} size="sm" className="mt-0.5 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono font-black text-t-primary text-xs bg-t-accent-soft px-1.5 py-0.2 rounded border border-t-accent/40">
                                  {team.poolSlot} • #{team.seed}
                                </span>
                                {team.association && (
                                  <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1 py-0.2 rounded border border-slate-200">
                                    {team.association}
                                  </span>
                                )}
                              </div>
                              <span className="font-bold text-slate-900 text-xs block truncate mt-1">
                                {team.schoolName || team.name}
                              </span>
                              {team.teamNickname && (
                                <span className="text-[10px] text-slate-500 block truncate">
                                  {team.teamNickname}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Seeding List Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="bg-t-primary text-t-primary-fg px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-t-accent">
          <div className="flex items-center gap-3">
            <h3 className="text-xs font-black uppercase tracking-wider">
              Tournament Seeds 1 – {tournament.teams.length}
            </h3>
            {isAdmin && (
              <button
                onClick={() => onOpenTeamModal('new')}
                className="px-2.5 py-1 bg-t-accent text-t-accent-fg hover:opacity-90 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-opacity shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ Add Team</span>
              </button>
            )}
          </div>
          <span className="text-xs opacity-85">
            {isAdmin
              ? 'Convenor Mode: Re-seed teams or edit program details below'
              : 'Official Seed Table'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 w-16 text-center">Seed</th>
                <th className="py-3 px-3">Team / Program</th>
                <th className="py-3 px-3">Division / Region</th>
                {!isBracketOnly && <th className="py-3 px-3 text-center">Pool</th>}
                <th className="py-3 px-3 text-center">Slot</th>
                <th className="py-3 px-3 text-center">Status</th>
                {isAdmin && <th className="py-3 px-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedTeams.map((team) => {
                const totalSeedCount = tournament.teams.length;
                return (
                  <tr key={team.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-3 text-center font-bold">
                      {isAdmin ? (
                        <select
                          value={team.seed}
                          onChange={(e) =>
                            handleSeedChange(
                              team.id,
                              team.schoolName || team.name,
                              Number(e.target.value)
                            )
                          }
                          aria-label={`Change seed for ${team.schoolName || team.name}`}
                          className="bg-t-primary text-t-accent font-mono text-xs font-extrabold px-1.5 py-1 rounded-lg border border-t-accent/50 cursor-pointer focus:ring-2 focus:ring-sky-400"
                        >
                          {Array.from({ length: totalSeedCount }, (_, i) => i + 1).map((s) => (
                            <option key={s} value={s} className="bg-slate-900 text-white">
                              #{s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-t-primary text-t-accent font-mono text-xs font-extrabold">
                          #{team.seed}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3">
                        <TeamLogo team={team} size="md" />
                        <div>
                          <span className="font-bold text-slate-900 text-sm block">
                            {team.schoolName || team.name}
                          </span>
                          {team.teamNickname && (
                            <span className="text-[11px] text-slate-500">
                              {team.teamNickname}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="bg-slate-100 text-slate-700 font-bold text-[11px] px-2.5 py-1 rounded-md border border-slate-200">
                        {team.association || 'Open'}
                      </span>
                    </td>

                    {!isBracketOnly && (
                      <td className="py-3 px-3 text-center font-bold text-t-primary">
                        <span className="inline-block bg-t-accent-soft text-t-primary border border-t-accent/40 px-2.5 py-0.5 rounded font-bold">
                          Pool {team.pool}
                        </span>
                      </td>
                    )}

                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-700">
                      {team.poolSlot}
                    </td>

                    <td className="py-3 px-3 text-center">
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleQualified(
                              team.id,
                              team.schoolName || team.name,
                              team.isQualified
                            )
                          }
                          className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border transition-colors ${
                            team.isQualified
                              ? 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 font-bold'
                              : 'text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-200 font-semibold'
                          }`}
                        >
                          {team.isQualified ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Confirmed</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>Pending</span>
                            </>
                          )}
                        </button>
                      ) : team.isQualified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Confirmed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>Pending</span>
                        </span>
                      )}
                    </td>

                    {isAdmin && (
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => onOpenTeamModal(team.id)}
                          className="px-2.5 py-1 text-xs font-bold text-t-primary bg-t-accent-soft hover:opacity-85 border border-t-accent/40 rounded-lg inline-flex items-center gap-1 transition-opacity"
                        >
                          <Edit3 className="w-3 h-3 text-sky-600" />
                          <span>Edit Team</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
