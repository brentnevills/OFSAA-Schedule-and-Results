import React, { useState } from 'react';
import {
  PointsSystem,
  TiebreakConfig,
  TiebreakMetricKey,
  TiebreakScope,
  TiebreakStepConfig,
} from '../types/tournament';
import {
  POINTS_SYSTEM_META,
  TIEBREAK_METRIC_META,
  TIEBREAK_METRIC_ORDER,
  TIEBREAK_PRESETS,
  TIEBREAK_SCOPE_META,
  cloneTiebreakPresetConfig,
  findMatchingTiebreakPreset,
  normalizeTiebreakSteps,
  syncTiebreakConfigWithSteps,
} from '../utils/tiebreakerEngine';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Sliders,
  Square,
  Trash2,
} from 'lucide-react';

interface TiebreakerBuilderProps {
  value: TiebreakConfig;
  onChange: (next: TiebreakConfig) => void;
  compact?: boolean;
  showPresets?: boolean;
  showPrimarySystem?: boolean;
  showAdvancedToggles?: boolean;
}

const SCOPE_OPTIONS: { key: TiebreakScope; shortLabel: string; label: string }[] = [
  { key: 'in_tie', shortLabel: 'In Tie', label: 'Teams in Tie (H2H)' },
  { key: 'in_pool', shortLabel: 'Pool', label: 'All Teams in Pool' },
  { key: 'in_tournament', shortLabel: 'Tournament', label: 'All Teams in Tournament' },
];

const FEATURED_PRESET_IDS = ['ofsaa_default', 'ova_default'] as const;

