import {
  DayConfig,
  Match,
  MatchSourceSpec,
  RepoolDefinition,
  Team,
  TournamentStructureConfig,
} from '../types/tournament';
import { getOrdinal, getPoolAndSlotForSeed, getPoolLetters } from './tiebreakerEngine';

export const TEAM_COLOR_PALETTES: { label: string; primary: string; secondary: string }[] = [
  { label: 'Midnight Navy & Sky', primary: '#0b2341', secondary: '#38bdf8' },
  { label: 'Royal & Ice', primary: '#1d4ed8', secondary: '#93c5fd' },
  { label: 'Forest Green & Gold', primary: '#166534', secondary: '#facc15' },
  { label: 'Crimson & Silver', primary: '#991b1b', secondary: '#e2e8f0' },
  { label: 'Deep Purple & Gold', primary: '#581c87', secondary: '#e9d5ff' },
  { label: 'Charcoal & Scarlet', primary: '#18181b', secondary: '#ef4444' },
  { label: 'Cobalt & Gold', primary: '#0f172a', secondary: '#eab308' },
  { label: 'Cardinal & Pink', primary: '#881337', secondary: '#fecdd3' },
  { label: 'Steel Blue & White', primary: '#0369a1', secondary: '#bae6fd' },
  { label: 'Emerald & Mint', primary: '#047857', secondary: '#a7f3d0' },
  { label: 'Maroon & Gold', primary: '#701a75', secondary: '#fde047' },
  { label: 'Slate & Amber', primary: '#334155', secondary: '#fbbf24' },
];

export const DEFAULT_VENUES = ['Court 1', 'Court 2', 'Court 3', 'Court 4'];

export const DEFAULT_DAY_LABELS: DayConfig[] = [
  { day: 1, label: 'Day 1 - Pool Play', shortLabel: 'Day 1' },
  { day: 2, label: 'Day 2 - Pool & Playoffs', shortLabel: 'Day 2' },
  { day: 3, label: 'Day 3 - Finals', shortLabel: 'Day 3' },
];

export const DEFAULT_ASSOCIATIONS = [
  'North Division',
  'South Division',
  'East Conference',
  'West Conference',
  'Central League',
  'Metro Region',
  'Coastal Athletic',
  'Valley League',
  'Independent',
];

export function parseTimeToMinutesSafe(timeStr?: string): number {
  if (!timeStr) return 9 * 60;
  const cleaned = timeStr.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return 9 * 60;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3]?.toUpperCase();
  if (period === 'PM' && hours < 12) hours += 12;
  else if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  let hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours >= 12 ? 'PM' : 'AM';
  if (hours === 0) hours = 12;
  else if (hours > 12) hours -= 12;
  return `${hours}:${String(mins).padStart(2, '0')} ${period}`;
}

export function generateSeedOrderForBracket(bracketSize: number): number[] {
  let order = [1, 2];
  while (order.length < bracketSize) {
    const nextSum = order.length * 2 + 1;
    const nextOrder: number[] = [];
    for (const s of order) {
      nextOrder.push(s, nextSum - s);
    }
    order = nextOrder;
  }
  return order;
}

function getRoundLabel(bracketSizeInRound: number, side: 'championship' | 'consolation'): string {
  const prefix = side === 'consolation' ? 'Consolation ' : '';
  if (bracketSizeInRound === 2) return `${prefix}Final`;
  if (bracketSizeInRound === 4) return `${prefix}Semifinal`;
  if (bracketSizeInRound === 8) return `${prefix}Quarterfinal`;
  if (bracketSizeInRound === 16) return `${prefix}Round of 16`;
  if (bracketSizeInRound === 32) return `${prefix}Round of 32`;
  return `${prefix}Round of ${bracketSizeInRound}`;
}

/**
 * Generate N round-robin pairings using circle (Berger) scheduling so teams rest between matches cleanly
 */
function buildRoundRobinPairings(teamSlots: string[]): Array<[string, string]> {
  const list = [...teamSlots];
  if (list.length < 2) return [];
  const hasBye = list.length % 2 === 1;
  if (hasBye) list.push('__BYE__');

  const n = list.length;
  const rounds = n - 1;
  const pairs: Array<[string, string]> = [];

  const rot = list.slice(1);
  for (let r = 0; r < rounds; r++) {
    const arrangement = [list[0], ...rot];
    for (let i = 0; i < n / 2; i++) {
      const a = arrangement[i];
      const b = arrangement[n - 1 - i];
      if (a !== '__BYE__' && b !== '__BYE__') {
        pairs.push([a, b]);
      }
    }
    // Rotate clockwise
    const last = rot.pop()!;
    rot.unshift(last);
  }
  return pairs;
}

export function getPoolSlotPosition(team: Pick<Team, 'poolSlot' | 'seed'>): number {
  const match = (team.poolSlot || '').match(/\d+/);
  return match ? parseInt(match[0], 10) : team.seed;
}

export function hasAnyScoredOrLiveMatch(matches: Match[]): boolean {
  return matches.some(
    (m) =>
      m.status === 'in_progress' ||
      m.status === 'final' ||
      Boolean(m.winnerId) ||
      (Array.isArray(m.sets) && m.sets.length > 0)
  );
}

export function generateTeamsForConfig(
  config: TournamentStructureConfig,
  existingTeams?: Team[],
  preserveExisting?: boolean
): Team[] {
  const count = Math.max(2, Math.min(64, config.teamCount));
  const isDirectBracket =
    config.formatMode === 'bracket_only' || config.formatMode === 'double_elimination';
  const isPowerPool = config.formatMode === 'power_pools_bracket';
  const poolCount = isDirectBracket ? 1 : Math.max(1, Math.min(8, config.poolCount));
  const teams: Team[] = [];

  for (let seed = 1; seed <= count; seed++) {
    const slotInfo = isDirectBracket
      ? { pool: 'DRAW', slot: `#${seed}` }
      : getPoolAndSlotForSeed(seed, count, poolCount, isPowerPool);

    const existing = preserveExisting
      ? existingTeams?.find((t) => t.seed === seed) || existingTeams?.[seed - 1]
      : undefined;

    const palette = TEAM_COLOR_PALETTES[(seed - 1) % TEAM_COLOR_PALETTES.length];
    const isReal = existing && existing.isQualified;

    teams.push({
      id: isDirectBracket ? `SEED-${seed}` : slotInfo.slot,
      seed,
      pool: slotInfo.pool,
      poolSlot: slotInfo.slot,
      name: isReal ? existing!.name : `Seed ${seed} (TBD)`,
      schoolName: isReal ? existing!.schoolName : `Seed ${seed} (TBD)`,
      teamNickname: isReal ? existing!.teamNickname || '' : '',
      association: isReal
        ? existing!.association
        : DEFAULT_ASSOCIATIONS[(seed - 1) % DEFAULT_ASSOCIATIONS.length],
      logoUrl: isReal ? existing!.logoUrl || '' : '',
      accentColor: isReal ? existing!.accentColor || palette.primary : palette.primary,
      isQualified: Boolean(isReal),
    });
  }

  return teams;
}

