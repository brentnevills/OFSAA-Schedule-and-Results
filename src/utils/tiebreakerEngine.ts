import {
  AdvancementStatus,
  Match,
  PointsSystem,
  PoolId,
  PoolTiebreakerGroupReport,
  PoolTiebreakerReport,
  Team,
  TeamStanding,
  TiebreakConfig,
  TiebreakCriterionKey,
  TiebreakMathData,
} from '../types/tournament';

export const DEFAULT_TIEBREAK_CONFIG: TiebreakConfig = {
  pointsSystem: 'match_wins',
  criteriaOrder: [
    'h2h_matches',
    'h2h_set_ratio',
    'overall_set_ratio',
    'h2h_point_ratio',
    'overall_point_ratio',
    'seed',
  ],
  allowPartialResolution: true,
  playoffSetAdvisory: true,
};

export const TIEBREAK_PRESETS: {
  id: string;
  label: string;
  description: string;
  config: TiebreakConfig;
}[] = [
  {
    id: 'standard_ratio',
    label: 'Championship Standard (Match Wins + Ratios)',
    description: 'Match Wins primary, then H2H Matches, H2H Set Ratio, All Set Ratio, H2H Point Ratio, All Point Ratio, Seed.',
    config: {
      pointsSystem: 'match_wins',
      criteriaOrder: [
        'h2h_matches',
        'h2h_set_ratio',
        'overall_set_ratio',
        'h2h_point_ratio',
        'overall_point_ratio',
        'seed',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: true,
    },
  },
  {
    id: 'usav_junior',
    label: 'USAV / Junior National (Set % & Point %)',
    description: 'Match Wins primary, then Head-to-Head, Overall Set Win %, Overall Points % (PF/(PF+PA)), Coin Draw.',
    config: {
      pointsSystem: 'match_wins',
      criteriaOrder: [
        'h2h_matches',
        'overall_sets_pct',
        'overall_points_pct',
        'h2h_points_pct',
        'coin_toss',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'fivb_3210',
    label: 'FIVB / Olympic 3-2-1-0 Points',
    description: '3 pts (2-0/3-0 win), 2 pts (2-1/3-2 win), 1 pt (loss in decider), 0 pts (sweep loss), then Set Ratio & Point Ratio.',
    config: {
      pointsSystem: 'fivb_3210',
      criteriaOrder: [
        'h2h_matches',
        'overall_set_ratio',
        'overall_point_ratio',
        'h2h_set_ratio',
        'seed',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'high_school_210',
    label: 'High School / Club 2-1-0 Points',
    description: '2 pts per Win, 1 pt for Deciding-Set Loss, 0 pts for Sweep Loss, then H2H, H2H Set Ratio, Overall Point Ratio.',
    config: {
      pointsSystem: 'standard_210',
      criteriaOrder: [
        'h2h_matches',
        'h2h_set_ratio',
        'overall_set_ratio',
        'overall_point_ratio',
        'seed',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: true,
    },
  },
  {
    id: 'set_bonus_festival',
    label: 'Set-Bonus Scoring (1/Set + 1 Win Bonus)',
    description: 'Every set counts: 1 pt per Set Won + 1 bonus pt per Match Win, then H2H, Set %, and Point Diff.',
    config: {
      pointsSystem: 'set_bonus_pts',
      criteriaOrder: [
        'h2h_matches',
        'overall_sets_pct',
        'overall_point_diff',
        'most_points_for',
        'seed',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'point_diff',
    label: 'Differential First (+/- Sets & Points)',
    description: 'Match Wins primary, then H2H Matches, H2H Set Diff, Overall Set Diff, H2H Point Diff, Overall Point Diff, Seed.',
    config: {
      pointsSystem: 'match_wins',
      criteriaOrder: [
        'h2h_matches',
        'h2h_set_diff',
        'overall_set_diff',
        'h2h_point_diff',
        'overall_point_diff',
        'seed',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'most_sets_points',
    label: 'Offensive / Volume First (Sets Won -> Points For)',
    description: 'Match Wins primary, then H2H, Most Sets Won, Fewest Sets Lost, Most Points Scored, Fewest Allowed.',
    config: {
      pointsSystem: 'match_wins',
      criteriaOrder: [
        'h2h_matches',
        'most_sets_won',
        'fewest_sets_lost',
        'most_points_for',
        'fewest_points_against',
        'seed',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'win_pct',
    label: 'Win Percentage (Uneven Pool Sizes)',
    description: 'Best when pools have unequal match counts: Win % primary, then H2H, Overall Set %, Overall Point %.',
    config: {
      pointsSystem: 'win_pct',
      criteriaOrder: [
        'h2h_matches',
        'overall_sets_pct',
        'overall_points_pct',
        'seed',
      ],
      allowPartialResolution: true,
      playoffSetAdvisory: false,
    },
  },
];

export const TIEBREAK_CRITERION_META: Record<
  TiebreakCriterionKey,
  { label: string; shortLabel: string; description: string }
> = {
  h2h_matches: {
    label: 'Head-to-Head Match Record / Ratio',
    shortLabel: 'Head-to-Head',
    description: 'Won/lost matches strictly among the tied teams.',
  },
  h2h_set_ratio: {
    label: 'Head-to-Head Set Ratio (SW / SL)',
    shortLabel: 'H2H Sets',
    description: 'Ratio of sets won to sets lost among the tied teams.',
  },
  h2h_set_diff: {
    label: 'Head-to-Head Set Differential (SW - SL)',
    shortLabel: 'H2H Set +/-',
    description: 'Net set difference strictly among the tied teams.',
  },
  overall_set_ratio: {
    label: 'Overall Pool Set Ratio (SW / SL)',
    shortLabel: 'All Sets Ratio',
    description: 'Ratio of sets won to sets lost across all pool matches.',
  },
  overall_sets_pct: {
    label: 'Overall Set Win Percentage (SW / Total Sets)',
    shortLabel: 'Set Win %',
    description: 'Percentage of total sets won out of all sets played in the pool.',
  },
  overall_set_diff: {
    label: 'Overall Pool Set Differential (SW - SL)',
    shortLabel: 'All Set +/-',
    description: 'Net set difference across all pool matches.',
  },
  h2h_point_ratio: {
    label: 'Head-to-Head Point Ratio (PF / PA)',
    shortLabel: 'H2H Points',
    description: 'Ratio of points scored to points allowed among tied teams.',
  },
  h2h_points_pct: {
    label: 'Head-to-Head Points % (PF / (PF+PA))',
    shortLabel: 'H2H Pt %',
    description: 'Share of total points scored in matches strictly among tied teams.',
  },
  h2h_point_diff: {
    label: 'Head-to-Head Point Differential (PF - PA)',
    shortLabel: 'H2H Pt +/-',
    description: 'Net point difference among tied teams.',
  },
  overall_point_ratio: {
    label: 'Overall Pool Point Ratio (PF / PA)',
    shortLabel: 'Point Ratio',
    description: 'Ratio of points scored to points allowed across all pool matches.',
  },
  overall_points_pct: {
    label: 'Overall Points % (PF / (PF+PA))',
    shortLabel: 'Point %',
    description: 'USAV/NCAA standard share of total points scored across all pool matches.',
  },
  overall_point_diff: {
    label: 'Overall Pool Point Differential (PF - PA)',
    shortLabel: 'Point +/-',
    description: 'Net point difference across all pool matches.',
  },
  most_sets_won: {
    label: 'Most Total Sets Won (SW)',
    shortLabel: 'Most SW',
    description: 'Total sets won across pool play.',
  },
  fewest_sets_lost: {
    label: 'Fewest Total Sets Lost (SL)',
    shortLabel: 'Fewest SL',
    description: 'Lowest number of sets dropped in pool play.',
  },
  most_points_for: {
    label: 'Most Total Points Scored (PF)',
    shortLabel: 'Most PF',
    description: 'Highest cumulative points scored across pool matches.',
  },
  fewest_points_against: {
    label: 'Fewest Total Points Allowed (PA)',
    shortLabel: 'Fewest PA',
    description: 'Strongest defense by lowest cumulative points allowed.',
  },
  coin_toss: {
    label: 'Coin Toss / Random Draw',
    shortLabel: 'Coin Draw',
    description: 'Deterministic draw tiebreak when all statistical criteria remain level.',
  },
  seed: {
    label: 'Original Tournament Seed',
    shortLabel: 'Seed #',
    description: 'Higher pre-tournament seed wins remaining deadlocks.',
  },
};

export const POINTS_SYSTEM_META: Record<
  PointsSystem,
  { label: string; colLabel: string; description: string }
> = {
  match_wins: {
    label: 'Match Wins (MW)',
    colLabel: 'MW',
    description: 'Teams are ranked primarily by total pool match wins.',
  },
  win_pct: {
    label: 'Match Win Percentage (Win%)',
    colLabel: 'Win%',
    description: 'Teams are ranked primarily by match win percentage (ideal for uneven pools).',
  },
  fivb_3210: {
    label: 'FIVB League Points (3-2-1-0)',
    colLabel: 'Pts',
    description: '3 pts for straight win (2-0/3-0/3-1), 2 pts for decider win (2-1/3-2), 1 pt for decider loss, 0 pts for sweep loss.',
  },
  standard_210: {
    label: 'Club / HS Points (2-1-0)',
    colLabel: 'Pts',
    description: '2 pts for any Match Win, 1 pt for losing in a deciding set (2-1/3-2), 0 pts for straight-set loss.',
  },
  set_bonus_pts: {
    label: 'Set Bonus (1/Set + 1 Win)',
    colLabel: 'Pts',
    description: '1 league point for every set won plus 1 bonus point for winning the match.',
  },
};

export function getOrdinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function formatRatio(ratio: number): string {
  if (ratio >= 900) return 'MAX';
  if (isNaN(ratio) || ratio <= 0) return '0.000';
  return ratio.toFixed(3);
}

export function safeRatio(won: number, lost: number): number {
  if (lost === 0) {
    return won > 0 ? 9999 + won : 0;
  }
  return won / lost;
}

export function calculateSetsAndPoints(match: Match): {
  team1Sets: number;
  team2Sets: number;
  team1Points: number;
  team2Points: number;
  winnerId?: string;
  loserId?: string;
} {
  let team1Sets = 0;
  let team2Sets = 0;
  let team1Points = 0;
  let team2Points = 0;

  for (const set of match.sets || []) {
    if (set.team1Score !== undefined && set.team2Score !== undefined) {
      team1Points += set.team1Score;
      team2Points += set.team2Score;
      if (set.team1Score > set.team2Score) {
        team1Sets++;
      } else if (set.team2Score > set.team1Score) {
        team2Sets++;
      }
    }
  }

  if (
    team1Sets === 0 &&
    team2Sets === 0 &&
    match.team1SetsWon !== undefined &&
    match.team2SetsWon !== undefined
  ) {
    team1Sets = match.team1SetsWon;
    team2Sets = match.team2SetsWon;
  }

  const setsNeeded = match.bestOf === 3 ? 2 : 3;
  let winnerId: string | undefined = match.winnerId;
  let loserId: string | undefined = match.loserId;

  if (team1Sets >= setsNeeded || (match.status === 'final' && team1Sets > team2Sets)) {
    winnerId = match.team1Id;
    loserId = match.team2Id;
  } else if (team2Sets >= setsNeeded || (match.status === 'final' && team2Sets > team1Sets)) {
    winnerId = match.team2Id;
    loserId = match.team1Id;
  }

  return { team1Sets, team2Sets, team1Points, team2Points, winnerId, loserId };
}

function awardLeaguePoints(
  winnerSets: number,
  loserSets: number,
  bestOf: 3 | 5,
  pointsSystem: PointsSystem = 'fivb_3210'
): { winnerPts: number; loserPts: number } {
  const maxWin = bestOf === 3 ? 2 : 3;
  const isDecider = winnerSets === maxWin && loserSets === maxWin - 1;
  if (pointsSystem === 'standard_210') {
    return { winnerPts: 2, loserPts: isDecider ? 1 : 0 };
  }
  if (pointsSystem === 'set_bonus_pts') {
    return { winnerPts: winnerSets + 1, loserPts: loserSets };
  }
  // Default FIVB 3-2-1-0
  return isDecider ? { winnerPts: 2, loserPts: 1 } : { winnerPts: 3, loserPts: 0 };
}

export function computeRawPoolStats(
  poolTeams: Team[],
  poolMatches: Match[],
  pointsSystem: PointsSystem = 'fivb_3210'
): Map<string, TeamStanding> {
  const statsMap = new Map<string, TeamStanding>();

  for (const team of poolTeams) {
    statsMap.set(team.id, {
      teamId: team.id,
      team,
      matchesPlayed: 0,
      matchesWon: 0,
      matchesLost: 0,
      winPct: 0,
      leaguePoints: 0,
      setsWon: 0,
      setsLost: 0,
      setDiff: 0,
      setRatio: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      pointRatio: 0,
      rank: 1,
      advancementStatus: 'pending',
    });
  }

  for (const match of poolMatches) {
    if (match.status !== 'final') continue;
    if (match.team1Id === 'BYE' || match.team2Id === 'BYE') continue;

    const t1Stats = statsMap.get(match.team1Id);
    const t2Stats = statsMap.get(match.team2Id);
    if (!t1Stats || !t2Stats) continue;

    const res = calculateSetsAndPoints(match);

    t1Stats.matchesPlayed++;
    t2Stats.matchesPlayed++;

    t1Stats.setsWon += res.team1Sets;
    t1Stats.setsLost += res.team2Sets;
    t2Stats.setsWon += res.team2Sets;
    t2Stats.setsLost += res.team1Sets;

    t1Stats.pointsFor += res.team1Points;
    t1Stats.pointsAgainst += res.team2Points;
    t2Stats.pointsFor += res.team2Points;
    t2Stats.pointsAgainst += res.team1Points;

    if (res.winnerId === t1Stats.teamId) {
      t1Stats.matchesWon++;
      t2Stats.matchesLost++;
      const pts = awardLeaguePoints(res.team1Sets, res.team2Sets, match.bestOf || 3, pointsSystem);
      t1Stats.leaguePoints += pts.winnerPts;
      t2Stats.leaguePoints += pts.loserPts;
    } else if (res.winnerId === t2Stats.teamId) {
      t2Stats.matchesWon++;
      t1Stats.matchesLost++;
      const pts = awardLeaguePoints(res.team2Sets, res.team1Sets, match.bestOf || 3, pointsSystem);
      t2Stats.leaguePoints += pts.winnerPts;
      t1Stats.leaguePoints += pts.loserPts;
    }
  }

  for (const stat of statsMap.values()) {
    stat.winPct = stat.matchesPlayed > 0 ? stat.matchesWon / stat.matchesPlayed : 0;
    stat.setDiff = stat.setsWon - stat.setsLost;
    stat.setRatio = safeRatio(stat.setsWon, stat.setsLost);
    stat.pointDiff = stat.pointsFor - stat.pointsAgainst;
    stat.pointRatio = safeRatio(stat.pointsFor, stat.pointsAgainst);
  }

  return statsMap;
}

export function computeHeadToHeadStats(tiedIds: string[], poolMatches: Match[]) {
  const tiedSet = new Set(tiedIds);
  const subsetMatches = poolMatches.filter(
    (m) => m.status === 'final' && tiedSet.has(m.team1Id) && tiedSet.has(m.team2Id)
  );

  const stats = new Map<
    string,
    {
      matchesWon: number;
      matchesLost: number;
      matchRatio: number;
      setsWon: number;
      setsLost: number;
      setDiff: number;
      setRatio: number;
      pointsFor: number;
      pointsAgainst: number;
      pointDiff: number;
      pointRatio: number;
    }
  >();

  for (const id of tiedIds) {
    stats.set(id, {
      matchesWon: 0,
      matchesLost: 0,
      matchRatio: 0,
      setsWon: 0,
      setsLost: 0,
      setDiff: 0,
      setRatio: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      pointRatio: 0,
    });
  }

  for (const m of subsetMatches) {
    const s1 = stats.get(m.team1Id);
    const s2 = stats.get(m.team2Id);
    if (!s1 || !s2) continue;

    const res = calculateSetsAndPoints(m);
    s1.setsWon += res.team1Sets;
    s1.setsLost += res.team2Sets;
    s2.setsWon += res.team2Sets;
    s2.setsLost += res.team1Sets;

    s1.pointsFor += res.team1Points;
    s1.pointsAgainst += res.team2Points;
    s2.pointsFor += res.team2Points;
    s2.pointsAgainst += res.team1Points;

    if (res.winnerId === m.team1Id) {
      s1.matchesWon++;
      s2.matchesLost++;
    } else if (res.winnerId === m.team2Id) {
      s2.matchesWon++;
      s1.matchesLost++;
    }
  }

  for (const s of stats.values()) {
    s.matchRatio = safeRatio(s.matchesWon, s.matchesLost);
    s.setDiff = s.setsWon - s.setsLost;
    s.setRatio = safeRatio(s.setsWon, s.setsLost);
    s.pointDiff = s.pointsFor - s.pointsAgainst;
    s.pointRatio = safeRatio(s.pointsFor, s.pointsAgainst);
  }

  return { subsetMatches, stats };
}

const EPSILON = 1e-6;

function getPrimaryScore(st: TeamStanding, pointsSystem: PointsSystem): number {
  if (
    pointsSystem === 'fivb_3210' ||
    pointsSystem === 'standard_210' ||
    pointsSystem === 'set_bonus_pts'
  ) {
    return st.leaguePoints;
  }
  if (pointsSystem === 'win_pct') return Math.round(st.winPct * 1_000_000);
  return st.matchesWon;
}

function deterministicDrawHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100000;
}

function getCriterionAccessor(
  key: TiebreakCriterionKey,
  h2hStats: ReturnType<typeof computeHeadToHeadStats>['stats']
) {
  const meta = TIEBREAK_CRITERION_META[key] || TIEBREAK_CRITERION_META.seed;
  switch (key) {
    case 'h2h_matches':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (id: string) => h2hStats.get(id)?.matchRatio ?? 0,
        formatVal: (val: number, id: string) => {
          const h = h2hStats.get(id);
          return `${formatRatio(val)} (${h?.matchesWon ?? 0}-${h?.matchesLost ?? 0})`;
        },
      };
    case 'h2h_set_ratio':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (id: string) => h2hStats.get(id)?.setRatio ?? 0,
        formatVal: (val: number, id: string) => {
          const h = h2hStats.get(id);
          return `${formatRatio(val)} (${h?.setsWon ?? 0}-${h?.setsLost ?? 0})`;
        },
      };
    case 'h2h_set_diff':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (id: string) => h2hStats.get(id)?.setDiff ?? 0,
        formatVal: (val: number) => (val > 0 ? `+${val}` : `${val}`),
      };
    case 'overall_set_ratio':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => st.setRatio,
        formatVal: (val: number, _id: string, st: TeamStanding) =>
          `${formatRatio(val)} (${st.setsWon}-${st.setsLost})`,
      };
    case 'overall_sets_pct':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => {
          const total = st.setsWon + st.setsLost;
          return total > 0 ? st.setsWon / total : 0;
        },
        formatVal: (val: number, _id: string, st: TeamStanding) =>
          `${(val * 100).toFixed(1)}% (${st.setsWon}/${st.setsWon + st.setsLost})`,
      };
    case 'overall_set_diff':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => st.setDiff,
        formatVal: (val: number) => (val > 0 ? `+${val}` : `${val}`),
      };
    case 'h2h_point_ratio':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (id: string) => h2hStats.get(id)?.pointRatio ?? 0,
        formatVal: (val: number, id: string) => {
          const h = h2hStats.get(id);
          return `${formatRatio(val)} (${h?.pointsFor ?? 0}/${h?.pointsAgainst ?? 0})`;
        },
      };
    case 'h2h_points_pct':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (id: string) => {
          const h = h2hStats.get(id);
          const total = (h?.pointsFor ?? 0) + (h?.pointsAgainst ?? 0);
          return total > 0 ? (h?.pointsFor ?? 0) / total : 0;
        },
        formatVal: (val: number, id: string) => {
          const h = h2hStats.get(id);
          return `${(val * 100).toFixed(1)}% (${h?.pointsFor ?? 0}/${(h?.pointsFor ?? 0) + (h?.pointsAgainst ?? 0)})`;
        },
      };
    case 'h2h_point_diff':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (id: string) => h2hStats.get(id)?.pointDiff ?? 0,
        formatVal: (val: number) => (val > 0 ? `+${val}` : `${val}`),
      };
    case 'overall_point_ratio':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => st.pointRatio,
        formatVal: (val: number, _id: string, st: TeamStanding) =>
          `${formatRatio(val)} (${st.pointsFor}/${st.pointsAgainst})`,
      };
    case 'overall_points_pct':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => {
          const total = st.pointsFor + st.pointsAgainst;
          return total > 0 ? st.pointsFor / total : 0;
        },
        formatVal: (val: number, _id: string, st: TeamStanding) =>
          `${(val * 100).toFixed(1)}% (${st.pointsFor}/${st.pointsFor + st.pointsAgainst})`,
      };
    case 'overall_point_diff':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => st.pointDiff,
        formatVal: (val: number) => (val > 0 ? `+${val}` : `${val}`),
      };
    case 'most_sets_won':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => st.setsWon,
        formatVal: (val: number) => `${val} SW`,
      };
    case 'fewest_sets_lost':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => -st.setsLost,
        formatVal: (_val: number, _id: string, st: TeamStanding) => `${st.setsLost} SL`,
      };
    case 'most_points_for':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => st.pointsFor,
        formatVal: (val: number) => `${val} PF`,
      };
    case 'fewest_points_against':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => -st.pointsAgainst,
        formatVal: (_val: number, _id: string, st: TeamStanding) => `${st.pointsAgainst} PA`,
      };
    case 'coin_toss':
      return {
        key,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (id: string) => deterministicDrawHash(id),
        formatVal: () => 'Lot Draw',
      };
    case 'seed':
    default:
      return {
        key: 'seed' as TiebreakCriterionKey,
        name: meta.label,
        statLabel: meta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => -st.team.seed,
        formatVal: (_val: number, _id: string, st: TeamStanding) => `Seed #${st.team.seed}`,
      };
  }
}

