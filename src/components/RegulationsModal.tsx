import React from 'react';
import { X, BookOpen, ExternalLink, ListOrdered, ShieldAlert } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { DEFAULT_RULES_CONTENT } from '../data/defaultData';
import {
  DEFAULT_TIEBREAK_CONFIG,
  POINTS_SYSTEM_META,
  findMatchingTiebreakPreset,
  formatTiebreakStepLabel,
  normalizeTiebreakSteps,
} from '../utils/tiebreakerEngine';

interface RegulationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPage?: number;
}

export const RegulationsModal: React.FC<RegulationsModalProps> = ({ isOpen, onClose }) => {
  const { tournament } = useTournament();
  if (!isOpen) return null;

  const rules = tournament.rulesContent || DEFAULT_RULES_CONTENT;
  const tbConfig = tournament.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG;
  const ptsMeta = POINTS_SYSTEM_META[tbConfig.pointsSystem] || POINTS_SYSTEM_META.match_wins;
  const matchedPreset = findMatchingTiebreakPreset(tbConfig);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-slate-800">
        {/* Header */}
        <div className="bg-t-primary text-t-primary-fg px-4 sm:px-6 py-3.5 flex items-center justify-between border-b-2 border-t-accent shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-t-accent/40 text-t-accent flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="truncate">
              <h3 className="text-sm sm:text-base font-extrabold truncate">{rules.title}</h3>
              <p className="text-[11px] opacity-85 truncate">
                {tournament.name} • {tournament.dates}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {rules.externalDocUrl && (
              <a
                href={rules.externalDocUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold bg-white/10 hover:bg-white/20 border border-white/20 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-t-accent" />
                <span className="hidden sm:inline">
                  {rules.externalDocLabel || 'Open External Doc'}
                </span>
              </a>
            )}

            <button
              onClick={onClose}
              className="opacity-80 hover:opacity-100 p-1.5 rounded-lg hover:bg-white/10 transition-colors ml-1"
              title="Close rules viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Rules & Protocol Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 space-y-5">
          {rules.noticeBanner && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{rules.noticeBanner}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              {rules.sections.map((sec) => (
                <div
                  key={sec.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-1.5"
                >
                  <h4 className="text-xs font-black text-t-primary uppercase tracking-wide">
                    {sec.heading}
                  </h4>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {sec.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3 h-fit">
              <div className="flex items-center justify-between gap-2 text-xs font-black text-t-primary uppercase tracking-wider border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <ListOrdered className="w-4 h-4 text-sky-600" />
                  <span>Tiebreaker Sequence ({ptsMeta.colLabel})</span>
                </div>
                <span className="text-[11px] font-bold normal-case text-slate-600">
                  {matchedPreset ? matchedPreset.shortLabel : 'Custom'}
                </span>
              </div>
              <p className="text-xs text-slate-600">{ptsMeta.description}</p>
              <ol className="space-y-1.5 text-xs">
                {normalizeTiebreakSteps(tbConfig).map((step, idx) => (
                  <li
                    key={`${step.id}-${idx}`}
                    className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200/80"
                  >
                    <span className="w-5 h-5 rounded-full bg-t-primary text-t-accent text-[10px] font-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {formatTiebreakStepLabel(step)}
                    </span>
                  </li>
                ))}
                {normalizeTiebreakSteps(tbConfig).length === 0 && (
                  <li className="text-xs text-slate-500 italic">
                    No statistical tiebreakers selected (Original Seed fallback).
                  </li>
                )}
              </ol>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-white px-4 sm:px-6 py-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span className="truncate">
            Host: {tournament.mainVenue} · {tournament.location}
          </span>
          <button
            onClick={onClose}
            className="font-bold text-t-primary-fg px-4 py-1.5 rounded-lg bg-t-primary hover-bg-t-primary-dark transition-colors shrink-0 ml-2"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
