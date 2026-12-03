import React, { createContext, useContext, useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  DayConfig,
  Match,
  MatchSourceSpec,
  MatchStatus,
  PoolId,
  RepoolDefinition,
  SetScore,
  Team,
  TeamStanding,
  TiebreakConfig,
  TiebreakCriterionKey,
  TiebreakScope,
  TiebreakStepConfig,
  TournamentData,
  TournamentFormat,
  TournamentFormatMode,
  TournamentRulesConfig,
  TournamentStructureConfig,
  TournamentSummary,
  TournamentTheme,
} from '../types/tournament';
import {
  DEFAULT_TIEBREAK_CONFIG,
  TIEBREAK_METRIC_META,
  calculatePoolStandings,
  calculateSetsAndPoints,
  criterionKeyToStep,
  getPoolAndSlotForSeed,
  getPoolLetters,
  stepToCriterionKey,
} from '../utils/tiebreakerEngine';
import {
  DEFAULT_TOURNAMENT_THEME,
  applyThemeCssVariables,
  normalizeHex,
  darkenHex,
  lightenHex,
} from '../utils/themeUtils';
import {
  DEFAULT_DAY_LABELS,
  DEFAULT_RULES_CONTENT,
  DEFAULT_VENUES,
  TEAM_COLOR_PALETTES,
  assignDefaultCourts,
  createDemoTournament,
  createSkeletonTournament,
  createTournamentFromConfig,
  getStructureForFormat,
} from '../data/defaultData';
import {
  appendPoolMatchesForTeams,
  generateMatchesForConfig,
  getPoolSlotPosition,
  hasAnyScoredOrLiveMatch,
} from '../utils/tournamentGenerator';
import {
  db,
  auth,
  googleProvider,
  FIREBASE_PROJECT_ID,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../firebase';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import {
  BillingConfigSettings,
  BillingLedgerEntry,
  BillingLedgerStatus,
  BillingPaymentMethod,
  BillingRequest,
  BillingRequestPaymentMethod,
  BillingRequestType,
  LeagueOrganization,
  LicenseCode,
  formatCurrencyCents,
} from '../types/billing';

export interface CoConvenor {
  email: string;
  label?: string;
  addedBy: string;
  addedAt: string;
}

export interface ApprovedCreator {
  email: string;
  label?: string;
  leagueId?: string;
  leagueName?: string;
  role?: 'league_admin' | 'organizer';
  licenseCode?: string;
  paidUnlock?: boolean;
  unlockedAt?: string;
  tournamentCredits?: number;
  tournamentsCreatedCount?: number;
  unlimitedAccess?: boolean;
  addedBy: string;
  addedAt: string;
  updatedAt?: string;
}

export type CreatorAccessMode = 'allowlist' | 'open';
export type HomeViewMode = 'hub' | 'design' | 'site-admin';
export type DesignPlanTarget =
  | 'individual_tournament'
  | 'organizer_unlock'
  | 'new_league_solo'
  | 'new_league_all_access';

export const DEFAULT_BILLING_CONFIG: BillingConfigSettings = {
  defaultAnnualFeeCents: 25000,
  defaultAllAccessFeeCents: 25000,
  defaultPerTournamentFeeCents: 2500,
  defaultIndividualTournamentFeeCents: 5000,
  currency: 'CAD',
  enforceLicensing: true,
  allowPayAsYouGoInvoicing: true,
  paymentInstructions:
    'Platform & Firebase hosting charges are included by the site owner. Pay online by card, send Interac e-Transfer to brent.nevills@gmail.com, or email brent.nevills@gmail.com for the cheque mailing address (include your Name, League, or Code).',
  updatedAt: '',
};

export interface SiteDefaultsSettings {
  hubTitle: string;
  defaultSubtitle: string;
  defaultFormat: TournamentFormatMode;
  defaultPoolBestOf: 3 | 5;
  defaultPlayoffBestOf: 3 | 5;
  defaultThemePresetId: string;
  accessContactNote: string;
  updatedAt: string;
}

export const MAIN_SITE_ADMIN_EMAIL = 'brent.nevills@gmail.com';
export const MAIN_SITE_ADMIN_EMAILS = ['brent.nevills@gmail.com', 'brentnevills@gmail.com'];

export const DEFAULT_SITE_DEFAULTS: SiteDefaultsSettings = {
  hubTitle: 'ScoreBox',
  defaultSubtitle: 'Varsity Division · Live Schedule & Results',
  defaultFormat: 'pool_then_bracket',
  defaultPoolBestOf: 3,
  defaultPlayoffBestOf: 5,
  defaultThemePresetId: DEFAULT_TOURNAMENT_THEME.presetId || 'navy-sky',
  accessContactNote:
    'Enter an active licensing code and pay the organizer fee to unlock tournament creation, or apply for an annual league license.',
  updatedAt: '',
};

export interface CreateTournamentInput {
  name: string;
  subtitle?: string;
  classification?: string;
  gender?: string;
  year?: number | string;
  dates?: string;
  location?: string;
  mainVenue?: string;
  venues?: string[];
  logoUrl?: string;
  theme?: TournamentTheme;
  dayLabels?: DayConfig[];
  structureConfig: TournamentStructureConfig;
  tiebreakConfig?: TiebreakConfig;
  rulesContent?: TournamentRulesConfig;
  populateSampleTeams?: boolean;
}

export interface CreateStudioDraft {
  name: string;
  subtitle: string;
  mainVenue: string;
  location: string;
  dates: string;
  courtsText: string;
  formatMode: TournamentFormatMode;
  teamCount: number;
  poolCount: number;
  poolBestOf: 3 | 5;
  playoffBestOf: 3 | 5;
  includeConsolationBracket: boolean;
  includeBronzeMatch: boolean;
  tiebreakPresetId: string;
  customTiebreakConfig: TiebreakConfig;
  showCustomTiebreakers: boolean;
  theme: TournamentTheme;
  logoUrl: string;
}

export interface SavedPreviewDraft {
  draftId: string;
  name: string;
  updatedAt: string;
  tournament: TournamentData;
  studioDraft?: CreateStudioDraft | null;
}

interface TournamentContextType {
  activeTournamentId: string | null;
  homeView: HomeViewMode;
  designSectionTarget: 'create' | 'dashboard' | 'billing' | null;
  clearDesignSectionTarget: () => void;
  designPlanTarget: DesignPlanTarget | null;
  clearDesignPlanTarget: () => void;
  isPreviewMode: boolean;
  previewReturnToBilling: boolean;
  savedPreviewDrafts: SavedPreviewDraft[];
  activePreviewDraftId: string | null;
  previewLastSavedAt: string | null;
  createStudioDraft: CreateStudioDraft | null;
  setCreateStudioDraft: (draft: CreateStudioDraft | null) => void;
  enterTournamentPreview: (input: CreateTournamentInput, draft?: CreateStudioDraft) => void;
  saveCurrentPreviewDraft: () => SavedPreviewDraft | null;
  resumePreviewDraft: (draftId: string) => boolean;
  deletePreviewDraft: (draftId: string) => void;
  uploadPreviewDraft: (draftId?: string) => Promise<TournamentData>;
  exitTournamentPreview: (options?: { openBilling?: boolean }) => void;
  clearPreviewReturnToBilling: () => void;
  openTournament: (tournamentId: string) => void;
  openDesignPage: (options?: {
    section?: 'create' | 'dashboard' | 'billing';
    plan?: DesignPlanTarget;
  }) => void;
  openSiteAdminSettings: () => void;
  goHome: () => void;
  getShareableUrl: (tournamentId?: string) => string;
  tournamentNotFound: boolean;
  tournament: TournamentData;
  myTournaments: TournamentSummary[];
  myTournamentsLoading: boolean;
  myTournamentsError: string | null;
  allSiteTournaments: TournamentSummary[];
  allSiteTournamentsLoading: boolean;
  allSiteTournamentsError: string | null;
  createTournament: (input: CreateTournamentInput) => Promise<TournamentData>;
  deleteTournament: (tournamentId: string) => Promise<void>;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isPrimaryAdmin: boolean;
  isSuperAdmin: boolean;
  canCreateTournament: boolean;
  licenseBlockReason: string | null;
  creatorAccessMode: CreatorAccessMode;
  approvedCreators: ApprovedCreator[];
  creatorControlError: string | null;
  siteDefaults: SiteDefaultsSettings;
  billingConfig: BillingConfigSettings;
  billingControlError: string | null;
  leagues: LeagueOrganization[];
  myLeague: LeagueOrganization | null;
  myCreatorRecord: ApprovedCreator | null;
  licenseCodes: LicenseCode[];
  billingLedger: BillingLedgerEntry[];
  billingRequests: BillingRequest[];
  stripeEnabled: boolean;
  authReady: boolean;
  userEmail: string | null;
  userDisplayName: string | null;
  userPhotoUrl: string | null;
  convenorEmail: string | null;
  convenorUid: string | null;
  coConvenors: CoConvenor[];
  loginError: string | null;
  authPopupBlocked: boolean;
  canUseRedirectAuth: boolean;
  isLoading: boolean;
  isCloudConnected: boolean;
  cloudStatus: 'connecting' | 'connected' | 'quota_exceeded' | 'error';
  cloudError: string | null;
  loginWithGoogle: () => Promise<boolean>;
  loginWithGoogleRedirect: () => Promise<void>;
  logout: () => Promise<void>;
  setCreatorAccessMode: (mode: CreatorAccessMode) => Promise<{ ok: boolean; error?: string }>;
  saveSiteDefaults: (
    next: Omit<SiteDefaultsSettings, 'updatedAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
  saveBillingConfig: (
    next: Omit<BillingConfigSettings, 'updatedAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
  addApprovedCreator: (
    email: string,
    label?: string,
    options?: {
      leagueId?: string;
      leagueName?: string;
      role?: 'league_admin' | 'organizer';
      tournamentCredits?: number;
      unlimitedAccess?: boolean;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  updateApprovedCreatorLeague: (
    email: string,
    options: { label?: string; leagueId?: string; leagueName?: string; role?: 'league_admin' | 'organizer' }
  ) => Promise<{ ok: boolean; error?: string }>;
  grantCreatorCredits: (
    email: string,
    creditsDelta: number,
    options?: { unlimitedAccess?: boolean }
  ) => Promise<{ ok: boolean; error?: string }>;
  removeApprovedCreator: (email: string) => Promise<{ ok: boolean; error?: string }>;
  validateLicenseCode: (
    rawCode: string
  ) => Promise<{ ok: boolean; licenseCode?: LicenseCode; error?: string }>;
  saveLicenseCode: (input: {
    code: string;
    label: string;
    leagueId?: string;
    leagueName?: string;
    feeCents?: number;
    creditsPerRedemption?: number;
    maxRedemptions?: number;
    expiresAt?: string;
    isActive?: boolean;
  }) => Promise<{ ok: boolean; licenseCode?: LicenseCode; error?: string }>;
  toggleLicenseCodeActive: (code: string, isActive: boolean) => Promise<{ ok: boolean; error?: string }>;
  deleteLicenseCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  saveLeague: (
    input: Partial<LeagueOrganization> & {
      id?: string;
      name: string;
      shortCode: string;
      contactEmail: string;
    }
  ) => Promise<{ ok: boolean; league?: LeagueOrganization; error?: string }>;
  renewLeagueAnnualLicense: (
    leagueId: string,
    options?: {
      amountCents?: number;
      paymentMethod?: BillingPaymentMethod;
      referenceNote?: string;
      markPaid?: boolean;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  grantLeagueCredits: (
    leagueId: string,
    creditsToAdd: number,
    options?: {
      amountCents?: number;
      paymentMethod?: BillingPaymentMethod;
      referenceNote?: string;
      markPaid?: boolean;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteLeague: (leagueId: string) => Promise<{ ok: boolean; error?: string }>;
  recordManualLedgerPayment: (input: {
    leagueId: string;
    entryType: BillingLedgerEntry['entryType'];
    description: string;
    amountCents: number;
    creditsDelta?: number;
    paymentMethod: BillingPaymentMethod;
    status: BillingLedgerStatus;
    referenceNote?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateLedgerEntryStatus: (
    entryId: string,
    status: BillingLedgerStatus,
    paymentMethod?: BillingPaymentMethod,
    referenceNote?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  submitBillingRequest: (input: {
    requestType: BillingRequestType;
    leagueId?: string;
    leagueName: string;
    licenseCode?: string;
    includesAllTournaments?: boolean;
    creditsRequested: number;
    amountCents: number;
    paymentMethod: BillingRequestPaymentMethod;
    referenceNote?: string;
    stripeSessionId?: string;
  }) => Promise<{ ok: boolean; request?: BillingRequest; error?: string }>;
  resolveBillingRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    options?: {
      paymentMethod?: BillingPaymentMethod;
      referenceNote?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  startStripeCheckout: (input: {
    requestType: BillingRequestType;
    leagueId?: string;
    leagueName: string;
    licenseCode?: string;
    includesAllTournaments?: boolean;
    creditsCount: number;
    amountCents: number;
    description?: string;
  }) => Promise<{ ok: boolean; url?: string; error?: string }>;
  verifyStripeSession: (sessionId: string) => Promise<{
    ok: boolean;
    paid?: boolean;
    recorded?: boolean;
    amountTotal?: number;
    currency?: string;
    metadata?: Record<string, string>;
    error?: string;
  }>;
  addCoConvenor: (email: string, label?: string) => Promise<{ ok: boolean; error?: string }>;
  removeCoConvenor: (email: string) => Promise<void>;
  updateTeam: (teamId: string, updates: Partial<Team>) => Promise<void>;
  updateTeamSeed: (teamId: string, newSeed: number) => Promise<void>;
  saveTeamWithSeed: (teamId: string, updates: Partial<Team>, newSeed?: number) => Promise<void>;
  saveTeamWithPlacement: (
    teamId: string,
    updates: Partial<Team>,
    placement?: { seed?: number; pool?: PoolId; poolPosition?: number }
  ) => Promise<void>;
  addTeam: (teamData: {
    schoolName: string;
    teamNickname?: string;
    association?: string;
    seed?: number;
    pool?: PoolId;
    poolPosition?: number;
    logoUrl?: string;
    accentColor?: string;
    isQualified?: boolean;
  }) => Promise<void>;
  addCustomTeam: (teamData: {
    schoolName: string;
    teamNickname?: string;
    association?: string;
    seed?: number;
    pool?: PoolId;
    poolPosition?: number;
    logoUrl?: string;
    accentColor?: string;
    isQualified?: boolean;
  }) => Promise<void>;
  rebalancePoolsBySeed: () => Promise<void>;
  removeTeam: (teamId: string) => Promise<void>;
  deleteTeamById: (teamId: string) => Promise<void>;
  updateMatchScore: (
    matchId: string,
    sets: SetScore[],
    status?: MatchStatus,
    notes?: string,
    court?: string
  ) => Promise<void>;
  updateMatch: (matchId: string, updates: Partial<Match>) => Promise<void>;
  addCustomMatch: (matchData: {
    stage: Match['stage'];
    pool?: string;
    name?: string;
    day: number;
    time: string;
    court: string;
    team1Id: string;
    team2Id: string;
    bestOf: 1 | 3 | 5;
    challengeTargetRank?: number;
    challengeStage?: 'pool' | 'repool';
    roundName?: string;
    bracketSide?: 'championship' | 'consolation';
    roundIndex?: number;
  }) => Promise<Match>;
  deleteMatch: (matchId: string) => Promise<void>;
  updateMatchCourt: (matchId: string, court: string) => Promise<void>;
  updateVenues: (venues: string[], applyToMatches?: boolean) => Promise<void>;
  applyVenuesToSchedule: (venues?: string[]) => Promise<void>;
  updateDayLabels: (dayLabels: DayConfig[], syncMatches?: boolean) => Promise<void>;
  resetMatchScore: (matchId: string) => Promise<void>;
  setTournamentFormat: (format: TournamentFormat) => Promise<void>;
  applyTournamentFormatConfig: (
    config: TournamentStructureConfig,
    preserveTeams?: boolean
  ) => Promise<void>;
  resetToSkeleton: () => Promise<void>;
  loadDemoData: () => Promise<void>;
  importTournamentJson: (jsonString: string) => Promise<boolean>;
  updateTournamentInfo: (info: Partial<TournamentData>) => Promise<void>;
  updateTheme: (theme: TournamentTheme) => Promise<void>;
  updateTiebreakConfig: (tiebreakConfig: TiebreakConfig) => Promise<void>;
  updateRulesContent: (rulesContent: TournamentRulesConfig) => Promise<void>;
  standingsByPool: Record<PoolId, TeamStanding[]>;
  repoolStandingsByPool: Record<PoolId, TeamStanding[]>;
  teamsMap: Map<string, Team>;
  matchesMap: Map<string, Match>;
}

const TournamentContext = createContext<TournamentContextType | null>(null);

const STORAGE_KEY_PREFIX = 'tournament_hub_doc_v1_';
const LOCAL_MY_INDEX_PREFIX = 'tournament_hub_my_list_v1_';
const PREVIEW_DRAFTS_STORAGE_KEY = 'scorebox_preview_drafts_v1';
const ACTIVE_PREVIEW_DRAFT_KEY = 'scorebox_active_preview_draft_id_v1';
const LOGOS_CACHE_KEY = 'tournament_cloud_logos_v2';
const LEGACY_LOGOS_CACHE_KEY = 'ofsaa_cloud_logos_v1';
const LEGACY_TOURNAMENT_DOC_ID = 'ofsaa_boys_aaa_2026';
const LEGACY_PRIMARY_EMAILS = [...MAIN_SITE_ADMIN_EMAILS, 'brent.nevills@sccdsb.net'];
const TOURNAMENT_BRAND_LOGO_ID = 'tournament_brand_logo';
const EMAIL_REGEX = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;
const CLOUD_LOGO_PREFIX = 'cloud-logo://';
const TOURNAMENT_ID_REGEX = /^[a-zA-Z0-9_-]{1,100}$/;

function readPreviewDrafts(): SavedPreviewDraft[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PREVIEW_DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (d: any) =>
          d &&
          typeof d === 'object' &&
          typeof d.draftId === 'string' &&
          d.tournament &&
          Array.isArray(d.tournament.teams) &&
          Array.isArray(d.tournament.matches)
      )
      .slice(0, 12);
  } catch {
    return [];
  }
}

function writePreviewDrafts(drafts: SavedPreviewDraft[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREVIEW_DRAFTS_STORAGE_KEY, JSON.stringify(drafts.slice(0, 12)));
  } catch {}
}

function writeActivePreviewDraftId(draftId: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (draftId) {
      localStorage.setItem(ACTIVE_PREVIEW_DRAFT_KEY, draftId);
    } else {
      localStorage.removeItem(ACTIVE_PREVIEW_DRAFT_KEY);
    }
  } catch {}
}

const VALID_FORMATS: TournamentFormat[] = [
  'pool_then_bracket',
  'pool_repool_bracket',
  'power_pools_bracket',
  'pool_placement',
  'bracket_only',
  'double_elimination',
  'pool_only',
  'round_robin_double',
  'custom',
  '20-team',
  '16-team',
];

type CloudLogosMap = Record<string, { url: string; version: string }>;

export function getAppBasePathname(): string {
  if (typeof window === 'undefined') return '/';
  let pathname = window.location.pathname || '/';
  pathname = pathname.replace(/\/t\/[a-zA-Z0-9_-]{1,100}\/?$/, '/');
  pathname = pathname.replace(/\/(?:index|404)\.html$/i, '/');
  if (!pathname.endsWith('/')) {
    pathname = `${pathname}/`;
  }
  return pathname || '/';
}

export function buildAppRelativeUrl(query?: string): string {
  const basePath = getAppBasePathname();
  if (!query) return basePath;
  const cleanQuery = query.startsWith('?') ? query.slice(1) : query;
  return cleanQuery ? `${basePath}?${cleanQuery}` : basePath;
}

export function parseTournamentIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const tParam = params.get('t');
    if (tParam && TOURNAMENT_ID_REGEX.test(tParam.trim())) {
      return tParam.trim();
    }
    const pathMatch = window.location.pathname.match(/\/t\/([a-zA-Z0-9_-]{1,100})\/?$/);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }
  } catch {}
  return null;
}

export function parseHomeViewFromLocation(): HomeViewMode {
  if (typeof window === 'undefined') return 'hub';
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'site-admin') {
      return 'site-admin';
    }
    if (params.get('view') === 'design' || params.has('billing_status')) {
      return 'design';
    }
  } catch {}
  return 'hub';
}

export function getShareableTournamentUrl(tournamentId: string): string {
  if (typeof window === 'undefined') return `?t=${encodeURIComponent(tournamentId)}`;
  return `${window.location.origin}${buildAppRelativeUrl(`t=${encodeURIComponent(tournamentId)}`)}`;
}

function generateTournamentSlugId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${base || 'tournament'}-${rand}`;
}

function readCachedCloudLogos(): CloudLogosMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw =
      localStorage.getItem(LOGOS_CACHE_KEY) || localStorage.getItem(LEGACY_LOGOS_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as CloudLogosMap;
    }
  } catch {}
  return {};
}

function writeCachedCloudLogos(logos: CloudLogosMap) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOGOS_CACHE_KEY, JSON.stringify(logos));
  } catch {}
}

function readCachedTournament(id: string): TournamentData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.matches)) {
      return sanitizeTournamentData(parsed, id);
    }
  } catch {}
  return null;
}

function writeCachedTournament(id: string, data: TournamentData) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${id}`, JSON.stringify(data));
  } catch {}
}

function readLocalSummaryCache(uid: string): TournamentSummary[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_MY_INDEX_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {}
  return [];
}

function writeLocalSummaryCache(uid: string, list: TournamentSummary[]) {
  if (typeof window === 'undefined' || !uid) return;
  try {
    localStorage.setItem(`${LOCAL_MY_INDEX_PREFIX}${uid}`, JSON.stringify(list));
  } catch {}
}

function toTournamentSummary(t: TournamentData): TournamentSummary {
  const completedMatchCount = (t.matches || []).filter((m) => m.status === 'final').length;
  return {
    id: t.id,
    name: t.name,
    subtitle: t.subtitle,
    format: t.format,
    dates: t.dates,
    location: t.location,
    mainVenue: t.mainVenue,
    logoUrl: t.logoUrl,
    theme: t.theme,
    teamCount: (t.teams || []).length,
    matchCount: (t.matches || []).length,
    completedMatchCount,
    ownerUid: t.ownerUid,
    ownerEmail: t.ownerEmail,
    collaboratorEmails: t.collaboratorEmails || [],
    lastUpdated: t.lastUpdated,
  };
}

export function isQuotaExceededError(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as any).code) : '';
  if (code === 'resource-exhausted') return true;
  const msg = err instanceof Error ? err.message : String(err || '');
  return /quota\s*(limit)?\s*exceeded|resource[-_ ]exhausted|free daily read units/i.test(msg);
}

function sanitizeLogoDocId(tournamentId: string, key: string, isLegacyRoot: boolean): string {
  const cleanKey = (key || 'logo').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (isLegacyRoot) {
    return (cleanKey || 'team_logo').slice(0, 100);
  }
  const cleanTid = tournamentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 56);
  return `${cleanTid}__${cleanKey}`.slice(0, 120);
}

function parseCloudLogoPointer(val?: string): { docId: string; version: string } | null {
  if (!val || !val.startsWith(CLOUD_LOGO_PREFIX)) return null;
  const rest = val.slice(CLOUD_LOGO_PREFIX.length);
  const [rawId, query] = rest.split('?');
  const docId = rawId ? rawId.trim() : '';
  if (!docId || !/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) return null;
  const versionMatch = query ? query.match(/(?:^|&)v=([^&]+)/) : null;
  return { docId, version: versionMatch ? versionMatch[1] : '' };
}

async function shrinkLegacyLogoIfNeeded(dataUrl: string, maxChars = 320_000): Promise<string> {
  if (dataUrl.length <= maxChars || typeof document === 'undefined') return dataUrl;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new window.Image();
      image.onerror = reject;
      image.onload = () => resolve(image);
      image.src = dataUrl;
    });
    const w0 = img.naturalWidth || img.width || 160;
    const h0 = img.naturalHeight || img.height || 160;
    for (const maxDim of [220, 180, 144, 112, 96]) {
      let w = w0;
      let h = h0;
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
      if (!ctx) break;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      for (const q of [0.85, 0.72, 0.55]) {
        const webp = canvas.toDataURL('image/webp', q);
        if (webp.startsWith('data:image/webp') && webp.length <= maxChars) return webp;
      }
      const jpeg = canvas.toDataURL('image/jpeg', 0.75);
      if (jpeg.length <= maxChars) return jpeg;
    }
  } catch {}
  return dataUrl;
}

export function extractSaveErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown error');
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      extracted = parsed.error;
    }
  } catch {}
  if (isQuotaExceededError(err) || isQuotaExceededError(extracted)) {
    return 'Cloud database daily quota reached (free tier limit). Quota resets tomorrow, or upgrade the Firebase database plan to resume cloud access immediately.';
  }
  return extracted;
}

function sanitizeTheme(rawTheme: any): TournamentTheme {
  if (!rawTheme || typeof rawTheme !== 'object') return { ...DEFAULT_TOURNAMENT_THEME };
  const primary = normalizeHex(rawTheme.primary, DEFAULT_TOURNAMENT_THEME.primary);
  const accent = normalizeHex(rawTheme.accent, DEFAULT_TOURNAMENT_THEME.accent);
  const primaryDark = normalizeHex(rawTheme.primaryDark, darkenHex(primary, 0.3));
  const accentSoft = normalizeHex(rawTheme.accentSoft, lightenHex(accent, 0.9));
  return {
    presetId: typeof rawTheme.presetId === 'string' ? rawTheme.presetId : 'custom',
    primary,
    primaryDark,
    accent,
    accentSoft,
  };
}

function sanitizeDayLabels(rawDays: any): DayConfig[] {
  if (!Array.isArray(rawDays) || rawDays.length === 0) {
    return [...DEFAULT_DAY_LABELS];
  }
  const cleaned = rawDays
    .filter((d) => d && typeof d.day === 'number' && d.day >= 1)
    .map((d) => ({
      day: d.day,
      label: typeof d.label === 'string' && d.label.trim() ? d.label.trim() : `Day ${d.day}`,
      shortLabel:
        typeof d.shortLabel === 'string' && d.shortLabel.trim()
          ? d.shortLabel.trim()
          : `Day ${d.day}`,
    }))
    .sort((a, b) => a.day - b.day);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_DAY_LABELS];
}

