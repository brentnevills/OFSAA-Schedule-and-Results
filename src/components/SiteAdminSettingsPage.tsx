import React, { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_SITE_DEFAULTS,
  MAIN_SITE_ADMIN_EMAIL,
  SiteDefaultsSettings,
  useTournament,
  extractSaveErrorMessage,
} from '../context/TournamentContext';
import { TournamentFormatMode } from '../types/tournament';
import { TOURNAMENT_THEME_PRESETS } from '../utils/themeUtils';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';

type AdminSettingsSection = 'creators' | 'defaults' | 'tournaments';

const FORMAT_OPTIONS: { value: TournamentFormatMode; label: string }[] = [
  { value: 'pool_then_bracket', label: 'Pool Play -> Bracket' },
  { value: 'pool_repool_bracket', label: 'Pools -> Re-Pools -> Bracket' },
  { value: 'power_pools_bracket', label: 'Power Pools -> Bracket' },
  { value: 'pool_placement', label: 'Pools -> Full Placement Brackets' },
  { value: 'bracket_only', label: 'Single-Elimination Bracket' },
  { value: 'double_elimination', label: 'Double-Elimination Bracket' },
  { value: 'pool_only', label: 'Single Round-Robin Pools' },
  { value: 'round_robin_double', label: 'Double Round-Robin League' },
  { value: 'custom', label: 'Custom / Hybrid Draw' },
];

