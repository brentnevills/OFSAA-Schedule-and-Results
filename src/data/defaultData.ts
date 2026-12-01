import {
  DayConfig,
  Match,
  Team,
  TournamentData,
  TournamentFormat,
  TournamentRulesConfig,
  TournamentStructureConfig,
} from '../types/tournament';
import { DEFAULT_TIEBREAK_CONFIG, getPoolLetters } from '../utils/tiebreakerEngine';
import { DEFAULT_TOURNAMENT_THEME } from '../utils/themeUtils';
import {
  DEFAULT_ASSOCIATIONS,
  DEFAULT_DAY_LABELS,
  DEFAULT_VENUES,
  TEAM_COLOR_PALETTES,
  generateMatchesForConfig,
  generateTeamsForConfig,
} from '../utils/tournamentGenerator';

export {
  DEFAULT_ASSOCIATIONS,
  DEFAULT_DAY_LABELS,
  DEFAULT_VENUES,
  TEAM_COLOR_PALETTES,
};

export const DEFAULT_STRUCTURE_CONFIG: TournamentStructureConfig = {
  formatMode: 'pool_then_bracket',
  teamCount: 16,
  poolCount: 4,
  poolAdvanceChampCount: 2,
  includeConsolationBracket: true,
  poolAdvanceConsolCount: 2,
  repoolChampPoolCount: 2,
  repoolConsolPoolCount: 1,
  includeBronzeMatch: true,
  poolBestOf: 3,
  playoffBestOf: 5,
  defaultStartTime: '9:00 AM',
  slotMinutes: 90,
  poolPlayDays: 2,
};

export const DEFAULT_RULES_CONTENT: TournamentRulesConfig = {
  title: 'Tournament Rules & Regulations',
  subtitle: 'Official Match Format, Tiebreaker & Event Guidelines',
  noticeBanner:
    'Standings, ratios, and advancement badges are updated live for teams and spectators. In the event of any discrepancy between online displays and the official convenor score table at the host venue, the official score table records prevail.',
  sections: [
    {
      id: 'sec-format',
      heading: '1. Tournament Format & Match Scoring',
      body: 'Pool play matches are best 2 of 3 sets (first two sets to 25 points, deciding 3rd set to 15 points, win by 2 with no cap unless modified by the convenor). Playoff bracket matches are best 3 of 5 sets (sets 1–4 to 25, deciding 5th set to 15, win by 2).',
    },
    {
      id: 'sec-warmup',
      heading: '2. Warmup & Court Timing',
      body: 'Teams are guaranteed a minimum 10-minute court warmup (4-4 shared hitting & serving) prior to their first match of the day, and a 5-minute protocol for subsequent matches on schedule. Courts run ahead of schedule only if both coaches and the referee agree.',
    },
    {
      id: 'sec-conduct',
      heading: '3. Rosters, Substitutions & Fair Play',
      body: 'Standard association substitution rules apply (12 substitutions per set, unlimited libero replacements where designated). All athletes, coaches, and spectators must uphold exemplary sportsmanship toward officials, scorekeepers, and visiting programs.',
    },
    {
      id: 'sec-protests',
      heading: '4. Inquiries & Official Convenor Table',
      body: 'Any scoring or tiebreaker questions must be raised with the Tournament Convenor prior to the start of the next affected playoff match. Match results become final once signed by both team captains/coaches and the head referee.',
    },
  ],
  externalDocUrl: '',
  externalDocLabel: 'View External Rules Document',
};

export function assignDefaultCourts(matches: Match[], venues: string[] = DEFAULT_VENUES): Match[] {
  const courts = venues.length > 0 ? venues : DEFAULT_VENUES;
  const fallbackCourt = courts[0] || 'Court 1';
  const timeSlotCounts: Record<string, number> = {};

  return matches.map((m) => {
    if (m.time === 'BYE') {
      return { ...m, court: 'Auto Advance' };
    }
    const slotKey = `${m.day}-${m.time}`;
    const slotIndex = timeSlotCounts[slotKey] || 0;
    timeSlotCounts[slotKey] = slotIndex + 1;
    return {
      ...m,
      court: courts[slotIndex % courts.length] || fallbackCourt,
    };
  });
}