function resolveTiedGroup(
  tiedGroup: TeamStanding[],
  startRank: number,
  poolMatches: Match[],
  config: TiebreakConfig
): TeamStanding[] {
  if (tiedGroup.length === 0) return [];
  if (tiedGroup.length === 1) {
    tiedGroup[0].isTied = false;
    tiedGroup[0].tiebreakerReason = undefined;
    tiedGroup[0].tiebreakMath = undefined;
    return [tiedGroup[0]];
  }

  const playedCount = tiedGroup.filter((t) => t.matchesPlayed > 0).length;
  if (playedCount < 2) {
    const sorted = [...tiedGroup].sort((a, b) => {
      if (b.matchesPlayed !== a.matchesPlayed) return b.matchesPlayed - a.matchesPlayed;
      return a.team.seed - b.team.seed;
    });
    sorted.forEach((st) => {
      st.isTied = false;
      st.tiebreakerReason = undefined;
      st.tiebreakMath = undefined;
    });
    return sorted;
  }

  const playedTeams = tiedGroup.filter((t) => t.matchesPlayed > 0);
  const unplayedTeams = tiedGroup.filter((t) => t.matchesPlayed === 0);
  if (unplayedTeams.length > 0 && playedTeams.length > 0) {
    const resolvedPlayed =
      playedTeams.length === 1
        ? [
            Object.assign(playedTeams[0], {
              isTied: false,
              tiebreakerReason: undefined,
              tiebreakMath: undefined,
            }),
          ]
        : resolveTiedGroup(playedTeams, startRank, poolMatches, config);
    const sortedUnplayed = [...unplayedTeams]
      .sort((a, b) => a.team.seed - b.team.seed)
      .map((st) =>
        Object.assign(st, {
          isTied: false,
          tiebreakerReason: undefined,
          tiebreakMath: undefined,
        })
      );
    return [...resolvedPlayed, ...sortedUnplayed];
  }

  const tiedIds = tiedGroup.map((t) => t.teamId);
  const { stats: h2hStats } = computeHeadToHeadStats(tiedIds, poolMatches);

  const buildMathData = (
    s: TeamStanding,
    decidingCriterion: string,
    decidingStatLabel: string,
    explanation: string
  ): TiebreakMathData => {
    const h = h2hStats.get(s.teamId);
    return {
      h2hMatchesPlayed: h ? h.matchesWon + h.matchesLost : 0,
      h2hMatchesWon: h?.matchesWon ?? 0,
      h2hMatchesLost: h?.matchesLost ?? 0,
      h2hMatchRatio: h?.matchRatio ?? 0,
      h2hSetsWon: h?.setsWon ?? 0,
      h2hSetsLost: h?.setsLost ?? 0,
      h2hSetRatio: h?.setRatio ?? 0,
      h2hSetDiff: h?.setDiff ?? 0,
      overallSetsWon: s.setsWon,
      overallSetsLost: s.setsLost,
      overallSetRatio: s.setRatio,
      overallSetDiff: s.setDiff,
      h2hPointsFor: h?.pointsFor ?? 0,
      h2hPointsAgainst: h?.pointsAgainst ?? 0,
      h2hPointRatio: h?.pointRatio ?? 0,
      h2hPointDiff: h?.pointDiff ?? 0,
      overallPointsFor: s.pointsFor,
      overallPointsAgainst: s.pointsAgainst,
      overallPointRatio: s.pointRatio,
      overallPointDiff: s.pointDiff,
      leaguePoints: s.leaguePoints,
      winPct: s.winPct,
      decidingCriterion,
      decidingStatLabel,
      explanation,
    };
  };

  const criteriaOrder =
    config.criteriaOrder && config.criteriaOrder.length > 0
      ? config.criteriaOrder
      : DEFAULT_TIEBREAK_CONFIG.criteriaOrder;

  for (let cIdx = 0; cIdx < criteriaOrder.length; cIdx++) {
    const criterionKey = criteriaOrder[cIdx];
    const criterion = getCriterionAccessor(criterionKey, h2hStats);

    // Special friendly 2-team display when criterion is h2h_matches and they actually played
    if (tiedGroup.length === 2 && criterionKey === 'h2h_matches') {
      const [t1, t2] = tiedGroup;
      const h2hMatch = poolMatches.find(
        (m) =>
          m.status === 'final' &&
          ((m.team1Id === t1.teamId && m.team2Id === t2.teamId) ||
            (m.team1Id === t2.teamId && m.team2Id === t1.teamId))
      );
      if (h2hMatch && h2hMatch.winnerId) {
        t1.isTied = true;
        t2.isTied = true;
        const winner = h2hMatch.winnerId === t1.teamId ? t1 : t2;
        const loser = h2hMatch.winnerId === t1.teamId ? t2 : t1;
        winner.tiebreakerReason = `${getOrdinal(startRank)} by Head-to-Head`;
        loser.tiebreakerReason = `${getOrdinal(startRank + 1)} by Head-to-Head`;
        winner.tiebreakMath = buildMathData(
          winner,
          `Step ${cIdx + 1} · ${criterion.name}`,
          criterion.statLabel,
          `${winner.team.schoolName || winner.team.name} defeated ${loser.team.schoolName || loser.team.name} head-to-head.`
        );
        loser.tiebreakMath = buildMathData(
          loser,
          `Step ${cIdx + 1} · ${criterion.name}`,
          criterion.statLabel,
          `Lost head-to-head match against ${winner.team.schoolName || winner.team.name}.`
        );
        return [winner, loser];
      }
    }

    const vals = tiedGroup.map((st) => ({
      st,
      val: criterion.getValue(st.teamId, st),
      raw: criterion.formatVal(criterion.getValue(st.teamId, st), st.teamId, st),
    }));

    const minVal = Math.min(...vals.map((v) => v.val));
    const maxVal = Math.max(...vals.map((v) => v.val));

    if (maxVal - minVal > EPSILON) {
      vals.sort((a, b) => b.val - a.val);

      const allDistinct = vals.every(
        (v, idx, arr) => idx === 0 || Math.abs(v.val - arr[idx - 1].val) > EPSILON
      );

      if (allDistinct) {
        vals.forEach((item, k) => {
          item.st.isTied = true;
          item.st.tiebreakerReason = `${getOrdinal(startRank + k)} by ${criterion.statLabel}`;
          item.st.tiebreakMath = buildMathData(
            item.st,
            `Step ${cIdx + 1} · ${criterion.name}`,
            criterion.statLabel,
            `${criterion.name}: ${item.raw}.`
          );
        });
        return vals.map((v) => v.st);
      }

      if (config.allowPartialResolution !== false) {
        // Group equal sub-buckets and recursively resolve any sub-group with >=2 teams
        const buckets: typeof vals[] = [];
        let bi = 0;
        while (bi < vals.length) {
          let bj = bi + 1;
          while (bj < vals.length && Math.abs(vals[bj].val - vals[bi].val) <= EPSILON) {
            bj++;
          }
          buckets.push(vals.slice(bi, bj));
          bi = bj;
        }

        const resolved: TeamStanding[] = [];
        let cursorRank = startRank;
        for (const bucket of buckets) {
          if (bucket.length === 1) {
            const single = bucket[0];
            single.st.isTied = true;
            single.st.tiebreakerReason = `${getOrdinal(cursorRank)} by ${criterion.statLabel}`;
            single.st.tiebreakMath = buildMathData(
              single.st,
              `Step ${cIdx + 1} · ${criterion.name}`,
              criterion.statLabel,
              `Separated on ${criterion.statLabel}: ${single.raw}.`
            );
            resolved.push(single.st);
          } else {
            const subResolved = resolveTiedGroup(
              bucket.map((b) => b.st),
              cursorRank,
              poolMatches,
              config
            );
            resolved.push(...subResolved);
          }
          cursorRank += bucket.length;
        }
        return resolved;
      }
    }
  }

  // Fallback by original seed if still equal after all enabled criteria
  const fallback = [...tiedGroup].sort((a, b) => a.team.seed - b.team.seed);
  fallback.forEach((st, idx) => {
    st.isTied = true;
    const assignedRank = startRank + idx;
    st.tiebreakerReason = `${getOrdinal(assignedRank)} by Seed`;
    st.tiebreakMath = buildMathData(
      st,
      'Final Fallback · Original Seed',
      'Seed #',
      'All configured tiebreaker criteria equal; ordered by seed.'
    );
  });

  return fallback;
}

