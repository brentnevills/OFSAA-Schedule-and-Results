export type PoolId = string;

export type TournamentFormatMode =
  | 'pool_then_bracket'
  | 'pool_repool_bracket'
  | 'power_pools_bracket'
  | 'pool_placement'
  | 'bracket_only'
  | 'double_elimination'
  | 'pool_only'
  | 'round_robin_double'
  | 'custom';

export type TournamentFormat =
  | TournamentFormatMode
  | '20-team'
  | '16-team';

export interface TournamentTheme {
  presetId?: string;
  primary: string;      // Main header/surface color e.g. #0b2341
  primaryDark: string;  // Darker hover/border shade e.g. #07172b
  accent: string;       // Highlight/button/border accent e.g. #38bdf8
  accentSoft?: string;  // Tinted background e.g. #f0f9ff
}

export interface DayConfig {
  day: number;
  label: string;       // e.g. "Day 1 - Thursday"
  shortLabel: string;  // e.g. "Thu (D1)"
}

export interface RepoolSourceSlot {
  poolId: string;
  rank: number;
}

export interface RepoolDefinition {
  id: string;                 // e.g. "R-E", "R-F", "CHAMP-POOL"
  name: string;               // e.g. "Championship Re-Pool E"
  tier: 'championship' | 'consolation';
  sourceSlots: RepoolSourceSlot[];
}

export interface TournamentStructureConfig {
  formatMode: TournamentFormatMode;
  teamCount: number;
  poolCount: number;
  poolAdvanceChampCount: number;
  includeConsolationBracket: boolean;
  poolAdvanceConsolCount: number;
  repoolChampPoolCount?: number;
  repoolConsolPoolCount?: number;
  includeBronzeMatch: boolean;
  poolBestOf: 3 | 5;
  playoffBestOf: 3 | 5;
  defaultStartTime: string;
  slotMinutes: number;
  poolPlayDays: number;
  repools?: RepoolDefinition[];
}

export type PointsSystem =
  | 'match_wins'
  | 'win_pct'
  | 'fivb_3210'
  | 'standard_210'
  | 'set_bonus_pts';

export type TiebreakScope = 'in_tie' | 'in_pool' | 'in_tournament';

export type TiebreakMetricKey =
  | 'matches_ratio'
  | 'win_pct'
  | 'league_points'
  | 'set_ratio'
  | 'sets_pct'
  | 'set_diff'
  | 'point_ratio'
  | 'points_pct'
  | 'point_diff'
  | 'most_sets_won'
  | 'fewest_sets_lost'
  | 'most_points_for'
  | 'fewest_points_against'
  | 'coin_toss'
  | 'seed';

export interface TiebreakStepConfig {
  id: string;
  metric: TiebreakMetricKey;
  scope: TiebreakScope;
}

export type TiebreakCriterionKey =
  | 'h2h_matches'
  | 'h2h_set_ratio'
  | 'h2h_set_diff'
  | 'overall_set_ratio'
  | 'overall_sets_pct'
  | 'overall_set_diff'
  | 'h2h_point_ratio'
  | 'h2h_points_pct'
  | 'h2h_point_diff'
  | 'overall_point_ratio'
  | 'overall_points_pct'
  | 'overall_point_diff'
  | 'most_sets_won'
  | 'fewest_sets_lost'
  | 'most_points_for'
  | 'fewest_points_against'
  | 'coin_toss'
  | 'seed';

export interface TiebreakConfig {
  presetId?: string;
  pointsSystem: PointsSystem;
  criteriaOrder: TiebreakCriterionKey[];
  steps?: TiebreakStepConfig[];
  allowPartialResolution: boolean;
  restartOnPartial?: boolean;
  playoffSetAdvisory: boolean;
}

export interface RuleSection {
  id: string;
  heading: string;
  body: string;
}

export interface TournamentRulesConfig {
  title: string;
  subtitle: string;
  noticeBanner: string;
  sections: RuleSection[];
  externalDocUrl?: string;
  externalDocLabel?: string;
}

export interface Team {
  id: string; // e.g., "A1", "T1", etc.
  seed: number; // 1 to N
  pool: PoolId; // Pool letter or 'NONE' for bracket-only
  poolSlot: string; // "A1", "#1", etc.
  name: string; // Team display name
  schoolName: string; // Program / School / Club name
  teamNickname?: string;
  association: string; // Region / Conference / League
  logoUrl?: string;
  accentColor?: string;
  isQualified: boolean;
}

export interface SetScore {
  setNumber: number;
  team1Score: number;
  team2Score: number;
}

export type MatchStage =
  | 'pool'
  | 'repool'
  | 'tiebreaker_playoff'
  | 'bracket'
  | 'consolation_qf'
  | 'championship_qf'
  | 'consolation_sf'
  | 'championship_sf'
  | 'consolation_final'
  | 'bronze'
  | 'gold';

export type MatchStatus = 'scheduled' | 'in_progress' | 'final';

export interface MatchSourceSpec {
  type: 'pool_rank' | 'repool_rank' | 'match_winner' | 'match_loser' | 'seed' | 'bye';
  poolId?: string;
  rank?: number;
  matchId?: string;
  seed?: number;
}