export function buildRepoolDefinitions(config: TournamentStructureConfig): RepoolDefinition[] {
  if (config.formatMode !== 'pool_repool_bracket') return [];
  const pools = getPoolLetters(config.poolCount);
  const champAdv = Math.max(1, config.poolAdvanceChampCount || 2);
  const consolAdv = config.includeConsolationBracket ? Math.max(1, config.poolAdvanceConsolCount || 1) : 0;

  // Gather advancing slots for championship repools in rank tiers
  const champQualifiers: { poolId: string; rank: number }[] = [];
  for (let r = 1; r <= champAdv; r++) {
    for (const p of pools) {
      champQualifiers.push({ poolId: p, rank: r });
    }
  }

  const champPoolCount = Math.max(1, Math.min(4, config.repoolChampPoolCount || (champQualifiers.length >= 6 ? 2 : 1)));
  const repools: RepoolDefinition[] = [];
  const repoolNamesStartChar = Math.min(25, pools.length); // start after initial pools (e.g., E, F...)

  for (let i = 0; i < champPoolCount; i++) {
    const letter = String.fromCharCode(65 + repoolNamesStartChar + i);
    repools.push({
      id: letter,
      name: champPoolCount === 1 ? 'Championship Re-Pool' : `Championship Re-Pool ${letter}`,
      tier: 'championship',
      sourceSlots: [],
    });
  }

  // Serpentine distribute qualifiers into championship repools
  champQualifiers.forEach((slot, idx) => {
    const tier = Math.floor(idx / champPoolCount);
    const pos = idx % champPoolCount;
    const pIdx = tier % 2 === 0 ? pos : champPoolCount - 1 - pos;
    repools[pIdx].sourceSlots.push(slot);
  });

  // Optional Consolation Re-Pools
  const consolPoolCount = config.includeConsolationBracket
    ? Math.max(0, Math.min(4, config.repoolConsolPoolCount ?? (consolAdv > 0 ? 1 : 0)))
    : 0;

  if (consolPoolCount > 0 && consolAdv > 0) {
    const consolQualifiers: { poolId: string; rank: number }[] = [];
    for (let r = champAdv + 1; r <= champAdv + consolAdv; r++) {
      for (const p of pools) {
        consolQualifiers.push({ poolId: p, rank: r });
      }
    }

    const consolStartIdx = repools.length;
    for (let i = 0; i < consolPoolCount; i++) {
      const letter = String.fromCharCode(65 + repoolNamesStartChar + champPoolCount + i);
      repools.push({
        id: letter,
        name: consolPoolCount === 1 ? 'Consolation Re-Pool' : `Consolation Re-Pool ${letter}`,
        tier: 'consolation',
        sourceSlots: [],
      });
    }

    consolQualifiers.forEach((slot, idx) => {
      const tier = Math.floor(idx / consolPoolCount);
      const pos = idx % consolPoolCount;
      const pIdx = tier % 2 === 0 ? pos : consolPoolCount - 1 - pos;
      repools[consolStartIdx + pIdx].sourceSlots.push(slot);
    });
  }

  return repools;
}

interface QualEntry {
  teamId: string;
  placeholder: string;
  source: MatchSourceSpec;
}

