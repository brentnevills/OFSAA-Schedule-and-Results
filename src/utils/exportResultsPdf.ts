import { jsPDF } from 'jspdf';
import {
  Match,
  PoolId,
  Team,
  TeamStanding,
  TiebreakConfig,
  TournamentData,
} from '../types/tournament';
import {
  DEFAULT_TIEBREAK_CONFIG,
  POINTS_SYSTEM_META,
  computePoolTiebreakerReport,
  formatRatio,
} from './tiebreakerEngine';
import {
  DEFAULT_TOURNAMENT_THEME,
  getContrastForeground,
  hexToRgb,
  lightenHex,
} from './themeUtils';

export interface ExportPdfOptions {
  includePools?: boolean;
  includeRepools?: boolean;
  includeChampionshipBracket?: boolean;
  includeConsolationBracket?: boolean;
  includeSetScores?: boolean;
}

interface PdfPalette {
  primary: [number, number, number];
  primaryDark: [number, number, number];
  primaryFg: [number, number, number];
  accent: [number, number, number];
  accentSoft: [number, number, number];
  headerSub: [number, number, number];
}

const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_700: [number, number, number] = [51, 65, 85];
const SLATE_500: [number, number, number] = [100, 116, 139];
const SLATE_300: [number, number, number] = [203, 213, 225];
const SLATE_200: [number, number, number] = [226, 232, 240];
const SLATE_100: [number, number, number] = [241, 245, 249];
const SLATE_50: [number, number, number] = [248, 250, 252];
const EMERALD_BG: [number, number, number] = [220, 252, 231];
const EMERALD_SOFT: [number, number, number] = [236, 253, 245];
const EMERALD_TXT: [number, number, number] = [20, 83, 45];
const ROSE_BG: [number, number, number] = [254, 226, 226];
const ROSE_TXT: [number, number, number] = [136, 19, 55];
const AMBER_BG: [number, number, number] = [254, 243, 199];
const AMBER_BORDER: [number, number, number] = [217, 119, 6];
const AMBER_TXT: [number, number, number] = [146, 64, 14];
const WHITE: [number, number, number] = [255, 255, 255];

function buildPdfPalette(tournament: TournamentData): PdfPalette {
  const t = tournament.theme || DEFAULT_TOURNAMENT_THEME;
  const primaryFgHex = getContrastForeground(t.primary);
  return {
    primary: hexToRgb(t.primary),
    primaryDark: hexToRgb(t.primaryDark || t.primary),
    primaryFg: primaryFgHex === '#ffffff' ? [255, 255, 255] : [15, 23, 42],
    accent: hexToRgb(t.accent),
    accentSoft: hexToRgb(t.accentSoft || lightenHex(t.accent, 0.9)),
    headerSub: primaryFgHex === '#ffffff' ? [226, 232, 240] : [51, 65, 85],
  };
}

