import React, { useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { TournamentLogo } from './TournamentLogo';
import { Check, Copy, Link2, Share2, Users, X } from 'lucide-react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose }) => {
  const { tournament, getShareableUrl } = useTournament();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const shareUrl = getShareableUrl(tournament.id);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: tournament.name,
          text: `Follow live scores, pool standings, and brackets for ${tournament.name}`,
          url: shareUrl,
        });
      } catch {}
    } else {
      handleCopy();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden flex flex-col text-slate-800">
        <div className="bg-t-primary text-t-primary-fg px-6 py-4 flex items-center justify-between border-b border-t-accent/40">
          <div className="flex items-center gap-3 min-w-0">
            <TournamentLogo size="sm" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">Share Live Spectator Link</h3>
              <p className="text-[11px] opacity-80 truncate">{tournament.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="opacity-75 hover:opacity-100 p-1 rounded-lg hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close share dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-t-primary">
              <Users className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Public Live Scoreboard Access</span>
            </div>
            <p className="leading-relaxed">
              Send this link to coaches, players, and spectators. Anyone with this link can view real-time pool standings, match scores, schedules, and playoff brackets without logging in.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Spectator URL
            </label>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-xl p-2">
              <Link2 className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 bg-transparent text-xs font-mono text-slate-800 focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-t-primary hover-bg-t-primary-dark text-t-primary-fg text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-t-accent" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {typeof navigator !== 'undefined' && 'share' in navigator ? (
              <button
                type="button"
                onClick={handleNativeShare}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share via Device</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-500">
                Updates sync automatically in real time.
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
