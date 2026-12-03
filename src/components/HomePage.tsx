import React, { useState } from 'react';
import {
  DEFAULT_BILLING_CONFIG,
  DesignPlanTarget,
  useTournament,
} from '../context/TournamentContext';
import { formatCurrencyCents } from '../types/billing';
import { ScoreBoxMark } from './ScoreBoxBrand';
import { ArrowRight, Check, CreditCard, Mail, ShieldCheck, Trophy } from 'lucide-react';
import heroArenaImg from '../assets/images/tournament_arena_hero_1796248374597.jpg';
import courtsideTabletImg from '../assets/images/courtside_live_tablet_1796248375486.jpg';
import teamHuddleImg from '../assets/images/varsity_team_huddle_1796248375714.jpg';
import trophyCourtImg from '../assets/images/championship_trophy_court_1796248376143.jpg';

interface EditorialPhotoProps {
  src: string;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
}

const EditorialPhoto: React.FC<EditorialPhotoProps> = ({
  src,
  alt,
  aspectClass,
  fallbackTitle,
  fallbackSubtitle,
}) => {
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden rounded-xl bg-[#0b2341] border border-slate-200`}
    >
      {!hasError ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0b2341] via-[#12335c] to-[#07172b] text-white">
          <Trophy className="w-9 h-9 text-sky-400 mb-2.5" />
          <div className="font-display font-bold text-base">{fallbackTitle}</div>
          <div className="text-xs text-slate-300 mt-1 max-w-xs">{fallbackSubtitle}</div>
        </div>
      )}
    </div>
  );
};

const SUPPORTED_FORMATS = [
  {
    name: 'Pool Play → Bracket',
    detail: 'Round-robin pools seeding directly into Championship and Consolation playoffs.',
  },
  {
    name: 'Pools → Re-Pools → Bracket',
    detail: 'Stage 1 pools feed Stage 2 power re-pools before elimination brackets.',
  },
  {
    name: 'Power Pools → Bracket',
    detail: 'Top seeds compete in Power Pool A while lower pools contest crossover spots.',
  },
  {
    name: 'Pools → Placement Brackets',
    detail: 'Every team advances after pool play into Gold and Silver placement tiers.',
  },
  {
    name: 'Single-Elimination Bracket',
    detail: 'Direct seeded knockout bracket with optional Consolation and Bronze Final.',
  },
  {
    name: 'Double-Elimination Bracket',
    detail: 'Winners and Losers brackets where clubs must lose twice to exit.',
  },
  {
    name: 'Single Round-Robin Pools',
    detail: 'Pure round-robin competition crowned directly by standings and tiebreakers.',
  },
  {
    name: 'Double Round-Robin League',
    detail: 'Home-and-away double pool schedule crowned by final standings.',
  },
];

