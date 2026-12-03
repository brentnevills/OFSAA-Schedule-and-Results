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
  TiebreakMetricKey,
  TiebreakScope,
  TiebreakStepConfig,
} from '../types/tournament';

export const TIEBREAK_SCOPE_META: Record<
  TiebreakScope,
  { label: string; shortLabel: string; description: string }
> = {
  in_tie: {
    label: 'Teams in Tie (Head-to-Head)',
    shortLabel: 'In Tie',
    description: 'Calculated strictly from matches played among the tied teams.',
  },
  in_pool: {
    label: 'All Teams in Pool',
    shortLabel: 'All in Pool',
    description: 'Calculated across all completed matches played inside this pool or group.',
  },
  in_tournament: {
    label: 'All Teams in Tournament',
    shortLabel: 'All in Tournament',
    description: 'Calculated across every completed match played in the entire tournament.',
  },
};

export const TIEBREAK_METRIC_META: Record<
  TiebreakMetricKey,
  {
    label: string;
    shortLabel: string;
    description: string;
    supportsScope: boolean;
    defaultScope: TiebreakScope;
  }
> = {
  matches_ratio: {
    label: 'Match Record / Win-Loss Ratio',
    shortLabel: 'Match Record',
    description: 'Matches won vs matches lost (direct head-to-head winner when 2 teams tie).',
    supportsScope: true,
    defaultScope: 'in_tie',
  },
  win_pct: {
    label: 'Match Win Percentage (MW / MP)',
    shortLabel: 'Win %',
    description: 'Percentage of completed matches won (ideal when match counts differ).',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  league_points: {
    label: 'Standings / League Points',
    shortLabel: 'League Pts',
    description: 'Total standings points earned under the active scoring system.',
    supportsScope: true,
    defaultScope: 'in_tie',
  },
  set_ratio: {
    label: 'Set Ratio (SW / SL)',
    shortLabel: 'Set Ratio',
    description: 'Ratio of sets won divided by sets lost.',
    supportsScope: true,
    defaultScope: 'in_tie',
  },
  sets_pct: {
    label: 'Set Win Percentage (SW / Total Sets)',
    shortLabel: 'Set Win %',
    description: 'Percentage of total sets won out of all sets played.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  set_diff: {
    label: 'Set Differential (SW - SL)',
    shortLabel: 'Set +/-',
    description: 'Net difference between sets won and sets lost.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  point_ratio: {
    label: 'Point Ratio (PF / PA)',
    shortLabel: 'Point Ratio',
    description: 'Ratio of rally points scored divided by rally points allowed.',
    supportsScope: true,
    defaultScope: 'in_tie',
  },
  points_pct: {
    label: 'Points Percentage (PF / (PF + PA))',
    shortLabel: 'Point %',
    description: 'USAV/NCAA standard share of total rally points scored.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  point_diff: {
    label: 'Point Differential (PF - PA)',
    shortLabel: 'Point +/-',
    description: 'Net difference between rally points scored and allowed.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  most_sets_won: {
    label: 'Most Sets Won (SW)',
    shortLabel: 'Most SW',
    description: 'Highest cumulative number of sets won.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  fewest_sets_lost: {
    label: 'Fewest Sets Lost (SL)',
    shortLabel: 'Fewest SL',
    description: 'Lowest cumulative number of sets dropped.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  most_points_for: {
    label: 'Most Points Scored (PF)',
    shortLabel: 'Most PF',
    description: 'Highest cumulative rally points scored.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  fewest_points_against: {
    label: 'Fewest Points Allowed (PA)',
    shortLabel: 'Fewest PA',
    description: 'Strongest defense measured by lowest rally points allowed.',
    supportsScope: true,
    defaultScope: 'in_pool',
  },
  coin_toss: {
    label: 'Coin Toss / Random Draw',
    shortLabel: 'Coin Draw',
    description: 'Deterministic draw tiebreak when all selected statistical steps remain level.',
    supportsScope: false,
    defaultScope: 'in_tournament',
  },
  seed: {
    label: 'Original Tournament Seed',
    shortLabel: 'Seed #',
    description: 'Higher pre-tournament seed breaks any remaining tie.',
    supportsScope: false,
    defaultScope: 'in_tournament',
  },
};

export const TIEBREAK_METRIC_ORDER: TiebreakMetricKey[] = [
  'matches_ratio',
  'win_pct',
  'league_points',
  'set_ratio',
  'sets_pct',
  'set_diff',
  'point_ratio',
  'points_pct',
  'point_diff',
  'most_sets_won',
  'fewest_sets_lost',
  'most_points_for',
  'fewest_points_against',
  'coin_toss',
  'seed',
];

export function criterionKeyToStep(key: TiebreakCriterionKey, index = 0): TiebreakStepConfig {
  const id = `step-${index + 1}-${key}`;
  switch (key) {
    case 'h2h_matches':
      return { id, metric: 'matches_ratio', scope: 'in_tie' };
    case 'h2h_set_ratio':
      return { id, metric: 'set_ratio', scope: 'in_tie' };
    case 'h2h_set_diff':
      return { id, metric: 'set_diff', scope: 'in_tie' };
    case 'overall_set_ratio':
      return { id, metric: 'set_ratio', scope: 'in_pool' };
    case 'overall_sets_pct':
      return { id, metric: 'sets_pct', scope: 'in_pool' };
    case 'overall_set_diff':
      return { id, metric: 'set_diff', scope: 'in_pool' };
    case 'h2h_point_ratio':
      return { id, metric: 'point_ratio', scope: 'in_tie' };
    case 'h2h_points_pct':
      return { id, metric: 'points_pct', scope: 'in_tie' };
    case 'h2h_point_diff':
      return { id, metric: 'point_diff', scope: 'in_tie' };
    case 'overall_point_ratio':
      return { id, metric: 'point_ratio', scope: 'in_pool' };
    case 'overall_points_pct':
      return { id, metric: 'points_pct', scope: 'in_pool' };
    case 'overall_point_diff':
      return { id, metric: 'point_diff', scope: 'in_pool' };
    case 'most_sets_won':
      return { id, metric: 'most_sets_won', scope: 'in_pool' };
    case 'fewest_sets_lost':
      return { id, metric: 'fewest_sets_lost', scope: 'in_pool' };
    case 'most_points_for':
      return { id, metric: 'most_points_for', scope: 'in_pool' };
    case 'fewest_points_against':
      return { id, metric: 'fewest_points_against', scope: 'in_pool' };
    case 'coin_toss':
      return { id, metric: 'coin_toss', scope: 'in_tournament' };
    case 'seed':
    default:
      return { id, metric: 'seed', scope: 'in_tournament' };
  }
}

export function stepToCriterionKey(step: TiebreakStepConfig): TiebreakCriterionKey {
  if (step.metric === 'coin_toss') return 'coin_toss';
  if (step.metric === 'seed') return 'seed';
  if (step.scope === 'in_tie') {
    if (step.metric === 'matches_ratio' || step.metric === 'win_pct' || step.metric === 'league_points') {
      return 'h2h_matches';
    }
    if (step.metric === 'set_ratio' || step.metric === 'sets_pct' || step.metric === 'most_sets_won' || step.metric === 'fewest_sets_lost') {
      return 'h2h_set_ratio';
    }
    if (step.metric === 'set_diff') return 'h2h_set_diff';
    if (step.metric === 'points_pct') return 'h2h_points_pct';
    if (step.metric === 'point_diff') return 'h2h_point_diff';
    return 'h2h_point_ratio';
  }
  // in_pool or in_tournament fallback key for backwards compat
  if (step.metric === 'set_ratio') return 'overall_set_ratio';
  if (step.metric === 'sets_pct') return 'overall_sets_pct';
  if (step.metric === 'set_diff') return 'overall_set_diff';
  if (step.metric === 'point_ratio') return 'overall_point_ratio';
  if (step.metric === 'points_pct') return 'overall_points_pct';
  if (step.metric === 'point_diff') return 'overall_point_diff';
  if (step.metric === 'most_sets_won') return 'most_sets_won';
  if (step.metric === 'fewest_sets_lost') return 'fewest_sets_lost';
  if (step.metric === 'most_points_for') return 'most_points_for';
  if (step.metric === 'fewest_points_against') return 'fewest_points_against';
  return 'overall_point_ratio';
}

export function normalizeTiebreakSteps(config?: TiebreakConfig): TiebreakStepConfig[] {
  if (!config) {
    return DEFAULT_TIEBREAK_CONFIG.steps
      ? DEFAULT_TIEBREAK_CONFIG.steps.map((s) => ({ ...s }))
      : DEFAULT_TIEBREAK_CONFIG.criteriaOrder.map((k, idx) => criterionKeyToStep(k, idx));
  }
  if (Array.isArray(config.steps)) {
    return config.steps.map((s, idx) => ({
      id: s.id || `step-${idx + 1}-${s.metric}-${s.scope}`,
      metric: TIEBREAK_METRIC_META[s.metric] ? s.metric : 'seed',
      scope:
        s.scope === 'in_tie' || s.scope === 'in_pool' || s.scope === 'in_tournament'
          ? s.scope
          : TIEBREAK_METRIC_META[s.metric]?.defaultScope || 'in_pool',
    }));
  }
  const order = Array.isArray(config.criteriaOrder)
    ? config.criteriaOrder
    : DEFAULT_TIEBREAK_CONFIG.criteriaOrder;
  return order.map((key, idx) => criterionKeyToStep(key, idx));
}

export function syncTiebreakConfigWithSteps(
  config: TiebreakConfig,
  steps: TiebreakStepConfig[]
): TiebreakConfig {
  return {
    ...config,
    steps: steps.map((s) => ({ ...s })),
    criteriaOrder: steps.map((s) => stepToCriterionKey(s)),
  };
}

export function formatTiebreakStepLabel(step: TiebreakStepConfig): string {
  const metricMeta = TIEBREAK_METRIC_META[step.metric] || TIEBREAK_METRIC_META.seed;
  if (!metricMeta.supportsScope) return metricMeta.label;
  const scopeMeta = TIEBREAK_SCOPE_META[step.scope] || TIEBREAK_SCOPE_META.in_pool;
  return `${metricMeta.label} (${scopeMeta.label})`;
}

export function formatTiebreakStepShortLabel(step: TiebreakStepConfig): string {
  const metricMeta = TIEBREAK_METRIC_META[step.metric] || TIEBREAK_METRIC_META.seed;
  if (!metricMeta.supportsScope) return metricMeta.shortLabel;
  const scopeMeta = TIEBREAK_SCOPE_META[step.scope] || TIEBREAK_SCOPE_META.in_pool;
  return `${metricMeta.shortLabel} (${scopeMeta.shortLabel})`;
}

export const DEFAULT_TIEBREAK_CONFIG: TiebreakConfig = {
  presetId: 'ofsaa_default',
  pointsSystem: 'match_wins',
  criteriaOrder: [
    'h2h_matches',
    'h2h_set_ratio',
    'overall_set_ratio',
    'h2h_point_ratio',
    'overall_point_ratio',
    'seed',
  ],
  steps: [
    { id: 'step-1-matches_ratio-in_tie', metric: 'matches_ratio', scope: 'in_tie' },
    { id: 'step-2-set_ratio-in_tie', metric: 'set_ratio', scope: 'in_tie' },
    { id: 'step-3-set_ratio-in_pool', metric: 'set_ratio', scope: 'in_pool' },
    { id: 'step-4-point_ratio-in_tie', metric: 'point_ratio', scope: 'in_tie' },
    { id: 'step-5-point_ratio-in_pool', metric: 'point_ratio', scope: 'in_pool' },
    { id: 'step-6-seed-in_tournament', metric: 'seed', scope: 'in_tournament' },
  ],
  allowPartialResolution: true,
  restartOnPartial: true,
  playoffSetAdvisory: true,
};

export interface TiebreakPresetDefinition {
  id: string;
  label: string;
  shortLabel: string;
  organization: string;
  summary: string;
  description: string;
  config: TiebreakConfig;
}

export const TIEBREAK_PRESETS: TiebreakPresetDefinition[] = [
  {
    id: 'ofsaa_default',
    label: 'OFSAA Default (School Championship)',
    shortLabel: 'OFSAA Default',
    organization: 'OFSAA',
    summary: 'Match Wins · H2H -> H2H Sets -> Pool Sets -> H2H Pts -> Pool Pts -> Seed',
    description:
      'Ranked by Match Wins, then Head-to-Head Match Record, Set Ratio (In Tie & All in Pool), Point Ratio (In Tie & All in Pool), and Seed fallback with 3+ team playoff set advisory.',
    config: {
      presetId: 'ofsaa_default',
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
      restartOnPartial: true,
      playoffSetAdvisory: true,
    },
  },
  {
    id: 'ova_default',
    label: 'OVA Default (Ontario Volleyball Association)',
    shortLabel: 'OVA Default',
    organization: 'OVA',
    summary: 'Match Wins · H2H -> H2H Sets -> Pool Sets -> H2H Pts -> Pool Pts -> Coin Toss',
    description:
      'Official OVA Competition Manual protocol: Match Wins primary, sequential Match/Set/Point Ratios (no H2H restart on 3+ team partial breaks), ending with Coin Toss.',
    config: {
      presetId: 'ova_default',
      pointsSystem: 'match_wins',
      criteriaOrder: [
        'h2h_matches',
        'h2h_set_ratio',
        'overall_set_ratio',
        'h2h_point_ratio',
        'overall_point_ratio',
        'coin_toss',
      ],
      allowPartialResolution: true,
      restartOnPartial: false,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'usav_junior',
    label: 'USAV / Junior National (Set % & Point %)',
    shortLabel: 'USAV / Junior',
    organization: 'USAV',
    summary: 'Match Wins · H2H -> Overall Set % -> Overall Pt % -> H2H Pt % -> Coin Toss',
    description:
      'Match Wins primary, then Head-to-Head, Overall Set Win %, Overall Points % (PF/(PF+PA)), and Coin Draw.',
    config: {
      presetId: 'usav_junior',
      pointsSystem: 'match_wins',
      criteriaOrder: [
        'h2h_matches',
        'overall_sets_pct',
        'overall_points_pct',
        'h2h_points_pct',
        'coin_toss',
      ],
      allowPartialResolution: true,
      restartOnPartial: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'fivb_3210',
    label: 'FIVB / Olympic 3-2-1-0 Points',
    shortLabel: 'FIVB 3-2-1-0',
    organization: 'FIVB',
    summary: '3-2-1-0 League Pts · H2H -> Pool Set Ratio -> Pool Pt Ratio -> H2H Sets -> Seed',
    description:
      '3 pts (2-0/3-0 win), 2 pts (2-1/3-2 win), 1 pt (loss in decider), 0 pts (sweep loss), then Set Ratio & Point Ratio.',
    config: {
      presetId: 'fivb_3210',
      pointsSystem: 'fivb_3210',
      criteriaOrder: [
        'h2h_matches',
        'overall_set_ratio',
        'overall_point_ratio',
        'h2h_set_ratio',
        'seed',
      ],
      allowPartialResolution: true,
      restartOnPartial: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'high_school_210',
    label: 'High School / Club 2-1-0 Points',
    shortLabel: 'Club 2-1-0',
    organization: 'Club / HS',
    summary: '2-1-0 League Pts · H2H -> H2H Sets -> Pool Sets -> Pool Pts -> Seed',
    description:
      '2 pts per Win, 1 pt for Deciding-Set Loss, 0 pts for Sweep Loss, then H2H, H2H Set Ratio, Overall Point Ratio.',
    config: {
      presetId: 'high_school_210',
      pointsSystem: 'standard_210',
      criteriaOrder: [
        'h2h_matches',
        'h2h_set_ratio',
        'overall_set_ratio',
        'overall_point_ratio',
        'seed',
      ],
      allowPartialResolution: true,
      restartOnPartial: true,
      playoffSetAdvisory: true,
    },
  },
  {
    id: 'set_bonus_festival',
    label: 'Set-Bonus Scoring (1/Set + 1 Win Bonus)',
    shortLabel: 'Set Bonus',
    organization: 'Festival',
    summary: '1/Set + 1 Win · H2H -> Overall Set % -> Point +/- -> Most PF -> Seed',
    description:
      'Every set counts: 1 pt per Set Won + 1 bonus pt per Match Win, then H2H, Set %, and Point Diff.',
    config: {
      presetId: 'set_bonus_festival',
      pointsSystem: 'set_bonus_pts',
      criteriaOrder: [
        'h2h_matches',
        'overall_sets_pct',
        'overall_point_diff',
        'most_points_for',
        'seed',
      ],
      allowPartialResolution: true,
      restartOnPartial: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'point_diff',
    label: 'Differential First (+/- Sets & Points)',
    shortLabel: 'Diff (+/-)',
    organization: 'Custom',
    summary: 'Match Wins · H2H -> Set +/- (In Tie & Pool) -> Point +/- -> Seed',
    description:
      'Match Wins primary, then H2H Matches, H2H Set Diff, Overall Set Diff, H2H Point Diff, Overall Point Diff, Seed.',
    config: {
      presetId: 'point_diff',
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
      restartOnPartial: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'most_sets_points',
    label: 'Offensive / Volume First (Sets Won -> Points For)',
    shortLabel: 'Volume First',
    organization: 'Custom',
    summary: 'Match Wins · H2H -> Most SW -> Fewest SL -> Most PF -> Fewest PA -> Seed',
    description:
      'Match Wins primary, then H2H, Most Sets Won, Fewest Sets Lost, Most Points Scored, Fewest Allowed.',
    config: {
      presetId: 'most_sets_points',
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
      restartOnPartial: true,
      playoffSetAdvisory: false,
    },
  },
  {
    id: 'win_pct',
    label: 'Win Percentage (Uneven Pool Sizes)',
    shortLabel: 'Win %',
    organization: 'Uneven Pools',
    summary: 'Win % · H2H -> Overall Set % -> Overall Pt % -> Seed',
    description:
      'Best when pools have unequal match counts: Win % primary, then H2H, Overall Set %, Overall Point %.',
    config: {
      presetId: 'win_pct',
      pointsSystem: 'win_pct',
      criteriaOrder: [
        'h2h_matches',
        'overall_sets_pct',
        'overall_points_pct',
        'seed',
      ],
      allowPartialResolution: true,
      restartOnPartial: true,
      playoffSetAdvisory: false,
    },
  },
];

// Populate explicit steps on every built-in preset so presets and custom builders stay aligned
for (const preset of TIEBREAK_PRESETS) {
  if (!preset.config.steps) {
    preset.config.steps = preset.config.criteriaOrder.map((k, idx) =>
      criterionKeyToStep(k, idx)
    );
  }
}

export function cloneTiebreakPresetConfig(preset: TiebreakPresetDefinition): TiebreakConfig {
  const normalizedSteps = normalizeTiebreakSteps(preset.config);
  return {
    ...preset.config,
    presetId: preset.id,
    criteriaOrder: [...preset.config.criteriaOrder],
    steps: normalizedSteps.map((s) => ({ ...s })),
  };
}

export function findMatchingTiebreakPreset(
  config?: TiebreakConfig
): TiebreakPresetDefinition | undefined {
  if (!config) return TIEBREAK_PRESETS[0];
  const currentSteps = normalizeTiebreakSteps(config);
  const currentRestart = config.restartOnPartial !== false;

  const doesPresetMatch = (preset: TiebreakPresetDefinition): boolean => {
    if (preset.config.pointsSystem !== config.pointsSystem) return false;
    const presetRestart = preset.config.restartOnPartial !== false;
    if (presetRestart !== currentRestart) return false;
    const presetSteps = normalizeTiebreakSteps(preset.config);
    if (presetSteps.length !== currentSteps.length) return false;
    return presetSteps.every(
      (ps, i) => ps.metric === currentSteps[i].metric && ps.scope === currentSteps[i].scope
    );
  };

  if (config.presetId) {
    const hinted = TIEBREAK_PRESETS.find((p) => p.id === config.presetId);
    if (hinted && doesPresetMatch(hinted)) return hinted;
  }
  return TIEBREAK_PRESETS.find(doesPresetMatch);
}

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

  const setsNeeded = match.bestOf === 1 ? 1 : match.bestOf === 3 ? 2 : 3;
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
  bestOf: 1 | 3 | 5,
  pointsSystem: PointsSystem = 'fivb_3210'
): { winnerPts: number; loserPts: number } {
  const maxWin = bestOf === 1 ? 1 : bestOf === 3 ? 2 : 3;
  const isDecider = maxWin > 1 && winnerSets === maxWin && loserSets === maxWin - 1;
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

export function computeHeadToHeadStats(
  tiedIds: string[],
  poolMatches: Match[],
  pointsSystem: PointsSystem = 'match_wins'
) {
  const tiedSet = new Set(tiedIds);
  const subsetMatches = poolMatches.filter(
    (m) => m.status === 'final' && tiedSet.has(m.team1Id) && tiedSet.has(m.team2Id)
  );

  const stats = new Map<
    string,
    {
      matchesPlayed: number;
      matchesWon: number;
      matchesLost: number;
      winPct: number;
      leaguePoints: number;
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
      matchesPlayed: 0,
      matchesWon: 0,
      matchesLost: 0,
      winPct: 0,
      leaguePoints: 0,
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
    s1.matchesPlayed++;
    s2.matchesPlayed++;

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
      const pts = awardLeaguePoints(res.team1Sets, res.team2Sets, m.bestOf || 3, pointsSystem);
      s1.leaguePoints += pts.winnerPts;
      s2.leaguePoints += pts.loserPts;
    } else if (res.winnerId === m.team2Id) {
      s2.matchesWon++;
      s1.matchesLost++;
      const pts = awardLeaguePoints(res.team2Sets, res.team1Sets, m.bestOf || 3, pointsSystem);
      s2.leaguePoints += pts.winnerPts;
      s1.leaguePoints += pts.loserPts;
    }
  }

  for (const s of stats.values()) {
    s.winPct = s.matchesPlayed > 0 ? s.matchesWon / s.matchesPlayed : 0;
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

interface ScopedStatBucket {
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  winPct: number;
  leaguePoints: number;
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

function toBucketFromStanding(st?: TeamStanding): ScopedStatBucket {
  if (!st) {
    return {
      matchesPlayed: 0,
      matchesWon: 0,
      matchesLost: 0,
      winPct: 0,
      leaguePoints: 0,
      matchRatio: 0,
      setsWon: 0,
      setsLost: 0,
      setDiff: 0,
      setRatio: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      pointRatio: 0,
    };
  }
  return {
    matchesPlayed: st.matchesPlayed,
    matchesWon: st.matchesWon,
    matchesLost: st.matchesLost,
    winPct: st.winPct,
    leaguePoints: st.leaguePoints,
    matchRatio: safeRatio(st.matchesWon, st.matchesLost),
    setsWon: st.setsWon,
    setsLost: st.setsLost,
    setDiff: st.setDiff,
    setRatio: st.setRatio,
    pointsFor: st.pointsFor,
    pointsAgainst: st.pointsAgainst,
    pointDiff: st.pointDiff,
    pointRatio: st.pointRatio,
  };
}

function getStepAccessor(
  step: TiebreakStepConfig,
  h2hStats: ReturnType<typeof computeHeadToHeadStats>['stats'],
  tournamentStats?: Map<string, TeamStanding>
) {
  const metricMeta = TIEBREAK_METRIC_META[step.metric] || TIEBREAK_METRIC_META.seed;
  const fullLabel = formatTiebreakStepLabel(step);
  const shortLabel = formatTiebreakStepShortLabel(step);

  const readBucket = (id: string, poolStanding: TeamStanding): ScopedStatBucket => {
    if (step.scope === 'in_tie') {
      return (
        h2hStats.get(id) || {
          matchesPlayed: 0,
          matchesWon: 0,
          matchesLost: 0,
          winPct: 0,
          leaguePoints: 0,
          matchRatio: 0,
          setsWon: 0,
          setsLost: 0,
          setDiff: 0,
          setRatio: 0,
          pointsFor: 0,
          pointsAgainst: 0,
          pointDiff: 0,
          pointRatio: 0,
        }
      );
    }
    if (step.scope === 'in_tournament') {
      return toBucketFromStanding(tournamentStats?.get(id) || poolStanding);
    }
    return toBucketFromStanding(poolStanding);
  };

  switch (step.metric) {
    case 'matches_ratio':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).matchRatio,
        formatVal: (val: number, id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          return `${formatRatio(val)} (${b.matchesWon}-${b.matchesLost})`;
        },
      };
    case 'win_pct':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).winPct,
        formatVal: (val: number, id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          return `${(val * 100).toFixed(1)}% (${b.matchesWon}-${b.matchesLost})`;
        },
      };
    case 'league_points':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).leaguePoints,
        formatVal: (val: number) => `${val} pts`,
      };
    case 'set_ratio':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).setRatio,
        formatVal: (val: number, id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          return `${formatRatio(val)} (${b.setsWon}-${b.setsLost})`;
        },
      };
    case 'sets_pct':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          const total = b.setsWon + b.setsLost;
          return total > 0 ? b.setsWon / total : 0;
        },
        formatVal: (val: number, id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          return `${(val * 100).toFixed(1)}% (${b.setsWon}/${b.setsWon + b.setsLost})`;
        },
      };
    case 'set_diff':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).setDiff,
        formatVal: (val: number) => (val > 0 ? `+${val}` : `${val}`),
      };
    case 'point_ratio':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).pointRatio,
        formatVal: (val: number, id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          return `${formatRatio(val)} (${b.pointsFor}/${b.pointsAgainst})`;
        },
      };
    case 'points_pct':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          const total = b.pointsFor + b.pointsAgainst;
          return total > 0 ? b.pointsFor / total : 0;
        },
        formatVal: (val: number, id: string, st: TeamStanding) => {
          const b = readBucket(id, st);
          return `${(val * 100).toFixed(1)}% (${b.pointsFor}/${b.pointsFor + b.pointsAgainst})`;
        },
      };
    case 'point_diff':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).pointDiff,
        formatVal: (val: number) => (val > 0 ? `+${val}` : `${val}`),
      };
    case 'most_sets_won':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).setsWon,
        formatVal: (val: number) => `${val} SW`,
      };
    case 'fewest_sets_lost':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => -readBucket(id, st).setsLost,
        formatVal: (_val: number, id: string, st: TeamStanding) =>
          `${readBucket(id, st).setsLost} SL`,
      };
    case 'most_points_for':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => readBucket(id, st).pointsFor,
        formatVal: (val: number) => `${val} PF`,
      };
    case 'fewest_points_against':
      return {
        step,
        name: fullLabel,
        statLabel: shortLabel,
        getValue: (id: string, st: TeamStanding) => -readBucket(id, st).pointsAgainst,
        formatVal: (_val: number, id: string, st: TeamStanding) =>
          `${readBucket(id, st).pointsAgainst} PA`,
      };
    case 'coin_toss':
      return {
        step,
        name: metricMeta.label,
        statLabel: metricMeta.shortLabel,
        getValue: (id: string) => deterministicDrawHash(id),
        formatVal: () => 'Lot Draw',
      };
    case 'seed':
    default:
      return {
        step,
        name: metricMeta.label,
        statLabel: metricMeta.shortLabel,
        getValue: (_id: string, st: TeamStanding) => -st.team.seed,
        formatVal: (_val: number, _id: string, st: TeamStanding) => `Seed #${st.team.seed}`,
      };
  }
}

