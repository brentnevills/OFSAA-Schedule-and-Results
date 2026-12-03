import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScoreBoxMark } from './ScoreBoxBrand';
import {
  DEFAULT_BILLING_CONFIG,
  DEFAULT_SITE_DEFAULTS,
  MAIN_SITE_ADMIN_EMAIL,
  SiteDefaultsSettings,
  useTournament,
  extractSaveErrorMessage,
} from '../context/TournamentContext';
import {
  BillingConfigSettings,
  BillingCurrency,
  BillingLedgerStatus,
  BillingPaymentMethod,
  LeagueBillingModel,
  LeagueLicenseStatus,
  LeagueOrganization,
  formatCurrencyCents,
} from '../types/billing';
import { TournamentFormatMode } from '../types/tournament';
import { TOURNAMENT_THEME_PRESETS } from '../utils/themeUtils';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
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
  XCircle,
} from 'lucide-react';

type AdminSettingsSection = 'creators' | 'billing' | 'defaults' | 'tournaments';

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
    billingConfig,
    billingControlError,
    saveBillingConfig,
    leagues,
    licenseCodes,
    saveLicenseCode,
    toggleLicenseCodeActive,
    deleteLicenseCode,
    saveLeague,
    renewLeagueAnnualLicense,
    grantLeagueCredits,
    grantCreatorCredits,
    deleteLeague,
    updateApprovedCreatorLeague,
    billingLedger,
    billingRequests,
    stripeEnabled,
    recordManualLedgerPayment,
    updateLedgerEntryStatus,
    resolveBillingRequest,
    allSiteTournaments,
    allSiteTournamentsLoading,
    allSiteTournamentsError,
  } = useTournament();

  const [activeSection, setActiveSection] = useState<AdminSettingsSection>('creators');
  const codeFormRef = useRef<HTMLFormElement | null>(null);

  // Creator Access & Allowlist state
  const [newCreatorEmail, setNewCreatorEmail] = useState('');
  const [newCreatorLabel, setNewCreatorLabel] = useState('');
  const [newCreatorLeagueId, setNewCreatorLeagueId] = useState('');
  const [newCreatorRole, setNewCreatorRole] = useState<'organizer' | 'league_admin'>('organizer');
  const [newCreatorAllowance, setNewCreatorAllowance] = useState<'1' | '5' | '10' | 'unlimited'>('1');
  const [busyCreatorEmail, setBusyCreatorEmail] = useState<string | null>(null);
  const [creatorSearch, setCreatorSearch] = useState('');
  const [isUpdatingPolicy, setIsUpdatingPolicy] = useState(false);
  const [isAddingCreator, setIsAddingCreator] = useState(false);
  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);
  const [creatorMsg, setCreatorMsg] = useState<{ text: string; error?: boolean } | null>(null);

  // Billing Config & Leagues state
  const [annualFeeDollars, setAnnualFeeDollars] = useState<string>(() =>
    (billingConfig.defaultAnnualFeeCents / 100).toFixed(2)
  );
  const [allAccessFeeDollars, setAllAccessFeeDollars] = useState<string>(() =>
    ((billingConfig.defaultAllAccessFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents) / 100).toFixed(2)
  );
  const [perTournamentDollars, setPerTournamentDollars] = useState<string>(() =>
    (billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2)
  );
  const [individualFeeDollars, setIndividualFeeDollars] = useState<string>(() =>
    ((billingConfig.defaultIndividualTournamentFeeCents ?? DEFAULT_BILLING_CONFIG.defaultIndividualTournamentFeeCents) / 100).toFixed(2)
  );
  const [billingCurrency, setBillingCurrency] = useState<BillingCurrency>(billingConfig.currency);
  const [enforceLicensing, setEnforceLicensing] = useState<boolean>(billingConfig.enforceLicensing);
  const [allowPayAsYouGoInvoicing, setAllowPayAsYouGoInvoicing] = useState<boolean>(
    billingConfig.allowPayAsYouGoInvoicing
  );
  const [paymentInstructions, setPaymentInstructions] = useState<string>(
    billingConfig.paymentInstructions
  );
  const [isSavingBillingCfg, setIsSavingBillingCfg] = useState(false);
  const [billingMsg, setBillingMsg] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    setAnnualFeeDollars((billingConfig.defaultAnnualFeeCents / 100).toFixed(2));
    setAllAccessFeeDollars(
      ((billingConfig.defaultAllAccessFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents) / 100).toFixed(2)
    );
    setPerTournamentDollars((billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2));
    setIndividualFeeDollars(
      ((billingConfig.defaultIndividualTournamentFeeCents ?? DEFAULT_BILLING_CONFIG.defaultIndividualTournamentFeeCents) / 100).toFixed(2)
    );
    setBillingCurrency(billingConfig.currency);
    setEnforceLicensing(billingConfig.enforceLicensing);
    setAllowPayAsYouGoInvoicing(billingConfig.allowPayAsYouGoInvoicing);
    setPaymentInstructions(billingConfig.paymentInstructions);
  }, [billingConfig]);

  // League Create / Edit Form state
  const todayIsoDate = new Date().toISOString().slice(0, 10);
  const oneYearLaterIsoDate = (() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const [editingLeagueId, setEditingLeagueId] = useState<string | null>(null);
  const [leagueName, setLeagueName] = useState('');
  const [leagueShortCode, setLeagueShortCode] = useState('');
  const [leagueContactEmail, setLeagueContactEmail] = useState('');
  const [leagueContactName, setLeagueContactName] = useState('');
  const [leagueBillingModel, setLeagueBillingModel] = useState<LeagueBillingModel>('credits');
  const [leagueStatus, setLeagueStatus] = useState<LeagueLicenseStatus>('active');
  const [leagueAnnualDollars, setLeagueAnnualDollars] = useState<string>(() =>
    (billingConfig.defaultAnnualFeeCents / 100).toFixed(2)
  );
  const [leagueAllAccessDollars, setLeagueAllAccessDollars] = useState<string>(() =>
    ((billingConfig.defaultAllAccessFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents) / 100).toFixed(2)
  );
  const [leagueIncludesAllTournaments, setLeagueIncludesAllTournaments] = useState<boolean>(false);
  const [leaguePerTournDollars, setLeaguePerTournDollars] = useState<string>(() =>
    (billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2)
  );
  const [leagueAnnualPaid, setLeagueAnnualPaid] = useState<boolean>(true);
  const [leagueCredits, setLeagueCredits] = useState<number>(10);
  const [leagueStartsAt, setLeagueStartsAt] = useState<string>(todayIsoDate);
  const [leagueExpiresAt, setLeagueExpiresAt] = useState<string>(oneYearLaterIsoDate);
  const [leagueNotes, setLeagueNotes] = useState<string>('');
  const [isSavingLeague, setIsSavingLeague] = useState<boolean>(false);
  const [confirmDeleteLeagueId, setConfirmDeleteLeagueId] = useState<string | null>(null);
  const [busyLeagueActionId, setBusyLeagueActionId] = useState<string | null>(null);

  // Ledger & Requests Filter state
  const [ledgerLeagueFilter, setLedgerLeagueFilter] = useState<string>('all');
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<string>('all');
  const [showResolvedRequests, setShowResolvedRequests] = useState<boolean>(false);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [manualPayLeagueId, setManualPayLeagueId] = useState<string>('');
  const [manualPayDollars, setManualPayDollars] = useState<string>('25.00');
  const [manualPayMethod, setManualPayMethod] = useState<BillingPaymentMethod>('etransfer');
  const [manualPayNote, setManualPayNote] = useState<string>('');
  const [isRecordingPayment, setIsRecordingPayment] = useState<boolean>(false);

  // Licensing Code Builder state
  const [codeValue, setCodeValue] = useState<string>('');
  const [codeLabel, setCodeLabel] = useState<string>('');
  const [codeFeeDollars, setCodeFeeDollars] = useState<string>(() =>
    (billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2)
  );
  const [codeFeeCustomEdited, setCodeFeeCustomEdited] = useState<boolean>(false);
  const [codeCreditsPerUse, setCodeCreditsPerUse] = useState<number>(1);
  const [codeLeagueId, setCodeLeagueId] = useState<string>('');
  const [codeMaxRedemptions, setCodeMaxRedemptions] = useState<number>(0);
  const [codeExpiresAt, setCodeExpiresAt] = useState<string>('');
  const [isSavingCode, setIsSavingCode] = useState<boolean>(false);
  const [copiedLicenseCode, setCopiedLicenseCode] = useState<string | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [busyCodeId, setBusyCodeId] = useState<string | null>(null);

  useEffect(() => {
    if (!codeFeeCustomEdited) {
      setCodeFeeDollars((billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2));
    }
  }, [billingConfig.defaultPerTournamentFeeCents, codeFeeCustomEdited]);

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

  const billingMetrics = useMemo(() => {
    const activeLeagues = leagues.filter((l) => l.licenseStatus === 'active').length;
    const totalCollectedCents = billingLedger
      .filter(
        (e) =>
          e.status === 'paid' &&
          (e.entryType === 'annual_license' ||
            e.entryType === 'credit_pack' ||
            e.entryType === 'tournament_fee')
      )
      .reduce((sum, e) => sum + (e.amountCents || 0), 0);
    const totalUnpaidCents = billingLedger
      .filter((e) => e.status === 'unpaid')
      .reduce((sum, e) => sum + Math.max(0, e.amountCents || 0), 0);
    const pendingRequests = billingRequests.filter((r) => r.status === 'pending');
    return {
      activeLeagues,
      totalCollectedCents,
      totalUnpaidCents,
      pendingRequests,
    };
  }, [leagues, billingLedger, billingRequests]);

  const filteredLedger = useMemo(() => {
    return billingLedger.filter((entry) => {
      if (ledgerLeagueFilter !== 'all' && entry.leagueId !== ledgerLeagueFilter) return false;
      if (ledgerStatusFilter !== 'all' && entry.status !== ledgerStatusFilter) return false;
      return true;
    });
  }, [billingLedger, ledgerLeagueFilter, ledgerStatusFilter]);

  const visibleRequests = useMemo(() => {
    if (showResolvedRequests) return billingRequests;
    return billingRequests.filter((r) => r.status === 'pending');
  }, [billingRequests, showResolvedRequests]);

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
    const chosenLeague = leagues.find((l) => l.id === newCreatorLeagueId);
    const isUnlimited = newCreatorAllowance === 'unlimited';
    const creditGrant = isUnlimited ? 0 : Math.max(1, Number(newCreatorAllowance) || 1);
    const res = await addApprovedCreator(newCreatorEmail, newCreatorLabel, {
      leagueId: chosenLeague?.id || '',
      leagueName: chosenLeague?.name || '',
      role: chosenLeague ? newCreatorRole : undefined,
      unlimitedAccess: isUnlimited,
      tournamentCredits: creditGrant,
    });
    setIsAddingCreator(false);
    if (res.ok) {
      setCreatorMsg({
        text: `Approved ${newCreatorEmail.trim().toLowerCase()}${
          chosenLeague ? ` (${chosenLeague.shortCode})` : ''
        } with ${isUnlimited ? 'unlimited access' : `${creditGrant} tournament credit${creditGrant === 1 ? '' : 's'}`}.`,
      });
      setNewCreatorEmail('');
      setNewCreatorLabel('');
      setNewCreatorLeagueId('');
      setNewCreatorAllowance('1');
    } else {
      setCreatorMsg({ text: res.error || 'Could not add approved creator.', error: true });
    }
  };

  const handleCreatorCreditAction = async (
    email: string,
    creditsDelta: number,
    options?: { unlimitedAccess?: boolean }
  ) => {
    setCreatorMsg(null);
    setBusyCreatorEmail(email);
    const res = await grantCreatorCredits(email, creditsDelta, options);
    setBusyCreatorEmail(null);
    if (res.ok) {
      if (options?.unlimitedAccess !== undefined) {
        setCreatorMsg({
          text: options.unlimitedAccess
            ? `Granted unlimited tournament creation to ${email}.`
            : `Switched ${email} to metered tournament credits.`,
        });
      } else {
        setCreatorMsg({ text: `Added +${creditsDelta} tournament credit to ${email}.` });
      }
    } else {
      setCreatorMsg({ text: res.error || 'Could not update organizer credits.', error: true });
    }
  };

  const handleCreatorLeagueAssign = async (
    email: string,
    leagueId: string,
    role: 'organizer' | 'league_admin'
  ) => {
    setCreatorMsg(null);
    const chosenLeague = leagues.find((l) => l.id === leagueId);
    const res = await updateApprovedCreatorLeague(email, {
      leagueId: chosenLeague?.id || '',
      leagueName: chosenLeague?.name || '',
      role: chosenLeague ? role : undefined,
    });
    if (res.ok) {
      setCreatorMsg({
        text: chosenLeague
          ? `Assigned ${email} to ${chosenLeague.shortCode} (${role === 'league_admin' ? 'League Admin' : 'Organizer'}).`
          : `Unassigned league from ${email}.`,
      });
    } else {
      setCreatorMsg({ text: res.error || 'Unable to update league assignment.', error: true });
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

  const pricingSectionRef = useRef<HTMLElement | null>(null);

  const handleSaveBillingConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingMsg(null);

    const parsedAnnual = Number(annualFeeDollars);
    const parsedAllAccess = Number(allAccessFeeDollars);
    const parsedPerTourn = Number(perTournamentDollars);
    const parsedIndividual = Number(individualFeeDollars);

    if (
      !Number.isFinite(parsedAnnual) ||
      !Number.isFinite(parsedAllAccess) ||
      !Number.isFinite(parsedPerTourn) ||
      !Number.isFinite(parsedIndividual) ||
      parsedAnnual < 0 ||
      parsedAllAccess < 0 ||
      parsedPerTourn < 0 ||
      parsedIndividual < 0
    ) {
      setBillingMsg({
        text: 'Please enter valid non-negative dollar amounts for every pricing field.',
        error: true,
      });
      return;
    }

    const annualCents = Math.round(parsedAnnual * 100);
    const allAccessCents = Math.round(parsedAllAccess * 100);
    const perTournCents = Math.round(parsedPerTourn * 100);
    const individualCents = Math.round(parsedIndividual * 100);

    if (annualCents > 100_000_000 || allAccessCents > 100_000_000) {
      setBillingMsg({
        text: 'Annual organization fees cannot exceed $1,000,000.00.',
        error: true,
      });
      return;
    }

    if (perTournCents > 10_000_000 || individualCents > 10_000_000) {
      setBillingMsg({
        text: 'Per-tournament fees cannot exceed $100,000.00.',
        error: true,
      });
      return;
    }

    setIsSavingBillingCfg(true);
    const res = await saveBillingConfig({
      defaultAnnualFeeCents: annualCents,
      defaultAllAccessFeeCents: allAccessCents,
      defaultPerTournamentFeeCents: perTournCents,
      defaultIndividualTournamentFeeCents: individualCents,
      currency: billingCurrency,
      enforceLicensing,
      allowPayAsYouGoInvoicing,
      paymentInstructions,
    });
    setIsSavingBillingCfg(false);
    if (res.ok) {
      setBillingMsg({
        text: `Saved pricing: Individual ${formatCurrencyCents(individualCents, billingCurrency)}, Code Rate ${formatCurrencyCents(perTournCents, billingCurrency)}, Org Solo ${formatCurrencyCents(annualCents, billingCurrency)} (+${formatCurrencyCents(allAccessCents, billingCurrency)} All-Access).`,
      });
    } else {
      setBillingMsg({ text: res.error || 'Failed to save billing schedule.', error: true });
    }
  };

  const resetLeagueForm = () => {
    setEditingLeagueId(null);
    setLeagueName('');
    setLeagueShortCode('');
    setLeagueContactEmail('');
    setLeagueContactName('');
    setLeagueBillingModel('credits');
    setLeagueStatus('active');
    setLeagueAnnualDollars((billingConfig.defaultAnnualFeeCents / 100).toFixed(2));
    setLeagueAllAccessDollars(
      ((billingConfig.defaultAllAccessFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents) / 100).toFixed(2)
    );
    setLeagueIncludesAllTournaments(false);
    setLeaguePerTournDollars((billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2));
    setLeagueAnnualPaid(true);
    setLeagueCredits(10);
    setLeagueStartsAt(todayIsoDate);
    setLeagueExpiresAt(oneYearLaterIsoDate);
    setLeagueNotes('');
  };

  const populateLeagueForEdit = (l: LeagueOrganization) => {
    setEditingLeagueId(l.id);
    setLeagueName(l.name);
    setLeagueShortCode(l.shortCode);
    setLeagueContactEmail(l.contactEmail);
    setLeagueContactName(l.contactName || '');
    setLeagueBillingModel(l.billingModel);
    setLeagueStatus(l.licenseStatus);
    setLeagueAnnualDollars((l.annualFeeCents / 100).toFixed(2));
    setLeagueAllAccessDollars(
      ((l.allAccessFeeCents ?? billingConfig.defaultAllAccessFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents) / 100).toFixed(2)
    );
    setLeagueIncludesAllTournaments(Boolean(l.includesAllTournaments));
    setLeaguePerTournDollars((l.perTournamentFeeCents / 100).toFixed(2));
    setLeagueAnnualPaid(l.annualFeePaid);
    setLeagueCredits(l.tournamentCredits);
    setLeagueStartsAt(l.licenseStartsAt || todayIsoDate);
    setLeagueExpiresAt(l.licenseExpiresAt || oneYearLaterIsoDate);
    setLeagueNotes(l.notes || '');
  };

  const applyLeaguePreset = (preset: 'ofsaa' | 'ova') => {
    setEditingLeagueId(null);
    if (preset === 'ofsaa') {
      setLeagueName('Ontario Federation of School Athletic Associations');
      setLeagueShortCode('OFSAA');
      setLeagueBillingModel('invoice');
      setLeagueCredits(0);
      setLeagueIncludesAllTournaments(true);
    } else {
      setLeagueName('Ontario Volleyball Association');
      setLeagueShortCode('OVA');
      setLeagueBillingModel('credits');
      setLeagueCredits(15);
      setLeagueIncludesAllTournaments(false);
    }
    setLeagueStatus('active');
    setLeagueAnnualPaid(true);
    setLeagueAnnualDollars((billingConfig.defaultAnnualFeeCents / 100).toFixed(2));
    setLeagueAllAccessDollars(
      ((billingConfig.defaultAllAccessFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents) / 100).toFixed(2)
    );
    setLeaguePerTournDollars((billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2));
    setLeagueStartsAt(todayIsoDate);
    setLeagueExpiresAt(oneYearLaterIsoDate);
  };

  const handleSaveLeagueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingMsg(null);
    setIsSavingLeague(true);
    const res = await saveLeague({
      ...(editingLeagueId ? { id: editingLeagueId } : {}),
      name: leagueName,
      shortCode: leagueShortCode,
      contactEmail: leagueContactEmail,
      contactName: leagueContactName,
      billingModel: leagueBillingModel,
      licenseStatus: leagueStatus,
      annualFeeCents: Math.max(0, Math.round((parseFloat(leagueAnnualDollars) || 0) * 100)),
      annualFeePaid: leagueAnnualPaid,
      includesAllTournaments: leagueIncludesAllTournaments,
      allAccessFeeCents: Math.max(0, Math.round((parseFloat(leagueAllAccessDollars) || 0) * 100)),
      perTournamentFeeCents: Math.max(
        0,
        Math.round((parseFloat(leaguePerTournDollars) || 0) * 100)
      ),
      tournamentCredits: Math.max(0, Math.round(leagueCredits || 0)),
      licenseStartsAt: leagueStartsAt,
      licenseExpiresAt: leagueExpiresAt,
      notes: leagueNotes,
    });
    setIsSavingLeague(false);
    if (res.ok && res.league) {
      setBillingMsg({
        text: editingLeagueId
          ? `Updated organization "${res.league.name}".`
          : `Created organization "${res.league.name}" (${res.league.shortCode}).`,
      });
      resetLeagueForm();
    } else {
      setBillingMsg({ text: res.error || 'Could not save league.', error: true });
    }
  };

  const handleRenewLeague = async (l: LeagueOrganization) => {
    setBillingMsg(null);
    setBusyLeagueActionId(l.id);
    const res = await renewLeagueAnnualLicense(l.id, { markPaid: true, paymentMethod: 'manual' });
    setBusyLeagueActionId(null);
    if (res.ok) {
      setBillingMsg({ text: `Renewed annual license for ${l.shortCode} (+1 year).` });
    } else {
      setBillingMsg({ text: res.error || 'Renewal failed.', error: true });
    }
  };

  const handleGrantCredits = async (l: LeagueOrganization, count: number) => {
    setBillingMsg(null);
    setBusyLeagueActionId(l.id);
    const res = await grantLeagueCredits(l.id, count, {
      markPaid: true,
      paymentMethod: 'manual',
    });
    setBusyLeagueActionId(null);
    if (res.ok) {
      setBillingMsg({ text: `Added +${count} tournament credits to ${l.shortCode}.` });
    } else {
      setBillingMsg({ text: res.error || 'Failed to add credits.', error: true });
    }
  };

  const handleDeleteLeague = async (l: LeagueOrganization) => {
    setBillingMsg(null);
    setBusyLeagueActionId(l.id);
    const res = await deleteLeague(l.id);
    setBusyLeagueActionId(null);
    setConfirmDeleteLeagueId(null);
    if (res.ok) {
      setBillingMsg({ text: `Deleted league "${l.name}".` });
      if (editingLeagueId === l.id) resetLeagueForm();
    } else {
      setBillingMsg({ text: res.error || 'Failed to delete league.', error: true });
    }
  };

  const handleResolveRequest = async (id: string, decision: 'approved' | 'rejected') => {
    setBillingMsg(null);
    setBusyRequestId(id);
    const res = await resolveBillingRequest(id, decision);
    setBusyRequestId(null);
    if (res.ok) {
      setBillingMsg({
        text:
          decision === 'approved'
            ? 'Approved payment, granted tournament creation access, and recorded entry in the fee ledger.'
            : 'Marked billing request as declined.',
      });
    } else {
      setBillingMsg({ text: res.error || 'Could not resolve request.', error: true });
    }
  };

  const handleGenerateRandomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const yr = new Date().getFullYear();
    setCodeValue(`ORG-${yr}-${suffix}`);
    if (!codeLabel.trim()) {
      setCodeLabel(`${yr} Tournament Organizer License`);
    }
  };

  const handleIssueCodeForLeague = (l: LeagueOrganization) => {
    const yr = new Date().getFullYear();
    const cleanShort = l.shortCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'LEAGUE';
    setCodeValue(`${cleanShort}-${yr}`);
    setCodeLabel(`${l.shortCode} Organizer Per-Tournament Pass`);
    setCodeLeagueId(l.id);
    setCodeFeeDollars((l.perTournamentFeeCents / 100).toFixed(2));
    setCodeFeeCustomEdited(false);
    setCodeCreditsPerUse(1);
    setBillingMsg(null);
    codeFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSaveLicenseCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingMsg(null);
    setIsSavingCode(true);
    const selectedLeague = leagues.find((l) => l.id === codeLeagueId);
    const feeCents = Math.max(0, Math.round((parseFloat(codeFeeDollars) || 0) * 100));
    const creditsPerRedemption = Math.max(1, Math.min(100, Math.round(Number(codeCreditsPerUse) || 1)));
    const res = await saveLicenseCode({
      code: codeValue,
      label: codeLabel,
      leagueId: selectedLeague?.id || '',
      leagueName: selectedLeague?.name || '',
      feeCents,
      creditsPerRedemption,
      maxRedemptions: Math.max(0, Math.round(Number(codeMaxRedemptions) || 0)),
      expiresAt: codeExpiresAt,
      isActive: true,
    });
    setIsSavingCode(false);
    if (res.ok && res.licenseCode) {
      setBillingMsg({
        text: `Saved licensing code "${res.licenseCode.code}" (${formatCurrencyCents(
          res.licenseCode.feeCents,
          billingConfig.currency
        )} organizer fee · grants ${creditsPerRedemption} tournament${creditsPerRedemption === 1 ? '' : 's'}).`,
      });
      setCodeValue('');
      setCodeLabel('');
      setCodeLeagueId('');
      setCodeMaxRedemptions(0);
      setCodeExpiresAt('');
      setCodeCreditsPerUse(1);
      setCodeFeeCustomEdited(false);
      setCodeFeeDollars((billingConfig.defaultPerTournamentFeeCents / 100).toFixed(2));
    } else {
      setBillingMsg({ text: res.error || 'Could not save licensing code.', error: true });
    }
  };

  const handleToggleLicenseCode = async (code: string, nextActive: boolean) => {
    setBillingMsg(null);
    setBusyCodeId(code);
    const res = await toggleLicenseCodeActive(code, nextActive);
    setBusyCodeId(null);
    if (!res.ok) {
      setBillingMsg({ text: res.error || 'Could not update code status.', error: true });
    }
  };

  const handleDeleteLicenseCode = async (code: string) => {
    setBillingMsg(null);
    setBusyCodeId(code);
    const res = await deleteLicenseCode(code);
    setBusyCodeId(null);
    setConfirmDeleteCode(null);
    if (res.ok) {
      setBillingMsg({ text: `Deleted licensing code "${code}".` });
    } else {
      setBillingMsg({ text: res.error || 'Could not delete licensing code.', error: true });
    }
  };

  const handleCopyLicenseCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedLicenseCode(code);
      window.setTimeout(() => setCopiedLicenseCode((p) => (p === code ? null : p)), 2500);
    } catch {
      setCopiedLicenseCode(code);
    }
  };

  const handleRecordManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPayLeagueId) return;
    const cents = Math.max(0, Math.round((parseFloat(manualPayDollars) || 0) * 100));
    if (cents <= 0) {
      setBillingMsg({ text: 'Enter a payment amount greater than $0.00.', error: true });
      return;
    }
    setBillingMsg(null);
    setIsRecordingPayment(true);
    const league = leagues.find((l) => l.id === manualPayLeagueId);
    const res = await recordManualLedgerPayment({
      leagueId: manualPayLeagueId,
      entryType: 'payment',
      description: `Payment received (${league?.shortCode || 'League'})`,
      amountCents: cents,
      paymentMethod: manualPayMethod,
      status: 'paid',
      referenceNote: manualPayNote,
    });
    setIsRecordingPayment(false);
    if (res.ok) {
      setBillingMsg({
        text: `Recorded ${formatCurrencyCents(cents, billingConfig.currency)} payment for ${
          league?.shortCode || 'league'
        }.`,
      });
      setManualPayNote('');
    } else {
      setBillingMsg({ text: res.error || 'Could not record payment.', error: true });
    }
  };

  const handleLedgerStatusChange = async (
    entryId: string,
    status: BillingLedgerStatus,
    paymentMethod?: BillingPaymentMethod
  ) => {
    setBillingMsg(null);
    const res = await updateLedgerEntryStatus(entryId, status, paymentMethod);
    if (!res.ok) {
      setBillingMsg({ text: res.error || 'Could not update ledger entry.', error: true });
    }
  };

  const handleExportLedgerCsv = () => {
    const header = [
      'Date',
      'League',
      'Type',
      'Description',
      'Creator Email',
      'Amount',
      'Currency',
      'Credits Delta',
      'Method',
      'Status',
      'Reference',
    ];
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const rows = filteredLedger.map((e) => [
      e.createdAt.slice(0, 10),
      e.leagueName,
      e.entryType,
      e.description,
      e.creatorEmail,
      (e.amountCents / 100).toFixed(2),
      e.currency,
      e.creditsDelta ?? '',
      e.paymentMethod,
      e.status,
      e.referenceNote || e.stripeSessionId || '',
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `billing-statement-${ledgerLeagueFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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
            <span>Back to ScoreBox</span>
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
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-2 transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
              <ScoreBoxMark variant="dark" className="h-4 w-auto shrink-0" />
              <span className="hidden sm:inline">ScoreBox</span>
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
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <p className="text-sm text-slate-600 max-w-2xl">
                Signed in as <strong className="text-slate-900">{userDisplayName || userEmail}</strong> ({userEmail || MAIN_SITE_ADMIN_EMAIL}). Manage creator access, platform pricing, organization licenses, and hosted events.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveSection('billing');
                  window.setTimeout(() => {
                    pricingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 50);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                Edit Platform Pricing
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500">Creation Mode</div>
              <div className="font-display text-sm font-bold text-[#0b2341] mt-0.5">
                {creatorAccessMode === 'allowlist' ? 'Allowlist' : 'Open'}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center">
              <div className="text-[11px] font-semibold text-slate-500">Active Leagues</div>
              <div className="font-display text-sm font-bold text-[#0b2341] mt-0.5 tabular-nums">
                {billingMetrics.activeLeagues} / {leagues.length}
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
              id: 'billing' as const,
              label:
                billingMetrics.pendingRequests.length > 0
                  ? `Pricing, Leagues & Billing (${billingMetrics.pendingRequests.length} Pending)`
                  : 'Pricing, Leagues & Billing',
              icon: <CreditCard className="w-4 h-4" />,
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Assign to League
                      </label>
                      <select
                        value={newCreatorLeagueId}
                        onChange={(e) => setNewCreatorLeagueId(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        <option value="">Independent / Unassigned</option>
                        {leagues.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.shortCode} — {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        League Role
                      </label>
                      <select
                        value={newCreatorRole}
                        disabled={!newCreatorLeagueId}
                        onChange={(e) =>
                          setNewCreatorRole(e.target.value as 'organizer' | 'league_admin')
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2.5 text-slate-900 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        <option value="organizer">Tournament Organizer</option>
                        <option value="league_admin">League Admin</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Tournament Creation Allowance
                    </label>
                    <select
                      value={newCreatorAllowance}
                      onChange={(e) =>
                        setNewCreatorAllowance(
                          e.target.value as '1' | '5' | '10' | 'unlimited'
                        )
                      }
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="1">1 Tournament Credit</option>
                      <option value="5">5 Tournament Credits</option>
                      <option value="10">10 Tournament Credits</option>
                      <option value="unlimited">Unlimited Access (Comp / Staff)</option>
                    </select>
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
                        {userEmail || MAIN_SITE_ADMIN_EMAIL}
                      </div>
                      <div className="text-[11px] text-sky-800">
                        Main Site Administrator · Permanent Creation &amp; Billing Privileges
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
                    filteredCreators.map((c) => {
                      const credits = c.tournamentCredits || 0;
                      const isRowBusy = busyCreatorEmail === c.email;
                      return (
                        <div
                          key={c.email}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-slate-900 truncate">
                                {c.email}
                              </span>
                              {c.unlimitedAccess ? (
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                                  Unlimited
                                </span>
                              ) : credits >= 1 ? (
                                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold uppercase tabular-nums">
                                  {credits} Credit{credits === 1 ? '' : 's'} Left
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold uppercase">
                                  0 Credits · Renewal Needed
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {[
                                c.label || 'Approved Organizer',
                                c.leagueName ? `League: ${c.leagueName}` : '',
                                c.licenseCode ? `Code: ${c.licenseCode}` : '',
                                c.tournamentsCreatedCount
                                  ? `${c.tournamentsCreatedCount} created`
                                  : '',
                                c.addedAt ? `Added ${c.addedAt.slice(0, 10)}` : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleCreatorCreditAction(c.email, 1)}
                              className="px-2 py-1 text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg disabled:opacity-50"
                              title="Add 1 paid tournament creation credit"
                            >
                              +1 Credit
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() =>
                                handleCreatorCreditAction(c.email, 0, {
                                  unlimitedAccess: !c.unlimitedAccess,
                                })
                              }
                              className="px-2 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg disabled:opacity-50"
                            >
                              {c.unlimitedAccess ? 'Set Metered' : 'Unlimited'}
                            </button>

                            {leagues.length > 0 && (
                              <select
                                aria-label={`League assignment for ${c.email}`}
                                value={c.leagueId || ''}
                                onChange={(e) =>
                                  handleCreatorLeagueAssign(
                                    c.email,
                                    e.target.value,
                                    c.role || 'organizer'
                                  )
                                }
                                className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-800 max-w-[140px]"
                              >
                                <option value="">No League</option>
                                {leagues.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.shortCode}
                                  </option>
                                ))}
                              </select>
                            )}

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
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* SECTION 2: LEAGUES & FEE BILLING */}
        {activeSection === 'billing' && (
          <div className="space-y-6">
            {/* Platform Hosting & Licensing Tiers Callout */}
            <section className="bg-sky-50/80 border border-sky-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
              <div className="space-y-1">
                <div className="font-display text-sm font-bold text-[#0b2341]">
                  Organization &amp; Individual Licensing Tiers · Firebase Charges Covered by Site Owner
                </div>
                <p className="text-slate-700 leading-relaxed max-w-3xl">
                  <strong>1) Individual Tournament Pass (No Org License)</strong> lets organizers without an organization license purchase single-event access at the higher individual rate.{' '}
                  <strong>2) Solo Organization License</strong> covers organization access with lower per-event fees.{' '}
                  <strong>3) Organization + All-Tournaments Access</strong> includes all organization events ($0 per event).
                </p>
              </div>
              <div className="shrink-0 bg-white border border-sky-200 rounded-xl px-4 py-2.5 text-right">
                <div className="text-[10px] font-bold uppercase text-slate-500">Default Schedule</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">
                  Individual:{' '}
                  {formatCurrencyCents(
                    billingConfig.defaultIndividualTournamentFeeCents ??
                      DEFAULT_BILLING_CONFIG.defaultIndividualTournamentFeeCents,
                    billingConfig.currency
                  )}
                  /event · Code:{' '}
                  {formatCurrencyCents(billingConfig.defaultPerTournamentFeeCents, billingConfig.currency)}
                  /event · Org:{' '}
                  {formatCurrencyCents(billingConfig.defaultAnnualFeeCents, billingConfig.currency)}/yr
                </div>
              </div>
            </section>

            {/* Revenue & Licensing KPI Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500 flex items-center justify-between">
                  <span>Active League Licenses</span>
                  <Building2 className="w-4 h-4 text-sky-600" />
                </div>
                <div className="font-display text-2xl font-extrabold text-[#0b2341] tabular-nums">
                  {billingMetrics.activeLeagues}
                  <span className="text-xs font-semibold text-slate-500 ml-1">
                    / {leagues.length} leagues
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {billingConfig.enforceLicensing
                    ? 'Per-tournament credits & league licenses enforced'
                    : 'One-time code unlock mode active'}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500 flex items-center justify-between">
                  <span>Collected Revenue</span>
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
                  {formatCurrencyCents(billingMetrics.totalCollectedCents, billingConfig.currency)}
                </div>
                <div className="text-[11px] text-slate-500">
                  Annual licenses, credits &amp; settled fees
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500 flex items-center justify-between">
                  <span>Outstanding / Unpaid Fees</span>
                  <Receipt className="w-4 h-4 text-amber-600" />
                </div>
                <div className="font-display text-2xl font-extrabold text-amber-700 tabular-nums">
                  {formatCurrencyCents(billingMetrics.totalUnpaidCents, billingConfig.currency)}
                </div>
                <div className="text-[11px] text-slate-500">
                  Open per-tournament &amp; annual invoices
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500 flex items-center justify-between">
                  <span>Pending Approvals</span>
                  <CreditCard className="w-4 h-4 text-sky-600" />
                </div>
                <div className="font-display text-2xl font-extrabold text-[#0b2341] tabular-nums">
                  {billingMetrics.pendingRequests.length}
                </div>
                <div className="text-[11px] text-slate-500">
                  {stripeEnabled
                    ? 'Stripe online card checkout active'
                    : 'Cheque & e-Transfer workflow'}
                </div>
              </div>
            </section>

            {(billingControlError || billingMsg) && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium border ${
                  billingControlError || billingMsg?.error
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {billingControlError || billingMsg?.text}
              </div>
            )}

            {/* Default Fee Schedule & Enforcement */}
            <section
              ref={pricingSectionRef}
              className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0b2341]">
                    Pricing &amp; Licensing Schedule
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    Update platform pricing across the home page, checkout, and organizer passes. Changes apply immediately site-wide.
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 shrink-0 self-start">
                  <button
                    type="button"
                    onClick={() => setEnforceLicensing(true)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      enforceLicensing
                        ? 'bg-[#0b2341] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Per-Tournament Credits &amp; League Licenses
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnforceLicensing(false)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      !enforceLicensing
                        ? 'bg-[#0b2341] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    One-Time Code + Fee Unlock
                  </button>
                </div>
              </div>

              <form onSubmit={handleSaveBillingConfig} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">
                      Individual Pass (No Org) ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100000"
                      required
                      value={individualFeeDollars}
                      onChange={(e) => setIndividualFeeDollars(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">
                      Org / Code Per-Event Fee ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100000"
                      required
                      value={perTournamentDollars}
                      onChange={(e) => setPerTournamentDollars(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">
                      Annual Org License ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1000000"
                      required
                      value={annualFeeDollars}
                      onChange={(e) => setAnnualFeeDollars(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">
                      All-Tournaments Add-On ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="1000000"
                      required
                      value={allAccessFeeDollars}
                      onChange={(e) => setAllAccessFeeDollars(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1.5">
                      Billing Currency
                    </label>
                    <select
                      value={billingCurrency}
                      onChange={(e) => setBillingCurrency(e.target.value as BillingCurrency)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                    >
                      <option value="CAD">CAD — Canadian Dollar</option>
                      <option value="USD">USD — US Dollar</option>
                    </select>
                  </div>

                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={allowPayAsYouGoInvoicing}
                        onChange={(e) => setAllowPayAsYouGoInvoicing(e.target.checked)}
                        className="rounded border-slate-300 text-[#0b2341] focus:ring-sky-500"
                      />
                      <span>Allow Cheque / e-Transfer Reference</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1.5">
                    Payment Instructions (Shown to Organizers After Entering Licensing Code)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={paymentInstructions}
                    onChange={(e) => setPaymentInstructions(e.target.value)}
                    placeholder="e.g. Send Interac e-Transfer to brent.nevills@gmail.com or email brent.nevills@gmail.com for the cheque mailing address..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="text-[11px] text-slate-500">
                    {billingConfig.updatedAt
                      ? `Updated: ${new Date(billingConfig.updatedAt).toLocaleString()}`
                      : `Default Organizer Fee: ${formatCurrencyCents(
                          DEFAULT_BILLING_CONFIG.defaultPerTournamentFeeCents,
                          billingConfig.currency
                        )}`}
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingBillingCfg}
                    className="px-5 py-2.5 rounded-xl bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Save className="w-3.5 h-3.5 text-sky-400" />
                    <span>{isSavingBillingCfg ? 'Saving...' : 'Save Fee Schedule'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* Organizer Licensing Codes Manager */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0b2341] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-sky-600" />
                    <span>Organizer Licensing Codes ({licenseCodes.length})</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    Issue licensing codes to organizers. To unlock tournament creation, organizers enter an active code and pay the organizer fee.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  ref={codeFormRef}
                  onSubmit={handleSaveLicenseCodeSubmit}
                  className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Issue Licensing Code
                    </h3>
                    <button
                      type="button"
                      onClick={handleGenerateRandomCode}
                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900"
                    >
                      Generate Code
                    </button>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Licensing Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={64}
                      value={codeValue}
                      onChange={(e) =>
                        setCodeValue(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                      }
                      placeholder="e.g. OFSAA-2026 or VOLLEY-PASS"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Pass Label / Program
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={codeLabel}
                      onChange={(e) => setCodeLabel(e.target.value)}
                      placeholder="e.g. 2026 Regional Tournament Organizer Pass"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Per-Pass Fee ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={codeFeeDollars}
                        onChange={(e) => {
                          setCodeFeeCustomEdited(true);
                          setCodeFeeDollars(e.target.value);
                        }}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Credits / Use
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        required
                        value={codeCreditsPerUse}
                        onChange={(e) =>
                          setCodeCreditsPerUse(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Max Uses (0=∞)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100000"
                        value={codeMaxRedemptions}
                        onChange={(e) => setCodeMaxRedemptions(Number(e.target.value) || 0)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Link to League (Optional)
                      </label>
                      <select
                        value={codeLeagueId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setCodeLeagueId(nextId);
                          if (!codeFeeCustomEdited) {
                            const matched = leagues.find((l) => l.id === nextId);
                            const cents = matched
                              ? matched.perTournamentFeeCents
                              : billingConfig.defaultPerTournamentFeeCents;
                            setCodeFeeDollars((cents / 100).toFixed(2));
                          }
                        }}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900"
                      >
                        <option value="">Independent Organizer</option>
                        {leagues.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.shortCode} — {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Expires On (Optional)
                      </label>
                      <input
                        type="date"
                        value={codeExpiresAt}
                        onChange={(e) => setCodeExpiresAt(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingCode || !codeValue.trim()}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4 text-sky-400" />
                    <span>{isSavingCode ? 'Saving Code...' : 'Save Licensing Code'}</span>
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-2.5">
                  {licenseCodes.length === 0 ? (
                    <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-2">
                      <KeyRound className="w-8 h-8 text-slate-300 mx-auto" />
                      <div className="text-sm font-bold text-slate-800">
                        No Licensing Codes Created Yet
                      </div>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Create your first licensing code (or click Generate Code) to send to tournament organizers who need to pay the organizer fee and unlock tournament creation.
                      </p>
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden bg-white">
                      {licenseCodes.map((c) => {
                        const isBusy = busyCodeId === c.code;
                        const isCopied = copiedLicenseCode === c.code;
                        return (
                          <div
                            key={c.code}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2.5 py-1 rounded-lg bg-[#0b2341] text-white font-mono font-bold tracking-wide text-[11px]">
                                  {c.code}
                                </span>
                                <span className="font-semibold text-slate-900 truncate">
                                  {c.label}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    c.isActive
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {c.isActive ? 'Active' : 'Paused'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                <span>
                                  Fee:{' '}
                                  <strong className="text-slate-800">
                                    {formatCurrencyCents(c.feeCents, billingConfig.currency)}
                                  </strong>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  Uses:{' '}
                                  <strong>
                                    {c.redemptionsCount} /{' '}
                                    {c.maxRedemptions === 0 ? 'Unlimited' : c.maxRedemptions}
                                  </strong>
                                </span>
                                {c.leagueName && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>League: {c.leagueName}</span>
                                  </>
                                )}
                                {c.expiresAt && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Expires {c.expiresAt}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleCopyLicenseCode(c.code)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold flex items-center gap-1"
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
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleLicenseCode(c.code, !c.isActive)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold disabled:opacity-50"
                              >
                                {c.isActive ? 'Pause' : 'Activate'}
                              </button>
                              {confirmDeleteCode === c.code ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteLicenseCode(c.code)}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCode(null)}
                                    className="px-2 py-1.5 text-slate-600"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCode(c.code)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                  aria-label={`Delete code ${c.code}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Pending Billing, Unlock & Renewal Requests Queue */}
            {(billingRequests.length > 0) && (
              <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0b2341]">
                      Organizer Access Unlocks &amp; Billing Queue ({billingMetrics.pendingRequests.length} Pending)
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Confirm e-Transfer, Cheque, or Stripe fee payments to automatically grant tournament creation access.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowResolvedRequests((v) => !v)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 self-start sm:self-auto"
                  >
                    {showResolvedRequests ? 'Pending Only' : `Show History (${billingRequests.length})`}
                  </button>
                </div>

                {visibleRequests.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No pending unlock or billing requests right now.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                    {visibleRequests.map((req) => {
                      const isPending = req.status === 'pending';
                      const isUnlockReq = req.requestType === 'organizer_unlock';
                      const isIndividualReq = req.requestType === 'individual_tournament';
                      return (
                        <div
                          key={req.id}
                          className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm font-bold text-slate-900">
                                {req.leagueName}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold uppercase text-[10px]">
                                {isIndividualReq
                                  ? 'Individual Pass (No Org)'
                                  : isUnlockReq
                                  ? 'Creation Unlock'
                                  : req.requestType === 'upgrade_all_access'
                                  ? 'All-Tournaments Upgrade'
                                  : req.requestType === 'new_league'
                                  ? 'New Organization License'
                                  : req.requestType.replace(/_/g, ' ')}
                              </span>
                              {(req.requestType === 'new_league' || req.requestType === 'upgrade_all_access') && (
                                <span
                                  className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                    req.includesAllTournaments || req.requestType === 'upgrade_all_access'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-sky-50 text-sky-800 border border-sky-200'
                                  }`}
                                >
                                  {req.includesAllTournaments || req.requestType === 'upgrade_all_access'
                                    ? 'All-Tournaments Included'
                                    : 'Solo License'}
                                </span>
                              )}
                              {req.licenseCode && (
                                <span className="px-2 py-0.5 rounded bg-[#0b2341] text-white font-mono font-bold text-[10px]">
                                  Code: {req.licenseCode}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                  req.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : req.status === 'rejected'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {req.status}
                              </span>
                              {req.stripeSessionId && (
                                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold text-[10px]">
                                  Stripe Paid
                                </span>
                              )}
                            </div>

                            <div className="text-slate-600 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <span>From: {req.requesterEmail}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-bold text-slate-900">
                                {formatCurrencyCents(req.amountCents, req.currency)}
                              </span>
                              {req.creditsRequested > 0 && !isUnlockReq && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>+{req.creditsRequested} tournament credit{req.creditsRequested === 1 ? '' : 's'}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="uppercase">{req.paymentMethod.replace(/_/g, ' ')}</span>
                              <span aria-hidden="true">·</span>
                              <span>{req.createdAt.slice(0, 10)}</span>
                            </div>

                            {req.referenceNote && (
                              <div className="text-[11px] text-slate-500">
                                Ref / Note: {req.referenceNote}
                              </div>
                            )}
                          </div>

                          {isPending && (
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={busyRequestId === req.id}
                                onClick={() => handleResolveRequest(req.id, 'approved')}
                                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center gap-1.5"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {isUnlockReq || isIndividualReq
                                    ? 'Approve Fee & Grant Access'
                                    : 'Approve & Credit'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={busyRequestId === req.id}
                                onClick={() => handleResolveRequest(req.id, 'rejected')}
                                className="px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold flex items-center gap-1"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Decline</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Leagues Manager: Create / Edit + Licensed Leagues Directory */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0b2341]">
                    League &amp; Association Accounts ({leagues.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    Create annual license accounts (such as OFSAA or OVA), set custom per-tournament rates, renew yearly terms, and manage credits.
                  </p>
                </div>

                {!editingLeagueId && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => applyLeaguePreset('ofsaa')}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
                    >
                      + OFSAA Preset
                    </button>
                    <button
                      type="button"
                      onClick={() => applyLeaguePreset('ova')}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
                    >
                      + OVA Preset
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Create / Edit League Form */}
                <form
                  onSubmit={handleSaveLeagueSubmit}
                  className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      {editingLeagueId ? 'Edit League Account' : 'Create Licensed League'}
                    </h3>
                    {editingLeagueId && (
                      <button
                        type="button"
                        onClick={resetLeagueForm}
                        className="text-[11px] font-semibold text-sky-700 hover:underline"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2">
                      <label className="font-semibold text-slate-700 block mb-1">
                        League / Association Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={leagueName}
                        onChange={(e) => setLeagueName(e.target.value)}
                        placeholder="e.g. Ontario Volleyball Association"
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Code
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={24}
                        value={leagueShortCode}
                        onChange={(e) => setLeagueShortCode(e.target.value.toUpperCase())}
                        placeholder="OVA"
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        League Contact Email
                      </label>
                      <input
                        type="email"
                        required
                        value={leagueContactEmail}
                        onChange={(e) => setLeagueContactEmail(e.target.value)}
                        placeholder="director@league.org"
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Contact Name (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={leagueContactName}
                        onChange={(e) => setLeagueContactName(e.target.value)}
                        placeholder="League Coordinator"
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Per-Event Billing Model
                      </label>
                      <select
                        value={leagueBillingModel}
                        onChange={(e) =>
                          setLeagueBillingModel(e.target.value as LeagueBillingModel)
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        <option value="credits">Prepaid Credits</option>
                        <option value="invoice">Pay-As-You-Go Invoice</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        License Status
                      </label>
                      <select
                        value={leagueStatus}
                        onChange={(e) =>
                          setLeagueStatus(e.target.value as LeagueLicenseStatus)
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        <option value="active">Active</option>
                        <option value="pending">Pending Payment</option>
                        <option value="expired">Expired</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Organization Access Tier
                    </label>
                    <select
                      value={leagueIncludesAllTournaments ? 'all_access' : 'solo'}
                      onChange={(e) => setLeagueIncludesAllTournaments(e.target.value === 'all_access')}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="solo">Solo License — Each Tournament Pays Per-Event Fee</option>
                      <option value="all_access">License + All-Tournaments Access Included ($0 / event)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Annual Fee ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={leagueAnnualDollars}
                        onChange={(e) => setLeagueAnnualDollars(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        All-Access (+) ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={leagueAllAccessDollars}
                        onChange={(e) => setLeagueAllAccessDollars(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Per-Event ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={leaguePerTournDollars}
                        onChange={(e) => setLeaguePerTournDollars(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono tabular-nums text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Credits
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="10000"
                        value={leagueCredits}
                        onChange={(e) => setLeagueCredits(Number(e.target.value) || 0)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono tabular-nums text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Term Start
                      </label>
                      <input
                        type="date"
                        value={leagueStartsAt}
                        onChange={(e) => setLeagueStartsAt(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Term Expiry
                      </label>
                      <input
                        type="date"
                        value={leagueExpiresAt}
                        onChange={(e) => setLeagueExpiresAt(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={leagueAnnualPaid}
                      onChange={(e) => setLeagueAnnualPaid(e.target.checked)}
                      className="rounded border-slate-300 text-[#0b2341]"
                    />
                    <span>Annual licensing fee marked Paid</span>
                  </label>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Billing Notes (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={leagueNotes}
                      onChange={(e) => setLeagueNotes(e.target.value)}
                      placeholder="Cheque # or renewal contact details"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingLeague}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4 text-sky-400" />
                    <span>
                      {isSavingLeague
                        ? 'Saving...'
                        : editingLeagueId
                        ? 'Update League Account'
                        : 'Create League Account'}
                    </span>
                  </button>
                </form>

                {/* Licensed Leagues Directory */}
                <div className="lg:col-span-7 space-y-3">
                  {leagues.length === 0 ? (
                    <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-2">
                      <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
                      <div className="text-sm font-bold text-slate-800">No Leagues Added Yet</div>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        Use the OFSAA or OVA presets (or enter any custom league) to configure an annual licensing fee and per-tournament rate, then assign organizers under Creator Permissions.
                      </p>
                    </div>
                  ) : (
                    leagues.map((l) => {
                      const isBusy = busyLeagueActionId === l.id;
                      return (
                        <div
                          key={l.id}
                          className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white hover:border-slate-300 transition-colors text-xs"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-[#0b2341] text-white font-mono text-[10px] font-bold">
                                  {l.shortCode}
                                </span>
                                <h3 className="font-display text-sm font-bold text-slate-900 truncate">
                                  {l.name}
                                </h3>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    l.licenseStatus === 'active'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : l.licenseStatus === 'pending'
                                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}
                                >
                                  {l.licenseStatus}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    l.includesAllTournaments
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                                  }`}
                                >
                                  {l.includesAllTournaments ? 'All-Tournaments Included' : 'Solo License (Per-Event)'}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                <span>{l.contactEmail}</span>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {l.licenseStartsAt} to {l.licenseExpiresAt}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => populateLeagueForEdit(l)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              {confirmDeleteLeagueId === l.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteLeague(l)}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteLeagueId(null)}
                                    className="px-2 py-1.5 text-slate-600"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteLeagueId(l.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                  aria-label={`Delete ${l.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-100 rounded-lg p-2.5 text-[11px]">
                            <div>
                              <div className="text-slate-500">
                                Annual License{l.includesAllTournaments ? ' + All-Access' : ' (Solo)'}
                              </div>
                              <div className="font-mono font-bold text-slate-900">
                                {formatCurrencyCents(
                                  l.annualFeeCents +
                                    (l.includesAllTournaments
                                      ? l.allAccessFeeCents ?? billingConfig.defaultAllAccessFeeCents
                                      : 0),
                                  billingConfig.currency
                                )}
                                <span className="ml-1 font-sans font-semibold text-[10px] text-slate-500">
                                  ({l.annualFeePaid ? 'Paid' : 'Due'})
                                </span>
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Per-Tournament</div>
                              <div className="font-mono font-bold text-slate-900">
                                {l.includesAllTournaments
                                  ? 'Included ($0)'
                                  : formatCurrencyCents(l.perTournamentFeeCents, billingConfig.currency)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">
                                {l.includesAllTournaments
                                  ? 'Access Scope'
                                  : l.billingModel === 'credits'
                                  ? 'Credits Left'
                                  : 'Unbilled Usage'}
                              </div>
                              <div className="font-mono font-bold text-[#0b2341]">
                                {l.includesAllTournaments
                                  ? 'All Org Events'
                                  : l.billingModel === 'credits'
                                  ? `${l.tournamentCredits} credits`
                                  : formatCurrencyCents(l.unbilledFeesCents, billingConfig.currency)}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-500">Events Hosted</div>
                              <div className="font-mono font-bold text-slate-900">
                                {l.tournamentsCreatedCount}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleIssueCodeForLeague(l)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0b2341] hover:bg-[#07172b] text-white font-bold flex items-center gap-1"
                            >
                              <KeyRound className="w-3 h-3 text-sky-400" />
                              <span>Issue Code</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRenewLeague(l)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-bold flex items-center gap-1 disabled:opacity-50"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>+1 Yr License</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleGrantCredits(l, 5)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold disabled:opacity-50"
                            >
                              +5 Credits
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleGrantCredits(l, 10)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold disabled:opacity-50"
                            >
                              +10 Credits
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

            {/* Fee Ledger & Statement Export */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0b2341]">
                    Fee Ledger &amp; Statements ({filteredLedger.length})
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Every league annual fee, credit pack, tournament charge, and payment recorded automatically.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={ledgerLeagueFilter}
                    onChange={(e) => setLedgerLeagueFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="all">All Accounts &amp; Leagues</option>
                    {leagues.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.shortCode} — {l.name}
                      </option>
                    ))}
                    <option value="individual_pass">Individual Passes</option>
                    <option value="organizer_pass">Code / Organizer Passes</option>
                    <option value="independent">Independent Organizers</option>
                  </select>

                  <select
                    value={ledgerStatusFilter}
                    onChange={(e) => setLedgerStatusFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="all">All Statuses</option>
                    <option value="paid">Paid</option>
                    <option value="unpaid">Unpaid</option>
                    <option value="credited">Credited</option>
                    <option value="waived">Waived</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleExportLedgerCsv}
                    disabled={filteredLedger.length === 0}
                    className="px-3 py-1.5 rounded-lg bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Record Manual Payment Bar */}
              {leagues.length > 0 && (
                <form
                  onSubmit={handleRecordManualPayment}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs"
                >
                  <div className="sm:col-span-3">
                    <label className="font-semibold text-slate-700 block mb-1">
                      Record Payment for League
                    </label>
                    <select
                      required
                      value={manualPayLeagueId}
                      onChange={(e) => setManualPayLeagueId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900"
                    >
                      <option value="">Select league...</option>
                      {leagues.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.shortCode} (Due: {formatCurrencyCents(l.unbilledFeesCents, billingConfig.currency)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold text-slate-700 block mb-1">
                      Amount ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={manualPayDollars}
                      onChange={(e) => setManualPayDollars(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold text-slate-700 block mb-1">
                      Method
                    </label>
                    <select
                      value={manualPayMethod}
                      onChange={(e) => setManualPayMethod(e.target.value as BillingPaymentMethod)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2"
                    >
                      <option value="etransfer">e-Transfer</option>
                      <option value="manual">Cheque / Manual</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="font-semibold text-slate-700 block mb-1">
                      Reference / Cheque #
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={manualPayNote}
                      onChange={(e) => setManualPayNote(e.target.value)}
                      placeholder="e.g. Cheque #1042"
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={isRecordingPayment || !manualPayLeagueId}
                      className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold"
                    >
                      {isRecordingPayment ? 'Saving...' : 'Log Payment'}
                    </button>
                  </div>
                </form>
              )}

              {filteredLedger.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No ledger entries match the current filter.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">League / Organizer</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                        <th className="py-2.5 px-3">Method</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLedger.map((entry) => (
                        <tr key={entry.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {entry.createdAt.slice(0, 10)}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{entry.leagueName}</div>
                            <div className="text-[11px] text-slate-500">{entry.creatorEmail}</div>
                          </td>
                          <td className="py-2.5 px-3 max-w-xs">
                            <div className="text-slate-800 truncate">{entry.description}</div>
                            {entry.referenceNote && (
                              <div className="text-[11px] text-slate-500 truncate">
                                Ref: {entry.referenceNote}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {formatCurrencyCents(entry.amountCents, entry.currency)}
                          </td>
                          <td className="py-2.5 px-3 uppercase text-[10px] font-semibold text-slate-600 whitespace-nowrap">
                            {entry.paymentMethod.replace(/_/g, ' ')}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                entry.status === 'paid'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : entry.status === 'credited'
                                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                  : entry.status === 'waived'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {entry.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {entry.status === 'unpaid' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleLedgerStatusChange(entry.id, 'paid', 'manual')}
                                  className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px]"
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLedgerStatusChange(entry.id, 'waived')}
                                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[10px]"
                                >
                                  Waive
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                {entry.paidAt ? entry.paidAt.slice(0, 10) : '—'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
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