function buildBracketMatches(params: {
  entrants: QualEntry[];
  side: 'championship' | 'consolation';
  idPrefix: string;
  startDay: number;
  startMinute: number;
  slotMinutes: number;
  dayLabels: DayConfig[];
  venues: string[];
  bestOf: 3 | 5;
  includeBronze?: boolean;
}): { matches: Match[]; nextDay: number; nextMinute: number; firstRoundLoserSources: QualEntry[] } {
  const {
    entrants,
    side,
    idPrefix,
    startDay,
    slotMinutes,
    dayLabels,
    venues,
    bestOf,
    includeBronze,
  } = params;

  const getDayLabel = (d: number) =>
    dayLabels.find((x) => x.day === d)?.label || `Day ${d}`;

  if (entrants.length < 2) {
    return { matches: [], nextDay: startDay, nextMinute: params.startMinute, firstRoundLoserSources: [] };
  }

  let bracketSize = 2;
  while (bracketSize < entrants.length) bracketSize *= 2;

  const seedOrder = generateSeedOrderForBracket(bracketSize);
  const totalRounds = Math.round(Math.log2(bracketSize));

  const createdMatches: Match[] = [];
  const roundMatchesGrid: Match[][] = [];
  const firstRoundLoserSources: QualEntry[] = [];

  let currentDay = startDay;
  let currentMin = params.startMinute;

  // Build Round 1 through Final
  for (let r = 1; r <= totalRounds; r++) {
    const matchCountInRound = bracketSize / Math.pow(2, r);
    const sizeInRound = matchCountInRound * 2;
    const roundLabel = getRoundLabel(sizeInRound, side);
    const matchesInThisRound: Match[] = [];

    for (let i = 0; i < matchCountInRound; i++) {
      const isFinalMatch = r === totalRounds;
      const matchId =
        isFinalMatch
          ? side === 'championship'
            ? 'GOLD'
            : 'CFIN'
          : `${idPrefix}-R${r}-${i + 1}`;
      const shortCode = isFinalMatch
        ? side === 'championship'
          ? 'FINAL'
          : 'CFIN'
        : `${idPrefix}${r}.${i + 1}`;

      let t1Id = 'TBD';
      let t2Id = 'TBD';
      let t1Ph = 'TBD';
      let t2Ph = 'TBD';
      let src1: MatchSourceSpec | undefined;
      let src2: MatchSourceSpec | undefined;

      if (r === 1) {
        const s1 = seedOrder[i * 2] - 1;
        const s2 = seedOrder[i * 2 + 1] - 1;
        const e1 = entrants[s1];
        const e2 = entrants[s2];

        if (e1) {
          t1Id = e1.teamId;
          t1Ph = e1.placeholder;
          src1 = e1.source;
        } else {
          t1Id = 'BYE';
          t1Ph = 'BYE';
          src1 = { type: 'bye' };
        }

        if (e2) {
          t2Id = e2.teamId;
          t2Ph = e2.placeholder;
          src2 = e2.source;
        } else {
          t2Id = 'BYE';
          t2Ph = 'BYE';
          src2 = { type: 'bye' };
        }
      } else {
        const prevA = roundMatchesGrid[r - 2][i * 2];
        const prevB = roundMatchesGrid[r - 2][i * 2 + 1];
        src1 = { type: 'match_winner', matchId: prevA.id };
        src2 = { type: 'match_winner', matchId: prevB.id };
        t1Ph = `Winner ${prevA.matchNumber || prevA.id}`;
        t2Ph = `Winner ${prevB.matchNumber || prevB.id}`;

        prevA.nextWinnerMatchId = matchId;
        prevA.nextWinnerSlot = 1;
        prevB.nextWinnerMatchId = matchId;
        prevB.nextWinnerSlot = 2;

        // If prevA or prevB was an immediate Round 1 BYE advance, carry winner right in
        if (prevA.status === 'final' && prevA.winnerId) {
          t1Id = prevA.winnerId;
        }
        if (prevB.status === 'final' && prevB.winnerId) {
          t2Id = prevB.winnerId;
        }
      }

      // Check immediate BYE resolution
      const isByeMatch = t1Id === 'BYE' || t2Id === 'BYE';
      const realWinner = t1Id === 'BYE' ? (t2Id !== 'BYE' ? t2Id : undefined) : t2Id === 'BYE' ? t1Id : undefined;

      let legacyStage: Match['stage'] = 'bracket';
      if (isFinalMatch) {
        legacyStage = side === 'championship' ? 'gold' : 'consolation_final';
      } else if (sizeInRound === 4) {
        legacyStage = side === 'championship' ? 'championship_sf' : 'consolation_sf';
      } else if (sizeInRound === 8) {
        legacyStage = side === 'championship' ? 'championship_qf' : 'consolation_qf';
      }

      const court = venues[i % venues.length] || 'Court 1';
      const matchObj: Match = {
        id: matchId,
        stage: legacyStage,
        matchNumber: shortCode,
        name:
          matchCountInRound === 1
            ? isFinalMatch && side === 'championship'
              ? 'Championship Gold Medal Final'
              : roundLabel
            : `${roundLabel} ${i + 1}`,
        day: currentDay,
        dayLabel: getDayLabel(currentDay),
        time: isByeMatch ? 'BYE' : formatMinutesToTime(currentMin + Math.floor(i / venues.length) * slotMinutes),
        court: isByeMatch ? 'Auto Advance' : court,
        team1Id: t1Id,
        team2Id: t2Id,
        team1Placeholder: t1Ph,
        team2Placeholder: t2Ph,
        sourceTeam1: src1,
        sourceTeam2: src2,
        bracketSide: side,
        roundIndex: r,
        roundName: isFinalMatch && side === 'championship' ? 'Championship Final' : roundLabel,
        bracketSlot: i + 1,
        status: isByeMatch && realWinner ? 'final' : 'scheduled',
        bestOf,
        sets: [],
        ...(isByeMatch && realWinner
          ? { winnerId: realWinner, loserId: 'BYE', team1SetsWon: t1Id === realWinner ? 1 : 0, team2SetsWon: t2Id === realWinner ? 1 : 0 }
          : {}),
      };

      if (r === 1 && !isByeMatch) {
        firstRoundLoserSources.push({
          teamId: 'TBD',
          placeholder: `Loser ${shortCode}`,
          source: { type: 'match_loser', matchId },
        });
      }

      matchesInThisRound.push(matchObj);
      createdMatches.push(matchObj);
    }

    roundMatchesGrid.push(matchesInThisRound);

    // Advance time slot to next round
    const wavesInRound = Math.max(1, Math.ceil(matchCountInRound / venues.length));
    currentMin += wavesInRound * slotMinutes;
    if (currentMin > 19 * 60 && r < totalRounds) {
      currentDay++;
      currentMin = 9 * 60;
    }
  }

  // Optional Bronze Medal Match (for Championship Semifinal losers)
  if (side === 'championship' && includeBronze && totalRounds >= 2) {
    const sfMatches = roundMatchesGrid[totalRounds - 2];
    if (sfMatches && sfMatches.length === 2) {
      const goldMatch = roundMatchesGrid[totalRounds - 1][0];
      const bronzeTimeMin = Math.max(
        params.startMinute,
        parseTimeToMinutesSafe(goldMatch.time) - slotMinutes
      );
      const bronzeMatch: Match = {
        id: 'BRONZE',
        stage: 'bronze',
        matchNumber: 'BRONZE',
        name: 'Bronze Medal Match (3rd Place)',
        day: goldMatch.day,
        dayLabel: goldMatch.dayLabel,
        time: formatMinutesToTime(bronzeTimeMin),
        court: venues[1] || venues[0] || 'Court 1',
        team1Id: 'TBD',
        team2Id: 'TBD',
        team1Placeholder: `Loser ${sfMatches[0].matchNumber || sfMatches[0].id}`,
        team2Placeholder: `Loser ${sfMatches[1].matchNumber || sfMatches[1].id}`,
        sourceTeam1: { type: 'match_loser', matchId: sfMatches[0].id },
        sourceTeam2: { type: 'match_loser', matchId: sfMatches[1].id },
        bracketSide: 'championship',
        roundIndex: totalRounds,
        roundName: '3rd Place / Bronze',
        bracketSlot: 2,
        status: 'scheduled',
        bestOf,
        sets: [],
      };
      sfMatches[0].nextLoserMatchId = 'BRONZE';
      sfMatches[0].nextLoserSlot = 1;
      sfMatches[1].nextLoserMatchId = 'BRONZE';
      sfMatches[1].nextLoserSlot = 2;
      createdMatches.push(bronzeMatch);
    }
  }

  return {
    matches: createdMatches,
    nextDay: currentDay,
    nextMinute: currentMin,
    firstRoundLoserSources,
  };
}

