import React, { useState, useEffect } from 'react';
import { useTournament, extractSaveErrorMessage } from '../context/TournamentContext';
import { RuleSection, TournamentRulesConfig } from '../types/tournament';
import {
  DEFAULT_TIEBREAK_CONFIG,
  POINTS_SYSTEM_META,
  TIEBREAK_METRIC_META,
  TIEBREAK_SCOPE_META,
  findMatchingTiebreakPreset,
  normalizeTiebreakSteps,
} from '../utils/tiebreakerEngine';
import { DEFAULT_RULES_CONTENT } from '../data/defaultData';
import {
  BookOpen,
  ExternalLink,
  ListOrdered,
  Edit3,
  Plus,
  Trash2,
  Save,
  X,
  Check,
  ShieldAlert,
} from 'lucide-react';

export const TiebreakerRulesView: React.FC = () => {
  const { tournament, isAdmin, updateRulesContent } = useTournament();
  const rules = tournament.rulesContent || DEFAULT_RULES_CONTENT;
  const tbConfig = tournament.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG;
  const ptsMeta = POINTS_SYSTEM_META[tbConfig.pointsSystem] || POINTS_SYSTEM_META.match_wins;
  const matchedPreset = findMatchingTiebreakPreset(tbConfig);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<TournamentRulesConfig>(rules);
  const [saveMsg, setSaveMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraft(rules);
  }, [rules]);

  const handleAddSection = () => {
    const newSec: RuleSection = {
      id: `sec-${Date.now()}`,
      heading: `${draft.sections.length + 1}. New Rule / Policy Section`,
      body: 'Enter tournament rules, scoring policies, gym expectations, or advancement notes here.',
    };
    setDraft((prev) => ({ ...prev, sections: [...prev.sections, newSec] }));
  };

  const handleUpdateSection = (id: string, field: 'heading' | 'body', value: string) => {
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id ? { ...s, [field]: value } : s)),
    }));
  };

  const handleRemoveSection = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveMsg(null);
    try {
      await updateRulesContent(draft);
      setIsEditing(false);
      setSaveMsg({ text: 'Tournament rules & guidelines saved and live for all visitors.' });
      setTimeout(() => setSaveMsg(null), 4000);
    } catch (err) {
      setSaveMsg({ text: `Failed to save rules: ${extractSaveErrorMessage(err)}`, error: true });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-t-primary text-t-primary-fg border-b-4 border-t-accent rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-t-accent/40 text-t-accent flex items-center justify-center shrink-0 mt-0.5">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="bg-t-accent text-t-accent-fg font-black text-[10px] uppercase px-2 py-0.5 rounded tracking-wider">
                  Event Guidelines
                </span>
                <span className="text-xs opacity-85">
                  {tournament.name} • {tournament.dates}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black mt-1">{rules.title}</h2>
              {rules.subtitle && (
                <p className="text-xs opacity-90 mt-1 max-w-2xl leading-relaxed">
                  {rules.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            {rules.externalDocUrl && (
              <a
                href={rules.externalDocUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/20 px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-t-accent" />
                <span>{rules.externalDocLabel || 'Open Official Document'}</span>
              </a>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className="text-xs font-black bg-t-accent text-t-accent-fg px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-2xs hover:opacity-90 transition-opacity"
              >
                {isEditing ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                <span>{isEditing ? 'Cancel Editing' : 'Edit Rules & Info'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {saveMsg && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            saveMsg.error
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{saveMsg.text}</span>
        </div>
      )}

      {/* Inline Convenor Rules Editor */}
      {isAdmin && isEditing ? (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-black text-t-primary uppercase tracking-wider">
              Edit Tournament Rules &amp; Information Page
            </h3>
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_RULES_CONTENT)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
            >
              Reset to General Template
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Page Title</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Subtitle</label>
              <input
                type="text"
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="font-bold text-slate-700 block mb-1">
              Official Notice Banner (Optional)
            </label>
            <textarea
              rows={2}
              value={draft.noticeBanner}
              onChange={(e) => setDraft({ ...draft, noticeBanner: e.target.value })}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                External PDF / Handbook URL (Optional)
              </label>
              <input
                type="url"
                value={draft.externalDocUrl || ''}
                onChange={(e) => setDraft({ ...draft, externalDocUrl: e.target.value })}
                placeholder="https://example.com/tournament-handbook.pdf"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                External Document Button Label
              </label>
              <input
                type="text"
                value={draft.externalDocLabel || ''}
                onChange={(e) => setDraft({ ...draft, externalDocLabel: e.target.value })}
                placeholder="Open Tournament Handbook"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-t-primary uppercase tracking-wider">
                Rule &amp; Info Sections ({draft.sections.length})
              </span>
              <button
                type="button"
                onClick={handleAddSection}
                className="px-3 py-1.5 rounded-lg bg-t-accent-soft text-t-primary border border-t-accent/40 text-xs font-bold flex items-center gap-1 hover:opacity-85"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Section</span>
              </button>
            </div>

            {draft.sections.map((sec) => (
              <div
                key={sec.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) => handleUpdateSection(sec.id, 'heading', e.target.value)}
                    placeholder="Section heading"
                    className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-1.5 font-bold text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(sec.id)}
                    className="p-1.5 text-rose-600 hover:bg-rose-100 rounded-lg transition-colors"
                    title="Delete section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={sec.body}
                  onChange={(e) => handleUpdateSection(sec.id, 'body', e.target.value)}
                  placeholder="Section body text..."
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 leading-relaxed"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl text-xs font-black bg-t-primary hover-bg-t-primary-dark text-t-primary-fg flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-3.5 h-3.5 text-t-accent" />
              <span>{isSaving ? 'Saving...' : 'Save Rules Page'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Custom Rules & Info Sections */}
          <div className="lg:col-span-7 space-y-4">
            {rules.noticeBanner && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-950">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-black uppercase tracking-wider text-[11px] text-amber-800 mb-0.5">
                    Official Notice
                  </div>
                  <p className="leading-relaxed">{rules.noticeBanner}</p>
                </div>
              </div>
            )}

            {rules.sections.map((sec) => (
              <div
                key={sec.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-2"
              >
                <h3 className="text-sm sm:text-base font-black text-t-primary">{sec.heading}</h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {sec.body}
                </p>
              </div>
            ))}
          </div>

          {/* Right Column: Live Active Tiebreaker & Standings Rules */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="bg-t-primary text-t-primary-fg px-5 py-3.5 border-b-2 border-t-accent flex items-center gap-2">
                <ListOrdered className="w-4 h-4 text-t-accent shrink-0" />
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider">
                    Active Tiebreaker Protocol
                  </h3>
                  <p className="text-[11px] opacity-85">
                    Applied automatically to live pool standings
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="bg-t-accent-soft border border-t-accent/40 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-t-primary opacity-75">
                      Primary Standings Ranking Metric
                    </span>
                    <span className="text-[11px] font-bold text-t-primary">
                      {matchedPreset ? matchedPreset.shortLabel : 'Custom Protocol'}
                    </span>
                  </div>
                  <div className="font-black text-sm text-t-primary">{ptsMeta.label}</div>
                  <p className="text-slate-600 leading-relaxed">{ptsMeta.description}</p>
                </div>

                <div>
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2">
                    Ordered Tiebreak Sequence
                  </div>
                  {(() => {
                    const steps = normalizeTiebreakSteps(tbConfig);
                    if (steps.length === 0) {
                      return (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                          No statistical tiebreaker steps selected; tied teams resolve by original seed.
                        </div>
                      );
                    }
                    return (
                      <ol className="space-y-2">
                        {steps.map((step, idx) => {
                          const meta = TIEBREAK_METRIC_META[step.metric] || TIEBREAK_METRIC_META.seed;
                          const scopeMeta = TIEBREAK_SCOPE_META[step.scope];
                          return (
                            <li
                              key={`${step.id}-${idx}`}
                              className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                            >
                              <span className="w-5 h-5 rounded-full bg-t-primary text-t-accent text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-slate-900">{meta.label}</span>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                                    {meta.supportsScope ? scopeMeta.label : 'Pre-Tournament'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {meta.supportsScope
                                    ? `${meta.description} Scope: ${scopeMeta.description}`
                                    : meta.description}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    );
                  })()}
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px] text-slate-600">
                  <div>
                    <strong className="text-slate-800">3+ Team Partial Breaks:</strong>{' '}
                    {tbConfig.allowPartialResolution === false
                      ? 'Disabled (strictly applies next step to whole tied group).'
                      : tbConfig.restartOnPartial === false
                      ? 'Continue sequentially down list without restarting at Step 1 (OVA rule).'
                      : 'Re-evaluates remaining tied teams starting back at Step 1 (OFSAA / USAV rule).'}
                  </div>
                  <div>
                    <strong className="text-slate-800">Playoff Set Advisory:</strong>{' '}
                    {tbConfig.playoffSetAdvisory
                      ? 'Enabled (highlights 3+ team tiebreaker playoff set option).'
                      : 'Disabled (standings resolve completely via configured criteria).'}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 space-y-1.5">
              <div className="font-black text-t-primary uppercase text-[11px] tracking-wider">
                Tournament Venue &amp; Format Summary
              </div>
              <div>
                <strong>Main Venue:</strong> {tournament.mainVenue} ({tournament.location})
              </div>
              <div>
                <strong>Active Courts:</strong> {tournament.venues.join(' · ')}
              </div>
              <div>
                <strong>Match Format:</strong> Pool Play Bo{tournament.structureConfig?.poolBestOf || 3} · Playoffs Bo
                {tournament.structureConfig?.playoffBestOf || 5}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
