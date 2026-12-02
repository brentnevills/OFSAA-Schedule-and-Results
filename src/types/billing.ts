export type BillingCurrency = 'CAD' | 'USD';

export type LeagueBillingModel = 'credits' | 'invoice';

export type LeagueLicenseStatus = 'active' | 'pending' | 'expired' | 'suspended';

export interface BillingConfigSettings {
  defaultAnnualFeeCents: number;
  defaultAllAccessFeeCents: number;
  defaultPerTournamentFeeCents: number;
  defaultIndividualTournamentFeeCents: number;
  currency: BillingCurrency;
  enforceLicensing: boolean;
  allowPayAsYouGoInvoicing: boolean;
  paymentInstructions: string;
  updatedAt: string;
}

export interface LeagueOrganization {
  id: string;
  name: string;
  shortCode: string;
  contactName?: string;
  contactEmail: string;
  billingModel: LeagueBillingModel;
  licenseStatus: LeagueLicenseStatus;
  licenseStartsAt: string; // YYYY-MM-DD
  licenseExpiresAt: string; // YYYY-MM-DD
  annualFeeCents: number;
  annualFeePaid: boolean;
  includesAllTournaments?: boolean;
  allAccessFeeCents?: number;
  perTournamentFeeCents: number;
  tournamentCredits: number;
  tournamentsCreatedCount: number;
  unbilledFeesCents: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BillingLedgerEntryType =
  | 'annual_license'
  | 'tournament_fee'
  | 'credit_pack'
  | 'payment'
  | 'adjustment';

export type BillingLedgerStatus = 'paid' | 'unpaid' | 'credited' | 'waived';

export type BillingPaymentMethod =
  | 'stripe'
  | 'etransfer'
  | 'invoice_po'
  | 'credit'
  | 'manual';

export interface BillingLedgerEntry {
  id: string;
  leagueId: string;
  leagueName: string;
  entryType: BillingLedgerEntryType;
  description: string;
  tournamentId?: string;
  tournamentName?: string;
  creatorEmail: string;
  amountCents: number;
  creditsDelta?: number;
  currency: BillingCurrency;
  status: BillingLedgerStatus;
  paymentMethod: BillingPaymentMethod;
  stripeSessionId?: string;
  referenceNote?: string;
  createdAt: string;
  paidAt?: string;
}

export type BillingRequestType =
  | 'individual_tournament'
  | 'organizer_unlock'
  | 'new_league'
  | 'annual_renewal'
  | 'upgrade_all_access'
  | 'credit_pack'
  | 'invoice_payment';

export type BillingRequestPaymentMethod = 'etransfer' | 'invoice_po' | 'cheque' | 'stripe';

export interface LicenseCode {
  code: string;
  label: string;
  leagueId?: string;
  leagueName?: string;
  feeCents: number;
  creditsPerRedemption: number;
  maxRedemptions: number; // 0 = unlimited uses
  redemptionsCount: number;
  expiresAt?: string; // YYYY-MM-DD
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BillingRequest {
  id: string;
  requesterEmail: string;
  requesterUid: string;
  leagueId?: string;
  leagueName: string;
  licenseCode?: string;
  requestType: BillingRequestType;
  includesAllTournaments?: boolean;
  creditsRequested: number;
  amountCents: number;
  currency: BillingCurrency;
  paymentMethod: BillingRequestPaymentMethod;
  referenceNote?: string;
  stripeSessionId?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export function formatCurrencyCents(cents: number, currency: BillingCurrency = 'CAD'): string {
  const safe = Number.isFinite(cents) ? cents / 100 : 0;
  try {
    return new Intl.NumberFormat('en-CA', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `$${safe.toFixed(2)} ${currency}`;
  }
}