function buildDoubleEliminationMatches(params: {
  entrants: QualEntry[];
  startDay: number;
  startMinute: number;
  slotMinutes: number;
  dayLabels: DayConfig[];
  venues: string[];
  bestOf: 3 | 5;
}): Match[] {
  const { entrants, startDay, slotMinutes, dayLabels, venues, bestOf } = params;
  const getDayLabel = (d: number) => dayLabels.find((x) => x.day === d)?.label || `Day ${d}`;
  if (entrants.length < 2) return [];

  let bracketSize = 2;
  while (bracketSize < entrants.length) bracketSize *= 2;
  const totalWRounds = Math.round(Math.log2(bracketSize));
  const seedOrder = generateSeedOrderForBracket(bracketSize);

  const created: Match[] = [];
  const winnersGrid: Match[][] = [];

  let currentDay = startDay;
  let currentMin = params.startMinute;

  // 1. Winners Bracket Rounds 1..totalWRounds
  for (let r = 1; r <= totalWRounds; r++) {
    const matchCount = bracketSize / Math.pow(2, r);
    const isWinnersFinal = r === totalWRounds;
    const roundLabel = isWinnersFinal
      ? 'Winners Bracket Final'
      : `Winners ${getRoundLabel(matchCount * 2, 'championship')}`;
    const roundList: Match[] = [];

    for (let i = 0; i < matchCount; i++) {
      const matchId = isWinnersFinal ? 'W-FIN' : `W-R${r}-${i + 1}`;
      const shortCode = isWinnersFinal ? 'W-FIN' : `W${r}.${i + 1}`;
      let t1Id = 'TBD';
      let t2Id = 'TBD';
      let t1Ph = 'TBD';
      let t2Ph = 'TBD';
      let src1: MatchSourceSpec | undefined;
      let src2: MatchSourceSpec | undefined;

      if (r === 1) {
        const e1 = entrants[seedOrder[i * 2] - 1];
        const e2 = entrants[seedOrder[i * 2 + 1] - 1];
        if (e1) {
          t1Id = e1.teamId;
          t1Ph = e1.placeholder;
          src1 = e1.source;
        } else {
          t1Id = 'BYE';
          t1Ph = 'BYE';
          src1 = { type: 'bye' };
        }
        if (e2) {
          t2Id = e2.teamId;
          t2Ph = e2.placeholder;
          src2 = e2.source;
        } else {
          t2Id = 'BYE';
          t2Ph = 'BYE';
          src2 = { type: 'bye' };
        }
      } else {
        const prevA = winnersGrid[r - 2][i * 2];
        const prevB = winnersGrid[r - 2][i * 2 + 1];
        src1 = { type: 'match_winner', matchId: prevA.id };
        src2 = { type: 'match_winner', matchId: prevB.id };
        t1Ph = `Winner ${prevA.matchNumber || prevA.id}`;
        t2Ph = `Winner ${prevB.matchNumber || prevB.id}`;
        prevA.nextWinnerMatchId = matchId;
        prevA.nextWinnerSlot = 1;
        prevB.nextWinnerMatchId = matchId;
        prevB.nextWinnerSlot = 2;
        if (prevA.status === 'final' && prevA.winnerId) t1Id = prevA.winnerId;
        if (prevB.status === 'final' && prevB.winnerId) t2Id = prevB.winnerId;
      }

      const isByeMatch = t1Id === 'BYE' || t2Id === 'BYE';
      const realWinner =
        t1Id === 'BYE' ? (t2Id !== 'BYE' ? t2Id : 'BYE') : t2Id === 'BYE' ? t1Id : undefined;

      const mObj: Match = {
        id: matchId,
        stage: isWinnersFinal ? 'championship_sf' : 'bracket',
        matchNumber: shortCode,
        name: matchCount === 1 ? 'Winners Bracket Final' : `${roundLabel} ${i + 1}`,
        day: currentDay,
        dayLabel: getDayLabel(currentDay),
        time: isByeMatch
          ? 'BYE'
          : formatMinutesToTime(currentMin + Math.floor(i / venues.length) * slotMinutes),
        court: isByeMatch ? 'Auto Advance' : venues[i % venues.length] || 'Court 1',
        team1Id: t1Id,
        team2Id: t2Id,
        team1Placeholder: t1Ph,
        team2Placeholder: t2Ph,
        sourceTeam1: src1,
        sourceTeam2: src2,
        bracketSide: 'championship',
        roundIndex: r,
        roundName: roundLabel,
        bracketSlot: i + 1,
        status: isByeMatch && realWinner ? 'final' : 'scheduled',
        bestOf,
        sets: [],
        ...(isByeMatch && realWinner
          ? {
              winnerId: realWinner,
              loserId: 'BYE',
              team1SetsWon: t1Id === realWinner ? 1 : 0,
              team2SetsWon: t2Id === realWinner ? 1 : 0,
            }
          : {}),
      };
      roundList.push(mObj);
      created.push(mObj);
    }

    winnersGrid.push(roundList);
    const waves = Math.max(1, Math.ceil(matchCount / venues.length));
    currentMin += waves * slotMinutes;
    if (currentMin > 19 * 60) {
      currentDay++;
      currentMin = 9 * 60;
    }
  }

  // 2. Losers Bracket (if >= 4-team bracket)
  let losersFinMatch: Match | null = null;
  if (totalWRounds >= 2) {
    let lDay = startDay;
    let lMin = params.startMinute + slotMinutes;
    let lRoundIdx = 1;

    const createLosersMatch = (
      matchId: string,
      shortCode: string,
      roundTitle: string,
      slotIdx: number,
      src1: MatchSourceSpec,
      src2: MatchSourceSpec,
      ph1: string,
      ph2: string,
      prevA?: Match,
      prevB?: Match
    ): Match => {
      let t1Id = 'TBD';
      let t2Id = 'TBD';
      if (prevA?.status === 'final') {
        t1Id = src1.type === 'match_loser' ? prevA.loserId || 'BYE' : prevA.winnerId || 'BYE';
      }
      if (prevB?.status === 'final') {
        t2Id = src2.type === 'match_loser' ? prevB.loserId || 'BYE' : prevB.winnerId || 'BYE';
      }
      const isByeMatch = t1Id === 'BYE' || t2Id === 'BYE';
      const bothBye = t1Id === 'BYE' && t2Id === 'BYE';
      const realWinner = bothBye
        ? 'BYE'
        : t1Id === 'BYE'
        ? t2Id !== 'TBD'
          ? t2Id
          : undefined
        : t2Id === 'BYE'
        ? t1Id !== 'TBD'
          ? t1Id
          : undefined
        : undefined;

      const mObj: Match = {
        id: matchId,
        stage: matchId === 'L-FIN' ? 'consolation_final' : 'consolation_qf',
        matchNumber: shortCode,
        name: roundTitle,
        day: lDay,
        dayLabel: getDayLabel(lDay),
        time: isByeMatch
          ? 'BYE'
          : formatMinutesToTime(lMin + Math.floor(slotIdx / venues.length) * slotMinutes),
        court: isByeMatch ? 'Auto Advance' : venues[(slotIdx + 1) % venues.length] || 'Court 1',
        team1Id: t1Id,
        team2Id: t2Id,
        team1Placeholder: ph1,
        team2Placeholder: ph2,
        sourceTeam1: src1,
        sourceTeam2: src2,
        bracketSide: 'consolation',
        roundIndex: lRoundIdx,
        roundName: roundTitle,
        bracketSlot: slotIdx + 1,
        status: realWinner ? 'final' : 'scheduled',
        bestOf,
        sets: [],
        ...(realWinner
          ? {
              winnerId: realWinner,
              loserId: 'BYE',
              team1SetsWon: t1Id === realWinner ? 1 : 0,
              team2SetsWon: t2Id === realWinner ? 1 : 0,
            }
          : {}),
      };
      return mObj;
    };

    // Losers R1: Pair adjacent Winners R1 losers
    const wR1 = winnersGrid[0];
    let currentLoserSurvivors: Match[] = [];
    const lR1Count = Math.max(1, Math.floor(wR1.length / 2));
    for (let i = 0; i < lR1Count; i++) {
      const mA = wR1[i * 2];
      const mB = wR1[i * 2 + 1];
      const isOnlyFinal = totalWRounds === 2 && lR1Count === 1;
      const matchId = `L-R1-${i + 1}`;
      const lm = createLosersMatch(
        matchId,
        `L1.${i + 1}`,
        isOnlyFinal ? 'Losers Semifinal' : 'Losers Round 1',
        i,
        { type: 'match_loser', matchId: mA.id },
        { type: 'match_loser', matchId: mB.id },
        `Loser ${mA.matchNumber || mA.id}`,
        `Loser ${mB.matchNumber || mB.id}`,
        mA,
        mB
      );
      mA.nextLoserMatchId = matchId;
      mA.nextLoserSlot = 1;
      mB.nextLoserMatchId = matchId;
      mB.nextLoserSlot = 2;
      currentLoserSurvivors.push(lm);
      created.push(lm);
    }

    const advanceLosersClock = (count: number) => {
      lRoundIdx++;
      lMin += Math.max(1, Math.ceil(count / venues.length)) * slotMinutes;
      if (lMin > 19 * 60) {
        lDay++;
        lMin = 9 * 60;
      }
    };
    advanceLosersClock(lR1Count);

    // Subsequent Winners rounds drop down into Losers Bracket
    for (let wr = 2; wr <= totalWRounds; wr++) {
      const wRoundMatches = winnersGrid[wr - 1];
      // Reverse drop-downs slightly to minimize immediate rematches
      const droppedFromW = [...wRoundMatches].reverse();
      const minorMatches: Match[] = [];
      const isLosersFinal = wr === totalWRounds && currentLoserSurvivors.length === 1;

      for (let i = 0; i < currentLoserSurvivors.length; i++) {
        const surv = currentLoserSurvivors[i];
        const wDrop = droppedFromW[i] || droppedFromW[0];
        const mId = isLosersFinal ? 'L-FIN' : `L-R${lRoundIdx}-${i + 1}`;
        const lm = createLosersMatch(
          mId,
          isLosersFinal ? 'L-FIN' : `L${lRoundIdx}.${i + 1}`,
          isLosersFinal ? 'Losers Bracket Final' : `Losers Round ${lRoundIdx}`,
          i,
          { type: 'match_winner', matchId: surv.id },
          { type: 'match_loser', matchId: wDrop.id },
          `Winner ${surv.matchNumber || surv.id}`,
          `Loser ${wDrop.matchNumber || wDrop.id}`,
          surv,
          wDrop
        );
        surv.nextWinnerMatchId = mId;
        surv.nextWinnerSlot = 1;
        wDrop.nextLoserMatchId = mId;
        wDrop.nextLoserSlot = 2;
        minorMatches.push(lm);
        created.push(lm);
      }

      advanceLosersClock(minorMatches.length);
      currentLoserSurvivors = minorMatches;

      // Major (halving) round if more than 1 survivor remains before next Winners drop-down
      if (currentLoserSurvivors.length > 1) {
        const majorMatches: Match[] = [];
        const half = Math.floor(currentLoserSurvivors.length / 2);
        for (let i = 0; i < half; i++) {
          const sA = currentLoserSurvivors[i * 2];
          const sB = currentLoserSurvivors[i * 2 + 1];
          const mId = `L-R${lRoundIdx}-${i + 1}`;
          const lm = createLosersMatch(
            mId,
            `L${lRoundIdx}.${i + 1}`,
            `Losers Round ${lRoundIdx}`,
            i,
            { type: 'match_winner', matchId: sA.id },
            { type: 'match_winner', matchId: sB.id },
            `Winner ${sA.matchNumber || sA.id}`,
            `Winner ${sB.matchNumber || sB.id}`,
            sA,
            sB
          );
          sA.nextWinnerMatchId = mId;
          sA.nextWinnerSlot = 1;
          sB.nextWinnerMatchId = mId;
          sB.nextWinnerSlot = 2;
          majorMatches.push(lm);
          created.push(lm);
        }
        advanceLosersClock(majorMatches.length);
        currentLoserSurvivors = majorMatches;
      }
    }

    losersFinMatch = currentLoserSurvivors[0] || null;
    if (lDay > currentDay || (lDay === currentDay && lMin > currentMin)) {
      currentDay = lDay;
      currentMin = lMin;
    }
  }

  // 3. Grand Championship Final (Winners Bracket Champ vs Losers Bracket Champ)
  const winnersFin = winnersGrid[totalWRounds - 1][0];
  if (winnersFin && losersFinMatch) {
    const goldMatch: Match = {
      id: 'GOLD',
      stage: 'gold',
      matchNumber: 'FINAL',
      name: 'Grand Championship Final',
      day: currentDay,
      dayLabel: getDayLabel(currentDay),
      time: formatMinutesToTime(currentMin),
      court: venues[0] || 'Court 1',
      team1Id: winnersFin.status === 'final' ? winnersFin.winnerId || 'TBD' : 'TBD',
      team2Id: losersFinMatch.status === 'final' ? losersFinMatch.winnerId || 'TBD' : 'TBD',
      team1Placeholder: `Winners Champ (${winnersFin.matchNumber || winnersFin.id})`,
      team2Placeholder: `Losers Champ (${losersFinMatch.matchNumber || losersFinMatch.id})`,
      sourceTeam1: { type: 'match_winner', matchId: winnersFin.id },
      sourceTeam2: { type: 'match_winner', matchId: losersFinMatch.id },
      bracketSide: 'championship',
      roundIndex: totalWRounds + 1,
      roundName: 'Grand Final',
      bracketSlot: 1,
      status: 'scheduled',
      bestOf,
      sets: [],
    };
    winnersFin.nextWinnerMatchId = 'GOLD';
    winnersFin.nextWinnerSlot = 1;
    losersFinMatch.nextWinnerMatchId = 'GOLD';
    losersFinMatch.nextWinnerSlot = 2;
    created.push(goldMatch);
  } else if (winnersFin) {
    winnersFin.id = 'GOLD';
    winnersFin.stage = 'gold';
    winnersFin.matchNumber = 'FINAL';
    winnersFin.roundName = 'Championship Final';
  }

  return created;
}