export interface AdvancementThresholdOptions {
  champCount?: number;
  consolCount?: number;
  isRepoolStage?: boolean;
  isPoolOnly?: boolean;
  isRepoolFormat?: boolean;
}

export function evaluateClinchingCertainty(
  poolTeams: Team[],
  poolMatches: Match[],
  options: AdvancementThresholdOptions | '20-team' | '16-team' = {}
): Map<
  string,
  {
    clinchedExactRank: number | null;
    clinchedChampQF: boolean;
    clinchedConsolQF: boolean;
    isEliminated: boolean;
    isPending: boolean;
    advancementStatus: AdvancementStatus;
  }
> {
  const opts: AdvancementThresholdOptions =
    typeof options === 'string'
      ? {
          champCount: 2,
          consolCount: options === '20-team' ? 2 : 2,
          isRepoolStage: false,
          isPoolOnly: false,
          isRepoolFormat: false,
        }
      : options;

  const champCount = opts.champCount ?? 2;
  const consolCount = opts.consolCount ?? 2;
  const isRepoolFormat = Boolean(opts.isRepoolFormat && !opts.isRepoolStage);
  const isPoolOnly = Boolean(opts.isPoolOnly);

  const champStatus: AdvancementStatus = isRepoolFormat ? 'champ_repool' : 'championship_qf';
  const consolStatus: AdvancementStatus = isRepoolFormat ? 'consol_repool' : 'consolation_qf';

  const unplayedMatches = poolMatches.filter((m) => m.status !== 'final');
  const playedMatches = poolMatches.filter((m) => m.status === 'final');
  const U = unplayedMatches.length;

  const result = new Map();

  if (playedMatches.length === 0) {
    for (const t of poolTeams) {
      result.set(t.id, {
        clinchedExactRank: null,
        clinchedChampQF: false,
        clinchedConsolQF: false,
        isEliminated: false,
        isPending: true,
        advancementStatus: 'pending' as AdvancementStatus,
      });
    }
    return result;
  }

  if (U === 0) {
    poolTeams.forEach((t, idx) => {
      const rank = idx + 1;
      let status: AdvancementStatus = 'pending';
      if (isPoolOnly) {
        status = rank === 1 ? champStatus : 'pending';
      } else if (rank <= champCount) {
        status = champStatus;
      } else if (consolCount > 0 && rank <= champCount + consolCount) {
        status = consolStatus;
      } else {
        status = 'eliminated';
      }

      result.set(t.id, {
        clinchedExactRank: rank,
        clinchedChampQF: status === champStatus,
        clinchedConsolQF: status === consolStatus,
        isEliminated: status === 'eliminated',
        isPending: false,
        advancementStatus: status,
      });
    });
    return result;
  }

  const numScenarios = 1 << Math.min(U, 12);
  const teamIds = poolTeams.map((t) => t.id);
  const totalInPool = Math.max(poolTeams.length, 1);
  const minRank: Record<string, number> = {};
  const maxRank: Record<string, number> = {};
  teamIds.forEach((id) => {
    minRank[id] = totalInPool;
    maxRank[id] = 1;
  });

  for (let mask = 0; mask < numScenarios; mask++) {
    const wins: Record<string, number> = {};
    teamIds.forEach((id) => {
      wins[id] = 0;
    });

    for (const m of playedMatches) {
      if (m.winnerId) {
        wins[m.winnerId] = (wins[m.winnerId] || 0) + 1;
      }
    }

    for (let k = 0; k < Math.min(U, 12); k++) {
      const m = unplayedMatches[k];
      const winner = ((mask >> k) & 1) === 0 ? m.team1Id : m.team2Id;
      wins[winner] = (wins[winner] || 0) + 1;
    }

    for (const tid of teamIds) {
      let strictlyAhead = 0;
      let tiedCount = 0;
      for (const other of teamIds) {
        if (other === tid) continue;
        if (wins[other] > wins[tid]) {
          strictlyAhead++;
        } else if (wins[other] === wins[tid]) {
          tiedCount++;
        }
      }
      const bestInScenario = 1 + strictlyAhead;
      const worstInScenario = 1 + strictlyAhead + tiedCount;
      if (bestInScenario < minRank[tid]) minRank[tid] = bestInScenario;
      if (worstInScenario > maxRank[tid]) maxRank[tid] = worstInScenario;
    }
  }

  for (const tid of teamIds) {
    const best = minRank[tid];
    const worst = maxRank[tid];
    const clinchedExact = best === worst ? best : null;

    if (isPoolOnly) {
      const isChamp = worst === 1;
      result.set(tid, {
        clinchedExactRank: clinchedExact,
        clinchedChampQF: isChamp,
        clinchedConsolQF: false,
        isEliminated: false,
        isPending: !isChamp,
        advancementStatus: isChamp ? champStatus : ('pending' as AdvancementStatus),
      });
      continue;
    }

    const clinchedChamp = champCount > 0 && worst <= champCount;
    const clinchedConsol =
      consolCount > 0 && best > champCount && worst <= champCount + consolCount;
    const isElim = best > champCount + consolCount;
    const isPending = !clinchedChamp && !clinchedConsol && !isElim;

    let status: AdvancementStatus = 'pending';
    if (clinchedChamp) {
      status = champStatus;
    } else if (clinchedConsol) {
      status = consolStatus;
    } else if (isElim) {
      status = 'eliminated';
    }

    result.set(tid, {
      clinchedExactRank: clinchedExact,
      clinchedChampQF: clinchedChamp,
      clinchedConsolQF: clinchedConsol,
      isEliminated: isElim,
      isPending,
      advancementStatus: status,
    });
  }

  return result;
}

