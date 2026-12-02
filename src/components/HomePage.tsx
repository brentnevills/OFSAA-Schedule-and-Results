import React, { useState } from 'react';
import { DEFAULT_BILLING_CONFIG, useTournament } from '../context/TournamentContext';
import { formatCurrencyCents } from '../types/billing';
import {
  ArrowRight,
  Check,
  LayoutGrid,
  MapPin,
  Share2,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import heroArenaImg from '../assets/images/tournament_arena_hero_1796248374597.jpg';
import courtsideTabletImg from '../assets/images/courtside_live_tablet_1796248375486.jpg';
import teamHuddleImg from '../assets/images/varsity_team_huddle_1796248375714.jpg';
import trophyCourtImg from '../assets/images/championship_trophy_court_1796248376143.jpg';

type SampleTabKey = 'standings' | 'schedule' | 'bracket';

interface EditorialPhotoProps {
  src: string;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
  children?: React.ReactNode;
}

const EditorialPhoto: React.FC<EditorialPhotoProps> = ({
  src,
  alt,
  aspectClass,
  fallbackTitle,
  fallbackSubtitle,
  children,
}) => {
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden rounded-2xl bg-[#0b2341] border border-slate-200`}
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
          <Trophy className="w-10 h-10 text-sky-400 mb-3" />
          <div className="font-display font-bold text-base">{fallbackTitle}</div>
          <div className="text-xs text-slate-300 mt-1 max-w-xs">{fallbackSubtitle}</div>
        </div>
      )}
      {children}
    </div>
  );
};

const SAMPLE_POOL_A = [
  {
    rank: '1',
    team: 'Northwood Grizzlies',
    seed: '#1',
    wl: '3-0',
    sets: '6-1',
    setRatio: '6.000',
    pts: '171-132',
    ptsRatio: '1.295',
    note: 'Advances to Gold QF 1',
  },
  {
    rank: '2',
    team: 'Lakeside Falcons',
    seed: '#8',
    wl: '2-1',
    sets: '4-3',
    setRatio: '1.333',
    pts: '164-155',
    ptsRatio: '1.058',
    note: 'Won H2H tie vs Crestwood',
  },
  {
    rank: '3',
    team: 'Crestwood Cougars',
    seed: '#9',
    wl: '2-1',
    sets: '4-3',
    setRatio: '1.333',
    pts: '158-156',
    ptsRatio: '1.013',
    note: 'Consolation Bracket',
  },
  {
    rank: '4',
    team: 'Riverdale Hawks',
    seed: '#16',
    wl: '0-3',
    sets: '1-6',
    setRatio: '0.167',
    pts: '124-174',
    ptsRatio: '0.713',
    note: 'Consolation Bracket',
  },
];

const SAMPLE_SCHEDULE_MATCHES = [
  {
    time: '09:30 AM',
    court: 'Court 1 · Main Gym',
    stage: 'Pool A',
    home: 'Northwood Grizzlies',
    away: 'Lakeside Falcons',
    sets: '25-19, 25-21',
    status: 'Final (2-0)',
    live: false,
  },
  {
    time: '11:00 AM',
    court: 'Court 2 · East Gym',
    stage: 'Pool B',
    home: 'Westgate Storm',
    away: 'St. Clair Titans',
    sets: '25-22, 21-25, 15-11',
    status: 'Final (2-1)',
    live: false,
  },
  {
    time: '01:30 PM',
    court: 'Court 1 · Main Gym',
    stage: 'Gold Quarterfinal',
    home: 'Northwood Grizzlies',
    away: 'Oakridge Panthers',
    sets: '25-20, 19-16',
    status: 'Live Set 2',
    live: true,
  },
  {
    time: '03:00 PM',
    court: 'Court 3 · Fieldhouse',
    stage: 'Silver Semifinal',
    home: 'Crestwood Cougars',
    away: 'Bayview Mustangs',
    sets: 'Upcoming',
    status: '3:00 PM Slot',
    live: false,
  },
];