export interface Match {
  id: string;
  stage: MatchStage;
  pool?: PoolId;
  matchNumber?: number | string;
  name?: string;
  day: number;
  dayLabel: string;
  time: string;
  court: string;
  team1Id: string;
  team2Id: string;
  team1Placeholder?: string;
  team2Placeholder?: string;
  sourceTeam1?: MatchSourceSpec;
  sourceTeam2?: MatchSourceSpec;
  bracketSide?: 'championship' | 'consolation';
  roundIndex?: number; // 1..N within bracket side
  roundName?: string;  // e.g., "Quarterfinals", "Semifinals", "Gold Medal Final"
  bracketSlot?: number;
  nextWinnerMatchId?: string;
  nextWinnerSlot?: 1 | 2;
  nextLoserMatchId?: string;
  nextLoserSlot?: 1 | 2;
  status: MatchStatus;
  bestOf: 1 | 3 | 5;
  challengeTargetRank?: number;
  challengeStage?: 'pool' | 'repool';
  sets: SetScore[];
  team1SetsWon?: number;
  team2SetsWon?: number;
  winnerId?: string;
  loserId?: string;
  notes?: string;
}

export interface TiebreakMathData {
  h2hMatchesPlayed?: number;
  h2hMatchesWon?: number;
  h2hMatchesLost?: number;
  h2hMatchRatio?: number;
  h2hSetsWon?: number;
  h2hSetsLost?: number;
  h2hSetRatio?: number;
  h2hSetDiff?: number;
  overallSetsWon?: number;
  overallSetsLost?: number;
  overallSetRatio?: number;
  overallSetDiff?: number;
  h2hPointsFor?: number;
  h2hPointsAgainst?: number;
  h2hPointRatio?: number;
  h2hPointDiff?: number;
  overallPointsFor?: number;
  overallPointsAgainst?: number;
  overallPointRatio?: number;
  overallPointDiff?: number;
  tournamentSetsWon?: number;
  tournamentSetsLost?: number;
  tournamentSetRatio?: number;
  tournamentPointsFor?: number;
  tournamentPointsAgainst?: number;
  tournamentPointRatio?: number;
  tournamentPointDiff?: number;
  leaguePoints?: number;
  winPct?: number;
  decidingCriterion?: string;
  decidingStatLabel?: string;
  decidingScope?: TiebreakScope;
  explanation?: string;
}

export interface PoolTiebreakerGroupReport {
  tiedTeamIds: string[];
  startRank: number;
  ruleCitation: string;
  decidingCriterion: string;
  decidingStatLabel: string;
  explanation: string;
  playoffSetRequired: boolean;
  playoffSetDetails?: string;
  teamAudits: {
    teamId: string;
    schoolName: string;
    seed: number;
    rank: number;
    reason: string;
    h2hMatchesRecord: string;
    h2hMatchRatioStr: string;
    h2hSetsRecord: string;
    h2hSetRatioStr: string;
    allSetsRecord: string;
    allSetRatioStr: string;
    h2hPointsRecord: string;
    h2hPointRatioStr: string;
    allPointsRecord: string;
    allPointRatioStr: string;
    pointDiffStr: string;
  }[];
}

export interface PoolTiebreakerReport {
  poolId: PoolId;
  hasTie: boolean;
  reports: PoolTiebreakerGroupReport[];
}

export type AdvancementStatus =
  | 'championship_qf'
  | 'consolation_qf'
  | 'champ_repool'
  | 'consol_repool'
  | 'eliminated'
  | 'pending';

export interface TeamStanding {
  teamId: string;
  team: Team;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  winPct: number;
  leaguePoints: number;
  setsWon: number;
  setsLost: number;
  setDiff: number;
  setRatio: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  pointRatio: number;
  rank: number;
  tiebreakerReason?: string;
  isTied?: boolean;
  tiebreakMath?: TiebreakMathData;
  advancementStatus: AdvancementStatus;
  clinchedRank?: number | null;
  isClinched?: boolean;
}

export interface TiebreakerAnalysis {
  tiedTeamIds: string[];
  resolved: boolean;
  explanation: string;
  tiebreakerSetRequired: boolean;
  tiebreakerSetDetails?: string;
}

export interface TournamentData {
  id: string;
  name: string;
  subtitle?: string;
  classification: string;
  gender: string;
  year: number | string;
  format: TournamentFormat;
  dates: string;
  location: string;
  venues: string[];
  mainVenue: string;
  logoUrl?: string;
  theme?: TournamentTheme;
  dayLabels?: DayConfig[];
  structureConfig?: TournamentStructureConfig;
  tiebreakConfig?: TiebreakConfig;
  rulesContent?: TournamentRulesConfig;
  teams: Team[];
  matches: Match[];
  lastUpdated: string;
  createdAt?: string;
  isSkeletonMode: boolean;
  ownerUid?: string;
  ownerEmail?: string;
  collaboratorEmails?: string[];
}

export interface TournamentSummary {
  id: string;
  name: string;
  subtitle?: string;
  format: TournamentFormat;
  dates: string;
  location: string;
  mainVenue: string;
  logoUrl?: string;
  theme?: TournamentTheme;
  teamCount: number;
  matchCount: number;
  completedMatchCount: number;
  ownerUid?: string;
  ownerEmail?: string;
  collaboratorEmails?: string[];
  lastUpdated: string;
}