export function getStructureForFormat(format: TournamentFormat = 'pool_then_bracket'): TournamentStructureConfig {
  if (format === '20-team') {
    return { ...DEFAULT_STRUCTURE_CONFIG, formatMode: 'pool_then_bracket', teamCount: 20, poolCount: 4 };
  }
  if (format === '16-team') {
    return { ...DEFAULT_STRUCTURE_CONFIG, formatMode: 'pool_then_bracket', teamCount: 16, poolCount: 4 };
  }
  if (format === 'bracket_only') {
    return {
      ...DEFAULT_STRUCTURE_CONFIG,
      formatMode: 'bracket_only',
      teamCount: 16,
      poolCount: 1,
      includeConsolationBracket: true,
    };
  }
  if (format === 'double_elimination') {
    return {
      ...DEFAULT_STRUCTURE_CONFIG,
      formatMode: 'double_elimination',
      teamCount: 8,
      poolCount: 1,
      includeConsolationBracket: true,
      includeBronzeMatch: false,
      poolPlayDays: 2,
    };
  }
  if (format === 'pool_only') {
    return {
      ...DEFAULT_STRUCTURE_CONFIG,
      formatMode: 'pool_only',
      teamCount: 12,
      poolCount: 2,
      includeConsolationBracket: false,
      includeBronzeMatch: false,
    };
  }
  if (format === 'round_robin_double') {
    return {
      ...DEFAULT_STRUCTURE_CONFIG,
      formatMode: 'round_robin_double',
      teamCount: 6,
      poolCount: 1,
      includeConsolationBracket: false,
      includeBronzeMatch: false,
      poolPlayDays: 2,
    };
  }
  if (format === 'power_pools_bracket') {
    return {
      ...DEFAULT_STRUCTURE_CONFIG,
      formatMode: 'power_pools_bracket',
      teamCount: 12,
      poolCount: 3,
      poolAdvanceChampCount: 2,
      includeConsolationBracket: true,
      poolAdvanceConsolCount: 2,
      includeBronzeMatch: true,
      poolPlayDays: 1,
    };
  }
  if (format === 'pool_placement') {
    return {
      ...DEFAULT_STRUCTURE_CONFIG,
      formatMode: 'pool_placement',
      teamCount: 16,
      poolCount: 4,
      poolAdvanceChampCount: 2,
      includeConsolationBracket: true,
      poolAdvanceConsolCount: 2,
      includeBronzeMatch: true,
      poolPlayDays: 1,
    };
  }
  if (format === 'pool_repool_bracket') {
    return {
      ...DEFAULT_STRUCTURE_CONFIG,
      formatMode: 'pool_repool_bracket',
      teamCount: 16,
      poolCount: 4,
      poolAdvanceChampCount: 2,
      includeConsolationBracket: true,
      poolAdvanceConsolCount: 2,
      repoolChampPoolCount: 2,
      repoolConsolPoolCount: 1,
      includeBronzeMatch: true,
      poolPlayDays: 1,
    };
  }
  return { ...DEFAULT_STRUCTURE_CONFIG };
}

export function createTournamentFromConfig(
  structureConfig: TournamentStructureConfig,
  overrides: Partial<TournamentData> = {},
  existingTeams?: Team[],
  preserveExistingTeams = false
): TournamentData {
  const venues =
    overrides.venues && overrides.venues.length > 0 ? overrides.venues : [...DEFAULT_VENUES];
  const dayLabels: DayConfig[] =
    overrides.dayLabels && overrides.dayLabels.length > 0
      ? overrides.dayLabels
      : [...DEFAULT_DAY_LABELS];

  const teams = generateTeamsForConfig(structureConfig, existingTeams, preserveExistingTeams);
  const { matches, repools } = generateMatchesForConfig(structureConfig, teams, venues, dayLabels);

  const normalizedStructure: TournamentStructureConfig = {
    ...structureConfig,
    repools: repools.length > 0 ? repools : undefined,
  };

  return {
    id: overrides.id || 'championship-2026',
    name: overrides.name || '2026 Invitational Volleyball Championship',
    subtitle: overrides.subtitle ?? 'Varsity Division · Live Schedule & Results',
    classification: overrides.classification || 'Varsity',
    gender: overrides.gender || 'Open',
    year: overrides.year || 2026,
    format: normalizedStructure.formatMode,
    dates: overrides.dates || 'Tournament Weekend · November 2026',
    location: overrides.location || 'Host City',
    venues,
    mainVenue: overrides.mainVenue || 'Host Athletics Complex',
    logoUrl: overrides.logoUrl || '',
    theme: overrides.theme || { ...DEFAULT_TOURNAMENT_THEME },
    dayLabels,
    structureConfig: normalizedStructure,
    tiebreakConfig: overrides.tiebreakConfig || { ...DEFAULT_TIEBREAK_CONFIG },
    rulesContent: overrides.rulesContent || { ...DEFAULT_RULES_CONTENT },
    teams,
    matches,
    lastUpdated: new Date().toISOString(),
    isSkeletonMode: overrides.isSkeletonMode ?? !preserveExistingTeams,
  };
}

