import React, { useState, useEffect } from 'react';
import { TournamentProvider, useTournament } from './context/TournamentContext';
import { HomePage } from './components/HomePage';
import { DesignPage } from './components/DesignPage';
import { SiteAdminSettingsPage } from './components/SiteAdminSettingsPage';
import { Header } from './components/Header';
import { ScoreBoxMark } from './components/ScoreBoxBrand';
import { Navigation, TabKey } from './components/Navigation';
import { PoolStandingsView } from './components/PoolStandingsView';
import { PlayoffsView } from './components/PlayoffsView';
import { ScheduleView } from './components/ScheduleView';
import { SeedingTableView } from './components/SeedingTableView';
import { TiebreakerRulesView } from './components/TiebreakerRulesView';
import { ConvenorAdminView } from './components/ConvenorAdminView';
import { LoginModal } from './components/LoginModal';
import { RegulationsModal } from './components/RegulationsModal';
import { AdminScoreModal } from './components/AdminScoreModal';
import { AdminTeamModal } from './components/AdminTeamModal';
import { ExportResultsModal } from './components/ExportResultsModal';
import { ShareModal } from './components/ShareModal';
import { Match, PoolId } from './types/tournament';
import { ShieldCheck, Lock, CheckCircle2, Home, Trophy, Eye, ArrowLeft, UploadCloud, Save, SlidersHorizontal } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { extractSaveErrorMessage } from './context/TournamentContext';