function resolveTiedGroup(
  tiedGroup: TeamStanding[],
  startRank: number,
  poolMatches: Match[],
  config: TiebreakConfig,
  tournamentStats?: Map<string, TeamStanding>,
  allTournamentMatches?: Match[],
  startStepIdx = 0,
  originalH2hStats?: ReturnType<typeof computeHeadToHeadStats>['stats']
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
        : resolveTiedGroup(
            playedTeams,
            startRank,
            poolMatches,
            config,
            tournamentStats,
            allTournamentMatches,
            startStepIdx,
            originalH2hStats
          );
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
  const ptsSys = config.pointsSystem || 'match_wins';
  const { stats: computedH2hStats } = computeHeadToHeadStats(tiedIds, poolMatches, ptsSys);
  const sequentialContinue = config.restartOnPartial === false;
  const h2hStats = sequentialContinue && originalH2hStats ? originalH2hStats : computedH2hStats;

  const buildMathData = (
    s: TeamStanding,
    decidingCriterion: string,
    decidingStatLabel: string,
    decidingScope: TiebreakScope,
    explanation: string
  ): TiebreakMathData => {
    const h = h2hStats.get(s.teamId);
    const t = tournamentStats?.get(s.teamId);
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
      tournamentSetsWon: t?.setsWon ?? s.setsWon,
      tournamentSetsLost: t?.setsLost ?? s.setsLost,
      tournamentSetRatio: t?.setRatio ?? s.setRatio,
      tournamentPointsFor: t?.pointsFor ?? s.pointsFor,
      tournamentPointsAgainst: t?.pointsAgainst ?? s.pointsAgainst,
      tournamentPointRatio: t?.pointRatio ?? s.pointRatio,
      tournamentPointDiff: t?.pointDiff ?? s.pointDiff,
      leaguePoints: s.leaguePoints,
      winPct: s.winPct,
      decidingCriterion,
      decidingStatLabel,
      decidingScope,
      explanation,
    };
  };

  const steps = normalizeTiebreakSteps(config);

  for (let cIdx = startStepIdx; cIdx < steps.length; cIdx++) {
    const step = steps[cIdx];
    const accessor = getStepAccessor(step, h2hStats, tournamentStats);

    // Friendly 2-team direct match display when metric is matches_ratio/win_pct in_tie
    if (
      tiedGroup.length === 2 &&
      (!sequentialContinue || cIdx === 0) &&
      step.scope === 'in_tie' &&
      (step.metric === 'matches_ratio' || step.metric === 'win_pct')
    ) {
      const [t1, t2] = tiedGroup;
      const h2hMatches = poolMatches.filter(
        (m) =>
          m.status === 'final' &&
          ((m.team1Id === t1.teamId && m.team2Id === t2.teamId) ||
            (m.team1Id === t2.teamId && m.team2Id === t1.teamId))
      );
      if (h2hMatches.length === 1 && h2hMatches[0].winnerId) {
        const h2hMatch = h2hMatches[0];
        t1.isTied = true;
        t2.isTied = true;
        const winner = h2hMatch.winnerId === t1.teamId ? t1 : t2;
        const loser = h2hMatch.winnerId === t1.teamId ? t2 : t1;
        winner.tiebreakerReason = `${getOrdinal(startRank)} by ${accessor.statLabel}`;
        loser.tiebreakerReason = `${getOrdinal(startRank + 1)} by ${accessor.statLabel}`;
        winner.tiebreakMath = buildMathData(
          winner,
          `Step ${cIdx + 1} · ${accessor.name}`,
          accessor.statLabel,
          step.scope,
          `${winner.team.schoolName || winner.team.name} defeated ${loser.team.schoolName || loser.team.name} head-to-head.`
        );
        loser.tiebreakMath = buildMathData(
          loser,
          `Step ${cIdx + 1} · ${accessor.name}`,
          accessor.statLabel,
          step.scope,
          `Lost head-to-head match against ${winner.team.schoolName || winner.team.name}.`
        );
        return [winner, loser];
      }
    }

    const vals = tiedGroup.map((st) => {
      const val = accessor.getValue(st.teamId, st);
      return {
        st,
        val,
        raw: accessor.formatVal(val, st.teamId, st),
      };
    });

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
          item.st.tiebreakerReason = `${getOrdinal(startRank + k)} by ${accessor.statLabel}`;
          item.st.tiebreakMath = buildMathData(
            item.st,
            `Step ${cIdx + 1} · ${accessor.name}`,
            accessor.statLabel,
            step.scope,
            `${accessor.name}: ${item.raw}.`
          );
        });
        return vals.map((v) => v.st);
      }

      if (config.allowPartialResolution !== false) {
        // Group equal sub-buckets and resolve any sub-group with >=2 teams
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
            single.st.tiebreakerReason = `${getOrdinal(cursorRank)} by ${accessor.statLabel}`;
            single.st.tiebreakMath = buildMathData(
              single.st,
              `Step ${cIdx + 1} · ${accessor.name}`,
              accessor.statLabel,
              step.scope,
              `Separated on ${accessor.statLabel}: ${single.raw}.`
            );
            resolved.push(single.st);
          } else {
            const subResolved = resolveTiedGroup(
              bucket.map((b) => b.st),
              cursorRank,
              poolMatches,
              config,
              tournamentStats,
              allTournamentMatches,
              sequentialContinue ? cIdx + 1 : 0,
              sequentialContinue ? h2hStats : undefined
            );
            resolved.push(...subResolved);
          }
          cursorRank += bucket.length;
        }
        return resolved;
      }
    }
  }

  // Fallback by original seed if still equal after all selected steps (or if no steps selected)
  const fallback = [...tiedGroup].sort((a, b) => a.team.seed - b.team.seed);
  fallback.forEach((st, idx) => {
    st.isTied = true;
    const assignedRank = startRank + idx;
    st.tiebreakerReason = `${getOrdinal(assignedRank)} by Seed`;
    st.tiebreakMath = buildMathData(
      st,
      steps.length === 0 ? 'No Tiebreakers Selected · Original Seed' : 'Final Fallback · Original Seed',
      'Seed #',
      'in_tournament',
      steps.length === 0
        ? 'No tiebreaker steps selected; ordered by original tournament seed.'
        : 'All configured tiebreaker steps equal; ordered by seed.'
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
  const steps = normalizeTiebreakSteps(normalizedOpts.tiebreakConfig);
  const needsTournamentStats = steps.some((s) => s.scope === 'in_tournament');
  const tournamentStats = needsTournamentStats
    ? computeRawPoolStats(allTeams, allMatches, ptsSys)
    : undefined;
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
      normalizedOpts.tiebreakConfig,
      tournamentStats,
      allMatches
    );
    finalOrdered.push(...resolvedGroup);
    i = j;
  }

  const challengeMatches = allMatches
    .map((m, origIdx) => ({ m, origIdx }))
    .filter(
      ({ m }) =>
        m.stage === 'tiebreaker_playoff' &&
        m.pool === poolId &&
        (!m.challengeStage || m.challengeStage === normalizedOpts.stage)
    );

  const parseChallengeTimeMin = (t?: string): number => {
    if (!t) return 9999;
    const match = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!match) return 9999;
    let h = parseInt(match[1], 10);
    const mins = parseInt(match[2], 10);
    const meridiem = (match[3] || '').toUpperCase();
    if (meridiem === 'PM' && h < 12) h += 12;
    if (meridiem === 'AM' && h === 12) h = 0;
    return h * 60 + mins;
  };

  const completedChallenges = challengeMatches
    .filter(({ m }) => m.status === 'final')
    .sort((a, b) => {
      const dayDiff = (a.m.day || 1) - (b.m.day || 1);
      if (dayDiff !== 0) return dayDiff;
      const timeDiff = parseChallengeTimeMin(a.m.time) - parseChallengeTimeMin(b.m.time);
      if (timeDiff !== 0) return timeDiff;
      return a.origIdx - b.origIdx;
    });

  for (const { m: cm } of completedChallenges) {
    const calc = calculateSetsAndPoints(cm);
    const winId = cm.winnerId || calc.winnerId;
    const loseId = cm.loserId || calc.loserId;
    if (!winId || !loseId || winId === loseId) continue;

    const wIdx = finalOrdered.findIndex((s) => s.teamId === winId);
    const lIdx = finalOrdered.findIndex((s) => s.teamId === loseId);
    if (wIdx === -1 || lIdx === -1) continue;

    const winnerStanding = finalOrdered[wIdx];
    const loserStanding = finalOrdered[lIdx];

    let scoreTag = '';
    if (cm.sets && cm.sets.length === 1) {
      const s0 = cm.sets[0];
      const wPts = winId === cm.team1Id ? s0.team1Score : s0.team2Score;
      const lPts = winId === cm.team1Id ? s0.team2Score : s0.team1Score;
      scoreTag = ` (${wPts}-${lPts})`;
    } else if (calc.team1Sets + calc.team2Sets > 0) {
      const wSets = winId === cm.team1Id ? calc.team1Sets : calc.team2Sets;
      const lSets = winId === cm.team1Id ? calc.team2Sets : calc.team1Sets;
      scoreTag = ` (${wSets}-${lSets})`;
    }

    const rawTargetIdx =
      typeof cm.challengeTargetRank === 'number' && cm.challengeTargetRank >= 1
        ? cm.challengeTargetRank - 1
        : Math.min(wIdx, lIdx);
    const insertIdx = Math.max(0, Math.min(rawTargetIdx, Math.max(0, finalOrdered.length - 2)));

    const remaining = finalOrdered.filter((s) => s.teamId !== winId && s.teamId !== loseId);
    remaining.splice(insertIdx, 0, winnerStanding, loserStanding);
    finalOrdered.splice(0, finalOrdered.length, ...remaining);

    const winRank = insertIdx + 1;
    const loseRank = insertIdx + 2;
    const wSchool = winnerStanding.team.schoolName || winnerStanding.team.name;
    const lSchool = loserStanding.team.schoolName || loserStanding.team.name;

    winnerStanding.isTied = true;
    winnerStanding.tiebreakerReason = `${getOrdinal(winRank)} by 15-pt Challenge${scoreTag}`;
    winnerStanding.tiebreakMath = {
      ...(winnerStanding.tiebreakMath || {}),
      decidingCriterion: '15-Point Challenge Match',
      decidingStatLabel: '15-pt Set',
      explanation: `Won 15-pt Challenge vs ${lSchool}${scoreTag} to earn ${getOrdinal(winRank)} place.`,
    };

    loserStanding.isTied = true;
    loserStanding.tiebreakerReason = `${getOrdinal(loseRank)} by 15-pt Challenge${scoreTag}`;
    loserStanding.tiebreakMath = {
      ...(loserStanding.tiebreakMath || {}),
      decidingCriterion: '15-Point Challenge Match',
      decidingStatLabel: '15-pt Set',
      explanation: `Placed ${getOrdinal(loseRank)} after 15-pt Challenge vs ${wSchool}${scoreTag}.`,
    };
  }

  const clinching = evaluateClinchingCertainty(
    finalOrdered.map((f) => f.team),
    poolMatches,
    {
      ...normalizedOpts.advancement,
      isRepoolStage: normalizedOpts.stage === 'repool',
    }
  );

  const pendingChallenges = challengeMatches
    .map(({ m }) => m)
    .filter((m) => m.status !== 'final');

  const contestedTeamIds = new Set<string>();
  const contestedRanks = new Set<number>();
  for (const pcm of pendingChallenges) {
    if (pcm.team1Id && pcm.team1Id !== 'TBD' && pcm.team1Id !== 'BYE') {
      contestedTeamIds.add(pcm.team1Id);
    }
    if (pcm.team2Id && pcm.team2Id !== 'TBD' && pcm.team2Id !== 'BYE') {
      contestedTeamIds.add(pcm.team2Id);
    }
    if (typeof pcm.challengeTargetRank === 'number' && pcm.challengeTargetRank >= 1) {
      contestedRanks.add(pcm.challengeTargetRank);
      contestedRanks.add(pcm.challengeTargetRank + 1);
    }
  }

  finalOrdered.forEach((item, index) => {
    const rankNum = index + 1;
    item.rank = rankNum;
    const cert = clinching.get(item.teamId);
    const isBlockedByChallenge =
      contestedTeamIds.has(item.teamId) ||
      contestedRanks.has(rankNum) ||
      (pendingChallenges.length > 0 && contestedRanks.size === 0 && Boolean(item.isTied));

    if (cert && !isBlockedByChallenge) {
      item.advancementStatus = cert.advancementStatus;
      item.clinchedRank = cert.clinchedExactRank;
      item.isClinched = !cert.isPending;
    } else {
      item.advancementStatus = isBlockedByChallenge ? 'pending' : cert?.advancementStatus || 'pending';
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
  const poolChallengeMatches = allMatches.filter(
    (m) =>
      m.stage === 'tiebreaker_playoff' &&
      m.pool === poolId &&
      (!m.challengeStage || m.challengeStage === stage)
  );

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
    const hasRelevantChallenge = poolChallengeMatches.some(
      (cm) => tiedIds.includes(cm.team1Id) || tiedIds.includes(cm.team2Id)
    );
    const playoffSetRequired = Boolean(
      (tiebreakConfig.playoffSetAdvisory && count >= 3) || hasRelevantChallenge
    );
    const playoffSetDetails = playoffSetRequired
      ? hasRelevantChallenge
        ? 'A 15-point Challenge Match is linked to this tiebreaker group. Its final winner earns the higher placement rank and playoff seed automatically.'
        : 'OFSAA 3+ Team Cutoff Rule: When tied teams battle for an advancing spot, ratios determine if a team earns a bye, and a 15-point deciding challenge set determines final placement.'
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
