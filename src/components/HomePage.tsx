import React, { useMemo, useRef, useState } from 'react';
import { useTournament, extractSaveErrorMessage } from '../context/TournamentContext';
import {
  TiebreakConfig,
  TournamentFormat,
  TournamentFormatMode,
  TournamentStructureConfig,
  TournamentTheme,
} from '../types/tournament';
import {
  DEFAULT_STRUCTURE_CONFIG,
  getStructureForFormat,
} from '../data/defaultData';
import {
  DEFAULT_TIEBREAK_CONFIG,
  TIEBREAK_PRESETS,
} from '../utils/tiebreakerEngine';
import {
  TOURNAMENT_THEME_PRESETS,
  DEFAULT_TOURNAMENT_THEME,
  buildThemeFromCustomColors,
  getContrastForeground,
} from '../utils/themeUtils';
import {
  ArrowRight,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Palette,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sliders,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';

async function compressLogoFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined' || dataUrl.length < 180_000) {
    return dataUrl;
  }

  return await new Promise<string>((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const maxDim = 220;
      let w = img.naturalWidth || 160;
      let h = img.naturalHeight || 160;
      if (w >= h && w > maxDim) {
        h = Math.max(1, Math.round((h * maxDim) / w));
        w = maxDim;
      } else if (h > w && h > maxDim) {
        w = Math.max(1, Math.round((w * maxDim) / h));
        h = maxDim;
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const webp = canvas.toDataURL('image/webp', 0.85);
      resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function formatModeLabel(format: TournamentFormat): string {
  switch (format) {
    case 'pool_repool_bracket':
      return 'Pools -> Re-Pools -> Bracket';
    case 'power_pools_bracket':
      return 'Power Pools -> Bracket';
    case 'pool_placement':
      return 'Pools -> Placement Brackets';
    case 'bracket_only':
      return 'Single-Elimination Bracket';
    case 'double_elimination':
      return 'Double-Elimination Bracket';
    case 'pool_only':
      return 'Round-Robin Pools';
    case 'round_robin_double':
      return 'Double Round-Robin';
    case 'custom':
      return 'Custom Format';
    case '20-team':
    case '16-team':
    case 'pool_then_bracket':
    default:
      return 'Pool Play -> Bracket';
  }
}

function normalizeFormatCategory(format: TournamentFormat): TournamentFormatMode {
  if (format === '20-team' || format === '16-team') return 'pool_then_bracket';
  return format;
}

function matchesFormatFilter(
  format: TournamentFormat,
  filter: 'all' | TournamentFormatMode
): boolean {
  if (filter === 'all') return true;
  const norm = normalizeFormatCategory(format);
  if (filter === 'pool_then_bracket') {
    return norm === 'pool_then_bracket' || norm === 'pool_placement';
  }
  if (filter === 'bracket_only') {
    return norm === 'bracket_only' || norm === 'double_elimination';
  }
  if (filter === 'pool_only') {
    return norm === 'pool_only' || norm === 'round_robin_double';
  }
  return norm === filter;
}

export const HomePage: React.FC = () => {
  const {
    isAuthenticated,
    isSuperAdmin,
    canCreateTournament,
    creatorAccessMode,
    approvedCreators,
    creatorControlError,
    setCreatorAccessMode,
    addApprovedCreator,
    removeApprovedCreator,
    authReady,
    userEmail,
    userDisplayName,
    convenorUid,
    loginWithGoogle,
    logout,
    loginError,
    myTournaments,
    myTournamentsLoading,
    myTournamentsError,
    createTournament,
    deleteTournament,
    openTournament,
    getShareableUrl,
  } = useTournament();

  const createSectionRef = useRef<HTMLElement | null>(null);
  const mySectionRef = useRef<HTMLElement | null>(null);
  const formatsSectionRef = useRef<HTMLElement | null>(null);

  // Super Admin Creator Control State
  const [newCreatorEmail, setNewCreatorEmail] = useState('');
  const [newCreatorLabel, setNewCreatorLabel] = useState('');
  const [creatorActionMsg, setCreatorActionMsg] = useState<{ text: string; error?: boolean } | null>(
    null
  );
  const [isUpdatingCreatorPolicy, setIsUpdatingCreatorPolicy] = useState(false);
  const [isAddingCreator, setIsAddingCreator] = useState(false);
  const [confirmRevokeCreator, setConfirmRevokeCreator] = useState<string | null>(null);

  // My Tournaments filter & search state
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | TournamentFormatMode>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Auth action state
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Create Tournament Studio state
  const [name, setName] = useState('Autumn Classic Invitational');
  const [subtitle, setSubtitle] = useState('Varsity Division · Live Schedule & Results');
  const [mainVenue, setMainVenue] = useState('Central Athletics Complex');
  const [location, setLocation] = useState('Metro City');
  const [dates, setDates] = useState('November 14 – 15, 2026');
  const [courtsText, setCourtsText] = useState('Court 1, Court 2, Court 3, Court 4');

  const [formatMode, setFormatMode] = useState<TournamentFormatMode>('pool_then_bracket');
  const [teamCount, setTeamCount] = useState<number>(16);
  const [poolCount, setPoolCount] = useState<number>(4);
  const [poolBestOf, setPoolBestOf] = useState<3 | 5>(3);
  const [playoffBestOf, setPlayoffBestOf] = useState<3 | 5>(5);
  const [includeConsolationBracket, setIncludeConsolationBracket] = useState<boolean>(true);
  const [includeBronzeMatch, setIncludeBronzeMatch] = useState<boolean>(true);
  const [tiebreakPresetId, setTiebreakPresetId] = useState<string>(TIEBREAK_PRESETS[0].id);
  const [populateSampleTeams, setPopulateSampleTeams] = useState<boolean>(false);

  const [theme, setTheme] = useState<TournamentTheme>({ ...DEFAULT_TOURNAMENT_THEME });
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const scrollTo = (ref: React.RefObject<HTMLElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFormatPresetSelect = (mode: TournamentFormatMode) => {
    setFormatMode(mode);
    const preset = getStructureForFormat(mode);
    setTeamCount(preset.teamCount);
    setPoolCount(preset.poolCount);
    setIncludeConsolationBracket(preset.includeConsolationBracket);
    setIncludeBronzeMatch(preset.includeBronzeMatch);
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoFile(file);
      setLogoUrl(compressed);
    } catch {
      setCreateError('Unable to read the selected image file.');
    }
    e.target.value = '';
  };

  const handleCreatorPolicyChange = async (mode: 'allowlist' | 'open') => {
    setIsUpdatingCreatorPolicy(true);
    setCreatorActionMsg(null);
    const res = await setCreatorAccessMode(mode);
    setIsUpdatingCreatorPolicy(false);
    if (res.ok) {
      setCreatorActionMsg({
        text:
          mode === 'allowlist'
            ? 'Creator access restricted to approved accounts only.'
            : 'Creator access opened to any signed-in Google account.',
      });
    } else {
      setCreatorActionMsg({ text: res.error || 'Could not update access policy.', error: true });
    }
  };

  const handleAddCreatorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorActionMsg(null);
    setIsAddingCreator(true);
    const res = await addApprovedCreator(newCreatorEmail, newCreatorLabel);
    setIsAddingCreator(false);
    if (res.ok) {
      setCreatorActionMsg({
        text: `Approved ${newCreatorEmail.trim().toLowerCase()} to create tournaments.`,
      });
      setNewCreatorEmail('');
      setNewCreatorLabel('');
    } else {
      setCreatorActionMsg({ text: res.error || 'Could not approve email.', error: true });
    }
  };

  const handleRevokeCreator = async (email: string) => {
    setCreatorActionMsg(null);
    const res = await removeApprovedCreator(email);
    setConfirmRevokeCreator(null);
    if (res.ok) {
      setCreatorActionMsg({ text: `Revoked tournament creation permission for ${email}.` });
    } else {
      setCreatorActionMsg({ text: res.error || 'Could not revoke permission.', error: true });
    }
  };

  const handleCopyShareLink = async (id: string) => {
    const url = getShareableUrl(id);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2500);
    } catch {
      setCopiedId(id);
    }
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    await loginWithGoogle();
    setIsSigningIn(false);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setDashboardError(null);
    try {
      await deleteTournament(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setDashboardError(extractSaveErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!name.trim()) {
      setCreateError('Please enter a tournament title.');
      return;
    }

    setIsCreating(true);
    try {
      if (!isAuthenticated) {
        const ok = await loginWithGoogle();
        if (!ok) {
          setIsCreating(false);
          return;
        }
      }

      const venues = courtsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);

      const safeTeams = Math.max(2, Math.min(64, Number(teamCount) || 16));
      const isDirectBracket =
        formatMode === 'bracket_only' || formatMode === 'double_elimination';
      const isPoolOnly =
        formatMode === 'pool_only' || formatMode === 'round_robin_double';
      const safePools = isDirectBracket
        ? 1
        : Math.max(1, Math.min(8, Math.min(safeTeams, Number(poolCount) || 4)));

      const baseStruct = getStructureForFormat(formatMode);
      const structureConfig: TournamentStructureConfig = {
        ...DEFAULT_STRUCTURE_CONFIG,
        ...baseStruct,
        formatMode,
        teamCount: safeTeams,
        poolCount: safePools,
        poolAdvanceChampCount: isPoolOnly
          ? 1
          : formatMode === 'power_pools_bracket'
          ? 1
          : Math.max(1, Math.min(2, Math.floor(safeTeams / safePools))),
        includeConsolationBracket:
          isPoolOnly || formatMode === 'double_elimination'
            ? false
            : formatMode === 'pool_placement'
            ? true
            : includeConsolationBracket,
        poolAdvanceConsolCount:
          (includeConsolationBracket || formatMode === 'pool_placement') &&
          Math.floor(safeTeams / safePools) >= 4
            ? 2
            : 1,
        includeBronzeMatch:
          isPoolOnly || formatMode === 'double_elimination' ? false : includeBronzeMatch,
        poolBestOf,
        playoffBestOf,
      };

      const selectedTiebreak: TiebreakConfig =
        TIEBREAK_PRESETS.find((p) => p.id === tiebreakPresetId)?.config ||
        DEFAULT_TIEBREAK_CONFIG;

      const created = await createTournament({
        name: name.trim(),
        subtitle: subtitle.trim(),
        mainVenue: mainVenue.trim(),
        location: location.trim(),
        dates: dates.trim(),
        venues: venues.length > 0 ? venues : ['Court 1', 'Court 2', 'Court 3', 'Court 4'],
        theme,
        logoUrl,
        structureConfig,
        tiebreakConfig: selectedTiebreak,
        populateSampleTeams,
      });

      openTournament(created.id);
    } catch (err) {
      setCreateError(extractSaveErrorMessage(err));
    } finally {
      setIsCreating(false);
    }
  };

  const filteredTournaments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myTournaments.filter((t) => {
      if (!matchesFormatFilter(t.format, formatFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.location || '').toLowerCase().includes(q) ||
        (t.mainVenue || '').toLowerCase().includes(q) ||
        (t.dates || '').toLowerCase().includes(q)
      );
    });
  }, [myTournaments, searchQuery, formatFilter]);

  const isSelectedDirectBracket =
    formatMode === 'bracket_only' || formatMode === 'double_elimination';
  const isSelectedPoolOnly =
    formatMode === 'pool_only' || formatMode === 'round_robin_double';

  const previewPrimaryFg = getContrastForeground(theme.primary);
  const previewAccentFg = getContrastForeground(theme.accent);

  const previewVenuesCount = Math.max(
    1,
    courtsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean).length
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* Three-Zone Top Navigation Bar */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded-md"
          >
            <span className="w-8 h-8 rounded-lg bg-[#0b2341] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 64 64" className="w-5 h-5" aria-hidden="true">
                <circle cx="32" cy="32" r="20" fill="none" stroke="#38bdf8" strokeWidth="4" />
                <path
                  d="M16 25c9 2 18 10 21 24M48 25c-9 2-18 10-21 24M21 17c7 7 15 7 22 0"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0b2341]">
              Tournament Hub
            </span>
          </button>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollTo(mySectionRef)}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              My Tournaments
            </button>
            <button
              type="button"
              onClick={() => scrollTo(createSectionRef)}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              Create Tournament
            </button>
            <button
              type="button"
              onClick={() => scrollTo(formatsSectionRef)}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              Formats
            </button>
          </nav>

          {/* Zone 3: Single Primary Account Action */}
          <div className="flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs font-medium text-slate-600 max-w-[200px] truncate">
                  {userEmail}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isSigningIn || !authReady}
                className="px-4 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5 text-sky-400" />
                <span>{isSigningIn ? 'Signing In...' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <p className="text-xs font-semibold tracking-wider uppercase text-sky-700">
                  Live Brackets · Pool Standings · Tiebreaker Engine
                </p>

                <h1
                  className="font-display font-extrabold text-[#0b2341] tracking-tight leading-[1.1] max-w-2xl"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.35rem)', textWrap: 'balance' }}
                >
                  Build any tournament and share live scores anywhere.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  Design pool play, champion re-pools, or direct elimination brackets for 2 to 64 teams. Sign in with your Google account to manage every event from one dashboard and share an instant spectator link with real-time updates.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollTo(createSectionRef)}
                    className="px-6 py-3 text-sm font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4 text-sky-400" />
                    <span>Create a Tournament</span>
                  </button>

                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={() => scrollTo(mySectionRef)}
                      className="px-5 py-3 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 tabular-nums"
                    >
                      <span>My Tournaments ({myTournaments.length})</span>
                      <ArrowRight className="w-4 h-4 text-slate-500" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSignIn}
                      disabled={isSigningIn || !authReady}
                      className="px-5 py-3 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <span>Sign in to Access Saved Events</span>
                    </button>
                  )}
                </div>

                {loginError && (
                  <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5 max-w-xl">
                    {loginError}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>No login required for spectators</span>
                  <span aria-hidden="true">·</span>
                  <span>Multi-device live Firestore sync</span>
                  <span aria-hidden="true">·</span>
                  <span>PDF bracket &amp; matrix export</span>
                </div>
              </div>

              {/* Clean Live Spectator & Link Showcase Panel */}
              <div className="lg:col-span-5">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                    <div>
                      <div className="text-xs font-semibold text-slate-500">
                        Shareable Spectator URL
                      </div>
                      <div className="font-mono text-xs sm:text-sm font-semibold text-[#0b2341] mt-1 truncate">
                        {typeof window !== 'undefined'
                          ? `${window.location.host}/?t=autumn-classic-2026`
                          : '/?t=autumn-classic-2026'}
                      </div>
                    </div>
                    <Share2 className="w-5 h-5 text-sky-600 shrink-0" />
                  </div>

                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-500">
                      Real-Time Pool A Standings Snapshot
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden text-xs">
                      <div className="grid grid-cols-12 px-3.5 py-2 bg-slate-100/80 text-slate-500 font-semibold">
                        <span className="col-span-6">Team</span>
                        <span className="col-span-2 text-right">W-L</span>
                        <span className="col-span-2 text-right">Sets</span>
                        <span className="col-span-2 text-right">Ratio</span>
                      </div>
                      {[
                        { rank: '1.', name: 'Northview Falcons', wl: '3-0', sets: '6-1', ratio: '1.24' },
                        { rank: '2.', name: 'Lakeside Storm', wl: '2-1', sets: '5-2', ratio: '1.11' },
                        { rank: '3.', name: 'Crestwood Colts', wl: '1-2', sets: '2-5', ratio: '0.89' },
                        { rank: '4.', name: 'Riverdale Tigers', wl: '0-3', sets: '1-6', ratio: '0.78' },
                      ].map((row) => (
                        <div
                          key={row.name}
                          className="grid grid-cols-12 px-3.5 py-2.5 border-t border-slate-100 items-center"
                        >
                          <span className="col-span-6 font-semibold text-slate-800 truncate">
                            <span className="font-mono text-slate-400 mr-1.5 tabular-nums">
                              {row.rank}
                            </span>
                            {row.name}
                          </span>
                          <span className="col-span-2 text-right font-mono tabular-nums text-slate-700">
                            {row.wl}
                          </span>
                          <span className="col-span-2 text-right font-mono tabular-nums text-slate-600">
                            {row.sets}
                          </span>
                          <span className="col-span-2 text-right font-mono tabular-nums font-semibold text-sky-700">
                            {row.ratio}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    Coaches, athletes, and families open the shared link on any phone or tablet to track every set score, tiebreaker, and bracket advancement as it happens.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* My Tournaments Dashboard Section */}
        <section ref={mySectionRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0b2341] tracking-tight">
                My Tournaments
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {isAuthenticated
                  ? `Signed in as ${userDisplayName || userEmail} · Manage your tournaments and copy spectator links.`
                  : 'Sign in with Google to view, edit, and share every tournament tied to your account.'}
              </p>
            </div>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => scrollTo(createSectionRef)}
                className="px-4 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start md:self-auto"
              >
                <Plus className="w-3.5 h-3.5 text-sky-400" />
                <span>New Tournament</span>
              </button>
            )}
          </div>

          {!isAuthenticated ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-xl">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Access all of your tournaments across devices
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Log in with Firebase Google Sign-In to save new tournaments to the cloud, update scores from any court or device, invite co-convenors, and manage shareable links.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isSigningIn || !authReady}
                className="px-5 py-2.5 text-sm font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <LogIn className="w-4 h-4 text-sky-400" />
                <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Filter & Search Toolbar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tournaments by name, venue, or city..."
                    className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pool_then_bracket', label: 'Pool + Bracket' },
                      { id: 'pool_repool_bracket', label: 'Re-Pool' },
                      { id: 'power_pools_bracket', label: 'Power Pools' },
                      { id: 'bracket_only', label: 'Brackets' },
                      { id: 'pool_only', label: 'Round-Robin' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormatFilter(item.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        formatFilter === item.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {(myTournamentsError || dashboardError) && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                  {dashboardError || myTournamentsError}
                </div>
              )}

              {myTournamentsLoading && myTournaments.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 animate-pulse"
                    >
                      <div className="h-5 bg-slate-200 rounded w-2/3" />
                      <div className="h-3.5 bg-slate-100 rounded w-1/2" />
                      <div className="h-2 bg-slate-100 rounded w-full" />
                      <div className="h-9 bg-slate-100 rounded w-full" />
                    </div>
                  ))}
                </div>
              ) : filteredTournaments.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                  <Trophy className="w-8 h-8 text-slate-300 mx-auto" />
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {myTournaments.length === 0
                      ? 'No tournaments created yet'
                      : 'No tournaments match your filter'}
                  </h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    {myTournaments.length === 0
                      ? 'Use the Tournament Studio below to set up your first schedule, standings, and shareable spectator link.'
                      : 'Try clearing your search or switching format filters.'}
                  </p>
                  {myTournaments.length === 0 && (
                    <button
                      type="button"
                      onClick={() => scrollTo(createSectionRef)}
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-sky-400" />
                      <span>Create Your First Tournament</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredTournaments.map((item) => {
                    const isOwner =
                      (item.ownerUid && item.ownerUid === convenorUid) ||
                      (item.ownerEmail &&
                        userEmail &&
                        item.ownerEmail.toLowerCase() === userEmail.toLowerCase()) ||
                      (!item.ownerUid && item.id === 'ofsaa_boys_aaa_2026');
                    const pct =
                      item.matchCount > 0
                        ? Math.round((item.completedMatchCount / item.matchCount) * 100)
                        : 0;
                    const primaryColor = item.theme?.primary || '#0b2341';
                    const accentColor = item.theme?.accent || '#38bdf8';
                    const shareUrl = getShareableUrl(item.id);
                    const isCopied = copiedId === item.id;

                    return (
                      <article
                        key={item.id}
                        className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start gap-3">
                            {item.logoUrl && !item.logoUrl.startsWith('cloud-logo://') ? (
                              <img
                                src={item.logoUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-xl object-contain bg-slate-50 border border-slate-200 p-1 shrink-0"
                              />
                            ) : (
                              <div
                                className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-extrabold text-sm shrink-0"
                                style={{
                                  backgroundColor: primaryColor,
                                  color: getContrastForeground(primaryColor),
                                  borderBottom: `3px solid ${accentColor}`,
                                }}
                              >
                                {item.name
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((w) => w[0] || '')
                                  .join('')
                                  .toUpperCase()}
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-medium text-slate-500">
                                {isOwner ? 'Owner' : 'Co-Convenor'} · {formatModeLabel(item.format)}
                              </div>
                              <h3 className="font-display text-base font-bold text-slate-900 leading-snug truncate">
                                {item.name}
                              </h3>
                            </div>
                          </div>

                          <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span>{item.teamCount} Teams</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.dates || 'Dates TBD'}</span>
                            {item.location && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[160px]">{item.location}</span>
                              </>
                            )}
                          </div>

                          {/* Match Progress */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">Match Progress</span>
                              <span className="font-mono tabular-nums font-semibold text-slate-700">
                                {item.completedMatchCount}/{item.matchCount} ({pct}%)
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: primaryColor,
                                }}
                              />
                            </div>
                          </div>

                          {/* Shareable Spectator Link Bar */}
                          <div className="pt-1">
                            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-1">
                              <span>Spectator Share Link</span>
                              <span className="text-emerald-700">Public Live View</span>
                            </div>
                            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                              <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <input
                                type="text"
                                readOnly
                                value={shareUrl}
                                onFocus={(e) => e.currentTarget.select()}
                                aria-label={`Spectator link for ${item.name}`}
                                className="bg-transparent text-[11px] font-mono text-slate-600 flex-1 min-w-0 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleCopyShareLink(item.id)}
                                className="px-2 py-1 text-[11px] font-bold text-[#0b2341] hover:bg-slate-200/70 rounded flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    <span className="text-emerald-700">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Card Footer Actions */}
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openTournament(item.id)}
                              className="px-3.5 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                              style={{
                                backgroundColor: primaryColor,
                                color: getContrastForeground(primaryColor),
                              }}
                            >
                              <Sliders className="w-3.5 h-3.5" />
                              <span>Edit &amp; Score</span>
                            </button>

                            <a
                              href={shareUrl}
                              onClick={(e) => {
                                e.preventDefault();
                                openTournament(item.id);
                              }}
                              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>View</span>
                            </a>
                          </div>

                          {isOwner && (
                            confirmDeleteId === item.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => handleDelete(item.id)}
                                  className="px-2.5 py-1.5 text-[11px] font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700 transition-colors"
                                >
                                  {deletingId === item.id ? '...' : 'Delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 text-[11px] text-slate-600 hover:text-slate-900"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                aria-label={`Delete ${item.name}`}
                                title="Delete tournament"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Super Admin Only: Creator Access Control Panel */}
              {isSuperAdmin && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 mt-8">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-700">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Site Administrator Controls</span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#0b2341]">
                        Tournament Creator Permissions
                      </h3>
                      <p className="text-xs text-slate-600 max-w-2xl">
                        Control who is allowed to create new tournaments on this platform. As site administrator, you always retain creation access.
                      </p>
                    </div>

                    <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 shrink-0 self-start">
                      <button
                        type="button"
                        disabled={isUpdatingCreatorPolicy}
                        onClick={() => handleCreatorPolicyChange('allowlist')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                          creatorAccessMode === 'allowlist'
                            ? 'bg-[#0b2341] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Approved Creators Only
                      </button>
                      <button
                        type="button"
                        disabled={isUpdatingCreatorPolicy}
                        onClick={() => handleCreatorPolicyChange('open')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                          creatorAccessMode === 'open'
                            ? 'bg-[#0b2341] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Any Google Account
                      </button>
                    </div>
                  </div>

                  {(creatorControlError || creatorActionMsg) && (
                    <div
                      className={`p-3 rounded-xl text-xs font-medium border ${
                        creatorControlError || creatorActionMsg?.error
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {creatorControlError || creatorActionMsg?.text}
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <form
                      onSubmit={handleAddCreatorSubmit}
                      className="lg:col-span-5 space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4"
                    >
                      <div className="text-xs font-bold text-slate-900">
                        Approve an Organizer Email
                      </div>
                      <div className="space-y-2.5 text-xs">
                        <input
                          type="email"
                          required
                          value={newCreatorEmail}
                          onChange={(e) => setNewCreatorEmail(e.target.value)}
                          placeholder="organizer@school.edu"
                          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                        <input
                          type="text"
                          value={newCreatorLabel}
                          onChange={(e) => setNewCreatorLabel(e.target.value)}
                          placeholder="Optional note (e.g. Athletic Director)"
                          maxLength={80}
                          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isAddingCreator || !newCreatorEmail.trim()}
                        className="w-full py-2 px-3.5 rounded-lg bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-sky-400" />
                        <span>{isAddingCreator ? 'Approving...' : 'Approve Creator'}</span>
                      </button>
                    </form>

                    <div className="lg:col-span-7 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800">
                          Approved Creator Allowlist ({approvedCreators.length})
                        </span>
                        <span className="text-slate-500">
                          {creatorAccessMode === 'allowlist'
                            ? 'Enforced on tournament creation'
                            : 'Allowlist standby (Open mode active)'}
                        </span>
                      </div>

                      {approvedCreators.length === 0 ? (
                        <div className="border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs text-slate-500">
                          No additional organizers added yet. Currently only Super Admin accounts can create new tournaments in allowlist mode.
                        </div>
                      ) : (
                        <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden bg-white">
                          {approvedCreators.map((c) => (
                            <div
                              key={c.email}
                              className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">
                                  {c.email}
                                </div>
                                {c.label && (
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {c.label}
                                  </div>
                                )}
                              </div>

                              {confirmRevokeCreator === c.email ? (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeCreator(c.email)}
                                    className="px-2.5 py-1 text-[11px] font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRevokeCreator(null)}
                                    className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                                  >
                                    Keep
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmRevokeCreator(c.email)}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg shrink-0"
                                >
                                  Revoke
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Create a Tournament Studio Section */}
        <section
          ref={createSectionRef}
          className="bg-white border-y border-slate-200 py-14 lg:py-16"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-8">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0b2341] tracking-tight">
                Create a Tournament
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1.5">
                Configure your format, venues, tiebreaker rules, and color palette. Every detail can be edited anytime after launch.
              </p>
            </div>

            <form
              onSubmit={handleCreateSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Left Builder Controls */}
              <div className="lg:col-span-8 space-y-8">
                {/* 01. Event Identity & Venue */}
                <div className="space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
                    01. Event Details &amp; Courts
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tournament Name
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Regional Varsity Championship 2026"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Division / Subtitle
                      </label>
                      <input
                        type="text"
                        value={subtitle}
                        onChange={(e) => setSubtitle(e.target.value)}
                        placeholder="e.g. Senior Boys · Division I"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tournament Dates
                      </label>
                      <input
                        type="text"
                        value={dates}
                        onChange={(e) => setDates(e.target.value)}
                        placeholder="e.g. Nov 19 – 21, 2026"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Host School / Venue
                      </label>
                      <input
                        type="text"
                        value={mainVenue}
                        onChange={(e) => setMainVenue(e.target.value)}
                        placeholder="e.g. Oakridge Athletics Complex"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        City / Location
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. London, ON"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Courts / Gyms (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={courtsText}
                        onChange={(e) => setCourtsText(e.target.value)}
                        placeholder="Court 1, Court 2, Court 3, Court 4"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                      />
                    </div>
                  </div>
                </div>

                {/* 02. Format & Tiebreaker Rules */}
                <div className="space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
                    02. Competition Format &amp; Tiebreakers
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        {
                          mode: 'pool_then_bracket',
                          title: 'Pool Play -> Bracket',
                          desc: 'Round-robin pools seeding into Championship & Consolation brackets.',
                        },
                        {
                          mode: 'pool_repool_bracket',
                          title: 'Pools -> Re-Pools -> Bracket',
                          desc: 'Stage 1 pools feed Stage 2 Championship & Consolation re-pools, then playoffs.',
                        },
                        {
                          mode: 'power_pools_bracket',
                          title: 'Power Pools -> Bracket',
                          desc: 'Top seeds battle in Power Pool A while lower pools play for crossover spots.',
                        },
                        {
                          mode: 'pool_placement',
                          title: 'Pools -> Full Placement Brackets',
                          desc: 'Every team advances after pool play into Gold Championship or Silver Placement tiers.',
                        },
                        {
                          mode: 'bracket_only',
                          title: 'Single-Elimination Bracket',
                          desc: 'Direct seeded knockout bracket with optional Consolation & Bronze Final.',
                        },
                        {
                          mode: 'double_elimination',
                          title: 'Double-Elimination Bracket',
                          desc: 'Winners & Losers brackets — teams must lose twice to be eliminated.',
                        },
                        {
                          mode: 'pool_only',
                          title: 'Single Round-Robin Pools',
                          desc: 'Pure pool competition crowned directly by standings and tiebreaker order.',
                        },
                        {
                          mode: 'round_robin_double',
                          title: 'Double Round-Robin League',
                          desc: 'Every pool opponent plays twice (home & away) before crowning the champion.',
                        },
                      ] as { mode: TournamentFormatMode; title: string; desc: string }[]
                    ).map((opt) => {
                      const active = formatMode === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          onClick={() => handleFormatPresetSelect(opt.mode)}
                          className={`text-left p-4 rounded-xl border transition-colors ${
                            active
                              ? 'border-[#0b2341] bg-sky-50/70'
                              : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-bold text-slate-900">
                              {opt.title}
                            </span>
                            {active && <Check className="w-4 h-4 text-[#0b2341] shrink-0" />}
                          </div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Teams (2–64)
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={64}
                        value={teamCount}
                        onChange={(e) =>
                          setTeamCount(Math.max(2, Math.min(64, Number(e.target.value) || 2)))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    {!isSelectedDirectBracket && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                          Pools (1–8)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={8}
                          value={poolCount}
                          onChange={(e) =>
                            setPoolCount(Math.max(1, Math.min(8, Number(e.target.value) || 1)))
                          }
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                    )}

                    {!isSelectedDirectBracket && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                          Pool Sets
                        </label>
                        <select
                          value={poolBestOf}
                          onChange={(e) => setPoolBestOf(Number(e.target.value) as 3 | 5)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        >
                          <option value={3}>Best of 3</option>
                          <option value={5}>Best of 5</option>
                        </select>
                      </div>
                    )}

                    {!isSelectedPoolOnly && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                          Playoff Sets
                        </label>
                        <select
                          value={playoffBestOf}
                          onChange={(e) => setPlayoffBestOf(Number(e.target.value) as 3 | 5)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                        >
                          <option value={3}>Best of 3</option>
                          <option value={5}>Best of 5</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {!isSelectedPoolOnly && formatMode !== 'double_elimination' && (
                    <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-700 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeConsolationBracket}
                          onChange={(e) => setIncludeConsolationBracket(e.target.checked)}
                          className="rounded border-slate-300 text-[#0b2341] focus:ring-sky-500"
                        />
                        <span>Include Consolation Bracket</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeBronzeMatch}
                          onChange={(e) => setIncludeBronzeMatch(e.target.checked)}
                          className="rounded border-slate-300 text-[#0b2341] focus:ring-sky-500"
                        />
                        <span>Include Bronze Medal Match</span>
                      </label>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Tiebreaker Protocol Preset
                      </label>
                      <select
                        value={tiebreakPresetId}
                        onChange={(e) => setTiebreakPresetId(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        {TIEBREAK_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Starting Team Slots
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPopulateSampleTeams(false)}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                            !populateSampleTeams
                              ? 'border-[#0b2341] bg-[#0b2341] text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Blank Seed Slots
                        </button>
                        <button
                          type="button"
                          onClick={() => setPopulateSampleTeams(true)}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                            populateSampleTeams
                              ? 'border-[#0b2341] bg-[#0b2341] text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Demo Roster
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 03. Palette & Tournament Logo */}
                <div className="space-y-4">
                  <h3 className="font-display text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
                    03. Brand Palette &amp; Tournament Logo
                  </h3>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {TOURNAMENT_THEME_PRESETS.map((preset) => {
                      const isSelected = theme.presetId === preset.presetId;
                      return (
                        <button
                          key={preset.presetId}
                          type="button"
                          onClick={() => setTheme({ ...preset })}
                          className={`p-2.5 rounded-xl border text-left transition-colors ${
                            isSelected
                              ? 'border-[#0b2341] bg-slate-50 ring-1 ring-[#0b2341]'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <span
                              className="w-5 h-5 rounded-md border border-black/10"
                              style={{ backgroundColor: preset.primary }}
                            />
                            <span
                              className="w-5 h-5 rounded-md border border-black/10"
                              style={{ backgroundColor: preset.accent }}
                            />
                          </div>
                          <div className="text-[11px] font-semibold text-slate-800 truncate">
                            {preset.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-5 pt-1">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-slate-400" />
                        <span>Primary:</span>
                      </label>
                      <input
                        type="color"
                        value={theme.primary}
                        onChange={(e) =>
                          setTheme(buildThemeFromCustomColors(e.target.value, theme.accent))
                        }
                        className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-slate-600">Accent:</label>
                      <input
                        type="color"
                        value={theme.accent}
                        onChange={(e) =>
                          setTheme(buildThemeFromCustomColors(theme.primary, e.target.value))
                        }
                        className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{logoUrl ? 'Change Tournament Logo' : 'Upload Tournament Logo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoFileChange}
                          className="sr-only"
                        />
                      </label>
                      {logoUrl && (
                        <button
                          type="button"
                          onClick={() => setLogoUrl('')}
                          className="text-xs text-rose-600 hover:text-rose-700 font-medium"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Live Preview & Create CTA */}
              <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
                <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50">
                  {/* Simulated Tournament Header */}
                  <div
                    className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider truncate"
                    style={{ backgroundColor: theme.accent, color: previewAccentFg }}
                  >
                    {subtitle || 'Championship Division'}
                  </div>
                  <div
                    className="p-5 space-y-3"
                    style={{ backgroundColor: theme.primary, color: previewPrimaryFg }}
                  >
                    <div className="flex items-center gap-3">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt="Tournament logo preview"
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-xl object-contain bg-white p-1 shrink-0"
                        />
                      ) : (
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-extrabold text-sm bg-white/15 shrink-0"
                          style={{ border: `2px solid ${theme.accent}` }}
                        >
                          {(name || 'TH')
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w) => w[0] || '')
                            .join('')
                            .toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-base leading-tight truncate">
                          {name || 'Untitled Tournament'}
                        </div>
                        <div className="text-xs opacity-80 flex items-center gap-2 mt-1 truncate">
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span className="truncate">{dates || 'Dates TBD'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/15 text-xs opacity-90 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>{mainVenue || 'Host Venue'}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3 shrink-0" />
                        <span>{teamCount} Teams</span>
                      </span>
                    </div>
                  </div>

                  {/* Summary Specs */}
                  <div className="p-5 space-y-3 bg-white text-xs text-slate-600">
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span>Format</span>
                      <span className="font-semibold text-slate-900">
                        {formatModeLabel(formatMode)}
                      </span>
                    </div>
                    {!isSelectedDirectBracket && (
                      <div className="flex items-center justify-between py-1 border-b border-slate-100">
                        <span>Initial Pools</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {poolCount} Pools
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span>Assigned Courts</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {previewVenuesCount} Courts
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span>Spectator Link</span>
                      <span className="font-semibold text-emerald-700">Auto-Generated</span>
                    </div>

                    {isAuthenticated && !canCreateTournament && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span>Creator Access Required</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                          Signed in as <strong>{userEmail}</strong>. Tournament creation is currently limited to approved organizers. Ask the site administrator to approve your Google email.
                        </p>
                      </div>
                    )}

                    {createError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                        {createError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isCreating || (isAuthenticated && !canCreateTournament)}
                      className="w-full py-3 px-4 rounded-xl font-bold text-sm transition-opacity hover:opacity-95 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{ backgroundColor: theme.primary, color: previewPrimaryFg }}
                    >
                      {isCreating ? (
                        <span>Creating Tournament...</span>
                      ) : isAuthenticated ? (
                        !canCreateTournament ? (
                          <>
                            <Lock className="w-4 h-4" />
                            <span>Creator Access Restricted</span>
                          </>
                        ) : (
                          <>
                            <span>Launch Tournament</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )
                      ) : (
                        <>
                          <LogIn className="w-4 h-4" />
                          <span>Sign in with Google &amp; Launch</span>
                        </>
                      )}
                    </button>

                    <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                      Saved under your Google account in Firebase so you can edit on any device and share the live link.
                    </p>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </section>

        {/* Workflow Overview Section */}
        <section
          ref={formatsSectionRef}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2">
              <div className="font-mono text-xs font-bold text-sky-700">01. Multi-Event Account</div>
              <h3 className="font-display text-lg font-bold text-[#0b2341]">
                Every tournament in one workspace
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Sign in once with Google to create new events, switch between tournaments across seasons, and invite court scorekeepers as co-convenors.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs font-bold text-sky-700">02. Real-Time Scoring</div>
              <h3 className="font-display text-lg font-bold text-[#0b2341]">
                Automatic standings &amp; brackets
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Enter set scores on any phone or laptop. Head-to-head matrices, customizable tiebreakers, re-pools, and playoff matchups update instantly.
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs font-bold text-sky-700">03. Instant Spectator Link</div>
              <h3 className="font-display text-lg font-bold text-[#0b2341]">
                Shareable URL with zero login
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Each created tournament gets a unique link (`/?t=...`). Spectators open it on mobile to follow live scores, gym assignments, and printable PDF results.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="font-display font-bold text-slate-800">Tournament Hub</div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => scrollTo(createSectionRef)}
              className="hover:text-slate-900 transition-colors"
            >
              Create Tournament
            </button>
            <button
              type="button"
              onClick={() => scrollTo(mySectionRef)}
              className="hover:text-slate-900 transition-colors"
            >
              My Tournaments
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
