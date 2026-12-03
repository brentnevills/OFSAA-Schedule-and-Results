import React, { useState, useEffect } from 'react';
import { useTournament, extractSaveErrorMessage } from '../context/TournamentContext';
import {
  DayConfig,
  Match,
  MatchStage,
  RuleSection,
  TiebreakConfig,
  TournamentFormatMode,
  TournamentRulesConfig,
  TournamentStructureConfig,
  TournamentTheme,
} from '../types/tournament';
import {
  DEFAULT_TIEBREAK_CONFIG,
  getPoolLetters,
} from '../utils/tiebreakerEngine';
import { TiebreakerBuilder } from './TiebreakerBuilder';
import {
  DEFAULT_TOURNAMENT_THEME,
  TOURNAMENT_THEME_PRESETS,
  buildThemeFromCustomColors,
} from '../utils/themeUtils';
import {
  formatMinutesToTime,
  parseTimeToMinutesSafe,
} from '../utils/tournamentGenerator';
import { DEFAULT_DAY_LABELS, DEFAULT_RULES_CONTENT, getStructureForFormat } from '../data/defaultData';
import { TeamLogo } from './TeamLogo';
import { GymSelector } from './GymSelector';
import { TimeSelector } from './TimeSelector';
import {
  Sparkles,
  Upload,
  Check,
  Edit3,
  Save,
  Lock,
  UserPlus,
  Users,
  MapPin,
  ShieldCheck,
  Plus,
  Trash2,
  RefreshCw,
  Building,
  Search,
  Palette,
  Sliders,
  ListOrdered,
  Calendar,
  Clock,
  Download,
  RotateCcw,
  BookOpen,
  Image as ImageIcon,
  Link2,
  Copy,
} from 'lucide-react';

interface MatchTimeInputCellProps {
  currentTime?: string;
  onSaveTime: (newTime: string) => void;
}