function drawDefaultCrestDataUrl(accentHex: string, fgHex: string): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    const size = 128;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.strokeStyle = fgHex;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 48);
    ctx.quadraticCurveTo(56, 60, 74, 110);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(106, 48);
    ctx.quadraticCurveTo(72, 60, 54, 110);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(34, 26);
    ctx.quadraticCurveTo(64, 46, 94, 26);
    ctx.stroke();

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (typeof window === 'undefined' || !url) return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new window.Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    const size = 256;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const scale = Math.min(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
    const drawW = (img.naturalWidth || size) * scale;
    const drawH = (img.naturalHeight || size) * scale;
    ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  const safe = text || '';
  if (doc.getTextWidth(safe) <= maxWidth) return safe;
  let trimmed = safe;
  while (trimmed.length > 1 && doc.getTextWidth(`${trimmed}…`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.length > 0 ? `${trimmed}…` : '';
}

function getShortDay(tournament: TournamentData, day?: number, dayLabel?: string): string {
  const found = tournament.dayLabels?.find((d) => d.day === day);
  if (found?.shortLabel) return found.shortLabel;
  if (dayLabel) return dayLabel.split(' ')[0];
  return day ? `D${day}` : '';
}

function drawPageChrome(
  doc: jsPDF,
  tournament: TournamentData,
  palette: PdfPalette,
  logoDataUrl: string | null,
  sectionTitle: string,
  sectionSub: string,
  pageNum: number,
  totalPages: number,
  generatedAt: string
) {
  const pageW = 279.4;

  // Top Header Banner
  doc.setFillColor(...palette.primary);
  doc.rect(0, 0, pageW, 19, 'F');
  doc.setFillColor(...palette.accent);
  doc.rect(0, 19, pageW, 0.9, 'F');

  let titleX = 10;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', 10, 2.5, 14, 14);
      titleX = 27;
    } catch {
      titleX = 10;
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...palette.primaryFg);
  doc.text(fitText(doc, tournament.name || 'Tournament Results', 155), titleX, 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...palette.headerSub);
  doc.text(
    fitText(
      doc,
      `Host: ${tournament.mainVenue || 'Host Complex'} · ${tournament.location || ''} · ${tournament.dates || ''}`,
      155
    ),
    titleX,
    14
  );

  // Right-aligned Section Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.accent);
  doc.text(sectionTitle, pageW - 10, 8.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...palette.headerSub);
  doc.text(sectionSub, pageW - 10, 14, { align: 'right' });

  // Footer
  doc.setDrawColor(...SLATE_300);
  doc.setLineWidth(0.25);
  doc.line(10, 205.5, pageW - 10, 205.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...SLATE_500);
  doc.text(
    fitText(
      doc,
      `Official Tournament Results · ${tournament.name} · Host: ${tournament.mainVenue}`,
      180
    ),
    10,
    210
  );
  doc.text(`Exported ${generatedAt}  ·  Page ${pageNum} of ${totalPages}`, pageW - 10, 210, {
    align: 'right',
  });
}

function drawPoolSection(
  doc: jsPDF,
  poolId: PoolId,
  stage: 'pool' | 'repool',
  startY: number,
  maxSectionHeight: number,
  tournament: TournamentData,
  palette: PdfPalette,
  standings: TeamStanding[],
  tiebreakConfig: TiebreakConfig,
  includeSetScores: boolean
) {
  const leftX = 10;
  const totalW = 259.4;

  const poolMatches = tournament.matches.filter(
    (m) => m.pool === poolId && m.stage === stage
  );
  const finalCount = poolMatches.filter((m) => m.status === 'final').length;

  const matrixTeams = [...standings.map((s) => s.team)].sort((a, b) => {
    const slotNumA = parseInt(a.poolSlot.replace(/\D/g, '') || String(a.seed), 10);
    const slotNumB = parseInt(b.poolSlot.replace(/\D/g, '') || String(b.seed), 10);
    if (slotNumA !== slotNumB) return slotNumA - slotNumB;
    return a.seed - b.seed;
  });

  const repoolMeta =
    stage === 'repool'
      ? tournament.structureConfig?.repools?.find((r) => r.id === poolId)
      : undefined;
  const poolTitle =
    stage === 'repool'
      ? `${(repoolMeta?.name || `Re-Pool ${poolId}`).toUpperCase()} — Standings & Results Matrix`
      : `POOL ${poolId} — Standings & Head-to-Head Results Matrix`;

  // Pool Header Strip
  doc.setFillColor(...palette.primary);
  doc.rect(leftX, startY, totalW, 6.5, 'F');
  doc.setFillColor(...palette.accent);
  doc.rect(leftX, startY + 6.5, totalW, 0.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...palette.primaryFg);
  doc.text(poolTitle, leftX + 3, startY + 4.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...palette.headerSub);
  doc.text(
    `Seeds: ${matrixTeams.map((t) => `#${t.seed}`).join(', ')}  ·  ${finalCount} / ${poolMatches.length} Matches Final`,
    leftX + totalW - 3,
    startY + 4.5,
    { align: 'right' }
  );

  // Split: Standings Table (113mm) + Gutter (3.4mm) + Matrix (143mm)
  const standingsX = leftX;
  const standingsW = 113;
  const matrixX = leftX + standingsW + 3.4;
  const matrixW = totalW - standingsW - 3.4;

  const tableTopY = startY + 8.5;
  const headerH = 6;
  const rowCount = Math.max(standings.length, matrixTeams.length, 2);
  const availableRowsH = Math.max(30, maxSectionHeight - 19);
  const rowH = Math.min(15, Math.max(8, availableRowsH / rowCount));

  const ptsColLabel =
    POINTS_SYSTEM_META[tiebreakConfig.pointsSystem]?.colLabel || 'MW';

  const cols = [
    { label: 'Rk', w: 6, align: 'center' as const },
    { label: 'Team', w: 43, align: 'left' as const },
    { label: 'MP', w: 6, align: 'center' as const },
    { label: ptsColLabel, w: 8, align: 'center' as const },
    { label: 'MW-ML', w: 9, align: 'center' as const },
    { label: 'SW-SL', w: 9, align: 'center' as const },
    { label: 'Set R', w: 10, align: 'center' as const },
    { label: 'Pt R', w: 10, align: 'center' as const },
    { label: 'Adv.', w: 12, align: 'center' as const },
  ];

  // Standings Header
  doc.setFillColor(...SLATE_100);
  doc.setDrawColor(...SLATE_300);
  doc.setLineWidth(0.2);
  doc.rect(standingsX, tableTopY, standingsW, headerH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.1);
  doc.setTextColor(...SLATE_700);
  let cx = standingsX;
  for (const col of cols) {
    if (col.align === 'left') {
      doc.text(col.label, cx + 1.5, tableTopY + 4.1);
    } else {
      doc.text(col.label, cx + col.w / 2, tableTopY + 4.1, { align: 'center' });
    }
    cx += col.w;
  }

  // Standings Rows
  standings.forEach((st, idx) => {
    const ry = tableTopY + headerH + idx * rowH;
    const isChamp = st.advancementStatus === 'championship_qf' || st.advancementStatus === 'champ_repool';
    const isCon = st.advancementStatus === 'consolation_qf' || st.advancementStatus === 'consol_repool';

    if (isChamp) {
      doc.setFillColor(...EMERALD_SOFT);
    } else if (isCon) {
      doc.setFillColor(...palette.accentSoft);
    } else {
      doc.setFillColor(...(idx % 2 === 0 ? WHITE : SLATE_50));
    }
    doc.setDrawColor(...SLATE_200);
    doc.rect(standingsX, ry, standingsW, rowH, 'FD');

    let colX = standingsX;

    // Rank
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rowH < 10 ? 7 : 8);
    doc.setTextColor(...palette.primary);
    doc.text(String(st.rank), colX + cols[0].w / 2, ry + rowH / 2 + 1.1, { align: 'center' });
    colX += cols[0].w;

    // Team Name + Meta
    const school = st.team.schoolName || st.team.name;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rowH < 10 ? 6.4 : 7);
    doc.setTextColor(...SLATE_900);
    doc.text(fitText(doc, school, cols[1].w - 2), colX + 1.2, ry + (rowH < 10 ? 3.8 : 4.6));

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(rowH < 10 ? 5 : 5.6);
    doc.setTextColor(...SLATE_500);
    const metaStr = `#${st.team.seed} · ${st.team.association}${st.tiebreakerReason ? ` · ${st.tiebreakerReason}` : ''}`;
    doc.text(fitText(doc, metaStr, cols[1].w - 2), colX + 1.2, ry + (rowH < 10 ? 7.2 : 8.7));
    colX += cols[1].w;

    const primaryDisplay =
      tiebreakConfig.pointsSystem === 'fivb_3210' ||
      tiebreakConfig.pointsSystem === 'standard_210' ||
      tiebreakConfig.pointsSystem === 'set_bonus_pts'
        ? String(st.leaguePoints)
        : tiebreakConfig.pointsSystem === 'win_pct'
        ? `${Math.round(st.winPct * 100)}%`
        : String(st.matchesWon);

    const statValues = [
      String(st.matchesPlayed),
      primaryDisplay,
      `${st.matchesWon}-${st.matchesLost}`,
      `${st.setsWon}-${st.setsLost}`,
      formatRatio(st.setRatio),
      formatRatio(st.pointRatio),
    ];

    statValues.forEach((val, sIdx) => {
      const c = cols[2 + sIdx];
      doc.setFont('helvetica', sIdx === 1 ? 'bold' : 'normal');
      doc.setFontSize(sIdx >= 4 ? 6.1 : 6.9);
      doc.setTextColor(...(sIdx === 1 ? SLATE_900 : SLATE_700));
      doc.text(val, colX + c.w / 2, ry + rowH / 2 + 1, { align: 'center' });
      colX += c.w;
    });

    // Advancement
    const advCol = cols[8];
    let advText = 'In Play';
    let advColor = SLATE_500;
    if (st.advancementStatus === 'championship_qf') {
      advText = 'Champ';
      advColor = EMERALD_TXT;
    } else if (st.advancementStatus === 'champ_repool') {
      advText = 'Re-Pool+';
      advColor = EMERALD_TXT;
    } else if (st.advancementStatus === 'consolation_qf') {
      advText = 'Consol';
      advColor = palette.primary;
    } else if (st.advancementStatus === 'consol_repool') {
      advText = 'C Re-Pool';
      advColor = palette.primary;
    } else if (st.advancementStatus === 'eliminated') {
      advText = 'Out';
      advColor = ROSE_TXT;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.7);
    doc.setTextColor(...advColor);
    doc.text(advText, colX + advCol.w / 2, ry + rowH / 2 + 1, { align: 'center' });
  });

  // --- RIGHT: HEAD-TO-HEAD MATRIX ---
  const teamColW = matrixTeams.length > 5 ? 32 : 38;
  const oppColW = matrixTeams.length > 0 ? (matrixW - teamColW) / matrixTeams.length : matrixW - teamColW;

  doc.setFillColor(...SLATE_100);
  doc.setDrawColor(...SLATE_300);
  doc.rect(matrixX, tableTopY, matrixW, headerH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.1);
  doc.setTextColor(...SLATE_700);
  doc.text('Head-to-Head Matrix', matrixX + 1.5, tableTopY + 4.1);

  matrixTeams.forEach((t, cIdx) => {
    const ox = matrixX + teamColW + cIdx * oppColW;
    doc.setDrawColor(...SLATE_300);
    doc.line(ox, tableTopY, ox, tableTopY + headerH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(matrixTeams.length > 5 ? 5.9 : 6.6);
    doc.setTextColor(...palette.primary);
    doc.text(
      fitText(doc, `${t.poolSlot || `#${t.seed}`}`, oppColW - 1.5),
      ox + oppColW / 2,
      tableTopY + 4.1,
      { align: 'center' }
    );
  });

  matrixTeams.forEach((rowTeam, rIdx) => {
    const ry = tableTopY + headerH + rIdx * rowH;

    doc.setFillColor(...WHITE);
    doc.setDrawColor(...SLATE_200);
    doc.rect(matrixX, ry, teamColW, rowH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...palette.primary);
    doc.text(rowTeam.poolSlot || `#${rowTeam.seed}`, matrixX + 1.2, ry + (rowH < 10 ? 3.8 : 4.6));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...SLATE_900);
    doc.text(
      fitText(doc, rowTeam.schoolName || rowTeam.name, teamColW - 8),
      matrixX + 7,
      ry + (rowH < 10 ? 3.8 : 4.6)
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.2);
    doc.setTextColor(...SLATE_500);
    doc.text(
      fitText(doc, `#${rowTeam.seed} · ${rowTeam.association}`, teamColW - 2),
      matrixX + 1.2,
      ry + (rowH < 10 ? 7.2 : 8.7)
    );

    matrixTeams.forEach((colTeam, cIdx) => {
      const cellX = matrixX + teamColW + cIdx * oppColW;

      if (rowTeam.id === colTeam.id) {
        doc.setFillColor(...SLATE_200);
        doc.setDrawColor(...SLATE_300);
        doc.rect(cellX, ry, oppColW, rowH, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...SLATE_500);
        doc.text('—', cellX + oppColW / 2, ry + rowH / 2 + 1.3, { align: 'center' });
        return;
      }

      const match = poolMatches.find(
        (m) =>
          (m.team1Id === rowTeam.id && m.team2Id === colTeam.id) ||
          (m.team1Id === colTeam.id && m.team2Id === rowTeam.id)
      );

      if (!match) {
        doc.setFillColor(...SLATE_50);
        doc.setDrawColor(...SLATE_200);
        doc.rect(cellX, ry, oppColW, rowH, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...SLATE_500);
        doc.text('—', cellX + oppColW / 2, ry + rowH / 2 + 1, { align: 'center' });
        return;
      }

      if (match.status !== 'final') {
        doc.setFillColor(...SLATE_50);
        doc.setDrawColor(...SLATE_200);
        doc.rect(cellX, ry, oppColW, rowH, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.9);
        doc.setTextColor(...SLATE_700);
        doc.text(match.time || 'Sched', cellX + oppColW / 2, ry + rowH * 0.44, {
          align: 'center',
        });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.1);
        doc.setTextColor(...SLATE_500);
        doc.text(
          fitText(
            doc,
            `${getShortDay(tournament, match.day, match.dayLabel)} · ${match.court || 'TBD'}`,
            oppColW - 1.5
          ),
          cellX + oppColW / 2,
          ry + rowH * 0.78,
          { align: 'center' }
        );
        return;
      }

      const isRowTeam1 = match.team1Id === rowTeam.id;
      const rowSetsWon = isRowTeam1 ? (match.team1SetsWon ?? 0) : (match.team2SetsWon ?? 0);
      const colSetsWon = isRowTeam1 ? (match.team2SetsWon ?? 0) : (match.team1SetsWon ?? 0);
      const rowWon = match.winnerId === rowTeam.id;

      doc.setFillColor(...(rowWon ? EMERALD_BG : ROSE_BG));
      doc.setDrawColor(...SLATE_300);
      doc.rect(cellX, ry, oppColW, rowH, 'FD');

      const setStrings = (match.sets || []).map((s) =>
        isRowTeam1 ? `${s.team1Score}-${s.team2Score}` : `${s.team2Score}-${s.team1Score}`
      );

      if (!includeSetScores || setStrings.length === 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...(rowWon ? EMERALD_TXT : ROSE_TXT));
        doc.text(`${rowSetsWon} - ${colSetsWon}`, cellX + oppColW / 2, ry + rowH / 2 + 1.2, {
          align: 'center',
        });
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(rowH < 10 ? 6.8 : 7.8);
        doc.setTextColor(...(rowWon ? EMERALD_TXT : ROSE_TXT));
        doc.text(`${rowSetsWon} - ${colSetsWon}`, cellX + oppColW / 2, ry + (rowH < 10 ? 3.5 : 4.2), {
          align: 'center',
        });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(rowH < 10 ? 4.9 : 5.5);
        doc.setTextColor(...SLATE_900);

        if (setStrings.length <= 2) {
          doc.text(fitText(doc, setStrings.join(', '), oppColW - 1.5), cellX + oppColW / 2, ry + (rowH < 10 ? 6.8 : 8.2), {
            align: 'center',
          });
        } else {
          doc.text(fitText(doc, setStrings.slice(0, 2).join(', '), oppColW - 1.5), cellX + oppColW / 2, ry + (rowH < 10 ? 6.3 : 7.4), {
            align: 'center',
          });
          doc.text(fitText(doc, setStrings.slice(2).join(', '), oppColW - 1.5), cellX + oppColW / 2, ry + (rowH < 10 ? 8.6 : 10.4), {
            align: 'center',
          });
        }
      }
    });
  });

  // Tiebreak Summary Footnote
  const hasTie = standings.some((s) => s.isTied);
  if (hasTie) {
    const report = computePoolTiebreakerReport(
      poolId,
      tournament.teams,
      tournament.matches,
      tiebreakConfig,
      stage,
      standings.map((s) => s.team)
    );
    if (report.reports.length > 0) {
      const noteY = tableTopY + headerH + standings.length * rowH + 3.5;
      const summaryLines = report.reports.map((r) => `${r.ruleCitation}: ${r.explanation}`);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.setTextColor(...AMBER_TXT);
      doc.text(
        fitText(doc, `Tiebreaker Note: ${summaryLines.join(' | ')}`, totalW - 2),
        leftX + 1,
        noteY
      );
    }
  }
}