export function calculatePoolStandings(
  poolId: PoolId,
  allTeams: Team[],
  allMatches: Match[],
  options:
    | {
        stage?: 'pool' | 'repool';
        explicitTeams?: Team[];
        tiebreakConfig?: TiebreakConfig;
        advancement?: AdvancementThresholdOptions;
      }
    | '20-team'
    | '16-team' = {}
): TeamStanding[] {
  const normalizedOpts =
    typeof options === 'string'
      ? {
          stage: 'pool' as const,
          tiebreakConfig: DEFAULT_TIEBREAK_CONFIG,
          advancement: {
            champCount: 2,
            consolCount: options === '20-team' ? 2 : 2,
          },
        }
      : {
          stage: options.stage || ('pool' as const),
          explicitTeams: options.explicitTeams,
          tiebreakConfig: options.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG,
          advancement: options.advancement || { champCount: 2, consolCount: 2 },
        };

  const poolMatches = allMatches.filter(
    (m) => m.pool === poolId && m.stage === normalizedOpts.stage
  );

  // For repools, teams are determined by explicitTeams OR participant IDs appearing in those repool matches
  let poolTeams: Team[];
  if (normalizedOpts.explicitTeams) {
    poolTeams = normalizedOpts.explicitTeams;
  } else if (normalizedOpts.stage === 'repool') {
    const ids = new Set<string>();
    for (const m of poolMatches) {
      if (m.team1Id && m.team1Id !== 'TBD' && m.team1Id !== 'BYE') ids.add(m.team1Id);
      if (m.team2Id && m.team2Id !== 'TBD' && m.team2Id !== 'BYE') ids.add(m.team2Id);
    }
    poolTeams = allTeams.filter((t) => ids.has(t.id));
  } else {
    poolTeams = allTeams.filter((t) => t.pool === poolId);
  }

  const ptsSys = normalizedOpts.tiebreakConfig.pointsSystem || 'match_wins';
  const statsMap = computeRawPoolStats(poolTeams, poolMatches, ptsSys);
  const standings = Array.from(statsMap.values());

  standings.sort((a, b) => {
    const pA = getPrimaryScore(a, ptsSys);
    const pB = getPrimaryScore(b, ptsSys);
    if (pB !== pA) return pB - pA;
    if (Math.abs(b.setRatio - a.setRatio) > EPSILON) return b.setRatio - a.setRatio;
    return b.pointRatio - a.pointRatio;
  });

  const finalOrdered: TeamStanding[] = [];
  let i = 0;
  while (i < standings.length) {
    let j = i;
    const baseScore = getPrimaryScore(standings[i], ptsSys);
    while (j < standings.length && getPrimaryScore(standings[j], ptsSys) === baseScore) {
      j++;
    }
    const tiedGroup = standings.slice(i, j);
    const resolvedGroup = resolveTiedGroup(
      tiedGroup,
      i + 1,
      poolMatches,
      normalizedOpts.tiebreakConfig
    );
    finalOrdered.push(...resolvedGroup);
    i = j;
  }

  const clinching = evaluateClinchingCertainty(
    finalOrdered.map((f) => f.team),
    poolMatches,
    {
      ...normalizedOpts.advancement,
      isRepoolStage: normalizedOpts.stage === 'repool',
    }
  );

  finalOrdered.forEach((item, index) => {
    item.rank = index + 1;
    const cert = clinching.get(item.teamId);
    if (cert) {
      item.advancementStatus = cert.advancementStatus;
      item.clinchedRank = cert.clinchedExactRank;
      item.isClinched = !cert.isPending;
    } else {
      item.advancementStatus = 'pending';
      item.clinchedRank = null;
      item.isClinched = false;
    }
  });

  return finalOrdered;
}

