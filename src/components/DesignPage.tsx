import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CreateStudioDraft,
  CreateTournamentInput,
  DEFAULT_BILLING_CONFIG,
  useTournament,
  extractSaveErrorMessage,
} from '../context/TournamentContext';
import {
  BillingRequestPaymentMethod,
  BillingRequestType,
  LicenseCode,
  formatCurrencyCents,
} from '../types/billing';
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
  normalizeTiebreakSteps,
} from '../utils/tiebreakerEngine';
import { TiebreakerBuilder } from './TiebreakerBuilder';
import {
  TOURNAMENT_THEME_PRESETS,
  DEFAULT_TOURNAMENT_THEME,
  buildThemeFromCustomColors,
  getContrastForeground,
} from '../utils/themeUtils';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  KeyRound,
  Link2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Palette,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Trophy,
  Upload,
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

export const DesignPage: React.FC = () => {
  const {
    isAuthenticated,
    isSuperAdmin,
    canCreateTournament,
    licenseBlockReason,
    siteDefaults,
    billingConfig,
    myLeague,
    myCreatorRecord,
    billingLedger,
    billingRequests,
    stripeEnabled,
    validateLicenseCode,
    submitBillingRequest,
    startStripeCheckout,
    verifyStripeSession,
    openSiteAdminSettings,
    goHome,
    designSectionTarget,
    clearDesignSectionTarget,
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
    createStudioDraft,
    enterTournamentPreview,
    previewReturnToBilling,
    clearPreviewReturnToBilling,
  } = useTournament();

  const createSectionRef = useRef<HTMLElement | null>(null);
  const mySectionRef = useRef<HTMLElement | null>(null);
  const billingSectionRef = useRef<HTMLDivElement | null>(null);
  const hasEditedDefaultsRef = useRef<boolean>(Boolean(createStudioDraft));

  // My Tournaments filter & search state
  const [searchQuery, setSearchQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | TournamentFormatMode>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  // Organizer Unlock (Individual Pass, Licensing Code + Fee) & League Billing UI state
  const [showBillingPanel, setShowBillingPanel] = useState<boolean>(false);
  const [unlockCodeInput, setUnlockCodeInput] = useState<string>('');
  const [verifiedLicenseCode, setVerifiedLicenseCode] = useState<LicenseCode | null>(null);
  const [unlockQty, setUnlockQty] = useState<number>(1);
  const [individualQty, setIndividualQty] = useState<number>(1);
  const [newLeagueCredits, setNewLeagueCredits] = useState<number>(0);
  const [newLeagueIncludesAllAccess, setNewLeagueIncludesAllAccess] = useState<boolean>(false);
  const [isValidatingCode, setIsValidatingCode] = useState<boolean>(false);
  const [codeCheckError, setCodeCheckError] = useState<string | null>(null);
  const [reqType, setReqType] = useState<BillingRequestType>('individual_tournament');
  const [reqLeagueName, setReqLeagueName] = useState<string>('');
  const [reqCreditsPack, setReqCreditsPack] = useState<number>(10);
  const [reqPayMethod, setReqPayMethod] = useState<BillingRequestPaymentMethod>('etransfer');
  const [reqNote, setReqNote] = useState<string>('');
  const [isSubmittingBilling, setIsSubmittingBilling] = useState<boolean>(false);
  const [billingNotice, setBillingNotice] = useState<{ text: string; error?: boolean } | null>(null);

  // Auth action state
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Create Tournament Studio state (hydrated from createStudioDraft when returning from Setup Preview)
  const [name, setName] = useState(createStudioDraft?.name ?? 'Autumn Classic Invitational');
  const [subtitle, setSubtitle] = useState(createStudioDraft?.subtitle ?? siteDefaults.defaultSubtitle);
  const [mainVenue, setMainVenue] = useState(
    createStudioDraft?.mainVenue ?? 'Central Athletics Complex'
  );
  const [location, setLocation] = useState(createStudioDraft?.location ?? 'Metro City');
  const [dates, setDates] = useState(createStudioDraft?.dates ?? 'November 14 – 15, 2026');
  const [courtsText, setCourtsText] = useState(
    createStudioDraft?.courtsText ?? 'Court 1, Court 2, Court 3, Court 4'
  );

  const [formatMode, setFormatMode] = useState<TournamentFormatMode>(
    createStudioDraft?.formatMode ?? siteDefaults.defaultFormat
  );
  const [teamCount, setTeamCount] = useState<number>(
    createStudioDraft?.teamCount ?? getStructureForFormat(siteDefaults.defaultFormat).teamCount
  );
  const [poolCount, setPoolCount] = useState<number>(
    createStudioDraft?.poolCount ?? getStructureForFormat(siteDefaults.defaultFormat).poolCount
  );
  const [poolBestOf, setPoolBestOf] = useState<3 | 5>(
    createStudioDraft?.poolBestOf ?? siteDefaults.defaultPoolBestOf
  );
  const [playoffBestOf, setPlayoffBestOf] = useState<3 | 5>(
    createStudioDraft?.playoffBestOf ?? siteDefaults.defaultPlayoffBestOf
  );
  const [includeConsolationBracket, setIncludeConsolationBracket] = useState<boolean>(
    createStudioDraft?.includeConsolationBracket ??
      getStructureForFormat(siteDefaults.defaultFormat).includeConsolationBracket
  );
  const [includeBronzeMatch, setIncludeBronzeMatch] = useState<boolean>(
    createStudioDraft?.includeBronzeMatch ??
      getStructureForFormat(siteDefaults.defaultFormat).includeBronzeMatch
  );
  const [tiebreakPresetId, setTiebreakPresetId] = useState<string>(
    createStudioDraft?.tiebreakPresetId ?? TIEBREAK_PRESETS[0].id
  );
  const [customTiebreakConfig, setCustomTiebreakConfig] = useState<TiebreakConfig>(() =>
    createStudioDraft?.customTiebreakConfig
      ? {
          ...createStudioDraft.customTiebreakConfig,
          criteriaOrder: [...createStudioDraft.customTiebreakConfig.criteriaOrder],
          steps: normalizeTiebreakSteps(createStudioDraft.customTiebreakConfig),
        }
      : {
          ...TIEBREAK_PRESETS[0].config,
          criteriaOrder: [...TIEBREAK_PRESETS[0].config.criteriaOrder],
          steps: normalizeTiebreakSteps(TIEBREAK_PRESETS[0].config),
        }
  );
  const [showCustomTiebreakers, setShowCustomTiebreakers] = useState<boolean>(
    createStudioDraft?.showCustomTiebreakers ?? false
  );

  const [theme, setTheme] = useState<TournamentTheme>(
    () =>
      createStudioDraft?.theme ||
      TOURNAMENT_THEME_PRESETS.find((p) => p.presetId === siteDefaults.defaultThemePresetId) || {
        ...DEFAULT_TOURNAMENT_THEME,
      }
  );
  const [logoUrl, setLogoUrl] = useState<string>(createStudioDraft?.logoUrl ?? '');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    if (hasEditedDefaultsRef.current) return;
    const presetStruct = getStructureForFormat(siteDefaults.defaultFormat);
    const presetTheme = TOURNAMENT_THEME_PRESETS.find(
      (p) => p.presetId === siteDefaults.defaultThemePresetId
    );
    setSubtitle(siteDefaults.defaultSubtitle);
    setFormatMode(siteDefaults.defaultFormat);
    setTeamCount(presetStruct.teamCount);
    setPoolCount(presetStruct.poolCount);
    setIncludeConsolationBracket(presetStruct.includeConsolationBracket);
    setIncludeBronzeMatch(presetStruct.includeBronzeMatch);
    setPoolBestOf(siteDefaults.defaultPoolBestOf);
    setPlayoffBestOf(siteDefaults.defaultPlayoffBestOf);
    if (presetTheme) setTheme({ ...presetTheme });
  }, [siteDefaults]);

  useEffect(() => {
    if (!canCreateTournament && isAuthenticated && !isSuperAdmin) {
      setShowBillingPanel(true);
    }
  }, [canCreateTournament, isAuthenticated, isSuperAdmin]);

  useEffect(() => {
    if (!previewReturnToBilling) return;
    setShowBillingPanel(true);
    window.setTimeout(() => {
      if (billingSectionRef.current) {
        billingSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (mySectionRef.current) {
        mySectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
    clearPreviewReturnToBilling();
  }, [previewReturnToBilling, clearPreviewReturnToBilling]);

  useEffect(() => {
    if (!designSectionTarget) return;
    if (designSectionTarget === 'billing') {
      setShowBillingPanel(true);
      window.setTimeout(() => {
        if (billingSectionRef.current) {
          billingSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          mySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    } else if (designSectionTarget === 'dashboard') {
      window.setTimeout(() => {
        mySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else if (designSectionTarget === 'create') {
      window.setTimeout(() => {
        createSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
    clearDesignSectionTarget();
  }, [designSectionTarget, clearDesignSectionTarget]);

  useEffect(() => {
    if (myLeague) {
      setReqLeagueName(myLeague.name);
      setReqType(
        !canCreateTournament
          ? 'organizer_unlock'
          : myLeague.licenseStatus !== 'active'
          ? 'annual_renewal'
          : myLeague.billingModel === 'invoice' && myLeague.unbilledFeesCents > 0
          ? 'invoice_payment'
          : myLeague.includesAllTournaments
          ? 'annual_renewal'
          : 'credit_pack'
      );
    } else {
      setReqType((prev) =>
        prev === 'organizer_unlock' || prev === 'new_league' || prev === 'individual_tournament'
          ? prev
          : 'individual_tournament'
      );
    }
  }, [
    canCreateTournament,
    myLeague?.id,
    myLeague?.name,
    myLeague?.licenseStatus,
    myLeague?.billingModel,
    myLeague?.unbilledFeesCents,
    myLeague?.includesAllTournaments,
  ]);

  // Verify Stripe Checkout return session if returning from Stripe
  useEffect(() => {
    if (!authReady || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const status = params.get('billing_status');
    const sessionId = params.get('session_id');
    if (!status) return;

    if (status === 'cancelled') {
      setShowBillingPanel(true);
      setBillingNotice({ text: 'Card checkout was cancelled. No charge was made.', error: true });
      window.history.replaceState({ view: 'design' }, '', '/?view=design');
      window.setTimeout(() => {
        billingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
      return;
    }

    if (status === 'success' && sessionId && isAuthenticated) {
      verifyStripeSession(sessionId).then((res) => {
        setShowBillingPanel(true);
        if (res.ok && res.paid) {
          setBillingNotice({
            text: isSuperAdmin
              ? 'Card payment verified and applied immediately.'
              : 'Card payment verified and logged! Tournament creation unlocks once confirmed by the site administrator.',
          });
        } else {
          setBillingNotice({
            text: res.error || 'Could not confirm card payment status yet.',
            error: true,
          });
        }
        window.history.replaceState({ view: 'design' }, '', '/?view=design');
        window.setTimeout(() => {
          billingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      });
    }
  }, [authReady, isAuthenticated, isSuperAdmin, verifyStripeSession]);

  const scrollTo = (ref: React.RefObject<HTMLElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pendingUnlockRequest = useMemo(
    () =>
      billingRequests.find(
        (r) =>
          (r.requestType === 'individual_tournament' ||
            r.requestType === 'organizer_unlock' ||
            r.requestType === 'new_league') &&
          r.status === 'pending'
      ) || null,
    [billingRequests]
  );

  const allowMultiUnlockQty = Boolean(
    verifiedLicenseCode &&
      (verifiedLicenseCode.maxRedemptions === 0 ||
        verifiedLicenseCode.maxRedemptions - verifiedLicenseCode.redemptionsCount > 1)
  );

  const unlockCreditsCount =
    Math.max(1, unlockQty) * Math.max(1, verifiedLicenseCode?.creditsPerRedemption || 1);

  const individualFeePerEventCents =
    billingConfig.defaultIndividualTournamentFeeCents ??
    DEFAULT_BILLING_CONFIG.defaultIndividualTournamentFeeCents;

  const calculatedRequestAmountCents = useMemo(() => {
    if (reqType === 'individual_tournament') {
      return Math.max(1, individualQty) * individualFeePerEventCents;
    }
    if (reqType === 'organizer_unlock') {
      const unitFee = verifiedLicenseCode
        ? verifiedLicenseCode.feeCents
        : billingConfig.defaultPerTournamentFeeCents;
      return Math.max(1, unlockQty) * unitFee;
    }
    const perEventCents = myLeague
      ? myLeague.perTournamentFeeCents
      : billingConfig.defaultPerTournamentFeeCents;
    const annualCents = myLeague ? myLeague.annualFeeCents : billingConfig.defaultAnnualFeeCents;
    const allAccessAddonCents = myLeague
      ? myLeague.allAccessFeeCents ?? billingConfig.defaultAllAccessFeeCents
      : billingConfig.defaultAllAccessFeeCents;
    if (reqType === 'new_league') {
      const creditsSubtotal = newLeagueIncludesAllAccess
        ? 0
        : Math.max(0, newLeagueCredits) * billingConfig.defaultPerTournamentFeeCents;
      return (
        billingConfig.defaultAnnualFeeCents +
        (newLeagueIncludesAllAccess ? billingConfig.defaultAllAccessFeeCents : 0) +
        creditsSubtotal
      );
    }
    if (reqType === 'upgrade_all_access') {
      return allAccessAddonCents;
    }
    if (reqType === 'annual_renewal') {
      return annualCents + (myLeague?.includesAllTournaments ? allAccessAddonCents : 0);
    }
    if (reqType === 'invoice_payment') {
      return myLeague ? myLeague.unbilledFeesCents : perEventCents;
    }
    return Math.max(1, reqCreditsPack) * perEventCents;
  }, [
    reqType,
    individualQty,
    individualFeePerEventCents,
    unlockQty,
    newLeagueCredits,
    newLeagueIncludesAllAccess,
    reqCreditsPack,
    verifiedLicenseCode,
    myLeague,
    billingConfig,
  ]);

  const handleVerifyCode = async () => {
    setCodeCheckError(null);
    setBillingNotice(null);
    setIsValidatingCode(true);
    const res = await validateLicenseCode(unlockCodeInput);
    setIsValidatingCode(false);
    if (res.ok && res.licenseCode) {
      setVerifiedLicenseCode(res.licenseCode);
      setUnlockQty(1);
      setReqType('organizer_unlock');
      if (res.licenseCode.leagueName && !reqLeagueName.trim()) {
        setReqLeagueName(res.licenseCode.leagueName);
      }
    } else {
      setVerifiedLicenseCode(null);
      setUnlockQty(1);
      setCodeCheckError(res.error || 'Invalid licensing code.');
    }
  };

  const handleSubmitBillingRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingNotice(null);
    if (reqType === 'organizer_unlock' && !verifiedLicenseCode) {
      setBillingNotice({
        text: 'Step 1 required: Enter and verify your licensing code before submitting fee confirmation.',
        error: true,
      });
      return;
    }
    const resolvedLeagueName =
      reqType === 'individual_tournament'
        ? reqLeagueName.trim() || `${userDisplayName || userEmail || 'Organizer'} — Individual Pass`
        : reqType === 'organizer_unlock'
        ? verifiedLicenseCode?.leagueName ||
          reqLeagueName.trim() ||
          `${userDisplayName || userEmail || 'Organizer'} (${verifiedLicenseCode?.code})`
        : (reqLeagueName || myLeague?.name || '').trim();
    if (reqType === 'new_league' && !resolvedLeagueName) {
      setBillingNotice({
        text: 'Enter your League or Association name (e.g. OFSAA Region or OVA Club) first.',
        error: true,
      });
      return;
    }
    setIsSubmittingBilling(true);

    const resolvedIncludesAllAccess =
      reqType === 'new_league'
        ? newLeagueIncludesAllAccess
        : reqType === 'upgrade_all_access'
        ? true
        : undefined;

    const res = await submitBillingRequest({
      requestType: reqType,
      leagueId:
        reqType === 'individual_tournament' || reqType === 'new_league'
          ? undefined
          : reqType === 'organizer_unlock'
          ? verifiedLicenseCode?.leagueId || myLeague?.id
          : myLeague?.id,
      leagueName: resolvedLeagueName,
      licenseCode: reqType === 'organizer_unlock' ? verifiedLicenseCode?.code : undefined,
      includesAllTournaments: resolvedIncludesAllAccess,
      creditsRequested:
        reqType === 'individual_tournament'
          ? Math.max(1, individualQty)
          : reqType === 'organizer_unlock'
          ? unlockCreditsCount
          : reqType === 'new_league'
          ? newLeagueIncludesAllAccess
            ? 0
            : Math.max(0, newLeagueCredits)
          : reqType === 'credit_pack'
          ? reqCreditsPack
          : 0,
      amountCents: calculatedRequestAmountCents,
      paymentMethod: reqPayMethod,
      referenceNote: reqNote,
    });
    setIsSubmittingBilling(false);
    if (res.ok) {
      setBillingNotice({
        text:
          reqType === 'individual_tournament'
            ? `Individual tournament pass confirmation submitted (${Math.max(1, individualQty)} event${
                Math.max(1, individualQty) === 1 ? '' : 's'
              })! Once confirmed by the site administrator, tournament creation unlocks automatically.`
            : reqType === 'organizer_unlock'
            ? `Licensing code & fee confirmation submitted (${unlockCreditsCount} tournament credit${
                unlockCreditsCount === 1 ? '' : 's'
              })! Once confirmed by the site administrator, tournament creation unlocks automatically.`
            : reqType === 'new_league'
            ? newLeagueIncludesAllAccess
              ? 'Organization License + All-Tournaments Access application submitted! Once confirmed by the site administrator, every tournament in your organization will have included access.'
              : 'Solo Organization License application submitted! Once confirmed, organizers in your organization will pay the per-tournament fee per event.'
            : reqType === 'upgrade_all_access'
            ? 'All-Tournaments Access upgrade submitted! Once confirmed by the site administrator, all tournaments in your organization will receive included access.'
            : 'Request submitted! Once payment is confirmed by the site administrator, your license or credits will be updated.',
      });
      setReqNote('');
    } else {
      setBillingNotice({ text: res.error || 'Could not submit request.', error: true });
    }
  };

  const handleStripeCheckoutClick = async () => {
    setBillingNotice(null);
    if (reqType === 'organizer_unlock' && !verifiedLicenseCode) {
      setBillingNotice({
        text: 'Enter and verify your licensing code first before paying the organizer fee.',
        error: true,
      });
      return;
    }
    const targetLeagueName =
      reqType === 'individual_tournament'
        ? reqLeagueName.trim() || `${userDisplayName || userEmail || 'Organizer'} — Individual Pass`
        : reqType === 'organizer_unlock'
        ? verifiedLicenseCode?.leagueName ||
          reqLeagueName.trim() ||
          `Organizer Access (${verifiedLicenseCode?.code || 'Pass'})`
        : (reqLeagueName || myLeague?.name || '').trim();
    if (!targetLeagueName) {
      setBillingNotice({ text: 'Enter your Organization or League name first.', error: true });
      return;
    }
    if (calculatedRequestAmountCents < 100) {
      setBillingNotice({ text: 'Minimum card payment amount is $1.00.', error: true });
      return;
    }
    setIsSubmittingBilling(true);
    const resolvedIncludesAllAccess =
      reqType === 'new_league'
        ? newLeagueIncludesAllAccess
        : reqType === 'upgrade_all_access'
        ? true
        : undefined;
    const res = await startStripeCheckout({
      requestType: reqType,
      leagueId:
        reqType === 'individual_tournament' || reqType === 'new_league'
          ? undefined
          : reqType === 'organizer_unlock'
          ? verifiedLicenseCode?.leagueId || myLeague?.id
          : myLeague?.id,
      leagueName: targetLeagueName,
      licenseCode: reqType === 'organizer_unlock' ? verifiedLicenseCode?.code : undefined,
      includesAllTournaments: resolvedIncludesAllAccess,
      creditsCount:
        reqType === 'individual_tournament'
          ? Math.max(1, individualQty)
          : reqType === 'organizer_unlock'
          ? unlockCreditsCount
          : reqType === 'new_league'
          ? newLeagueIncludesAllAccess
            ? 0
            : Math.max(0, newLeagueCredits)
          : reqType === 'credit_pack'
          ? reqCreditsPack
          : 0,
      amountCents: calculatedRequestAmountCents,
      description:
        reqType === 'individual_tournament'
          ? `Individual Tournament Pass (${Math.max(1, individualQty)} event${
              Math.max(1, individualQty) === 1 ? '' : 's'
            })`
          : reqType === 'organizer_unlock'
          ? `Tournament Organizer Unlock (${verifiedLicenseCode?.code} · ${unlockCreditsCount} credit${
              unlockCreditsCount === 1 ? '' : 's'
            })`
          : reqType === 'new_league'
          ? `${targetLeagueName} — Organization License${
              newLeagueIncludesAllAccess ? ' + All-Tournaments Access' : ' (Solo)'
            }`
          : reqType === 'upgrade_all_access'
          ? `${targetLeagueName} — All-Tournaments Access Upgrade`
          : `${targetLeagueName} — ${reqType.replace(/_/g, ' ')}`,
    });
    setIsSubmittingBilling(false);
    if (res.ok && res.url) {
      window.location.href = res.url;
    } else {
      setBillingNotice({ text: res.error || 'Unable to open Stripe Checkout.', error: true });
    }
  };

  const handleFormatPresetSelect = (mode: TournamentFormatMode) => {
    hasEditedDefaultsRef.current = true;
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

  const buildStudioPayload = (): {
    input: CreateTournamentInput;
    draft: CreateStudioDraft;
  } => {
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

    const selectedTiebreak: TiebreakConfig = customTiebreakConfig || DEFAULT_TIEBREAK_CONFIG;

    const input: CreateTournamentInput = {
      name: name.trim() || 'Championship Tournament Preview',
      subtitle: subtitle.trim(),
      mainVenue: mainVenue.trim(),
      location: location.trim(),
      dates: dates.trim(),
      venues: venues.length > 0 ? venues : ['Court 1', 'Court 2', 'Court 3', 'Court 4'],
      theme,
      logoUrl,
      structureConfig,
      tiebreakConfig: selectedTiebreak,
      populateSampleTeams: false,
    };

    const draft: CreateStudioDraft = {
      name,
      subtitle,
      mainVenue,
      location,
      dates,
      courtsText,
      formatMode,
      teamCount,
      poolCount,
      poolBestOf,
      playoffBestOf,
      includeConsolationBracket,
      includeBronzeMatch,
      tiebreakPresetId,
      customTiebreakConfig,
      showCustomTiebreakers,
      theme,
      logoUrl,
    };

    return { input, draft };
  };

  const handlePreviewTournament = () => {
    setCreateError(null);
    const { input, draft } = buildStudioPayload();
    enterTournamentPreview(input, draft);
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

      const { input } = buildStudioPayload();
      const created = await createTournament(input);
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
          {/* Zone 1: Unboxed SB Logo + ScoreBox Brand Wordmark */}
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded-md"
          >
            <img
              src="/assets/aistudio/image_af891be9.png"
              alt="ScoreBox logo"
              className="h-8 sm:h-9 w-auto object-contain shrink-0"
            />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0b2341]">
              {siteDefaults.hubTitle || 'ScoreBox'}
            </span>
          </button>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={goHome}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4 flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
              <span>Overview</span>
            </button>
            <button
              type="button"
              onClick={() => scrollTo(createSectionRef)}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              Design Studio
            </button>
            <button
              type="button"
              onClick={() => scrollTo(mySectionRef)}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              My Tournaments
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={openSiteAdminSettings}
                className="text-sky-700 hover:text-sky-900 font-semibold transition-colors whitespace-nowrap shrink-0 py-1 flex items-center gap-1.5 hover:underline underline-offset-4"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Site Admin</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Single Primary Account Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isAuthenticated ? (
              <div className="flex items-center gap-2.5">
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openSiteAdminSettings}
                    className="md:hidden px-3 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    title="Open Main Site Administrator Settings Page"
                  >
                    <Settings className="w-3.5 h-3.5 text-sky-400" />
                    <span>Admin</span>
                  </button>
                )}
                <span className="hidden lg:inline text-xs font-medium text-slate-600 max-w-[200px] truncate">
                  {userEmail}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
        {/* Compact Workspace Header Bar */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <button
                  type="button"
                  onClick={goHome}
                  className="hover:text-[#0b2341] transition-colors flex items-center gap-1 font-semibold"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to ScoreBox Overview</span>
                </button>
                <span aria-hidden="true">·</span>
                <span>Tournament Design Studio &amp; Dashboard</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight">
                Design Your Tournament
              </h1>
              <p className="text-sm text-slate-600 max-w-2xl">
                Choose your format, tiebreaker order, courts, and palette. Run a free read-only setup preview anytime before purchasing access and launching.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => scrollTo(mySectionRef)}
                  className="px-4 py-2 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums"
                >
                  <span>My Tournaments ({myTournaments.length})</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                </button>
              )}
              {isAuthenticated && !canCreateTournament && !isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setShowBillingPanel(true);
                    window.setTimeout(() => {
                      billingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 40);
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5 text-sky-400" />
                  <span>Buy Pass or Enter Code</span>
                </button>
              )}
            </div>
          </div>

          {loginError && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-5">
              <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
                {loginError}
              </p>
            </div>
          )}
        </section>

        {/* Create a Tournament Studio Section */}
        <section
          ref={createSectionRef}
          className="bg-white border-b border-slate-200 py-10 lg:py-12"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <form
              onSubmit={handleCreateSubmit}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Left Builder Controls */}
              <div className="lg:col-span-8 space-y-8">
                {/* 01. Event Identity & Venue */}
                <div className="space-y-4">
                  <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
                    01. Event Details &amp; Courts
                  </h2>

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
                  <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
                    02. Competition Format &amp; Tiebreakers
                  </h2>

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

                  <div className="pt-1">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="block text-xs font-semibold text-slate-600">
                          Tiebreaker Protocol Preset
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowCustomTiebreakers((v) => !v)}
                          className="text-[11px] font-bold text-[#0b2341] hover:underline flex items-center gap-1"
                        >
                          <Sliders className="w-3 h-3" />
                          <span>
                            {showCustomTiebreakers
                              ? 'Hide Custom Steps'
                              : `Customize Steps (${normalizeTiebreakSteps(customTiebreakConfig).length})`}
                          </span>
                        </button>
                      </div>
                      <select
                        value={tiebreakPresetId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setTiebreakPresetId(nextId);
                          const found = TIEBREAK_PRESETS.find((p) => p.id === nextId);
                          if (found) {
                            setCustomTiebreakConfig({
                              ...found.config,
                              criteriaOrder: [...found.config.criteriaOrder],
                              steps: normalizeTiebreakSteps(found.config),
                            });
                          }
                        }}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        {TIEBREAK_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {showCustomTiebreakers && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <TiebreakerBuilder
                        value={customTiebreakConfig}
                        onChange={setCustomTiebreakConfig}
                        showPresets={false}
                        compact
                      />
                    </div>
                  )}
                </div>

                {/* 03. Tournament Logo and Palette */}
                <div className="space-y-4">
                  <h2 className="font-display text-base font-bold text-slate-900 border-b border-slate-200 pb-2">
                    03. Tournament Logo and Palette
                  </h2>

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
                        <span className="font-mono tabular-nums">{teamCount} Teams</span>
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
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span>Spectator Link</span>
                      <span className="font-semibold text-emerald-700">Auto-Generated</span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span>Organizer Event Fee</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 text-right">
                        {isSuperAdmin
                          ? 'Site Admin (No Fee)'
                          : myCreatorRecord?.unlimitedAccess
                          ? 'Unlimited Pass ($0)'
                          : (myCreatorRecord?.tournamentCredits ?? 0) >= 1
                          ? `1 Credit (${myCreatorRecord?.tournamentCredits} left)`
                          : myLeague?.billingModel === 'credits' && myLeague.tournamentCredits > 0
                          ? `1 League Credit (${formatCurrencyCents(
                              myLeague.perTournamentFeeCents,
                              billingConfig.currency
                            )})`
                          : myLeague
                          ? formatCurrencyCents(myLeague.perTournamentFeeCents, billingConfig.currency)
                          : `${formatCurrencyCents(
                              individualFeePerEventCents,
                              billingConfig.currency
                            )} No Org / ${formatCurrencyCents(
                              billingConfig.defaultPerTournamentFeeCents,
                              billingConfig.currency
                            )} Code`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-t border-slate-100">
                      <span>Cloud &amp; Firebase Hosting</span>
                      <span className="font-semibold text-emerald-700">Covered by Owner</span>
                    </div>

                    {isAuthenticated && !canCreateTournament && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                        <div className="font-bold flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          <span>Individual Pass or Licensing Code Required</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                          {licenseBlockReason ||
                            `Signed in as ${userEmail}. Purchase an Individual Pass (${formatCurrencyCents(
                              individualFeePerEventCents,
                              billingConfig.currency
                            )}, no org needed) or enter a licensing code (${formatCurrencyCents(
                              billingConfig.defaultPerTournamentFeeCents,
                              billingConfig.currency
                            )}).`}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowBillingPanel(true);
                            window.setTimeout(() => {
                              billingSectionRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }, 50);
                          }}
                          className="w-full py-2 px-3 rounded-lg bg-[#0b2341] hover:bg-[#07172b] text-white text-[11px] font-bold transition-colors"
                        >
                          {pendingUnlockRequest
                            ? 'View Pending Unlock Request'
                            : 'Purchase Pass or Enter Code'}
                        </button>
                      </div>
                    )}

                    {createError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                        {createError}
                      </div>
                    )}

                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handlePreviewTournament}
                        className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0b2341] font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                      >
                        <Eye className="w-4 h-4 text-sky-600" />
                        <span>Preview Tournament (Setup Only)</span>
                      </button>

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
                    </div>

                    <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                      Preview pools, brackets, courts &amp; theme before paying (score entry is disabled in preview). Saved in Firebase under your Google account on launch.
                    </p>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </section>

        {/* My Tournaments & Organizer Access Dashboard Section */}
        <section ref={mySectionRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0b2341] tracking-tight">
                My Tournaments &amp; Licensing
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {isAuthenticated
                  ? `Signed in as ${userDisplayName || userEmail} · Manage your tournaments, passes, and spectator links.`
                  : 'Sign in with Google to unlock creation, manage saved events, and copy spectator links.'}
              </p>
            </div>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => scrollTo(createSectionRef)}
                className="px-4 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start md:self-auto"
              >
                <Plus className="w-3.5 h-3.5 text-sky-400" />
                <span>Back to Design Studio</span>
              </button>
            )}
          </div>

          {!isAuthenticated ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-xl">
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Sign in to access saved tournaments and purchase passes
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Log in with Firebase Google Sign-In to save tournaments to your account, purchase an Individual Pass, redeem an organization licensing code, or update live scores from any device.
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
              {/* Organizer Licensing Code & Fee Unlock Card (for non-super-admin users) */}
              {!isSuperAdmin && (
                <div
                  ref={billingSectionRef}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {canCreateTournament ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <KeyRound className="w-4 h-4 text-[#0b2341]" />
                        )}
                        <span className="font-display text-sm font-bold text-[#0b2341]">
                          {canCreateTournament
                            ? myLeague
                              ? `${myLeague.name} (${myLeague.shortCode}) — Active`
                              : 'Tournament Creation Unlocked'
                            : 'Unlock Tournament Creation (Individual Pass, Licensing Code, or Org License)'}
                        </span>
                        {canCreateTournament ? (
                          myCreatorRecord?.unlimitedAccess ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                              Unlimited Access
                            </span>
                          ) : (myCreatorRecord?.tournamentCredits ?? 0) >= 1 ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase tabular-nums">
                              {myCreatorRecord?.tournamentCredits} Tournament Credit
                              {myCreatorRecord?.tournamentCredits === 1 ? '' : 's'} Left
                            </span>
                          ) : myLeague ? (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                myLeague.includesAllTournaments
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-sky-50 text-sky-800 border border-sky-200'
                              }`}
                            >
                              {myLeague.shortCode} ·{' '}
                              {myLeague.includesAllTournaments
                                ? 'All-Tournaments Access'
                                : 'Solo License (Per-Event Fee)'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                              Active Access
                            </span>
                          )
                        ) : pendingUnlockRequest ? (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold uppercase">
                            Confirmation Pending
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                            Locked
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {!canCreateTournament && licenseBlockReason ? (
                          <span>{licenseBlockReason}</span>
                        ) : myLeague ? (
                          <>
                            <span>
                              Organization License Valid Until <strong>{myLeague.licenseExpiresAt}</strong>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {myLeague.includesAllTournaments
                                ? 'All organization tournaments included ($0 / event)'
                                : myLeague.billingModel === 'credits'
                                ? `Solo License · ${myLeague.tournamentCredits} Tournament Credit${
                                    myLeague.tournamentCredits === 1 ? '' : 's'
                                  } Left`
                                : `Solo License · Each tournament pays ${formatCurrencyCents(
                                    myLeague.perTournamentFeeCents,
                                    billingConfig.currency
                                  )}`}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Firebase hosting included</span>
                          </>
                        ) : myCreatorRecord?.licenseCode ? (
                          <span>
                            Pass Code:{' '}
                            <strong className="font-mono text-[#0b2341]">
                              {myCreatorRecord.licenseCode}
                            </strong>{' '}
                            · Firebase cloud hosting included
                          </span>
                        ) : (
                          <span>
                            Firebase cloud hosting is included by the site owner. Purchase an Individual Pass (no organization license needed) or verify an organization licensing code.
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowBillingPanel((v) => !v)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 self-start lg:self-auto shrink-0 transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-sky-700" />
                      <span>
                        {canCreateTournament
                          ? 'Purchase Pass / Redeem Code'
                          : showBillingPanel
                          ? 'Hide Unlock Options'
                          : 'Buy Pass or Enter Code'}
                      </span>
                      {showBillingPanel ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Clear Individual vs Organization Pricing Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        Individual Pass (No Org License)
                      </div>
                      <div className="font-mono tabular-nums font-bold text-[#0b2341] mt-0.5">
                        {formatCurrencyCents(individualFeePerEventCents, billingConfig.currency)}{' '}
                        <span className="font-sans font-normal text-[11px] text-slate-500">
                          / event (no code needed)
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        Licensed / Code Event Rate
                      </div>
                      <div className="font-mono tabular-nums font-bold text-[#0b2341] mt-0.5">
                        {formatCurrencyCents(
                          myLeague
                            ? myLeague.perTournamentFeeCents
                            : billingConfig.defaultPerTournamentFeeCents,
                          billingConfig.currency
                        )}{' '}
                        <span className="font-sans font-normal text-[11px] text-slate-500">
                          / event (with org/code)
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        Solo Organization License
                      </div>
                      <div className="font-mono tabular-nums font-bold text-[#0b2341] mt-0.5">
                        {formatCurrencyCents(
                          myLeague ? myLeague.annualFeeCents : billingConfig.defaultAnnualFeeCents,
                          billingConfig.currency
                        )}{' '}
                        <span className="font-sans font-normal text-[11px] text-slate-500">
                          / yr
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        + All-Tournaments Add-On
                      </div>
                      <div className="font-mono tabular-nums font-bold text-emerald-700 mt-0.5">
                        +
                        {formatCurrencyCents(
                          myLeague
                            ? myLeague.allAccessFeeCents ?? billingConfig.defaultAllAccessFeeCents
                            : billingConfig.defaultAllAccessFeeCents,
                          billingConfig.currency
                        )}{' '}
                        <span className="font-sans font-normal text-[11px] text-slate-500">
                          / yr (all org events free)
                        </span>
                      </div>
                    </div>
                  </div>

                  {pendingUnlockRequest && !canCreateTournament && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <strong>
                          {pendingUnlockRequest.requestType === 'individual_tournament'
                            ? 'Individual Tournament Pass Request Pending'
                            : pendingUnlockRequest.requestType === 'new_league'
                            ? 'League License Request Pending'
                            : 'Unlock Request Pending Confirmation'}
                          {pendingUnlockRequest.licenseCode
                            ? ` (Code: ${pendingUnlockRequest.licenseCode})`
                            : ''}
                        </strong>{' '}
                        — {formatCurrencyCents(pendingUnlockRequest.amountCents, pendingUnlockRequest.currency)} via{' '}
                        {pendingUnlockRequest.paymentMethod.replace(/_/g, ' ')}. Access unlocks automatically once confirmed by the administrator.
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-amber-800 shrink-0">
                        {pendingUnlockRequest.createdAt.slice(0, 10)}
                      </span>
                    </div>
                  )}

                  {billingNotice && (
                    <div
                      className={`p-3 rounded-xl text-xs font-medium border ${
                        billingNotice.error
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {billingNotice.text}
                    </div>
                  )}

                  {showBillingPanel && (
                    <div className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
                      <form
                        onSubmit={handleSubmitBillingRequest}
                        className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4"
                      >
                        <div className="inline-flex flex-wrap rounded-xl bg-slate-200/70 p-1 gap-1 w-full sm:w-auto">
                          {!myLeague && (
                            <button
                              type="button"
                              onClick={() => {
                                setReqType('individual_tournament');
                                setBillingNotice(null);
                              }}
                              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                                reqType === 'individual_tournament'
                                  ? 'bg-[#0b2341] text-white'
                                  : 'text-slate-700 hover:text-slate-950'
                              }`}
                            >
                              Individual Pass (No Org ·{' '}
                              {formatCurrencyCents(individualFeePerEventCents, billingConfig.currency)})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setReqType('organizer_unlock');
                              setBillingNotice(null);
                            }}
                            className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                              reqType === 'organizer_unlock'
                                ? 'bg-[#0b2341] text-white'
                                : 'text-slate-700 hover:text-slate-950'
                            }`}
                          >
                            Use Licensing Code (
                            {formatCurrencyCents(
                              billingConfig.defaultPerTournamentFeeCents,
                              billingConfig.currency
                            )}
                            )
                          </button>
                          {!myLeague && (
                            <button
                              type="button"
                              onClick={() => {
                                setReqType('new_league');
                                setBillingNotice(null);
                              }}
                              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                                reqType === 'new_league'
                                  ? 'bg-[#0b2341] text-white'
                                  : 'text-slate-700 hover:text-slate-950'
                              }`}
                            >
                              Organization License
                            </button>
                          )}
                          {myLeague && myLeague.licenseStatus === 'active' && !myLeague.includesAllTournaments && (
                            <button
                              type="button"
                              onClick={() => {
                                setReqType('upgrade_all_access');
                                setBillingNotice(null);
                              }}
                              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                                reqType === 'upgrade_all_access'
                                  ? 'bg-[#0b2341] text-white'
                                  : 'text-slate-700 hover:text-slate-950'
                              }`}
                            >
                              Add All-Tournaments Access
                            </button>
                          )}
                          {canCreateTournament && (!myLeague || !myLeague.includesAllTournaments) && (
                            <button
                              type="button"
                              onClick={() => {
                                setReqType('credit_pack');
                                setBillingNotice(null);
                              }}
                              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                                reqType === 'credit_pack'
                                  ? 'bg-[#0b2341] text-white'
                                  : 'text-slate-700 hover:text-slate-950'
                              }`}
                            >
                              Buy Tournament Credits
                            </button>
                          )}
                        </div>

                        {reqType === 'individual_tournament' && (
                          <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-display text-sm font-bold text-[#0b2341]">
                                Individual Tournament Pass (No Organization License Required)
                              </span>
                              <span className="font-mono tabular-nums font-bold text-slate-900">
                                {formatCurrencyCents(individualFeePerEventCents, billingConfig.currency)}{' '}
                                / tournament
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed">
                              Host a standalone tournament without an annual league license or licensing code. Select how many events you want to unlock below.
                            </p>
                            <div className="flex items-center justify-between gap-3 pt-1">
                              <label className="font-semibold text-slate-700">
                                Number of Tournaments:
                              </label>
                              <select
                                value={individualQty}
                                onChange={(e) =>
                                  setIndividualQty(Math.max(1, Number(e.target.value) || 1))
                                }
                                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-900"
                              >
                                <option value={1}>
                                  1 Tournament (
                                  {formatCurrencyCents(
                                    individualFeePerEventCents,
                                    billingConfig.currency
                                  )}
                                  )
                                </option>
                                <option value={2}>
                                  2 Tournaments (
                                  {formatCurrencyCents(
                                    2 * individualFeePerEventCents,
                                    billingConfig.currency
                                  )}
                                  )
                                </option>
                                <option value={3}>
                                  3 Tournaments (
                                  {formatCurrencyCents(
                                    3 * individualFeePerEventCents,
                                    billingConfig.currency
                                  )}
                                  )
                                </option>
                                <option value={5}>
                                  5 Tournaments (
                                  {formatCurrencyCents(
                                    5 * individualFeePerEventCents,
                                    billingConfig.currency
                                  )}
                                  )
                                </option>
                              </select>
                            </div>
                          </div>
                        )}

                        {reqType === 'organizer_unlock' && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-display text-sm font-bold text-slate-900">
                                Step 1: Verify Licensing Code
                              </span>
                              {verifiedLicenseCode && (
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase">
                                  Verified
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                maxLength={64}
                                value={unlockCodeInput}
                                onChange={(e) => {
                                  setUnlockCodeInput(
                                    e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
                                  );
                                  setVerifiedLicenseCode(null);
                                  setUnlockQty(1);
                                  setCodeCheckError(null);
                                }}
                                placeholder="Enter licensing code (e.g. OFSAA-2026 or ORG-2026-...)"
                                className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                              />
                              <button
                                type="button"
                                disabled={isValidatingCode || !unlockCodeInput.trim()}
                                onClick={handleVerifyCode}
                                className="px-4 py-2 rounded-lg bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white font-bold shrink-0"
                              >
                                {isValidatingCode ? 'Checking...' : 'Verify Code'}
                              </button>
                            </div>

                            {codeCheckError && (
                              <p className="text-[11px] font-semibold text-rose-700">
                                {codeCheckError}
                              </p>
                            )}

                            {verifiedLicenseCode && (
                              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <div className="font-bold">
                                      {verifiedLicenseCode.code} — {verifiedLicenseCode.label}
                                    </div>
                                    <div className="text-[11px] text-emerald-800">
                                      {verifiedLicenseCode.leagueName
                                        ? `League: ${verifiedLicenseCode.leagueName} · `
                                        : ''}
                                      Includes{' '}
                                      <strong>
                                        {Math.max(1, verifiedLicenseCode.creditsPerRedemption || 1)}
                                      </strong>{' '}
                                      tournament
                                      {(verifiedLicenseCode.creditsPerRedemption || 1) === 1
                                        ? ''
                                        : 's'}{' '}
                                      per payment
                                    </div>
                                  </div>
                                  <div className="font-mono tabular-nums font-bold text-sm">
                                    {formatCurrencyCents(
                                      verifiedLicenseCode.feeCents,
                                      billingConfig.currency
                                    )}{' '}
                                    / pass
                                  </div>
                                </div>

                                {allowMultiUnlockQty && (
                                  <div className="flex items-center justify-between pt-1.5 border-t border-emerald-200/80">
                                    <label className="text-[11px] font-semibold text-emerald-900">
                                      Number of Tournament Passes:
                                    </label>
                                    <select
                                      value={unlockQty}
                                      onChange={(e) => setUnlockQty(Math.max(1, Number(e.target.value)))}
                                      className="bg-white border border-emerald-300 rounded-md px-2 py-1 text-[11px] font-bold text-slate-900"
                                    >
                                      <option value={1}>
                                        1 Pass ({verifiedLicenseCode.creditsPerRedemption || 1} Tournament)
                                      </option>
                                      <option value={2}>
                                        2 Passes ({2 * (verifiedLicenseCode.creditsPerRedemption || 1)}{' '}
                                        Tournaments)
                                      </option>
                                      <option value={3}>
                                        3 Passes ({3 * (verifiedLicenseCode.creditsPerRedemption || 1)}{' '}
                                        Tournaments)
                                      </option>
                                      <option value={5}>
                                        5 Passes ({5 * (verifiedLicenseCode.creditsPerRedemption || 1)}{' '}
                                        Tournaments)
                                      </option>
                                    </select>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <div
                          className={`space-y-3 ${
                            reqType === 'organizer_unlock' ? 'pt-3 border-t border-slate-200' : ''
                          } ${
                            reqType === 'organizer_unlock' && !verifiedLicenseCode
                              ? 'opacity-60'
                              : ''
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-sm font-bold text-slate-900">
                              {reqType === 'new_league'
                                ? 'Organization License Application'
                                : reqType === 'upgrade_all_access'
                                ? 'Add All-Tournaments Access to Organization'
                                : reqType === 'organizer_unlock'
                                ? 'Step 2: Complete Per-Tournament Fee Payment'
                                : 'Complete Fee Payment'}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-sm text-[#0b2341]">
                              {formatCurrencyCents(
                                calculatedRequestAmountCents,
                                billingConfig.currency
                              )}
                            </span>
                          </div>

                          {billingConfig.paymentInstructions && (
                            <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg p-2.5 leading-relaxed">
                              {billingConfig.paymentInstructions}
                            </p>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="font-semibold text-slate-700 block mb-1">
                                {reqType === 'new_league'
                                  ? 'League / Association Name (Required)'
                                  : 'Organization / School / League'}
                              </label>
                              <input
                                type="text"
                                required={reqType === 'new_league'}
                                maxLength={120}
                                value={reqLeagueName}
                                onChange={(e) => setReqLeagueName(e.target.value)}
                                placeholder={
                                  reqType === 'new_league'
                                    ? 'e.g. OFSAA Volleyball or OVA Region'
                                    : 'e.g. St. Clair Athletics or Club Name'
                                }
                                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
                              />
                            </div>

                            <div>
                              <label className="font-semibold text-slate-700 block mb-1">
                                Payment Method
                              </label>
                              <select
                                value={reqPayMethod}
                                onChange={(e) =>
                                  setReqPayMethod(e.target.value as BillingRequestPaymentMethod)
                                }
                                className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900"
                              >
                                <option value="etransfer">Interac e-Transfer</option>
                                <option value="cheque">Cheque (Mail)</option>
                              </select>
                            </div>
                          </div>

                          {reqPayMethod === 'etransfer' && (
                            <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-[11px] text-sky-950">
                              <span className="font-bold">Interac e-Transfer:</span> Send to{' '}
                              <span className="font-semibold">brent.nevills@gmail.com</span> and
                              include your League Name &amp; Licensing Code.
                            </div>
                          )}

                          {reqPayMethod === 'cheque' && (
                            <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-[11px] text-sky-950">
                              <span className="font-bold">Mailing a cheque?</span> Email{' '}
                              <a
                                href="mailto:brent.nevills@gmail.com?subject=ScoreBox%20Cheque%20Mailing%20Address"
                                className="font-semibold underline hover:text-sky-700"
                              >
                                brent.nevills@gmail.com
                              </a>{' '}
                              for the mailing address (payable to ScoreBox).
                            </div>
                          )}

                          {reqType === 'new_league' && (
                            <div className="space-y-3">
                              <div>
                                <label className="font-semibold text-slate-700 block mb-1.5">
                                  Organization Licensing Option
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => setNewLeagueIncludesAllAccess(false)}
                                    className={`p-3 rounded-xl border text-left transition-colors ${
                                      !newLeagueIncludesAllAccess
                                        ? 'border-[#0b2341] bg-white ring-2 ring-[#0b2341]/20'
                                        : 'border-slate-200 bg-white/70 hover:border-slate-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold text-slate-900">
                                        Solo Organization License
                                      </span>
                                      <span className="font-mono tabular-nums font-bold text-[#0b2341]">
                                        {formatCurrencyCents(
                                          billingConfig.defaultAnnualFeeCents,
                                          billingConfig.currency
                                        )}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                      License fee only. Each tournament in the organization pays{' '}
                                      {formatCurrencyCents(
                                        billingConfig.defaultPerTournamentFeeCents,
                                        billingConfig.currency
                                      )}{' '}
                                      per event.
                                    </p>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNewLeagueIncludesAllAccess(true);
                                      setNewLeagueCredits(0);
                                    }}
                                    className={`p-3 rounded-xl border text-left transition-colors ${
                                      newLeagueIncludesAllAccess
                                        ? 'border-[#0b2341] bg-white ring-2 ring-[#0b2341]/20'
                                        : 'border-slate-200 bg-white/70 hover:border-slate-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold text-slate-900">
                                        License + All-Tournaments Access
                                      </span>
                                      <span className="font-mono tabular-nums font-bold text-emerald-700">
                                        {formatCurrencyCents(
                                          billingConfig.defaultAnnualFeeCents +
                                            billingConfig.defaultAllAccessFeeCents,
                                          billingConfig.currency
                                        )}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                      Includes{' '}
                                      {formatCurrencyCents(
                                        billingConfig.defaultAllAccessFeeCents,
                                        billingConfig.currency
                                      )}{' '}
                                      add-on so every tournament in your organization gets free access.
                                    </p>
                                  </button>
                                </div>
                              </div>

                              {!newLeagueIncludesAllAccess && (
                                <div>
                                  <label className="font-semibold text-slate-700 block mb-1">
                                    Starting Tournament Credits Bundle (Optional)
                                  </label>
                                  <select
                                    value={newLeagueCredits}
                                    onChange={(e) => setNewLeagueCredits(Number(e.target.value))}
                                    className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900"
                                  >
                                    <option value={0}>Solo Organization License Only (+0 credits)</option>
                                    <option value={5}>
                                      +5 Tournament Credits (
                                      {formatCurrencyCents(
                                        5 * billingConfig.defaultPerTournamentFeeCents,
                                        billingConfig.currency
                                      )}
                                      )
                                    </option>
                                    <option value={10}>
                                      +10 Tournament Credits (
                                      {formatCurrencyCents(
                                        10 * billingConfig.defaultPerTournamentFeeCents,
                                        billingConfig.currency
                                      )}
                                      )
                                    </option>
                                    <option value={25}>
                                      +25 Tournament Credits (
                                      {formatCurrencyCents(
                                        25 * billingConfig.defaultPerTournamentFeeCents,
                                        billingConfig.currency
                                      )}
                                      )
                                    </option>
                                  </select>
                                </div>
                              )}
                            </div>
                          )}

                          {canCreateTournament && reqType !== 'organizer_unlock' && reqType !== 'new_league' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="font-semibold text-slate-700 block mb-1">
                                  Request Type
                                </label>
                                <select
                                  value={reqType}
                                  onChange={(e) =>
                                    setReqType(e.target.value as BillingRequestType)
                                  }
                                  className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900"
                                >
                                  {(!myLeague || !myLeague.includesAllTournaments) && (
                                    <option value="credit_pack">Buy Tournament Credits</option>
                                  )}
                                  {myLeague && !myLeague.includesAllTournaments && (
                                    <option value="upgrade_all_access">
                                      Add All-Tournaments Access (+
                                      {formatCurrencyCents(
                                        myLeague.allAccessFeeCents ??
                                          billingConfig.defaultAllAccessFeeCents,
                                        billingConfig.currency
                                      )}
                                      )
                                    </option>
                                  )}
                                  {myLeague && (
                                    <option value="annual_renewal">
                                      Renew Annual License (+1 Year)
                                    </option>
                                  )}
                                  {myLeague && myLeague.unbilledFeesCents > 0 && (
                                    <option value="invoice_payment">
                                      Pay Unbilled Balance (
                                      {formatCurrencyCents(
                                        myLeague.unbilledFeesCents,
                                        billingConfig.currency
                                      )}
                                      )
                                    </option>
                                  )}
                                </select>
                              </div>

                              {reqType === 'credit_pack' && (
                                <div>
                                  <label className="font-semibold text-slate-700 block mb-1">
                                    Credit Pack Size
                                  </label>
                                  <select
                                    value={reqCreditsPack}
                                    onChange={(e) => setReqCreditsPack(Number(e.target.value))}
                                    className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-slate-900"
                                  >
                                    <option value={1}>1 Tournament</option>
                                    <option value={5}>5 Tournaments</option>
                                    <option value={10}>10 Tournaments</option>
                                    <option value={25}>25 Tournaments</option>
                                  </select>
                                </div>
                              )}
                            </div>
                          )}

                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">
                              e-Transfer Confirmation / Cheque #
                            </label>
                            <input
                              type="text"
                              maxLength={400}
                              value={reqNote}
                              onChange={(e) => setReqNote(e.target.value)}
                              placeholder="e.g. e-Transfer sent from name@email.com or Cheque #1042"
                              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={
                                isSubmittingBilling ||
                                (reqType === 'organizer_unlock' && !verifiedLicenseCode)
                              }
                              className="px-4 py-2 rounded-lg bg-[#0b2341] hover:bg-[#07172b] disabled:opacity-50 text-white font-bold"
                            >
                              {isSubmittingBilling
                                ? 'Submitting...'
                                : `Submit Fee Confirmation (${formatCurrencyCents(
                                    calculatedRequestAmountCents,
                                    billingConfig.currency
                                  )})`}
                            </button>

                            {stripeEnabled && calculatedRequestAmountCents >= 100 && (
                              <button
                                type="button"
                                disabled={
                                  isSubmittingBilling ||
                                  (reqType === 'organizer_unlock' && !verifiedLicenseCode)
                                }
                                onClick={handleStripeCheckoutClick}
                                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold flex items-center gap-1.5"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Pay Online with Card</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </form>

                      {/* Recent Fee Ledger & Requests */}
                      <div className="lg:col-span-5 space-y-3">
                        <div className="font-display text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          <Receipt className="w-4 h-4 text-sky-700" />
                          <span>Unlock &amp; Payment Activity</span>
                        </div>

                        {billingRequests.length === 0 && billingLedger.length === 0 ? (
                          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-slate-500 text-center">
                            No fee payments or unlock requests recorded yet.
                          </div>
                        ) : (
                          <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-72 overflow-y-auto">
                            {billingRequests.slice(0, 5).map((req) => (
                              <div
                                key={req.id}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-sky-50/30"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {req.requestType === 'individual_tournament'
                                      ? `Individual Pass (${req.creditsRequested || 1} event${
                                          (req.creditsRequested || 1) === 1 ? '' : 's'
                                        })`
                                      : req.requestType === 'organizer_unlock'
                                      ? `Creation Unlock${
                                          req.licenseCode ? ` (${req.licenseCode})` : ''
                                        }`
                                      : req.requestType === 'upgrade_all_access'
                                      ? 'All-Tournaments Access Upgrade'
                                      : req.requestType === 'new_league'
                                      ? `Org License${req.includesAllTournaments ? ' + All-Tournaments' : ' (Solo)'}`
                                      : `Request: ${req.requestType.replace(/_/g, ' ')}`}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {req.createdAt.slice(0, 10)} · {req.paymentMethod.replace(/_/g, ' ')}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="font-mono tabular-nums font-bold text-slate-900">
                                    {formatCurrencyCents(req.amountCents, req.currency)}
                                  </div>
                                  <span
                                    className={`text-[10px] font-bold uppercase ${
                                      req.status === 'approved'
                                        ? 'text-emerald-700'
                                        : req.status === 'rejected'
                                        ? 'text-rose-700'
                                        : 'text-amber-800'
                                    }`}
                                  >
                                    {req.status}
                                  </span>
                                </div>
                              </div>
                            ))}
                            {billingLedger.slice(0, 6).map((entry) => (
                              <div
                                key={entry.id}
                                className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-800 truncate">
                                    {entry.description}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {entry.createdAt.slice(0, 10)} · {entry.leagueName}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="font-mono tabular-nums font-bold text-slate-900">
                                    {formatCurrencyCents(entry.amountCents, entry.currency)}
                                  </div>
                                  <span className="text-[10px] font-bold uppercase text-slate-500">
                                    {entry.status}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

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
                      className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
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
                      ? 'Use the Design Studio above to configure your schedule, standings, and shareable spectator link.'
                      : 'Try clearing your search or switching format filters.'}
                  </p>
                  {myTournaments.length === 0 && (
                    <button
                      type="button"
                      onClick={() => scrollTo(createSectionRef)}
                      className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-sky-400" />
                      <span>Design Your First Tournament</span>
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
                    const canDeleteCard = isOwner || isSuperAdmin;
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
                            <span className="font-mono tabular-nums">{item.teamCount} Teams</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.dates || 'Dates TBD'}</span>
                            {item.location && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[160px]">{item.location}</span>
                              </>
                            )}
                          </div>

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

                          {canDeleteCard && (
                            confirmDeleteId === item.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => handleDelete(item.id)}
                                  className="px-2.5 py-1.5 text-[11px] font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-50 transition-colors"
                                >
                                  {deletingId === item.id ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
                                aria-label={`Delete ${item.name}`}
                                title="Delete tournament"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-2 font-display font-extrabold text-[#0b2341] hover:opacity-85 transition-opacity"
          >
            <img
              src="/assets/aistudio/image_af891be9.png"
              alt="ScoreBox logo"
              className="h-6 w-auto object-contain shrink-0"
            />
            <span>{siteDefaults.hubTitle || 'ScoreBox'}</span>
          </button>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={goHome}
              className="hover:text-slate-900 transition-colors"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => scrollTo(createSectionRef)}
              className="hover:text-slate-900 transition-colors"
            >
              Design Studio
            </button>
            <button
              type="button"
              onClick={() => scrollTo(mySectionRef)}
              className="hover:text-slate-900 transition-colors"
            >
              My Tournaments
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={openSiteAdminSettings}
                className="text-sky-700 font-semibold hover:text-sky-900 transition-colors"
              >
                Site Admin Settings
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