const MatchTimeInputCell: React.FC<MatchTimeInputCellProps> = ({
  currentTime = '9:00 AM',
  onSaveTime,
}) => {
  const [val, setVal] = useState(currentTime);

  useEffect(() => {
    setVal(currentTime);
  }, [currentTime]);

  const handleBlur = () => {
    const trimmed = val.trim();
    if (trimmed && trimmed !== currentTime) {
      onSaveTime(trimmed);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

  return (
    <input
      type="text"
      value={val}
      onChange={(e) => setVal(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder="e.g. 9:00 AM"
      className="mt-1 bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs font-mono font-bold text-slate-800 w-24 focus:outline-none focus:ring-1 focus:ring-sky-500 shadow-2xs transition"
      title="Type new time and press Enter or click away to save"
    />
  );
};

async function compressBrandLogoFile(file: File): Promise<string> {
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

interface ConvenorAdminViewProps {
  onOpenScoreModal: (match: Match) => void;
  onOpenTeamModal: (teamId: string) => void;
}

export const ConvenorAdminView: React.FC<ConvenorAdminViewProps> = ({
  onOpenScoreModal,
  onOpenTeamModal,
}) => {
  const {
    tournament,
    loadDemoData,
    resetToSkeleton,
    applyTournamentFormatConfig,
    importTournamentJson,
    updateTournamentInfo,
    updateTheme,
    updateTiebreakConfig,
    updateRulesContent,
    updateDayLabels,
    isPrimaryAdmin,
    isSuperAdmin,
    isPreviewMode,
    activePreviewDraftId,
    deletePreviewDraft,
    exitTournamentPreview,
    deleteTournament,
    convenorEmail,
    convenorUid,
    coConvenors,
    addCoConvenor,
    removeCoConvenor,
    updateVenues,
    applyVenuesToSchedule,
    updateMatchCourt,
    updateMatch,
    addCustomMatch,
    deleteMatch,
    updateTeam,
    updateTeamSeed,
    deleteTeamById,
    teamsMap,
    isCloudConnected,
    cloudStatus,
    cloudError,
    getShareableUrl,
  } = useTournament();

  const [copiedSpectatorUrl, setCopiedSpectatorUrl] = useState(false);

  const [activeAdminTab, setActiveAdminTab] = useState<
    'roster' | 'scores' | 'schedule' | 'settings' | 'backup'
  >('roster');

  const [actionBanner, setActionBanner] = useState<{ text: string; error?: boolean } | null>(null);

  const showBanner = (text: string, error = false) => {
    setActionBanner({ text, error });
    if (!error) {
      setTimeout(() => setActionBanner(null), 4500);
    }
  };

  // --- Roster State ---
  const [teamSearch, setTeamSearch] = useState('');
  const [confirmDeleteTeamId, setConfirmDeleteTeamId] = useState<string | null>(null);

  // --- Scorekeeper Filters & Add Match State ---
  const [scoreFilterStatus, setScoreFilterStatus] = useState<'ALL' | 'pending' | 'final'>('ALL');
  const [scoreFilterDay, setScoreFilterDay] = useState<number | 'ALL'>('ALL');
  const [scoreFilterPool, setScoreFilterPool] = useState<string>('ALL');
  const [scoreFilterCourt, setScoreFilterCourt] = useState<string>('ALL');
  const [scoreSearch, setScoreSearch] = useState('');
  const [confirmDeleteMatchId, setConfirmDeleteMatchId] = useState<string | null>(null);

  const [showAddMatchForm, setShowAddMatchForm] = useState(false);
  const [newMatchStage, setNewMatchStage] = useState<MatchStage>('pool');
  const [newMatchPool, setNewMatchPool] = useState<string>('A');
  const [newMatchName, setNewMatchName] = useState<string>('');
  const [newMatchDay, setNewMatchDay] = useState<number>(1);
  const [newMatchTime, setNewMatchTime] = useState<string>('9:00 AM');
  const [newMatchCourt, setNewMatchCourt] = useState<string>(tournament.venues[0] || 'Court 1');
  const [newMatchBestOf, setNewMatchBestOf] = useState<1 | 3 | 5>(3);
  const [newMatchChallengeRank, setNewMatchChallengeRank] = useState<number>(2);
  const [newMatchTeam1, setNewMatchTeam1] = useState<string>(tournament.teams[0]?.id || 'TBD');
  const [newMatchTeam2, setNewMatchTeam2] = useState<string>(tournament.teams[1]?.id || 'TBD');
  const [isAddingMatch, setIsAddingMatch] = useState(false);

  // --- Courts, Days & Batch Time Schedule State ---
  const [scheduleFilterDay, setScheduleFilterDay] = useState<number | 'ALL'>('ALL');
  const [scheduleFilterStage, setScheduleFilterStage] = useState<'ALL' | 'pool' | 'repool' | 'playoffs'>('ALL');
  const [scheduleSearch, setScheduleSearch] = useState('');

  const [courtList, setCourtList] = useState<string[]>(() =>
    tournament.venues && tournament.venues.length > 0
      ? [...tournament.venues]
      : ['Court 1', 'Court 2', 'Court 3', 'Court 4']
  );
  const [newCourtInput, setNewCourtInput] = useState('');
  const [confirmDistributeCourts, setConfirmDistributeCourts] = useState(false);

  const [dayListDraft, setDayListDraft] = useState<DayConfig[]>(() =>
    tournament.dayLabels && tournament.dayLabels.length > 0
      ? tournament.dayLabels.map((d) => ({ ...d }))
      : [...DEFAULT_DAY_LABELS]
  );

  const [batchDay, setBatchDay] = useState<number>(1);
  const [batchStartTime, setBatchStartTime] = useState<string>(
    tournament.structureConfig?.defaultStartTime || '9:00 AM'
  );
  const [batchIntervalMin, setBatchIntervalMin] = useState<number>(
    tournament.structureConfig?.slotMinutes || 75
  );
  const [batchRotateCourts, setBatchRotateCourts] = useState<boolean>(true);
  const [isBatchUpdating, setIsBatchUpdating] = useState<boolean>(false);

  useEffect(() => {
    if (tournament.venues && tournament.venues.length > 0) {
      setCourtList([...tournament.venues]);
      setNewCourtInput('');
    }
  }, [tournament.venues]);

  useEffect(() => {
    if (tournament.dayLabels && tournament.dayLabels.length > 0) {
      setDayListDraft(tournament.dayLabels.map((d) => ({ ...d })));
    }
  }, [tournament.dayLabels]);

  // --- Settings: Info & Brand Logo ---
  const [tournName, setTournName] = useState(tournament.name);
  const [tournSubtitle, setTournSubtitle] = useState(tournament.subtitle || '');
  const [tournMainVenue, setTournMainVenue] = useState(tournament.mainVenue);
  const [tournLocation, setTournLocation] = useState(tournament.location);
  const [tournDates, setTournDates] = useState(tournament.dates);
  const [tournClassification, setTournClassification] = useState(tournament.classification);
  const [tournGender, setTournGender] = useState(tournament.gender);
  const [tournYear, setTournYear] = useState(String(tournament.year));
  const [tournLogoUrl, setTournLogoUrl] = useState(tournament.logoUrl || '');
  const [isSavingInfo, setIsSavingInfo] = useState(false);

  useEffect(() => {
    setTournName(tournament.name);
    setTournSubtitle(tournament.subtitle || '');
    setTournMainVenue(tournament.mainVenue);
    setTournLocation(tournament.location);
    setTournDates(tournament.dates);
    setTournClassification(tournament.classification);
    setTournGender(tournament.gender);
    setTournYear(String(tournament.year));
    setTournLogoUrl(tournament.logoUrl || '');
  }, [
    tournament.name,
    tournament.subtitle,
    tournament.mainVenue,
    tournament.location,
    tournament.dates,
    tournament.classification,
    tournament.gender,
    tournament.year,
    tournament.logoUrl,
  ]);

  // --- Settings: Theme Palette ---
  const [themeDraft, setThemeDraft] = useState<TournamentTheme>(
    tournament.theme || DEFAULT_TOURNAMENT_THEME
  );
  useEffect(() => {
    setThemeDraft(tournament.theme || DEFAULT_TOURNAMENT_THEME);
  }, [tournament.theme]);

  // --- Settings: Format Builder ---
  const [structDraft, setStructDraft] = useState<TournamentStructureConfig>(
    () => tournament.structureConfig || getStructureForFormat(tournament.format)
  );
  const [preserveTeamsOnRebuild, setPreserveTeamsOnRebuild] = useState(true);
  const [confirmFormatRebuild, setConfirmFormatRebuild] = useState(false);
  const [isRebuildingFormat, setIsRebuildingFormat] = useState(false);

  useEffect(() => {
    if (tournament.structureConfig) {
      setStructDraft(tournament.structureConfig);
    }
  }, [tournament.structureConfig]);

  // --- Settings: Tiebreakers ---
  const [tbDraft, setTbDraft] = useState<TiebreakConfig>(
    () => tournament.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG
  );
  useEffect(() => {
    if (tournament.tiebreakConfig) {
      setTbDraft(tournament.tiebreakConfig);
    }
  }, [tournament.tiebreakConfig]);

  // --- Settings: Rules ---
  const [rulesDraft, setRulesDraft] = useState<TournamentRulesConfig>(
    () => tournament.rulesContent || DEFAULT_RULES_CONTENT
  );
  useEffect(() => {
    if (tournament.rulesContent) {
      setRulesDraft(tournament.rulesContent);
    }
  }, [tournament.rulesContent]);

  // --- Co-convenors ---
  const [newCoEmail, setNewCoEmail] = useState('');
  const [newCoLabel, setNewCoLabel] = useState('');
  const [coConvenorMsg, setCoConvenorMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [isAddingCoConvenor, setIsAddingCoConvenor] = useState(false);
  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);

  // --- Backup / Demo / Reset ---
  const [jsonText, setJsonText] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [confirmLoadDemo, setConfirmLoadDemo] = useState(false);
  const [confirmResetSkeleton, setConfirmResetSkeleton] = useState(false);
  const [confirmDeleteTournament, setConfirmDeleteTournament] = useState(false);
  const [isDeletingTournament, setIsDeletingTournament] = useState(false);

  const dayOptions =
    tournament.dayLabels && tournament.dayLabels.length > 0
      ? tournament.dayLabels
      : DEFAULT_DAY_LABELS;

  const availablePoolKeys = Array.from(
    new Set(
      tournament.matches
        .filter((m) => (m.stage === 'pool' || m.stage === 'repool') && m.pool)
        .map((m) => `${m.stage}:${m.pool}`)
    )
  ).sort();

  const sortedTeams = [...tournament.teams].sort((a, b) => a.seed - b.seed);

  // --- Handlers ---
  const handleToggleTeamQualified = async (
    teamId: string,
    teamLabel: string,
    currentlyQualified: boolean
  ) => {
    try {
      await updateTeam(teamId, { isQualified: !currentlyQualified });
      showBanner(`${teamLabel} marked as ${!currentlyQualified ? 'Confirmed' : 'Pending (TBD)'}.`);
    } catch (err) {
      showBanner(`Failed to update team confirmation: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleQuickSeedChange = async (teamId: string, teamLabel: string, newSeed: number) => {
    try {
      await updateTeamSeed(teamId, newSeed);
      showBanner(`Updated ${teamLabel} to Seed #${newSeed} and synced draw.`);
    } catch (err) {
      showBanner(`Failed to update seeding: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleDeleteTeam = async (teamId: string, label: string) => {
    try {
      await deleteTeamById(teamId);
      setConfirmDeleteTeamId(null);
      showBanner(`Deleted ${label} and renumbered remaining seeds.`);
    } catch (err) {
      showBanner(extractSaveErrorMessage(err), true);
    }
  };

  const handleCreateCustomMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAddingMatch(true);
    try {
      const isChallenge = newMatchStage === 'tiebreaker_playoff';
      const cleanedPool =
        newMatchStage === 'pool' || newMatchStage === 'repool' || isChallenge
          ? newMatchPool.trim() || 'A'
          : undefined;
      const defaultChallengeName = isChallenge
        ? `Pool ${cleanedPool} · Rank #${newMatchChallengeRank} 15-Pt Challenge`
        : undefined;
      await addCustomMatch({
        stage: newMatchStage,
        pool: cleanedPool,
        name: newMatchName.trim() || defaultChallengeName,
        day: newMatchDay,
        time: newMatchTime.trim() || '9:00 AM',
        court: newMatchCourt.trim() || courtList[0] || 'Court 1',
        team1Id: newMatchTeam1,
        team2Id: newMatchTeam2,
        bestOf: newMatchBestOf,
        ...(isChallenge ? { challengeTargetRank: newMatchChallengeRank, challengeStage: 'pool' as const } : {}),
        bracketSide: newMatchStage.startsWith('consolation')
          ? 'consolation'
          : newMatchStage !== 'pool' && newMatchStage !== 'repool' && !isChallenge
          ? 'championship'
          : undefined,
      });
      setShowAddMatchForm(false);
      setNewMatchName('');
      showBanner('Added custom match to tournament schedule.');
    } catch (err) {
      showBanner(`Failed to add match: ${extractSaveErrorMessage(err)}`, true);
    } finally {
      setIsAddingMatch(false);
    }
  };

  const handleDeleteMatch = async (matchId: string) => {
    try {
      await deleteMatch(matchId);
      setConfirmDeleteMatchId(null);
      showBanner('Removed match from schedule.');
    } catch (err) {
      showBanner(`Failed to remove match: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleAddCourt = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCourtInput.trim();
    if (!trimmed) return;
    setCourtList((prev) => [...prev, trimmed]);
    setNewCourtInput('');
  };

  const handleSaveCourts = async (distribute = false) => {
    const cleaned = courtList.map((c) => c.trim()).filter(Boolean);
    if (cleaned.length === 0) cleaned.push('Court 1');
    try {
      await updateVenues(cleaned, distribute);
      setConfirmDistributeCourts(false);
      showBanner(
        distribute
          ? 'Saved courts and distributed them evenly across all schedule timeslots.'
          : 'Saved court names and synced existing match assignments.'
      );
    } catch (err) {
      showBanner(`Failed to update courts: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleSaveDayLabels = async () => {
    try {
      await updateDayLabels(dayListDraft, true);
      showBanner('Saved day labels and synchronized schedule headers.');
    } catch (err) {
      showBanner(`Failed to save day labels: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleBatchGenerateTimes = async () => {
    const targetMatches = tournament.matches.filter(
      (m) => m.day === batchDay && m.time !== 'BYE'
    );
    if (targetMatches.length === 0) {
      showBanner(`No matches found on Day ${batchDay}.`, true);
      return;
    }

    setIsBatchUpdating(true);
    try {
      const courts = courtList.length > 0 ? courtList : ['Court 1'];
      const startMin = parseTimeToMinutesSafe(batchStartTime);
      const interval = Math.max(20, batchIntervalMin || 60);

      const updatesById = new Map<string, { time: string; court?: string }>();
      targetMatches.forEach((m, idx) => {
        const wave = Math.floor(idx / courts.length);
        const timeStr = formatMinutesToTime(startMin + wave * interval);
        updatesById.set(m.id, {
          time: timeStr,
          ...(batchRotateCourts ? { court: courts[idx % courts.length] } : {}),
        });
      });

      const nextMatches = tournament.matches.map((m) => {
        const u = updatesById.get(m.id);
        return u ? { ...m, ...u } : m;
      });
      await updateTournamentInfo({ matches: nextMatches });
      showBanner(
        `Updated ${targetMatches.length} matches on Day ${batchDay} starting ${batchStartTime} (${interval} min intervals).`
      );
    } catch (err) {
      showBanner(`Failed to batch update times: ${extractSaveErrorMessage(err)}`, true);
    } finally {
      setIsBatchUpdating(false);
    }
  };

  const handleBrandLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compact = await compressBrandLogoFile(file);
      setTournLogoUrl(compact);
    } catch {
      showBanner('Could not read uploaded logo file.', true);
    }
  };

  const handleSaveTournamentDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingInfo(true);
    try {
      await updateTournamentInfo({
        name: tournName.trim() || 'Tournament Championship',
        subtitle: tournSubtitle.trim(),
        mainVenue: tournMainVenue.trim() || 'Host Athletics Complex',
        location: tournLocation.trim() || 'Host City',
        dates: tournDates.trim() || 'Tournament Weekend',
        classification: tournClassification.trim() || 'Open',
        gender: tournGender.trim() || 'Open',
        year: parseInt(tournYear, 10) || tournYear.trim() || 2026,
        logoUrl: tournLogoUrl.trim(),
      });
      showBanner('Saved tournament title, venue, dates, and tournament logo.');
    } catch (err) {
      showBanner(`Failed to save details: ${extractSaveErrorMessage(err)}`, true);
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleSaveTheme = async (themeToSave: TournamentTheme) => {
    try {
      await updateTheme(themeToSave);
      setThemeDraft(themeToSave);
      showBanner('Applied new tournament color palette across all pages & PDF exports!');
    } catch (err) {
      showBanner(`Failed to save theme: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleApplyStructureRebuild = async () => {
    setIsRebuildingFormat(true);
    try {
      await applyTournamentFormatConfig(structDraft, preserveTeamsOnRebuild);
      setConfirmFormatRebuild(false);
      showBanner(
        `Rebuilt tournament schedule (${structDraft.teamCount} teams, format: ${structDraft.formatMode.replace(/_/g, ' ')})!`
      );
    } catch (err) {
      showBanner(`Failed to rebuild format: ${extractSaveErrorMessage(err)}`, true);
    } finally {
      setIsRebuildingFormat(false);
    }
  };

  const handleSaveTiebreakConfig = async () => {
    try {
      await updateTiebreakConfig(tbDraft);
      showBanner('Saved tiebreaker rules! Live pool standings updated immediately.');
    } catch (err) {
      showBanner(`Failed to save tiebreaker settings: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleSaveRulesInSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateRulesContent(rulesDraft);
      showBanner('Saved Rules & Guidelines page content.');
    } catch (err) {
      showBanner(`Failed to save rules: ${extractSaveErrorMessage(err)}`, true);
    }
  };

  const handleDownloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify(tournament, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSlug = (tournament.name || 'tournament')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    a.href = url;
    a.download = `${safeSlug || 'tournament'}_backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    showBanner('Downloaded tournament JSON backup.');
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      if (text) {
        const ok = await importTournamentJson(text);
        setImportStatus(ok ? 'Tournament restored successfully!' : 'Invalid JSON tournament file.');
      }
    };
    reader.readAsText(file);
  };

  const handleImportJsonPaste = async () => {
    if (!jsonText.trim()) return;
    const ok = await importTournamentJson(jsonText);
    if (ok) {
      setImportStatus('Tournament imported successfully!');
      setJsonText('');
    } else {
      setImportStatus('Failed to parse JSON. Please check formatting.');
    }
  };

  const handleAddCoConvenor = async (e: React.FormEvent) => {
    e.preventDefault();
    setCoConvenorMsg(null);
    setIsAddingCoConvenor(true);
    try {
      const res = await addCoConvenor(newCoEmail, newCoLabel);
      if (res.ok) {
        setCoConvenorMsg({
          text: `Granted co-convenor access to ${newCoEmail.trim().toLowerCase()}.`,
        });
        setNewCoEmail('');
        setNewCoLabel('');
      } else {
        setCoConvenorMsg({
          text: res.error || 'Could not add co-convenor.',
          error: true,
        });
      }
    } catch {
      setCoConvenorMsg({
        text: 'Permission error updating co-convenor access.',
        error: true,
      });
    } finally {
      setIsAddingCoConvenor(false);
    }
  };

  const handleRevokeCoConvenor = async (email: string) => {
    setCoConvenorMsg(null);
    try {
      await removeCoConvenor(email);
      setConfirmRevokeEmail(null);
      setCoConvenorMsg({ text: `Revoked access for ${email}.` });
    } catch {
      setCoConvenorMsg({
        text: 'Could not revoke access. Check your connection and permissions.',
        error: true,
      });
    }
  };

  const formatLabels: { mode: TournamentFormatMode; title: string; sub: string }[] = [
    {
      mode: 'pool_then_bracket',
      title: 'Pool Play → Bracket',
      sub: 'Round-robin pools advancing into Championship (& optional Consolation) playoffs',
    },
    {
      mode: 'pool_repool_bracket',
      title: 'Pool → Re-Pool → Bracket',
      sub: '3-stage Championship: Stage 1 Pools → Stage 2 Re-Pools → Final Playoffs',
    },
    {
      mode: 'power_pools_bracket',
      title: 'Power Pools → Bracket',
      sub: 'Top seeds seeded in Pool A (all advance); lower pools compete for crossover playoff spots',
    },
    {
      mode: 'pool_placement',
      title: 'Pool → Placement Brackets',
      sub: 'Every team advances out of pools into Gold/Championship or Silver/Classification tiers',
    },
    {
      mode: 'bracket_only',
      title: 'Single-Elim Bracket Only',
      sub: 'Direct seeded knockout bracket (with optional Consolation & 3rd Place)',
    },
    {
      mode: 'double_elimination',
      title: 'Double-Elimination Bracket',
      sub: 'True 2-loss elimination with Winners Bracket, Losers Bracket & Grand Final',
    },
    {
      mode: 'pool_only',
      title: 'Pool Play / League Only',
      sub: 'Single round-robin pools decided directly by standings & tiebreakers',
    },
    {
      mode: 'round_robin_double',
      title: 'Double Round-Robin League',
      sub: 'Home & away (play twice) pool schedule decided directly by standings',
    },
    {
      mode: 'custom',
      title: 'Custom / Hybrid Draw',
      sub: 'Start with a pool/bracket skeleton and add or edit teams and matches freely',
    },
  ];

  // Format wizard preview calculations
  const isDraftDirectBracket =
    structDraft.formatMode === 'bracket_only' || structDraft.formatMode === 'double_elimination';
  const isDraftPoolOnly =
    structDraft.formatMode === 'pool_only' || structDraft.formatMode === 'round_robin_double';
  const previewPools = isDraftDirectBracket ? 0 : Math.max(1, Math.min(8, structDraft.poolCount));
  const previewChampEntrants = isDraftPoolOnly
    ? 0
    : isDraftDirectBracket
    ? structDraft.teamCount
    : structDraft.formatMode === 'pool_repool_bracket'
    ? (structDraft.repoolChampPoolCount || 2) === 1
      ? Math.min(4, structDraft.poolCount * structDraft.poolAdvanceChampCount)
      : (structDraft.repoolChampPoolCount || 2) * 2
    : structDraft.formatMode === 'power_pools_bracket'
    ? Math.min(
        structDraft.teamCount,
        Math.max(4, Math.ceil(structDraft.teamCount / Math.max(1, previewPools)) + Math.max(1, previewPools - 1))
      )
    : previewPools * (structDraft.poolAdvanceChampCount || 2);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-t-primary text-t-primary-fg p-5 sm:p-6 rounded-2xl shadow-xs border-b-4 border-t-accent flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="bg-t-accent text-t-accent-fg text-[10px] font-black uppercase px-2 py-0.5 rounded tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Convenor Control Center
            </span>
            <span className="text-xs font-semibold opacity-90">
              Host: {tournament.mainVenue}
            </span>
          </div>
          <h2 className="text-xl font-extrabold mt-1">
            Tournament Builder &amp; Live Management
          </h2>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs opacity-85">
              {isPreviewMode
                ? 'Customize teams, branding, color palette, format, rules, tiebreakers, courts, and schedule setup.'
                : 'Customize branding, color palette, tournament format, rules, tiebreakers, schedules, and live scores.'}
            </p>
            {isPreviewMode ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-200 bg-sky-950/60 border border-sky-400/40 px-2 py-0.5 rounded-md">
                <span>Setup Preview · Score Entry Locked Until Upload</span>
              </span>
            ) : isCloudConnected ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 px-2 py-0.5 rounded-md">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Live to all devices</span>
              </span>
            ) : cloudStatus === 'quota_exceeded' ? (
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 bg-amber-950/70 border border-amber-500/50 px-2 py-0.5 rounded-md"
                title={cloudError || 'Cloud daily read quota reached'}
              >
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Cloud Daily Quota Reached</span>
              </span>
            ) : cloudStatus === 'error' ? (
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-300 bg-rose-950/70 border border-rose-500/50 px-2 py-0.5 rounded-md"
                title={cloudError || 'Cloud connection error'}
              >
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span>Cloud Connection Error</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 bg-amber-950/60 border border-amber-500/40 px-2 py-0.5 rounded-md">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Connecting to cloud...</span>
              </span>
            )}
          </div>
        </div>

        {/* Quick Demo Trigger with 2-step inline confirm */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {confirmLoadDemo ? (
            <div className="flex items-center gap-1.5 bg-white/15 border border-white/25 rounded-xl p-1.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await loadDemoData();
                    setConfirmLoadDemo(false);
                    showBanner('Sample teams & roster loaded for this format.');
                  } catch (err) {
                    showBanner(extractSaveErrorMessage(err), true);
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-black bg-t-accent text-t-accent-fg"
              >
                Confirm Load Sample
              </button>
              <button
                type="button"
                onClick={() => setConfirmLoadDemo(false)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold hover:bg-white/15"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmLoadDemo(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-t-accent text-t-accent-fg shadow-2xs flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Populate Sample Teams</span>
            </button>
          )}
        </div>
      </div>

      {/* Shareable Spectator Link Bar */}
      {isPreviewMode ? (
        <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link2 className="w-4 h-4 text-sky-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">
                Spectator Share Link Generates Upon Upload
              </div>
              <div className="text-[11px] text-slate-500">
                Customize teams, logos, format, tiebreakers, courts, and schedule times here now. Score entry is disabled in setup preview and unlocks automatically when you upload live after paying.
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link2 className="w-4 h-4 text-sky-600 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">
                Shareable Spectator Link
              </div>
              <div className="text-[11px] text-slate-500">
                Anyone with this link can follow live standings, scores, and brackets without logging in.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 sm:min-w-[320px]">
            <input
              type="text"
              readOnly
              value={getShareableUrl(tournament.id)}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Shareable spectator URL"
              className="flex-1 bg-transparent text-xs font-mono text-slate-700 focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(getShareableUrl(tournament.id));
                } catch {}
                setCopiedSpectatorUrl(true);
                window.setTimeout(() => setCopiedSpectatorUrl(false), 2500);
              }}
              className="px-3 py-1.5 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg rounded-lg text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {copiedSpectatorUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-t-accent" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Cloud Quota Banner */}
      {cloudStatus === 'quota_exceeded' && (
        <div className="px-4 py-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold">
          <span className="font-black">Cloud Daily Read Limit Reached:</span> Firestore&apos;s free-tier daily quota is temporarily exhausted and resets tomorrow. Local edits remain visible on this device until cloud sync resumes.
        </div>
      )}

      {/* Feedback Banner */}
      {actionBanner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
            actionBanner.error
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <span>{actionBanner.text}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="underline text-[11px] shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {(
          [
            {
              id: 'roster',
              label: `1. Teams & Seeding (${tournament.teams.length})`,
              icon: Users,
            },
            {
              id: 'scores',
              label: isPreviewMode
                ? `2. Match Setup (${tournament.matches.length})`
                : `2. Scores & Matches (${tournament.matches.length})`,
              icon: Edit3,
            },
            {
              id: 'schedule',
              label: `3. Courts, Days & Times`,
              icon: Building,
            },
            {
              id: 'settings',
              label: `4. Branding, Format & Tiebreakers`,
              icon: Sliders,
            },
            {
              id: 'backup',
              label: `5. Backup, Reset & Delete`,
              icon: Upload,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeAdminTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveAdminTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-t-accent' : 'text-slate-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEAMS & SEEDING */}
      {activeAdminTab === 'roster' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div>
              <h3 className="text-sm font-black text-t-primary uppercase tracking-wider">
                Teams &amp; Seeding Manager
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Add programs/teams (up to 64), upload custom team logos, confirm entries, and adjust seeds anytime.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search team or pool..."
                  className="bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
              <div className="text-xs font-bold text-t-primary bg-t-accent-soft px-3 py-1.5 rounded-xl border border-t-accent/40">
                {tournament.teams.filter((t) => t.isQualified).length} of {tournament.teams.length} Confirmed
              </div>
              <button
                type="button"
                onClick={() => onOpenTeamModal('new')}
                className="px-3.5 py-1.5 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-t-accent" />
                <span>Add Team</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedTeams
              .filter((t) => {
                if (!teamSearch.trim()) return true;
                const q = teamSearch.toLowerCase();
                return `${t.schoolName} ${t.name} ${t.pool} ${t.poolSlot} ${t.association}`
                  .toLowerCase()
                  .includes(q);
              })
              .map((team) => {
                const displayLabel = team.schoolName || team.name;
                const isConfirmingDel = confirmDeleteTeamId === team.id;
                return (
                  <div
                    key={team.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex items-center justify-between hover:border-t-accent transition-all gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <TeamLogo team={team} size="lg" />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-slate-900 text-sm truncate">
                            {displayLabel}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleTeamQualified(team.id, displayLabel, team.isQualified)
                            }
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border transition-colors shrink-0 ${
                              team.isQualified
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                            }`}
                          >
                            {team.isQualified ? 'Confirmed' : 'Pending'}
                          </button>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                          <span className="font-bold text-t-primary">{team.poolSlot}</span>
                          {team.pool && team.pool !== 'DRAW' && team.pool !== 'NONE' && (
                            <>
                              <span>•</span>
                              <span>Pool {team.pool}</span>
                            </>
                          )}
                          <span>•</span>
                          <span>{team.association}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                        <span className="text-[10px] font-bold text-slate-400">Seed:</span>
                        <select
                          value={team.seed}
                          onChange={(e) =>
                            handleQuickSeedChange(team.id, displayLabel, Number(e.target.value))
                          }
                          className="bg-transparent font-bold text-xs text-t-primary focus:outline-none cursor-pointer"
                          title="Change seed placement"
                        >
                          {Array.from({ length: tournament.teams.length }, (_, i) => i + 1).map(
                            (s) => (
                              <option key={s} value={s}>
                                #{s}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenTeamModal(team.id)}
                        className="px-2.5 py-1.5 text-xs font-bold text-t-primary bg-t-accent-soft hover:opacity-85 border border-t-accent/40 rounded-lg flex items-center gap-1 transition-opacity"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {tournament.teams.length > 2 &&
                        (isConfirmingDel ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteTeam(team.id, displayLabel)}
                            className="px-2 py-1.5 text-[11px] font-bold bg-rose-600 text-white rounded-lg"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTeamId(team.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete team slot completely"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 2: SCOREKEEPER & CUSTOM MATCHES */}
      {activeAdminTab === 'scores' &&
        (() => {
          const filteredScoreMatches = tournament.matches.filter((m) => {
            if (scoreFilterStatus === 'pending' && m.status === 'final') return false;
            if (scoreFilterStatus === 'final' && m.status !== 'final') return false;
            if (scoreFilterDay !== 'ALL' && m.day !== scoreFilterDay) return false;
            if (
              scoreFilterPool === 'playoffs' &&
              (m.stage === 'pool' || m.stage === 'repool')
            ) {
              return false;
            }
            if (
              scoreFilterPool !== 'ALL' &&
              scoreFilterPool !== 'playoffs' &&
              `${m.stage}:${m.pool}` !== scoreFilterPool
            ) {
              return false;
            }
            if (scoreFilterCourt !== 'ALL' && (m.court || 'Court 1') !== scoreFilterCourt) {
              return false;
            }
            if (scoreSearch.trim()) {
              const q = scoreSearch.toLowerCase();
              const t1 = teamsMap.get(m.team1Id);
              const t2 = teamsMap.get(m.team2Id);
              const hay = `${m.name || ''} ${m.pool || ''} ${m.court || ''} ${m.matchNumber || ''} ${m.time || ''} ${t1?.schoolName || ''} ${t1?.name || ''} ${m.team1Placeholder || ''} ${t2?.schoolName || ''} ${t2?.name || ''} ${m.team2Placeholder || ''}`.toLowerCase();
              if (!hay.includes(q)) return false;
            }
            return true;
          });

          return (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-t-primary uppercase tracking-wider">
                      {isPreviewMode ? 'Match Schedule Setup & Custom Matches' : 'Scorekeeper & Custom Matches'}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {isPreviewMode
                        ? 'Preview match pairings, adjust court and time assignments, or add custom matches. Score input is locked until purchase.'
                        : 'Tap any match to enter set scores. Standings and advancing brackets update automatically.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <div className="text-xs font-bold text-slate-700 font-mono bg-slate-100 px-3 py-1.5 rounded-lg">
                      Final: {tournament.matches.filter((m) => m.status === 'final').length} /{' '}
                      {tournament.matches.length}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddMatchForm((v) => !v)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-t-primary hover-bg-t-primary-dark text-t-primary-fg flex items-center gap-1.5 shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5 text-t-accent" />
                      <span>{showAddMatchForm ? 'Close' : 'Add Custom Match'}</span>
                    </button>
                  </div>
                </div>

                {/* Add Custom Match Drawer */}
                {showAddMatchForm && (
                  <form
                    onSubmit={handleCreateCustomMatch}
                    className="p-4 rounded-xl bg-t-accent-soft border border-t-accent/40 space-y-3 text-xs"
                  >
                    <div className="font-black text-t-primary uppercase tracking-wider text-[11px]">
                      Create Custom Match / Tiebreaker Set
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">Stage / Type</label>
                        <select
                          value={newMatchStage}
                          onChange={(e) => {
                            const nextStage = e.target.value as MatchStage;
                            setNewMatchStage(nextStage);
                            if (nextStage === 'tiebreaker_playoff') {
                              setNewMatchBestOf(1);
                            } else if (newMatchBestOf === 1) {
                              setNewMatchBestOf(3);
                            }
                          }}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                        >
                          <option value="pool">Pool Play</option>
                          <option value="repool">Re-Pool (Stage 2)</option>
                          <option value="tiebreaker_playoff">15-Pt Challenge / Tiebreaker</option>
                          <option value="bracket">Playoff Bracket Match</option>
                          <option value="championship_qf">Championship QF</option>
                          <option value="championship_sf">Championship SF</option>
                          <option value="gold">Championship Final</option>
                          <option value="bronze">Bronze / 3rd Place</option>
                          <option value="consolation_final">Consolation Final</option>
                        </select>
                      </div>
                      {(newMatchStage === 'pool' ||
                        newMatchStage === 'repool' ||
                        newMatchStage === 'tiebreaker_playoff') && (
                        <div>
                          <label className="font-bold text-slate-600 block mb-1">Pool ID</label>
                          <input
                            type="text"
                            value={newMatchPool}
                            onChange={(e) => setNewMatchPool(e.target.value.toUpperCase())}
                            placeholder="e.g. A, B, E"
                            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                          />
                        </div>
                      )}
                      {newMatchStage === 'tiebreaker_playoff' && (
                        <div>
                          <label className="font-bold text-slate-600 block mb-1">
                            Winner Earns Rank
                          </label>
                          <select
                            value={newMatchChallengeRank}
                            onChange={(e) => setNewMatchChallengeRank(Number(e.target.value))}
                            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                          >
                            {[1, 2, 3, 4, 5].map((r) => (
                              <option key={r} value={r}>
                                #{r} in Pool {newMatchPool || 'A'}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">
                          Match Title (Optional)
                        </label>
                        <input
                          type="text"
                          value={newMatchName}
                          onChange={(e) => setNewMatchName(e.target.value)}
                          placeholder="e.g. Pool A · 2nd Place 15-Pt Challenge"
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">Format</label>
                        <select
                          value={newMatchBestOf}
                          onChange={(e) => setNewMatchBestOf(Number(e.target.value) as 1 | 3 | 5)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                        >
                          <option value={1}>1 Set to 15 (Challenge Set)</option>
                          <option value={3}>Best of 3 Sets</option>
                          <option value={5}>Best of 5 Sets</option>
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">Day</label>
                        <select
                          value={newMatchDay}
                          onChange={(e) => setNewMatchDay(Number(e.target.value))}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                        >
                          {dayOptions.map((d) => (
                            <option key={d.day} value={d.day}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">Start Time</label>
                        <input
                          type="text"
                          value={newMatchTime}
                          onChange={(e) => setNewMatchTime(e.target.value)}
                          placeholder="e.g. 2:30 PM"
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">Court / Venue</label>
                        <select
                          value={newMatchCourt}
                          onChange={(e) => setNewMatchCourt(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                        >
                          {courtList.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">Team 1</label>
                        <select
                          value={newMatchTeam1}
                          onChange={(e) => setNewMatchTeam1(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                        >
                          <option value="TBD">TBD</option>
                          {sortedTeams.map((t) => (
                            <option key={t.id} value={t.id}>
                              #{t.seed} {t.schoolName || t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="font-bold text-slate-600 block mb-1">Team 2</label>
                        <select
                          value={newMatchTeam2}
                          onChange={(e) => setNewMatchTeam2(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                        >
                          <option value="TBD">TBD</option>
                          {sortedTeams.map((t) => (
                            <option key={t.id} value={t.id}>
                              #{t.seed} {t.schoolName || t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddMatchForm(false)}
                        className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-white font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isAddingMatch}
                        className="px-4 py-1.5 rounded-lg bg-t-primary text-t-primary-fg font-bold shadow-2xs"
                      >
                        {isAddingMatch ? 'Adding...' : 'Create Match'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Quick Filters */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    {(
                      [
                        { key: 'ALL', label: 'All' },
                        { key: 'pending', label: 'Needs Score' },
                        { key: 'final', label: 'Final' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setScoreFilterStatus(item.key)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          scoreFilterStatus === item.key
                            ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl flex-wrap">
                    <button
                      type="button"
                      onClick={() => setScoreFilterDay('ALL')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                        scoreFilterDay === 'ALL'
                          ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      All Days
                    </button>
                    {dayOptions.map((d) => (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => setScoreFilterDay(d.day)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          scoreFilterDay === d.day
                            ? 'bg-t-primary text-t-primary-fg shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {d.shortLabel}
                      </button>
                    ))}
                  </div>

                  <select
                    value={scoreFilterPool}
                    onChange={(e) => setScoreFilterPool(e.target.value)}
                    aria-label="Filter matches by pool or playoffs"
                    className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800"
                  >
                    <option value="ALL">All Stages &amp; Pools</option>
                    {availablePoolKeys.map((key) => {
                      const [stg, pid] = key.split(':');
                      return (
                        <option key={key} value={key}>
                          {stg === 'repool' ? `Re-Pool ${pid}` : `Pool ${pid}`}
                        </option>
                      );
                    })}
                    <option value="playoffs">Playoffs</option>
                  </select>

                  <select
                    value={scoreFilterCourt}
                    onChange={(e) => setScoreFilterCourt(e.target.value)}
                    aria-label="Filter matches by court"
                    className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800"
                  >
                    <option value="ALL">All Courts</option>
                    {courtList.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>

                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={scoreSearch}
                      onChange={(e) => setScoreSearch(e.target.value)}
                      placeholder="Search team or match #..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-sky-500"
                    />
                  </div>
                </div>
              </div>

              {filteredScoreMatches.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                  No matches match your current filters.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredScoreMatches.map((m) => {
                    const isFinal = m.status === 'final';
                    const isLive = m.status === 'in_progress';
                    const t1 = teamsMap.get(m.team1Id);
                    const t2 = teamsMap.get(m.team2Id);
                    const t1Name =
                      t1?.schoolName || t1?.name || m.team1Placeholder || m.team1Id;
                    const t2Name =
                      t2?.schoolName || t2?.name || m.team2Placeholder || m.team2Id;
                    const setSummary =
                      m.sets && m.sets.length > 0
                        ? m.sets.map((s) => `${s.team1Score}-${s.team2Score}`).join(', ')
                        : null;
                    const isDelConfirm = confirmDeleteMatchId === m.id;

                    return (
                      <div
                        key={m.id}
                        onClick={() => {
                          if (!isPreviewMode) onOpenScoreModal(m);
                        }}
                        className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                          isPreviewMode ? '' : 'cursor-pointer hover:border-t-accent'
                        } ${
                          isFinal
                            ? 'bg-slate-50 border-slate-200'
                            : isLive
                            ? 'bg-amber-50/40 border-amber-300 shadow-2xs'
                            : 'bg-white border-slate-200 shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500 gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-bold px-2 py-0.5 rounded shrink-0 ${
                                m.stage === 'tiebreaker_playoff'
                                  ? 'bg-amber-100 text-amber-950 border border-amber-300'
                                  : 'text-t-primary bg-t-accent-soft border border-t-accent/40'
                              }`}
                            >
                              {m.stage === 'tiebreaker_playoff'
                                ? m.name || (m.pool ? `Pool ${m.pool} · 15-Pt Challenge` : '15-Pt Challenge')
                                : m.pool
                                ? `${m.stage === 'repool' ? 'Re-Pool' : 'Pool'} ${m.pool}`
                                : m.name || m.matchNumber || m.id}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              D{m.day}
                            </span>
                          </div>
                          <TimeSelector
                            matchId={m.id}
                            currentTime={m.time}
                            currentDay={m.day}
                            currentDayLabel={m.dayLabel}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamLogo team={t1} size="xs" />
                              <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {t1Name}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-base font-black px-2 py-0.5 rounded-lg border shrink-0 min-w-[30px] text-center ${
                                isFinal && m.winnerId === m.team1Id
                                  ? 'bg-t-primary text-t-accent border-t-primary'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {isFinal || isLive ? m.team1SetsWon ?? 0 : '—'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamLogo team={t2} size="xs" />
                              <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {t2Name}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-base font-black px-2 py-0.5 rounded-lg border shrink-0 min-w-[30px] text-center ${
                                isFinal && m.winnerId === m.team2Id
                                  ? 'bg-t-primary text-t-accent border-t-primary'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {isFinal || isLive ? m.team2SetsWon ?? 0 : '—'}
                            </span>
                          </div>

                          {setSummary && (
                            <div className="text-[11px] font-mono text-slate-500 pt-0.5">
                              Sets: {setSummary}
                            </div>
                          )}
                        </div>

                        <div
                          className="text-[10px] text-slate-500 flex items-center justify-between gap-2 pt-2 border-t border-slate-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <GymSelector matchId={m.id} currentCourt={m.court} />
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isDelConfirm ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteMatch(m.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                              >
                                Delete?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMatchId(m.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete match"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {isPreviewMode ? (
                              <span className="text-[11px] font-semibold text-slate-500 px-2 py-1">
                                Scoring locked in preview
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenScoreModal(m)}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                                  isFinal
                                    ? 'bg-slate-100 hover:bg-slate-200 text-t-primary border border-slate-200'
                                    : 'bg-t-primary hover-bg-t-primary-dark text-t-primary-fg shadow-2xs'
                                }`}
                              >
                                {isFinal ? 'Edit Score' : 'Enter Score'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

      {/* TAB 3: COURTS, DAYS & SCHEDULE TIMES */}
      {activeAdminTab === 'schedule' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Courts / Venues Editor */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-sky-600" />
                  <span>Courts &amp; Venues ({courtList.length})</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Rename gyms/courts or add/remove courts anytime. Saving automatically updates existing match assignments.
                </p>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {courtList.map((c, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-t-accent-soft text-t-primary border border-t-accent/40 flex items-center justify-center font-mono font-bold text-xs shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={c}
                      onChange={(e) => {
                        const updated = [...courtList];
                        updated[idx] = e.target.value;
                        setCourtList(updated);
                      }}
                      className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 font-semibold"
                    />
                    {courtList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCourtList(courtList.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="Remove court"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddCourt} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCourtInput}
                  onChange={(e) => setNewCourtInput(e.target.value)}
                  placeholder="Add court (e.g. North Gym, Court 5)..."
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={!newCourtInput.trim()}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold rounded-lg text-xs border border-slate-300"
                >
                  + Add Court
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleSaveCourts(false)}
                  className="px-3.5 py-2 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-2xs"
                >
                  <Save className="w-3.5 h-3.5 text-t-accent" />
                  <span>Save Court Names</span>
                </button>

                {confirmDistributeCourts ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSaveCourts(true)}
                      className="px-3 py-2 bg-amber-500 text-slate-950 text-xs font-black rounded-xl"
                    >
                      Confirm Re-Distribute
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDistributeCourts(false)}
                      className="px-2.5 py-2 text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDistributeCourts(true)}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold rounded-xl flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-sky-600" />
                    <span>Auto-Distribute Courts Across Schedule</span>
                  </button>
                )}
              </div>
            </div>

            {/* Days & Batch Time Generator */}
            <div className="space-y-5">
              {/* Tournament Day Labels */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-sky-600" />
                    <span>Tournament Days &amp; Dates Labels</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const nextNum = dayListDraft.length + 1;
                      setDayListDraft([
                        ...dayListDraft,
                        {
                          day: nextNum,
                          label: `Day ${nextNum}`,
                          shortLabel: `Day ${nextNum}`,
                        },
                      ]);
                    }}
                    className="text-xs font-bold text-t-primary bg-t-accent-soft px-2.5 py-1 rounded-lg border border-t-accent/40"
                  >
                    + Add Day
                  </button>
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {dayListDraft.map((d, idx) => (
                    <div key={d.day} className="grid grid-cols-12 gap-2 items-center text-xs">
                      <span className="col-span-2 font-mono font-bold text-slate-500">
                        D{d.day}
                      </span>
                      <input
                        type="text"
                        value={d.label}
                        onChange={(e) => {
                          const updated = [...dayListDraft];
                          updated[idx] = { ...updated[idx], label: e.target.value };
                          setDayListDraft(updated);
                        }}
                        placeholder="Full day label (e.g. Fri Nov 20)"
                        className="col-span-6 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                      />
                      <input
                        type="text"
                        value={d.shortLabel}
                        onChange={(e) => {
                          const updated = [...dayListDraft];
                          updated[idx] = { ...updated[idx], shortLabel: e.target.value };
                          setDayListDraft(updated);
                        }}
                        placeholder="Tab label"
                        className="col-span-3 bg-slate-50 border border-slate-300 rounded-lg px-2 py-1.5"
                      />
                      <button
                        type="button"
                        disabled={dayListDraft.length <= 1}
                        onClick={() =>
                          setDayListDraft(
                            dayListDraft
                              .filter((_, i) => i !== idx)
                              .map((item, i) => ({ ...item, day: i + 1 }))
                          )
                        }
                        className="col-span-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleSaveDayLabels}
                  className="px-3.5 py-2 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-2xs"
                >
                  <Save className="w-3.5 h-3.5 text-t-accent" />
                  <span>Save Day Labels &amp; Sync Schedule</span>
                </button>
              </div>

              {/* Batch Time Generator */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3 text-xs">
                <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                  <Clock className="w-4 h-4 text-sky-600" />
                  <span>Batch Schedule Time Generator</span>
                </h3>
                <p className="text-slate-500">
                  Recalculate all start times for an entire tournament day based on start time, match interval, and court wave count.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Target Day</label>
                    <select
                      value={batchDay}
                      onChange={(e) => setBatchDay(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                    >
                      {dayOptions.map((d) => (
                        <option key={d.day} value={d.day}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">First Wave Time</label>
                    <input
                      type="text"
                      value={batchStartTime}
                      onChange={(e) => setBatchStartTime(e.target.value)}
                      placeholder="9:00 AM"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Match Interval</label>
                    <select
                      value={batchIntervalMin}
                      onChange={(e) => setBatchIntervalMin(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-semibold"
                    >
                      {[45, 50, 60, 75, 90, 105, 120].map((m) => (
                        <option key={m} value={m}>
                          {m} minutes
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={batchRotateCourts}
                      onChange={(e) => setBatchRotateCourts(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Also rotate courts across active venues</span>
                  </label>
                  <button
                    type="button"
                    disabled={isBatchUpdating}
                    onClick={handleBatchGenerateTimes}
                    className="px-4 py-2 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg font-bold rounded-xl shadow-2xs"
                  >
                    {isBatchUpdating ? 'Updating...' : 'Apply Times to Day'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Individual Match Schedule Assignment Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setScheduleFilterDay('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      scheduleFilterDay === 'ALL'
                        ? 'bg-t-primary text-t-primary-fg'
                        : 'text-slate-600'
                    }`}
                  >
                    All Days
                  </button>
                  {dayOptions.map((d) => (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => setScheduleFilterDay(d.day)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        scheduleFilterDay === d.day
                          ? 'bg-t-primary text-t-primary-fg'
                          : 'text-slate-600'
                      }`}
                    >
                      {d.shortLabel}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  {(
                    [
                      { k: 'ALL', l: 'All' },
                      { k: 'pool', l: 'Pools' },
                      { k: 'repool', l: 'Re-Pools' },
                      { k: 'playoffs', l: 'Playoffs' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.k}
                      type="button"
                      onClick={() => setScheduleFilterStage(item.k)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        scheduleFilterStage === item.k
                          ? 'bg-t-primary text-t-primary-fg'
                          : 'text-slate-600'
                      }`}
                    >
                      {item.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={scheduleSearch}
                  onChange={(e) => setScheduleSearch(e.target.value)}
                  placeholder="Filter team, pool, court..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 divide-y divide-slate-200">
                <thead className="bg-t-primary text-t-primary-fg text-[11px] uppercase tracking-wider font-extrabold">
                  <tr>
                    <th className="py-3 px-4">Match</th>
                    <th className="py-3 px-3">Day &amp; Time</th>
                    <th className="py-3 px-4">Matchup</th>
                    <th className="py-3 px-4">Assigned Court</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {tournament.matches
                    .filter((m) => {
                      if (scheduleFilterDay !== 'ALL' && m.day !== scheduleFilterDay) return false;
                      if (scheduleFilterStage === 'pool' && m.stage !== 'pool') return false;
                      if (scheduleFilterStage === 'repool' && m.stage !== 'repool') return false;
                      if (
                        scheduleFilterStage === 'playoffs' &&
                        (m.stage === 'pool' || m.stage === 'repool')
                      ) {
                        return false;
                      }
                      if (scheduleSearch.trim()) {
                        const q = scheduleSearch.toLowerCase();
                        const t1 = teamsMap.get(m.team1Id);
                        const t2 = teamsMap.get(m.team2Id);
                        const s = `${m.name || ''} ${m.pool || ''} ${m.court || ''} ${m.id} ${m.time} ${t1?.schoolName || ''} ${t2?.schoolName || ''}`.toLowerCase();
                        if (!s.includes(q)) return false;
                      }
                      return true;
                    })
                    .map((m) => {
                      const t1 = teamsMap.get(m.team1Id);
                      const t2 = teamsMap.get(m.team2Id);
                      const t1Name =
                        t1?.schoolName || t1?.name || m.team1Placeholder || m.team1Id;
                      const t2Name =
                        t2?.schoolName || t2?.name || m.team2Placeholder || m.team2Id;

                      return (
                        <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-4 font-bold text-slate-900">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] block w-fit ${
                                m.stage === 'tiebreaker_playoff'
                                  ? 'bg-amber-100 text-amber-950 border border-amber-300'
                                  : 'bg-t-accent-soft text-t-primary border border-t-accent/40'
                              }`}
                            >
                              {m.stage === 'tiebreaker_playoff'
                                ? m.name || (m.pool ? `Pool ${m.pool} · 15-Pt Challenge` : '15-Pt Challenge')
                                : m.pool
                                ? `${m.stage === 'repool' ? 'Re-Pool' : 'Pool'} ${m.pool}`
                                : m.name || m.matchNumber || m.id}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <select
                                value={m.day}
                                onChange={(e) => {
                                  const d = Number(e.target.value);
                                  const label =
                                    dayOptions.find((x) => x.day === d)?.label || `Day ${d}`;
                                  updateMatch(m.id, { day: d, dayLabel: label });
                                }}
                                className="bg-transparent font-bold text-xs text-t-primary cursor-pointer"
                              >
                                {dayOptions.map((d) => (
                                  <option key={d.day} value={d.day}>
                                    {d.shortLabel}
                                  </option>
                                ))}
                              </select>
                              <TimeSelector
                                matchId={m.id}
                                currentTime={m.time}
                                currentDay={m.day}
                                currentDayLabel={m.dayLabel}
                              />
                            </div>
                            <MatchTimeInputCell
                              currentTime={m.time}
                              onSaveTime={(newTime) => updateMatch(m.id, { time: newTime })}
                            />
                          </td>
                          <td className="py-2.5 px-4 min-w-[200px]">
                            <div className="flex items-center gap-2">
                              <TeamLogo team={t1} size="xs" />
                              <span className="font-bold text-slate-900 truncate max-w-[130px]">
                                {t1Name}
                              </span>
                              <span className="text-slate-400 text-[10px] font-bold">vs</span>
                              <span className="font-bold text-slate-900 truncate max-w-[130px]">
                                {t2Name}
                              </span>
                              <TeamLogo team={t2} size="xs" />
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <select
                              value={m.court || courtList[0] || 'Court 1'}
                              onChange={(e) => updateMatchCourt(m.id, e.target.value)}
                              className="bg-slate-50 border border-slate-300 text-xs font-semibold rounded-lg px-2 py-1 text-slate-800"
                            >
                              {courtList.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                              {m.court && !courtList.includes(m.court) && (
                                <option value={m.court}>{m.court}</option>
                              )}
                            </select>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {isPreviewMode ? (
                              <span className="text-[11px] font-semibold text-slate-400">
                                Scoring locked
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenScoreModal(m)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-t-accent-soft text-t-primary font-bold border border-slate-200 rounded-lg text-xs"
                              >
                                Edit / Score
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BRANDING, COLOR PALETTE, FORMAT BUILDER, TIEBREAKERS & SECURITY */}
      {activeAdminTab === 'settings' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Tournament Info & Custom Brand Logo */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-sky-600" />
                <span>Tournament Identity, Host &amp; Dates</span>
              </h3>

              <form onSubmit={handleSaveTournamentDetails} className="space-y-3 text-xs">
                <div>
                  <label className="text-slate-700 font-bold block mb-1">
                    Tournament Title
                  </label>
                  <input
                    type="text"
                    value={tournName}
                    onChange={(e) => setTournName(e.target.value)}
                    placeholder="e.g. 2026 Invitational Volleyball Classic"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900 font-bold"
                  />
                </div>

                <div>
                  <label className="text-slate-700 font-bold block mb-1">
                    Header Subtitle / Tagline
                  </label>
                  <input
                    type="text"
                    value={tournSubtitle}
                    onChange={(e) => setTournSubtitle(e.target.value)}
                    placeholder="e.g. Varsity Division · Live Results & Schedules"
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-700 font-bold block mb-1">
                      Host School / Main Venue
                    </label>
                    <input
                      type="text"
                      value={tournMainVenue}
                      onChange={(e) => setTournMainVenue(e.target.value)}
                      placeholder="e.g. Westside Athletics Complex"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-bold block mb-1">
                      City / Location
                    </label>
                    <input
                      type="text"
                      value={tournLocation}
                      onChange={(e) => setTournLocation(e.target.value)}
                      placeholder="e.g. Springfield, ON"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="col-span-2">
                    <label className="text-slate-700 font-bold block mb-1">Dates</label>
                    <input
                      type="text"
                      value={tournDates}
                      onChange={(e) => setTournDates(e.target.value)}
                      placeholder="e.g. Nov 19–21, 2026"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-bold block mb-1">Division</label>
                    <input
                      type="text"
                      value={tournClassification}
                      onChange={(e) => setTournClassification(e.target.value)}
                      placeholder="Varsity / 17U"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 font-bold block mb-1">Year</label>
                    <input
                      type="text"
                      value={tournYear}
                      onChange={(e) => setTournYear(e.target.value)}
                      placeholder="2026"
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-900"
                    />
                  </div>
                </div>

                {/* Tournament Logo */}
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <label className="font-bold text-slate-700 block">
                    Tournament Logo (Header &amp; PDF Reports)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {tournLogoUrl ? (
                      <img
                        src={tournLogoUrl}
                        alt="Tournament logo preview"
                        className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-1"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-t-primary text-t-accent flex items-center justify-center text-[10px] font-bold">
                        LOGO
                      </div>
                    )}
                    <label className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 font-bold text-slate-700 cursor-pointer">
                      <span>{tournLogoUrl ? 'Change Tournament Logo' : 'Upload Tournament Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleBrandLogoFile}
                        className="hidden"
                      />
                    </label>
                    {tournLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setTournLogoUrl('')}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold border border-rose-200"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={tournLogoUrl.startsWith('data:') ? '' : tournLogoUrl}
                    onChange={(e) => setTournLogoUrl(e.target.value)}
                    placeholder="Or paste public image URL..."
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingInfo}
                  className="px-4 py-2.5 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg font-bold rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4 text-t-accent" />
                  <span>{isSavingInfo ? 'Saving...' : 'Save Tournament Details'}</span>
                </button>
              </form>
            </div>

            {/* Color Palette Studio */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                  <Palette className="w-4 h-4 text-sky-600" />
                  <span>Color Palette Studio</span>
                </h3>
                <span className="text-[11px] font-bold text-slate-500">Applies live &amp; in PDFs</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TOURNAMENT_THEME_PRESETS.map((preset) => {
                  const selected =
                    themeDraft.primary.toLowerCase() === preset.primary.toLowerCase() &&
                    themeDraft.accent.toLowerCase() === preset.accent.toLowerCase();
                  return (
                    <button
                      key={preset.presetId}
                      type="button"
                      onClick={() => setThemeDraft(preset)}
                      className={`p-2 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-slate-900 ring-2 ring-slate-900/20 bg-slate-50'
                          : 'border-slate-200 hover:border-slate-400 bg-white'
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
                      <div className="text-[10px] font-bold text-slate-800 leading-tight">
                        {preset.label}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Custom Color Pickers */}
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Primary Brand Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeDraft.primary}
                      onChange={(e) =>
                        setThemeDraft(
                          buildThemeFromCustomColors(e.target.value, themeDraft.accent, 'custom')
                        )
                      }
                      className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white"
                    />
                    <input
                      type="text"
                      value={themeDraft.primary}
                      onChange={(e) =>
                        setThemeDraft(
                          buildThemeFromCustomColors(e.target.value, themeDraft.accent, 'custom')
                        )
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 font-mono uppercase text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Accent Highlight Color
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeDraft.accent}
                      onChange={(e) =>
                        setThemeDraft(
                          buildThemeFromCustomColors(themeDraft.primary, e.target.value, 'custom')
                        )
                      }
                      className="w-10 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white"
                    />
                    <input
                      type="text"
                      value={themeDraft.accent}
                      onChange={(e) =>
                        setThemeDraft(
                          buildThemeFromCustomColors(themeDraft.primary, e.target.value, 'custom')
                        )
                      }
                      className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 font-mono uppercase text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Live Preview Strip */}
              <div
                className="rounded-xl p-3.5 border-b-4 flex items-center justify-between"
                style={{
                  backgroundColor: themeDraft.primary,
                  borderBottomColor: themeDraft.accent,
                  color: '#ffffff',
                }}
              >
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider opacity-80">
                    Theme Preview
                  </div>
                  <div className="text-sm font-black">{tournName || tournament.name}</div>
                </div>
                <span
                  className="px-2.5 py-1 rounded-lg text-xs font-black text-slate-950"
                  style={{ backgroundColor: themeDraft.accent }}
                >
                  Live Scores
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleSaveTheme(themeDraft)}
                className="px-4 py-2.5 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg font-bold rounded-xl text-xs shadow-xs flex items-center gap-1.5"
              >
                <Check className="w-4 h-4 text-t-accent" />
                <span>Apply Color Palette</span>
              </button>
            </div>
          </div>

          {/* Tournament Format & Draw Structure Builder */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-600" />
                  <span>Tournament Format &amp; Draw Structure Builder</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Support any team count (2–64 teams) across Pool Play → Bracket, Power Pools, Placement Tiers, Re-Pools, Single/Double Elimination, Double Round-Robin, or Custom formats.
                </p>
              </div>
              <span className="text-xs font-bold bg-t-accent-soft text-t-primary px-3 py-1 rounded-lg border border-t-accent/40 shrink-0">
                Active: {tournament.format.replace(/_/g, ' ')} ({tournament.teams.length} teams)
              </span>
            </div>

            {/* Format Mode Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {formatLabels.map((item) => {
                const active = structDraft.formatMode === item.mode;
                return (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => {
                      const defaults = getStructureForFormat(item.mode);
                      const nextDirectBracket =
                        item.mode === 'bracket_only' || item.mode === 'double_elimination';
                      const nextPoolOnly =
                        item.mode === 'pool_only' || item.mode === 'round_robin_double';
                      setStructDraft({
                        ...structDraft,
                        formatMode: item.mode,
                        poolCount: nextDirectBracket
                          ? 1
                          : structDraft.poolCount || defaults.poolCount,
                        includeConsolationBracket:
                          item.mode === 'pool_placement'
                            ? true
                            : nextPoolOnly || item.mode === 'double_elimination'
                            ? false
                            : structDraft.includeConsolationBracket,
                        includeBronzeMatch:
                          nextPoolOnly || item.mode === 'double_elimination'
                            ? false
                            : structDraft.includeBronzeMatch,
                      });
                    }}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      active
                        ? 'bg-t-primary text-t-primary-fg border-t-primary shadow-xs ring-2 ring-t-accent/50'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                    }`}
                  >
                    <div className="font-black text-xs">{item.title}</div>
                    <div className={`text-[10px] mt-1 leading-snug ${active ? 'opacity-85' : 'text-slate-500'}`}>
                      {item.sub}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Granular Configuration Inputs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Total Teams (2–64)</label>
                <input
                  type="number"
                  min={2}
                  max={64}
                  value={structDraft.teamCount}
                  onChange={(e) =>
                    setStructDraft({
                      ...structDraft,
                      teamCount: Math.max(2, Math.min(64, Number(e.target.value) || 2)),
                    })
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                />
              </div>

              {!isDraftDirectBracket && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pools (1–8)</label>
                  <select
                    value={structDraft.poolCount}
                    onChange={(e) =>
                      setStructDraft({ ...structDraft, poolCount: Number(e.target.value) })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} Pool{n > 1 ? 's' : ''} ({getPoolLetters(n).join(', ')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!isDraftDirectBracket && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pool Play Best Of</label>
                  <select
                    value={structDraft.poolBestOf}
                    onChange={(e) =>
                      setStructDraft({
                        ...structDraft,
                        poolBestOf: Number(e.target.value) as 3 | 5,
                      })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                  >
                    <option value={3}>Best of 3</option>
                    <option value={5}>Best of 5</option>
                  </select>
                </div>
              )}

              {!isDraftPoolOnly && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Playoff Best Of</label>
                  <select
                    value={structDraft.playoffBestOf}
                    onChange={(e) =>
                      setStructDraft({
                        ...structDraft,
                        playoffBestOf: Number(e.target.value) as 3 | 5,
                      })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                  >
                    <option value={3}>Best of 3</option>
                    <option value={5}>Best of 5</option>
                  </select>
                </div>
              )}

              {(structDraft.formatMode === 'pool_then_bracket' ||
                structDraft.formatMode === 'pool_repool_bracket' ||
                structDraft.formatMode === 'power_pools_bracket' ||
                structDraft.formatMode === 'pool_placement' ||
                structDraft.formatMode === 'custom') && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Top Advance / Pool
                  </label>
                  <select
                    value={structDraft.poolAdvanceChampCount}
                    onChange={(e) =>
                      setStructDraft({
                        ...structDraft,
                        poolAdvanceChampCount: Number(e.target.value),
                      })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        Top {n} / Pool
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {structDraft.formatMode === 'pool_repool_bracket' && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Champ Re-Pools
                  </label>
                  <select
                    value={structDraft.repoolChampPoolCount || 2}
                    onChange={(e) =>
                      setStructDraft({
                        ...structDraft,
                        repoolChampPoolCount: Number(e.target.value),
                      })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                  >
                    <option value={1}>1 Championship Re-Pool</option>
                    <option value={2}>2 Championship Re-Pools</option>
                    <option value={4}>4 Championship Re-Pools</option>
                  </select>
                </div>
              )}

              {!isDraftDirectBracket && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Pool Play Days
                  </label>
                  <select
                    value={structDraft.poolPlayDays}
                    onChange={(e) =>
                      setStructDraft({ ...structDraft, poolPlayDays: Number(e.target.value) })
                    }
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                  >
                    {[1, 2, 3, 4].map((d) => (
                      <option key={d} value={d}>
                        {d} Day{d > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Secondary Toggles */}
            <div className="flex flex-wrap items-center gap-5 text-xs">
              {!isDraftPoolOnly && structDraft.formatMode !== 'double_elimination' && (
                <>
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={structDraft.includeConsolationBracket}
                      onChange={(e) =>
                        setStructDraft({
                          ...structDraft,
                          includeConsolationBracket: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300"
                    />
                    <span>
                      {structDraft.formatMode === 'pool_placement'
                        ? 'Include Silver / Placement Bracket'
                        : 'Include Consolation Bracket'}
                    </span>
                  </label>

                  {structDraft.includeConsolationBracket && !isDraftDirectBracket && (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="font-semibold text-slate-600">Consolation Tier:</span>
                      <select
                        value={structDraft.poolAdvanceConsolCount}
                        onChange={(e) =>
                          setStructDraft({
                            ...structDraft,
                            poolAdvanceConsolCount: Number(e.target.value),
                          })
                        }
                        className="bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold"
                      >
                        <option value={1}>Next 1 / Pool</option>
                        <option value={2}>Next 2 / Pool</option>
                      </select>
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={structDraft.includeBronzeMatch}
                      onChange={(e) =>
                        setStructDraft({
                          ...structDraft,
                          includeBronzeMatch: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300"
                    />
                    <span>Include Bronze / 3rd Place Match</span>
                  </label>
                </>
              )}

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preserveTeamsOnRebuild}
                  onChange={(e) => setPreserveTeamsOnRebuild(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Preserve existing confirmed teams &amp; logos</span>
              </label>
            </div>

            <div className="p-3 rounded-xl bg-t-accent-soft border border-t-accent/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="text-t-primary font-semibold">
                <strong>Draw Preview:</strong> {structDraft.teamCount} teams
                {!isDraftDirectBracket
                  ? structDraft.formatMode === 'power_pools_bracket'
                    ? ` (Power Pool A top seeds + ${Math.max(0, previewPools - 1)} lower pool${previewPools - 1 === 1 ? '' : 's'})`
                    : structDraft.formatMode === 'round_robin_double'
                    ? ` across ${previewPools} double round-robin pool${previewPools > 1 ? 's' : ''}`
                    : ` across ${previewPools} initial pool${previewPools > 1 ? 's' : ''}`
                  : structDraft.formatMode === 'double_elimination'
                  ? ' in Winners + Losers Double-Elimination Bracket'
                  : ' in direct seeded knockout bracket'}
                {structDraft.formatMode === 'pool_repool_bracket'
                  ? ` → ${structDraft.repoolChampPoolCount || 2} Championship Re-Pool(s)`
                  : ''}
                {!isDraftPoolOnly
                  ? structDraft.formatMode === 'double_elimination'
                    ? ' → Grand Final Champion'
                    : ` → ${previewChampEntrants}-team Championship Bracket${
                        structDraft.includeConsolationBracket
                          ? structDraft.formatMode === 'pool_placement'
                            ? ' + Silver Placement Bracket'
                            : ' + Consolation Bracket'
                          : ''
                      }`
                  : ' (Round-Robin Standings Winner)'}
              </div>

              {confirmFormatRebuild ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRebuildingFormat}
                    onClick={handleApplyStructureRebuild}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black shadow-2xs"
                  >
                    {isRebuildingFormat ? 'Rebuilding...' : 'Confirm Rebuild Schedule'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmFormatRebuild(false)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 font-bold text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmFormatRebuild(true)}
                  className="px-4 py-2 rounded-xl bg-t-primary hover-bg-t-primary-dark text-t-primary-fg font-black shadow-2xs shrink-0"
                >
                  Apply Format &amp; Rebuild Schedule
                </button>
              )}
            </div>
          </div>

          {/* Points System & Tiebreaker Configurator (Full Width for Easy Step Scanning) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                  <ListOrdered className="w-4 h-4 text-sky-600" />
                  <span>Standings Points &amp; Tiebreaker Rules</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select OFSAA Default, OVA Default, or customize how pool standings and ties resolve live.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveTiebreakConfig}
                className="px-4 py-2.5 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg font-bold rounded-xl text-xs shadow-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Save className="w-4 h-4 text-t-accent" />
                <span>Save Tiebreaker Rules</span>
              </button>
            </div>

            <TiebreakerBuilder value={tbDraft} onChange={setTbDraft} />
          </div>

          {/* Rules Quick Editor + Security & Co-Convenors */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Quick Rules Editor */}
            <form
              onSubmit={handleSaveRulesInSettings}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3 text-xs"
            >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-t-primary uppercase tracking-wider flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-sky-600" />
                    <span>Rules &amp; Tournament Info Page</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const nextSec: RuleSection = {
                        id: `sec-${Date.now()}`,
                        heading: `${rulesDraft.sections.length + 1}. New Rule Section`,
                        body: 'Describe competition rules here.',
                      };
                      setRulesDraft({
                        ...rulesDraft,
                        sections: [...rulesDraft.sections, nextSec],
                      });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-t-accent-soft text-t-primary font-bold border border-t-accent/40"
                  >
                    + Add Rule
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Rules Title</label>
                    <input
                      type="text"
                      value={rulesDraft.title}
                      onChange={(e) => setRulesDraft({ ...rulesDraft, title: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      External Rules URL (Optional)
                    </label>
                    <input
                      type="url"
                      value={rulesDraft.externalDocUrl || ''}
                      onChange={(e) =>
                        setRulesDraft({ ...rulesDraft, externalDocUrl: e.target.value })
                      }
                      placeholder="https://..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Notice Banner</label>
                  <textarea
                    rows={2}
                    value={rulesDraft.noticeBanner}
                    onChange={(e) =>
                      setRulesDraft({ ...rulesDraft, noticeBanner: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5"
                  />
                </div>

                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {rulesDraft.sections.map((sec) => (
                    <div
                      key={sec.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={sec.heading}
                          onChange={(e) =>
                            setRulesDraft({
                              ...rulesDraft,
                              sections: rulesDraft.sections.map((s) =>
                                s.id === sec.id ? { ...s, heading: e.target.value } : s
                              ),
                            })
                          }
                          className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRulesDraft({
                              ...rulesDraft,
                              sections: rulesDraft.sections.filter((s) => s.id !== sec.id),
                            })
                          }
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={sec.body}
                        onChange={(e) =>
                          setRulesDraft({
                            ...rulesDraft,
                            sections: rulesDraft.sections.map((s) =>
                              s.id === sec.id ? { ...s, body: e.target.value } : s
                            ),
                          })
                        }
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  className="px-4 py-2 bg-t-primary hover-bg-t-primary-dark text-t-primary-fg font-bold rounded-xl shadow-xs flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5 text-t-accent" />
                  <span>Save Rules Page Content</span>
                </button>
              </form>

              {/* Security & Co-Convenors */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-sm font-black text-t-primary uppercase tracking-wider">
                    Convenor Access &amp; Co-Convenors ({coConvenors.length})
                  </h3>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-500">Signed-In Account</span>
                    <span className="font-bold text-t-primary">{convenorEmail || 'Not signed in'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
                    <span className="font-bold text-slate-500">Role</span>
                    <span className="font-bold text-sky-700">
                      {isPrimaryAdmin ? 'Primary Convenor (Owner)' : 'Co-Convenor / Scorekeeper'}
                    </span>
                  </div>
                  {convenorUid && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80">
                      <span className="font-bold text-slate-500">UID</span>
                      <code className="font-mono text-[10px] bg-white px-2 py-0.5 rounded border border-slate-200 select-all">
                        {convenorUid}
                      </code>
                    </div>
                  )}
                </div>

                {isPreviewMode ? (
                  <p className="text-xs text-slate-600">
                    Co-convenor email invitations unlock automatically once you upload this tournament draft to the cloud after payment.
                  </p>
                ) : isPrimaryAdmin ? (
                  <>
                    <form onSubmit={handleAddCoConvenor} className="space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="email"
                          required
                          value={newCoEmail}
                          onChange={(e) => setNewCoEmail(e.target.value)}
                          placeholder="Google email (e.g. scorekeeper@school.edu)"
                          className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2"
                        />
                        <input
                          type="text"
                          value={newCoLabel}
                          onChange={(e) => setNewCoLabel(e.target.value)}
                          placeholder="Optional role (e.g. Court 2)"
                          maxLength={80}
                          className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isAddingCoConvenor || !newCoEmail.trim()}
                        className="px-3.5 py-2 bg-t-primary hover-bg-t-primary-dark disabled:opacity-50 text-t-primary-fg font-bold rounded-lg shadow-2xs flex items-center gap-1.5"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-t-accent" />
                        <span>{isAddingCoConvenor ? 'Granting...' : 'Grant Co-Convenor Access'}</span>
                      </button>
                    </form>

                    {coConvenorMsg && (
                      <div
                        className={`p-2.5 rounded-lg text-xs border ${
                          coConvenorMsg.error
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {coConvenorMsg.text}
                      </div>
                    )}

                    {coConvenors.length > 0 && (
                      <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                        {coConvenors.map((c) => (
                          <div
                            key={c.email}
                            className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs bg-white"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">{c.email}</div>
                              {c.label && <div className="text-[11px] text-slate-500">{c.label}</div>}
                            </div>
                            {confirmRevokeEmail === c.email ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleRevokeCoConvenor(c.email)}
                                  className="px-2 py-1 text-[11px] font-bold bg-rose-600 text-white rounded-lg"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRevokeEmail(null)}
                                  className="px-2 py-1 text-[11px] text-slate-600"
                                >
                                  Keep
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRevokeEmail(c.email)}
                                className="px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg shrink-0"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    Co-convenor permissions are managed by the tournament owner.
                  </p>
                )}
              </div>
          </div>
        </div>
      )}

      {/* TAB 5: BACKUP, IMPORT & RESET */}
      {activeAdminTab === 'backup' && (
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-sky-600" />
                <h3 className="text-base font-black text-t-primary">
                  Export / Restore Tournament JSON
                </h3>
              </div>
              <button
                type="button"
                onClick={handleDownloadJsonBackup}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-t-primary hover-bg-t-primary-dark text-t-primary-fg flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-t-accent" />
                <span>Download Backup JSON</span>
              </button>
            </div>

            <label className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-t-accent bg-t-accent-soft text-xs font-bold text-t-primary cursor-pointer hover:opacity-90">
              <Upload className="w-4 h-4" />
              <span>Upload JSON backup file from computer</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJsonFile}
                className="hidden"
              />
            </label>

            <div>
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                placeholder="Or paste tournament JSON content here..."
                rows={4}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2.5 text-xs font-mono text-slate-800 placeholder-slate-400"
              />
              <button
                type="button"
                onClick={handleImportJsonPaste}
                disabled={!jsonText.trim()}
                className="mt-2 w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg border border-slate-300 disabled:opacity-50"
              >
                Import from Pasted JSON
              </button>
            </div>

            {importStatus && (
              <div className="p-2.5 rounded-lg bg-t-accent-soft border border-t-accent/40 text-xs font-semibold text-t-primary">
                {importStatus}
              </div>
            )}
          </div>

          <div className="bg-white border border-rose-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-black text-rose-800">Reset Tournament to Blank Skeleton</h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Clears all team names, match scores, and resets to default blank seed placeholders.
              </p>
            </div>
            {confirmResetSkeleton ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await resetToSkeleton();
                    setConfirmResetSkeleton(false);
                    showBanner('Tournament reset to clean skeleton.');
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black"
                >
                  Confirm Full Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetSkeleton(false)}
                  className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmResetSkeleton(true)}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Tournament</span>
              </button>
            )}
          </div>

          {isPreviewMode ? (
            <div className="bg-rose-50/70 border border-rose-300 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-black text-rose-900">Discard Preview Draft</h4>
                <p className="text-xs text-rose-800/80 mt-0.5">
                  Removes this local preview draft from your browser and returns to the Design Studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activePreviewDraftId) {
                    deletePreviewDraft(activePreviewDraftId);
                  }
                  exitTournamentPreview();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Discard Draft</span>
              </button>
            </div>
          ) : (isPrimaryAdmin || isSuperAdmin) && (
            <div className="bg-rose-50/70 border border-rose-300 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-black text-rose-900">Delete Tournament Permanently</h4>
                <p className="text-xs text-rose-800/80 mt-0.5">
                  Permanently deletes &ldquo;{tournament.name}&rdquo; from ScoreBox, clears all teams and results, and disables its spectator share link.
                </p>
              </div>
              {confirmDeleteTournament ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isDeletingTournament}
                    onClick={async () => {
                      setIsDeletingTournament(true);
                      try {
                        await deleteTournament(tournament.id);
                      } catch (err) {
                        showBanner(extractSaveErrorMessage(err), true);
                        setIsDeletingTournament(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black"
                  >
                    {isDeletingTournament ? 'Deleting...' : 'Confirm Permanent Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={isDeletingTournament}
                    onClick={() => setConfirmDeleteTournament(false)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTournament(true)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Tournament</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