function makeStepId(metric: TiebreakMetricKey, scope: TiebreakScope): string {
  return `step-${metric}-${scope}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const TiebreakerBuilder: React.FC<TiebreakerBuilderProps> = ({
  value,
  onChange,
  compact = false,
  showPresets = true,
  showPrimarySystem = true,
  showAdvancedToggles = true,
}) => {
  const steps = normalizeTiebreakSteps(value);
  const matchedPreset = findMatchingTiebreakPreset(value);
  const primaryMeta = POINTS_SYSTEM_META[value.pointsSystem] || POINTS_SYSTEM_META.match_wins;

  // When presets are hidden (e.g. inside DesignPage's Customize drawer), open the editor immediately.
  const [isCustomizing, setIsCustomizing] = useState<boolean>(!showPresets || !matchedPreset);
  const [showMetricCatalog, setShowMetricCatalog] = useState<boolean>(false);

  const [newMetric, setNewMetric] = useState<TiebreakMetricKey>('point_diff');
  const [newScope, setNewScope] = useState<TiebreakScope>('in_pool');

  const featuredPresets = FEATURED_PRESET_IDS.map((id) =>
    TIEBREAK_PRESETS.find((p) => p.id === id)
  ).filter((p): p is NonNullable<typeof p> => Boolean(p));

  const otherPresets = TIEBREAK_PRESETS.filter(
    (p) => !FEATURED_PRESET_IDS.includes(p.id as (typeof FEATURED_PRESET_IDS)[number])
  );

  const commitConfig = (next: TiebreakConfig) => {
    const detected = findMatchingTiebreakPreset(next);
    onChange({
      ...next,
      presetId: detected ? detected.id : undefined,
    });
  };

  const commitSteps = (nextSteps: TiebreakStepConfig[]) => {
    commitConfig(syncTiebreakConfigWithSteps(value, nextSteps));
  };

  const handleSelectPreset = (presetId: string) => {
    const found = TIEBREAK_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    onChange(cloneTiebreakPresetConfig(found));
  };

  const handleMoveStep = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= steps.length || fromIdx === toIdx) return;
    const copy = [...steps];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    commitSteps(copy);
  };

  const handleChangeStepScope = (idx: number, nextScope: TiebreakScope) => {
    const copy = steps.map((s, i) => (i === idx ? { ...s, scope: nextScope } : s));
    commitSteps(copy);
  };

  const handleRemoveStep = (idx: number) => {
    const copy = steps.filter((_, i) => i !== idx);
    commitSteps(copy);
  };

  const handleAddSelectedStep = () => {
    const meta = TIEBREAK_METRIC_META[newMetric];
    const effectiveScope: TiebreakScope = meta.supportsScope ? newScope : 'in_tournament';
    const exists = steps.some((s) => s.metric === newMetric && s.scope === effectiveScope);
    if (exists) return;
    commitSteps([
      ...steps,
      { id: makeStepId(newMetric, effectiveScope), metric: newMetric, scope: effectiveScope },
    ]);
  };

  const handleToggleMetricSelected = (metric: TiebreakMetricKey) => {
    const hasAny = steps.some((s) => s.metric === metric);
    if (hasAny) {
      commitSteps(steps.filter((s) => s.metric !== metric));
    } else {
      const meta = TIEBREAK_METRIC_META[metric];
      const scope: TiebreakScope = meta.supportsScope ? meta.defaultScope : 'in_tournament';
      commitSteps([...steps, { id: makeStepId(metric, scope), metric, scope }]);
    }
  };

  const newMetricMeta = TIEBREAK_METRIC_META[newMetric];
  const effectiveNewScope: TiebreakScope = newMetricMeta.supportsScope
    ? newScope
    : 'in_tournament';
  const isDuplicateNewStep = steps.some(
    (s) => s.metric === newMetric && s.scope === effectiveNewScope
  );

  const sequentialNonRestart = value.restartOnPartial === false;

  return (
    <div className="space-y-5">
      {/* Step 1: Featured Official Defaults (OFSAA & OVA) + Other Presets */}
      {showPresets && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-900">
                1. Choose a Standard Protocol
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Start with official OFSAA or OVA defaults, or pick another federation preset.
              </p>
            </div>
            {!matchedPreset && (
              <span className="text-xs font-semibold text-sky-700">
                Custom Rule Sequence Active
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {featuredPresets.map((preset) => {
              const isActive = matchedPreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                    isActive
                      ? 'bg-t-accent-soft border-t-primary ring-1 ring-t-primary text-slate-900'
                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-t-primary">
                        {preset.shortLabel}
                      </span>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-t-primary">
                          <Check className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-400">
                          {preset.organization}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-600 leading-relaxed">
                      {preset.id === 'ofsaa_default'
                        ? 'H2H -> Sets -> Points -> Seed fallback, restarts H2H on partial ties, includes 3-way playoff set advisory.'
                        : 'H2H -> Sets -> Points -> Coin Toss fallback, continues sequentially down list without restarting H2H.'}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 text-[11px] font-mono text-slate-500 truncate">
                    {preset.summary}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Other League / Scoring Presets Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
            <label
              htmlFor="other-tiebreak-preset"
              className="text-xs font-semibold text-slate-600 whitespace-nowrap shrink-0"
            >
              Other Formats:
            </label>
            <select
              id="other-tiebreak-preset"
              value={matchedPreset?.id || 'custom'}
              onChange={(e) => {
                if (e.target.value !== 'custom') {
                  handleSelectPreset(e.target.value);
                }
              }}
              className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <optgroup label="Official Ontario Defaults">
                {featuredPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Alternative Scoring & Tiebreak Formats">
                {otherPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
              {!matchedPreset && (
                <option value="custom">Custom Sequence ({steps.length} steps)</option>
              )}
            </select>
          </div>
        </div>
      )}

      {/* Step 2: Plain-Language Rule Preview ("How Ties Are Broken Right Now") */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-slate-900">
              {showPresets ? '2. How Ties Are Broken' : 'Current Tiebreaker Order'}
              {matchedPreset ? ` · ${matchedPreset.shortLabel}` : ' · Custom Rules'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Standings rank by <strong className="text-slate-700">{primaryMeta.label}</strong>
              <span aria-hidden="true"> · </span>
              <span>
                {sequentialNonRestart
                  ? 'Sequential continuation (OVA)'
                  : 'Re-evaluates remaining ties from Step 1 (OFSAA)'}
              </span>
            </div>
          </div>

          {showPresets && (
            <button
              type="button"
              onClick={() => setIsCustomizing((prev) => !prev)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{isCustomizing ? 'Done Customizing' : 'Customize Rules'}</span>
            </button>
          )}
        </div>

        {/* Clean Read-Only Ordered Summary (shown cleanly when not customizing, or in compact summary) */}
        {!isCustomizing ? (
          <div className="divide-y divide-slate-100">
            {steps.length === 0 ? (
              <div className="p-4 text-xs text-slate-500">
                No tiebreaker steps active. Tied teams will fall back to original tournament seed.
              </div>
            ) : (
              steps.map((step, idx) => {
                const meta = TIEBREAK_METRIC_META[step.metric] || TIEBREAK_METRIC_META.seed;
                const scopeMeta = TIEBREAK_SCOPE_META[step.scope];
                return (
                  <div
                    key={`${step.id}-${idx}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono tabular-nums font-bold text-slate-400 w-5 shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="font-semibold text-slate-900 truncate">{meta.label}</span>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                      {meta.supportsScope ? scopeMeta.label : 'Pre-Tournament Fallback'}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* Interactive Customizer */
          <div className="p-4 space-y-5">
            {/* Primary Ranking Metric */}
            {showPrimarySystem && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800">
                    Primary Standings Metric
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleSelectPreset('ofsaa_default')}
                      className="text-xs font-semibold text-sky-700 hover:underline inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset to OFSAA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectPreset('ova_default')}
                      className="text-xs font-semibold text-sky-700 hover:underline"
                    >
                      Reset to OVA
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {(Object.keys(POINTS_SYSTEM_META) as PointsSystem[]).map((sysKey) => {
                    const meta = POINTS_SYSTEM_META[sysKey];
                    const active = value.pointsSystem === sysKey;
                    return (
                      <button
                        key={sysKey}
                        type="button"
                        title={meta.description}
                        onClick={() => commitConfig({ ...value, pointsSystem: sysKey })}
                        className={`px-3 py-2 rounded-lg border text-left text-xs font-bold transition-colors ${
                          active
                            ? 'bg-t-primary text-t-primary-fg border-t-primary'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500">{primaryMeta.description}</p>
              </div>
            )}

            {/* Active Ranked Steps List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Priority Sequence ({steps.length} {steps.length === 1 ? 'Step' : 'Steps'})
                </span>
                {steps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => commitSteps([])}
                    className="text-xs font-semibold text-slate-500 hover:text-rose-700 underline"
                  >
                    Clear All Steps
                  </button>
                )}
              </div>

              {steps.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 text-center">
                  No tiebreaker steps selected. Add a step below or reset to OFSAA / OVA Default.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 bg-white">
                  {steps.map((step, idx) => {
                    const meta = TIEBREAK_METRIC_META[step.metric] || TIEBREAK_METRIC_META.seed;
                    return (
                      <div
                        key={step.id}
                        className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <select
                            aria-label={`Priority rank for ${meta.label}`}
                            value={idx}
                            onChange={(e) => handleMoveStep(idx, Number(e.target.value))}
                            className="bg-slate-100 text-slate-900 font-mono tabular-nums font-bold text-xs rounded-md px-2 py-1 border border-slate-300 cursor-pointer shrink-0"
                          >
                            {steps.map((_, rankIdx) => (
                              <option key={rankIdx} value={rankIdx}>
                                #{rankIdx + 1}
                              </option>
                            ))}
                          </select>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 truncate">{meta.label}</div>
                            {!compact && (
                              <div className="text-[11px] text-slate-500 truncate">
                                {meta.supportsScope
                                  ? TIEBREAK_SCOPE_META[step.scope]?.description
                                  : meta.description}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 pl-9 sm:pl-0 shrink-0">
                          {meta.supportsScope ? (
                            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 gap-0.5">
                              {SCOPE_OPTIONS.map((opt) => {
                                const active = step.scope === opt.key;
                                return (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => handleChangeStepScope(idx, opt.key)}
                                    title={opt.label}
                                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                      active
                                        ? 'bg-t-primary text-t-primary-fg'
                                        : 'text-slate-600 hover:bg-slate-200/70'
                                    }`}
                                  >
                                    {opt.shortLabel}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-medium px-1">
                              Fallback
                            </span>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveStep(idx, idx - 1)}
                              className="p-1.5 rounded-md border border-slate-200 bg-white disabled:opacity-30 hover:bg-slate-100"
                              title="Move higher priority"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === steps.length - 1}
                              onClick={() => handleMoveStep(idx, idx + 1)}
                              className="p-1.5 rounded-md border border-slate-200 bg-white disabled:opacity-30 hover:bg-slate-100"
                              title="Move lower priority"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveStep(idx)}
                              className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50"
                              title="Remove step"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Clean Single-Row Add Step Control + Optional Full Metric Browser */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Add Tiebreaker Step</span>
                <button
                  type="button"
                  onClick={() => setShowMetricCatalog((v) => !v)}
                  className="text-xs font-semibold text-sky-700 hover:underline inline-flex items-center gap-1"
                >
                  <span>
                    {showMetricCatalog ? 'Hide Full Metric Checklist' : 'Browse All 15 Metrics'}
                  </span>
                  {showMetricCatalog ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  aria-label="Select tiebreaker metric to add"
                  value={newMetric}
                  onChange={(e) => {
                    const m = e.target.value as TiebreakMetricKey;
                    setNewMetric(m);
                    setNewScope(TIEBREAK_METRIC_META[m].defaultScope);
                  }}
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  {TIEBREAK_METRIC_ORDER.map((metric) => (
                    <option key={metric} value={metric}>
                      {TIEBREAK_METRIC_META[metric].label}
                    </option>
                  ))}
                </select>

                {newMetricMeta.supportsScope && (
                  <select
                    aria-label="Select tiebreaker scope to add"
                    value={newScope}
                    onChange={(e) => setNewScope(e.target.value as TiebreakScope)}
                    className="sm:w-52 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    {SCOPE_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  disabled={isDuplicateNewStep}
                  onClick={handleAddSelectedStep}
                  className="px-4 py-2 rounded-lg bg-t-primary text-t-primary-fg text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isDuplicateNewStep ? 'Already Added' : 'Add Step'}</span>
                </button>
              </div>

              {showMetricCatalog && (
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-64 overflow-y-auto bg-slate-50/60">
                  {TIEBREAK_METRIC_ORDER.map((metric) => {
                    const meta = TIEBREAK_METRIC_META[metric];
                    const activeForMetric = steps
                      .map((s, idx) => ({ step: s, rank: idx + 1 }))
                      .filter((item) => item.step.metric === metric);
                    const isSelected = activeForMetric.length > 0;
                    return (
                      <button
                        key={metric}
                        type="button"
                        onClick={() => handleToggleMetricSelected(metric)}
                        className="w-full px-3 py-2 flex items-start gap-2.5 text-left text-xs hover:bg-white transition-colors"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-t-primary shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-slate-800">{meta.label}</div>
                          <div className="text-[11px] text-slate-500">{meta.description}</div>
                        </div>
                        {isSelected && (
                          <span className="text-[11px] font-mono tabular-nums font-bold text-t-primary shrink-0">
                            {activeForMetric.map((a) => `#${a.rank}`).join(', ')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step D: Multi-Way Tie Behavior & Advisories */}
            {showAdvancedToggles && (
              <div className="pt-3 border-t border-slate-200 space-y-3 text-xs">
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">
                    When 3+ Teams Tie and One Team Separates Early:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        commitConfig({
                          ...value,
                          allowPartialResolution: true,
                          restartOnPartial: true,
                        })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        value.restartOnPartial !== false
                          ? 'bg-t-accent-soft border-t-primary text-slate-900 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="font-bold">Re-start from Step 1 (OFSAA / USAV)</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Re-checks remaining tied teams starting back at Head-to-Head.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        commitConfig({
                          ...value,
                          allowPartialResolution: true,
                          restartOnPartial: false,
                        })
                      }
                      className={`p-2.5 rounded-lg border text-left transition-colors ${
                        value.restartOnPartial === false
                          ? 'bg-t-accent-soft border-t-primary text-slate-900 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="font-bold">Continue Sequentially (OVA)</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Continues down the list using original tie stats without restarting.
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={value.allowPartialResolution}
                      onChange={(e) =>
                        commitConfig({ ...value, allowPartialResolution: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    <span>Allow multi-way partial separation</span>
                  </label>

                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={value.playoffSetAdvisory}
                      onChange={(e) =>
                        commitConfig({ ...value, playoffSetAdvisory: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    <span>Show 3+ team tiebreaker playoff set advisory (OFSAA)</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