export function generateMatchesForConfig(
  config: TournamentStructureConfig,
  teams: Team[],
  venues: string[] = DEFAULT_VENUES,
  dayLabels: DayConfig[] = DEFAULT_DAY_LABELS
): { matches: Match[]; repools: RepoolDefinition[] } {
  const activeVenues = venues.length > 0 ? venues : DEFAULT_VENUES;
  const startMin = parseTimeToMinutesSafe(config.defaultStartTime || '9:00 AM');
  const slotMin = Math.max(30, config.slotMinutes || 75);
  const poolPlayDays = Math.max(1, config.poolPlayDays || 1);
  const getDayLabel = (d: number) =>
    dayLabels.find((x) => x.day === d)?.label || `Day ${d}`;

  const matches: Match[] = [];
  let matchCounter = 1;

  // 1A. DOUBLE-ELIMINATION BRACKET FORMAT
  if (config.formatMode === 'double_elimination') {
    const sorted = [...teams].sort((a, b) => a.seed - b.seed);
    const entrants: QualEntry[] = sorted.map((t) => ({
      teamId: t.id,
      placeholder: `Seed #${t.seed}`,
      source: { type: 'seed', seed: t.seed },
    }));

    const deMatches = buildDoubleEliminationMatches({
      entrants,
      startDay: 1,
      startMinute: startMin,
      slotMinutes: slotMin,
      dayLabels,
      venues: activeVenues,
      bestOf: config.playoffBestOf || 5,
    });
    return { matches: deMatches, repools: [] };
  }

  // 1B. SINGLE-ELIMINATION BRACKET-ONLY FORMAT
  if (config.formatMode === 'bracket_only') {
    const sorted = [...teams].sort((a, b) => a.seed - b.seed);
    const entrants: QualEntry[] = sorted.map((t) => ({
      teamId: t.id,
      placeholder: `Seed #${t.seed}`,
      source: { type: 'seed', seed: t.seed },
    }));

    const champRes = buildBracketMatches({
      entrants,
      side: 'championship',
      idPrefix: 'C',
      startDay: 1,
      startMinute: startMin,
      slotMinutes: slotMin,
      dayLabels,
      venues: activeVenues,
      bestOf: config.playoffBestOf || 5,
      includeBronze: config.includeBronzeMatch,
    });
    matches.push(...champRes.matches);

    if (config.includeConsolationBracket && champRes.firstRoundLoserSources.length >= 2) {
      const consolRes = buildBracketMatches({
        entrants: champRes.firstRoundLoserSources,
        side: 'consolation',
        idPrefix: 'K',
        startDay: Math.min(2, dayLabels.length || 2),
        startMinute: startMin,
        slotMinutes: slotMin,
        dayLabels,
        venues: activeVenues,
        bestOf: config.playoffBestOf || 5,
        includeBronze: false,
      });
      matches.push(...consolRes.matches);
    }

    return { matches, repools: [] };
  }

  // 2. INITIAL POOL PLAY (for pool_only, round_robin_double, pool_then_bracket, power_pools_bracket, pool_placement, pool_repool_bracket)
  const basePoolLetters = getPoolLetters(config.poolCount);
  const extraPools = Array.from(
    new Set(
      teams
        .map((t) => t.pool)
        .filter((p) => p && p !== 'DRAW' && p !== 'NONE' && !basePoolLetters.includes(p))
    )
  ).sort();
  const poolLetters = [...basePoolLetters, ...extraPools];
  const allPoolMatchDrafts: Array<{ pool: string; t1: string; t2: string }> = [];
  const isDoubleRoundRobin = config.formatMode === 'round_robin_double';

  // Interleave rounds across pools so courts run evenly across all pools
  const perPoolPairs: Record<string, Array<[string, string]>> = {};
  let maxPairs = 0;
  for (const p of poolLetters) {
    const pTeams = teams
      .filter((t) => t.pool === p)
      .sort((a, b) => getPoolSlotPosition(a) - getPoolSlotPosition(b) || a.seed - b.seed)
      .map((t) => t.id);
    const leg1 = buildRoundRobinPairings(pTeams);
    const pairs = isDoubleRoundRobin
      ? [...leg1, ...leg1.map(([a, b]): [string, string] => [b, a])]
      : leg1;
    perPoolPairs[p] = pairs;
    if (pairs.length > maxPairs) maxPairs = pairs.length;
  }

  for (let idx = 0; idx < maxPairs; idx++) {
    for (const p of poolLetters) {
      const pair = perPoolPairs[p][idx];
      if (pair) {
        allPoolMatchDrafts.push({ pool: p, t1: pair[0], t2: pair[1] });
      }
    }
  }

  const waveSize = activeVenues.length;
  const totalWaves = Math.max(1, Math.ceil(allPoolMatchDrafts.length / waveSize));
  const wavesPerDay = Math.ceil(totalWaves / poolPlayDays);

  allPoolMatchDrafts.forEach((draft, idx) => {
    const waveIdx = Math.floor(idx / waveSize);
    const dayIdx = Math.min(poolPlayDays, Math.floor(waveIdx / wavesPerDay) + 1);
    const waveOnDay = waveIdx % wavesPerDay;
    const court = activeVenues[idx % waveSize] || 'Court 1';
    const timeStr = formatMinutesToTime(startMin + waveOnDay * slotMin);

    matches.push({
      id: `RR-${matchCounter}`,
      stage: 'pool',
      pool: draft.pool,
      matchNumber: matchCounter,
      day: dayIdx,
      dayLabel: getDayLabel(dayIdx),
      time: timeStr,
      court,
      team1Id: draft.t1,
      team2Id: draft.t2,
      status: 'scheduled',
      bestOf: config.poolBestOf || 3,
      sets: [],
    });
    matchCounter++;
  });

  if (config.formatMode === 'pool_only' || config.formatMode === 'round_robin_double') {
    return { matches, repools: [] };
  }

  // After pool play completes, compute starting day & time for next stage
  const lastPoolDay = matches.length > 0 ? matches[matches.length - 1].day : 1;
  const lastPoolTime =
    matches.length > 0 ? parseTimeToMinutesSafe(matches[matches.length - 1].time) : startMin;
  let nextStageDay = lastPoolDay;
  let nextStageMin = lastPoolTime + slotMin;
  if (nextStageMin > 17 * 60 + 30) {
    nextStageDay++;
    nextStageMin = startMin;
  }

  // 3. POOL -> RE-POOL -> BRACKET
  if (config.formatMode === 'pool_repool_bracket') {
    const repools = buildRepoolDefinitions(config);
    const champRepools = repools.filter((r) => r.tier === 'championship');
    const consolRepools = repools.filter((r) => r.tier === 'consolation');

    const repoolDrafts: Array<{
      repoolId: string;
      s1: { poolId: string; rank: number };
      s2: { poolId: string; rank: number };
    }> = [];

    for (const rp of repools) {
      const slotLabels = rp.sourceSlots.map((_, i) => String(i));
      const pairs = buildRoundRobinPairings(slotLabels);
      for (const [a, b] of pairs) {
        repoolDrafts.push({
          repoolId: rp.id,
          s1: rp.sourceSlots[Number(a)],
          s2: rp.sourceSlots[Number(b)],
        });
      }
    }

    repoolDrafts.forEach((d, idx) => {
      const waveIdx = Math.floor(idx / waveSize);
      const court = activeVenues[idx % waveSize] || 'Court 1';
      let dayOffset = 0;
      let minute = nextStageMin + waveIdx * slotMin;
      while (minute > 18 * 60 + 30) {
        dayOffset++;
        minute -= 9 * 60;
      }
      const dNum = nextStageDay + dayOffset;
      const p1Label = `${getOrdinal(d.s1.rank)} Pool ${d.s1.poolId}`;
      const p2Label = `${getOrdinal(d.s2.rank)} Pool ${d.s2.poolId}`;

      matches.push({
        id: `RP-${matchCounter}`,
        stage: 'repool',
        pool: d.repoolId,
        matchNumber: `R${matchCounter}`,
        name: `Re-Pool ${d.repoolId}`,
        day: dNum,
        dayLabel: getDayLabel(dNum),
        time: formatMinutesToTime(minute),
        court,
        team1Id: 'TBD',
        team2Id: 'TBD',
        team1Placeholder: p1Label,
        team2Placeholder: p2Label,
        sourceTeam1: { type: 'pool_rank', poolId: d.s1.poolId, rank: d.s1.rank },
        sourceTeam2: { type: 'pool_rank', poolId: d.s2.poolId, rank: d.s2.rank },
        status: 'scheduled',
        bestOf: config.poolBestOf || 3,
        sets: [],
      });
      matchCounter++;
    });

    // Advance clock for Stage 3 Playoff Bracket
    const lastRepool = matches[matches.length - 1];
    let bracketDay = lastRepool ? lastRepool.day + 1 : nextStageDay + 1;
    let bracketMin = startMin;
    if (lastRepool && parseTimeToMinutesSafe(lastRepool.time) <= 13 * 60) {
      bracketDay = lastRepool.day;
      bracketMin = parseTimeToMinutesSafe(lastRepool.time) + slotMin;
    }

    // Seed entrants from Championship Re-Pools into final Championship Bracket
    const champBracketEntrants: QualEntry[] = [];
    const maxChampSlotsPerRepool = champRepools.length === 1 ? 4 : 2;
    for (let r = 1; r <= maxChampSlotsPerRepool; r++) {
      for (let pi = 0; pi < champRepools.length; pi++) {
        const rp = champRepools[pi];
        if (r <= rp.sourceSlots.length) {
          champBracketEntrants.push({
            teamId: 'TBD',
            placeholder: `${getOrdinal(r)} Re-Pool ${rp.id}`,
            source: { type: 'repool_rank', poolId: rp.id, rank: r },
          });
        }
      }
    }

    if (champBracketEntrants.length >= 2) {
      const champRes = buildBracketMatches({
        entrants: champBracketEntrants,
        side: 'championship',
        idPrefix: 'C',
        startDay: bracketDay,
        startMinute: bracketMin,
        slotMinutes: slotMin,
        dayLabels,
        venues: activeVenues,
        bestOf: config.playoffBestOf || 5,
        includeBronze: config.includeBronzeMatch,
      });
      matches.push(...champRes.matches);
    }

    if (config.includeConsolationBracket && consolRepools.length > 0) {
      const consolEntrants: QualEntry[] = [];
      const maxSlots = consolRepools.length === 1 ? 4 : 2;
      for (let r = 1; r <= maxSlots; r++) {
        for (const rp of consolRepools) {
          if (r <= rp.sourceSlots.length) {
            consolEntrants.push({
              teamId: 'TBD',
              placeholder: `${getOrdinal(r)} Re-Pool ${rp.id}`,
              source: { type: 'repool_rank', poolId: rp.id, rank: r },
            });
          }
        }
      }

      if (consolEntrants.length >= 2) {
        const consolRes = buildBracketMatches({
          entrants: consolEntrants,
          side: 'consolation',
          idPrefix: 'K',
          startDay: bracketDay,
          startMinute: bracketMin,
          slotMinutes: slotMin,
          dayLabels,
          venues: activeVenues,
          bestOf: config.playoffBestOf || 5,
          includeBronze: false,
        });
        matches.push(...consolRes.matches);
      }
    }

    return { matches, repools };
  }

  // 4. POWER POOLS -> CROSSOVER BRACKET
  if (config.formatMode === 'power_pools_bracket') {
    const powerPoolId = poolLetters[0] || 'A';
    const powerSize = teams.filter((t) => t.pool === powerPoolId).length;
    const champEntrants: QualEntry[] = [];
    // All Power Pool A teams enter top seeds of Championship Bracket
    for (let r = 1; r <= powerSize; r++) {
      champEntrants.push({
        teamId: 'TBD',
        placeholder: `${getOrdinal(r)} Power Pool ${powerPoolId}`,
        source: { type: 'pool_rank', poolId: powerPoolId, rank: r },
      });
    }
    // Top finishers from lower pools B, C... cross over into Championship Bracket
    const crossoverAdv = Math.max(1, config.poolAdvanceChampCount || 1);
    for (let r = 1; r <= crossoverAdv; r++) {
      for (const p of poolLetters.slice(1)) {
        const poolSize = teams.filter((t) => t.pool === p).length;
        if (r <= poolSize) {
          champEntrants.push({
            teamId: 'TBD',
            placeholder: `${getOrdinal(r)} Pool ${p}`,
            source: { type: 'pool_rank', poolId: p, rank: r },
          });
        }
      }
    }

    // Remaining teams from lower pools enter Consolation / Silver Bracket
    const maxLowerPoolSize = Math.max(
      0,
      ...poolLetters.slice(1).map((p) => teams.filter((t) => t.pool === p).length)
    );
    if (config.includeConsolationBracket && maxLowerPoolSize > crossoverAdv) {
      const consolEntrants: QualEntry[] = [];
      for (let r = crossoverAdv + 1; r <= maxLowerPoolSize; r++) {
        for (const p of poolLetters.slice(1)) {
          const poolSize = teams.filter((t) => t.pool === p).length;
          if (r <= poolSize) {
            consolEntrants.push({
              teamId: 'TBD',
              placeholder: `${getOrdinal(r)} Pool ${p}`,
              source: { type: 'pool_rank', poolId: p, rank: r },
            });
          }
        }
      }
      if (consolEntrants.length >= 2) {
        const consolRes = buildBracketMatches({
          entrants: consolEntrants,
          side: 'consolation',
          idPrefix: 'K',
          startDay: nextStageDay,
          startMinute: nextStageMin,
          slotMinutes: slotMin,
          dayLabels,
          venues: activeVenues,
          bestOf: config.playoffBestOf || 5,
          includeBronze: false,
        });
        matches.push(...consolRes.matches);
      }
    }

    if (champEntrants.length >= 2) {
      const champRes = buildBracketMatches({
        entrants: champEntrants,
        side: 'championship',
        idPrefix: 'C',
        startDay: nextStageDay,
        startMinute: nextStageMin,
        slotMinutes: slotMin,
        dayLabels,
        venues: activeVenues,
        bestOf: config.playoffBestOf || 5,
        includeBronze: config.includeBronzeMatch,
      });
      matches.push(...champRes.matches);
    }

    return { matches, repools: [] };
  }

  // 5. POOL -> BRACKET (pool_then_bracket, pool_placement, custom)
  const champAdv = Math.max(1, config.poolAdvanceChampCount || 2);
  const champEntrants: QualEntry[] = [];

  for (let r = 1; r <= champAdv; r++) {
    const orderedPools = r % 2 === 1 ? [...poolLetters] : [...poolLetters].reverse();
    for (const p of orderedPools) {
      const poolSize = teams.filter((t) => t.pool === p).length;
      if (r <= poolSize) {
        champEntrants.push({
          teamId: 'TBD',
          placeholder: `${getOrdinal(r)} Pool ${p}`,
          source: { type: 'pool_rank', poolId: p, rank: r },
        });
      }
    }
  }

  const maxPoolSize = Math.max(
    0,
    ...poolLetters.map((p) => teams.filter((t) => t.pool === p).length)
  );
  const useAllLowerForPlacement = config.formatMode === 'pool_placement';
  const effectiveConsolCount = useAllLowerForPlacement
    ? Math.max(0, maxPoolSize - champAdv)
    : config.includeConsolationBracket
    ? config.poolAdvanceConsolCount || 2
    : 0;

  if ((config.includeConsolationBracket || useAllLowerForPlacement) && effectiveConsolCount > 0) {
    const consolEntrants: QualEntry[] = [];
    for (let r = champAdv + 1; r <= champAdv + effectiveConsolCount; r++) {
      const orderedPools = r % 2 === 1 ? [...poolLetters] : [...poolLetters].reverse();
      for (const p of orderedPools) {
        const poolSize = teams.filter((t) => t.pool === p).length;
        if (r <= poolSize) {
          consolEntrants.push({
            teamId: 'TBD',
            placeholder: `${getOrdinal(r)} Pool ${p}`,
            source: { type: 'pool_rank', poolId: p, rank: r },
          });
        }
      }
    }

    if (consolEntrants.length >= 2) {
      const consolRes = buildBracketMatches({
        entrants: consolEntrants,
        side: 'consolation',
        idPrefix: 'K',
        startDay: nextStageDay,
        startMinute: nextStageMin,
        slotMinutes: slotMin,
        dayLabels,
        venues: activeVenues,
        bestOf: config.playoffBestOf || 5,
        includeBronze: false,
      });
      matches.push(...consolRes.matches);
    }
  }

  if (champEntrants.length >= 2) {
    const champStartMin =
      (config.includeConsolationBracket || useAllLowerForPlacement) && effectiveConsolCount > 0
        ? nextStageMin + slotMin
        : nextStageMin;
    const champRes = buildBracketMatches({
      entrants: champEntrants,
      side: 'championship',
      idPrefix: 'C',
      startDay: nextStageDay,
      startMinute: champStartMin,
      slotMinutes: slotMin,
      dayLabels,
      venues: activeVenues,
      bestOf: config.playoffBestOf || 5,
      includeBronze: config.includeBronzeMatch,
    });
    matches.push(...champRes.matches);
  }

  return { matches, repools: [] };
}