function drawBracketMatchBox(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  match: Match | undefined,
  fallbackTitle: string,
  tournament: TournamentData,
  palette: PdfPalette,
  teamsMap: Map<string, Team>,
  includeSetScores: boolean,
  accent: 'primary' | 'gold' | 'bronze' | 'consolation' = 'primary'
) {
  doc.setFillColor(...WHITE);
  doc.setDrawColor(...(accent === 'gold' ? AMBER_BORDER : SLATE_300));
  doc.setLineWidth(accent === 'gold' ? 0.55 : 0.3);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'FD');

  const headerH = 5;
  if (accent === 'gold') {
    doc.setFillColor(...AMBER_BG);
  } else if (accent === 'consolation') {
    doc.setFillColor(...palette.accentSoft);
  } else {
    doc.setFillColor(...SLATE_100);
  }
  doc.rect(x + 0.15, y + 0.15, w - 0.3, headerH, 'F');
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.2);
  doc.line(x, y + headerH, x + w, y + headerH);

  if (!match) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...palette.primary);
    doc.text(fallbackTitle, x + 2.5, y + 3.6);
    return;
  }

  const isBye = match.time === 'BYE' || match.team1Id === 'BYE' || match.team2Id === 'BYE';
  const isFinal = match.status === 'final';
  const t1Won = isFinal && match.winnerId === match.team1Id;
  const t2Won = isFinal && match.winnerId === match.team2Id;
  const t1 = teamsMap.get(match.team1Id);
  const t2 = teamsMap.get(match.team2Id);

  const labelLeft = isBye
    ? `${match.matchNumber || fallbackTitle} · BYE`
    : `${match.matchNumber || fallbackTitle} · ${getShortDay(tournament, match.day, match.dayLabel)} ${match.time || ''}`.trim();
  const labelRight = isBye
    ? 'AUTO ADV'
    : `${match.court ? `${match.court} · ` : ''}${isFinal ? 'FINAL' : 'SCHED'}`;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.6);
  doc.setTextColor(...(accent === 'gold' ? AMBER_TXT : palette.primary));
  doc.text(fitText(doc, labelLeft, w * 0.62), x + 2, y + 3.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.4);
  doc.setTextColor(...(isFinal ? EMERALD_TXT : SLATE_500));
  doc.text(fitText(doc, labelRight, w * 0.36), x + w - 2, y + 3.5, { align: 'right' });

  const setsBarH = includeSetScores && !isBye ? 9 : 4;
  const teamsAreaH = Math.max(12, h - headerH - setsBarH);
  const rowH = teamsAreaH / 2;

  const drawTeamRow = (
    rowY: number,
    teamId: string,
    team: Team | undefined,
    placeholder: string | undefined,
    isWinner: boolean,
    setsWon: number | undefined
  ) => {
    if (isWinner) {
      doc.setFillColor(...EMERALD_SOFT);
      doc.rect(x + 0.2, rowY, w - 0.4, rowH, 'F');
    }

    const scoreBoxW = 7.5;
    const textMaxW = w - scoreBoxW - 4.5;

    const primaryName =
      teamId === 'BYE'
        ? 'BYE'
        : team
        ? team.schoolName || team.name
        : placeholder || 'TBD';
    const subInfo =
      teamId === 'BYE'
        ? 'Auto-Advance'
        : team
        ? `${team.poolSlot} · Seed #${team.seed}`
        : 'Playoff Qualifier';

    doc.setFont('helvetica', isWinner ? 'bold' : 'normal');
    doc.setFontSize(rowH < 8.5 ? 6.1 : 6.9);
    doc.setTextColor(...(isWinner ? SLATE_900 : SLATE_700));
    doc.text(fitText(doc, primaryName, textMaxW), x + 2, rowY + rowH * 0.48);

    if (rowH >= 8) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.1);
      doc.setTextColor(...SLATE_500);
      doc.text(fitText(doc, subInfo, textMaxW), x + 2, rowY + rowH * 0.86);
    }

    if (!isBye) {
      const sbX = x + w - scoreBoxW - 1.5;
      const sbY = rowY + 1;
      const sbH = Math.max(4.5, rowH - 2);
      if (isWinner) {
        doc.setFillColor(...palette.primary);
      } else {
        doc.setFillColor(...SLATE_100);
      }
      doc.setDrawColor(...SLATE_200);
      doc.roundedRect(sbX, sbY, scoreBoxW, sbH, 0.8, 0.8, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...(isWinner ? palette.primaryFg : SLATE_700));
      const scoreStr = isFinal || (setsWon !== undefined && setsWon > 0) ? String(setsWon ?? 0) : '—';
      doc.text(scoreStr, sbX + scoreBoxW / 2, sbY + sbH / 2 + 0.9, { align: 'center' });
    }
  };

  drawTeamRow(y + headerH, match.team1Id, t1, match.team1Placeholder, t1Won, match.team1SetsWon);
  doc.setDrawColor(...SLATE_200);
  doc.line(x, y + headerH + rowH, x + w, y + headerH + rowH);
  drawTeamRow(
    y + headerH + rowH,
    match.team2Id,
    t2,
    match.team2Placeholder,
    t2Won,
    match.team2SetsWon
  );

  // Set Scores Bar
  const setsY = y + headerH + teamsAreaH;
  doc.setFillColor(...SLATE_50);
  doc.rect(x + 0.15, setsY, w - 0.3, setsBarH - 0.2, 'F');
  doc.setDrawColor(...SLATE_200);
  doc.line(x, setsY, x + w, setsY);

  if (includeSetScores && !isBye && match.sets && match.sets.length > 0) {
    const formattedSets = match.sets.map((s, i) => `S${i + 1}:${s.team1Score}-${s.team2Score}`);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.setTextColor(...palette.primary);
    if (formattedSets.length <= 3) {
      doc.text(fitText(doc, formattedSets.join('  '), w - 4), x + 2, setsY + 4.3);
    } else {
      doc.text(fitText(doc, formattedSets.slice(0, 3).join('  '), w - 4), x + 2, setsY + 3.6);
      doc.text(fitText(doc, formattedSets.slice(3).join('  '), w - 4), x + 2, setsY + 7.2);
    }
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.4);
    doc.setTextColor(...SLATE_500);
    doc.text(
      isBye
        ? 'Automatic advancement by bracket seed'
        : isFinal
        ? 'Final result recorded'
        : match.bestOf === 1
        ? '1 Set to 15 (Challenge)'
        : `Best of ${match.bestOf || 5} sets`,
      x + w / 2,
      setsY + setsBarH / 2 + 0.8,
      { align: 'center' }
    );
  }
}