function TournamentApp() {
  const {
    activeTournamentId,
    homeView,
    isPreviewMode,
    activePreviewDraftId,
    previewLastSavedAt,
    saveCurrentPreviewDraft,
    uploadPreviewDraft,
    exitTournamentPreview,
    openTournament,
    isAuthenticated,
    loginWithGoogle,
    canCreateTournament,
    siteDefaults,
    goHome,
    openDesignPage,
    tournamentNotFound,
    isLoading,
    tournament,
    isAdmin,
    isSuperAdmin,
  } = useTournament();

  const [activeTab, setActiveTab] = useState<TabKey>('standings');
  const [isUploadingDraft, setIsUploadingDraft] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Modals state
  const [isLoginOpen, setIsLoginOpen] = useState<boolean>(false);
  const [isRegulationsOpen, setIsRegulationsOpen] = useState<boolean>(false);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [isShareOpen, setIsShareOpen] = useState<boolean>(false);
  const [scoreModalMatch, setScoreModalMatch] = useState<Match | null>(null);
  const [editTeamId, setEditTeamId] = useState<string | null>(null);
  const [teamSaveToast, setTeamSaveToast] = useState<string | null>(null);
  const [pendingAdminSwitch, setPendingAdminSwitch] = useState<boolean>(false);

  // Match highlight state when clicking from standings matrix
  const [highlightedMatchId, setHighlightedMatchId] = useState<string | null>(null);
  const [returnToStandingsPool, setReturnToStandingsPool] = useState<PoolId | null>(null);

  const formatMode =
    tournament.structureConfig?.formatMode ||
    (tournament.format === '20-team' || tournament.format === '16-team'
      ? 'pool_then_bracket'
      : tournament.format);

  const isBracketOnly =
    formatMode === 'bracket_only' || formatMode === 'double_elimination';
  const isPoolOnly =
    formatMode === 'pool_only' || formatMode === 'round_robin_double';

  // Keep activeTab valid when tournament format changes or leaving admin
  useEffect(() => {
    if (isBracketOnly && activeTab === 'standings') {
      setActiveTab('playoffs');
    } else if (isPoolOnly && activeTab === 'playoffs') {
      setActiveTab('standings');
    }
  }, [isBracketOnly, isPoolOnly, activeTab]);

  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab(isBracketOnly ? 'playoffs' : 'standings');
    } else if (pendingAdminSwitch && isAdmin) {
      setActiveTab('admin');
      setPendingAdminSwitch(false);
    }
  }, [isAdmin, activeTab, isBracketOnly, pendingAdminSwitch]);

  const handleNavigateToMatch = (match: Match) => {
    setHighlightedMatchId(match.id);
    if (match.pool) {
      setReturnToStandingsPool(match.pool);
    }
    setActiveTab('schedule');
  };

  const handleReturnToStandings = () => {
    setActiveTab(isBracketOnly ? 'schedule' : 'standings');
  };

  useEffect(() => {
    if (!teamSaveToast) return;
    const timer = window.setTimeout(() => setTeamSaveToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [teamSaveToast]);

  // Shortcut to open convenor portal: Ctrl+Shift+A or Cmd+Shift+A
  useEffect(() => {
    if (!activeTournamentId || isPreviewMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        setIsLoginOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTournamentId, isPreviewMode]);

  // Homepage or Main Site Admin Settings page when no tournament ID (?t=...) or preview is active
  if (!activeTournamentId && !isPreviewMode) {
    if (homeView === 'site-admin' && isSuperAdmin) {
      return <SiteAdminSettingsPage />;
    }
    if (homeView === 'design') {
      return <DesignPage />;
    }
    return <HomePage />;
  }

  // Friendly Not Found view for invalid/deleted shared links
  if (tournamentNotFound && !isLoading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <Trophy className="w-10 h-10 text-slate-300 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            Tournament Not Found
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            This tournament link may have expired or been deleted by its organizer. Return to ScoreBox to create a new event or browse your saved tournaments.
          </p>
          <button
            type="button"
            onClick={goHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold transition-colors"
          >
            <Home className="w-4 h-4 text-sky-400" />
            <span>Return to ScoreBox</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800 flex flex-col font-sans selection:bg-sky-500 selection:text-white">
      <Header
        onOpenLogin={() => {
          if (!isPreviewMode) setIsLoginOpen(true);
        }}
        onOpenRegulations={() => setIsRegulationsOpen(true)}
        onOpenExport={() => setIsExportOpen(true)}
        onOpenShare={() => {
          if (!isPreviewMode) setIsShareOpen(true);
        }}
      />

      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenLogin={() => {
          if (!isPreviewMode) setIsLoginOpen(true);
        }}
      />

      {isPreviewMode && (
        <div className="bg-sky-50 border-b border-sky-200 text-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs">
              <Eye className="w-4 h-4 text-sky-700 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <span className="font-bold text-[#0b2341]">
                  Setup Preview Mode (Scoring Locked Until Upload)
                </span>{' '}
                <span className="text-slate-600">
                  Add teams, upload logos, customize branding, tiebreakers, courts, and schedule times. Match score entry unlocks once you pay and upload live. Auto-saved locally
                  {previewLastSavedAt
                    ? ` (${new Date(previewLastSavedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })})`
                    : ''}
                  .
                </span>
                {uploadError && (
                  <div className="mt-1 text-rose-700 font-semibold">{uploadError}</div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeTab !== 'admin' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-[#0b2341] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-sky-700" />
                  <span>Convenor Studio</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  saveCurrentPreviewDraft();
                  setTeamSaveToast('Preview tournament draft saved locally on this device.');
                }}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-[#0b2341] flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 text-emerald-600" />
                <span>Save Draft</span>
              </button>

              <button
                type="button"
                onClick={() => exitTournamentPreview()}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
              >
                Back to Studio
              </button>

              {isAuthenticated && (canCreateTournament || isSuperAdmin) ? (
                <button
                  type="button"
                  disabled={isUploadingDraft}
                  onClick={async () => {
                    setUploadError(null);
                    setIsUploadingDraft(true);
                    try {
                      const created = await uploadPreviewDraft(activePreviewDraftId || undefined);
                      openTournament(created.id);
                    } catch (err) {
                      setUploadError(extractSaveErrorMessage(err));
                    } finally {
                      setIsUploadingDraft(false);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-sky-400" />
                  <span>{isUploadingDraft ? 'Uploading Live...' : 'Upload Tournament Live'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    saveCurrentPreviewDraft();
                    if (!isAuthenticated) {
                      const ok = await loginWithGoogle();
                      if (!ok) {
                        exitTournamentPreview({ openBilling: true });
                        return;
                      }
                    }
                    exitTournamentPreview({
                      openBilling: true,
                    });
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
                  <span>Save &amp; Pay to Upload</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'standings' && (
          <PoolStandingsView
            onOpenScoreModal={(m) => {
              if (!isPreviewMode) setScoreModalMatch(m);
            }}
            onOpenTeamModal={(tId) => setEditTeamId(tId)}
            onViewTiebreakerRules={() => setActiveTab('tiebreakers')}
            onNavigateToMatch={handleNavigateToMatch}
            onOpenExport={() => setIsExportOpen(true)}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            onOpenScoreModal={(m) => {
              if (!isPreviewMode) setScoreModalMatch(m);
            }}
            onOpenLogin={() => {
              if (!isPreviewMode) setIsLoginOpen(true);
            }}
            highlightedMatchId={highlightedMatchId}
            onClearHighlight={() => setHighlightedMatchId(null)}
            returnToStandingsPool={returnToStandingsPool}
            onReturnToStandings={handleReturnToStandings}
          />
        )}

        {activeTab === 'playoffs' && (
          <PlayoffsView
            onOpenScoreModal={(m) => {
              if (!isPreviewMode) setScoreModalMatch(m);
            }}
            onOpenLogin={() => {
              if (!isPreviewMode) setIsLoginOpen(true);
            }}
            onOpenExport={() => setIsExportOpen(true)}
          />
        )}

        {activeTab === 'seeding' && (
          <SeedingTableView onOpenTeamModal={(tId) => setEditTeamId(tId)} />
        )}

        {activeTab === 'tiebreakers' && <TiebreakerRulesView />}

        {activeTab === 'admin' && (
          <ConvenorAdminView
            onOpenScoreModal={(m) => {
              if (!isPreviewMode) setScoreModalMatch(m);
            }}
            onOpenTeamModal={(tId) => setEditTeamId(tId)}
          />
        )}
      </main>

      {/* Dynamic Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-500 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <button
              type="button"
              onClick={() => (isPreviewMode ? exitTournamentPreview() : goHome())}
              className="flex items-center gap-1.5 hover:opacity-85 transition-opacity"
            >
              <ScoreBoxMark variant="light" className="h-4.5 w-auto shrink-0" />
              <span className="font-display font-extrabold text-[#0b2341]">
                {siteDefaults.hubTitle || 'ScoreBox'}
              </span>
            </button>
            <span className="text-slate-300">·</span>
            <span className="font-bold text-t-primary">{tournament.name}</span>
            {tournament.mainVenue && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-600 font-medium">
                  Host: {tournament.mainVenue}
                  {tournament.location ? ` (${tournament.location})` : ''}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-slate-500 text-[11px]">
            {isPreviewMode ? (
              <>
                <span className="text-sky-800 font-semibold flex items-center gap-1">
                  <Save className="w-3 h-3 text-sky-700" />
                  <span>Preview Draft · Auto-Saved Locally</span>
                </span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setIsRegulationsOpen(true)}
                  className="hover:text-sky-700 transition-colors font-medium"
                >
                  Rules &amp; Info
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    saveCurrentPreviewDraft();
                    exitTournamentPreview({
                      openBilling: !canCreateTournament && !isSuperAdmin,
                    });
                  }}
                  className="text-[#0b2341] hover:underline font-bold"
                >
                  {canCreateTournament || isSuperAdmin ? 'Upload Tournament Live' : 'Pay & Upload Draft'}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openDesignPage({ section: 'create' })}
                  className="hover:text-sky-700 transition-colors font-medium"
                >
                  Create a Tournament
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  className="hover:text-sky-700 transition-colors font-medium"
                >
                  Share Spectator Link
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setIsRegulationsOpen(true)}
                  className="hover:text-sky-700 transition-colors font-medium"
                >
                  Rules &amp; Info
                </button>
                <span>·</span>
                {isAdmin ? (
                  <span className="text-emerald-700 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Convenor Editor Active
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsLoginOpen(true)}
                    className="text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors"
                    title="Convenor Administration"
                  >
                    <Lock className="w-3 h-3 text-slate-400" />
                    <span>Convenor Sign-In</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </footer>

      <LoginModal
        isOpen={!isPreviewMode && isLoginOpen}
        onClose={() => {
          setIsLoginOpen(false);
          setPendingAdminSwitch(false);
        }}
        onSuccess={() => {
          if (isAdmin) {
            setActiveTab('admin');
          } else {
            setPendingAdminSwitch(true);
          }
        }}
      />

      <ShareModal
        isOpen={!isPreviewMode && isShareOpen}
        onClose={() => setIsShareOpen(false)}
      />

      <RegulationsModal
        isOpen={isRegulationsOpen}
        onClose={() => setIsRegulationsOpen(false)}
      />

      <AdminScoreModal
        match={isPreviewMode ? null : scoreModalMatch}
        onClose={() => setScoreModalMatch(null)}
        onSaved={(msg) => setTeamSaveToast(msg)}
      />

      <AdminTeamModal
        teamId={editTeamId}
        onClose={() => setEditTeamId(null)}
        onSaved={(msg) => setTeamSaveToast(msg)}
      />

      <ExportResultsModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        onExported={(msg) => setTeamSaveToast(msg)}
      />

      {teamSaveToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-t-primary text-t-primary-fg px-4 py-3 rounded-xl shadow-xl border border-t-accent/60 flex items-center gap-2.5 text-xs font-bold"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="flex-1">{teamSaveToast}</span>
          <button
            type="button"
            onClick={() => setTeamSaveToast(null)}
            className="text-t-accent hover:opacity-80 text-[11px] font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TournamentProvider>
        <TournamentApp />
      </TournamentProvider>
    </ErrorBoundary>
  );
}