export function computePoolTiebreakerReport(
  poolId: PoolId,
  allTeams: Team[],
  allMatches: Match[],
  tiebreakConfig: TiebreakConfig = DEFAULT_TIEBREAK_CONFIG,
  stage: 'pool' | 'repool' = 'pool',
  explicitTeams?: Team[]
): PoolTiebreakerReport {
  const standings = calculatePoolStandings(poolId, allTeams, allMatches, {
    stage,
    explicitTeams,
    tiebreakConfig,
  });
  const poolMatches = allMatches.filter((m) => m.pool === poolId && m.stage === stage);

  const tiedStandings = standings.filter((s) => s.isTied);
  if (tiedStandings.length === 0) {
    return { poolId, hasTie: false, reports: [] };
  }

  const ptsSys = tiebreakConfig.pointsSystem || 'match_wins';
  const groupsByScore = new Map<number, TeamStanding[]>();
  for (const s of standings) {
    if (!s.isTied) continue;
    const scoreKey = getPrimaryScore(s, ptsSys);
    const list = groupsByScore.get(scoreKey) || [];
    list.push(s);
    groupsByScore.set(scoreKey, list);
  }

  const reports: PoolTiebreakerGroupReport[] = [];

  for (const [, group] of groupsByScore.entries()) {
    if (group.length < 2) continue;
    if (!group.some((g) => g.matchesPlayed > 0)) continue;

    const startRank = Math.min(...group.map((g) => g.rank));
    const count = group.length;
    const tiedIds = group.map((g) => g.teamId);
    const { stats: h2hStats } = computeHeadToHeadStats(tiedIds, poolMatches);

    const ruleCitation =
      count === 2
        ? 'Two-Team Tiebreaker Protocol'
        : `${count}-Way Tiebreaker Protocol (Rank #${startRank}–#${startRank + count - 1})`;
    const decidingCriterion =
      group[0].tiebreakMath?.decidingCriterion || 'Configured Tiebreaker Sequence';
    const decidingStatLabel = group[0].tiebreakMath?.decidingStatLabel || 'Head-to-Head';
    const playoffSetRequired = Boolean(tiebreakConfig.playoffSetAdvisory && count >= 3);
    const playoffSetDetails = playoffSetRequired
      ? 'If your tournament rules require a tiebreaker playoff set to decide qualification when 3+ teams finish level, schedule a 15-point deciding set via Convenor Control.'
      : undefined;

    const teamAudits = group.map((st) => {
      const h = h2hStats.get(st.teamId);
      const ptDiff = st.pointsFor - st.pointsAgainst;
      return {
        teamId: st.teamId,
        schoolName: st.team.schoolName || st.team.name,
        seed: st.team.seed,
        rank: st.rank,
        reason: st.tiebreakerReason || `${getOrdinal(st.rank)} by ${decidingStatLabel}`,
        h2hMatchesRecord: `${h?.matchesWon ?? 0}-${h?.matchesLost ?? 0}`,
        h2hMatchRatioStr: formatRatio(h?.matchRatio ?? 0),
        h2hSetsRecord: `${h?.setsWon ?? 0}-${h?.setsLost ?? 0}`,
        h2hSetRatioStr: formatRatio(h?.setRatio ?? 0),
        allSetsRecord: `${st.setsWon}-${st.setsLost}`,
        allSetRatioStr: formatRatio(st.setRatio),
        h2hPointsRecord: `${h?.pointsFor ?? 0}/${h?.pointsAgainst ?? 0}`,
        h2hPointRatioStr: formatRatio(h?.pointRatio ?? 0),
        allPointsRecord: `${st.pointsFor}/${st.pointsAgainst}`,
        allPointRatioStr: formatRatio(st.pointRatio),
        pointDiffStr: ptDiff > 0 ? `+${ptDiff}` : `${ptDiff}`,
      };
    });

    const mwSample = group[0].matchesWon;
    const summaryMetric =
      ptsSys === 'fivb_3210' || ptsSys === 'standard_210' || ptsSys === 'set_bonus_pts'
        ? `${group[0].leaguePoints} pts`
        : ptsSys === 'win_pct'
        ? `${Math.round(group[0].winPct * 100)}% win rate`
        : `${mwSample} match win${mwSample === 1 ? '' : 's'}`;

    reports.push({
      tiedTeamIds: tiedIds,
      startRank,
      ruleCitation,
      decidingCriterion,
      decidingStatLabel,
      explanation: `${count} teams tied with ${summaryMetric}. Resolved via ${decidingCriterion}.`,
      playoffSetRequired,
      playoffSetDetails,
      teamAudits,
    });
  }

  return { poolId, hasTie: reports.length > 0, reports };
}