function inferBracketSide(m: Match): 'championship' | 'consolation' | null {
  if (m.bracketSide) return m.bracketSide;
  if (
    m.stage === 'championship_qf' ||
    m.stage === 'championship_sf' ||
    m.stage === 'gold' ||
    m.stage === 'bronze' ||
    m.stage === 'bracket'
  ) {
    return 'championship';
  }
  if (
    m.stage === 'consolation_qf' ||
    m.stage === 'consolation_sf' ||
    m.stage === 'consolation_final'
  ) {
    return 'consolation';
  }
  return null;
}

function inferRoundIndex(m: Match): number {
  if (typeof m.roundIndex === 'number' && m.roundIndex > 0) return m.roundIndex;
  if (m.stage === 'championship_qf' || m.stage === 'consolation_qf') return 1;
  if (m.stage === 'championship_sf' || m.stage === 'consolation_sf') return 2;
  if (m.stage === 'gold' || m.stage === 'bronze' || m.stage === 'consolation_final') return 3;
  return 1;
}

interface BracketRoundGroup {
  roundIdx: number;
  title: string;
  matches: Match[];
}

function collectBracketRounds(
  matches: Match[],
  side: 'championship' | 'consolation'
): BracketRoundGroup[] {
  const sideMatches = matches.filter((m) => inferBracketSide(m) === side);
  const byRound = new Map<number, Match[]>();
  sideMatches.forEach((m) => {
    const r = inferRoundIndex(m);
    const list = byRound.get(r) || [];
    list.push(m);
    byRound.set(r, list);
  });

  return Array.from(byRound.entries())
    .sort(([a], [b]) => a - b)
    .map(([roundIdx, rMatches]) => {
      const sorted = [...rMatches].sort((a, b) => {
        if (a.stage === 'gold' && b.stage === 'bronze') return -1;
        if (a.stage === 'bronze' && b.stage === 'gold') return 1;
        return (a.bracketSlot || 0) - (b.bracketSlot || 0);
      });
      const named = sorted.find((m) => m.roundName)?.roundName;
      let title = named;
      if (!title) {
        if (sorted.some((m) => m.stage === 'gold' || m.stage === 'bronze')) {
          title = 'Championship Finals';
        } else if (sorted.some((m) => m.stage === 'consolation_final')) {
          title = 'Consolation Final';
        } else {
          const prefix = side === 'consolation' ? 'Consolation ' : '';
          title =
            sorted.length === 4
              ? `${prefix}Quarterfinals`
              : sorted.length === 2
              ? `${prefix}Semifinals`
              : `${prefix}Round ${roundIdx}`;
        }
      }
      return { roundIdx, title, matches: sorted };
    });
}