const SUPPORTED_FORMATS = [
  {
    name: 'Pool Play -> Bracket',
    detail: 'Round-robin pools seeding directly into Championship & Consolation playoffs.',
  },
  {
    name: 'Pools -> Re-Pools -> Bracket',
    detail: 'Stage 1 pools feed Stage 2 power re-pools before elimination brackets.',
  },
  {
    name: 'Power Pools -> Bracket',
    detail: 'Top seeds compete in Power Pool A while lower pools contest crossover spots.',
  },
  {
    name: 'Pools -> Placement Brackets',
    detail: 'Every team advances after pool play into Gold and Silver placement tiers.',
  },
  {
    name: 'Single-Elimination Bracket',
    detail: 'Direct seeded knockout bracket with optional Consolation & Bronze Final.',
  },
  {
    name: 'Double-Elimination Bracket',
    detail: 'Winners & Losers brackets where every club must lose twice to exit.',
  },
  {
    name: 'Single Round-Robin Pools',
    detail: 'Pure round-robin competition crowned directly by standings & tiebreakers.',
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
    myTournaments,
    openDesignPage,
    openSiteAdminSettings,
  } = useTournament();

  const [activeSampleTab, setActiveSampleTab] = useState<SampleTabKey>('standings');

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const individualFeeCents =
    billingConfig.defaultIndividualTournamentFeeCents ??
    DEFAULT_BILLING_CONFIG.defaultIndividualTournamentFeeCents;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col">
      {/* Three-Zone Top Navigation Bar */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Unboxed SB Logo + ScoreBox Brand Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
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
              onClick={() => scrollToId('showcase')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              Showcase
            </button>
            <button
              type="button"
              onClick={() => scrollToId('capabilities')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToId('formats')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              Formats
            </button>
            <button
              type="button"
              onClick={() => scrollToId('pricing')}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
            >
              Pricing
            </button>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => openDesignPage({ section: 'dashboard' })}
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4 tabular-nums"
              >
                My Tournaments ({myTournaments.length})
              </button>
            )}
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

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => openDesignPage({ section: 'create' })}
              className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Make Your Tournament</span>
              <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p className="text-xs font-semibold tracking-wider uppercase text-sky-700">
                  Tournament Operations · Tiebreaker Engine · Live Spectator Links
                </p>

                <h1
                  className="font-display font-extrabold text-[#0b2341] tracking-tight leading-[1.08] max-w-xl"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.45rem)', textWrap: 'balance' }}
                >
                  Run multi-court tournaments with live scores anyone can follow.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  Configure round-robin pools, re-pools, tiebreaker protocols, and elimination brackets in minutes. Court convenors enter scores on any phone while coaches, athletes, and families follow one public link.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => openDesignPage({ section: 'create' })}
                    className="px-6 py-3.5 text-sm font-bold text-white bg-[#0b2341] hover:bg-[#07172b] rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <span>Make Your Tournament</span>
                    <ArrowRight className="w-4 h-4 text-sky-400" />
                  </button>

                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={() => openDesignPage({ section: 'dashboard' })}
                      className="px-5 py-3.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 tabular-nums"
                    >
                      <span>My Tournaments ({myTournaments.length})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => scrollToId('showcase')}
                      className="px-5 py-3.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
                    >
                      Explore Sample Tournament
                    </button>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>2 to 64 teams per event</span>
                  <span aria-hidden="true">·</span>
                  <span>Zero spectator sign-in</span>
                  <span aria-hidden="true">·</span>
                  <span>Free read-only setup preview</span>
                </div>
              </div>

              {/* Hero Feature Arena Photo */}
              <div className="lg:col-span-6 space-y-3">
                <EditorialPhoto
                  src={heroArenaImg}
                  alt="Championship indoor volleyball court with teams competing in front of packed bleachers and digital scoreboard during the Northwood Invitational tournament"
                  aspectClass="aspect-[16/9]"
                  fallbackTitle="Northwood Invitational 2026"
                  fallbackSubtitle="16 Varsity Teams · 4 Championship Courts · Live Digital Standings"
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-[#07172b]/85 via-[#07172b]/20 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                        Sample Event Showcase
                      </div>
                      <div className="font-display text-lg sm:text-xl font-bold mt-0.5">
                        Northwood Invitational 2026
                      </div>
                      <div className="text-xs text-slate-200 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
                        <span className="flex items-center gap-1 font-sans">
                          <MapPin className="w-3.5 h-3.5 text-sky-300" />
                          <span>Central Athletics Complex</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>16 Teams</span>
                        <span aria-hidden="true">·</span>
                        <span>4 Courts</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => scrollToId('showcase')}
                      className="px-3.5 py-2 rounded-lg bg-white text-[#0b2341] hover:bg-slate-100 text-xs font-bold whitespace-nowrap shrink-0 self-start sm:self-end transition-colors"
                    >
                      View Live Sample
                    </button>
                  </div>
                </EditorialPhoto>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
                  <span>Pictured: Sample 4-court varsity invitational hosted on ScoreBox</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    48 matches · Instant pool &amp; bracket sync
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Showcase Section: Fake Tournament Photos + Interactive Sample Workspace */}
        <section id="showcase" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Inside Northwood Invitational 2026
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Built for busy gym floors from first serve to medal presentation.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              See how tournament convenors, coaches, and spectators experience an event running on ScoreBox across courtside scoring tables and mobile devices.
            </p>
          </div>

          {/* Three Photographic Tournament Moments (4:3 Editorial Frames) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="p-3 pb-0">
                <EditorialPhoto
                  src={courtsideTabletImg}
                  alt="Tournament convenor and varsity coach reviewing live ScoreBox pool standings on a tablet beside the gym court"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="Courtside Tablet Control"
                  fallbackSubtitle="Real-time set scoring and pool ranking updates across all courts."
                />
              </div>
              <div className="p-5 space-y-1.5 flex-1">
                <div className="font-mono text-[11px] font-semibold text-sky-700">
                  Court Table Score Entry
                </div>
                <h3 className="font-display text-base font-bold text-[#0b2341]">
                  Enter scores courtside, resolve ties automatically
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Co-convenors record final set scores on any tablet or phone. Pool matrices, set ratios, and point ratios update everywhere in real time.
                </p>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="p-3 pb-0">
                <EditorialPhoto
                  src={teamHuddleImg}
                  alt="Varsity volleyball players and coach huddled court-side between sets checking upcoming match schedules"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="Unified Court Schedules"
                  fallbackSubtitle="Clear gym assignments and start times for teams and families."
                />
              </div>
              <div className="p-5 space-y-1.5 flex-1">
                <div className="font-mono text-[11px] font-semibold text-sky-700">
                  Public Spectator URL
                </div>
                <h3 className="font-display text-base font-bold text-[#0b2341]">
                  One link for athletes, coaches, and families
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Every tournament receives a dedicated spectator link (`/?t=...`). Parents see gym numbers, court times, and scores without creating an account.
                </p>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
              <div className="p-3 pb-0">
                <EditorialPhoto
                  src={trophyCourtImg}
                  alt="Silver championship trophy standing next to printed playoff bracket sheets on a dark navy scorer table inside the arena"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="Championship Brackets"
                  fallbackSubtitle="Seamless advancement from pool play into Gold and Silver playoffs."
                />
              </div>
              <div className="p-5 space-y-1.5 flex-1">
                <div className="font-mono text-[11px] font-semibold text-sky-700">
                  Automated Playoff Seeding
                </div>
                <h3 className="font-display text-base font-bold text-[#0b2341]">
                  Seed Gold &amp; Consolation brackets without paper math
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Once final pool matches finish, bracket slots populate in order of your chosen tiebreakers with print-ready PDF results sheets.
                </p>
              </div>
            </article>
          </div>

          {/* Interactive Sample Fake Tournament Browser Preview */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {/* Sample Tournament Branded Bar */}
            <div className="bg-[#0b2341] text-white px-5 py-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-4 border-sky-400">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src="/assets/aistudio/image_af891be9.png"
                  alt="ScoreBox logo"
                  className="h-8 w-auto object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                    Interactive Sample · Northwood Invitational 2026
                  </div>
                  <div className="font-display font-bold text-base sm:text-lg truncate">
                    Senior Varsity Boys · Pool A &amp; Championship Playoffs
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-200">
                <span className="flex items-center gap-1.5 font-mono">
                  <Share2 className="w-3.5 h-3.5 text-sky-300" />
                  <span>scorebox/?t=northwood-invitational-2026</span>
                </span>
              </div>
            </div>

            {/* Interactive Tab Switcher */}
            <div className="px-5 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-lg bg-slate-200/70 p-1 gap-1">
                {(
                  [
                    { id: 'standings', label: 'Pool A Standings' },
                    { id: 'schedule', label: 'Match Schedule' },
                    { id: 'bracket', label: 'Playoff Bracket' },
                  ] as { id: SampleTabKey; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSampleTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
                      activeSampleTab === tab.id
                        ? 'bg-[#0b2341] text-white'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-slate-500">
                Sample data shown — click tabs to inspect live tournament views
              </span>
            </div>

            {/* Tab Content */}
            <div className="p-5 sm:p-6">
              {activeSampleTab === 'standings' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-base text-[#0b2341]">
                        Pool A Standings (Tiebreaker: H2H -&gt; Set Ratio -&gt; Pt Ratio)
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        2nd and 3rd tied at 2-1 · Resolved automatically by Head-to-Head result
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-600">
                      6 of 6 pool matches scored
                    </span>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs font-semibold">
                          <th className="py-2.5 px-3.5">Rank</th>
                          <th className="py-2.5 px-3.5">Team</th>
                          <th className="py-2.5 px-3 text-right">W-L</th>
                          <th className="py-2.5 px-3 text-right">Sets</th>
                          <th className="py-2.5 px-3 text-right">Set Ratio</th>
                          <th className="py-2.5 px-3 text-right">Points</th>
                          <th className="py-2.5 px-3 text-right">Pt Ratio</th>
                          <th className="py-2.5 px-3.5">Advancement</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {SAMPLE_POOL_A.map((row) => (
                          <tr key={row.team} className="hover:bg-slate-50/70">
                            <td className="py-3 px-3.5 font-mono tabular-nums font-bold text-[#0b2341]">
                              {row.rank}.
                            </td>
                            <td className="py-3 px-3.5 font-semibold text-slate-900">
                              <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">
                                {row.seed}
                              </span>
                              {row.team}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-800">
                              {row.wl}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                              {row.sets}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                              {row.setRatio}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                              {row.pts}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-sky-700">
                              {row.ptsRatio}
                            </td>
                            <td className="py-3 px-3.5 text-xs text-slate-600">{row.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeSampleTab === 'schedule' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-base text-[#0b2341]">
                      Saturday Gym Schedule (4 Courts Active)
                    </h3>
                    <span className="text-xs text-slate-500">
                      Co-convenors update each court independently
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {SAMPLE_SCHEDULE_MATCHES.map((m) => (
                      <div
                        key={`${m.time}-${m.home}`}
                        className="p-3.5 sm:p-4 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                      >
                        <div className="flex items-start sm:items-center gap-4 min-w-0">
                          <div className="font-mono tabular-nums text-xs font-bold text-[#0b2341] w-20 shrink-0">
                            {m.time}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900">
                              {m.home}{' '}
                              <span className="text-slate-400 font-normal mx-1">vs</span>{' '}
                              {m.away}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {m.court} · {m.stage}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0 sm:text-right">
                          <span className="font-mono tabular-nums text-xs text-slate-700">
                            {m.sets}
                          </span>
                          <span
                            className={`font-mono text-xs font-bold ${
                              m.live ? 'text-sky-700' : 'text-slate-500'
                            }`}
                          >
                            {m.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeSampleTab === 'bracket' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-base text-[#0b2341]">
                      Gold Championship Playoff Bracket Preview
                    </h3>
                    <span className="text-xs text-slate-500">
                      Winners automatically advance to next round
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-3">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Quarterfinals
                      </div>
                      {[
                        { id: 'QF 1', a: 'Northwood Grizzlies', sa: '2', b: 'Oakridge Panthers', sb: '0' },
                        { id: 'QF 2', a: 'Westgate Storm', sa: '2', b: 'Eastview Blue', sb: '1' },
                      ].map((g) => (
                        <div
                          key={g.id}
                          className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-2 text-xs"
                        >
                          <div className="font-mono text-[11px] text-slate-500">{g.id} · Final</div>
                          <div className="flex items-center justify-between font-bold text-[#0b2341]">
                            <span>{g.a}</span>
                            <span className="font-mono tabular-nums">{g.sa}</span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600">
                            <span>{g.b}</span>
                            <span className="font-mono tabular-nums">{g.sb}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Semifinal
                      </div>
                      <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5 text-xs">
                        <div className="font-mono text-[11px] text-sky-700 font-semibold">
                          SF 1 · Court 1 · 4:30 PM
                        </div>
                        <div className="flex items-center justify-between font-bold text-[#0b2341]">
                          <span>Northwood Grizzlies</span>
                          <span className="font-mono tabular-nums text-slate-400">W-QF1</span>
                        </div>
                        <div className="flex items-center justify-between font-bold text-[#0b2341]">
                          <span>Westgate Storm</span>
                          <span className="font-mono tabular-nums text-slate-400">W-QF2</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Gold Medal Final
                      </div>
                      <div className="border border-[#0b2341]/30 rounded-xl p-4 bg-[#0b2341] text-white space-y-2.5 text-xs">
                        <div className="font-mono text-[11px] text-sky-300 font-semibold flex items-center gap-1.5">
                          <Trophy className="w-3.5 h-3.5" />
                          <span>Championship Match · 7:00 PM</span>
                        </div>
                        <div className="flex items-center justify-between font-semibold">
                          <span>Winner Semifinal 1</span>
                          <span className="font-mono text-sky-300">TBD</span>
                        </div>
                        <div className="flex items-center justify-between font-semibold">
                          <span>Winner Semifinal 2</span>
                          <span className="font-mono text-sky-300">TBD</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Asymmetric Capabilities & Formats Section */}
        <section
          id="capabilities"
          className="bg-white border-y border-slate-200 py-16 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Left Column: Numbered Operational Capabilities */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                  Built for Athletic Convenors
                </p>
                <h2
                  className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Everything an athletic director needs to run the weekend cleanly.
                </h2>
              </div>

              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {[
                  {
                    num: '01.',
                    title: 'Custom Tiebreaker Rule Builder',
                    desc: 'Select OFSAA / FIVB presets or customize match points, head-to-head mini-pools, set ratio, and point ratio steps.',
                  },
                  {
                    num: '02.',
                    title: 'Multi-Court Co-Convenor Scoring',
                    desc: 'Add gym coordinators by email so four courts update the exact same tournament in Firestore simultaneously.',
                  },
                  {
                    num: '03.',
                    title: 'Custom Logo & Palette Branding',
                    desc: 'Upload your tournament crest and match your school or association colors across headers, stands, and printed PDFs.',
                  },
                  {
                    num: '04.',
                    title: 'Free Setup Preview Before Payment',
                    desc: 'Verify your entire schedule, pool layout, venues, and brackets in read-only mode before paying for your pass.',
                  },
                ].map((item) => (
                  <div key={item.num} className="py-4 space-y-1">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs font-bold text-sky-700">{item.num}</span>
                      <h3 className="font-display text-base font-bold text-[#0b2341]">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed pl-7">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Supported Tournament Formats */}
            <div id="formats" className="lg:col-span-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                    8 Tournament Engines · 2 to 64 Teams
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0b2341] mt-1">
                    Supported Competition Formats
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  1–8 Pools · Best-of-3 or Best-of-5
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {SUPPORTED_FORMATS.map((fmt) => (
                  <div
                    key={fmt.name}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-[#0b2341]">{fmt.name}</h4>
                      <LayoutGrid className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{fmt.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Pricing Section */}
        <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Simple Event &amp; League Pricing
              </p>
              <h2
                className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2341] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Host one standalone tournament or license your entire organization.
              </h2>
            </div>
            <p className="text-xs text-slate-500 max-w-xs">
              Platform cloud hosting is included in every option. Preview your tournament layout before paying.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Option 1: Individual Pass */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Standalone Event
                </div>
                <h3 className="font-display text-lg font-bold text-[#0b2341]">
                  Individual Tournament Pass
                </h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums text-3xl font-extrabold text-[#0b2341]">
                    {formatCurrencyCents(individualFeeCents, billingConfig.currency)}
                  </span>
                  <span className="text-xs text-slate-500">/ tournament (no org license)</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  For independent schools, invitational hosts, or single-weekend tournaments without an annual league code.
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>All 8 formats (2 to 64 teams)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Unlimited public spectator viewers</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Multi-convenor court score entry</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => openDesignPage({ section: 'create' })}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0b2341] text-xs font-bold transition-colors"
              >
                Design &amp; Preview Free
              </button>
            </div>

            {/* Option 2: Licensed / Code Rate */}
            <div className="bg-white border-2 border-[#0b2341] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                  Member Organizers
                </div>
                <h3 className="font-display text-lg font-bold text-[#0b2341]">
                  Organization Licensing Code
                </h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums text-3xl font-extrabold text-[#0b2341]">
                    {formatCurrencyCents(billingConfig.defaultPerTournamentFeeCents, billingConfig.currency)}
                  </span>
                  <span className="text-xs text-slate-500">/ tournament (with org/code)</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Lower per-event fee for organizers hosting under an active annual league license or association code.
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Verify your organization code in Design Studio</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Buy single or multi-event credit packs</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Custom logo, theme &amp; PDF reports included</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => openDesignPage({ section: 'create' })}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0b2341] hover:bg-[#07172b] text-white text-xs font-bold transition-colors"
              >
                Make Your Tournament
              </button>
            </div>

            {/* Option 3: Annual Organization License */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Leagues &amp; Associations
                </div>
                <h3 className="font-display text-lg font-bold text-[#0b2341]">
                  Annual Organization License
                </h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums text-3xl font-extrabold text-[#0b2341]">
                    {formatCurrencyCents(billingConfig.defaultAnnualFeeCents, billingConfig.currency)}
                  </span>
                  <span className="text-xs text-slate-500">/ year solo</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Issue organization codes to member schools or add{' '}
                  <strong className="text-[#0b2341] font-mono tabular-nums">
                    +{formatCurrencyCents(billingConfig.defaultAllAccessFeeCents, billingConfig.currency)}/yr
                  </strong>{' '}
                  All-Tournaments Access so every league tournament launches at $0.
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Solo or All-Tournaments unlimited tiers</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Card checkout, Interac e-Transfer, or cheque</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Centralized league oversight &amp; event ledger</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => openDesignPage({ section: 'billing' })}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0b2341] text-xs font-bold transition-colors"
              >
                Apply for Organization License
              </button>
            </div>
          </div>
        </section>

        {/* Bottom Sales Pitch Closing Conversion Section */}
        <section className="bg-[#0b2341] text-white border-t border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                Start in the Design Studio
              </div>
              <h2
                className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Ready to build your tournament schedule?
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Configure teams, pools, courts, tiebreaker rules, and colors in the Design Studio. Preview the entire tournament in read-only mode before paying or launching live.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 shrink-0">
              <button
                type="button"
                onClick={() => openDesignPage({ section: 'create' })}
                className="px-7 py-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-[#07172b] font-display font-extrabold text-sm sm:text-base flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Make Your Tournament</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {isAuthenticated && (
                <button
                  type="button"
                  onClick={() => openDesignPage({ section: 'dashboard' })}
                  className="px-5 py-4 rounded-xl border border-white/25 hover:bg-white/10 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 tabular-nums"
                >
                  Open My Tournaments ({myTournaments.length})
                </button>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-display font-extrabold text-[#0b2341]">
            <img
              src="/assets/aistudio/image_af891be9.png"
              alt="ScoreBox logo"
              className="h-6 w-auto object-contain shrink-0"
            />
            <span>{siteDefaults.hubTitle || 'ScoreBox'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => scrollToId('showcase')}
              className="hover:text-slate-900 transition-colors"
            >
              Showcase
            </button>
            <button
              type="button"
              onClick={() => scrollToId('formats')}
              className="hover:text-slate-900 transition-colors"
            >
              Formats
            </button>
            <button
              type="button"
              onClick={() => scrollToId('pricing')}
              className="hover:text-slate-900 transition-colors"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => openDesignPage({ section: 'create' })}
              className="font-semibold text-[#0b2341] hover:underline transition-colors"
            >
              Make Your Tournament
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