/**
 * Incrementally schedules any missing pool round-robin matches for affected pools
 * without disturbing scored, live, or existing valid matches.
 */
export function appendPoolMatchesForTeams(params: {
  affectedPools: string[];
  teams: Team[];
  existingMatches: Match[];
  config: TournamentStructureConfig;
  venues?: string[];
  dayLabels?: DayConfig[];
}): Match[] {
  const {
    affectedPools,
    teams,
    existingMatches,
    config,
    venues = DEFAULT_VENUES,
    dayLabels = DEFAULT_DAY_LABELS,
  } = params;

  const isDirectBracket =
    config.formatMode === 'bracket_only' || config.formatMode === 'double_elimination';
  if (isDirectBracket || affectedPools.length === 0) {
    return existingMatches;
  }

  const activeVenues = venues.length > 0 ? venues : DEFAULT_VENUES;
  const startMin = parseTimeToMinutesSafe(config.defaultStartTime || '9:00 AM');
  const slotMin = Math.max(30, config.slotMinutes || 75);
  const isDoubleRoundRobin = config.formatMode === 'round_robin_double';
  const getDayLabel = (d: number) =>
    dayLabels.find((x) => x.day === d)?.label || `Day ${d}`;

  // Track used court+day+time slots among all existing matches so we place new matches cleanly
  const occupiedSlots = new Set<string>();
  const existingPairCounts = new Map<string, number>();
  let maxNumericMatchNum = 0;
  let maxPoolDay = 1;
  let maxPoolMinOnLastDay = startMin - slotMin;

  for (const m of existingMatches) {
    const numVal =
      typeof m.matchNumber === 'number'
        ? m.matchNumber
        : parseInt(String(m.matchNumber || '').replace(/\D/g, '') || '0', 10);
    if (!Number.isNaN(numVal) && numVal > maxNumericMatchNum) {
      maxNumericMatchNum = numVal;
    }

    const mins = parseTimeToMinutesSafe(m.time);
    occupiedSlots.add(`${m.day}|${mins}|${m.court}`);

    if (m.stage === 'pool') {
      if (m.day > maxPoolDay) {
        maxPoolDay = m.day;
        maxPoolMinOnLastDay = mins;
      } else if (m.day === maxPoolDay && mins > maxPoolMinOnLastDay) {
        maxPoolMinOnLastDay = mins;
      }
      if (m.pool && m.team1Id && m.team2Id && m.team1Id !== 'TBD' && m.team2Id !== 'TBD') {
        const key = isDoubleRoundRobin
          ? `${m.pool}|${m.team1Id}->${m.team2Id}`
          : [m.team1Id, m.team2Id].sort().join('|') + `@${m.pool}`;
        existingPairCounts.set(key, (existingPairCounts.get(key) || 0) + 1);
      }
    }
  }

  const draftsToAdd: Array<{ pool: string; t1: string; t2: string }> = [];
  const uniquePools = Array.from(
    new Set(affectedPools.filter((p) => p && p !== 'DRAW' && p !== 'NONE'))
  );

  for (const poolId of uniquePools) {
    const pTeams = teams
      .filter((t) => t.pool === poolId)
      .sort((a, b) => getPoolSlotPosition(a) - getPoolSlotPosition(b) || a.seed - b.seed)
      .map((t) => t.id);

    const leg1 = buildRoundRobinPairings(pTeams);
    const expectedPairs = isDoubleRoundRobin
      ? [...leg1, ...leg1.map(([a, b]): [string, string] => [b, a])]
      : leg1;

    const seenInBatch = new Map<string, number>();
    for (const [a, b] of expectedPairs) {
      const key = isDoubleRoundRobin
        ? `${poolId}|${a}->${b}`
        : [a, b].sort().join('|') + `@${poolId}`;
      const alreadyExisting = existingPairCounts.get(key) || 0;
      const alreadyBatched = seenInBatch.get(key) || 0;
      const neededIndex = alreadyBatched + 1;
      seenInBatch.set(key, neededIndex);
      if (neededIndex > alreadyExisting) {
        draftsToAdd.push({ pool: poolId, t1: a, t2: b });
      }
    }
  }

  if (draftsToAdd.length === 0) {
    return existingMatches;
  }

  const existingIds = new Set(existingMatches.map((m) => m.id));
  const poolPlayDays = Math.max(1, config.poolPlayDays || 1);
  let cursorDay = maxPoolDay;
  let cursorMin = Math.max(startMin, maxPoolMinOnLastDay);
  if (occupiedSlots.size === 0) {
    cursorMin = startMin;
  }

  // First try any open court in the final pool wave, otherwise step forward in slotMin increments
  const findNextFreeSlot = (): { day: number; minute: number; court: string } => {
    for (let safety = 0; safety < 200; safety++) {
      for (const court of activeVenues) {
        const slotKey = `${cursorDay}|${cursorMin}|${court}`;
        if (!occupiedSlots.has(slotKey)) {
          occupiedSlots.add(slotKey);
          return { day: cursorDay, minute: cursorMin, court };
        }
      }
      cursorMin += slotMin;
      if (cursorMin > 20 * 60) {
        if (cursorDay < poolPlayDays) {
          cursorDay++;
          cursorMin = startMin;
        } else {
          // Keep expanding pool day softly or wrap onto next wave within allowed hours
          cursorDay++;
          cursorMin = startMin;
        }
      }
    }
    return { day: cursorDay, minute: cursorMin, court: activeVenues[0] || 'Court 1' };
  };

  let nextCounter = existingMatches.length + 1;
  let nextNum = maxNumericMatchNum + 1;

  const addedMatches: Match[] = draftsToAdd.map((draft) => {
    const slot = findNextFreeSlot();
    let id = `RR-${nextCounter}`;
    while (existingIds.has(id)) {
      nextCounter++;
      id = `RR-${nextCounter}`;
    }
    existingIds.add(id);
    const mNum = nextNum++;

    return {
      id,
      stage: 'pool',
      pool: draft.pool,
      matchNumber: mNum,
      day: slot.day,
      dayLabel: getDayLabel(slot.day),
      time: formatMinutesToTime(slot.minute),
      court: slot.court,
      team1Id: draft.t1,
      team2Id: draft.t2,
      status: 'scheduled',
      bestOf: config.poolBestOf || 3,
      sets: [],
    };
  });

  return [...existingMatches, ...addedMatches];
}