function drawDynamicBracketPage(
  doc: jsPDF,
  rounds: BracketRoundGroup[],
  side: 'championship' | 'consolation',
  tournament: TournamentData,
  palette: PdfPalette,
  teamsMap: Map<string, Team>,
  includeSetScores: boolean
) {
  if (rounds.length === 0) return;

  const leftX = 10;
  const totalW = 259.4;
  const gapX = rounds.length >= 4 ? 7 : 14;
  const colW = (totalW - gapX * (rounds.length - 1)) / rounds.length;

  const contentTopY = 34;
  const contentBottomY = 199;
  const contentH = contentBottomY - contentTopY;

  const roundMidpoints: number[][] = [];

  rounds.forEach((round, colIdx) => {
    const colX = leftX + colIdx * (colW + gapX);

    // Column Header
    doc.setFillColor(...palette.primary);
    doc.rect(colX, 23, colW, 8, 'F');
    doc.setFillColor(...palette.accent);
    doc.rect(colX, 31, colW, 0.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(rounds.length >= 4 ? 6.5 : 7.4);
    doc.setTextColor(...palette.primaryFg);
    doc.text(fitText(doc, round.title.toUpperCase(), colW - 4), colX + 2.5, 26.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.6);
    doc.setTextColor(...palette.headerSub);
    const bo = round.matches[0]?.bestOf || tournament.structureConfig?.playoffBestOf || 5;
    doc.text(
      `${round.matches.length} ${round.matches.length === 1 ? 'Match' : 'Matches'} · Best of ${bo}`,
      colX + 2.5,
      29.8
    );

    const count = round.matches.length;
    const isFinalCol = colIdx === rounds.length - 1;
    const hasChampCallout = isFinalCol && (count <= 2);

    const effectiveH = hasChampCallout ? contentH - 18 : contentH;
    const maxBoxH = Math.min(43, (effectiveH - (count - 1) * 4) / Math.max(count, 1));
    const slotStep = effectiveH / Math.max(count, 1);

    const mids: number[] = [];

    round.matches.forEach((m, mIdx) => {
      const boxH = Math.max(20, maxBoxH);
      let boxY: number;

      // Center cleanly between feeder matches if regular binary progression
      if (colIdx > 0 && roundMidpoints[colIdx - 1] && roundMidpoints[colIdx - 1].length >= (mIdx + 1) * 2 && m.stage !== 'bronze') {
        const prevA = roundMidpoints[colIdx - 1][mIdx * 2];
        const prevB = roundMidpoints[colIdx - 1][mIdx * 2 + 1];
        const targetMid = (prevA + prevB) / 2;
        boxY = Math.max(contentTopY, Math.min(contentBottomY - boxH - (hasChampCallout ? 18 : 0), targetMid - boxH / 2));
      } else {
        boxY = contentTopY + mIdx * slotStep + (slotStep - boxH) / 2;
      }

      const isGold = m.id === 'GOLD' || m.stage === 'gold';
      const isBronze = m.id === 'BRONZE' || m.stage === 'bronze';
      const accentStyle = isGold
        ? 'gold'
        : isBronze
        ? 'bronze'
        : side === 'consolation'
        ? 'consolation'
        : 'primary';

      drawBracketMatchBox(
        doc,
        colX,
        boxY,
        colW,
        boxH,
        m,
        m.name || m.roundName || `Match ${mIdx + 1}`,
        tournament,
        palette,
        teamsMap,
        includeSetScores,
        accentStyle
      );

      mids.push(boxY + boxH / 2);

      // Draw Champion/Winner callout directly under GOLD / Final match
      if (isFinalCol && (isGold || m.stage === 'consolation_final')) {
        const calloutY = Math.min(contentBottomY - 14, boxY + boxH + 3.5);
        const winTeam =
          m.status === 'final' && m.winnerId && m.winnerId !== 'BYE'
            ? teamsMap.get(m.winnerId)
            : undefined;
        doc.setFillColor(...(winTeam ? palette.primary : SLATE_100));
        doc.setDrawColor(...(winTeam ? (isGold ? AMBER_BORDER : palette.accent) : SLATE_300));
        doc.setLineWidth(0.4);
        doc.roundedRect(colX, calloutY, colW, 13.5, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.8);
        doc.setTextColor(...(winTeam ? palette.accent : SLATE_500));
        doc.text(
          fitText(
            doc,
            isGold
              ? `${(tournament.name || 'TOURNAMENT').toUpperCase()} CHAMPION`
              : 'CONSOLATION WINNER',
            colW - 4
          ),
          colX + colW / 2,
          calloutY + 4.8,
          { align: 'center' }
        );

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...(winTeam ? palette.primaryFg : SLATE_700));
        doc.text(
          fitText(
            doc,
            winTeam ? winTeam.schoolName || winTeam.name : 'To Be Crowned',
            colW - 6
          ),
          colX + colW / 2,
          calloutY + 10.3,
          { align: 'center' }
        );
      }
    });

    roundMidpoints.push(mids);

    // Draw orthogonal connectors from previous round to this round
    if (colIdx > 0 && roundMidpoints[colIdx - 1]) {
      const prevMids = roundMidpoints[colIdx - 1];
      const prevColX = leftX + (colIdx - 1) * (colW + gapX);
      const jX = prevColX + colW + gapX / 2;
      doc.setDrawColor(...SLATE_300);
      doc.setLineWidth(0.4);

      round.matches.forEach((m, mIdx) => {
        if (m.stage === 'bronze') return;
        const aMid = prevMids[mIdx * 2];
        const bMid = prevMids[mIdx * 2 + 1];
        const curMid = mids[mIdx];
        if (aMid !== undefined && bMid !== undefined && curMid !== undefined) {
          doc.line(prevColX + colW, aMid, jX, aMid);
          doc.line(prevColX + colW, bMid, jX, bMid);
          doc.line(jX, aMid, jX, bMid);
          doc.line(jX, curMid, colX, curMid);
        }
      });
    }
  });
}

