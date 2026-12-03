import React, { useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { TournamentLogo } from './TournamentLogo';
import { ScoreBoxMark } from './ScoreBoxBrand';
import {
  ShieldCheck,
  Calendar,
  FileText,
  LogOut,
  Download,
  MapPin,
  Share2,
  Check,
  Radio,
  Settings,
  ArrowLeft,
  Eye,
} from 'lucide-react';

interface HeaderProps {
  onOpenLogin: () => void;
  onOpenRegulations: () => void;
  onOpenExport: () => void;
  onOpenShare: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenRegulations,
  onOpenExport,
  onOpenShare,
}) => {
  const {
    tournament,
    isAdmin,
    isSuperAdmin,
    isAuthenticated,
    isPreviewMode,
    saveCurrentPreviewDraft,
    exitTournamentPreview,
    canCreateTournament,
    siteDefaults,
    goHome,
    openSiteAdminSettings,
    logout,
    isCloudConnected,
    cloudStatus,
    cloudError,
  } = useTournament();

  const [quickCopied, setQuickCopied] = useState(false);
  const [draftJustSaved, setDraftJustSaved] = useState(false);

  const handleSaveDraftClick = () => {
    saveCurrentPreviewDraft();
    setDraftJustSaved(true);
    window.setTimeout(() => setDraftJustSaved(false), 1800);
  };

  const handleShareClick = () => {
    onOpenShare();
    setQuickCopied(true);
    window.setTimeout(() => setQuickCopied(false), 1800);
  };

  return (
    <header className="bg-t-primary text-t-primary-fg shadow-md border-b-2 border-t-accent">
      {/* ScoreBox Platform Bar — Unboxed SB Logo + ScoreBox Name Visible Across All Tournaments */}
      <div className="bg-white text-slate-900 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (isPreviewMode ? exitTournamentPreview() : goHome())}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
            title={isPreviewMode ? 'Back to Create Studio' : 'Back to ScoreBox Home'}
          >
            <ScoreBoxMark variant="light" className="h-5 w-auto shrink-0" />
            <span className="font-display text-sm font-extrabold tracking-tight text-[#0b2341]">
              {siteDefaults.hubTitle || 'ScoreBox'}
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {isPreviewMode ? (
              <>
                <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-900">
                  <Eye className="w-3.5 h-3.5 text-sky-700" />
                  <span>Interactive Preview · Full Edit Sandbox</span>
                </span>
                <button
                  type="button"
                  onClick={handleSaveDraftClick}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0b2341] text-[11px] font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  {draftJustSaved ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Saved</span>
                    </>
                  ) : (
                    <span>Save Draft</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exitTournamentPreview({
                      openBilling: !canCreateTournament && !isSuperAdmin,
                    })
                  }
                  className="px-2.5 py-1 rounded-md bg-[#0b2341] hover:bg-[#07172b] text-white text-[11px] font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3 h-3 text-sky-400" />
                  <span>
                    {canCreateTournament || isSuperAdmin ? 'Upload Live' : 'Pay & Upload'}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={goHome}
                className="text-[11px] font-semibold text-slate-600 hover:text-[#0b2341] flex items-center gap-1 transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>{isAuthenticated ? 'My Tournaments' : 'All ScoreBox Events'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Top Accent Strip */}
      <div className="bg-t-accent text-t-accent-fg font-bold text-[10px] tracking-wider uppercase py-0.5 px-4 text-center flex items-center justify-center gap-2">
        <span className="truncate max-w-[60vw]">{tournament.subtitle || tournament.name}</span>
        {tournament.mainVenue && (
          <>
            <span className="hidden sm:inline-block opacity-40">·</span>
            <span className="hidden sm:inline-block font-semibold truncate max-w-[35vw]">
              Host: {tournament.mainVenue}
            </span>
          </>
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          {/* Tournament Title & Custom Logo */}
          <div className="flex items-center gap-2.5 min-w-0">
            <TournamentLogo size="md" />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black tracking-tight text-t-primary-fg truncate leading-tight">
                  {tournament.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 text-[11px] opacity-90 leading-tight mt-0.5">
                {tournament.dates && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-t-accent shrink-0" />
                    <span>{tournament.dates}</span>
                  </span>
                )}
                {tournament.location && (
                  <>
                    <span className="opacity-40">·</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-t-accent shrink-0 hidden sm:inline" />
                      <span>{tournament.location}</span>
                    </span>
                  </>
                )}
                {!isPreviewMode && (
                  isCloudConnected ? (
                    <>
                      <span className="opacity-40">·</span>
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300"
                        title="Connected to live Firestore cloud database across all devices"
                      >
                        <Radio className="w-3 h-3 text-emerald-400" />
                        <span>Live Sync</span>
                      </span>
                    </>
                  ) : cloudStatus === 'quota_exceeded' ? (
                    <>
                      <span className="opacity-40">·</span>
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300"
                        title={cloudError || 'Cloud database daily read quota reached (resets tomorrow)'}
                      >
                        <span>Cloud Quota Reached</span>
                      </span>
                    </>
                  ) : cloudStatus === 'error' ? (
                    <>
                      <span className="opacity-40">·</span>
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300"
                        title={cloudError || 'Cloud connection error'}
                      >
                        <span>Cloud Offline</span>
                      </span>
                    </>
                  ) : null
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions & Convenor Status */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isPreviewMode && (
              <button
                type="button"
                onClick={handleShareClick}
                className="px-2.5 py-1.5 text-xs font-bold text-t-primary-fg bg-white/10 hover:bg-white/20 border border-white/20 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                title="Get shareable spectator link for live scores"
              >
                {quickCopied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 text-t-accent" />
                )}
                <span className="hidden sm:inline">Share</span>
                <span>Link</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenExport}
              className="px-2.5 py-1.5 text-xs font-bold bg-t-accent text-t-accent-fg hover:opacity-90 rounded-md flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 shadow-xs"
              title="Export tournament setup, pool matrices, and brackets as PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
              <span>PDF</span>
            </button>

            <button
              type="button"
              onClick={onOpenRegulations}
              className="px-2.5 py-1.5 text-xs font-semibold text-t-primary-fg bg-white/10 hover:bg-white/20 border border-white/20 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              title="View tournament rules and tiebreaker protocol"
            >
              <FileText className="w-3.5 h-3.5 text-t-accent" />
              <span className="hidden md:inline">Rules</span>
            </button>

            {isSuperAdmin && !isPreviewMode && (
              <button
                type="button"
                onClick={openSiteAdminSettings}
                className="px-2.5 py-1.5 text-xs font-bold text-t-primary-fg bg-white/10 hover:bg-white/20 border border-t-accent/50 rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                title="Open Main Site Administrator Settings"
              >
                <Settings className="w-3.5 h-3.5 text-t-accent" />
                <span className="hidden md:inline">Site Admin</span>
              </button>
            )}

            {isAdmin && !isPreviewMode && (
              <div className="flex items-center gap-1.5 bg-white/10 border border-t-accent/40 px-2 py-1 rounded-md">
                <span className="flex items-center gap-1 text-[11px] font-bold text-t-accent">
                  <ShieldCheck className="w-3.5 h-3.5 text-t-accent" />
                  <span className="hidden lg:inline">Editor</span>
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="text-[11px] bg-t-primary-dark hover:bg-rose-900/80 text-t-primary-fg px-1.5 py-0.5 rounded border border-white/15 flex items-center gap-0.5 transition-colors"
                  title="Sign out"
                >
                  <LogOut className="w-2.5 h-2.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