export function getPoolLetters(poolCount: number): string[] {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const count = Math.max(1, Math.min(8, poolCount));
  return Array.from({ length: count }, (_, i) => letters[i]);
}

/**
 * Generalized serpentine pool seeding distribution for ANY team count & ANY pool count (1–8 pools)
 */
export function buildSerpentinePoolMap(
  teamCount: number,
  poolCount: number
): Record<string, number[]> {
  const pools = getPoolLetters(poolCount);
  const map: Record<string, number[]> = {};
  pools.forEach((p) => {
    map[p] = [];
  });

  for (let seed = 1; seed <= teamCount; seed++) {
    const tier = Math.floor((seed - 1) / poolCount);
    const posInTier = (seed - 1) % poolCount;
    const poolIdx = tier % 2 === 0 ? posInTier : poolCount - 1 - posInTier;
    map[pools[poolIdx]].push(seed);
  }

  return map;
}

export function buildPowerPoolMap(
  teamCount: number,
  poolCount: number
): Record<string, number[]> {
  const pools = getPoolLetters(poolCount);
  const map: Record<string, number[]> = {};
  pools.forEach((p) => {
    map[p] = [];
  });
  if (pools.length === 1) {
    for (let s = 1; s <= teamCount; s++) map[pools[0]].push(s);
    return map;
  }

  const powerPoolSize = Math.ceil(teamCount / pools.length);
  for (let s = 1; s <= Math.min(powerPoolSize, teamCount); s++) {
    map[pools[0]].push(s);
  }

  const lowerPools = pools.slice(1);
  for (let s = powerPoolSize + 1; s <= teamCount; s++) {
    const idxOffset = s - powerPoolSize - 1;
    const tier = Math.floor(idxOffset / lowerPools.length);
    const posInTier = idxOffset % lowerPools.length;
    const poolIdx = tier % 2 === 0 ? posInTier : lowerPools.length - 1 - posInTier;
    map[lowerPools[poolIdx]].push(s);
  }

  return map;
}