export async function exportTournamentResultsPdf(
  tournament: TournamentData,
  standingsByPool: Record<PoolId, TeamStanding[]>,
  teamsMap: Map<string, Team>,
  _matchesMap: Map<string, Match>,
  options: ExportPdfOptions = {},
  repoolStandingsByPool: Record<PoolId, TeamStanding[]> = {}
): Promise<string> {
  const {
    includePools = true,
    includeRepools = true,
    includeChampionshipBracket = true,
    includeConsolationBracket = true,
    includeSetScores = true,
  } = options;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'letter',
  });

  const palette = buildPdfPalette(tournament);
  const tTheme = tournament.theme || DEFAULT_TOURNAMENT_THEME;
  const logoDataUrl = tournament.logoUrl
    ? (await loadImageAsDataUrl(tournament.logoUrl)) ||
      drawDefaultCrestDataUrl(tTheme.accent, getContrastForeground(tTheme.primary))
    : drawDefaultCrestDataUrl(tTheme.accent, getContrastForeground(tTheme.primary));

  const tiebreakConfig = tournament.tiebreakConfig || DEFAULT_TIEBREAK_CONFIG;
  const generatedAt = new Date().toLocaleString('en-CA', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const pages: Array<{
    title: string;
    sub: string;
    render: () => void;
  }> = [];

  // 1. Initial Pool Play Pages (2 pools per page cleanly)
  const poolIds = Object.keys(standingsByPool).sort();
  if (includePools && poolIds.length > 0) {
    for (let i = 0; i < poolIds.length; i += 2) {
      const p1 = poolIds[i];
      const p2 = poolIds[i + 1];
      pages.push({
        title: p2 ? `POOL PLAY — POOLS ${p1} & ${p2}` : `POOL PLAY — POOL ${p1}`,
        sub: 'Pool Standings & Head-to-Head Set Scores Matrix',
        render: () => {
          drawPoolSection(
            doc,
            p1,
            'pool',
            23.5,
            p2 ? 88 : 170,
            tournament,
            palette,
            standingsByPool[p1] || [],
            tiebreakConfig,
            includeSetScores
          );
          if (p2) {
            drawPoolSection(
              doc,
              p2,
              'pool',
              114,
              88,
              tournament,
              palette,
              standingsByPool[p2] || [],
              tiebreakConfig,
              includeSetScores
            );
          }
        },
      });
    }
  }

  // 2. Stage 2 Re-Pool Pages if present
  const repoolIds = Object.keys(repoolStandingsByPool).sort();
  if (includeRepools && repoolIds.length > 0) {
    for (let i = 0; i < repoolIds.length; i += 2) {
      const r1 = repoolIds[i];
      const r2 = repoolIds[i + 1];
      pages.push({
        title: r2 ? `STAGE 2 RE-POOLS — ${r1} & ${r2}` : `STAGE 2 RE-POOL — ${r1}`,
        sub: 'Re-Pool Standings & Head-to-Head Matrix',
        render: () => {
          drawPoolSection(
            doc,
            r1,
            'repool',
            23.5,
            r2 ? 88 : 170,
            tournament,
            palette,
            repoolStandingsByPool[r1] || [],
            tiebreakConfig,
            includeSetScores
          );
          if (r2) {
            drawPoolSection(
              doc,
              r2,
              'repool',
              114,
              88,
              tournament,
              palette,
              repoolStandingsByPool[r2] || [],
              tiebreakConfig,
              includeSetScores
            );
          }
        },
      });
    }
  }

  // 3. Championship Bracket
  const champRounds = collectBracketRounds(tournament.matches, 'championship');
  if (includeChampionshipBracket && champRounds.length > 0) {
    // If >4 rounds (e.g. 64 teams / 6 rounds), paginate 3–4 rounds cleanly across 2 sheets
    if (champRounds.length <= 4) {
      pages.push({
        title: 'CHAMPIONSHIP PLAYOFF BRACKET',
        sub: champRounds.map((r) => r.title).join(' · '),
        render: () => {
          drawDynamicBracketPage(
            doc,
            champRounds,
            'championship',
            tournament,
            palette,
            teamsMap,
            includeSetScores
          );
        },
      });
    } else {
      const splitAt = Math.ceil(champRounds.length / 2);
      const firstHalf = champRounds.slice(0, splitAt);
      const secondHalf = champRounds.slice(splitAt);
      pages.push({
        title: 'CHAMPIONSHIP BRACKET — OPENING ROUNDS',
        sub: firstHalf.map((r) => r.title).join(' · '),
        render: () => {
          drawDynamicBracketPage(
            doc,
            firstHalf,
            'championship',
            tournament,
            palette,
            teamsMap,
            includeSetScores
          );
        },
      });
      pages.push({
        title: 'CHAMPIONSHIP BRACKET — FINALS ROUNDS',
        sub: secondHalf.map((r) => r.title).join(' · '),
        render: () => {
          drawDynamicBracketPage(
            doc,
            secondHalf,
            'championship',
            tournament,
            palette,
            teamsMap,
            includeSetScores
          );
        },
      });
    }
  }

  // 4. Consolation Bracket
  const consolRounds = collectBracketRounds(tournament.matches, 'consolation');
  if (includeConsolationBracket && consolRounds.length > 0) {
    pages.push({
      title: 'CONSOLATION PLAYOFF BRACKET',
      sub: consolRounds.map((r) => r.title).join(' · '),
      render: () => {
        drawDynamicBracketPage(
          doc,
          consolRounds,
          'consolation',
          tournament,
          palette,
          teamsMap,
          includeSetScores
        );
      },
    });
  }

  if (pages.length === 0) {
    pages.push({
      title: 'TOURNAMENT RESULTS SUMMARY',
      sub: tournament.name,
      render: () => {},
    });
  }

  pages.forEach((p, idx) => {
    if (idx > 0) doc.addPage('letter', 'landscape');
    drawPageChrome(
      doc,
      tournament,
      palette,
      logoDataUrl,
      p.title,
      p.sub,
      idx + 1,
      pages.length,
      generatedAt
    );
    p.render();
  });

  const safeTitle = (tournament.name || 'Tournament')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const filename = `${safeTitle || 'Tournament'}_Official_Results.pdf`;
  doc.save(filename);
  return filename;
}