export function createSkeletonTournament(format: TournamentFormat = 'pool_then_bracket'): TournamentData {
  const config = getStructureForFormat(format);
  return createTournamentFromConfig(config, { isSkeletonMode: true });
}

const SAMPLE_TEAMS_POOL = [
  { school: 'Northview Collegiate', name: 'Falcons', assoc: 'North Division', color: '#0b2341' },
  { school: 'Lakeside Secondary', name: 'Storm', assoc: 'Coastal Athletic', color: '#166534' },
  { school: 'Crestwood Prep', name: 'Colts', assoc: 'Metro Region', color: '#991b1b' },
  { school: 'Riverdale High', name: 'Tigers', assoc: 'Valley League', color: '#ea580c' },
  { school: 'Central Catholic HS', name: 'Knights', assoc: 'Central League', color: '#581c87' },
  { school: 'Oakridge HS', name: 'Hawks', assoc: 'East Conference', color: '#dc2626' },
  { school: 'Westmount SS', name: 'Lions', assoc: 'West Conference', color: '#0284c7' },
  { school: 'Kingston Collegiate', name: 'Blues', assoc: 'East Conference', color: '#1d4ed8' },
  { school: 'Bayview Academy', name: 'Warriors', assoc: 'South Division', color: '#4338ca' },
  { school: 'Greenfield CI', name: 'Gryphons', assoc: 'North Division', color: '#059669' },
  { school: 'Summit Ridge SS', name: 'Raiders', assoc: 'Valley League', color: '#6d28d9' },
  { school: 'St. Clair College HS', name: 'Saints', assoc: 'South Division', color: '#0f766e' },
  { school: 'Pinecrest Composite', name: 'Vikings', assoc: 'North Division', color: '#b45309' },
  { school: 'Harborview HS', name: 'Mariners', assoc: 'Coastal Athletic', color: '#2563eb' },
  { school: 'Meadowvale CI', name: 'Wolves', assoc: 'West Conference', color: '#0369a1' },
  { school: 'Maple Grove HS', name: 'Eagles', assoc: 'Metro Region', color: '#c2410c' },
  { school: 'Brookside HS', name: 'Bulldogs', assoc: 'Central League', color: '#475569' },
  { school: 'Eastview SS', name: 'Wildcats', assoc: 'East Conference', color: '#15803d' },
  { school: 'Heritage Prep', name: 'Royals', assoc: 'Independent', color: '#9333ea' },
  { school: 'Westgate Collegiate', name: 'Panthers', assoc: 'West Conference', color: '#d97706' },
  { school: 'Highland Park HS', name: 'Bears', assoc: 'North Division', color: '#1e3a8a' },
  { school: 'Cedar Valley SS', name: 'Timberwolves', assoc: 'Valley League', color: '#047857' },
  { school: 'Silver Creek HS', name: 'Lightning', assoc: 'South Division', color: '#be123c' },
  { school: 'Grandview Prep', name: 'Titans', assoc: 'Metro Region', color: '#334155' },
];

export function createDemoTournament(
  format: TournamentFormat = 'pool_then_bracket',
  customConfig?: TournamentStructureConfig,
  overrides: Partial<TournamentData> = {}
): TournamentData {
  const config = customConfig || getStructureForFormat(format);
  const data = createTournamentFromConfig(config, { ...overrides, isSkeletonMode: false });

  data.teams = data.teams.map((t) => {
    const sample = SAMPLE_TEAMS_POOL[(t.seed - 1) % SAMPLE_TEAMS_POOL.length];
    const suffix = t.seed > SAMPLE_TEAMS_POOL.length ? ` ${t.seed}` : '';
    return {
      ...t,
      schoolName: `${sample.school}${suffix}`,
      teamNickname: sample.name,
      name: `${sample.school}${suffix} ${sample.name}`,
      association: sample.assoc,
      logoUrl: '',
      accentColor: sample.color,
      isQualified: true,
    };
  });

  // For demo clarity, keep pool count helper referenced cleanly
  getPoolLetters(config.poolCount);
  return data;
}