export const SiteAdminSettingsPage: React.FC = () => {
  const {
    isSuperAdmin,
    userEmail,
    userDisplayName,
    convenorUid,
    goHome,
    logout,
    openTournament,
    deleteTournament,
    getShareableUrl,
    creatorAccessMode,
    approvedCreators,
    creatorControlError,
    setCreatorAccessMode,
    addApprovedCreator,
    removeApprovedCreator,
    siteDefaults,
    saveSiteDefaults,
    allSiteTournaments,
    allSiteTournamentsLoading,
    allSiteTournamentsError,
  } = useTournament();

  const [activeSection, setActiveSection] = useState<AdminSettingsSection>('creators');

  // Creator Access & Allowlist state
  const [newCreatorEmail, setNewCreatorEmail] = useState('');
  const [newCreatorLabel, setNewCreatorLabel] = useState('');
  const [creatorSearch, setCreatorSearch] = useState('');
  const [isUpdatingPolicy, setIsUpdatingPolicy] = useState(false);
  const [isAddingCreator, setIsAddingCreator] = useState(false);
  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);
  const [creatorMsg, setCreatorMsg] = useState<{ text: string; error?: boolean } | null>(null);

  // Platform Defaults form state
  const [defaultsDraft, setDefaultsDraft] = useState<Omit<SiteDefaultsSettings, 'updatedAt'>>({
    hubTitle: siteDefaults.hubTitle,
    defaultSubtitle: siteDefaults.defaultSubtitle,
    defaultFormat: siteDefaults.defaultFormat,
    defaultPoolBestOf: siteDefaults.defaultPoolBestOf,
    defaultPlayoffBestOf: siteDefaults.defaultPlayoffBestOf,
    defaultThemePresetId: siteDefaults.defaultThemePresetId,
    accessContactNote: siteDefaults.accessContactNote,
  });
  const [isSavingDefaults, setIsSavingDefaults] = useState(false);
  const [defaultsMsg, setDefaultsMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    setDefaultsDraft({
      hubTitle: siteDefaults.hubTitle,
      defaultSubtitle: siteDefaults.defaultSubtitle,
      defaultFormat: siteDefaults.defaultFormat,
      defaultPoolBestOf: siteDefaults.defaultPoolBestOf,
      defaultPlayoffBestOf: siteDefaults.defaultPlayoffBestOf,
      defaultThemePresetId: siteDefaults.defaultThemePresetId,
      accessContactNote: siteDefaults.accessContactNote,
    });
  }, [siteDefaults]);

  // Hosted Tournaments Oversight state
  const [tournamentSearch, setTournamentSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [oversightMsg, setOversightMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const filteredCreators = useMemo(() => {
    const q = creatorSearch.trim().toLowerCase();
    if (!q) return approvedCreators;
    return approvedCreators.filter(
      (c) =>
        c.email.toLowerCase().includes(q) || (c.label || '').toLowerCase().includes(q)
    );
  }, [approvedCreators, creatorSearch]);

  const filteredTournaments = useMemo(() => {
    const q = tournamentSearch.trim().toLowerCase();
    if (!q) return allSiteTournaments;
    return allSiteTournaments.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.ownerEmail || '').toLowerCase().includes(q) ||
        (t.location || '').toLowerCase().includes(q) ||
        (t.mainVenue || '').toLowerCase().includes(q)
    );
  }, [allSiteTournaments, tournamentSearch]);

  const handlePolicyToggle = async (mode: 'allowlist' | 'open') => {
    setIsUpdatingPolicy(true);
    setCreatorMsg(null);
    const res = await setCreatorAccessMode(mode);
    setIsUpdatingPolicy(false);
    if (res.ok) {
      setCreatorMsg({
        text:
          mode === 'allowlist'
            ? 'Creator access restricted to approved accounts only.'
            : 'Creator access opened to any signed-in verified Google account.',
      });
    } else {
      setCreatorMsg({ text: res.error || 'Unable to update creator policy.', error: true });
    }
  };

  const handleAddCreator = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatorMsg(null);
    setIsAddingCreator(true);
    const res = await addApprovedCreator(newCreatorEmail, newCreatorLabel);
    setIsAddingCreator(false);
    if (res.ok) {
      setCreatorMsg({
        text: `Approved ${newCreatorEmail.trim().toLowerCase()} to create tournaments.`,
      });
      setNewCreatorEmail('');
      setNewCreatorLabel('');
    } else {
      setCreatorMsg({ text: res.error || 'Could not add approved creator.', error: true });
    }
  };

  const handleRevokeCreator = async (email: string) => {
    setCreatorMsg(null);
    const res = await removeApprovedCreator(email);
    setConfirmRevokeEmail(null);
    if (res.ok) {
      setCreatorMsg({ text: `Revoked tournament creation permission for ${email}.` });
    } else {
      setCreatorMsg({ text: res.error || 'Could not revoke permission.', error: true });
    }
  };

  const handleSaveDefaults = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingDefaults(true);
    setDefaultsMsg(null);
    const res = await saveSiteDefaults(defaultsDraft);
    setIsSavingDefaults(false);
    if (res.ok) {
      setDefaultsMsg({ text: 'Saved site defaults and restricted-access messaging.' });
    } else {
      setDefaultsMsg({ text: res.error || 'Failed to save site defaults.', error: true });
    }
  };

  const handleResetDefaults = () => {
    setDefaultsDraft({
      hubTitle: DEFAULT_SITE_DEFAULTS.hubTitle,
      defaultSubtitle: DEFAULT_SITE_DEFAULTS.defaultSubtitle,
      defaultFormat: DEFAULT_SITE_DEFAULTS.defaultFormat,
      defaultPoolBestOf: DEFAULT_SITE_DEFAULTS.defaultPoolBestOf,
      defaultPlayoffBestOf: DEFAULT_SITE_DEFAULTS.defaultPlayoffBestOf,
      defaultThemePresetId: DEFAULT_SITE_DEFAULTS.defaultThemePresetId,
      accessContactNote: DEFAULT_SITE_DEFAULTS.accessContactNote,
    });
    setDefaultsMsg(null);
  };

  const handleCopyLink = async (id: string) => {
    try {
      await navigator.clipboard.writeText(getShareableUrl(id));
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2500);
    } catch {
      setCopiedId(id);
    }
  };

  const handleDeleteTournament = async (id: string, title: string) => {
    setDeletingId(id);
    setOversightMsg(null);
    try {
      await deleteTournament(id);
      setConfirmDeleteId(null);
      setOversightMsg({ text: `Deleted tournament "${title}".` });
    } catch (err) {
      setOversightMsg({ text: extractSaveErrorMessage(err), error: true });
    } finally {
      setDeletingId(null);
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-slate-400 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            Site Administrator Access Required
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            This settings page is restricted to the main site administrator account ({MAIN_SITE_ADMIN_EMAIL}).
          </p>
          <button
            type="button"
            onClick={goHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-sky-400" />
            <span>Back to Tournament Hub</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* Top Admin Header */}
      <header className="bg-[#0b2341] text-white border-b-2 border-sky-400 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={goHome}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Tournament Hub</span>
              <span className="sm:hidden">Hub</span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-extrabold tracking-tight truncate">
                  Site Admin Settings
                </div>
                <div className="text-[11px] text-sky-200/80 truncate hidden sm:block">
                  {siteDefaults.hubTitle} · Main Administrator Workspace
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex flex-col items-end text-right">
              <span className="text-xs font-bold text-white">{userEmail}</span>
              <span className="text-[10px] font-semibold text-sky-300 uppercase tracking-wider">
                Main Site Admin
              </span>
            </div>
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-2 text-xs font-bold text-white bg-white/10 hover:bg-rose-600/80 border border-white/15 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Summary & Identity Header */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700">
              <Settings className="w-4 h-4" />
              <span>Platform Administration</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight">
              Main Site Administrator Settings
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Signed in as <strong className="text-slate-900">{userDisplayName || userEmail}</strong> ({MAIN_SITE_ADMIN_EMAIL}). Control tournament creation permissions, site-wide defaults, and hosted events.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500">Creation Mode</div>
              <div className="font-display text-sm font-bold text-[#0b2341] mt-0.5">
                {creatorAccessMode === 'allowlist' ? 'Allowlist' : 'Open'}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500">Approved</div>
              <div className="font-display text-sm font-bold text-[#0b2341] mt-0.5 tabular-nums">
                {approvedCreators.length}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500">Tournaments</div>
              <div className="font-display text-sm font-bold text-[#0b2341] mt-0.5 tabular-nums">
                {allSiteTournamentsLoading ? '…' : allSiteTournaments.length}
              </div>
            </div>
          </div>
        </section>

        {/* Section Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            {
              id: 'creators' as const,
              label: 'Creator Permissions & Allowlist',
              icon: <Users className="w-4 h-4" />,
            },
            {
              id: 'defaults' as const,
              label: 'Hub & Default Settings',
              icon: <Sliders className="w-4 h-4" />,
            },
            {
              id: 'tournaments' as const,
              label: `All Hosted Tournaments (${allSiteTournaments.length})`,
              icon: <Globe className="w-4 h-4" />,
            },
          ].map((tab) => {
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors border ${
                  active
                    ? 'bg-[#0b2341] text-white border-[#0b2341] shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* SECTION 1: CREATOR PERMISSIONS & ALLOWLIST */}
        {activeSection === 'creators' && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#0b2341]">
                  Tournament Creation Policy
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
                  Choose whether only approved organizers can create new tournaments or any signed-in Google account can launch an event. {MAIN_SITE_ADMIN_EMAIL} always has full access.
                </p>
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 shrink-0 self-start">
                <button
                  type="button"
                  disabled={isUpdatingPolicy}
                  onClick={() => handlePolicyToggle('allowlist')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    creatorAccessMode === 'allowlist'
                      ? 'bg-[#0b2341] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Approved Creators Only
                </button>
                <button
                  type="button"
                  disabled={isUpdatingPolicy}
                  onClick={() => handlePolicyToggle('open')}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    creatorAccessMode === 'open'
                      ? 'bg-[#0b2341] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Any Google Account
                </button>
              </div>
            </div>

            {(creatorControlError || creatorMsg) && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium border ${
                  creatorControlError || creatorMsg?.error
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {creatorControlError || creatorMsg?.text}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Add Creator Form */}
              <form
                onSubmit={handleAddCreator}
                className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3.5"
              >
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Approve an Organizer Email
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Grant a verified Google account permission to create and host tournaments.
                  </p>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Google Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={newCreatorEmail}
                      onChange={(e) => setNewCreatorEmail(e.target.value)}
                      placeholder="organizer@school.edu"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Role / Organization Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={newCreatorLabel}
                      onChange={(e) => setNewCreatorLabel(e.target.value)}
                      placeholder="e.g. Regional Convenor · Athletics"
                      maxLength={80}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isAddingCreator || !newCreatorEmail.trim()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <UserPlus className="w-4 h-4 text-sky-400" />
                  <span>{isAddingCreator ? 'Approving...' : 'Approve Creator'}</span>
                </button>
              </form>

              {/* Allowlist Table */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Approved Creator Allowlist ({approvedCreators.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      {creatorAccessMode === 'allowlist'
                        ? 'Enforced when creating new tournaments.'
                        : 'Saved in standby while Open mode is active.'}
                    </p>
                  </div>

                  {approvedCreators.length > 0 && (
                    <div className="relative sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={creatorSearch}
                        onChange={(e) => setCreatorSearch(e.target.value)}
                        placeholder="Filter emails..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  )}
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white divide-y divide-slate-200">
                  {/* Pinned Main Site Admin row */}
                  <div className="px-4 py-3 bg-sky-50/60 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#0b2341] truncate">
                        {MAIN_SITE_ADMIN_EMAIL}
                      </div>
                      <div className="text-[11px] text-sky-800">
                        Main Site Administrator · Permanent Creation &amp; Admin Privileges
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#0b2341] text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                      Main Admin
                    </span>
                  </div>

                  {filteredCreators.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      {approvedCreators.length === 0
                        ? 'No additional approved creators added yet.'
                        : 'No approved creators match your filter.'}
                    </div>
                  ) : (
                    filteredCreators.map((c) => (
                      <div
                        key={c.email}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{c.email}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {[
                              c.label || 'Approved Organizer',
                              c.addedAt ? `Added ${c.addedAt.slice(0, 10)}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>

                        {confirmRevokeEmail === c.email ? (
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
                              onClick={() => setConfirmRevokeEmail(null)}
                              className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmRevokeEmail(c.email)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg shrink-0"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* SECTION 2: HUB & DEFAULT SETTINGS */}
        {activeSection === 'defaults' && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="font-display text-lg font-bold text-[#0b2341]">
                Hub Identity &amp; New-Tournament Defaults
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Customize the public hub title, default starter settings in the Create Studio, and the contact message displayed when creation is restricted.
              </p>
            </div>

            {defaultsMsg && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium border ${
                  defaultsMsg.error
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {defaultsMsg.text}
              </div>
            )}

            <form onSubmit={handleSaveDefaults} className="space-y-5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Platform Hub Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={defaultsDraft.hubTitle}
                    onChange={(e) =>
                      setDefaultsDraft({ ...defaultsDraft, hubTitle: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Default Tournament Subtitle
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={defaultsDraft.defaultSubtitle}
                    onChange={(e) =>
                      setDefaultsDraft({ ...defaultsDraft, defaultSubtitle: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Default Format Mode
                  </label>
                  <select
                    value={defaultsDraft.defaultFormat}
                    onChange={(e) =>
                      setDefaultsDraft({
                        ...defaultsDraft,
                        defaultFormat: e.target.value as TournamentFormatMode,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  >
                    {FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Default Color Palette Preset
                  </label>
                  <select
                    value={defaultsDraft.defaultThemePresetId}
                    onChange={(e) =>
                      setDefaultsDraft({ ...defaultsDraft, defaultThemePresetId: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  >
                    {TOURNAMENT_THEME_PRESETS.map((p) => (
                      <option key={p.presetId} value={p.presetId}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Default Pool Play Match Length
                  </label>
                  <select
                    value={defaultsDraft.defaultPoolBestOf}
                    onChange={(e) =>
                      setDefaultsDraft({
                        ...defaultsDraft,
                        defaultPoolBestOf: Number(e.target.value) as 3 | 5,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  >
                    <option value={3}>Best of 3 Sets</option>
                    <option value={5}>Best of 5 Sets</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Default Playoff Match Length
                  </label>
                  <select
                    value={defaultsDraft.defaultPlayoffBestOf}
                    onChange={(e) =>
                      setDefaultsDraft({
                        ...defaultsDraft,
                        defaultPlayoffBestOf: Number(e.target.value) as 3 | 5,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  >
                    <option value={3}>Best of 3 Sets</option>
                    <option value={5}>Best of 5 Sets</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">
                  Restricted Creator Notice (Shown to Non-Approved Accounts)
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={defaultsDraft.accessContactNote}
                  onChange={(e) =>
                    setDefaultsDraft({ ...defaultsDraft, accessContactNote: e.target.value })
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="text-[11px] text-slate-500">
                  {siteDefaults.updatedAt
                    ? `Last saved: ${new Date(siteDefaults.updatedAt).toLocaleString()}`
                    : 'Using factory site defaults'}
                  {convenorUid ? ` · Admin UID: ${convenorUid.slice(0, 10)}…` : ''}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Form</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingDefaults}
                    className="px-5 py-2 rounded-xl bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Save className="w-3.5 h-3.5 text-sky-400" />
                    <span>{isSavingDefaults ? 'Saving...' : 'Save Site Defaults'}</span>
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* SECTION 3: ALL HOSTED TOURNAMENTS OVERSIGHT */}
        {activeSection === 'tournaments' && (
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0b2341]">
                  All Hosted Tournaments ({allSiteTournaments.length})
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  View live events, copy spectator links, or remove tournaments hosted on the site.
                </p>
              </div>

              <div className="relative sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tournamentSearch}
                  onChange={(e) => setTournamentSearch(e.target.value)}
                  placeholder="Search by title, owner email, or ID..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {(allSiteTournamentsError || oversightMsg) && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium border ${
                  allSiteTournamentsError || oversightMsg?.error
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {allSiteTournamentsError || oversightMsg?.text}
              </div>
            )}

            {allSiteTournamentsLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading hosted tournaments...
              </div>
            ) : filteredTournaments.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Trophy className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-bold text-slate-800">
                  {allSiteTournaments.length === 0
                    ? 'No tournaments found in Firestore'
                    : 'No tournaments match your search'}
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                {filteredTournaments.map((item) => {
                  const pct =
                    item.matchCount > 0
                      ? Math.round((item.completedMatchCount / item.matchCount) * 100)
                      : 0;
                  const isCopied = copiedId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                            {item.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] text-slate-600">
                            {item.id}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span>
                            Owner:{' '}
                            <strong className="text-slate-800">
                              {item.ownerEmail || 'Legacy / Unknown'}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.teamCount} Teams</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {item.completedMatchCount}/{item.matchCount} Matches ({pct}%)
                          </span>
                          {item.dates && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.dates}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(item.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Link</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openTournament(item.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                          <span>Open</span>
                        </button>

                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDeleteTournament(item.id, item.name)}
                              className="px-2.5 py-1.5 text-[11px] font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700"
                            >
                              {deletingId === item.id ? '...' : 'Confirm'}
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
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