export function getPoolAndSlotForSeed(
  seed: number,
  teamCountOrFormat: number | string = 20,
  poolCount: number = 4,
  isPowerPool: boolean = false
): { pool: PoolId; slot: string } {
  let count = 20;
  let pCount = poolCount;

  if (typeof teamCountOrFormat === 'string') {
    if (teamCountOrFormat === '16-team') {
      count = 16;
      pCount = 4;
    } else if (teamCountOrFormat === '20-team') {
      count = 20;
      pCount = 4;
    } else {
      count = Math.max(seed, 16);
    }
  } else {
    count = Math.max(seed, teamCountOrFormat);
  }

  if (isPowerPool) {
    const pMap = buildPowerPoolMap(count, pCount);
    for (const p of Object.keys(pMap)) {
      const idx = pMap[p].indexOf(seed);
      if (idx !== -1) {
        return { pool: p, slot: `${p}${idx + 1}` };
      }
    }
  }

  // Preserve classic 4-pool balanced serpentine when teamCount=16 or 20 and poolCount=4
  if (pCount === 4 && (count === 20 || count === 16)) {
    const map =
      count === 20
        ? { A: [1, 6, 11, 16, 20], B: [3, 8, 9, 14, 19], C: [2, 5, 12, 15, 18], D: [4, 7, 10, 13, 17] }
        : { A: [1, 6, 11, 16], B: [3, 8, 9, 14], C: [2, 5, 12, 15], D: [4, 7, 10, 13] };
    for (const p of ['A', 'B', 'C', 'D']) {
      const idx = map[p as keyof typeof map].indexOf(seed);
      if (idx !== -1) {
        return { pool: p, slot: `${p}${idx + 1}` };
      }
    }
  }

  const map = buildSerpentinePoolMap(count, pCount);
  for (const p of Object.keys(map)) {
    const idx = map[p].indexOf(seed);
    if (idx !== -1) {
      return { pool: p, slot: `${p}${idx + 1}` };
    }
  }

  return { pool: 'A', slot: `A${seed}` };
}