export const HomePage: React.FC = () => {
  const {
    isAuthenticated,
    isSuperAdmin,
    siteDefaults,
    billingConfig,
    stripeEnabled,
    myTournaments,
    openDesignPage,
    openSiteAdminSettings,
  } = useTournament();

  const [orgTierChoice, setOrgTierChoice] = useState<'solo' | 'all_access'>('all_access');

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const individualFeeCents =
    billingConfig.defaultIndividualTournamentFeeCents ??
    DEFAULT_BILLING_CONFIG.defaultIndividualTournamentFeeCents;
  const perEventCodeFeeCents =
    billingConfig.defaultPerTournamentFeeCents ??
    DEFAULT_BILLING_CONFIG.defaultPerTournamentFeeCents;
  const annualSoloFeeCents =
    billingConfig.defaultAnnualFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAnnualFeeCents;
  const allAccessAddonCents =
    billingConfig.defaultAllAccessFeeCents ?? DEFAULT_BILLING_CONFIG.defaultAllAccessFeeCents;
  const annualAllAccessFeeCents = annualSoloFeeCents + allAccessAddonCents;

  const brandName = siteDefaults.hubTitle?.trim() || 'ScoreBox';

  const openStudioSection = (
    section: 'create' | 'dashboard' | 'billing',
    plan?: DesignPlanTarget
  ) => {
    openDesignPage({ section, plan });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] text-slate-900">
      {/* Top Bar Contract: Brand wordmark — Nav links — Primary CTA */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ScoreBoxMark variant="light" className="h-6 w-auto shrink-0" />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0b2341] whitespace-nowrap">
              {brandName}
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToId('showcase')}
              className="hover:text-[#0b2341] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Showcase
            </button>
            <button
              type="button"
              onClick={() => scrollToId('formats')}
              className="hover:text-[#0b2341] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Formats
            </button>
            <button
              type="button"
              onClick={() => scrollToId('pricing')}
              className="hover:text-[#0b2341] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </button>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => openStudioSection('dashboard')}
                className="hover:text-[#0b2341] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                My Tournaments{myTournaments.length > 0 ? ` (${myTournaments.length})` : ''}
              </button>
            )}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={openSiteAdminSettings}
                className="hover:text-[#0b2341] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 font-semibold text-[#0b2341]"
              >
                Admin Settings
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openStudioSection('create')}
              className="px-4 py-2 text-xs font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Make Your Tournament
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Athletic Convenor &amp; Tournament Operations
              </div>

              <h1
                className="font-display font-extrabold tracking-tight text-[#0b2341] leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.35rem)', textWrap: 'balance' }}
              >
                Live pool play, tiebreakers, and brackets in one place.
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Build your tournament schedule, brand your draw with custom team logos and
                colors, and preview your setup free before paying. Publish live to unlock
                point-by-point match scoring and zero-login spectator links.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openStudioSection('create')}
                  className="px-5 py-3 text-sm font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Build &amp; Preview Setup</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToId('pricing')}
                  className="px-5 py-3 text-sm font-semibold text-[#0b2341] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  View Pricing
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <EditorialPhoto
                src={heroArenaImg}
                alt="Championship court and bleachers inside an athletic arena"
                aspectClass="aspect-16/10 lg:aspect-auto lg:min-h-[380px] lg:h-full"
                fallbackTitle="ScoreBox Live Championships"
                fallbackSubtitle="Pools, brackets, court assignments, and instant spectator scoreboards."
              />
            </div>
          </div>

          {/* 4-Column Metric Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
            {[
              { value: '2–64 Teams', label: 'Flexible seeded draws & pools' },
              { value: '8 Engines', label: 'Pool play, re-pools & brackets' },
              { value: 'Set-by-Set', label: 'Live scoring once published' },
              { value: 'Setup Preview', label: 'Configure free before purchase' },
            ].map((stat) => (
              <div key={stat.value} className="px-5 py-4">
                <div className="font-display text-lg font-extrabold text-[#0b2341] tabular-nums">
                  {stat.value}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">{stat.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Visual Showcase */}
        <section id="showcase" className="bg-white border-y border-slate-200 py-14 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                  Built for Weekend Tournaments
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight">
                  From setup preview to championship final.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openStudioSection('create')}
                className="text-sm font-semibold text-sky-700 hover:text-[#0b2341] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Start building in studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <article className="space-y-3">
                <EditorialPhoto
                  src={courtsideTabletImg}
                  alt="Scorekeeper entering match scores on a courtside tablet"
                  aspectClass="aspect-4/3"
                  fallbackTitle="Courtside Live Scoring"
                  fallbackSubtitle="Submit sets individually or mark final matches with automatic bracket advancement."
                />
                <h3 className="font-display text-base font-bold text-[#0b2341]">
                  Set-by-Set Court Scoring
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Once published live, scorekeepers submit scores set by set or point by point across every gym court simultaneously.
                </p>
              </article>

              <article className="space-y-3">
                <EditorialPhoto
                  src={teamHuddleImg}
                  alt="Coaches and athletes checking standings on mobile devices"
                  aspectClass="aspect-4/3"
                  fallbackTitle="Spectator Live Links"
                  fallbackSubtitle="Zero-login mobile access for coaches, athletes, and families."
                />
                <h3 className="font-display text-base font-bold text-[#0b2341]">
                  Zero-Login Spectator Links
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Share one tournament link with teams and families so everyone sees updated standings, gym courts, and start times live.
                </p>
              </article>

              <article className="space-y-3">
                <EditorialPhoto
                  src={trophyCourtImg}
                  alt="Championship trophy ready on center court"
                  aspectClass="aspect-4/3"
                  fallbackTitle="Ranked Tiebreakers"
                  fallbackSubtitle="Automatic OFSAA/FIVB or custom ranked tiebreaker resolution."
                />
                <h3 className="font-display text-base font-bold text-[#0b2341]">
                  Ranked Custom Tiebreakers
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Select and rank any tiebreaker steps—pool-wide, tournament-wide, or tied teams only—with transparent audit breakdowns.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Supported Formats */}
        <section id="formats" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                8 Competition Formats · 2 to 64 Teams
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight">
                Pick the exact structure for your draw.
              </h2>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500">
              Best-of-1, Best-of-3, or Best-of-5 · Printable PDF Exports
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {SUPPORTED_FORMATS.map((fmt) => (
              <div
                key={fmt.name}
                className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col justify-between gap-2"
              >
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0b2341]">{fmt.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{fmt.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Streamlined Pricing Section */}
        <section id="pricing" className="bg-white border-t border-slate-200 py-14 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                  Transparent {billingConfig.currency} Licensing
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight">
                  Simple pricing for single events or full leagues.
                </h2>
              </div>

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={openSiteAdminSettings}
                  className="text-xs font-bold text-sky-700 hover:text-[#0b2341] underline underline-offset-4 whitespace-nowrap shrink-0 self-start md:self-auto"
                >
                  Edit Pricing in Admin Settings
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {/* Plan 1: Individual Tournament */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-500">
                    Single Event · No Organization License
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0b2341]">
                    Individual Tournament
                  </h3>
                  <div className="flex items-baseline gap-1.5 pt-1">
                    <span className="font-mono tabular-nums text-3xl font-extrabold text-[#0b2341]">
                      {formatCurrencyCents(individualFeeCents, billingConfig.currency)}
                    </span>
                    <span className="text-xs text-slate-500">/ tournament</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Launch a standalone tournament right away without needing an organization license or code.
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-slate-700 border-t border-slate-200 pt-4">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                    <span>Free setup-only preview (no score entry) before paying</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                    <span>Custom branding, logos, tiebreakers &amp; live scoreboard</span>
                  </li>
                </ul>

                <button
                  type="button"
                  onClick={() => openStudioSection('billing', 'individual_tournament')}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  Buy Individual Pass
                </button>
              </div>

              {/* Plan 2: Licensed Org / Code Rate */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-sky-700">
                    Member Discount · Organization Code
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#0b2341]">
                    Per-Tournament Code Rate
                  </h3>
                  <div className="flex items-baseline gap-1.5 pt-1">
                    <span className="font-mono tabular-nums text-3xl font-extrabold text-[#0b2341]">
                      {formatCurrencyCents(perEventCodeFeeCents, billingConfig.currency)}
                    </span>
                    <span className="text-xs text-slate-500">/ tournament</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Lower per-event fee when redeeming a licensing code issued by an athletic organization.
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-slate-700 border-t border-slate-200 pt-4">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                    <span>
                      Saves{' '}
                      <span className="font-mono tabular-nums font-semibold">
                        {formatCurrencyCents(
                          Math.max(0, individualFeeCents - perEventCodeFeeCents),
                          billingConfig.currency
                        )}
                      </span>{' '}
                      versus standalone event rate
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                    <span>1-click upload from any saved Setup Preview draft</span>
                  </li>
                </ul>

                <button
                  type="button"
                  onClick={() => openStudioSection('billing', 'organizer_unlock')}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  Unlock with Organization Code
                </button>
              </div>

              {/* Plan 3: Annual Organization License */}
              <div className="bg-[#0b2341] text-white rounded-xl p-6 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-sky-300">
                      Organizations &amp; Leagues
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold">Annual Organization License</h3>

                  <div className="inline-flex rounded-lg bg-white/10 p-1 w-full">
                    <button
                      type="button"
                      onClick={() => setOrgTierChoice('solo')}
                      className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                        orgTierChoice === 'solo'
                          ? 'bg-white text-[#0b2341]'
                          : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      Solo License
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrgTierChoice('all_access')}
                      className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                        orgTierChoice === 'all_access'
                          ? 'bg-white text-[#0b2341]'
                          : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      All-Tournaments
                    </button>
                  </div>

                  <div className="flex items-baseline gap-1.5 pt-1">
                    <span className="font-mono tabular-nums text-3xl font-extrabold">
                      {formatCurrencyCents(
                        orgTierChoice === 'all_access'
                          ? annualAllAccessFeeCents
                          : annualSoloFeeCents,
                        billingConfig.currency
                      )}
                    </span>
                    <span className="text-xs text-slate-300">/ year</span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {orgTierChoice === 'all_access'
                      ? `Includes ${formatCurrencyCents(annualSoloFeeCents, billingConfig.currency)} license + ${formatCurrencyCents(allAccessAddonCents, billingConfig.currency)} add-on. Every tournament in your organization gets $0 access.`
                      : `Base organization license. Each individual tournament still pays the ${formatCurrencyCents(perEventCodeFeeCents, billingConfig.currency)} member rate.`}
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-slate-200 border-t border-white/15 pt-4">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      {orgTierChoice === 'all_access'
                        ? '$0 per-event fees across all organization tournaments'
                        : `Member rate of ${formatCurrencyCents(perEventCodeFeeCents, billingConfig.currency)} per tournament`}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <span>Multi-convenor management &amp; consolidated billing</span>
                  </li>
                </ul>

                <button
                  type="button"
                  onClick={() =>
                    openStudioSection(
                      'billing',
                      orgTierChoice === 'all_access' ? 'new_league_all_access' : 'new_league_solo'
                    )
                  }
                  className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-100 text-[#0b2341] text-xs font-bold transition-colors whitespace-nowrap"
                >
                  {orgTierChoice === 'all_access'
                    ? 'License All-Tournaments Org'
                    : 'License Organization (Solo)'}
                </button>
              </div>
            </div>

            {/* Quiet Payment & Preview Notice */}
            <div className="border border-slate-200 rounded-xl bg-slate-50 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-[#0b2341] shrink-0" />
                <span>
                  {stripeEnabled ? 'Online card checkout, ' : ''}Interac e-Transfer to{' '}
                  <strong className="text-[#0b2341]">brent.nevills@gmail.com</strong>, or email for
                  cheque mailing address.
                </span>
              </div>
              <span className="font-medium text-slate-700">
                Free Setup Preview included before purchase · Scoring unlocks once uploaded live
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <ScoreBoxMark variant="light" className="h-5 w-auto shrink-0" />
            <span className="font-display font-bold text-[#0b2341]">{brandName}</span>
            <span>·</span>
            <span>Tournament Management Platform</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <a
              href="mailto:brent.nevills@gmail.com"
              className="hover:text-[#0b2341] flex items-center gap-1.5 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>brent.nevills@gmail.com</span>
            </a>

            <button
              type="button"
              onClick={() => openStudioSection('create')}
              className="hover:text-[#0b2341] font-semibold text-slate-700 transition-colors"
            >
              Make Your Tournament
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={openSiteAdminSettings}
                className="hover:text-[#0b2341] font-semibold text-[#0b2341] flex items-center gap-1 transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-sky-700" />
                <span>Site Admin</span>
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