function sanitizeStructureConfig(
  rawStruct: any,
  format: TournamentFormat,
  teams: Team[]
): TournamentStructureConfig {
  const base = getStructureForFormat(format);
  if (!rawStruct || typeof rawStruct !== 'object') {
    const uniquePools = new Set(
      teams.map((t) => t.pool).filter((p) => p && p !== 'NONE' && p !== 'DRAW')
    );
    return {
      ...base,
      teamCount: teams.length > 0 ? teams.length : base.teamCount,
      poolCount: uniquePools.size > 0 ? uniquePools.size : base.poolCount,
    };
  }
  return {
    ...base,
    ...rawStruct,
    teamCount:
      typeof rawStruct.teamCount === 'number' && rawStruct.teamCount >= 2
        ? rawStruct.teamCount
        : teams.length > 0
        ? teams.length
        : base.teamCount,
    poolCount:
      typeof rawStruct.poolCount === 'number' && rawStruct.poolCount >= 1
        ? rawStruct.poolCount
        : base.poolCount,
  };
}

function sanitizeTiebreakConfig(rawTb: any): TiebreakConfig {
  if (!rawTb || typeof rawTb !== 'object') {
    return {
      ...DEFAULT_TIEBREAK_CONFIG,
      criteriaOrder: [...DEFAULT_TIEBREAK_CONFIG.criteriaOrder],
      steps: DEFAULT_TIEBREAK_CONFIG.steps?.map((s) => ({ ...s })),
    };
  }
  const validSystems = ['match_wins', 'win_pct', 'fivb_3210', 'standard_210', 'set_bonus_pts'];
  const pointsSystem = validSystems.includes(rawTb.pointsSystem)
    ? rawTb.pointsSystem
    : DEFAULT_TIEBREAK_CONFIG.pointsSystem;

  const validScopes: TiebreakScope[] = ['in_tie', 'in_pool', 'in_tournament'];
  let steps: TiebreakStepConfig[];
  let criteriaOrder: TiebreakCriterionKey[];

  if (Array.isArray(rawTb.steps)) {
    const parsedSteps: TiebreakStepConfig[] = rawTb.steps
      .slice(0, 40)
      .filter(
        (s: any) =>
          s &&
          typeof s === 'object' &&
          typeof s.metric === 'string' &&
          TIEBREAK_METRIC_META[s.metric as keyof typeof TIEBREAK_METRIC_META]
      )
      .map((s: any, idx: number) => {
        const metric = s.metric as TiebreakStepConfig['metric'];
        const meta = TIEBREAK_METRIC_META[metric];
        const scope: TiebreakScope = meta.supportsScope
          ? validScopes.includes(s.scope)
            ? s.scope
            : meta.defaultScope
          : 'in_tournament';
        const rawId =
          typeof s.id === 'string' && s.id.trim()
            ? s.id.trim().slice(0, 80)
            : `step-${idx + 1}-${metric}-${scope}`;
        return { id: rawId, metric, scope };
      });
    steps = parsedSteps;
    criteriaOrder = parsedSteps.map((s) => stepToCriterionKey(s));
  } else {
    criteriaOrder = Array.isArray(rawTb.criteriaOrder)
      ? rawTb.criteriaOrder
      : [...DEFAULT_TIEBREAK_CONFIG.criteriaOrder];
    steps = criteriaOrder.map((k, idx) => criterionKeyToStep(k, idx));
  }

  return {
    ...(typeof rawTb.presetId === 'string' && rawTb.presetId.trim()
      ? { presetId: rawTb.presetId.trim().slice(0, 64) }
      : {}),
    pointsSystem,
    criteriaOrder,
    steps,
    allowPartialResolution:
      typeof rawTb.allowPartialResolution === 'boolean'
        ? rawTb.allowPartialResolution
        : true,
    ...(typeof rawTb.restartOnPartial === 'boolean'
      ? { restartOnPartial: rawTb.restartOnPartial }
      : {}),
    playoffSetAdvisory:
      typeof rawTb.playoffSetAdvisory === 'boolean' ? rawTb.playoffSetAdvisory : false,
  };
}

function sanitizeRulesContent(rawRules: any): TournamentRulesConfig {
  if (!rawRules || typeof rawRules !== 'object') return { ...DEFAULT_RULES_CONTENT };
  return {
    title:
      typeof rawRules.title === 'string' && rawRules.title.trim()
        ? rawRules.title
        : DEFAULT_RULES_CONTENT.title,
    subtitle:
      typeof rawRules.subtitle === 'string'
        ? rawRules.subtitle
        : DEFAULT_RULES_CONTENT.subtitle,
    noticeBanner:
      typeof rawRules.noticeBanner === 'string'
        ? rawRules.noticeBanner
        : DEFAULT_RULES_CONTENT.noticeBanner,
    sections: Array.isArray(rawRules.sections)
      ? rawRules.sections.filter((s: any) => s && typeof s.heading === 'string')
      : [...DEFAULT_RULES_CONTENT.sections],
    externalDocUrl: typeof rawRules.externalDocUrl === 'string' ? rawRules.externalDocUrl : '',
    externalDocLabel:
      typeof rawRules.externalDocLabel === 'string' && rawRules.externalDocLabel.trim()
        ? rawRules.externalDocLabel
        : 'View Official Rules Document',
  };
}

function sanitizeTournamentData(
  raw: Record<string, any>,
  fallbackId = 'championship-2026'
): TournamentData {
  const format: TournamentFormat = VALID_FORMATS.includes(raw?.format)
    ? raw.format
    : 'pool_then_bracket';
  const skeleton = createSkeletonTournament(format);

  const venues =
    Array.isArray(raw?.venues) && raw.venues.length > 0
      ? raw.venues.filter((v: unknown): v is string => typeof v === 'string' && v.trim() !== '')
      : [...DEFAULT_VENUES];
  const rawTeams: Team[] = Array.isArray(raw?.teams) ? raw.teams : skeleton.teams;
  const rawMatches: Match[] = Array.isArray(raw?.matches) ? raw.matches : skeleton.matches;
  const matches = rawMatches.some((m: Match) => !m.court || m.court === '')
    ? assignDefaultCourts(rawMatches, venues)
    : rawMatches;

  const collaboratorEmails = Array.isArray(raw?.collaboratorEmails)
    ? Array.from(
        new Set(
          raw.collaboratorEmails
            .filter((e: unknown): e is string => typeof e === 'string' && e.trim().length > 0)
            .map((e: string) => e.trim().toLowerCase())
        )
      ).slice(0, 20)
    : [];

  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : fallbackId,
    name: typeof raw?.name === 'string' && raw.name ? raw.name : skeleton.name,
    subtitle:
      typeof raw?.subtitle === 'string'
        ? raw.subtitle
        : `${typeof raw?.classification === 'string' ? raw.classification : skeleton.classification} Division · Live Schedule & Results`,
    classification:
      typeof raw?.classification === 'string' ? raw.classification : skeleton.classification,
    gender: typeof raw?.gender === 'string' ? raw.gender : skeleton.gender,
    year: typeof raw?.year === 'number' ? raw.year : parseInt(String(raw?.year || '2026'), 10) || 2026,
    format,
    dates: typeof raw?.dates === 'string' ? raw.dates : skeleton.dates,
    location: typeof raw?.location === 'string' ? raw.location : skeleton.location,
    venues,
    mainVenue: typeof raw?.mainVenue === 'string' ? raw.mainVenue : skeleton.mainVenue,
    logoUrl: typeof raw?.logoUrl === 'string' ? raw.logoUrl : '',
    theme: sanitizeTheme(raw?.theme),
    dayLabels: sanitizeDayLabels(raw?.dayLabels),
    structureConfig: sanitizeStructureConfig(raw?.structureConfig, format, rawTeams),
    tiebreakConfig: sanitizeTiebreakConfig(raw?.tiebreakConfig),
    rulesContent: sanitizeRulesContent(raw?.rulesContent),
    teams: rawTeams,
    matches,
    lastUpdated: typeof raw?.lastUpdated === 'string' ? raw.lastUpdated : new Date().toISOString(),
    createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : undefined,
    isSkeletonMode:
      typeof raw?.isSkeletonMode === 'boolean' ? raw.isSkeletonMode : skeleton.isSkeletonMode,
    ownerUid: typeof raw?.ownerUid === 'string' ? raw.ownerUid : undefined,
    ownerEmail: typeof raw?.ownerEmail === 'string' ? raw.ownerEmail.toLowerCase() : undefined,
    collaboratorEmails,
  };
}

// Clean up legacy insecure auth tokens on startup
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('ofsaa_admin_token');
    localStorage.removeItem('ofsaa_convenor_session');
    sessionStorage.removeItem('ofsaa_convenor_session');
  } catch {}
}

