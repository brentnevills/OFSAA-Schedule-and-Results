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
  normalizeTiebreakSteps,
  syncTiebreakConfigWithSteps,
} from '../utils/tiebreakerEngine';
import { ArrowDown, ArrowUp, CheckSquare, Plus, Square, Trash2 } from 'lucide-react';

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
  { key: 'in_pool', shortLabel: 'All in Pool', label: 'All Teams in Pool' },
  { key: 'in_tournament', shortLabel: 'All in Tournament', label: 'All Teams in Tournament' },
];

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

  const [pendingScopes, setPendingScopes] = useState<Partial<Record<TiebreakMetricKey, TiebreakScope>>>(
    {}
  );

  const getPendingScope = (metric: TiebreakMetricKey): TiebreakScope => {
    const meta = TIEBREAK_METRIC_META[metric];
    if (!meta.supportsScope) return 'in_tournament';
    if (pendingScopes[metric]) return pendingScopes[metric]!;
    // Pick first unused scope if the metric already has some steps active
    const usedScopes = new Set(steps.filter((s) => s.metric === metric).map((s) => s.scope));
    if (!usedScopes.has(meta.defaultScope)) return meta.defaultScope;
    const unused = (['in_tie', 'in_pool', 'in_tournament'] as TiebreakScope[]).find(
      (sc) => !usedScopes.has(sc)
    );
    return unused || meta.defaultScope;
  };

  const commitSteps = (nextSteps: TiebreakStepConfig[]) => {
    onChange(syncTiebreakConfigWithSteps(value, nextSteps));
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

  const handleToggleMetricSelected = (metric: TiebreakMetricKey) => {
    const hasAny = steps.some((s) => s.metric === metric);
    if (hasAny) {
      commitSteps(steps.filter((s) => s.metric !== metric));
    } else {
      const scope = getPendingScope(metric);
      commitSteps([...steps, { id: makeStepId(metric, scope), metric, scope }]);
    }
  };

  const handleAddMetricScopeStep = (metric: TiebreakMetricKey, scope: TiebreakScope) => {
    const existsExact = steps.some((s) => s.metric === metric && s.scope === scope);
    if (existsExact) return;
    commitSteps([...steps, { id: makeStepId(metric, scope), metric, scope }]);
  };

  const handleClearAll = () => {
    commitSteps([]);
  };

  const stepsEqual = (a: TiebreakStepConfig[], b: TiebreakStepConfig[]) =>
    a.length === b.length && a.every((s, i) => s.metric === b[i].metric && s.scope === b[i].scope);

  return (
    <div className="space-y-4">
      {/* Quick Tiebreaker Presets */}
      {showPresets && (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-700">Quick Tiebreaker Presets</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {TIEBREAK_PRESETS.map((preset) => {
              const presetSteps = normalizeTiebreakSteps(preset.config);
              const isMatch =
                value.pointsSystem === preset.config.pointsSystem && stepsEqual(steps, presetSteps);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...preset.config,
                      criteriaOrder: [...preset.config.criteriaOrder],
                      steps: presetSteps.map((s) => ({ ...s })),
                    })
                  }
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    isMatch
                      ? 'bg-t-accent-soft border-t-accent text-t-primary ring-1 ring-t-accent/50'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="font-black text-xs">{preset.label}</div>
                  {!compact && (
                    <div className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                      {preset.description}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary Ranking Metric */}
      {showPrimarySystem && (
        <div className="text-xs space-y-1.5">
          <label className="font-bold text-slate-700 block">Primary Standings Ranking Metric</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(Object.keys(POINTS_SYSTEM_META) as PointsSystem[]).map((sysKey) => {
              const meta = POINTS_SYSTEM_META[sysKey];
              return (
                <button
                  key={sysKey}
                  type="button"
                  title={meta.description}
                  onClick={() => onChange({ ...value, pointsSystem: sysKey })}
                  className={`p-2 rounded-lg border text-left transition-colors ${
                    value.pointsSystem === sysKey
                      ? 'bg-t-primary text-t-primary-fg border-t-primary'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-extrabold text-[11px]">{meta.label}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Ranked Priority Sequence */}
      <div className="space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-bold text-slate-800">
              Ranked Tiebreaker Priority ({steps.length} {steps.length === 1 ? 'Step' : 'Steps'} Selected)
            </div>
            <p className="text-[11px] text-slate-500">
              Evaluated from Rank #1 downward. Each step can evaluate Teams in Tie, All Teams in Pool, or All Teams in Tournament.
            </p>
          </div>
          {steps.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[11px] font-bold text-slate-500 hover:text-rose-700 underline shrink-0"
            >
              Unselect All
            </button>
          )}
        </div>

        {steps.length === 0 ? (
          <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-500 text-xs text-center">
            No tiebreaker steps selected. Select criteria below to rank them in priority order (ties will otherwise fall back to original seed).
          </div>
        ) : (
          <div className="space-y-2">
            {steps.map((step, idx) => {
              const meta = TIEBREAK_METRIC_META[step.metric] || TIEBREAK_METRIC_META.seed;
              return (
                <div
                  key={step.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <select
                        aria-label={`Priority rank for ${meta.label}`}
                        value={idx}
                        onChange={(e) => handleMoveStep(idx, Number(e.target.value))}
                        className="bg-t-primary text-t-accent font-black text-[11px] rounded-lg px-2 py-1 border border-t-primary cursor-pointer shrink-0"
                        title="Jump directly to priority rank"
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
                          <div className="text-[10px] text-slate-500 truncate">
                            {meta.supportsScope
                              ? TIEBREAK_SCOPE_META[step.scope]?.description
                              : meta.description}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveStep(idx, idx - 1)}
                        className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-30 hover:bg-slate-100"
                        title="Move higher priority"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === steps.length - 1}
                        onClick={() => handleMoveStep(idx, idx + 1)}
                        className="p-1 rounded-lg bg-white border border-slate-200 disabled:opacity-30 hover:bg-slate-100"
                        title="Move lower priority"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStep(idx)}
                        className="p-1 rounded-lg text-rose-600 hover:bg-rose-50"
                        title="Unselect (do not use)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Scope Selector */}
                  {meta.supportsScope ? (
                    <div className="flex flex-wrap items-center gap-1.5 pl-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                        Scope:
                      </span>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 gap-0.5">
                        {SCOPE_OPTIONS.map((opt) => {
                          const active = step.scope === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => handleChangeStepScope(idx, opt.key)}
                              title={opt.label}
                              className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors ${
                                active
                                  ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {opt.shortLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="pl-1 text-[10px] font-semibold text-slate-500">
                      Scope: Global / Pre-Tournament Fallback
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Catalog of All Tiebreakers: Select / Unselect + Add Additional Scopes */}
      <div className="space-y-2 text-xs pt-1 border-t border-slate-200">
        <div>
          <div className="font-bold text-slate-800">
            Select or Unselect Tiebreakers
          </div>
          <p className="text-[11px] text-slate-500">
            Check a tiebreaker to include it in your priority list, or leave unchecked if not used. You can add the same metric multiple times with different scopes (In Tie, All in Pool, All in Tournament).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-1.5 max-h-80 overflow-y-auto pr-1">
          {TIEBREAK_METRIC_ORDER.map((metric) => {
            const meta = TIEBREAK_METRIC_META[metric];
            const activeForMetric = steps
              .map((s, idx) => ({ step: s, rank: idx + 1 }))
              .filter((item) => item.step.metric === metric);
            const isSelected = activeForMetric.length > 0;
            const chosenScope = getPendingScope(metric);
            const exactAlreadyExists = steps.some(
              (s) => s.metric === metric && s.scope === chosenScope
            );

            return (
              <div
                key={metric}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-t-accent-soft/60 border-t-accent/50'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleToggleMetricSelected(metric)}
                  className="flex items-start gap-2 text-left min-w-0 flex-1"
                  title={
                    isSelected
                      ? 'Click to unselect all steps for this tiebreaker'
                      : 'Click to select this tiebreaker'
                  }
                >
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-t-primary shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-bold ${
                          isSelected ? 'text-t-primary' : 'text-slate-700'
                        }`}
                      >
                        {meta.label}
                      </span>
                      {!isSelected && (
                        <span className="text-[10px] font-semibold text-slate-400">
                          (Not Used)
                        </span>
                      )}
                    </div>
                    {isSelected ? (
                      <div className="text-[10px] font-semibold text-t-primary/80 mt-0.5">
                        Selected at{' '}
                        {activeForMetric
                          .map((a) =>
                            meta.supportsScope
                              ? `#${a.rank} (${TIEBREAK_SCOPE_META[a.step.scope].shortLabel})`
                              : `#${a.rank}`
                          )
                          .join(', ')}
                      </div>
                    ) : (
                      !compact && (
                        <div className="text-[10px] text-slate-500 mt-0.5">{meta.description}</div>
                      )
                    )}
                  </div>
                </button>

                {meta.supportsScope ? (
                  <div className="flex items-center gap-1.5 shrink-0 pl-6 sm:pl-0">
                    <select
                      aria-label={`Scope for ${meta.label}`}
                      value={chosenScope}
                      onChange={(e) =>
                        setPendingScopes((prev) => ({
                          ...prev,
                          [metric]: e.target.value as TiebreakScope,
                        }))
                      }
                      className="bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-800"
                    >
                      {SCOPE_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={exactAlreadyExists}
                      onClick={() => handleAddMetricScopeStep(metric, chosenScope)}
                      className="px-2.5 py-1 rounded-lg bg-t-primary text-t-primary-fg text-[11px] font-bold flex items-center gap-1 disabled:opacity-35 hover:opacity-90"
                      title={
                        exactAlreadyExists
                          ? 'This metric + scope step is already in your priority list'
                          : `Add ${meta.shortLabel} (${TIEBREAK_SCOPE_META[chosenScope].label}) step`
                      }
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isSelected ? 'Add Step' : 'Select'}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleToggleMetricSelected(metric)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 self-start sm:self-center ml-6 sm:ml-0 ${
                      isSelected
                        ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                        : 'bg-t-primary text-t-primary-fg hover:opacity-90'
                    }`}
                  >
                    {isSelected ? 'Unselect' : '+ Select'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Advanced Options */}
      {showAdvancedToggles && (
        <div className="flex flex-wrap gap-4 text-xs pt-1">
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={value.allowPartialResolution}
              onChange={(e) => onChange({ ...value, allowPartialResolution: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>Allow multi-way partial separation</span>
          </label>

          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={value.playoffSetAdvisory}
              onChange={(e) => onChange({ ...value, playoffSetAdvisory: e.target.checked })}
              className="rounded border-slate-300"
            />
            <span>3+ team tie playoff set advisory</span>
          </label>
        </div>
      )}
    </div>
  );
};