export const TournamentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTournamentId, setActiveTournamentId] = useState<string | null>(() =>
    parseTournamentIdFromLocation()
  );

  const [rawTournament, setRawTournament] = useState<TournamentData>(() => {
    const initialId = parseTournamentIdFromLocation();
    if (initialId) {
      const cached = readCachedTournament(initialId);
      if (cached) return cached;
    }
    return createSkeletonTournament('pool_then_bracket');
  });

  const [tournamentNotFound, setTournamentNotFound] = useState<boolean>(false);

  const [cloudLogos, setCloudLogos] = useState<CloudLogosMap>(() => readCachedCloudLogos());
  const cloudLogosRef = useRef<CloudLogosMap>(cloudLogos);
  cloudLogosRef.current = cloudLogos;
  const rawTournamentRef = useRef<TournamentData>(rawTournament);
  rawTournamentRef.current = rawTournament;
  const fetchingLogosRef = useRef<Record<string, string>>({});
  const isMigratingCloudRef = useRef<boolean>(false);
  const [localCacheRev, setLocalCacheRev] = useState<number>(0);

  // Firebase Auth & Creator Access Control State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [legacyCoConvenors, setLegacyCoConvenors] = useState<CoConvenor[]>([]);
  const [isLegacyDelegatedConvenor, setIsLegacyDelegatedConvenor] = useState<boolean>(false);
  const [creatorAccessMode, setCreatorAccessModeState] = useState<CreatorAccessMode>('allowlist');
  const [approvedCreators, setApprovedCreators] = useState<ApprovedCreator[]>([]);
  const [isSelfApprovedCreator, setIsSelfApprovedCreator] = useState<boolean>(false);
  const [myCreatorRecord, setMyCreatorRecord] = useState<ApprovedCreator | null>(null);
  const [creatorControlError, setCreatorControlError] = useState<string | null>(null);
  const [siteDefaults, setSiteDefaults] = useState<SiteDefaultsSettings>(DEFAULT_SITE_DEFAULTS);
  const [billingConfig, setBillingConfig] = useState<BillingConfigSettings>(DEFAULT_BILLING_CONFIG);
  const [billingControlError, setBillingControlError] = useState<string | null>(null);
  const [leagues, setLeagues] = useState<LeagueOrganization[]>([]);
  const [licenseCodes, setLicenseCodes] = useState<LicenseCode[]>([]);
  const [billingLedger, setBillingLedger] = useState<BillingLedgerEntry[]>([]);
  const [billingRequests, setBillingRequests] = useState<BillingRequest[]>([]);
  const [stripeEnabled, setStripeEnabled] = useState<boolean>(false);
  const [homeView, setHomeView] = useState<HomeViewMode>(() => parseHomeViewFromLocation());
  const [designSectionTarget, setDesignSectionTarget] = useState<
    'create' | 'dashboard' | 'billing' | null
  >(null);
  const [designPlanTarget, setDesignPlanTarget] = useState<DesignPlanTarget | null>(null);
  const [savedPreviewDrafts, setSavedPreviewDrafts] = useState<SavedPreviewDraft[]>(() =>
    readPreviewDrafts()
  );
  const [activePreviewDraftId, setActivePreviewDraftId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return localStorage.getItem(ACTIVE_PREVIEW_DRAFT_KEY);
    } catch {
      return null;
    }
  });
  const [previewTournament, setPreviewTournament] = useState<TournamentData | null>(null);
  const [createStudioDraft, setCreateStudioDraft] = useState<CreateStudioDraft | null>(null);
  const [previewReturnToBilling, setPreviewReturnToBilling] = useState<boolean>(false);
  const [previewLastSavedAt, setPreviewLastSavedAt] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [authPopupBlocked, setAuthPopupBlocked] = useState<boolean>(false);
  const canUseRedirectAuth = useMemo(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self === window.top;
    } catch {
      return false;
    }
  }, []);

  const savedPreviewDraftsRef = useRef<SavedPreviewDraft[]>(savedPreviewDrafts);
  savedPreviewDraftsRef.current = savedPreviewDrafts;
  const activePreviewDraftIdRef = useRef<string | null>(activePreviewDraftId);
  activePreviewDraftIdRef.current = activePreviewDraftId;
  const previewTournamentRef = useRef<TournamentData | null>(previewTournament);
  previewTournamentRef.current = previewTournament;
  const createStudioDraftRef = useRef<CreateStudioDraft | null>(createStudioDraft);
  createStudioDraftRef.current = createStudioDraft;

  // My Tournaments Dashboard & Site Admin Oversight State
  const [ownedTournaments, setOwnedTournaments] = useState<TournamentSummary[]>([]);
  const [sharedTournaments, setSharedTournaments] = useState<TournamentSummary[]>([]);
  const [legacyTournaments, setLegacyTournaments] = useState<TournamentSummary[]>([]);
  const [myTournamentsLoading, setMyTournamentsLoading] = useState<boolean>(false);
  const [myTournamentsError, setMyTournamentsError] = useState<string | null>(null);
  const [allSiteTournaments, setAllSiteTournaments] = useState<TournamentSummary[]>([]);
  const [allSiteTournamentsLoading, setAllSiteTournamentsLoading] = useState<boolean>(false);
  const [allSiteTournamentsError, setAllSiteTournamentsError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(Boolean(activeTournamentId));
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);
  const [cloudStatus, setCloudStatus] = useState<
    'connecting' | 'connected' | 'quota_exceeded' | 'error'
  >('connecting');
  const [cloudError, setCloudError] = useState<string | null>(null);

  const isMountedRef = useRef<boolean>(true);
  const lastAutoAdvanceSigRef = useRef<string>('');

  useEffect(() => {
    isMountedRef.current = true;
    testConnection();
    fetch('/api/billing/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (isMountedRef.current && data && typeof data.stripeEnabled === 'boolean') {
          setStripeEnabled(data.stripeEnabled);
        }
      })
      .catch(() => {});
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Browser history navigation sync
  useEffect(() => {
    const handlePopState = () => {
      const nextId = parseTournamentIdFromLocation();
      setActiveTournamentId(nextId);
      setHomeView(nextId ? 'hub' : parseHomeViewFromLocation());
      setTournamentNotFound(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openTournament = useCallback((tournamentId: string) => {
    const cleanId = tournamentId.trim();
    if (!TOURNAMENT_ID_REGEX.test(cleanId)) return;
    setPreviewTournament(null);
    setTournamentNotFound(false);
    setHomeView('hub');
    const cached = readCachedTournament(cleanId);
    if (cached) {
      setRawTournament(cached);
    }
    setIsLoading(true);
    setActiveTournamentId(cleanId);
    if (typeof window !== 'undefined') {
      const nextUrl = buildAppRelativeUrl(`t=${encodeURIComponent(cleanId)}`);
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.pushState({ tournamentId: cleanId }, '', nextUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const goHome = useCallback(() => {
    setPreviewTournament(null);
    setTournamentNotFound(false);
    setActiveTournamentId(null);
    setHomeView('hub');
    if (typeof window !== 'undefined') {
      const nextUrl = buildAppRelativeUrl();
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const openDesignPage = useCallback(
    (options?: { section?: 'create' | 'dashboard' | 'billing'; plan?: DesignPlanTarget }) => {
      setPreviewTournament(null);
      setTournamentNotFound(false);
      setActiveTournamentId(null);
      setHomeView('design');
      setDesignSectionTarget(options?.section || null);
      if (options?.plan) {
        setDesignPlanTarget(options.plan);
      }
      if (typeof window !== 'undefined') {
        const nextUrl = buildAppRelativeUrl('view=design');
        if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
          window.history.pushState({ view: 'design' }, '', nextUrl);
        }
        if (!options?.section) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    },
    []
  );

  const clearDesignSectionTarget = useCallback(() => {
    setDesignSectionTarget(null);
  }, []);

  const clearDesignPlanTarget = useCallback(() => {
    setDesignPlanTarget(null);
  }, []);

  const openSiteAdminSettings = useCallback(() => {
    setPreviewTournament(null);
    setTournamentNotFound(false);
    setActiveTournamentId(null);
    setHomeView('site-admin');
    if (typeof window !== 'undefined') {
      const nextUrl = buildAppRelativeUrl('view=site-admin');
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.pushState({ view: 'site-admin' }, '', nextUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const upsertPreviewDraft = useCallback(
    (
      draftTournament: TournamentData,
      preferredDraftId?: string | null,
      studioDraftOverride?: CreateStudioDraft | null
    ): SavedPreviewDraft => {
      const nowIso = new Date().toISOString();
      const draftId =
        preferredDraftId ||
        activePreviewDraftIdRef.current ||
        `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const entry: SavedPreviewDraft = {
        draftId,
        name: draftTournament.name || 'Untitled Tournament Draft',
        updatedAt: nowIso,
        tournament: {
          ...draftTournament,
          id: 'setup-preview',
          lastUpdated: nowIso,
        },
        studioDraft:
          studioDraftOverride !== undefined ? studioDraftOverride : createStudioDraftRef.current,
      };
      const next = [entry, ...savedPreviewDraftsRef.current.filter((d) => d.draftId !== draftId)].slice(
        0,
        12
      );
      savedPreviewDraftsRef.current = next;
      setSavedPreviewDrafts(next);
      writePreviewDrafts(next);
      activePreviewDraftIdRef.current = draftId;
      setActivePreviewDraftId(draftId);
      writeActivePreviewDraftId(draftId);
      setPreviewLastSavedAt(nowIso);
      return entry;
    },
    []
  );

  const enterTournamentPreview = useCallback(
    (input: CreateTournamentInput, draft?: CreateStudioDraft) => {
      if (draft) {
        setCreateStudioDraft(draft);
      }
      const nowIso = new Date().toISOString();
      const overrides: Partial<TournamentData> = {
        id: 'setup-preview',
        name: input.name.trim() || 'Championship Tournament Preview',
        subtitle: input.subtitle?.trim() || 'Live Schedule, Standings & Brackets',
        classification: input.classification?.trim() || 'Varsity',
        gender: input.gender?.trim() || 'Open',
        year: input.year || new Date().getFullYear(),
        dates: input.dates?.trim() || 'Tournament Dates TBD',
        location: input.location?.trim() || 'Host City',
        mainVenue: input.mainVenue?.trim() || 'Main Athletics Complex',
        venues: input.venues && input.venues.length > 0 ? input.venues : [...DEFAULT_VENUES],
        theme: sanitizeTheme(input.theme || DEFAULT_TOURNAMENT_THEME),
        dayLabels: sanitizeDayLabels(input.dayLabels),
        tiebreakConfig: sanitizeTiebreakConfig(input.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG),
        rulesContent: sanitizeRulesContent(input.rulesContent || DEFAULT_RULES_CONTENT),
        logoUrl: (input.logoUrl || '').trim(),
        createdAt: nowIso,
        lastUpdated: nowIso,
      };
      const built = createTournamentFromConfig(
        input.structureConfig,
        { ...overrides, isSkeletonMode: true },
        undefined,
        false
      );
      built.id = 'setup-preview';
      built.logoUrl = (input.logoUrl || '').trim();
      const newDraftId = `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      setTournamentNotFound(false);
      setHomeView('design');
      setPreviewTournament(built);
      upsertPreviewDraft(built, newDraftId, draft);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [upsertPreviewDraft]
  );

  const saveCurrentPreviewDraft = useCallback((): SavedPreviewDraft | null => {
    const active = previewTournamentRef.current;
    if (!active) return null;
    return upsertPreviewDraft(active, activePreviewDraftIdRef.current);
  }, [upsertPreviewDraft]);

  const resumePreviewDraft = useCallback((draftId: string): boolean => {
    const found = savedPreviewDraftsRef.current.find((d) => d.draftId === draftId);
    if (!found) return false;
    const restored = sanitizeTournamentData(found.tournament, 'setup-preview');
    restored.id = 'setup-preview';
    if (found.studioDraft) {
      setCreateStudioDraft(found.studioDraft);
    }
    setTournamentNotFound(false);
    setActiveTournamentId(null);
    setHomeView('design');
    activePreviewDraftIdRef.current = found.draftId;
    setActivePreviewDraftId(found.draftId);
    writeActivePreviewDraftId(found.draftId);
    setPreviewTournament(restored);
    setPreviewLastSavedAt(found.updatedAt);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return true;
  }, []);

  const deletePreviewDraft = useCallback((draftId: string) => {
    const next = savedPreviewDraftsRef.current.filter((d) => d.draftId !== draftId);
    savedPreviewDraftsRef.current = next;
    setSavedPreviewDrafts(next);
    writePreviewDrafts(next);
    if (activePreviewDraftIdRef.current === draftId) {
      activePreviewDraftIdRef.current = null;
      setActivePreviewDraftId(null);
      writeActivePreviewDraftId(null);
      setPreviewTournament(null);
      setPreviewLastSavedAt(null);
    }
  }, []);

  const exitTournamentPreview = useCallback(
    (options?: { openBilling?: boolean }) => {
      if (previewTournamentRef.current) {
        upsertPreviewDraft(previewTournamentRef.current, activePreviewDraftIdRef.current);
      }
      setPreviewTournament(null);
      if (options?.openBilling) {
        setPreviewReturnToBilling(true);
      }
      setHomeView('design');
      if (typeof window !== 'undefined') {
        const nextUrl = buildAppRelativeUrl('view=design');
        if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
          window.history.pushState({ view: 'design' }, '', nextUrl);
        }
      }
    },
    [upsertPreviewDraft]
  );

  const clearPreviewReturnToBilling = useCallback(() => {
    setPreviewReturnToBilling(false);
  }, []);

  const getShareableUrl = useCallback(
    (tournamentId?: string) => {
      const idToUse = tournamentId || activeTournamentId || rawTournament.id;
      return getShareableTournamentUrl(idToUse);
    },
    [activeTournamentId, rawTournament.id]
  );

  const isPreviewMode = Boolean(previewTournament);
  const isPreviewModeRef = useRef<boolean>(false);
  isPreviewModeRef.current = isPreviewMode;

  // Hydrate cloud-logo pointers on active tournament (or return in-memory preview)
  const tournament = useMemo<TournamentData>(() => {
    const base = previewTournament || rawTournament;
    const brandPtr = parseCloudLogoPointer(base.logoUrl);
    const hasTeamPointers = base.teams.some((t) =>
      t.logoUrl?.startsWith(CLOUD_LOGO_PREFIX)
    );
    if (!brandPtr && !hasTeamPointers) return base;

    return {
      ...base,
      logoUrl: brandPtr ? cloudLogos[brandPtr.docId]?.url || '' : base.logoUrl,
      teams: base.teams.map((t) => {
        const ptr = parseCloudLogoPointer(t.logoUrl);
        if (!ptr) return t;
        return {
          ...t,
          logoUrl: cloudLogos[ptr.docId]?.url || '',
        };
      }),
    };
  }, [previewTournament, rawTournament, cloudLogos]);

  // Dynamic theme & title sync
  useEffect(() => {
    if (!activeTournamentId && !isPreviewMode) {
      applyThemeCssVariables(DEFAULT_TOURNAMENT_THEME);
      if (typeof document !== 'undefined') {
        document.title = `${siteDefaults.hubTitle || 'ScoreBox'} — Create, Manage & Share Live Tournaments`;
      }
      return;
    }
    applyThemeCssVariables(tournament.theme);
    if (typeof document !== 'undefined' && tournament.name) {
      document.title = isPreviewMode
        ? `${tournament.name} · Setup Preview`
        : `${tournament.name} · Live Scores & Standings`;
    }
  }, [activeTournamentId, isPreviewMode, tournament.theme, tournament.name, siteDefaults.hubTitle]);

  // Derived permissions for current signed-in user & current tournament
  const isAuthenticated = Boolean(authUser && authUser.emailVerified);
  const userEmail = isAuthenticated && authUser?.email ? authUser.email : null;
  const userEmailLower = userEmail ? userEmail.toLowerCase() : '';
  const convenorUid = isAuthenticated && authUser ? authUser.uid : null;
  const userDisplayName = isAuthenticated && authUser ? authUser.displayName : null;
  const userPhotoUrl = isAuthenticated && authUser ? authUser.photoURL : null;

  const isOwnerOfCurrent = useMemo(() => {
    if (!isAuthenticated || !authUser || !activeTournamentId) return false;
    if (rawTournament.ownerUid && rawTournament.ownerUid === authUser.uid) return true;
    if (rawTournament.ownerEmail && userEmailLower && rawTournament.ownerEmail.toLowerCase() === userEmailLower) {
      return true;
    }
    // Legacy primary convenor check for legacy flagship document
    if (
      activeTournamentId === LEGACY_TOURNAMENT_DOC_ID &&
      !rawTournament.ownerUid &&
      LEGACY_PRIMARY_EMAILS.includes(userEmailLower)
    ) {
      return true;
    }
    return false;
  }, [isAuthenticated, authUser, activeTournamentId, rawTournament.ownerUid, rawTournament.ownerEmail, userEmailLower]);

  const isCollaboratorOfCurrent = useMemo(() => {
    if (!isAuthenticated || !userEmailLower || !activeTournamentId) return false;
    if (rawTournament.collaboratorEmails?.includes(userEmailLower)) return true;
    if (
      activeTournamentId === LEGACY_TOURNAMENT_DOC_ID &&
      !rawTournament.ownerUid &&
      isLegacyDelegatedConvenor
    ) {
      return true;
    }
    return false;
  }, [
    isAuthenticated,
    userEmailLower,
    activeTournamentId,
    rawTournament.collaboratorEmails,
    rawTournament.ownerUid,
    isLegacyDelegatedConvenor,
  ]);

  const isAdmin = isPreviewMode ? true : isOwnerOfCurrent || isCollaboratorOfCurrent;
  const isPrimaryAdmin = isPreviewMode ? true : isOwnerOfCurrent;
  const isSuperAdmin = isAuthenticated && MAIN_SITE_ADMIN_EMAILS.includes(userEmailLower);

  const myLeague = useMemo<LeagueOrganization | null>(() => {
    if (!isAuthenticated || !userEmailLower) return null;
    if (myCreatorRecord?.leagueId) {
      const byCreatorLeague = leagues.find((l) => l.id === myCreatorRecord.leagueId);
      if (byCreatorLeague) return byCreatorLeague;
    }
    return leagues.find((l) => l.contactEmail.toLowerCase() === userEmailLower) || null;
  }, [isAuthenticated, userEmailLower, myCreatorRecord?.leagueId, leagues]);

  const licenseBlockReason = useMemo<string | null>(() => {
    if (!isAuthenticated || isSuperAdmin) return null;
    if (creatorAccessMode !== 'open' && !isSelfApprovedCreator) {
      return `Purchase an Individual Pass (${formatCurrencyCents(
        billingConfig.defaultIndividualTournamentFeeCents,
        billingConfig.currency
      )} per tournament, no organization license required), redeem an Org Licensing Code (${formatCurrencyCents(
        billingConfig.defaultPerTournamentFeeCents,
        billingConfig.currency
      )}), or apply for an Organization License.`;
    }
    if (!billingConfig.enforceLicensing) return null;

    if (myCreatorRecord?.unlimitedAccess) return null;

    const todayStr = new Date().toISOString().slice(0, 10);
    if (myLeague) {
      if (myLeague.licenseStatus !== 'active') {
        if ((myCreatorRecord?.tournamentCredits ?? 0) >= 1) return null;
        return `Your organization license (${myLeague.name}) is currently ${myLeague.licenseStatus}. Renew the annual license, use a licensing code, or purchase an Individual Pass.`;
      }
      if (myLeague.licenseExpiresAt && myLeague.licenseExpiresAt < todayStr) {
        if ((myCreatorRecord?.tournamentCredits ?? 0) >= 1) return null;
        return `${myLeague.name} annual license expired on ${myLeague.licenseExpiresAt}. Renew the annual license or pay per tournament.`;
      }
      if (myLeague.includesAllTournaments) {
        return null;
      }
      if ((myCreatorRecord?.tournamentCredits ?? 0) >= 1) return null;
      if (myLeague.billingModel === 'credits' && myLeague.tournamentCredits < 1) {
        const addonCents =
          myLeague.allAccessFeeCents ?? billingConfig.defaultAllAccessFeeCents;
        return `${myLeague.name} holds a Solo Organization License — each tournament requires paying the ${formatCurrencyCents(
          myLeague.perTournamentFeeCents,
          billingConfig.currency
        )} per-tournament fee (0 credits left). Buy tournament credits, enter a licensing code, or add All-Tournaments Access (+${formatCurrencyCents(
          addonCents,
          billingConfig.currency
        )}).`;
      }
      return null;
    }

    if ((myCreatorRecord?.tournamentCredits ?? 0) >= 1) return null;

    if (isSelfApprovedCreator) {
      return `You have 0 tournament credits remaining. Purchase an Individual Pass (${formatCurrencyCents(
        billingConfig.defaultIndividualTournamentFeeCents,
        billingConfig.currency
      )}) or enter an Org Licensing Code (${formatCurrencyCents(
        billingConfig.defaultPerTournamentFeeCents,
        billingConfig.currency
      )}) to create another tournament.`;
    }

    return `Purchase an Individual Pass (${formatCurrencyCents(
      billingConfig.defaultIndividualTournamentFeeCents,
      billingConfig.currency
    )}), or enter an Org Licensing Code (${formatCurrencyCents(
      billingConfig.defaultPerTournamentFeeCents,
      billingConfig.currency
    )}) to unlock tournament creation.`;
  }, [
    isAuthenticated,
    isSuperAdmin,
    creatorAccessMode,
    isSelfApprovedCreator,
    myCreatorRecord?.unlimitedAccess,
    myCreatorRecord?.tournamentCredits,
    billingConfig.enforceLicensing,
    billingConfig.defaultPerTournamentFeeCents,
    billingConfig.defaultIndividualTournamentFeeCents,
    billingConfig.defaultAllAccessFeeCents,
    billingConfig.currency,
    myLeague,
  ]);

  const canCreateTournament =
    isAuthenticated &&
    (isSuperAdmin ||
      ((creatorAccessMode === 'open' || isSelfApprovedCreator) && !licenseBlockReason));

  // Guard dedicated site-admin view: only brent.nevills@gmail.com may remain on it
  useEffect(() => {
    if (!authReady) return;
    if (homeView === 'site-admin' && !isSuperAdmin) {
      setHomeView('hub');
      if (typeof window !== 'undefined' && window.location.search.includes('view=site-admin')) {
        window.history.replaceState({}, '', buildAppRelativeUrl());
      }
    }
  }, [authReady, homeView, isSuperAdmin]);

  const isAdminRef = useRef<boolean>(false);
  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  // Co-convenor display list: uses per-tournament collaboratorEmails for new tournaments, or legacy /convenors for legacy doc
  const coConvenors = useMemo<CoConvenor[]>(() => {
    if (rawTournament.ownerUid || activeTournamentId !== LEGACY_TOURNAMENT_DOC_ID) {
      return (rawTournament.collaboratorEmails || []).map((email) => ({
        email,
        label: 'Co-Convenor',
        addedBy: rawTournament.ownerEmail || userEmailLower,
        addedAt: rawTournament.lastUpdated || '',
      }));
    }
    return legacyCoConvenors;
  }, [rawTournament.ownerUid, rawTournament.collaboratorEmails, rawTournament.ownerEmail, rawTournament.lastUpdated, activeTournamentId, legacyCoConvenors, userEmailLower]);

  // Track Firebase Auth Session (any verified Google user can sign in and create/manage tournaments)
  useEffect(() => {
    let active = true;
    const markReady = () => {
      if (active && isMountedRef.current) {
        setAuthReady(true);
      }
    };

    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        if (!active || !isMountedRef.current) return;
        if (user && user.emailVerified) {
          setAuthUser(user);
          setLoginError(null);
          setAuthPopupBlocked(false);
        } else {
          setAuthUser(null);
        }
        markReady();
      },
      () => {
        markReady();
      }
    );

    if (typeof auth.authStateReady === 'function') {
      auth.authStateReady().then(markReady).catch(markReady);
    }
    const readyTimer = window.setTimeout(markReady, 1500);

    getRedirectResult(auth)
      .then((result) => {
        if (!active || !isMountedRef.current || !result?.user) return;
        if (result.user.emailVerified) {
          setAuthUser(result.user);
          setLoginError(null);
          setAuthPopupBlocked(false);
        } else {
          setLoginError('Please use a Google account with a verified email address.');
          signOut(auth).catch(() => {});
        }
      })
      .catch((err: any) => {
        if (!active || !isMountedRef.current) return;
        const code = err?.code || '';
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        if (code === 'auth/unauthorized-domain') {
          setLoginError(
            `Google Sign-In is blocked for "${host}". Add "${host}" in Firebase Console (${FIREBASE_PROJECT_ID || 'your project'}) → Authentication → Settings → Authorized domains.`
          );
        } else if (code && code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
          setLoginError(err?.message || `Google sign-in failed (${code}). Please try again.`);
        }
      });

    return () => {
      active = false;
      window.clearTimeout(readyTimer);
      unsubscribe();
    };
  }, []);

  // Legacy convenor verification & list watcher ONLY when viewing the legacy doc
  useEffect(() => {
    if (!authReady || !isAuthenticated || !userEmailLower) {
      setIsLegacyDelegatedConvenor(false);
      setLegacyCoConvenors([]);
      return;
    }

    if (LEGACY_PRIMARY_EMAILS.includes(userEmailLower)) {
      if (activeTournamentId !== LEGACY_TOURNAMENT_DOC_ID) return;
      const q = query(
        collection(db, 'convenors'),
        where('addedBy', 'in', [
          MAIN_SITE_ADMIN_EMAIL,
          'brent.nevills@sccdsb.net',
          'brentnevills@gmail.com',
        ])
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          const list = snap.docs.map((d) => {
            const data = d.data() as CoConvenor;
            return {
              email: data.email || d.id,
              label: data.label || '',
              addedBy: data.addedBy || MAIN_SITE_ADMIN_EMAIL,
              addedAt: data.addedAt || '',
            };
          });
          list.sort((a, b) => a.email.localeCompare(b.email));
          setLegacyCoConvenors(list);
        },
        () => {}
      );
      return () => unsub();
    } else if (activeTournamentId === LEGACY_TOURNAMENT_DOC_ID) {
      const selfRef = doc(db, 'convenors', userEmailLower);
      const unsub = onSnapshot(
        selfRef,
        (snap) => {
          setIsLegacyDelegatedConvenor(snap.exists());
        },
        () => setIsLegacyDelegatedConvenor(false)
      );
      return () => unsub();
    }
  }, [authReady, isAuthenticated, userEmailLower, activeTournamentId]);

  // Global creator access & platform site defaults listeners
  useEffect(() => {
    const accessRef = doc(db, 'app_settings', 'creator_access');
    const unsubAccess = onSnapshot(
      accessRef,
      (snap) => {
        if (!isMountedRef.current) return;
        if (snap.exists()) {
          const data = snap.data() as { mode?: string };
          setCreatorAccessModeState(data.mode === 'open' ? 'open' : 'allowlist');
        } else {
          setCreatorAccessModeState('allowlist');
        }
      },
      () => {
        if (isMountedRef.current) {
          setCreatorAccessModeState('allowlist');
        }
      }
    );

    const defaultsRef = doc(db, 'app_settings', 'site_defaults');
    const unsubDefaults = onSnapshot(
      defaultsRef,
      (snap) => {
        if (!isMountedRef.current) return;
        if (snap.exists()) {
          const d = snap.data() as Partial<SiteDefaultsSettings>;
          const fmt = VALID_FORMATS.includes(d.defaultFormat as TournamentFormat) &&
            d.defaultFormat !== ('20-team' as TournamentFormatMode) &&
            d.defaultFormat !== ('16-team' as TournamentFormatMode)
            ? (d.defaultFormat as TournamentFormatMode)
            : DEFAULT_SITE_DEFAULTS.defaultFormat;
          const rawHubTitle = (d.hubTitle || '').trim();
          setSiteDefaults({
            hubTitle:
              !rawHubTitle || rawHubTitle === 'Tournament Hub'
                ? DEFAULT_SITE_DEFAULTS.hubTitle
                : rawHubTitle.slice(0, 80),
            defaultSubtitle:
              typeof d.defaultSubtitle === 'string'
                ? d.defaultSubtitle.slice(0, 160)
                : DEFAULT_SITE_DEFAULTS.defaultSubtitle,
            defaultFormat: fmt,
            defaultPoolBestOf: d.defaultPoolBestOf === 5 ? 5 : 3,
            defaultPlayoffBestOf: d.defaultPlayoffBestOf === 3 ? 3 : 5,
            defaultThemePresetId:
              typeof d.defaultThemePresetId === 'string' && d.defaultThemePresetId
                ? d.defaultThemePresetId.slice(0, 60)
                : DEFAULT_SITE_DEFAULTS.defaultThemePresetId,
            accessContactNote:
              typeof d.accessContactNote === 'string'
                ? d.accessContactNote.slice(0, 240)
                : DEFAULT_SITE_DEFAULTS.accessContactNote,
            updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
          });
        } else {
          setSiteDefaults(DEFAULT_SITE_DEFAULTS);
        }
      },
      () => {
        if (isMountedRef.current) {
          setSiteDefaults(DEFAULT_SITE_DEFAULTS);
        }
      }
    );

    const billingRef = doc(db, 'app_settings', 'billing_config');
    const unsubBilling = onSnapshot(
      billingRef,
      (snap) => {
        if (!isMountedRef.current) return;
        if (snap.exists()) {
          const b = snap.data() as Partial<BillingConfigSettings>;
          setBillingConfig({
            defaultAnnualFeeCents:
              typeof b.defaultAnnualFeeCents === 'number' && b.defaultAnnualFeeCents >= 0
                ? b.defaultAnnualFeeCents
                : DEFAULT_BILLING_CONFIG.defaultAnnualFeeCents,
            defaultAllAccessFeeCents:
              typeof b.defaultAllAccessFeeCents === 'number' && b.defaultAllAccessFeeCents >= 0
                ? b.defaultAllAccessFeeCents
                : DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents,
            defaultPerTournamentFeeCents:
              typeof b.defaultPerTournamentFeeCents === 'number' &&
              b.defaultPerTournamentFeeCents >= 0
                ? b.defaultPerTournamentFeeCents
                : DEFAULT_BILLING_CONFIG.defaultPerTournamentFeeCents,
            defaultIndividualTournamentFeeCents:
              typeof b.defaultIndividualTournamentFeeCents === 'number' &&
              b.defaultIndividualTournamentFeeCents >= 0
                ? b.defaultIndividualTournamentFeeCents
                : DEFAULT_BILLING_CONFIG.defaultIndividualTournamentFeeCents,
            currency: b.currency === 'USD' ? 'USD' : 'CAD',
            enforceLicensing:
              typeof b.enforceLicensing === 'boolean'
                ? b.enforceLicensing
                : DEFAULT_BILLING_CONFIG.enforceLicensing,
            allowPayAsYouGoInvoicing:
              typeof b.allowPayAsYouGoInvoicing === 'boolean'
                ? b.allowPayAsYouGoInvoicing
                : true,
            paymentInstructions:
              typeof b.paymentInstructions === 'string'
                ? /school\s*board\s*po|wabash\s*line|n0p\s*2k0/i.test(b.paymentInstructions)
                  ? DEFAULT_BILLING_CONFIG.paymentInstructions
                  : b.paymentInstructions
                      .replace(/payable to Tournament Hub/g, 'payable to ScoreBox')
                      .slice(0, 500)
                : DEFAULT_BILLING_CONFIG.paymentInstructions,
            updatedAt: typeof b.updatedAt === 'string' ? b.updatedAt : '',
          });
        } else {
          setBillingConfig(DEFAULT_BILLING_CONFIG);
        }
      },
      () => {
        if (isMountedRef.current) {
          setBillingConfig(DEFAULT_BILLING_CONFIG);
        }
      }
    );

    return () => {
      unsubAccess();
      unsubDefaults();
      unsubBilling();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !isAuthenticated || !userEmailLower) {
      setApprovedCreators([]);
      setIsSelfApprovedCreator(false);
      setMyCreatorRecord(null);
      setCreatorControlError(null);
      return;
    }

    if (isSuperAdmin) {
      setIsSelfApprovedCreator(true);
      const q = query(collection(db, 'tournament_creators'));
      const unsub = onSnapshot(
        q,
        (snap) => {
          if (!isMountedRef.current) return;
          const list = snap.docs.map((d) => {
            const data = d.data() as ApprovedCreator;
            return {
              email: (data.email || d.id).toLowerCase(),
              label: data.label || '',
              leagueId: data.leagueId || '',
              leagueName: data.leagueName || '',
              role: data.role === 'league_admin' ? ('league_admin' as const) : ('organizer' as const),
              licenseCode: data.licenseCode || '',
              paidUnlock: Boolean(data.paidUnlock),
              unlockedAt: data.unlockedAt || '',
              tournamentCredits:
                typeof data.tournamentCredits === 'number' ? data.tournamentCredits : 0,
              tournamentsCreatedCount:
                typeof data.tournamentsCreatedCount === 'number' ? data.tournamentsCreatedCount : 0,
              unlimitedAccess: Boolean(data.unlimitedAccess),
              addedBy: data.addedBy || userEmailLower,
              addedAt: data.addedAt || '',
              updatedAt: data.updatedAt || '',
            };
          });
          list.sort((a, b) => a.email.localeCompare(b.email));
          setApprovedCreators(list);
          setMyCreatorRecord(null);
          setCreatorControlError(null);
        },
        (err) => {
          console.warn('Creator allowlist listener notice:', err);
          if (isMountedRef.current) {
            setCreatorControlError(
              'Deploy the updated firestore.rules in Firebase Console to enable live Creator Allowlist management.'
            );
          }
        }
      );
      return () => unsub();
    } else {
      setApprovedCreators([]);
      const selfRef = doc(db, 'tournament_creators', userEmailLower);
      const unsub = onSnapshot(
        selfRef,
        (snap) => {
          if (!isMountedRef.current) return;
          if (snap.exists()) {
            const data = snap.data() as ApprovedCreator;
            setIsSelfApprovedCreator(true);
            setMyCreatorRecord({
              email: (data.email || snap.id).toLowerCase(),
              label: data.label || '',
              leagueId: data.leagueId || '',
              leagueName: data.leagueName || '',
              role: data.role === 'league_admin' ? 'league_admin' : 'organizer',
              licenseCode: data.licenseCode || '',
              paidUnlock: Boolean(data.paidUnlock),
              unlockedAt: data.unlockedAt || '',
              tournamentCredits:
                typeof data.tournamentCredits === 'number' ? data.tournamentCredits : 0,
              tournamentsCreatedCount:
                typeof data.tournamentsCreatedCount === 'number' ? data.tournamentsCreatedCount : 0,
              unlimitedAccess: Boolean(data.unlimitedAccess),
              addedBy: data.addedBy || '',
              addedAt: data.addedAt || '',
              updatedAt: data.updatedAt || '',
            });
          } else {
            setIsSelfApprovedCreator(false);
            setMyCreatorRecord(null);
          }
        },
        () => {
          if (isMountedRef.current) {
            setIsSelfApprovedCreator(false);
            setMyCreatorRecord(null);
          }
        }
      );
      return () => unsub();
    }
  }, [authReady, isAuthenticated, userEmailLower, isSuperAdmin]);

  // Leagues, Licensing Codes, Billing Ledger, and Billing Requests listeners
  useEffect(() => {
    if (!authReady || !isAuthenticated || !authUser || !userEmailLower) {
      setLeagues([]);
      setLicenseCodes([]);
      setBillingLedger([]);
      setBillingRequests([]);
      setBillingControlError(null);
      return;
    }

    if (isSuperAdmin) {
      const unsubCodes = onSnapshot(
        query(collection(db, 'license_codes')),
        (snap) => {
          if (!isMountedRef.current) return;
          const list = snap.docs
            .map((d) => d.data() as LicenseCode)
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setLicenseCodes(list);
        },
        () => {}
      );

      const unsubLeagues = onSnapshot(
        query(collection(db, 'leagues')),
        (snap) => {
          if (!isMountedRef.current) return;
          const list = snap.docs
            .map((d) => d.data() as LeagueOrganization)
            .sort((a, b) => a.name.localeCompare(b.name));
          setLeagues(list);
          setBillingControlError(null);
        },
        (err) => {
          console.warn('Leagues listener notice:', err);
          if (isMountedRef.current) {
            setBillingControlError(
              'Deploy the updated firestore.rules in Firebase Console to enable live League & Fee Billing.'
            );
          }
        }
      );

      const unsubLedger = onSnapshot(
        query(collection(db, 'billing_ledger')),
        (snap) => {
          if (!isMountedRef.current) return;
          const list = snap.docs
            .map((d) => d.data() as BillingLedgerEntry)
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setBillingLedger(list);
        },
        () => {}
      );

      const unsubRequests = onSnapshot(
        query(collection(db, 'billing_requests')),
        (snap) => {
          if (!isMountedRef.current) return;
          const list = snap.docs
            .map((d) => d.data() as BillingRequest)
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setBillingRequests(list);
        },
        () => {}
      );

      return () => {
        unsubCodes();
        unsubLeagues();
        unsubLedger();
        unsubRequests();
      };
    } else {
      setLicenseCodes([]);
      let unsubLeague: () => void = () => {};
      if (myCreatorRecord?.leagueId) {
        unsubLeague = onSnapshot(
          doc(db, 'leagues', myCreatorRecord.leagueId),
          (snap) => {
            if (!isMountedRef.current) return;
            setLeagues(snap.exists() ? [snap.data() as LeagueOrganization] : []);
          },
          () => {
            if (isMountedRef.current) setLeagues([]);
          }
        );
      } else {
        unsubLeague = onSnapshot(
          query(collection(db, 'leagues'), where('contactEmail', '==', userEmailLower)),
          (snap) => {
            if (!isMountedRef.current) return;
            setLeagues(snap.docs.map((d) => d.data() as LeagueOrganization));
          },
          () => {
            if (isMountedRef.current) setLeagues([]);
          }
        );
      }

      const unsubLedger = onSnapshot(
        query(collection(db, 'billing_ledger'), where('creatorEmail', '==', userEmailLower)),
        (snap) => {
          if (!isMountedRef.current) return;
          const list = snap.docs
            .map((d) => d.data() as BillingLedgerEntry)
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setBillingLedger(list);
        },
        () => {}
      );

      const unsubRequests = onSnapshot(
        query(collection(db, 'billing_requests'), where('requesterUid', '==', authUser.uid)),
        (snap) => {
          if (!isMountedRef.current) return;
          const list = snap.docs
            .map((d) => d.data() as BillingRequest)
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setBillingRequests(list);
        },
        () => {}
      );

      return () => {
        unsubLeague();
        unsubLedger();
        unsubRequests();
      };
    }
  }, [authReady, isAuthenticated, authUser, userEmailLower, isSuperAdmin, myCreatorRecord?.leagueId]);

  // Main Site Admin oversight list of all hosted tournaments (active only on Site Admin Settings page)
  useEffect(() => {
    if (!authReady || !isSuperAdmin || activeTournamentId || homeView !== 'site-admin') {
      if (!isSuperAdmin) {
        setAllSiteTournaments([]);
        setAllSiteTournamentsError(null);
      }
      setAllSiteTournamentsLoading(false);
      return;
    }

    setAllSiteTournamentsLoading(true);
    setAllSiteTournamentsError(null);

    const allQ = query(collection(db, 'tournaments'));
    const unsub = onSnapshot(
      allQ,
      (snap) => {
        if (!isMountedRef.current) return;
        const list = snap.docs
          .map((d) => toTournamentSummary(sanitizeTournamentData(d.data() as Record<string, any>, d.id)))
          .sort((a, b) => (b.lastUpdated || '').localeCompare(a.lastUpdated || ''));
        setAllSiteTournaments(list);
        setAllSiteTournamentsLoading(false);
        setAllSiteTournamentsError(null);
      },
      (err) => {
        if (!isMountedRef.current) return;
        console.warn('Site admin tournaments oversight error:', err);
        setAllSiteTournamentsLoading(false);
        setAllSiteTournamentsError(
          'Deploy the updated firestore.rules in Firebase Console to enable site-wide tournament listing.'
        );
      }
    );

    return () => unsub();
  }, [authReady, isSuperAdmin, activeTournamentId, homeView]);

  // Subscribe to all tournaments owned by or shared with the signed-in user
  useEffect(() => {
    if (!authReady || !isAuthenticated || !authUser || !userEmailLower) {
      setOwnedTournaments([]);
      setSharedTournaments([]);
      setLegacyTournaments([]);
      setMyTournamentsLoading(false);
      setMyTournamentsError(null);
      return;
    }

    setMyTournamentsLoading(true);
    setMyTournamentsError(null);

    const ownedQ = query(collection(db, 'tournaments'), where('ownerUid', '==', authUser.uid));
    const sharedQ = query(
      collection(db, 'tournaments'),
      where('collaboratorEmails', 'array-contains', userEmailLower)
    );

    const unsubOwned = onSnapshot(
      ownedQ,
      (snap) => {
        const list = snap.docs.map((d) =>
          toTournamentSummary(sanitizeTournamentData(d.data() as Record<string, any>, d.id))
        );
        setOwnedTournaments(list);
        setMyTournamentsLoading(false);
        setIsCloudConnected(true);
        setCloudStatus('connected');
      },
      (err) => {
        console.warn('Owned tournaments query notice:', err);
        setMyTournamentsLoading(false);
        if (isQuotaExceededError(err)) {
          setMyTournamentsError(
            'Cloud database daily quota reached. Showing locally cached tournaments.'
          );
        } else {
          setMyTournamentsError(
            'Unable to sync cloud tournament list. Make sure the latest Firestore rules are deployed.'
          );
        }
      }
    );

    const unsubShared = onSnapshot(
      sharedQ,
      (snap) => {
        const list = snap.docs.map((d) =>
          toTournamentSummary(sanitizeTournamentData(d.data() as Record<string, any>, d.id))
        );
        setSharedTournaments(list);
      },
      (err) => {
        console.warn('Shared tournaments query notice:', err);
      }
    );

    // Also surface legacy tournament if signed in as legacy primary convenor
    if (LEGACY_PRIMARY_EMAILS.includes(userEmailLower)) {
      getDoc(doc(db, 'tournaments', LEGACY_TOURNAMENT_DOC_ID))
        .then((snap) => {
          if (snap.exists() && isMountedRef.current) {
            setLegacyTournaments([
              toTournamentSummary(
                sanitizeTournamentData(snap.data() as Record<string, any>, snap.id)
              ),
            ]);
          }
        })
        .catch(() => {});
    }

    return () => {
      unsubOwned();
      unsubShared();
    };
  }, [authReady, isAuthenticated, authUser, userEmailLower]);

  // Combine owned, shared, legacy, and any locally created cached summaries
  const myTournaments = useMemo<TournamentSummary[]>(() => {
    const map = new Map<string, TournamentSummary>();
    const uid = authUser?.uid || '';
    if (uid) {
      readLocalSummaryCache(uid).forEach((s) => map.set(s.id, s));
    }
    legacyTournaments.forEach((s) => map.set(s.id, s));
    sharedTournaments.forEach((s) => map.set(s.id, s));
    ownedTournaments.forEach((s) => map.set(s.id, s));

    // Hydrate brand logos from cloudLogos cache if present
    const hydrated = Array.from(map.values()).map((s) => {
      const ptr = parseCloudLogoPointer(s.logoUrl);
      if (ptr && cloudLogos[ptr.docId]?.url) {
        return { ...s, logoUrl: cloudLogos[ptr.docId].url };
      }
      return s;
    });

    hydrated.sort(
      (a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime()
    );
    return hydrated;
  }, [ownedTournaments, sharedTournaments, legacyTournaments, authUser?.uid, cloudLogos, localCacheRev]);

  // Fetch referenced /team_logos/{logoId} documents whenever pointers appear on active tournament or dashboard
  useEffect(() => {
    const toFetch: Array<{ docId: string; version: string }> = [];

    const checkPointer = (url?: string) => {
      const ptr = parseCloudLogoPointer(url);
      if (!ptr) return;
      const cached = cloudLogosRef.current[ptr.docId];
      if (cached && cached.version === ptr.version) return;
      if (fetchingLogosRef.current[ptr.docId] === ptr.version && cached) return;
      if (fetchingLogosRef.current[ptr.docId] === `${ptr.version}__pending`) return;
      toFetch.push(ptr);
    };

    checkPointer(rawTournament.logoUrl);
    for (const team of rawTournament.teams) {
      checkPointer(team.logoUrl);
    }
    for (const s of [...ownedTournaments, ...sharedTournaments, ...legacyTournaments]) {
      checkPointer(s.logoUrl);
    }

    if (toFetch.length === 0) return;

    toFetch.forEach(({ docId, version }) => {
      fetchingLogosRef.current[docId] = `${version}__pending`;
      getDoc(doc(db, 'team_logos', docId))
        .then((snap) => {
          if (!isMountedRef.current) return;
          fetchingLogosRef.current[docId] = version;
          if (snap.exists()) {
            const data = snap.data() as { logoUrl?: string };
            if (typeof data.logoUrl === 'string' && data.logoUrl) {
              setCloudLogos((prev) => {
                const updated = {
                  ...prev,
                  [docId]: { url: data.logoUrl!, version },
                };
                writeCachedCloudLogos(updated);
                return updated;
              });
            }
          }
        })
        .catch((err) => {
          delete fetchingLogosRef.current[docId];
          if (!isMountedRef.current) return;
          if (isQuotaExceededError(err)) {
            setIsCloudConnected(false);
            setCloudStatus('quota_exceeded');
            setCloudError(
              'Cloud daily read quota reached (resets tomorrow). Uploaded logos cannot load from cloud until quota resets.'
            );
          }
        });
    });
  }, [rawTournament.logoUrl, rawTournament.teams, ownedTournaments, sharedTournaments, legacyTournaments]);

  // Real-time multi-device cloud synchronization for the active tournament (?t=<id>)
  useEffect(() => {
    if (!activeTournamentId) {
      setIsLoading(false);
      setTournamentNotFound(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setTournamentNotFound(false);
    lastAutoAdvanceSigRef.current = '';

    const tournamentRef = doc(db, 'tournaments', activeTournamentId);

    const unsubscribe = onSnapshot(
      tournamentRef,
      async (snapshot) => {
        if (!isMounted) return;
        setIsCloudConnected(true);
        setCloudStatus('connected');
        setCloudError(null);

        if (snapshot.exists()) {
          const rawCloud = snapshot.data() as Record<string, any>;
          const cloudData = sanitizeTournamentData(rawCloud, activeTournamentId);
          setRawTournament(cloudData);
          writeCachedTournament(activeTournamentId, cloudData);
          setTournamentNotFound(false);
          setIsLoading(false);
        } else {
          // Check local Express fallback for dev environments before reporting not found
          try {
            const endpoint =
              activeTournamentId === LEGACY_TOURNAMENT_DOC_ID
                ? '/api/tournament'
                : `/api/tournaments/${encodeURIComponent(activeTournamentId)}`;
            const resp = await fetch(endpoint);
            if (resp.ok) {
              const json = await resp.json();
              if (json && Array.isArray(json.teams) && Array.isArray(json.matches)) {
                const localDoc = sanitizeTournamentData(json, activeTournamentId);
                if (isMounted) {
                  setRawTournament(localDoc);
                  setTournamentNotFound(false);
                  setIsLoading(false);
                }
                return;
              }
            }
          } catch {}

          const cached = readCachedTournament(activeTournamentId);
          if (cached) {
            setRawTournament(cached);
            setTournamentNotFound(false);
            setIsLoading(false);
            return;
          }

          setTournamentNotFound(true);
          setIsLoading(false);
        }
      },
      async (error) => {
        console.warn('Firestore snapshot listener notice:', error);
        if (!isMounted) return;
        setIsCloudConnected(false);

        // Try local Express fallback
        try {
          const endpoint =
            activeTournamentId === LEGACY_TOURNAMENT_DOC_ID
              ? '/api/tournament'
              : `/api/tournaments/${encodeURIComponent(activeTournamentId)}`;
          const resp = await fetch(endpoint);
          if (resp.ok) {
            const json = await resp.json();
            if (json && Array.isArray(json.teams) && Array.isArray(json.matches)) {
              const localDoc = sanitizeTournamentData(json, activeTournamentId);
              if (isMounted) {
                setRawTournament(localDoc);
                setTournamentNotFound(false);
              }
            }
          }
        } catch {}

        setIsLoading(false);
        if (isQuotaExceededError(error)) {
          setCloudStatus('quota_exceeded');
          setCloudError('Cloud daily read quota reached (resets tomorrow). Showing saved local data.');
        } else {
          setCloudStatus('error');
          setCloudError(error?.message || 'Unable to reach cloud database.');
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [activeTournamentId]);

  // Save changes to Firestore and local cache, OR to local preview draft when in Preview Mode
  const saveTournament = async (
    newTournament: TournamentData,
    options?: { allowLogoClearForTeamIds?: string[]; allowBrandLogoClear?: boolean }
  ) => {
    if (isPreviewModeRef.current) {
      const sanitizedPreview = sanitizeTournamentData(newTournament, 'setup-preview');
      sanitizedPreview.id = 'setup-preview';
      sanitizedPreview.lastUpdated = new Date().toISOString();
      sanitizedPreview.isSkeletonMode = sanitizedPreview.teams.every((t) => !t.isQualified);
      setPreviewTournament(sanitizedPreview);
      upsertPreviewDraft(sanitizedPreview, activePreviewDraftIdRef.current);
      return;
    }
    const targetId = newTournament.id || activeTournamentId;
    if (!targetId) {
      throw new Error('No active tournament selected to save.');
    }

    if (!auth.currentUser || !auth.currentUser.emailVerified || !isAdminRef.current) {
      handleFirestoreError(
        new Error('Authorized Google sign-in is required to edit this tournament.'),
        OperationType.WRITE,
        `tournaments/${targetId}`
      );
    }

    const sanitizedHydrated = sanitizeTournamentData(newTournament, targetId);
    const nowIso = new Date().toISOString();
    const versionStamp = String(Date.now());
    sanitizedHydrated.id = targetId;
    sanitizedHydrated.lastUpdated = nowIso;

    // Preserve ownership fields cleanly
    if (rawTournamentRef.current.ownerUid && !sanitizedHydrated.ownerUid) {
      sanitizedHydrated.ownerUid = rawTournamentRef.current.ownerUid;
    }
    if (rawTournamentRef.current.ownerEmail && !sanitizedHydrated.ownerEmail) {
      sanitizedHydrated.ownerEmail = rawTournamentRef.current.ownerEmail;
    }
    if (rawTournamentRef.current.createdAt && !sanitizedHydrated.createdAt) {
      sanitizedHydrated.createdAt = rawTournamentRef.current.createdAt;
    }

    const isLegacyRoot =
      targetId === LEGACY_TOURNAMENT_DOC_ID && !sanitizedHydrated.ownerUid;

    const nextCloudLogos: Record<string, { url: string; version: string }> = {
      ...cloudLogosRef.current,
    };
    const logoWritePromises: Promise<void>[] = [];
    const logoDeleteIds: string[] = [];

    const brandDocId = isLegacyRoot
      ? TOURNAMENT_BRAND_LOGO_ID
      : sanitizeLogoDocId(targetId, 'brand', false);

    // Offload tournament brand logo if data URI
    let payloadBrandLogoUrl = (sanitizedHydrated.logoUrl || '').trim();
    const prevBrandPtr = parseCloudLogoPointer(rawTournamentRef.current.logoUrl);

    if (payloadBrandLogoUrl.startsWith('data:image/')) {
      const cachedBrand = nextCloudLogos[brandDocId];
      if (
        cachedBrand &&
        cachedBrand.url === payloadBrandLogoUrl &&
        prevBrandPtr &&
        prevBrandPtr.docId === brandDocId
      ) {
        payloadBrandLogoUrl = rawTournamentRef.current.logoUrl!;
      } else {
        const compactBrand = await shrinkLegacyLogoIfNeeded(payloadBrandLogoUrl, 320_000);
        if (compactBrand.length > 440_000) {
          handleFirestoreError(
            new Error('Tournament logo exceeds the 440 KB cloud limit. Please choose a smaller image.'),
            OperationType.WRITE,
            `team_logos/${brandDocId}`
          );
        }
        nextCloudLogos[brandDocId] = { url: compactBrand, version: versionStamp };
        const logoPayload: Record<string, string> = {
          teamId: isLegacyRoot ? TOURNAMENT_BRAND_LOGO_ID : 'brand',
          logoUrl: compactBrand,
          updatedAt: nowIso,
        };
        if (!isLegacyRoot) {
          logoPayload.tournamentId = targetId;
        }
        logoWritePromises.push(
          setDoc(doc(db, 'team_logos', brandDocId), logoPayload).catch((err) => {
            handleFirestoreError(err, OperationType.WRITE, `team_logos/${brandDocId}`);
          })
        );
        payloadBrandLogoUrl = `${CLOUD_LOGO_PREFIX}${brandDocId}?v=${versionStamp}`;
      }
    } else if (payloadBrandLogoUrl.startsWith(CLOUD_LOGO_PREFIX)) {
      // keep existing pointer
    } else if (
      !payloadBrandLogoUrl &&
      prevBrandPtr &&
      !nextCloudLogos[prevBrandPtr.docId]?.url &&
      !options?.allowBrandLogoClear
    ) {
      payloadBrandLogoUrl = rawTournamentRef.current.logoUrl!;
    } else if (
      nextCloudLogos[brandDocId] ||
      (prevBrandPtr && prevBrandPtr.docId === brandDocId)
    ) {
      delete nextCloudLogos[brandDocId];
      logoDeleteIds.push(brandDocId);
    }

    // Offload per-team data:image logos
    const payloadTeams: Team[] = await Promise.all(
      sanitizedHydrated.teams.map(async (team) => {
        const docId = sanitizeLogoDocId(targetId, team.id || `seed_${team.seed}`, isLegacyRoot);
        const logoVal = (team.logoUrl || '').trim();
        const prevRawTeam = rawTournamentRef.current.teams.find((rt) => rt.id === team.id);
        const prevPtr = parseCloudLogoPointer(prevRawTeam?.logoUrl);
        const canClearUnloaded = Boolean(options?.allowLogoClearForTeamIds?.includes(team.id));

        if (logoVal.startsWith('data:image/')) {
          const cached = nextCloudLogos[docId];
          if (cached && cached.url === logoVal && prevPtr && prevPtr.docId === docId) {
            return {
              ...team,
              logoUrl: prevRawTeam!.logoUrl!,
            };
          }

          const compactUrl = await shrinkLegacyLogoIfNeeded(logoVal, 320_000);
          if (compactUrl.length > 440_000) {
            handleFirestoreError(
              new Error(
                `Logo for ${team.schoolName || team.name} exceeds the 440 KB cloud logo limit. Please upload a smaller image or use a web URL.`
              ),
              OperationType.WRITE,
              `team_logos/${docId}`
            );
          }

          nextCloudLogos[docId] = { url: compactUrl, version: versionStamp };
          const teamLogoPayload: Record<string, string> = {
            teamId: (team.id || `seed_${team.seed}`).slice(0, 100),
            logoUrl: compactUrl,
            updatedAt: nowIso,
          };
          if (!isLegacyRoot) {
            teamLogoPayload.tournamentId = targetId;
          }
          logoWritePromises.push(
            setDoc(doc(db, 'team_logos', docId), teamLogoPayload).catch((err) => {
              handleFirestoreError(err, OperationType.WRITE, `team_logos/${docId}`);
            })
          );

          return {
            ...team,
            logoUrl: `${CLOUD_LOGO_PREFIX}${docId}?v=${versionStamp}`,
          };
        }

        if (logoVal.startsWith(CLOUD_LOGO_PREFIX)) {
          return { ...team, logoUrl: logoVal };
        }

        if (!logoVal && prevPtr && !nextCloudLogos[prevPtr.docId]?.url && !canClearUnloaded) {
          return { ...team, logoUrl: prevRawTeam!.logoUrl! };
        }

        if (nextCloudLogos[docId] || (prevPtr && prevPtr.docId === docId)) {
          delete nextCloudLogos[docId];
          logoDeleteIds.push(docId);
        }

        return { ...team, logoUrl: logoVal };
      })
    );

    if (logoWritePromises.length > 0) {
      await Promise.all(logoWritePromises);
    }

    if (logoDeleteIds.length > 0) {
      Promise.all(
        logoDeleteIds.map((docId) => deleteDoc(doc(db, 'team_logos', docId)).catch(() => {}))
      ).catch(() => {});
    }

    const rawToSave: TournamentData = {
      ...sanitizedHydrated,
      logoUrl: payloadBrandLogoUrl,
      teams: payloadTeams,
    };

    const cleanPayload = JSON.parse(JSON.stringify(rawToSave));
    const serialized = JSON.stringify(cleanPayload);
    const payloadBytes = typeof Blob !== 'undefined' ? new Blob([serialized]).size : serialized.length;
    if (payloadBytes > 920_000) {
      handleFirestoreError(
        new Error(
          `Tournament data is ${Math.round(payloadBytes / 1024)} KB, which exceeds the safe cloud document threshold. Reduce match/team count or externalize logos.`
        ),
        OperationType.WRITE,
        `tournaments/${targetId}`
      );
    }

    const tournamentRef = doc(db, 'tournaments', targetId);
    try {
      await setDoc(tournamentRef, cleanPayload);
      setIsCloudConnected(true);
      setCloudStatus('connected');
      setCloudError(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tournaments/${targetId}`);
    }

    cloudLogosRef.current = nextCloudLogos;
    setCloudLogos(nextCloudLogos);
    writeCachedCloudLogos(nextCloudLogos);
    setRawTournament(rawToSave);
    writeCachedTournament(targetId, rawToSave);

    if (auth.currentUser?.uid) {
      const prevCache = readLocalSummaryCache(auth.currentUser.uid);
      const summary = toTournamentSummary({ ...rawToSave, logoUrl: sanitizedHydrated.logoUrl });
      const updatedCache = [summary, ...prevCache.filter((item) => item.id !== targetId)];
      writeLocalSummaryCache(auth.currentUser.uid, updatedCache);
    }

    try {
      const apiPath =
        targetId === LEGACY_TOURNAMENT_DOC_ID
          ? '/api/tournament'
          : `/api/tournaments/${encodeURIComponent(targetId)}`;
      await fetch(apiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
      });
    } catch {}
  };

  // Shared helper to persist either a freshly designed tournament OR an edited local preview draft
  const persistNewTournamentToCloud = async (
    sourceTournament: TournamentData,
    options?: { consumeDraftId?: string | null }
  ): Promise<TournamentData> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || !currentUser.email) {
      throw new Error('Please sign in with Google before uploading or creating a tournament.');
    }

    const newId = generateTournamentSlugId(sourceTournament.name || 'tournament');
    const nowIso = new Date().toISOString();
    const versionStamp = String(Date.now());
    const ownerEmailLower = currentUser.email.toLowerCase();

    // Enforce creator access control, organizer credits, & league licensing before uploading
    const callerIsSuperAdmin = MAIN_SITE_ADMIN_EMAILS.includes(ownerEmailLower);
    let resolvedCreatorLeagueId = myCreatorRecord?.leagueId || myLeague?.id || '';
    let activeLeagueForBilling: LeagueOrganization | null = myLeague;
    let latestCreatorRecord: ApprovedCreator | null = myCreatorRecord;

    if (!callerIsSuperAdmin) {
      let openAccess = creatorAccessMode === 'open';
      let approvedSelf = isSelfApprovedCreator;
      try {
        const [accessSnap, selfSnap, billingSnap] = await Promise.all([
          getDoc(doc(db, 'app_settings', 'creator_access')).catch(() => null),
          getDoc(doc(db, 'tournament_creators', ownerEmailLower)).catch(() => null),
          getDoc(doc(db, 'app_settings', 'billing_config')).catch(() => null),
        ]);
        if (accessSnap?.exists() && (accessSnap.data() as { mode?: string })?.mode === 'open') {
          openAccess = true;
        }
        if (selfSnap?.exists()) {
          approvedSelf = true;
          latestCreatorRecord = selfSnap.data() as ApprovedCreator;
          if (latestCreatorRecord.leagueId) {
            resolvedCreatorLeagueId = latestCreatorRecord.leagueId;
          }
        }
        if (!openAccess && !approvedSelf) {
          throw new Error(
            siteDefaults.accessContactNote ||
              `Enter a valid licensing code and pay the organizer fee to unlock tournament creation, or contact ${MAIN_SITE_ADMIN_EMAIL}.`
          );
        }

        const enforceLic = billingSnap?.exists()
          ? typeof (billingSnap.data() as Partial<BillingConfigSettings>).enforceLicensing === 'boolean'
            ? Boolean((billingSnap.data() as Partial<BillingConfigSettings>).enforceLicensing)
            : DEFAULT_BILLING_CONFIG.enforceLicensing
          : billingConfig.enforceLicensing;

        if (
          resolvedCreatorLeagueId &&
          (!activeLeagueForBilling || activeLeagueForBilling.id !== resolvedCreatorLeagueId)
        ) {
          const lSnap = await getDoc(doc(db, 'leagues', resolvedCreatorLeagueId)).catch(() => null);
          if (lSnap?.exists()) {
            activeLeagueForBilling = lSnap.data() as LeagueOrganization;
          }
        }

        const hasPersonalCredits = (latestCreatorRecord?.tournamentCredits ?? 0) >= 1;
        const hasUnlimited = Boolean(latestCreatorRecord?.unlimitedAccess);
        const todayStr = nowIso.slice(0, 10);
        const leagueValidAndAllAccess = Boolean(
          activeLeagueForBilling &&
            activeLeagueForBilling.licenseStatus === 'active' &&
            (!activeLeagueForBilling.licenseExpiresAt ||
              activeLeagueForBilling.licenseExpiresAt >= todayStr) &&
            activeLeagueForBilling.includesAllTournaments
        );

        if (enforceLic && !hasPersonalCredits && !hasUnlimited && !leagueValidAndAllAccess) {
          if (!activeLeagueForBilling) {
            throw new Error(
              `You have 0 tournament credits remaining. Purchase an Individual Pass (${formatCurrencyCents(
                billingConfig.defaultIndividualTournamentFeeCents,
                billingConfig.currency
              )}) or enter a licensing code (${formatCurrencyCents(
                billingConfig.defaultPerTournamentFeeCents,
                billingConfig.currency
              )}) to upload.`
            );
          }
          if (activeLeagueForBilling.licenseStatus !== 'active') {
            throw new Error(
              `Your organization license (${activeLeagueForBilling.name}) is currently ${activeLeagueForBilling.licenseStatus}. Renew the annual license or pay per tournament using a licensing code.`
            );
          }
          if (
            activeLeagueForBilling.licenseExpiresAt &&
            activeLeagueForBilling.licenseExpiresAt < todayStr
          ) {
            throw new Error(
              `${activeLeagueForBilling.name} annual license expired on ${activeLeagueForBilling.licenseExpiresAt}. Renew the license or purchase a tournament credit.`
            );
          }
          if (
            !activeLeagueForBilling.includesAllTournaments &&
            activeLeagueForBilling.billingModel === 'credits' &&
            activeLeagueForBilling.tournamentCredits < 1
          ) {
            throw new Error(
              `${activeLeagueForBilling.name} holds a Solo License and has 0 tournament credits left. Each tournament must pay ${formatCurrencyCents(
                activeLeagueForBilling.perTournamentFeeCents,
                billingConfig.currency
              )}, or upgrade the organization to All-Tournaments Access.`
            );
          }
        }
      } catch (err) {
        if (err instanceof Error) throw err;
      }
    }

    const rawBrandLogoUrl = (sourceTournament.logoUrl || '').trim();
    const pendingTeamDataLogos: { teamId: string; seed: number; dataUrl: string }[] = [];
    const teamsWithoutInlineData = (sourceTournament.teams || []).map((t) => {
      const trimmedLogo = (t.logoUrl || '').trim();
      if (trimmedLogo.startsWith('data:image/')) {
        pendingTeamDataLogos.push({ teamId: t.id, seed: t.seed, dataUrl: trimmedLogo });
        return { ...t, logoUrl: '' };
      }
      return { ...t, logoUrl: trimmedLogo };
    });

    const sanitizedBase = sanitizeTournamentData(
      {
        ...sourceTournament,
        id: newId,
        logoUrl: rawBrandLogoUrl.startsWith('data:image/') ? '' : rawBrandLogoUrl,
        teams: teamsWithoutInlineData,
        ownerUid: currentUser.uid,
        ownerEmail: ownerEmailLower,
        collaboratorEmails: [],
        createdAt: nowIso,
        lastUpdated: nowIso,
      },
      newId
    );
    sanitizedBase.id = newId;
    sanitizedBase.ownerUid = currentUser.uid;
    sanitizedBase.ownerEmail = ownerEmailLower;
    sanitizedBase.collaboratorEmails = [];
    sanitizedBase.createdAt = nowIso;
    sanitizedBase.lastUpdated = nowIso;

    // Step 1: Atomically create the tournament, log the fee entry, and consume 1 credit / update league balance
    const initialClean = JSON.parse(JSON.stringify(sanitizedBase));
    const initialSerialized = JSON.stringify(initialClean);
    const initialBytes =
      typeof Blob !== 'undefined' ? new Blob([initialSerialized]).size : initialSerialized.length;
    if (initialBytes > 920_000) {
      throw new Error(
        `Tournament draft is ${Math.round(initialBytes / 1024)} KB, exceeding the 920 KB cloud limit.`
      );
    }

    const ledgerId = `tfee_${newId}_${Date.now().toString(36)}`.slice(0, 120);
    const useLeague = activeLeagueForBilling;
    const todayForLeague = nowIso.slice(0, 10);
    const leagueCoversAll = Boolean(
      !callerIsSuperAdmin &&
        useLeague &&
        useLeague.licenseStatus === 'active' &&
        (!useLeague.licenseExpiresAt || useLeague.licenseExpiresAt >= todayForLeague) &&
        useLeague.includesAllTournaments
    );
    const consumePersonalCredit =
      !callerIsSuperAdmin &&
      !leagueCoversAll &&
      (latestCreatorRecord?.tournamentCredits ?? 0) >= 1;
    const consumeLeagueCredit =
      !callerIsSuperAdmin &&
      !leagueCoversAll &&
      !consumePersonalCredit &&
      Boolean(
        useLeague &&
          useLeague.licenseStatus === 'active' &&
          useLeague.billingModel === 'credits' &&
          useLeague.tournamentCredits >= 1
      );
    const feeCents = useLeague
      ? useLeague.perTournamentFeeCents
      : latestCreatorRecord?.licenseCode
      ? billingConfig.defaultPerTournamentFeeCents
      : billingConfig.defaultIndividualTournamentFeeCents;

    const ledgerPayload: BillingLedgerEntry =
      callerIsSuperAdmin && !useLeague
        ? {
            id: ledgerId,
            leagueId: 'site_admin',
            leagueName: 'Main Site Admin',
            entryType: 'tournament_fee',
            description: `Tournament created by Site Admin: ${sanitizedBase.name}`.slice(0, 240),
            tournamentId: newId,
            tournamentName: sanitizedBase.name.slice(0, 200),
            creatorEmail: ownerEmailLower,
            amountCents: 0,
            currency: billingConfig.currency,
            status: 'waived',
            paymentMethod: 'manual',
            createdAt: nowIso,
          }
        : leagueCoversAll && useLeague
        ? {
            id: ledgerId,
            leagueId: useLeague.id,
            leagueName: useLeague.name,
            entryType: 'tournament_fee',
            description: `Tournament covered (${useLeague.shortCode} All-Tournaments Access): ${sanitizedBase.name}`.slice(
              0,
              240
            ),
            tournamentId: newId,
            tournamentName: sanitizedBase.name.slice(0, 200),
            creatorEmail: ownerEmailLower,
            amountCents: 0,
            currency: billingConfig.currency,
            status: 'waived',
            paymentMethod: 'manual',
            createdAt: nowIso,
          }
        : latestCreatorRecord?.unlimitedAccess && !useLeague
        ? {
            id: ledgerId,
            leagueId: 'approved_organizer',
            leagueName: latestCreatorRecord.label || 'Approved Organizer',
            entryType: 'tournament_fee',
            description: `Tournament created (Unlimited Pass): ${sanitizedBase.name}`.slice(0, 240),
            tournamentId: newId,
            tournamentName: sanitizedBase.name.slice(0, 200),
            creatorEmail: ownerEmailLower,
            amountCents: 0,
            currency: billingConfig.currency,
            status: 'waived',
            paymentMethod: 'manual',
            createdAt: nowIso,
          }
        : {
            id: ledgerId,
            leagueId: useLeague ? useLeague.id : 'independent',
            leagueName: useLeague ? useLeague.name : 'Independent Organizer',
            entryType: 'tournament_fee',
            description: `Per-tournament fee: ${sanitizedBase.name}`.slice(0, 240),
            tournamentId: newId,
            tournamentName: sanitizedBase.name.slice(0, 200),
            creatorEmail: ownerEmailLower,
            amountCents: feeCents,
            ...(consumePersonalCredit || consumeLeagueCredit ? { creditsDelta: -1 } : {}),
            currency: billingConfig.currency,
            status: consumePersonalCredit || consumeLeagueCredit ? 'credited' : 'unpaid',
            paymentMethod: consumePersonalCredit || consumeLeagueCredit ? 'credit' : 'invoice_po',
            createdAt: nowIso,
          };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'tournaments', newId), initialClean);
      batch.set(doc(db, 'billing_ledger', ledgerId), ledgerPayload);

      if (consumePersonalCredit && latestCreatorRecord) {
        const prevCredits = Math.max(1, Math.round(latestCreatorRecord.tournamentCredits || 1));
        const prevCount = Math.max(0, Math.round(latestCreatorRecord.tournamentsCreatedCount || 0));
        batch.update(doc(db, 'tournament_creators', ownerEmailLower), {
          tournamentCredits: prevCredits - 1,
          tournamentsCreatedCount: prevCount + 1,
          updatedAt: nowIso,
        });
      }

      if (useLeague && useLeague.licenseStatus === 'active' && !callerIsSuperAdmin) {
        if (leagueCoversAll) {
          batch.update(doc(db, 'leagues', useLeague.id), {
            tournamentsCreatedCount: useLeague.tournamentsCreatedCount + 1,
            updatedAt: nowIso,
          });
        } else if (consumeLeagueCredit) {
          batch.update(doc(db, 'leagues', useLeague.id), {
            tournamentCredits: Math.max(0, useLeague.tournamentCredits - 1),
            tournamentsCreatedCount: useLeague.tournamentsCreatedCount + 1,
            updatedAt: nowIso,
          });
        } else if (!consumePersonalCredit && useLeague.billingModel === 'invoice') {
          batch.update(doc(db, 'leagues', useLeague.id), {
            tournamentsCreatedCount: useLeague.tournamentsCreatedCount + 1,
            unbilledFeesCents: useLeague.unbilledFeesCents + useLeague.perTournamentFeeCents,
            updatedAt: nowIso,
          });
        }
      }

      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tournaments/${newId}`);
    }

    // Step 2: Upload brand logo & any custom team data:image logos into /team_logos and patch pointers
    let finalBrandLogoUrl = sanitizedBase.logoUrl || '';
    let hydratedBrandLogo = rawBrandLogoUrl;
    const nextCloudLogos: Record<string, { url: string; version: string }> = {
      ...cloudLogosRef.current,
    };
    const teamPointerMap = new Map<string, string>();
    const teamHydratedMap = new Map<string, string>();
    const logoUploads: Promise<void>[] = [];

    if (rawBrandLogoUrl.startsWith('data:image/')) {
      logoUploads.push(
        (async () => {
          const compactBrand = await shrinkLegacyLogoIfNeeded(rawBrandLogoUrl, 320_000);
          if (compactBrand.length > 440_000) return;
          const brandDocId = sanitizeLogoDocId(newId, 'brand', false);
          await setDoc(doc(db, 'team_logos', brandDocId), {
            teamId: 'brand',
            tournamentId: newId,
            logoUrl: compactBrand,
            updatedAt: nowIso,
          });
          const pointer = `${CLOUD_LOGO_PREFIX}${brandDocId}?v=${versionStamp}`;
          finalBrandLogoUrl = pointer;
          hydratedBrandLogo = compactBrand;
          nextCloudLogos[brandDocId] = { url: compactBrand, version: versionStamp };
        })().catch((err) => {
          console.warn('Could not store uploaded brand logo on creation:', err);
        })
      );
    }

    for (const item of pendingTeamDataLogos) {
      logoUploads.push(
        (async () => {
          const compactTeamUrl = await shrinkLegacyLogoIfNeeded(item.dataUrl, 320_000);
          if (compactTeamUrl.length > 440_000) return;
          const teamDocId = sanitizeLogoDocId(newId, item.teamId || `seed_${item.seed}`, false);
          await setDoc(doc(db, 'team_logos', teamDocId), {
            teamId: (item.teamId || `seed_${item.seed}`).slice(0, 100),
            tournamentId: newId,
            logoUrl: compactTeamUrl,
            updatedAt: nowIso,
          });
          const pointer = `${CLOUD_LOGO_PREFIX}${teamDocId}?v=${versionStamp}`;
          teamPointerMap.set(item.teamId, pointer);
          teamHydratedMap.set(item.teamId, compactTeamUrl);
          nextCloudLogos[teamDocId] = { url: compactTeamUrl, version: versionStamp };
        })().catch((err) => {
          console.warn(`Could not store uploaded team logo for ${item.teamId}:`, err);
        })
      );
    }

    if (logoUploads.length > 0) {
      await Promise.all(logoUploads);
    }

    const finalTeamsWithPointers = sanitizedBase.teams.map((t) => {
      const ptr = teamPointerMap.get(t.id);
      return ptr ? { ...t, logoUrl: ptr } : t;
    });

    const finalCloudRecord: TournamentData = {
      ...sanitizedBase,
      logoUrl: finalBrandLogoUrl,
      teams: finalTeamsWithPointers,
    };

    if (finalBrandLogoUrl !== sanitizedBase.logoUrl || teamPointerMap.size > 0) {
      await setDoc(doc(db, 'tournaments', newId), JSON.parse(JSON.stringify(finalCloudRecord))).catch(
        (err) => {
          console.warn('Could not patch uploaded logo pointers:', err);
        }
      );
    }

    cloudLogosRef.current = nextCloudLogos;
    setCloudLogos(nextCloudLogos);
    writeCachedCloudLogos(nextCloudLogos);

    const hydratedTeams = sanitizedBase.teams.map((t) => {
      const dataUrl = teamHydratedMap.get(t.id);
      return dataUrl ? { ...t, logoUrl: dataUrl } : t;
    });
    const finalHydrated: TournamentData = {
      ...finalCloudRecord,
      logoUrl: hydratedBrandLogo || finalBrandLogoUrl,
      teams: hydratedTeams,
    };

    writeCachedTournament(newId, finalCloudRecord);
    const prevCache = readLocalSummaryCache(currentUser.uid);
    const summary = toTournamentSummary(finalHydrated);
    writeLocalSummaryCache(currentUser.uid, [summary, ...prevCache.filter((x) => x.id !== newId)]);

    try {
      await fetch(`/api/tournaments/${encodeURIComponent(newId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalCloudRecord),
      });
    } catch {}

    setRawTournament(finalCloudRecord);
    setOwnedTournaments((prev) => [summary, ...prev.filter((x) => x.id !== newId)]);

    if (options?.consumeDraftId) {
      const remaining = savedPreviewDraftsRef.current.filter(
        (d) => d.draftId !== options.consumeDraftId
      );
      savedPreviewDraftsRef.current = remaining;
      setSavedPreviewDrafts(remaining);
      writePreviewDrafts(remaining);
      if (activePreviewDraftIdRef.current === options.consumeDraftId) {
        activePreviewDraftIdRef.current = null;
        setActivePreviewDraftId(null);
        writeActivePreviewDraftId(null);
      }
    }
    setPreviewTournament(null);

    return finalCloudRecord;
  };

  // Create a brand new multi-tenant tournament owned by the signed-in Firebase user
  const createTournament = async (input: CreateTournamentInput): Promise<TournamentData> => {
    const nowIso = new Date().toISOString();
    const overrides: Partial<TournamentData> = {
      id: 'new-tournament',
      name: input.name.trim() || '2026 Championship Tournament',
      subtitle: input.subtitle?.trim() || 'Live Schedule, Standings & Brackets',
      classification: input.classification?.trim() || 'Varsity',
      gender: input.gender?.trim() || 'Open',
      year: input.year || new Date().getFullYear(),
      dates: input.dates?.trim() || 'Tournament Dates TBD',
      location: input.location?.trim() || 'Host City',
      mainVenue: input.mainVenue?.trim() || 'Main Athletics Complex',
      venues: input.venues && input.venues.length > 0 ? input.venues : [...DEFAULT_VENUES],
      theme: sanitizeTheme(input.theme || DEFAULT_TOURNAMENT_THEME),
      dayLabels: sanitizeDayLabels(input.dayLabels),
      tiebreakConfig: sanitizeTiebreakConfig(input.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG),
      rulesContent: sanitizeRulesContent(input.rulesContent || DEFAULT_RULES_CONTENT),
      logoUrl: (input.logoUrl || '').trim(),
      createdAt: nowIso,
      lastUpdated: nowIso,
    };

    const generated: TournamentData = input.populateSampleTeams
      ? createDemoTournament(input.structureConfig.formatMode, input.structureConfig, overrides)
      : createTournamentFromConfig(
          input.structureConfig,
          { ...overrides, isSkeletonMode: true },
          undefined,
          false
        );

    generated.logoUrl = (input.logoUrl || '').trim();
    return await persistNewTournamentToCloud(generated);
  };

  const uploadPreviewDraft = async (draftId?: string): Promise<TournamentData> => {
    let targetDraftId = draftId || activePreviewDraftIdRef.current;
    let draftTournament: TournamentData | null = null;

    if (isPreviewModeRef.current && previewTournamentRef.current && (!draftId || draftId === activePreviewDraftIdRef.current)) {
      const saved = saveCurrentPreviewDraft();
      draftTournament = saved?.tournament || previewTournamentRef.current;
      targetDraftId = saved?.draftId || targetDraftId;
    } else if (targetDraftId) {
      const found = savedPreviewDraftsRef.current.find((d) => d.draftId === targetDraftId);
      if (found) {
        draftTournament = found.tournament;
      }
    }

    if (!draftTournament) {
      throw new Error('Saved preview draft not found.');
    }

    return await persistNewTournamentToCloud(draftTournament, {
      consumeDraftId: targetDraftId,
    });
  };

  const deleteTournament = async (tournamentId: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) {
      throw new Error('Sign in required to delete a tournament.');
    }

    const tournamentRef = doc(db, 'tournaments', tournamentId);
    let existsInCloud = true;
    let existingData: Record<string, any> | null = null;
    try {
      const snap = await getDoc(tournamentRef);
      existsInCloud = snap.exists();
      existingData = snap.exists() ? (snap.data() as Record<string, any>) : null;
    } catch {
      // If offline/unavailable, still try deleteDoc when connected or clean local copy if non-existent
    }

    if (existsInCloud) {
      if (existingData) {
        const logoDocIds = new Set<string>();
        const brandPtr = parseCloudLogoPointer(existingData.logoUrl);
        if (brandPtr) logoDocIds.add(brandPtr.docId);
        if (Array.isArray(existingData.teams)) {
          for (const team of existingData.teams) {
            const ptr = parseCloudLogoPointer(team?.logoUrl);
            if (ptr) logoDocIds.add(ptr.docId);
          }
        }
        if (logoDocIds.size > 0) {
          await Promise.all(
            Array.from(logoDocIds).map((docId) =>
              deleteDoc(doc(db, 'team_logos', docId)).catch(() => {})
            )
          );
        }
      }

      try {
        await deleteDoc(tournamentRef);
      } catch (err: any) {
        const msg = String(err?.message || err || '').toLowerCase();
        // If doc disappeared concurrently, allow local cleanup; otherwise surface error
        if (!msg.includes('not-found')) {
          handleFirestoreError(err, OperationType.DELETE, `tournaments/${tournamentId}`);
        }
      }
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(`${STORAGE_KEY_PREFIX}${tournamentId}`);
        const prevCache = readLocalSummaryCache(currentUser.uid);
        writeLocalSummaryCache(
          currentUser.uid,
          prevCache.filter((item) => item.id !== tournamentId)
        );
        setLocalCacheRev((r) => r + 1);
      } catch {}
    }

    setOwnedTournaments((prev) => prev.filter((t) => t.id !== tournamentId));
    setSharedTournaments((prev) => prev.filter((t) => t.id !== tournamentId));
    setLegacyTournaments((prev) => prev.filter((t) => t.id !== tournamentId));
    setAllSiteTournaments((prev) => prev.filter((t) => t.id !== tournamentId));

    try {
      await fetch(`/api/tournaments/${encodeURIComponent(tournamentId)}`, {
        method: 'DELETE',
      });
    } catch {}

    if (activeTournamentId === tournamentId) {
      goHome();
    }
  };

  const teamsMap = useMemo(() => {
    const map = new Map<string, Team>();
    for (const team of tournament.teams) {
      map.set(team.id, team);
    }
    return map;
  }, [tournament.teams]);

  const matchesMap = useMemo(() => {
    const map = new Map<string, Match>();
    for (const m of tournament.matches) {
      map.set(m.id, m);
    }
    return map;
  }, [tournament.matches]);

  // Compute dynamic initial pool standings
  const standingsByPool = useMemo(() => {
    const struct = tournament.structureConfig || getStructureForFormat(tournament.format);
    const formatMode =
      struct.formatMode ||
      (tournament.format === '20-team' || tournament.format === '16-team'
        ? 'pool_then_bracket'
        : tournament.format);
    const poolLettersSet = new Set<string>();

    const isDirectBracket = formatMode === 'bracket_only' || formatMode === 'double_elimination';
    const isPoolOnly = formatMode === 'pool_only' || formatMode === 'round_robin_double';

    if (!isDirectBracket) {
      getPoolLetters(struct.poolCount || 4).forEach((l) => poolLettersSet.add(l));
    }
    tournament.teams.forEach((t) => {
      if (t.pool && t.pool !== 'NONE' && t.pool !== 'DRAW') poolLettersSet.add(t.pool);
    });
    tournament.matches
      .filter((m) => m.stage === 'pool' && m.pool)
      .forEach((m) => poolLettersSet.add(m.pool!));

    const result: Record<PoolId, TeamStanding[]> = {};
    const advancement = {
      champCount: struct.poolAdvanceChampCount ?? 2,
      consolCount:
        formatMode === 'pool_placement'
          ? 20
          : struct.includeConsolationBracket
          ? struct.poolAdvanceConsolCount ?? 2
          : 0,
      isPoolOnly,
      isRepoolFormat: formatMode === 'pool_repool_bracket',
    };

    for (const poolId of Array.from(poolLettersSet).sort()) {
      result[poolId] = calculatePoolStandings(poolId, tournament.teams, tournament.matches, {
        stage: 'pool',
        tiebreakConfig: tournament.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG,
        advancement,
      });
    }
    return result;
  }, [tournament.teams, tournament.matches, tournament.structureConfig, tournament.format, tournament.tiebreakConfig]);

  // Compute dynamic Stage 2 Re-Pool standings when format includes repools
  const repoolStandingsByPool = useMemo(() => {
    const struct = tournament.structureConfig;
    const repoolIds = new Set<string>();
    struct?.repools?.forEach((rp) => repoolIds.add(rp.id));
    tournament.matches
      .filter((m) => m.stage === 'repool' && m.pool)
      .forEach((m) => repoolIds.add(m.pool!));

    const result: Record<PoolId, TeamStanding[]> = {};
    for (const rpId of Array.from(repoolIds).sort()) {
      const rpDef = struct?.repools?.find((r) => r.id === rpId);
      const champCount =
        rpDef?.tier === 'consolation'
          ? 2
          : (struct?.repoolChampPoolCount || 2) === 1
          ? 4
          : 2;
      result[rpId] = calculatePoolStandings(rpId, tournament.teams, tournament.matches, {
        stage: 'repool',
        tiebreakConfig: tournament.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG,
        advancement: {
          champCount,
          consolCount: 0,
          isRepoolStage: true,
        },
      });
    }
    return result;
  }, [tournament.teams, tournament.matches, tournament.structureConfig, tournament.tiebreakConfig]);

  // Generalized auto-advancement for pools -> repools -> bracket rounds -> finals/bronze & BYEs
  useEffect(() => {
    if ((!activeTournamentId && !isPreviewModeRef.current) || !isAdmin || tournament.matches.length === 0) return;

    const getClinchedFromPool = (
      poolMap: Record<PoolId, TeamStanding[]>,
      stage: 'pool' | 'repool',
      poolId?: string,
      rank?: number
    ): string => {
      if (!poolId || !rank) return 'TBD';
      const relevantMatches = tournament.matches.filter(
        (m) => m.pool === poolId && m.stage === stage
      );
      if (relevantMatches.length === 0) return 'TBD';
      const standing = poolMap[poolId]?.[rank - 1];
      if (!standing) return 'TBD';

      // Wait for any unfinished 15-pt Challenge Match tied to this pool rank/team before advancing
      const pendingChallenges = tournament.matches.filter(
        (m) =>
          m.stage === 'tiebreaker_playoff' &&
          m.pool === poolId &&
          (!m.challengeStage || m.challengeStage === stage) &&
          m.status !== 'final'
      );
      const isBlockedByChallenge = pendingChallenges.some((cm) => {
        if (cm.team1Id === standing.teamId || cm.team2Id === standing.teamId) {
          return true;
        }
        if (typeof cm.challengeTargetRank === 'number' && cm.challengeTargetRank >= 1) {
          return cm.challengeTargetRank === rank || cm.challengeTargetRank + 1 === rank;
        }
        return true;
      });
      if (isBlockedByChallenge) return 'TBD';

      const allComplete = relevantMatches.every((m) => m.status === 'final');
      if (allComplete || standing.clinchedRank === rank) {
        return standing.teamId;
      }
      return 'TBD';
    };

    const resolveSource = (
      src: MatchSourceSpec | undefined,
      currentMatches: Match[]
    ): string | null => {
      if (!src) return null;
      if (src.type === 'bye') return 'BYE';
      if (src.type === 'seed') {
        const found = tournament.teams.find((t) => t.seed === src.seed);
        return found ? found.id : 'TBD';
      }
      if (src.type === 'pool_rank') {
        return getClinchedFromPool(standingsByPool, 'pool', src.poolId, src.rank);
      }
      if (src.type === 'repool_rank') {
        return getClinchedFromPool(repoolStandingsByPool, 'repool', src.poolId, src.rank);
      }
      if (src.type === 'match_winner') {
        const refMatch = currentMatches.find((m) => m.id === src.matchId);
        return refMatch?.status === 'final' ? refMatch.winnerId || 'TBD' : 'TBD';
      }
      if (src.type === 'match_loser') {
        const refMatch = currentMatches.find((m) => m.id === src.matchId);
        return refMatch?.status === 'final' ? refMatch.loserId || 'TBD' : 'TBD';
      }
      return null;
    };

    const resolveLegacyPair = (
      matchId: string,
      currentMatches: Match[]
    ): [string, string] | null => {
      const legacyPoolMap: Record<string, [[string, number], [string, number]]> = {
        'CQF-1': [['A', 3], ['B', 4]],
        'CQF-2': [['D', 3], ['C', 4]],
        'CQF-3': [['C', 3], ['D', 4]],
        'CQF-4': [['B', 3], ['A', 4]],
        'HQF-1': [['A', 1], ['B', 2]],
        'HQF-2': [['D', 1], ['C', 2]],
        'HQF-3': [['C', 1], ['D', 2]],
        'HQF-4': [['B', 1], ['A', 2]],
      };
      if (legacyPoolMap[matchId]) {
        const [[p1, r1], [p2, r2]] = legacyPoolMap[matchId];
        return [
          getClinchedFromPool(standingsByPool, 'pool', p1, r1),
          getClinchedFromPool(standingsByPool, 'pool', p2, r2),
        ];
      }
      const getW = (id: string) => {
        const m = currentMatches.find((x) => x.id === id);
        return m?.status === 'final' ? m.winnerId || 'TBD' : 'TBD';
      };
      const getL = (id: string) => {
        const m = currentMatches.find((x) => x.id === id);
        return m?.status === 'final' ? m.loserId || 'TBD' : 'TBD';
      };
      const legacyMatchMap: Record<string, [string, string]> = {
        'CSF-1': [getW('CQF-1'), getW('CQF-2')],
        'CSF-2': [getW('CQF-3'), getW('CQF-4')],
        'HSF-1': [getW('HQF-1'), getW('HQF-2')],
        'HSF-2': [getW('HQF-3'), getW('HQF-4')],
        CFIN: [getW('CSF-1'), getW('CSF-2')],
        BRONZE: [getL('HSF-1'), getL('HSF-2')],
        GOLD: [getW('HSF-1'), getW('HSF-2')],
      };
      return legacyMatchMap[matchId] || null;
    };

    let working = tournament.matches.map((m) => ({ ...m }));
    let anyChanged = false;

    for (let pass = 0; pass < 6; pass++) {
      let passChanged = false;
      working = working.map((m) => {
        let nextT1 = m.team1Id;
        let nextT2 = m.team2Id;
        let nextStatus = m.status;
        let nextWinner = m.winnerId;
        let nextLoser = m.loserId;
        let nextS1 = m.team1SetsWon;
        let nextS2 = m.team2SetsWon;

        if (m.sourceTeam1 || m.sourceTeam2) {
          const r1 = resolveSource(m.sourceTeam1, working);
          const r2 = resolveSource(m.sourceTeam2, working);
          if (r1 !== null) nextT1 = r1;
          if (r2 !== null) nextT2 = r2;
        } else {
          const legacy = resolveLegacyPair(m.id, working);
          if (legacy) {
            nextT1 = legacy[0];
            nextT2 = legacy[1];
          }
        }

        if (nextT1 === 'BYE' && nextT2 === 'BYE') {
          nextStatus = 'final';
          nextWinner = 'BYE';
          nextLoser = 'BYE';
          nextS1 = 0;
          nextS2 = 0;
        } else if (nextT1 === 'BYE' && nextT2 !== 'TBD' && nextT2 !== 'BYE') {
          nextStatus = 'final';
          nextWinner = nextT2;
          nextLoser = 'BYE';
          nextS1 = 0;
          nextS2 = 1;
        } else if (nextT2 === 'BYE' && nextT1 !== 'TBD' && nextT1 !== 'BYE') {
          nextStatus = 'final';
          nextWinner = nextT1;
          nextLoser = 'BYE';
          nextS1 = 1;
          nextS2 = 0;
        }

        if (
          nextT1 !== m.team1Id ||
          nextT2 !== m.team2Id ||
          nextStatus !== m.status ||
          nextWinner !== m.winnerId ||
          nextLoser !== m.loserId
        ) {
          passChanged = true;
          anyChanged = true;
          return {
            ...m,
            team1Id: nextT1,
            team2Id: nextT2,
            status: nextStatus,
            winnerId: nextWinner,
            loserId: nextLoser,
            team1SetsWon: nextS1,
            team2SetsWon: nextS2,
          };
        }
        return m;
      });
      if (!passChanged) break;
    }

    if (anyChanged) {
      const sig = working
        .map((m) => `${m.id}:${m.team1Id}:${m.team2Id}:${m.status}:${m.winnerId || ''}`)
        .join('|');
      if (sig !== lastAutoAdvanceSigRef.current) {
        lastAutoAdvanceSigRef.current = sig;
        saveTournament({ ...tournament, matches: working }).catch((e) =>
          console.warn('Auto-advance save notice:', e)
        );
      }
    }
  }, [activeTournamentId, standingsByPool, repoolStandingsByPool, isAdmin, tournament.teams, tournament.matches]);

  const formatGoogleAuthError = useCallback(
    (err: any, elapsedMs: number): { message: string; popupBlocked: boolean } => {
      const code = String(err?.code || '');
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      if (code === 'auth/unauthorized-domain') {
        return {
          message: `Google Sign-In is not enabled for "${host}" yet. Add "${host}" in Firebase Console (${FIREBASE_PROJECT_ID || 'Firebase project'}) → Authentication → Settings → Authorized domains.`,
          popupBlocked: false,
        };
      }
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        return {
          message: canUseRedirectAuth
            ? 'Your browser blocked the Google Sign-In popup. Allow popups for this site or use Redirect Sign-In below.'
            : 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and click Sign in with Google again.',
          popupBlocked: true,
        };
      }
      if (code === 'auth/popup-closed-by-user') {
        if (elapsedMs < 700) {
          return {
            message: canUseRedirectAuth
              ? 'The Google Sign-In popup closed immediately (often blocked by Safari/privacy shields or third-party cookie restrictions). Allow popups or use Redirect Sign-In below.'
              : 'The Google Sign-In popup closed immediately. Allow popups and third-party cookies for accounts.google.com / firebaseapp.com, or open the app in a standalone tab.',
            popupBlocked: true,
          };
        }
        return {
          message: 'Google sign-in was cancelled before finishing.',
          popupBlocked: false,
        };
      }
      if (code === 'auth/cancelled-popup-request') {
        return {
          message: 'Previous Google sign-in attempt was cancelled. Please try again.',
          popupBlocked: false,
        };
      }
      if (code === 'auth/operation-not-allowed') {
        return {
          message: `Google Sign-In is disabled in Firebase Console (${FIREBASE_PROJECT_ID || 'Firebase project'}) → Authentication → Sign-in method.`,
          popupBlocked: false,
        };
      }
      if (code === 'auth/network-request-failed') {
        return {
          message:
            'Network error contacting Google Sign-In. Check your internet connection or disable tracker/ad blockers for this site.',
          popupBlocked: false,
        };
      }
      if (code === 'auth/web-storage-unsupported' || code === 'auth/internal-error') {
        return {
          message:
            'Browser storage or third-party cookies required by Google Sign-In are blocked in this window. Enable cookies/popups or open the site in a standard browser tab.',
          popupBlocked: canUseRedirectAuth,
        };
      }
      const rawMsg = err?.message ? String(err.message) : 'Google sign-in failed. Please try again.';
      return {
        message: code ? `${rawMsg} (${code})` : rawMsg,
        popupBlocked: false,
      };
    },
    [canUseRedirectAuth]
  );

  const loginWithGoogle = async (): Promise<boolean> => {
    setLoginError(null);
    setAuthPopupBlocked(false);
    const startedAt = Date.now();
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      if (!user || !user.emailVerified) {
        setLoginError('Please use a Google account with a verified email address.');
        signOut(auth).catch(() => {});
        return false;
      }
      setAuthUser(user);
      setAuthReady(true);
      return true;
    } catch (err: any) {
      const { message, popupBlocked } = formatGoogleAuthError(err, Date.now() - startedAt);
      console.warn('Google Sign-In failed:', err?.code || err);
      setLoginError(message);
      setAuthPopupBlocked(popupBlocked);
      return false;
    }
  };

  const loginWithGoogleRedirect = async (): Promise<void> => {
    setLoginError(null);
    setAuthPopupBlocked(false);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err: any) {
      const { message } = formatGoogleAuthError(err, 1000);
      console.warn('Google Redirect Sign-In failed:', err?.code || err);
      setLoginError(message);
    }
  };

  const logout = async () => {
    setLoginError(null);
    setAuthPopupBlocked(false);
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Error signing out:', err);
    }
    setAuthUser(null);
    setLegacyCoConvenors([]);
    setIsLegacyDelegatedConvenor(false);
    setApprovedCreators([]);
    setIsSelfApprovedCreator(false);
    setMyCreatorRecord(null);
    setLeagues([]);
    setLicenseCodes([]);
    setBillingLedger([]);
    setBillingRequests([]);
    setAllSiteTournaments([]);
    setHomeView('hub');
  };

  const setCreatorAccessMode = async (
    mode: CreatorAccessMode
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can change creator access policy.' };
    }
    try {
      await setDoc(doc(db, 'app_settings', 'creator_access'), {
        mode,
        updatedAt: new Date().toISOString(),
      });
      setCreatorAccessModeState(mode);
      setCreatorControlError(null);
      return { ok: true };
    } catch (err) {
      const msg = extractSaveErrorMessage(err);
      return {
        ok: false,
        error: msg.includes('permission') || msg.includes('insufficient')
          ? 'Missing Firestore permission. Deploy the updated firestore.rules in Firebase Console.'
          : msg,
      };
    }
  };

  const saveSiteDefaults = async (
    next: Omit<SiteDefaultsSettings, 'updatedAt'>
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can save site defaults.' };
    }
    const payload: SiteDefaultsSettings = {
      hubTitle: (next.hubTitle || 'ScoreBox').trim().slice(0, 80) || 'ScoreBox',
      defaultSubtitle: (next.defaultSubtitle || '').trim().slice(0, 160),
      defaultFormat: next.defaultFormat,
      defaultPoolBestOf: next.defaultPoolBestOf === 5 ? 5 : 3,
      defaultPlayoffBestOf: next.defaultPlayoffBestOf === 3 ? 3 : 5,
      defaultThemePresetId: (next.defaultThemePresetId || 'navy-sky').trim().slice(0, 60),
      accessContactNote: (next.accessContactNote || '').trim().slice(0, 240),
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'app_settings', 'site_defaults'), payload);
      setSiteDefaults(payload);
      return { ok: true };
    } catch (err) {
      const msg = extractSaveErrorMessage(err);
      return {
        ok: false,
        error: msg.includes('permission') || msg.includes('insufficient')
          ? 'Missing Firestore permission. Deploy the updated firestore.rules in Firebase Console.'
          : msg,
      };
    }
  };

  const saveBillingConfig = async (
    next: Omit<BillingConfigSettings, 'updatedAt'>
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can update billing settings.' };
    }
    const payload: BillingConfigSettings = {
      defaultAnnualFeeCents: Math.max(0, Math.min(100_000_000, Math.round(next.defaultAnnualFeeCents))),
      defaultAllAccessFeeCents: Math.max(
        0,
        Math.min(100_000_000, Math.round(next.defaultAllAccessFeeCents))
      ),
      defaultPerTournamentFeeCents: Math.max(
        0,
        Math.min(10_000_000, Math.round(next.defaultPerTournamentFeeCents))
      ),
      defaultIndividualTournamentFeeCents: Math.max(
        0,
        Math.min(10_000_000, Math.round(next.defaultIndividualTournamentFeeCents))
      ),
      currency: next.currency === 'USD' ? 'USD' : 'CAD',
      enforceLicensing: Boolean(next.enforceLicensing),
      allowPayAsYouGoInvoicing: Boolean(next.allowPayAsYouGoInvoicing),
      paymentInstructions: (next.paymentInstructions || '').trim().slice(0, 500),
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'app_settings', 'billing_config'), payload);
      setBillingConfig(payload);
      setBillingControlError(null);
      return { ok: true };
    } catch (err) {
      const msg = extractSaveErrorMessage(err);
      return {
        ok: false,
        error:
          msg.includes('permission') || msg.includes('insufficient')
            ? 'Missing Firestore permission. Deploy the updated firestore.rules in Firebase Console.'
            : msg,
      };
    }
  };

  const addApprovedCreator = async (
    rawEmail: string,
    rawLabel?: string,
    options?: {
      leagueId?: string;
      leagueName?: string;
      role?: 'league_admin' | 'organizer';
      tournamentCredits?: number;
      unlimitedAccess?: boolean;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can approve tournament creators.' };
    }
    const email = rawEmail.trim().toLowerCase();
    const label = (rawLabel || '').trim().slice(0, 80);
    if (!email || email.length > 128 || !EMAIL_REGEX.test(email)) {
      return { ok: false, error: 'Please enter a valid Google email address.' };
    }
    if (MAIN_SITE_ADMIN_EMAILS.includes(email)) {
      return { ok: false, error: `${email} is already the Main Site Admin.` };
    }
    const cleanLeagueId = (options?.leagueId || '').trim().slice(0, 100);
    const cleanLeagueName = (options?.leagueName || '').trim().slice(0, 120);
    const nowIso = new Date().toISOString();
    const credits = Math.max(0, Math.min(10000, Math.round(options?.tournamentCredits ?? 0)));
    const unlimited = options?.unlimitedAccess !== undefined ? Boolean(options.unlimitedAccess) : credits === 0;
    const payload: ApprovedCreator = {
      email,
      ...(label ? { label } : {}),
      ...(cleanLeagueId ? { leagueId: cleanLeagueId } : {}),
      ...(cleanLeagueName ? { leagueName: cleanLeagueName } : {}),
      ...(options?.role ? { role: options.role } : {}),
      paidUnlock: true,
      unlockedAt: nowIso,
      tournamentCredits: credits,
      tournamentsCreatedCount: 0,
      unlimitedAccess: unlimited,
      addedBy: userEmailLower,
      addedAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await setDoc(doc(db, 'tournament_creators', email), payload);
      setCreatorControlError(null);
      return { ok: true };
    } catch (err) {
      const msg = extractSaveErrorMessage(err);
      return {
        ok: false,
        error: msg.includes('permission') || msg.includes('insufficient')
          ? 'Missing Firestore permission. Deploy the updated firestore.rules in Firebase Console.'
          : msg,
      };
    }
  };

  const updateApprovedCreatorLeague = async (
    rawEmail: string,
    options: { label?: string; leagueId?: string; leagueName?: string; role?: 'league_admin' | 'organizer' }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can update creator assignments.' };
    }
    const email = rawEmail.trim().toLowerCase();
    const existingCreator = approvedCreators.find((c) => c.email === email);
    if (!existingCreator) {
      return { ok: false, error: 'Creator entry not found.' };
    }
    const cleanLeagueId = (options.leagueId || '').trim().slice(0, 100);
    const cleanLeagueName = (options.leagueName || '').trim().slice(0, 120);
    const cleanLabel =
      options.label !== undefined ? options.label.trim().slice(0, 80) : existingCreator.label || '';
    const payload: ApprovedCreator = {
      ...existingCreator,
      email,
      ...(cleanLabel ? { label: cleanLabel } : {}),
      ...(cleanLeagueId ? { leagueId: cleanLeagueId } : {}),
      ...(cleanLeagueName ? { leagueName: cleanLeagueName } : {}),
      ...(options.role ? { role: options.role } : {}),
      addedBy: existingCreator.addedBy || userEmailLower,
      addedAt: existingCreator.addedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!cleanLeagueId) {
      delete payload.leagueId;
      delete payload.leagueName;
    }
    try {
      await setDoc(doc(db, 'tournament_creators', email), payload);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const grantCreatorCredits = async (
    rawEmail: string,
    creditsDelta: number,
    options?: { unlimitedAccess?: boolean }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can adjust organizer credits.' };
    }
    const email = rawEmail.trim().toLowerCase();
    const existingCreator = approvedCreators.find((c) => c.email === email);
    if (!existingCreator) {
      return { ok: false, error: 'Creator entry not found.' };
    }
    const nextCredits = Math.max(
      0,
      Math.min(10000, Math.round((existingCreator.tournamentCredits || 0) + creditsDelta))
    );
    const payload: ApprovedCreator = {
      ...existingCreator,
      tournamentCredits: nextCredits,
      ...(options?.unlimitedAccess !== undefined
        ? { unlimitedAccess: options.unlimitedAccess }
        : {}),
      paidUnlock: true,
      updatedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'tournament_creators', email), payload);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const removeApprovedCreator = async (
    rawEmail: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the site administrator can revoke creator access.' };
    }
    const email = rawEmail.trim().toLowerCase();
    try {
      await deleteDoc(doc(db, 'tournament_creators', email));
      setCreatorControlError(null);
      return { ok: true };
    } catch (err) {
      const msg = extractSaveErrorMessage(err);
      return { ok: false, error: msg };
    }
  };

  const saveLeague = async (
    input: Partial<LeagueOrganization> & {
      id?: string;
      name: string;
      shortCode: string;
      contactEmail: string;
    }
  ): Promise<{ ok: boolean; league?: LeagueOrganization; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can manage leagues.' };
    }
    const cleanName = input.name.trim().slice(0, 120);
    const cleanCode = input.shortCode.trim().toUpperCase().slice(0, 24);
    const cleanEmail = input.contactEmail.trim().toLowerCase();
    if (!cleanName || !cleanCode) {
      return { ok: false, error: 'League name and short code are required.' };
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return { ok: false, error: 'Please enter a valid league contact email address.' };
    }

    const nowIso = new Date().toISOString();
    const todayStr = nowIso.slice(0, 10);
    const nextYearDate = new Date();
    nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
    const defaultExpiryStr = nextYearDate.toISOString().slice(0, 10);

    const existingLeague = input.id ? leagues.find((l) => l.id === input.id) : undefined;
    const rawSlug = (input.id || cleanCode || cleanName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const leagueId = existingLeague
      ? existingLeague.id
      : `${rawSlug || 'league'}-${Math.random().toString(36).slice(2, 6)}`;

    const payload: LeagueOrganization = {
      id: leagueId,
      name: cleanName,
      shortCode: cleanCode,
      ...(input.contactName?.trim()
        ? { contactName: input.contactName.trim().slice(0, 100) }
        : existingLeague?.contactName
        ? { contactName: existingLeague.contactName }
        : {}),
      contactEmail: cleanEmail,
      billingModel:
        input.billingModel === 'invoice' || input.billingModel === 'credits'
          ? input.billingModel
          : existingLeague?.billingModel || 'credits',
      licenseStatus:
        input.licenseStatus || existingLeague?.licenseStatus || 'active',
      licenseStartsAt:
        (input.licenseStartsAt || existingLeague?.licenseStartsAt || todayStr).slice(0, 32),
      licenseExpiresAt:
        (input.licenseExpiresAt || existingLeague?.licenseExpiresAt || defaultExpiryStr).slice(0, 32),
      annualFeeCents: Math.max(
        0,
        Math.round(
          input.annualFeeCents !== undefined
            ? input.annualFeeCents
            : existingLeague?.annualFeeCents ?? billingConfig.defaultAnnualFeeCents
        )
      ),
      annualFeePaid:
        input.annualFeePaid !== undefined
          ? input.annualFeePaid
          : existingLeague?.annualFeePaid ?? true,
      includesAllTournaments:
        input.includesAllTournaments !== undefined
          ? Boolean(input.includesAllTournaments)
          : Boolean(existingLeague?.includesAllTournaments),
      allAccessFeeCents: Math.max(
        0,
        Math.round(
          input.allAccessFeeCents !== undefined
            ? input.allAccessFeeCents
            : existingLeague?.allAccessFeeCents ?? billingConfig.defaultAllAccessFeeCents
        )
      ),
      perTournamentFeeCents: Math.max(
        0,
        Math.round(
          input.perTournamentFeeCents !== undefined
            ? input.perTournamentFeeCents
            : existingLeague?.perTournamentFeeCents ?? billingConfig.defaultPerTournamentFeeCents
        )
      ),
      tournamentCredits: Math.max(
        0,
        Math.round(
          input.tournamentCredits !== undefined
            ? input.tournamentCredits
            : existingLeague?.tournamentCredits ?? 0
        )
      ),
      tournamentsCreatedCount:
        input.tournamentsCreatedCount !== undefined
          ? Math.max(0, Math.round(input.tournamentsCreatedCount))
          : existingLeague?.tournamentsCreatedCount ?? 0,
      unbilledFeesCents:
        input.unbilledFeesCents !== undefined
          ? Math.max(0, Math.round(input.unbilledFeesCents))
          : existingLeague?.unbilledFeesCents ?? 0,
      ...(input.notes !== undefined
        ? input.notes.trim()
          ? { notes: input.notes.trim().slice(0, 500) }
          : {}
        : existingLeague?.notes
        ? { notes: existingLeague.notes }
        : {}),
      createdAt: existingLeague?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'leagues', leagueId), payload);

      // If creating a new paid/active league, record annual license entry in ledger
      const initialLicenseTotalCents =
        payload.annualFeeCents +
        (payload.includesAllTournaments ? payload.allAccessFeeCents || 0 : 0);
      if (!existingLeague && initialLicenseTotalCents > 0) {
        const ledgerId = `lic_${leagueId}_${Date.now().toString(36)}`.slice(0, 120);
        const ledgerEntry: BillingLedgerEntry = {
          id: ledgerId,
          leagueId,
          leagueName: payload.name,
          entryType: 'annual_license',
          description: `Annual Organization License${
            payload.includesAllTournaments ? ' + All-Tournaments Access' : ' (Solo)'
          } (${payload.shortCode} · ${payload.licenseStartsAt} to ${payload.licenseExpiresAt})`.slice(
            0,
            240
          ),
          creatorEmail: cleanEmail,
          amountCents: initialLicenseTotalCents,
          ...(payload.tournamentCredits > 0 ? { creditsDelta: payload.tournamentCredits } : {}),
          currency: billingConfig.currency,
          status: payload.annualFeePaid ? 'paid' : 'unpaid',
          paymentMethod: 'manual',
          createdAt: nowIso,
          ...(payload.annualFeePaid ? { paidAt: nowIso } : {}),
        };
        batch.set(doc(db, 'billing_ledger', ledgerId), ledgerEntry);
      }

      await batch.commit();
      return { ok: true, league: payload };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const renewLeagueAnnualLicense = async (
    leagueId: string,
    options?: {
      amountCents?: number;
      paymentMethod?: BillingPaymentMethod;
      referenceNote?: string;
      markPaid?: boolean;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can renew league licenses.' };
    }
    const target = leagues.find((l) => l.id === leagueId);
    if (!target) return { ok: false, error: 'League not found.' };

    const nowIso = new Date().toISOString();
    const todayStr = nowIso.slice(0, 10);
    const baseDate =
      target.licenseExpiresAt && target.licenseExpiresAt > todayStr
        ? new Date(`${target.licenseExpiresAt}T00:00:00Z`)
        : new Date();
    const nextExpiry = new Date(baseDate);
    nextExpiry.setFullYear(nextExpiry.getFullYear() + 1);
    const nextExpiryStr = nextExpiry.toISOString().slice(0, 10);

    const defaultRenewalCents =
      target.annualFeeCents +
      (target.includesAllTournaments
        ? target.allAccessFeeCents ?? billingConfig.defaultAllAccessFeeCents
        : 0);
    const amountCents =
      options?.amountCents !== undefined
        ? Math.max(0, Math.round(options.amountCents))
        : defaultRenewalCents;
    const markPaid = options?.markPaid !== false;
    const ledgerId = `ren_${leagueId}_${Date.now().toString(36)}`.slice(0, 120);

    const updatedLeague: LeagueOrganization = {
      ...target,
      licenseStatus: 'active',
      licenseStartsAt: target.licenseExpiresAt > todayStr ? target.licenseStartsAt : todayStr,
      licenseExpiresAt: nextExpiryStr,
      annualFeePaid: markPaid,
      updatedAt: nowIso,
    };

    const ledgerEntry: BillingLedgerEntry = {
      id: ledgerId,
      leagueId: target.id,
      leagueName: target.name,
      entryType: 'annual_license',
      description: `Annual License Renewal${
        target.includesAllTournaments ? ' + All-Tournaments Access' : ' (Solo)'
      } (${target.shortCode} · valid until ${nextExpiryStr})`.slice(0, 240),
      creatorEmail: target.contactEmail,
      amountCents,
      currency: billingConfig.currency,
      status: markPaid ? 'paid' : 'unpaid',
      paymentMethod: options?.paymentMethod || 'manual',
      ...(options?.referenceNote?.trim()
        ? { referenceNote: options.referenceNote.trim().slice(0, 240) }
        : {}),
      createdAt: nowIso,
      ...(markPaid ? { paidAt: nowIso } : {}),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'leagues', target.id), updatedLeague);
      batch.set(doc(db, 'billing_ledger', ledgerId), ledgerEntry);
      await batch.commit();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const grantLeagueCredits = async (
    leagueId: string,
    creditsToAdd: number,
    options?: {
      amountCents?: number;
      paymentMethod?: BillingPaymentMethod;
      referenceNote?: string;
      markPaid?: boolean;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can grant tournament credits.' };
    }
    const target = leagues.find((l) => l.id === leagueId);
    if (!target) return { ok: false, error: 'League not found.' };

    const safeDelta = Math.max(1, Math.min(1000, Math.round(creditsToAdd)));
    const nowIso = new Date().toISOString();
    const amountCents =
      options?.amountCents !== undefined
        ? Math.max(0, Math.round(options.amountCents))
        : safeDelta * target.perTournamentFeeCents;
    const markPaid = options?.markPaid !== false;
    const ledgerId = `crd_${leagueId}_${Date.now().toString(36)}`.slice(0, 120);

    const updatedLeague: LeagueOrganization = {
      ...target,
      tournamentCredits: Math.min(10000, target.tournamentCredits + safeDelta),
      updatedAt: nowIso,
    };

    const ledgerEntry: BillingLedgerEntry = {
      id: ledgerId,
      leagueId: target.id,
      leagueName: target.name,
      entryType: 'credit_pack',
      description: `Added ${safeDelta} tournament credit${safeDelta === 1 ? '' : 's'} (${target.shortCode})`.slice(0, 240),
      creatorEmail: target.contactEmail,
      amountCents,
      creditsDelta: safeDelta,
      currency: billingConfig.currency,
      status: markPaid ? 'paid' : 'unpaid',
      paymentMethod: options?.paymentMethod || 'manual',
      ...(options?.referenceNote?.trim()
        ? { referenceNote: options.referenceNote.trim().slice(0, 240) }
        : {}),
      createdAt: nowIso,
      ...(markPaid ? { paidAt: nowIso } : {}),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'leagues', target.id), updatedLeague);
      batch.set(doc(db, 'billing_ledger', ledgerId), ledgerEntry);
      await batch.commit();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const deleteLeague = async (leagueId: string): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can delete leagues.' };
    }
    try {
      await deleteDoc(doc(db, 'leagues', leagueId));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const recordManualLedgerPayment = async (input: {
    leagueId: string;
    entryType: BillingLedgerEntry['entryType'];
    description: string;
    amountCents: number;
    creditsDelta?: number;
    paymentMethod: BillingPaymentMethod;
    status: BillingLedgerStatus;
    referenceNote?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can record billing entries.' };
    }
    const target = leagues.find((l) => l.id === input.leagueId);
    if (!target) return { ok: false, error: 'Selected league not found.' };

    const nowIso = new Date().toISOString();
    const ledgerId = `pay_${target.id}_${Date.now().toString(36)}`.slice(0, 120);
    const entry: BillingLedgerEntry = {
      id: ledgerId,
      leagueId: target.id,
      leagueName: target.name,
      entryType: input.entryType,
      description: (input.description || `${target.shortCode} billing adjustment`).trim().slice(0, 240),
      creatorEmail: target.contactEmail,
      amountCents: Math.round(input.amountCents),
      ...(input.creditsDelta ? { creditsDelta: Math.round(input.creditsDelta) } : {}),
      currency: billingConfig.currency,
      status: input.status,
      paymentMethod: input.paymentMethod,
      ...(input.referenceNote?.trim()
        ? { referenceNote: input.referenceNote.trim().slice(0, 240) }
        : {}),
      createdAt: nowIso,
      ...(input.status === 'paid' ? { paidAt: nowIso } : {}),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'billing_ledger', ledgerId), entry);

      if (input.entryType === 'payment' && input.status === 'paid' && input.amountCents > 0) {
        batch.set(doc(db, 'leagues', target.id), {
          ...target,
          unbilledFeesCents: Math.max(0, target.unbilledFeesCents - Math.round(input.amountCents)),
          updatedAt: nowIso,
        });
      }

      await batch.commit();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const updateLedgerEntryStatus = async (
    entryId: string,
    status: BillingLedgerStatus,
    paymentMethod?: BillingPaymentMethod,
    referenceNote?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can update ledger statuses.' };
    }
    const entry = billingLedger.find((e) => e.id === entryId);
    if (!entry) return { ok: false, error: 'Ledger entry not found.' };

    const nowIso = new Date().toISOString();
    const updatedEntry: BillingLedgerEntry = {
      ...entry,
      status,
      ...(paymentMethod ? { paymentMethod } : {}),
      ...(referenceNote !== undefined
        ? referenceNote.trim()
          ? { referenceNote: referenceNote.trim().slice(0, 240) }
          : {}
        : {}),
      ...(status === 'paid' ? { paidAt: nowIso } : {}),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'billing_ledger', entryId), updatedEntry);

      // Adjust league unbilledFeesCents when transitioning tournament_fee unpaid <-> paid/waived
      const league = leagues.find((l) => l.id === entry.leagueId);
      if (league && entry.entryType === 'tournament_fee') {
        let deltaUnbilled = 0;
        if (entry.status === 'unpaid' && (status === 'paid' || status === 'waived')) {
          deltaUnbilled = -Math.max(0, entry.amountCents);
        } else if ((entry.status === 'paid' || entry.status === 'waived') && status === 'unpaid') {
          deltaUnbilled = Math.max(0, entry.amountCents);
        }
        if (deltaUnbilled !== 0) {
          batch.set(doc(db, 'leagues', league.id), {
            ...league,
            unbilledFeesCents: Math.max(0, league.unbilledFeesCents + deltaUnbilled),
            updatedAt: nowIso,
          });
        }
      }

      await batch.commit();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const validateLicenseCode = async (
    rawCode: string
  ): Promise<{ ok: boolean; licenseCode?: LicenseCode; error?: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) {
      return { ok: false, error: 'Sign in with Google first to validate your licensing code.' };
    }
    const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64);
    if (cleanCode.length < 3) {
      return { ok: false, error: 'Enter a valid licensing code (at least 3 characters).' };
    }

    try {
      const snap = await getDoc(doc(db, 'license_codes', cleanCode));
      if (!snap.exists()) {
        return { ok: false, error: `Licensing code "${cleanCode}" was not found.` };
      }
      const data = snap.data() as LicenseCode;
      if (!data.isActive) {
        return { ok: false, error: `Licensing code "${cleanCode}" is currently inactive.` };
      }
      const todayStr = new Date().toISOString().slice(0, 10);
      if (data.expiresAt && data.expiresAt < todayStr) {
        return { ok: false, error: `Licensing code "${cleanCode}" expired on ${data.expiresAt}.` };
      }
      if (data.maxRedemptions > 0 && data.redemptionsCount >= data.maxRedemptions) {
        return {
          ok: false,
          error: `Licensing code "${cleanCode}" has reached its maximum number of redemptions.`,
        };
      }
      return { ok: true, licenseCode: data };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const saveLicenseCode = async (input: {
    code: string;
    label: string;
    leagueId?: string;
    leagueName?: string;
    feeCents?: number;
    creditsPerRedemption?: number;
    maxRedemptions?: number;
    expiresAt?: string;
    isActive?: boolean;
  }): Promise<{ ok: boolean; licenseCode?: LicenseCode; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can manage licensing codes.' };
    }
    const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64);
    const cleanLabel = input.label.trim().slice(0, 120);
    if (cleanCode.length < 3) {
      return {
        ok: false,
        error: 'Licensing code must be 3–64 characters using letters, numbers, hyphens, or underscores.',
      };
    }
    if (!cleanLabel) {
      return { ok: false, error: 'Please enter a label/description for this licensing code.' };
    }

    const existing = licenseCodes.find((c) => c.code === cleanCode);
    const nowIso = new Date().toISOString();
    const payload: LicenseCode = {
      code: cleanCode,
      label: cleanLabel,
      ...(input.leagueId?.trim() ? { leagueId: input.leagueId.trim().slice(0, 100) } : {}),
      ...(input.leagueName?.trim() ? { leagueName: input.leagueName.trim().slice(0, 120) } : {}),
      feeCents: Math.max(
        0,
        Math.min(
          10_000_000,
          Math.round(
            input.feeCents !== undefined
              ? input.feeCents
              : existing?.feeCents ?? billingConfig.defaultPerTournamentFeeCents
          )
        )
      ),
      creditsPerRedemption: Math.max(
        0,
        Math.min(1000, Math.round(input.creditsPerRedemption ?? existing?.creditsPerRedemption ?? 1))
      ),
      maxRedemptions: Math.max(
        0,
        Math.min(100_000, Math.round(input.maxRedemptions ?? existing?.maxRedemptions ?? 0))
      ),
      redemptionsCount: existing?.redemptionsCount ?? 0,
      ...(input.expiresAt?.trim() ? { expiresAt: input.expiresAt.trim().slice(0, 32) } : {}),
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : existing?.isActive ?? true,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    try {
      await setDoc(doc(db, 'license_codes', cleanCode), payload);
      return { ok: true, licenseCode: payload };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const toggleLicenseCodeActive = async (
    code: string,
    isActive: boolean
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can update licensing codes.' };
    }
    const cleanCode = code.trim().toUpperCase();
    const existing = licenseCodes.find((c) => c.code === cleanCode);
    if (!existing) return { ok: false, error: 'Licensing code not found.' };

    try {
      await setDoc(doc(db, 'license_codes', cleanCode), {
        ...existing,
        isActive,
        updatedAt: new Date().toISOString(),
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const deleteLicenseCode = async (code: string): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can delete licensing codes.' };
    }
    const cleanCode = code.trim().toUpperCase();
    try {
      await deleteDoc(doc(db, 'license_codes', cleanCode));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const submitBillingRequest = async (input: {
    requestType: BillingRequestType;
    leagueId?: string;
    leagueName: string;
    licenseCode?: string;
    includesAllTournaments?: boolean;
    creditsRequested: number;
    amountCents: number;
    paymentMethod: BillingRequestPaymentMethod;
    referenceNote?: string;
    stripeSessionId?: string;
  }): Promise<{ ok: boolean; request?: BillingRequest; error?: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || !currentUser.email) {
      return { ok: false, error: 'Please sign in with Google first.' };
    }
    const cleanLeagueName = input.leagueName.trim().slice(0, 120);
    if (!cleanLeagueName) {
      return { ok: false, error: 'League or organization name is required.' };
    }
    const cleanLicenseCode = input.licenseCode
      ? input.licenseCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 64)
      : '';
    const nowIso = new Date().toISOString();
    const requestId = `breq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`.slice(0, 120);

    const payload: BillingRequest = {
      id: requestId,
      requesterEmail: currentUser.email.toLowerCase(),
      requesterUid: currentUser.uid,
      ...(input.leagueId?.trim() ? { leagueId: input.leagueId.trim().slice(0, 128) } : {}),
      leagueName: cleanLeagueName,
      ...(cleanLicenseCode ? { licenseCode: cleanLicenseCode } : {}),
      requestType: input.requestType,
      ...(input.includesAllTournaments !== undefined
        ? { includesAllTournaments: Boolean(input.includesAllTournaments) }
        : {}),
      creditsRequested: Math.max(0, Math.min(10000, Math.round(input.creditsRequested || 0))),
      amountCents: Math.max(0, Math.min(100_000_000, Math.round(input.amountCents || 0))),
      currency: billingConfig.currency,
      paymentMethod: input.paymentMethod,
      ...(input.referenceNote?.trim() ? { referenceNote: input.referenceNote.trim().slice(0, 400) } : {}),
      ...(input.stripeSessionId?.trim() ? { stripeSessionId: input.stripeSessionId.trim().slice(0, 200) } : {}),
      status: 'pending',
      createdAt: nowIso,
    };

    try {
      await setDoc(doc(db, 'billing_requests', requestId), payload);
      return { ok: true, request: payload };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const resolveBillingRequest = async (
    requestId: string,
    decision: 'approved' | 'rejected',
    options?: {
      paymentMethod?: BillingPaymentMethod;
      referenceNote?: string;
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return { ok: false, error: 'Only the main site administrator can resolve billing requests.' };
    }
    const req = billingRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, error: 'Billing request not found.' };
    if (req.status !== 'pending') {
      return { ok: false, error: 'This request has already been resolved.' };
    }

    const nowIso = new Date().toISOString();
    const todayStr = nowIso.slice(0, 10);
    const resolvedReq: BillingRequest = {
      ...req,
      status: decision,
      resolvedAt: nowIso,
      resolvedBy: userEmailLower,
    };

    if (decision === 'rejected') {
      try {
        await setDoc(doc(db, 'billing_requests', requestId), resolvedReq);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: extractSaveErrorMessage(err) };
      }
    }

    const payMethod: BillingPaymentMethod =
      options?.paymentMethod ||
      (req.paymentMethod === 'cheque' ? 'manual' : req.paymentMethod);

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'billing_requests', requestId), resolvedReq);

      let targetLeague =
        (req.leagueId ? leagues.find((l) => l.id === req.leagueId) : undefined) ||
        leagues.find((l) => l.name.toLowerCase() === req.leagueName.toLowerCase());

      if (req.requestType === 'individual_tournament') {
        const requesterEmailLower = req.requesterEmail.toLowerCase();
        const existingCreator = approvedCreators.find((c) => c.email === requesterEmailLower);
        const grantedCredits = Math.max(1, req.creditsRequested || 1);
        const creatorPayload: ApprovedCreator = {
          email: requesterEmailLower,
          label: existingCreator?.label || 'Individual Tournament Pass',
          ...(existingCreator?.leagueId
            ? { leagueId: existingCreator.leagueId, leagueName: existingCreator.leagueName }
            : {}),
          role: existingCreator?.role || 'organizer',
          ...(existingCreator?.licenseCode ? { licenseCode: existingCreator.licenseCode } : {}),
          paidUnlock: true,
          unlockedAt: existingCreator?.unlockedAt || nowIso,
          tournamentCredits: Math.min(
            10_000,
            (existingCreator?.tournamentCredits || 0) + grantedCredits
          ),
          tournamentsCreatedCount: existingCreator?.tournamentsCreatedCount || 0,
          unlimitedAccess: Boolean(existingCreator?.unlimitedAccess),
          addedBy: existingCreator?.addedBy || userEmailLower,
          addedAt: existingCreator?.addedAt || nowIso,
          updatedAt: nowIso,
        };
        batch.set(doc(db, 'tournament_creators', requesterEmailLower), creatorPayload);
      } else if (req.requestType === 'organizer_unlock') {
        const requesterEmailLower = req.requesterEmail.toLowerCase();
        const existingCreator = approvedCreators.find((c) => c.email === requesterEmailLower);
        const grantedCredits = Math.max(1, req.creditsRequested || 1);
        const creatorPayload: ApprovedCreator = {
          email: requesterEmailLower,
          label:
            existingCreator?.label ||
            (req.licenseCode ? `Unlocked via ${req.licenseCode}` : 'Paid Organizer'),
          ...(targetLeague?.id
            ? { leagueId: targetLeague.id, leagueName: targetLeague.name }
            : existingCreator?.leagueId
            ? { leagueId: existingCreator.leagueId, leagueName: existingCreator.leagueName }
            : {}),
          role: existingCreator?.role || 'organizer',
          ...(req.licenseCode ? { licenseCode: req.licenseCode } : {}),
          paidUnlock: true,
          unlockedAt: existingCreator?.unlockedAt || nowIso,
          tournamentCredits: Math.min(
            10_000,
            (existingCreator?.tournamentCredits || 0) + grantedCredits
          ),
          tournamentsCreatedCount: existingCreator?.tournamentsCreatedCount || 0,
          unlimitedAccess: Boolean(existingCreator?.unlimitedAccess),
          addedBy: existingCreator?.addedBy || userEmailLower,
          addedAt: existingCreator?.addedAt || nowIso,
          updatedAt: nowIso,
        };
        batch.set(doc(db, 'tournament_creators', requesterEmailLower), creatorPayload);

        if (req.licenseCode) {
          const codeDoc = licenseCodes.find((c) => c.code === req.licenseCode);
          if (codeDoc) {
            batch.set(doc(db, 'license_codes', codeDoc.code), {
              ...codeDoc,
              redemptionsCount: Math.min(100_000, codeDoc.redemptionsCount + 1),
              updatedAt: nowIso,
            });
          }
        }
      } else if (req.requestType === 'new_league' && !targetLeague) {
        const nextYr = new Date();
        nextYr.setFullYear(nextYr.getFullYear() + 1);
        const expiryStr = nextYr.toISOString().slice(0, 10);
        const slug = req.leagueName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 42);
        const newLeagueId = `${slug || 'league'}-${Math.random().toString(36).slice(2, 6)}`;
        const shortCode =
          req.leagueName
            .split(/\s+/)
            .map((w) => w[0] || '')
            .join('')
            .toUpperCase()
            .slice(0, 8) || 'LG';

        targetLeague = {
          id: newLeagueId,
          name: req.leagueName,
          shortCode,
          contactEmail: req.requesterEmail.toLowerCase(),
          billingModel: 'credits',
          licenseStatus: 'active',
          licenseStartsAt: todayStr,
          licenseExpiresAt: expiryStr,
          annualFeeCents: billingConfig.defaultAnnualFeeCents,
          annualFeePaid: true,
          includesAllTournaments: Boolean(req.includesAllTournaments),
          allAccessFeeCents: billingConfig.defaultAllAccessFeeCents,
          perTournamentFeeCents: billingConfig.defaultPerTournamentFeeCents,
          tournamentCredits: req.includesAllTournaments ? 0 : req.creditsRequested,
          tournamentsCreatedCount: 0,
          unbilledFeesCents: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        batch.set(doc(db, 'leagues', newLeagueId), targetLeague);

        // Also approve & link requester in tournament_creators
        const requesterEmailLower = req.requesterEmail.toLowerCase();
        const existingCreator = approvedCreators.find((c) => c.email === requesterEmailLower);
        const creatorPayload: ApprovedCreator = {
          email: requesterEmailLower,
          label: `${req.leagueName} Admin`,
          leagueId: newLeagueId,
          leagueName: req.leagueName,
          role: 'league_admin',
          paidUnlock: true,
          unlockedAt: existingCreator?.unlockedAt || nowIso,
          tournamentCredits: existingCreator?.tournamentCredits || 0,
          tournamentsCreatedCount: existingCreator?.tournamentsCreatedCount || 0,
          unlimitedAccess: Boolean(existingCreator?.unlimitedAccess),
          addedBy: existingCreator?.addedBy || userEmailLower,
          addedAt: existingCreator?.addedAt || nowIso,
          updatedAt: nowIso,
        };
        batch.set(doc(db, 'tournament_creators', requesterEmailLower), creatorPayload);
      } else if (targetLeague) {
        const nextLeague: LeagueOrganization = { ...targetLeague, updatedAt: nowIso };
        if (req.requestType === 'annual_renewal' || req.requestType === 'new_league') {
          const baseDate =
            targetLeague.licenseExpiresAt && targetLeague.licenseExpiresAt > todayStr
              ? new Date(`${targetLeague.licenseExpiresAt}T00:00:00Z`)
              : new Date();
          const nextYr = new Date(baseDate);
          nextYr.setFullYear(nextYr.getFullYear() + 1);
          nextLeague.licenseStatus = 'active';
          nextLeague.annualFeePaid = true;
          nextLeague.licenseStartsAt =
            targetLeague.licenseExpiresAt > todayStr ? targetLeague.licenseStartsAt : todayStr;
          nextLeague.licenseExpiresAt = nextYr.toISOString().slice(0, 10);
          if (req.includesAllTournaments !== undefined) {
            nextLeague.includesAllTournaments = Boolean(req.includesAllTournaments);
          }
          if (req.creditsRequested > 0 && !nextLeague.includesAllTournaments) {
            nextLeague.tournamentCredits = targetLeague.tournamentCredits + req.creditsRequested;
          }
        } else if (req.requestType === 'upgrade_all_access') {
          nextLeague.includesAllTournaments = true;
          nextLeague.licenseStatus = 'active';
          nextLeague.annualFeePaid = true;
        } else if (req.requestType === 'credit_pack') {
          nextLeague.tournamentCredits =
            targetLeague.tournamentCredits + Math.max(0, req.creditsRequested);
        } else if (req.requestType === 'invoice_payment') {
          nextLeague.unbilledFeesCents = Math.max(
            0,
            targetLeague.unbilledFeesCents - req.amountCents
          );
        }
        batch.set(doc(db, 'leagues', targetLeague.id), nextLeague);
      } else if (req.requestType === 'credit_pack') {
        const requesterEmailLower = req.requesterEmail.toLowerCase();
        const existingCreator = approvedCreators.find((c) => c.email === requesterEmailLower);
        const creatorPayload: ApprovedCreator = {
          email: requesterEmailLower,
          label: existingCreator?.label || 'Organizer Credit Pack',
          role: existingCreator?.role || 'organizer',
          paidUnlock: true,
          unlockedAt: existingCreator?.unlockedAt || nowIso,
          tournamentCredits: Math.min(
            10_000,
            (existingCreator?.tournamentCredits || 0) + Math.max(1, req.creditsRequested)
          ),
          tournamentsCreatedCount: existingCreator?.tournamentsCreatedCount || 0,
          unlimitedAccess: Boolean(existingCreator?.unlimitedAccess),
          addedBy: existingCreator?.addedBy || userEmailLower,
          addedAt: existingCreator?.addedAt || nowIso,
          updatedAt: nowIso,
        };
        batch.set(doc(db, 'tournament_creators', requesterEmailLower), creatorPayload);
      }

      const ledgerId = `req_${requestId}_${Date.now().toString(36)}`.slice(0, 120);
      const entryType: BillingLedgerEntry['entryType'] =
        req.requestType === 'annual_renewal' ||
        req.requestType === 'new_league' ||
        req.requestType === 'upgrade_all_access'
          ? 'annual_license'
          : req.requestType === 'credit_pack' || req.requestType === 'individual_tournament'
          ? 'credit_pack'
          : 'payment';

      const ledgerDesc =
        req.requestType === 'individual_tournament'
          ? `Individual Tournament Pass (${req.creditsRequested} tournament${
              req.creditsRequested === 1 ? '' : 's'
            }, No Org License)`
          : req.requestType === 'organizer_unlock'
          ? `Organizer Access Unlock${req.licenseCode ? ` · Code ${req.licenseCode}` : ''}`
          : req.requestType === 'upgrade_all_access'
          ? `Upgraded to All-Tournaments Access (${req.leagueName})`
          : req.requestType === 'new_league' || req.requestType === 'annual_renewal'
          ? `Approved ${req.requestType.replace(/_/g, ' ')}${
              req.includesAllTournaments ? ' + All-Tournaments Access' : ' (Solo License)'
            } (${req.leagueName})${
              req.creditsRequested > 0 ? ` + ${req.creditsRequested} credits` : ''
            }`
          : `Approved ${req.requestType.replace(/_/g, ' ')} (${req.leagueName})${
              req.creditsRequested > 0 ? ` + ${req.creditsRequested} credits` : ''
            }`;

      const ledgerPayload: BillingLedgerEntry = {
        id: ledgerId,
        leagueId:
          req.requestType === 'individual_tournament'
            ? 'individual_pass'
            : targetLeague?.id || req.leagueId || 'organizer_pass',
        leagueName: targetLeague?.name || req.leagueName,
        entryType,
        description: ledgerDesc.slice(0, 240),
        creatorEmail: req.requesterEmail.toLowerCase(),
        amountCents: req.amountCents,
        ...(req.creditsRequested > 0 ? { creditsDelta: req.creditsRequested } : {}),
        currency: req.currency,
        status: 'paid',
        paymentMethod: payMethod,
        ...(req.stripeSessionId ? { stripeSessionId: req.stripeSessionId } : {}),
        ...(options?.referenceNote?.trim() || req.referenceNote?.trim()
          ? {
              referenceNote: (options?.referenceNote?.trim() || req.referenceNote?.trim() || '').slice(
                0,
                240
              ),
            }
          : {}),
        createdAt: nowIso,
        paidAt: nowIso,
      };
      batch.set(doc(db, 'billing_ledger', ledgerId), ledgerPayload);

      await batch.commit();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const startStripeCheckout = async (input: {
    requestType: BillingRequestType;
    leagueId?: string;
    leagueName: string;
    licenseCode?: string;
    includesAllTournaments?: boolean;
    creditsCount: number;
    amountCents: number;
    description?: string;
  }): Promise<{ ok: boolean; url?: string; error?: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified) {
      return { ok: false, error: 'Please sign in with Google before checking out.' };
    }
    try {
      const idToken = await currentUser.getIdToken();
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const resp = await fetch('/api/billing/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          requestType: input.requestType,
          leagueId: input.leagueId || '',
          leagueName: input.leagueName,
          licenseCode: input.licenseCode || '',
          ...(input.includesAllTournaments !== undefined
            ? { includesAllTournaments: Boolean(input.includesAllTournaments) }
            : {}),
          creditsCount: input.creditsCount,
          amountCents: input.amountCents,
          currency: billingConfig.currency,
          description: input.description,
          successUrl: `${origin}/?billing_status=success`,
          cancelUrl: `${origin}/?billing_status=cancelled`,
        }),
      });
      const json = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !json.url) {
        return { ok: false, error: json.error || 'Unable to launch Stripe Checkout.' };
      }
      return { ok: true, url: json.url };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const verifyStripeSession = async (
    sessionId: string
  ): Promise<{
    ok: boolean;
    paid?: boolean;
    recorded?: boolean;
    amountTotal?: number;
    currency?: string;
    metadata?: Record<string, string>;
    error?: string;
  }> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.emailVerified || !currentUser.email) {
      return { ok: false, error: 'Sign in with Google to verify your checkout session.' };
    }
    try {
      const idToken = await currentUser.getIdToken();
      const resp = await fetch('/api/billing/verify-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ sessionId }),
      });
      const data = (await resp.json()) as {
        paid?: boolean;
        amountTotal?: number;
        currency?: string;
        metadata?: Record<string, string>;
        error?: string;
      };
      if (!resp.ok) {
        return { ok: false, error: data.error || 'Could not verify payment session.' };
      }
      let recorded = false;
      const handledKey = `thub_stripe_recorded_${sessionId}`;
      const alreadyTracked =
        (typeof window !== 'undefined' && localStorage.getItem(handledKey) === '1') ||
        billingRequests.some((r) => r.stripeSessionId === sessionId);

      if (data.paid && !alreadyTracked) {
        const meta = data.metadata || {};
        const reqType = (meta.requestType as BillingRequestType) || 'organizer_unlock';
        const creditsRequested = Math.max(0, Number(meta.creditsCount || 0) || 0);
        const leagueName = meta.leagueName || myLeague?.name || 'Organizer Creation Pass';
        const leagueId = meta.leagueId || myLeague?.id;
        const licenseCode = meta.licenseCode || '';
        const metaAllAccess =
          meta.includesAllTournaments === 'true'
            ? true
            : meta.includesAllTournaments === 'false'
            ? false
            : undefined;
        const submitRes = await submitBillingRequest({
          requestType: reqType,
          leagueId,
          leagueName,
          licenseCode,
          ...(metaAllAccess !== undefined ? { includesAllTournaments: metaAllAccess } : {}),
          creditsRequested,
          amountCents: data.amountTotal || 0,
          paymentMethod: 'stripe',
          stripeSessionId: sessionId,
          referenceNote: `Stripe Checkout Verified (${formatCurrencyCents(
            data.amountTotal || 0,
            data.currency === 'USD' ? 'USD' : 'CAD'
          )})${licenseCode ? ` · Code: ${licenseCode}` : ''}`,
        });
        if (submitRes.ok) {
          recorded = true;
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(handledKey, '1');
            } catch {}
          }
          if (isSuperAdmin && submitRes.request) {
            await resolveBillingRequest(submitRes.request.id, 'approved', {
              paymentMethod: 'stripe',
              referenceNote: `Stripe Session ${sessionId}`,
            });
          }
        }
      }

      return {
        ok: true,
        paid: Boolean(data.paid),
        recorded,
        amountTotal: data.amountTotal,
        currency: data.currency,
        metadata: data.metadata,
      };
    } catch (err) {
      return { ok: false, error: extractSaveErrorMessage(err) };
    }
  };

  const addCoConvenor = async (
    rawEmail: string,
    rawLabel?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!isOwnerOfCurrent) {
      return { ok: false, error: 'Only the tournament owner can invite co-convenors.' };
    }
    const email = rawEmail.trim().toLowerCase();
    const label = (rawLabel || '').trim().slice(0, 80);

    if (!email || email.length > 128 || !EMAIL_REGEX.test(email)) {
      return { ok: false, error: 'Please enter a valid Google email address.' };
    }
    if (email === userEmailLower) {
      return { ok: false, error: `${email} is already the tournament owner.` };
    }

    // Legacy tournament path without ownerUid uses /convenors/{email}
    if (!rawTournament.ownerUid && activeTournamentId === LEGACY_TOURNAMENT_DOC_ID) {
      const payload: CoConvenor = {
        email,
        ...(label ? { label } : {}),
        addedBy: userEmailLower || MAIN_SITE_ADMIN_EMAIL,
        addedAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'convenors', email), payload);
        return { ok: true };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `convenors/${email}`);
        return { ok: false, error: extractSaveErrorMessage(err) };
      }
    }

    const currentList = tournament.collaboratorEmails || [];
    if (currentList.includes(email)) {
      return { ok: false, error: `${email} already has co-convenor access.` };
    }
    if (currentList.length >= 20) {
      return { ok: false, error: 'Maximum of 20 co-convenors per tournament reached.' };
    }

    await saveTournament({
      ...tournament,
      collaboratorEmails: [...currentList, email],
    });
    return { ok: true };
  };

  const removeCoConvenor = async (rawEmail: string) => {
    if (!isOwnerOfCurrent) {
      handleFirestoreError(
        new Error('Only the tournament owner can revoke co-convenor access.'),
        OperationType.DELETE,
        `tournaments/${activeTournamentId || ''}`
      );
    }
    const email = rawEmail.trim().toLowerCase();
    if (!rawTournament.ownerUid && activeTournamentId === LEGACY_TOURNAMENT_DOC_ID) {
      try {
        await deleteDoc(doc(db, 'convenors', email));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `convenors/${email}`);
      }
      return;
    }

    const updated = (tournament.collaboratorEmails || []).filter((e) => e !== email);
    await saveTournament({
      ...tournament,
      collaboratorEmails: updated,
    });
  };

  const normalizePoolSlotsByPool = (teamsList: Team[], isDirectBracket: boolean): Team[] => {
    if (isDirectBracket) {
      return [...teamsList]
        .sort((a, b) => a.seed - b.seed)
        .map((t) => ({
          ...t,
          pool: 'DRAW',
          poolSlot: `#${t.seed}`,
        }));
    }

    const byPool = new Map<string, Team[]>();
    for (const t of teamsList) {
      const p = t.pool && t.pool !== 'DRAW' && t.pool !== 'NONE' ? t.pool : 'A';
      const arr = byPool.get(p) || [];
      arr.push({ ...t, pool: p });
      byPool.set(p, arr);
    }

    const normalizedById = new Map<string, Team>();
    for (const [poolId, pTeams] of byPool.entries()) {
      const sorted = [...pTeams].sort(
        (a, b) => getPoolSlotPosition(a) - getPoolSlotPosition(b) || a.seed - b.seed
      );
      sorted.forEach((team, idx) => {
        normalizedById.set(team.id, {
          ...team,
          pool: poolId,
          poolSlot: `${poolId}${idx + 1}`,
        });
      });
    }

    return [...teamsList]
      .map((t) => normalizedById.get(t.id) || t)
      .sort((a, b) => a.seed - b.seed);
  };

  const syncScheduleAfterRosterChange = (params: {
    nextTeams: Team[];
    nextStruct: TournamentStructureConfig;
    prevMatches: Match[];
    prevRepools?: RepoolDefinition[];
    affectedPools?: string[];
    removedTeamId?: string;
    movedOutTeamPools?: Array<{ teamId: string; fromPool: string }>;
  }): { matches: Match[]; repools: RepoolDefinition[] } => {
    const {
      nextTeams,
      nextStruct,
      prevMatches,
      prevRepools,
      affectedPools = [],
      removedTeamId,
      movedOutTeamPools = [],
    } = params;

    const venues =
      tournament.venues && tournament.venues.length > 0 ? tournament.venues : DEFAULT_VENUES;
    const dayLabels =
      tournament.dayLabels && tournament.dayLabels.length > 0
        ? tournament.dayLabels
        : DEFAULT_DAY_LABELS;

    const hasScored = hasAnyScoredOrLiveMatch(prevMatches);
    const isManualOrCustom = nextStruct.formatMode === 'custom';

    // When no matches have scores/live play yet and format is managed, cleanly rebuild draw & schedule
    if (!hasScored && !isManualOrCustom) {
      const generated = generateMatchesForConfig(nextStruct, nextTeams, venues, dayLabels);
      return {
        matches: generated.matches,
        repools: generated.repools || [],
      };
    }

    // Preserve scored/live matches; strip only unplayed pool/roster matches for removed or moved teams
    let workingMatches = [...prevMatches];

    if (removedTeamId) {
      workingMatches = workingMatches
        .filter((m) => {
          const involvesRemoved = m.team1Id === removedTeamId || m.team2Id === removedTeamId;
          if (!involvesRemoved) return true;
          const isUnplayed =
            m.status === 'scheduled' && (!Array.isArray(m.sets) || m.sets.length === 0);
          return !isUnplayed;
        })
        .map((m) => {
          if (m.team1Id !== removedTeamId && m.team2Id !== removedTeamId) return m;
          const cleaned: Match = {
            ...m,
            team1Id: m.team1Id === removedTeamId ? 'TBD' : m.team1Id,
            team2Id: m.team2Id === removedTeamId ? 'TBD' : m.team2Id,
          };
          if (cleaned.winnerId === removedTeamId) delete cleaned.winnerId;
          if (cleaned.loserId === removedTeamId) delete cleaned.loserId;
          return cleaned;
        });
    }

    if (movedOutTeamPools.length > 0) {
      workingMatches = workingMatches.filter((m) => {
        if (m.stage !== 'pool') return true;
        const isUnplayed =
          m.status === 'scheduled' && (!Array.isArray(m.sets) || m.sets.length === 0);
        if (!isUnplayed) return true;
        const movedMatch = movedOutTeamPools.some(
          (mv) =>
            m.pool === mv.fromPool && (m.team1Id === mv.teamId || m.team2Id === mv.teamId)
        );
        return !movedMatch;
      });
    }

    const poolsToSchedule = Array.from(
      new Set(affectedPools.filter((p) => p && p !== 'DRAW' && p !== 'NONE'))
    );
    if (poolsToSchedule.length > 0) {
      workingMatches = appendPoolMatchesForTeams({
        affectedPools: poolsToSchedule,
        teams: nextTeams,
        existingMatches: workingMatches,
        config: nextStruct,
        venues,
        dayLabels,
      });
    }

    return {
      matches: workingMatches,
      repools: prevRepools || tournament.structureConfig?.repools || [],
    };
  };

  const updateTeam = async (teamId: string, updates: Partial<Team>) => {
    const updatedTeams = tournament.teams.map((t) =>
      t.id === teamId ? { ...t, ...updates } : t
    );
    await saveTournament(
      { ...tournament, teams: updatedTeams },
      { allowLogoClearForTeamIds: updates.logoUrl !== undefined ? [teamId] : [] }
    );
  };

  const saveTeamWithPlacement = async (
    teamId: string,
    updates: Partial<Team>,
    placement?: { seed?: number; pool?: PoolId; poolPosition?: number }
  ) => {
    const currentTeam = tournament.teams.find((t) => t.id === teamId);
    if (!currentTeam) return;

    const baseStruct = sanitizeStructureConfig(
      tournament.structureConfig,
      tournament.format,
      tournament.teams
    );
    const curMode = baseStruct.formatMode || tournament.format;
    const isDirectBracket =
      curMode === 'bracket_only' || curMode === 'double_elimination';
    const isPowerPool = curMode === 'power_pools_bracket';
    const poolCount = Math.max(1, baseStruct.poolCount || 4);

    const targetSeed =
      placement?.seed !== undefined
        ? Math.max(1, Math.min(tournament.teams.length, Math.round(placement.seed)))
        : currentTeam.seed;
    const seedChanged = targetSeed !== currentTeam.seed;

    const oldPool = currentTeam.pool;
    const oldPos = getPoolSlotPosition(currentTeam);
    const targetPool = isDirectBracket ? 'DRAW' : placement?.pool || currentTeam.pool;
    const targetPos =
      isDirectBracket
        ? targetSeed
        : placement?.poolPosition !== undefined
        ? Math.max(1, Math.round(placement.poolPosition))
        : oldPos;
    const poolChanged = !isDirectBracket && targetPool !== oldPool;
    const posChanged = !isDirectBracket && targetPos !== oldPos;

    // Profile-only edit (no seed, pool, or pool position changed)
    if (!seedChanged && !poolChanged && !posChanged) {
      const updatedTeams = tournament.teams.map((t) =>
        t.id === teamId ? { ...t, ...updates } : t
      );
      await saveTournament(
        { ...tournament, teams: updatedTeams },
        { allowLogoClearForTeamIds: updates.logoUrl !== undefined ? [teamId] : [] }
      );
      return;
    }

    let workingTeams = tournament.teams.map((t) =>
      t.id === teamId ? { ...t, ...updates } : { ...t }
    );
    const editedTeam = workingTeams.find((t) => t.id === teamId)!;
    const movedOutTeamPools: Array<{ teamId: string; fromPool: string }> = [];
    const affectedPools = new Set<string>();

    // Case 1: Only Seed changed (and Pool/Position were not independently overridden)
    if (seedChanged && !poolChanged && !posChanged) {
      const seedHolder = workingTeams.find(
        (t) => t.seed === targetSeed && t.id !== teamId
      );
      if (seedHolder) {
        const prevHolderPool = seedHolder.pool;
        const prevHolderSlot = seedHolder.poolSlot;
        const prevHolderSeed = seedHolder.seed;

        seedHolder.seed = currentTeam.seed;
        seedHolder.pool = oldPool;
        seedHolder.poolSlot = currentTeam.poolSlot;

        editedTeam.seed = prevHolderSeed;
        editedTeam.pool = prevHolderPool;
        editedTeam.poolSlot = prevHolderSlot;

        if (!isDirectBracket && oldPool !== prevHolderPool) {
          affectedPools.add(oldPool);
          affectedPools.add(prevHolderPool);
          movedOutTeamPools.push(
            { teamId: editedTeam.id, fromPool: oldPool },
            { teamId: seedHolder.id, fromPool: prevHolderPool }
          );
        }
      } else {
        const slotInfo = isDirectBracket
          ? { pool: 'DRAW', slot: `#${targetSeed}` }
          : getPoolAndSlotForSeed(
              targetSeed,
              workingTeams.length,
              poolCount,
              isPowerPool
            );
        editedTeam.seed = targetSeed;
        editedTeam.pool = slotInfo.pool;
        editedTeam.poolSlot = slotInfo.slot;
        if (!isDirectBracket) {
          affectedPools.add(oldPool);
          affectedPools.add(slotInfo.pool);
          if (oldPool !== slotInfo.pool) {
            movedOutTeamPools.push({ teamId: editedTeam.id, fromPool: oldPool });
          }
        }
      }
    } else {
      // Case 2: Explicit Pool and/or Pool Position edit (optionally alongside a Seed edit)
      if (seedChanged) {
        const seedHolder = workingTeams.find(
          (t) => t.seed === targetSeed && t.id !== teamId
        );
        if (seedHolder) {
          seedHolder.seed = currentTeam.seed;
        }
        editedTeam.seed = targetSeed;
      }

      if (!isDirectBracket && (poolChanged || posChanged)) {
        const destPoolTeams = workingTeams.filter(
          (t) => t.pool === targetPool && t.id !== teamId
        );
        const slotHolder = destPoolTeams.find(
          (t) => getPoolSlotPosition(t) === targetPos
        );

        if (poolChanged) {
          affectedPools.add(oldPool);
          affectedPools.add(targetPool);
          movedOutTeamPools.push({ teamId: editedTeam.id, fromPool: oldPool });

          if (slotHolder) {
            // Swap pool & slot position directly between the two teams
            const holderOrigSlot = slotHolder.poolSlot;
            slotHolder.pool = oldPool;
            slotHolder.poolSlot = currentTeam.poolSlot;
            movedOutTeamPools.push({ teamId: slotHolder.id, fromPool: targetPool });

            editedTeam.pool = targetPool;
            editedTeam.poolSlot = holderOrigSlot || `${targetPool}${targetPos}`;
          } else {
            // Move into targetPool at chosen position (e.g. Add to End) & compact both pools
            destPoolTeams
              .filter((t) => getPoolSlotPosition(t) >= targetPos)
              .forEach((t) => {
                t.poolSlot = `${targetPool}${getPoolSlotPosition(t) + 1}`;
              });
            editedTeam.pool = targetPool;
            editedTeam.poolSlot = `${targetPool}${targetPos}`;
          }
        } else if (posChanged) {
          // Reorder inside same pool
          affectedPools.add(targetPool);
          if (slotHolder) {
            const holderOrigSlot = slotHolder.poolSlot;
            slotHolder.poolSlot = currentTeam.poolSlot;
            editedTeam.poolSlot = holderOrigSlot || `${targetPool}${targetPos}`;
          } else {
            editedTeam.poolSlot = `${targetPool}${targetPos}`;
          }
        }
      }
    }

    const finalTeams = normalizePoolSlotsByPool(workingTeams, isDirectBracket);
    const nextStruct: TournamentStructureConfig = {
      ...baseStruct,
      teamCount: finalTeams.length,
    };

    const syncedSchedule = syncScheduleAfterRosterChange({
      nextTeams: finalTeams,
      nextStruct,
      prevMatches: tournament.matches,
      prevRepools: tournament.structureConfig?.repools,
      affectedPools: Array.from(affectedPools),
      movedOutTeamPools,
    });

    const finalStruct: TournamentStructureConfig = {
      ...nextStruct,
      repools: syncedSchedule.repools,
    };

    lastAutoAdvanceSigRef.current = '';
    await saveTournament(
      {
        ...tournament,
        structureConfig: finalStruct,
        teams: finalTeams,
        matches: syncedSchedule.matches,
      },
      { allowLogoClearForTeamIds: updates.logoUrl !== undefined ? [teamId] : [] }
    );
  };

  const saveTeamWithSeed = async (
    teamId: string,
    updates: Partial<Team>,
    newSeed?: number
  ) => {
    await saveTeamWithPlacement(
      teamId,
      updates,
      newSeed !== undefined ? { seed: newSeed } : undefined
    );
  };

  const updateTeamSeed = async (teamId: string, newSeed: number) => {
    const currentTeam = tournament.teams.find((t) => t.id === teamId);
    if (!currentTeam || currentTeam.seed === newSeed) return;
    await saveTeamWithPlacement(teamId, {}, { seed: newSeed });
  };

  const addCustomTeam = async (teamData: {
    schoolName: string;
    teamNickname?: string;
    association?: string;
    seed?: number;
    pool?: PoolId;
    poolPosition?: number;
    logoUrl?: string;
    accentColor?: string;
    isQualified?: boolean;
  }) => {
    if (tournament.teams.length >= 64) {
      throw new Error('Maximum limit of 64 teams reached.');
    }

    const baseStruct = sanitizeStructureConfig(
      tournament.structureConfig,
      tournament.format,
      tournament.teams
    );
    const curMode = baseStruct.formatMode || tournament.format;
    const isDirectBracket =
      curMode === 'bracket_only' || curMode === 'double_elimination';
    const isPowerPool = curMode === 'power_pools_bracket';
    const poolCount = Math.max(1, baseStruct.poolCount || 4);

    const nextCount = tournament.teams.length + 1;
    const desiredSeed =
      teamData.seed !== undefined
        ? Math.max(1, Math.min(nextCount, Math.round(teamData.seed)))
        : nextCount;

    // Shift existing seeds >= desiredSeed upward by 1 so seeds remain contiguous 1..nextCount
    const shiftedTeams = tournament.teams.map((t) =>
      t.seed >= desiredSeed ? { ...t, seed: t.seed + 1 } : { ...t }
    );

    const defaultSlot = isDirectBracket
      ? { pool: 'DRAW', slot: `#${desiredSeed}` }
      : getPoolAndSlotForSeed(desiredSeed, nextCount, poolCount, isPowerPool);

    const chosenPool = isDirectBracket
      ? 'DRAW'
      : teamData.pool && teamData.pool !== 'DRAW' && teamData.pool !== 'NONE'
      ? teamData.pool
      : defaultSlot.pool || 'A';

    const existingInPool = shiftedTeams.filter((t) => t.pool === chosenPool);
    const chosenPos = isDirectBracket
      ? desiredSeed
      : teamData.poolPosition !== undefined
      ? Math.max(1, Math.min(existingInPool.length + 1, Math.round(teamData.poolPosition)))
      : existingInPool.length + 1;

    if (!isDirectBracket && chosenPos <= existingInPool.length) {
      shiftedTeams.forEach((t) => {
        if (t.pool === chosenPool && getPoolSlotPosition(t) >= chosenPos) {
          t.poolSlot = `${chosenPool}${getPoolSlotPosition(t) + 1}`;
        }
      });
    }

    const poolSlot = isDirectBracket
      ? `#${desiredSeed}`
      : `${chosenPool}${chosenPos}`;

    const trimmedSchool = teamData.schoolName.trim();
    const nickname = (teamData.teamNickname || '').trim();
    const fullName = nickname ? `${trimmedSchool} ${nickname}` : trimmedSchool;
    const palette = TEAM_COLOR_PALETTES[(desiredSeed - 1) % TEAM_COLOR_PALETTES.length];
    const uniqueId = `T-${Date.now().toString(36).slice(-4)}-${desiredSeed}-${Math.floor(
      Math.random() * 90 + 10
    )}`;

    const newTeam: Team = {
      id: uniqueId,
      seed: desiredSeed,
      pool: chosenPool,
      poolSlot,
      name: fullName,
      schoolName: trimmedSchool,
      teamNickname: nickname,
      association: teamData.association || 'Open Division',
      logoUrl: teamData.logoUrl || '',
      accentColor: teamData.accentColor || palette.primary,
      isQualified: teamData.isQualified !== false,
    };

    const normalizedTeams = normalizePoolSlotsByPool(
      [...shiftedTeams, newTeam],
      isDirectBracket
    );

    const nextStruct: TournamentStructureConfig = {
      ...baseStruct,
      teamCount: normalizedTeams.length,
    };

    const syncedSchedule = syncScheduleAfterRosterChange({
      nextTeams: normalizedTeams,
      nextStruct,
      prevMatches: tournament.matches,
      prevRepools: tournament.structureConfig?.repools,
      affectedPools: isDirectBracket ? [] : [chosenPool],
    });

    const finalStruct: TournamentStructureConfig = {
      ...nextStruct,
      repools: syncedSchedule.repools,
    };

    lastAutoAdvanceSigRef.current = '';
    await saveTournament({
      ...tournament,
      structureConfig: finalStruct,
      teams: normalizedTeams,
      matches: syncedSchedule.matches,
    });
  };

  const addTeam = async (teamData: {
    schoolName: string;
    teamNickname?: string;
    association?: string;
    seed?: number;
    pool?: PoolId;
    poolPosition?: number;
    logoUrl?: string;
    accentColor?: string;
    isQualified?: boolean;
  }) => {
    const trimmedSchool = teamData.schoolName.trim();
    const nickname = (teamData.teamNickname || '').trim();
    const fullName = nickname ? `${trimmedSchool} ${nickname}` : trimmedSchool;
    const targetSeed = teamData.seed;

    // Adding beyond current team count expands seeds 1..N -> 1..N+1 and auto-schedules
    if (targetSeed !== undefined && targetSeed > tournament.teams.length) {
      await addCustomTeam(teamData);
      return;
    }

    let targetTeam: Team | undefined;
    if (targetSeed !== undefined) {
      targetTeam = tournament.teams.find((t) => t.seed === targetSeed);
    } else {
      targetTeam = tournament.teams.find((t) => !t.isQualified || t.name.includes('TBD'));
    }

    // If an open placeholder slot was targeted (not yet confirmed), fill that slot and apply placement
    if (targetTeam && (!targetTeam.isQualified || targetTeam.name.includes('TBD'))) {
      await saveTeamWithPlacement(
        targetTeam.id,
        {
          schoolName: trimmedSchool,
          teamNickname: nickname,
          name: fullName,
          association: teamData.association || 'Open Division',
          logoUrl: teamData.logoUrl || '',
          accentColor:
            teamData.accentColor || tournament.theme?.primary || '#0b2341',
          isQualified: teamData.isQualified !== false,
        },
        {
          seed: targetSeed ?? targetTeam.seed,
          pool: teamData.pool,
          poolPosition: teamData.poolPosition,
        }
      );
      return;
    }

    // Otherwise expand roster & shift seeds cleanly (never silently overwrite an existing team)
    await addCustomTeam(teamData);
  };

  const removeTeam = async (teamId: string) => {
    const target = tournament.teams.find((t) => t.id === teamId);
    if (!target) return;
    const updatedTeams = tournament.teams.map((t) => {
      if (t.id === teamId) {
        return {
          ...t,
          schoolName: `Qualifier ${t.seed}`,
          teamNickname: '',
          name: `Seed ${t.seed} (TBD)`,
          logoUrl: '',
          isQualified: false,
        };
      }
      return t;
    });
    await saveTournament(
      { ...tournament, teams: updatedTeams },
      { allowLogoClearForTeamIds: [teamId] }
    );
  };

  const deleteTeamById = async (teamId: string) => {
    if (tournament.teams.length <= 2) {
      throw new Error('Tournament must have at least 2 team slots.');
    }

    const baseStruct = sanitizeStructureConfig(
      tournament.structureConfig,
      tournament.format,
      tournament.teams
    );
    const curMode = baseStruct.formatMode || tournament.format;
    const isDirectBracket =
      curMode === 'bracket_only' || curMode === 'double_elimination';

    const remainingRaw = tournament.teams
      .filter((t) => t.id !== teamId)
      .sort((a, b) => a.seed - b.seed)
      .map((t, idx) => ({ ...t, seed: idx + 1 }));

    const remainingNormalized = normalizePoolSlotsByPool(remainingRaw, isDirectBracket);

    const nextStruct: TournamentStructureConfig = {
      ...baseStruct,
      teamCount: remainingNormalized.length,
    };

    const syncedSchedule = syncScheduleAfterRosterChange({
      nextTeams: remainingNormalized,
      nextStruct,
      prevMatches: tournament.matches,
      prevRepools: tournament.structureConfig?.repools,
      removedTeamId: teamId,
    });

    const finalStructAfterDel: TournamentStructureConfig = {
      ...nextStruct,
      repools: syncedSchedule.repools,
    };

    lastAutoAdvanceSigRef.current = '';
    await saveTournament(
      {
        ...tournament,
        structureConfig: finalStructAfterDel,
        teams: remainingNormalized,
        matches: syncedSchedule.matches,
      },
      { allowLogoClearForTeamIds: [teamId] }
    );
  };

  const rebalancePoolsBySeed = async () => {
    const baseStruct = sanitizeStructureConfig(
      tournament.structureConfig,
      tournament.format,
      tournament.teams
    );
    const curMode = baseStruct.formatMode || tournament.format;
    const isDirectBracket =
      curMode === 'bracket_only' || curMode === 'double_elimination';
    const isPowerPool = curMode === 'power_pools_bracket';
    const poolCount = Math.max(1, baseStruct.poolCount || 4);

    const sortedBySeed = [...tournament.teams]
      .sort((a, b) => a.seed - b.seed)
      .map((t, idx) => ({ ...t, seed: idx + 1 }));

    const movedOutTeamPools: Array<{ teamId: string; fromPool: string }> = [];
    const affectedPools = new Set<string>();

    const rebalanced = sortedBySeed.map((t) => {
      const slotInfo = isDirectBracket
        ? { pool: 'DRAW', slot: `#${t.seed}` }
        : getPoolAndSlotForSeed(t.seed, sortedBySeed.length, poolCount, isPowerPool);
      if (!isDirectBracket && t.pool !== slotInfo.pool) {
        affectedPools.add(t.pool);
        affectedPools.add(slotInfo.pool);
        movedOutTeamPools.push({ teamId: t.id, fromPool: t.pool });
      }
      return {
        ...t,
        pool: slotInfo.pool,
        poolSlot: slotInfo.slot,
      };
    });

    const nextStruct: TournamentStructureConfig = {
      ...baseStruct,
      teamCount: rebalanced.length,
    };

    const syncedSchedule = syncScheduleAfterRosterChange({
      nextTeams: rebalanced,
      nextStruct,
      prevMatches: tournament.matches,
      prevRepools: tournament.structureConfig?.repools,
      affectedPools: Array.from(affectedPools),
      movedOutTeamPools,
    });

    const finalStructRebal: TournamentStructureConfig = {
      ...nextStruct,
      repools: syncedSchedule.repools,
    };

    lastAutoAdvanceSigRef.current = '';
    await saveTournament({
      ...tournament,
      structureConfig: finalStructRebal,
      teams: rebalanced,
      matches: syncedSchedule.matches,
    });
  };

  const updateMatchScore = async (
    matchId: string,
    sets: SetScore[],
    status: MatchStatus = 'final',
    notes?: string,
    court?: string
  ) => {
    if (isPreviewModeRef.current) {
      throw new Error(
        'Score entry is disabled in Setup Preview Mode. Purchase and upload live to record match scores.'
      );
    }
    const updatedMatches = tournament.matches.map((m) => {
      if (m.id !== matchId) return m;

      const calc = calculateSetsAndPoints({ ...m, sets, status });
      return {
        ...m,
        sets,
        status,
        team1SetsWon: calc.team1Sets,
        team2SetsWon: calc.team2Sets,
        winnerId: status === 'final' ? calc.winnerId : undefined,
        loserId: status === 'final' ? calc.loserId : undefined,
        notes: notes !== undefined ? notes : m.notes,
        court: court !== undefined ? court : m.court,
      };
    });

    await saveTournament({ ...tournament, matches: updatedMatches });
  };

  const updateMatch = async (matchId: string, updates: Partial<Match>) => {
    const safeUpdates: Partial<Match> = isPreviewModeRef.current
      ? (({
          sets: _s,
          status: _st,
          team1SetsWon: _w1,
          team2SetsWon: _w2,
          winnerId: _wi,
          loserId: _li,
          ...setupFields
        }) => setupFields)(updates)
      : updates;

    const updatedMatches = tournament.matches.map((m) => {
      if (m.id !== matchId) return m;
      const merged = { ...m, ...safeUpdates };
      if (safeUpdates.day !== undefined && !safeUpdates.dayLabel) {
        merged.dayLabel =
          tournament.dayLabels?.find((d) => d.day === safeUpdates.day)?.label ||
          `Day ${safeUpdates.day}`;
      }
      if (!isPreviewModeRef.current) {
        if (merged.status !== 'final') {
          merged.winnerId = undefined;
          merged.loserId = undefined;
        } else if (safeUpdates.sets || safeUpdates.bestOf || safeUpdates.status) {
          const calc = calculateSetsAndPoints(merged);
          merged.team1SetsWon = calc.team1Sets;
          merged.team2SetsWon = calc.team2Sets;
          merged.winnerId = calc.winnerId;
          merged.loserId = calc.loserId;
        }
      }
      return merged;
    });
    await saveTournament({ ...tournament, matches: updatedMatches });
  };

  const addCustomMatch = async (matchData: {
    stage: Match['stage'];
    pool?: string;
    name?: string;
    day: number;
    time: string;
    court: string;
    team1Id: string;
    team2Id: string;
    bestOf: 1 | 3 | 5;
    challengeTargetRank?: number;
    challengeStage?: 'pool' | 'repool';
    roundName?: string;
    bracketSide?: 'championship' | 'consolation';
    roundIndex?: number;
  }): Promise<Match> => {
    if (tournament.matches.length >= 320) {
      throw new Error('Maximum match limit (320) reached.');
    }
    const nextNum = tournament.matches.length + 1;
    const prefix = matchData.stage === 'tiebreaker_playoff' ? 'CHAL' : 'CUSTOM';
    const id = `${prefix}-${Date.now().toString(36).slice(-4)}-${nextNum}`;
    const dayLabel =
      tournament.dayLabels?.find((d) => d.day === matchData.day)?.label ||
      `Day ${matchData.day}`;

    const newMatch: Match = {
      id,
      stage: matchData.stage,
      ...(matchData.pool ? { pool: matchData.pool } : {}),
      matchNumber: `M${nextNum}`,
      ...(matchData.name ? { name: matchData.name } : {}),
      day: matchData.day,
      dayLabel,
      time: matchData.time || '9:00 AM',
      court: matchData.court || tournament.venues[0] || 'Court 1',
      team1Id: matchData.team1Id || 'TBD',
      team2Id: matchData.team2Id || 'TBD',
      bestOf: matchData.bestOf || 3,
      ...(typeof matchData.challengeTargetRank === 'number'
        ? { challengeTargetRank: matchData.challengeTargetRank }
        : {}),
      ...(matchData.challengeStage ? { challengeStage: matchData.challengeStage } : {}),
      ...(matchData.bracketSide ? { bracketSide: matchData.bracketSide } : {}),
      ...(typeof matchData.roundIndex === 'number' ? { roundIndex: matchData.roundIndex } : {}),
      ...(matchData.roundName ? { roundName: matchData.roundName } : {}),
      status: 'scheduled',
      sets: [],
    };

    await saveTournament({
      ...tournament,
      matches: [...tournament.matches, newMatch],
    });
    return newMatch;
  };

  const deleteMatch = async (matchId: string) => {
    const updatedMatches = tournament.matches.filter((m) => m.id !== matchId);
    await saveTournament({ ...tournament, matches: updatedMatches });
  };

  const updateMatchCourt = async (matchId: string, court: string) => {
    const updatedMatches = tournament.matches.map((m) =>
      m.id === matchId ? { ...m, court } : m
    );
    await saveTournament({ ...tournament, matches: updatedMatches });
  };

  const updateVenues = async (newVenues: string[], applyToMatches: boolean = false) => {
    const oldVenues =
      tournament.venues && tournament.venues.length > 0 ? tournament.venues : DEFAULT_VENUES;
    let updatedMatches = tournament.matches;

    if (applyToMatches) {
      updatedMatches = assignDefaultCourts(tournament.matches, newVenues);
    } else {
      const renameMap = new Map<string, string>();
      oldVenues.forEach((oldV, idx) => {
        const newV = newVenues[idx];
        if (oldV && newV && oldV !== newV) {
          renameMap.set(oldV, newV);
        }
      });

      if (renameMap.size > 0) {
        updatedMatches = tournament.matches.map((m) => {
          if (m.court && renameMap.has(m.court)) {
            return { ...m, court: renameMap.get(m.court)! };
          }
          return m;
        });
      }
    }

    await saveTournament({ ...tournament, venues: newVenues, matches: updatedMatches });
  };

  const applyVenuesToSchedule = async (venuesToUse?: string[]) => {
    const v = venuesToUse || tournament.venues || DEFAULT_VENUES;
    const updatedMatches = assignDefaultCourts(tournament.matches, v);
    await saveTournament({ ...tournament, venues: v, matches: updatedMatches });
  };

  const updateDayLabels = async (dayLabels: DayConfig[], syncMatches: boolean = true) => {
    const cleanDays = sanitizeDayLabels(dayLabels);
    const updatedMatches = syncMatches
      ? tournament.matches.map((m) => {
          const matchedDay = cleanDays.find((d) => d.day === m.day);
          return matchedDay ? { ...m, dayLabel: matchedDay.label } : m;
        })
      : tournament.matches;
    await saveTournament({ ...tournament, dayLabels: cleanDays, matches: updatedMatches });
  };

  const resetMatchScore = async (matchId: string) => {
    if (isPreviewModeRef.current) {
      throw new Error(
        'Score editing is disabled in Setup Preview Mode. Purchase and upload live to record or reset scores.'
      );
    }
    const updatedMatches = tournament.matches.map((m) => {
      if (m.id !== matchId) return m;
      return {
        ...m,
        sets: [],
        status: 'scheduled' as const,
        team1SetsWon: 0,
        team2SetsWon: 0,
        winnerId: undefined,
        loserId: undefined,
        notes: undefined,
      };
    });

    await saveTournament({ ...tournament, matches: updatedMatches });
  };

  const applyTournamentFormatConfig = async (
    config: TournamentStructureConfig,
    preserveTeams: boolean = true
  ) => {
    lastAutoAdvanceSigRef.current = '';
    const nextTournament = createTournamentFromConfig(
      config,
      {
        id: tournament.id,
        name: tournament.name,
        subtitle: tournament.subtitle,
        classification: tournament.classification,
        gender: tournament.gender,
        year: tournament.year,
        dates: tournament.dates,
        location: tournament.location,
        mainVenue: tournament.mainVenue,
        venues: tournament.venues,
        logoUrl: isPreviewModeRef.current ? tournament.logoUrl : rawTournament.logoUrl || tournament.logoUrl,
        theme: tournament.theme,
        dayLabels: tournament.dayLabels,
        tiebreakConfig: tournament.tiebreakConfig,
        rulesContent: tournament.rulesContent,
        ownerUid: tournament.ownerUid,
        ownerEmail: tournament.ownerEmail,
        collaboratorEmails: tournament.collaboratorEmails,
        createdAt: tournament.createdAt,
        isSkeletonMode: preserveTeams ? tournament.isSkeletonMode : true,
      },
      tournament.teams,
      preserveTeams
    );
    await saveTournament(nextTournament);
  };

  const setTournamentFormat = async (format: TournamentFormat) => {
    const config = getStructureForFormat(format);
    await applyTournamentFormatConfig(config, true);
  };

  const resetToSkeleton = async () => {
    lastAutoAdvanceSigRef.current = '';
    const skeleton = createSkeletonTournament(tournament.format);
    await saveTournament({
      ...skeleton,
      id: tournament.id,
      ownerUid: tournament.ownerUid,
      ownerEmail: tournament.ownerEmail,
      collaboratorEmails: tournament.collaboratorEmails,
      createdAt: tournament.createdAt,
    });
  };

  const loadDemoData = async () => {
    lastAutoAdvanceSigRef.current = '';
    const demo = createDemoTournament(tournament.format, tournament.structureConfig, {
      id: tournament.id,
      name: tournament.name,
      subtitle: tournament.subtitle,
      classification: tournament.classification,
      gender: tournament.gender,
      year: tournament.year,
      dates: tournament.dates,
      location: tournament.location,
      mainVenue: tournament.mainVenue,
      venues: tournament.venues,
      theme: tournament.theme,
      dayLabels: tournament.dayLabels,
      tiebreakConfig: tournament.tiebreakConfig,
      rulesContent: tournament.rulesContent,
      ownerUid: tournament.ownerUid,
      ownerEmail: tournament.ownerEmail,
      collaboratorEmails: tournament.collaboratorEmails,
      createdAt: tournament.createdAt,
      logoUrl: isPreviewModeRef.current ? tournament.logoUrl : rawTournament.logoUrl || tournament.logoUrl,
    });
    await saveTournament(demo);
  };

  const importTournamentJson = async (jsonString: string): Promise<boolean> => {
    try {
      const parsed = JSON.parse(jsonString);
      if (!parsed.teams || !parsed.matches) {
        throw new Error('Invalid format');
      }
      const clean = sanitizeTournamentData(parsed, tournament.id || activeTournamentId || 'championship-2026');
      clean.id = tournament.id;
      clean.ownerUid = tournament.ownerUid;
      clean.ownerEmail = tournament.ownerEmail;
      clean.collaboratorEmails = tournament.collaboratorEmails;
      clean.createdAt = tournament.createdAt;
      await saveTournament(clean);
      return true;
    } catch (e) {
      console.error('Failed to import JSON', e);
      return false;
    }
  };

  const updateTournamentInfo = async (info: Partial<TournamentData>) => {
    await saveTournament(
      { ...tournament, ...info },
      { allowBrandLogoClear: info.logoUrl !== undefined && info.logoUrl === '' }
    );
  };

  const updateTheme = async (theme: TournamentTheme) => {
    await saveTournament({ ...tournament, theme: sanitizeTheme(theme) });
  };

  const updateTiebreakConfig = async (tiebreakConfig: TiebreakConfig) => {
    await saveTournament({
      ...tournament,
      tiebreakConfig: sanitizeTiebreakConfig(tiebreakConfig),
    });
  };

  const updateRulesContent = async (rulesContent: TournamentRulesConfig) => {
    await saveTournament({
      ...tournament,
      rulesContent: sanitizeRulesContent(rulesContent),
    });
  };

  return (
    <TournamentContext.Provider
      value={{
        activeTournamentId,
        homeView,
        designSectionTarget,
        clearDesignSectionTarget,
        designPlanTarget,
        clearDesignPlanTarget,
        isPreviewMode,
        previewReturnToBilling,
        savedPreviewDrafts,
        activePreviewDraftId,
        previewLastSavedAt,
        createStudioDraft,
        setCreateStudioDraft,
        enterTournamentPreview,
        saveCurrentPreviewDraft,
        resumePreviewDraft,
        deletePreviewDraft,
        uploadPreviewDraft,
        exitTournamentPreview,
        clearPreviewReturnToBilling,
        openTournament,
        openDesignPage,
        openSiteAdminSettings,
        goHome,
        getShareableUrl,
        tournamentNotFound,
        tournament,
        myTournaments,
        myTournamentsLoading,
        myTournamentsError,
        allSiteTournaments,
        allSiteTournamentsLoading,
        allSiteTournamentsError,
        createTournament,
        deleteTournament,
        isAuthenticated,
        isAdmin,
        isPrimaryAdmin,
        isSuperAdmin,
        canCreateTournament,
        licenseBlockReason,
        creatorAccessMode,
        approvedCreators,
        creatorControlError,
        siteDefaults,
        billingConfig,
        billingControlError,
        leagues,
        myLeague,
        myCreatorRecord,
        licenseCodes,
        billingLedger,
        billingRequests,
        stripeEnabled,
        authReady,
        userEmail,
        userDisplayName,
        userPhotoUrl,
        convenorEmail: userEmail,
        convenorUid,
        coConvenors,
        loginError,
        authPopupBlocked,
        canUseRedirectAuth,
        isLoading,
        isCloudConnected,
        cloudStatus,
        cloudError,
        loginWithGoogle,
        loginWithGoogleRedirect,
        logout,
        setCreatorAccessMode,
        saveSiteDefaults,
        saveBillingConfig,
        addApprovedCreator,
        updateApprovedCreatorLeague,
        grantCreatorCredits,
        removeApprovedCreator,
        validateLicenseCode,
        saveLicenseCode,
        toggleLicenseCodeActive,
        deleteLicenseCode,
        saveLeague,
        renewLeagueAnnualLicense,
        grantLeagueCredits,
        deleteLeague,
        recordManualLedgerPayment,
        updateLedgerEntryStatus,
        submitBillingRequest,
        resolveBillingRequest,
        startStripeCheckout,
        verifyStripeSession,
        addCoConvenor,
        removeCoConvenor,
        updateTeam,
        updateTeamSeed,
        saveTeamWithSeed,
        saveTeamWithPlacement,
        addTeam,
        addCustomTeam,
        rebalancePoolsBySeed,
        removeTeam,
        deleteTeamById,
        updateMatchScore,
        updateMatch,
        addCustomMatch,
        deleteMatch,
        updateMatchCourt,
        updateVenues,
        applyVenuesToSchedule,
        updateDayLabels,
        resetMatchScore,
        setTournamentFormat,
        applyTournamentFormatConfig,
        resetToSkeleton,
        loadDemoData,
        importTournamentJson,
        updateTournamentInfo,
        updateTheme,
        updateTiebreakConfig,
        updateRulesContent,
        standingsByPool,
        repoolStandingsByPool,
        teamsMap,
        matchesMap,
      }}
    >
      {children}
    </TournamentContext.Provider>
  );
};

export const useTournament = () => {
  const context = useContext(TournamentContext);
  if (!context) {
    throw new Error('useTournament must be used within a TournamentProvider');
  }
  return context;
};
