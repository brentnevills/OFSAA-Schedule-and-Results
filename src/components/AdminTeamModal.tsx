import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTournament, extractSaveErrorMessage } from '../context/TournamentContext';
import { DEFAULT_ASSOCIATIONS, TEAM_COLOR_PALETTES } from '../data/defaultData';
import { TeamLogo } from './TeamLogo';
import {
  X,
  Check,
  Upload,
  Trash2,
  Globe,
  Palette,
  Award,
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCcw,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';
import { getPoolAndSlotForSeed, getPoolLetters } from '../utils/tiebreakerEngine';
import { getPoolSlotPosition } from '../utils/tournamentGenerator';

interface AdminTeamModalProps {
  teamId: string | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

function isPlaceholderTeamName(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed) return true;
  return (
    /^qualifier\s+\d+$/i.test(trimmed) ||
    /^seed\s+\d+(\s*\(tbd\))?$/i.test(trimmed) ||
    trimmed.toLowerCase() === 'tbd'
  );
}

function normalizeLogoUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

async function compressLogoFile(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is over 15 MB. Please choose a smaller logo image.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unsupported image format.'));
      }
    };
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onerror = () =>
      reject(
        new Error(
          'Could not decode this image file. Please try a PNG, JPG, GIF, WebP, or SVG file.'
        )
      );
    image.onload = () => resolve(image);
    image.src = rawDataUrl;
  });

  const rawWidth = img.naturalWidth || img.width || 160;
  const rawHeight = img.naturalHeight || img.height || 160;
  const targetBytesLimit = 45_000;
  const sizeSteps = [180, 144, 112];
  const qualitySteps = [0.84, 0.68, 0.52];

  let bestCandidate = '';

  for (const maxDim of sizeSteps) {
    let width = rawWidth;
    let height = rawHeight;

    if (width >= height && width > maxDim) {
      height = Math.max(1, Math.round((height * maxDim) / width));
      width = maxDim;
    } else if (height > width && height > maxDim) {
      width = Math.max(1, Math.round((width * maxDim) / height));
      height = maxDim;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser canvas unavailable for logo resizing.');

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const q of qualitySteps) {
      const webpUrl = canvas.toDataURL('image/webp', q);
      if (webpUrl.startsWith('data:image/webp')) {
        bestCandidate = webpUrl;
        if (webpUrl.length <= targetBytesLimit) return webpUrl;
      }
    }

    const pngUrl = canvas.toDataURL('image/png');
    bestCandidate = pngUrl;
    if (pngUrl.length <= targetBytesLimit) return pngUrl;

    const jpegCanvas = document.createElement('canvas');
    jpegCanvas.width = width;
    jpegCanvas.height = height;
    const jCtx = jpegCanvas.getContext('2d');
    if (jCtx) {
      jCtx.fillStyle = '#ffffff';
      jCtx.fillRect(0, 0, width, height);
      jCtx.drawImage(img, 0, 0, width, height);
      const jpegUrl = jpegCanvas.toDataURL('image/jpeg', 0.72);
      if (jpegUrl.length < bestCandidate.length) bestCandidate = jpegUrl;
      if (jpegUrl.length <= targetBytesLimit) return jpegUrl;
    }
  }

  if (!bestCandidate || bestCandidate === 'data:,') {
    throw new Error('Failed to generate compressed logo image.');
  }

  return bestCandidate;
}

export const AdminTeamModal: React.FC<AdminTeamModalProps> = ({
  teamId,
  onClose,
  onSaved,
}) => {
  const {
    teamsMap,
    saveTeamWithPlacement,
    addTeam,
    addCustomTeam,
    removeTeam,
    deleteTeamById,
    tournament,
  } = useTournament();

  const isNewTeam = teamId === 'new';
  const team = teamId && !isNewTeam ? teamsMap.get(teamId) : null;

  const [seed, setSeed] = useState<number>(1);
  const [pool, setPool] = useState<string>('A');
  const [poolPosition, setPoolPosition] = useState<number>(1);
  const [hasCustomPoolOverride, setHasCustomPoolOverride] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [teamNickname, setTeamNickname] = useState('');
  const [association, setAssociation] = useState('Open Division');
  const [logoUrl, setLogoUrl] = useState('');
  const [accentColor, setAccentColor] = useState('#0b2341');
  const [isQualified, setIsQualified] = useState(true);
  const [hasTouchedQualified, setHasTouchedQualified] = useState(false);
  const [didTouchLogo, setDidTouchLogo] = useState(false);

  const [isProcessingLogo, setIsProcessingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [imageLoadStatus, setImageLoadStatus] = useState<'idle' | 'loaded' | 'error'>('idle');

  const [isSaving, setIsSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'reset' | 'delete' | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allKnownAssociations = useMemo(() => {
    const list = [...DEFAULT_ASSOCIATIONS];
    tournament.teams.forEach((t) => {
      if (t.association && t.association.trim() && !list.includes(t.association.trim())) {
        list.push(t.association.trim());
      }
    });
    return list;
  }, [tournament.teams]);

  const totalSeedCount = Math.max(2, tournament.teams.length);
  const poolCount = tournament.structureConfig?.poolCount || 4;
  const curFormatMode = tournament.structureConfig?.formatMode || tournament.format;
  const isBracketOnly =
    curFormatMode === 'bracket_only' || curFormatMode === 'double_elimination';
  const isPowerPool = curFormatMode === 'power_pools_bracket';

  const poolOptions = useMemo(() => {
    if (isBracketOnly) return ['DRAW'];
    const base = getPoolLetters(poolCount);
    const extras = Array.from(
      new Set(
        tournament.teams
          .map((t) => t.pool)
          .filter((p) => p && p !== 'DRAW' && p !== 'NONE' && !base.includes(p))
      )
    );
    return [...base, ...extras].sort();
  }, [isBracketOnly, poolCount, tournament.teams]);

  const computeDefaultPlacementForSeed = (targetSeed: number, forNewTeam: boolean) => {
    if (isBracketOnly) {
      return { pool: 'DRAW', pos: targetSeed };
    }
    const existingAtSeed = tournament.teams.find((t) => t.seed === targetSeed);
    if (!forNewTeam && existingAtSeed) {
      return {
        pool: existingAtSeed.pool && existingAtSeed.pool !== 'DRAW' ? existingAtSeed.pool : 'A',
        pos: getPoolSlotPosition(existingAtSeed),
      };
    }
    if (forNewTeam && existingAtSeed && !existingAtSeed.isQualified) {
      return {
        pool: existingAtSeed.pool && existingAtSeed.pool !== 'DRAW' ? existingAtSeed.pool : 'A',
        pos: getPoolSlotPosition(existingAtSeed),
      };
    }
    const effectiveTotal = forNewTeam
      ? Math.max(targetSeed, totalSeedCount + 1)
      : Math.max(targetSeed, totalSeedCount);
    const derived = getPoolAndSlotForSeed(targetSeed, effectiveTotal, poolCount, isPowerPool);
    const targetPool = derived.pool || poolOptions[0] || 'A';
    const currentInPool = tournament.teams.filter((t) => t.pool === targetPool).length;
    return {
      pool: targetPool,
      pos: forNewTeam ? currentInPool + 1 : Math.min(currentInPool || 1, parseInt(derived.slot.replace(/\D/g, '') || '1', 10)),
    };
  };

  useEffect(() => {
    if (teamId && !isNewTeam) {
      const currentTeam = teamsMap.get(teamId);
      if (currentTeam) {
        setSeed(currentTeam.seed);
        setPool(
          isBracketOnly
            ? 'DRAW'
            : currentTeam.pool && currentTeam.pool !== 'DRAW' && currentTeam.pool !== 'NONE'
            ? currentTeam.pool
            : 'A'
        );
        setPoolPosition(
          isBracketOnly ? currentTeam.seed : getPoolSlotPosition(currentTeam)
        );
        setSchoolName(currentTeam.schoolName || currentTeam.name || '');
        setTeamNickname(currentTeam.teamNickname || '');
        setAssociation(currentTeam.association || 'Open Division');
        setLogoUrl(currentTeam.logoUrl || '');
        setAccentColor(currentTeam.accentColor || tournament.theme?.primary || '#0b2341');
        setIsQualified(currentTeam.isQualified !== false);
      }
    } else if (isNewTeam) {
      const unassigned = tournament.teams.find((t) => !t.isQualified);
      const initialSeed = unassigned ? unassigned.seed : totalSeedCount + 1;
      setSeed(initialSeed);
      if (unassigned) {
        setPool(
          isBracketOnly
            ? 'DRAW'
            : unassigned.pool && unassigned.pool !== 'DRAW' && unassigned.pool !== 'NONE'
            ? unassigned.pool
            : 'A'
        );
        setPoolPosition(
          isBracketOnly ? unassigned.seed : getPoolSlotPosition(unassigned)
        );
      } else {
        const def = computeDefaultPlacementForSeed(initialSeed, true);
        setPool(def.pool);
        setPoolPosition(def.pos);
      }
      setSchoolName('');
      setTeamNickname('');
      setAssociation('Open Division');
      setLogoUrl('');
      setAccentColor(tournament.theme?.primary || '#0b2341');
      setIsQualified(true);
    }
    setHasCustomPoolOverride(false);
    setHasTouchedQualified(false);
    setDidTouchLogo(false);
    setIsProcessingLogo(false);
    setLogoError(null);
    setImageLoadStatus('idle');
    setConfirmAction(null);
    setSaveError(null);
    setIsSaving(false);
  }, [teamId, isNewTeam]);

  if (!team && !isNewTeam) return null;

  const availableSeeds = Array.from(
    { length: isNewTeam ? totalSeedCount + 1 : totalSeedCount },
    (_, i) => i + 1
  );

  const previewSlotLabel = isBracketOnly ? `#${poolPosition}` : `${pool}${poolPosition}`;

  const handleSeedSelect = (nextSeed: number) => {
    setSeed(nextSeed);
    if (!hasCustomPoolOverride) {
      const nextPlacement = computeDefaultPlacementForSeed(nextSeed, isNewTeam);
      setPool(nextPlacement.pool);
      setPoolPosition(nextPlacement.pos);
    }
  };

  const handlePoolSelect = (nextPool: string) => {
    setHasCustomPoolOverride(true);
    setPool(nextPool);
    const destTeams = tournament.teams.filter(
      (t) => t.pool === nextPool && t.id !== team?.id
    );
    const sameOriginalPool =
      !isNewTeam && team && team.pool === nextPool;
    if (sameOriginalPool) {
      setPoolPosition(getPoolSlotPosition(team));
    } else if (isNewTeam) {
      setPoolPosition(destTeams.length + 1);
    } else {
      setPoolPosition(
        destTeams.length > 0 ? Math.min(poolPosition, destTeams.length) : 1
      );
    }
  };

  const handlePoolPositionSelect = (nextPos: number) => {
    setHasCustomPoolOverride(true);
    setPoolPosition(nextPos);
  };

  const isEditingSamePool =
    !isNewTeam && !isBracketOnly && Boolean(team && team.pool === pool);
  const poolTeammatesSorted = isBracketOnly
    ? []
    : tournament.teams
        .filter((t) => t.pool === pool && t.id !== team?.id)
        .sort((a, b) => getPoolSlotPosition(a) - getPoolSlotPosition(b) || a.seed - b.seed);

  const maxPoolPositions = isEditingSamePool
    ? poolTeammatesSorted.length + 1
    : poolTeammatesSorted.length + 1;

  const currentOrigPos = team ? getPoolSlotPosition(team) : 1;
  const seedChanged = Boolean(team && seed !== team.seed);
  const poolChanged = Boolean(!isBracketOnly && team && pool !== team.pool);
  const posChanged = Boolean(!isBracketOnly && team && poolPosition !== currentOrigPos);

  const swappedSeedTeam =
    team && seedChanged
      ? tournament.teams.find((t) => t.seed === seed && t.id !== team.id)
      : null;

  const slotHolderTeam = !isBracketOnly
    ? poolTeammatesSorted.find((t) => getPoolSlotPosition(t) === poolPosition)
    : undefined;

  const occupiedNewTarget = isNewTeam
    ? tournament.teams.find((t) => t.seed === seed && t.isQualified)
    : null;
  const openPlaceholderAtSeed = isNewTeam
    ? tournament.teams.find((t) => t.seed === seed && !t.isQualified)
    : null;

  const handleSchoolNameChange = (value: string) => {
    setSchoolName(value);
    if (!hasTouchedQualified && !isNewTeam && team && !team.isQualified) {
      setIsQualified(!isPlaceholderTeamName(value));
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLogoError(null);
    setSaveError(null);
    setImageLoadStatus('idle');
    setIsProcessingLogo(true);

    try {
      const compressed = await compressLogoFile(file);
      setLogoUrl(compressed);
      setDidTouchLogo(true);
    } catch (err) {
      setLogoError(extractSaveErrorMessage(err));
    } finally {
      setIsProcessingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isProcessingLogo) return;

    setSaveError(null);

    const trimmedSchool = schoolName.trim();
    if (!trimmedSchool) {
      setSaveError('Please enter a Team / School Name before saving.');
      return;
    }

    const trimmedAssociation = association.trim() || 'Open Division';

    const normalizedLogo = normalizeLogoUrl(logoUrl);
    if (
      normalizedLogo &&
      !normalizedLogo.startsWith('http://') &&
      !normalizedLogo.startsWith('https://') &&
      !normalizedLogo.startsWith('data:image/') &&
      !normalizedLogo.startsWith('/') &&
      !normalizedLogo.startsWith('./')
    ) {
      setSaveError('Logo URL must start with https://, http://, or be an uploaded image.');
      return;
    }

    const fullName = teamNickname.trim()
      ? `${trimmedSchool} ${teamNickname.trim()}`
      : trimmedSchool;

    setIsSaving(true);
    try {
      if (isNewTeam) {
        if (seed > totalSeedCount || occupiedNewTarget) {
          await addCustomTeam({
            schoolName: trimmedSchool,
            teamNickname: teamNickname.trim(),
            association: trimmedAssociation,
            seed,
            ...(isBracketOnly ? {} : { pool, poolPosition }),
            logoUrl: normalizedLogo,
            accentColor,
            isQualified,
          });
          onSaved?.(
            `Added ${trimmedSchool} as Seed #${seed} (${
              isBracketOnly ? `#${seed}` : `${pool}${poolPosition}`
            }) and updated schedule.`
          );
        } else {
          await addTeam({
            schoolName: trimmedSchool,
            teamNickname: teamNickname.trim(),
            association: trimmedAssociation,
            seed,
            ...(isBracketOnly ? {} : { pool, poolPosition }),
            logoUrl: normalizedLogo,
            accentColor,
            isQualified,
          });
          onSaved?.(
            `Added ${trimmedSchool} at Seed #${seed} (${previewSlotLabel}, ${
              isQualified ? 'Confirmed' : 'Pending TBD'
            }).`
          );
        }
      } else if (team) {
        await saveTeamWithPlacement(
          team.id,
          {
            schoolName: trimmedSchool,
            teamNickname: teamNickname.trim(),
            name: fullName,
            association: trimmedAssociation,
            ...(didTouchLogo ? { logoUrl: normalizedLogo } : {}),
            accentColor,
            isQualified,
          },
          {
            seed,
            ...(isBracketOnly ? {} : { pool, poolPosition }),
          }
        );
        onSaved?.(
          `Saved ${trimmedSchool} at Seed #${seed} (${previewSlotLabel}, ${
            isQualified ? 'Confirmed' : 'Pending TBD'
          }).`
        );
      }

      onClose();
    } catch (err) {
      setSaveError(extractSaveErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetSlot = async () => {
    if (!team || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      await removeTeam(team.id);
      onSaved?.(`Reset Seed #${team.seed} (${team.poolSlot}) back to TBD.`);
      onClose();
    } catch (err) {
      setSaveError(extractSaveErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!team || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      await deleteTeamById(team.id);
      const nextCount = Math.max(2, tournament.teams.length - 1);
      onSaved?.(
        `Removed ${team.schoolName || team.name} (seeds adjusted to 1–${nextCount} and schedule updated).`
      );
      onClose();
    } catch (err) {
      setSaveError(extractSaveErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const isUploadedDataLogo = logoUrl.startsWith('data:image');
  const uploadedLogoKb = isUploadedDataLogo ? Math.max(1, Math.round(logoUrl.length / 1024)) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] text-slate-800">
        {/* Modal Header */}
        <div className="bg-t-primary text-t-primary-fg px-6 py-4 flex items-center justify-between border-b-2 border-t-accent">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-white/15 text-t-accent border border-t-accent/40 px-2 py-0.5 rounded">
                Seed #{seed} • {previewSlotLabel}
              </span>
              {!isBracketOnly && (
                <span className="text-xs opacity-85">Pool {pool}</span>
              )}
            </div>
            <h3 className="text-lg font-extrabold mt-1">
              {isNewTeam ? 'Add Tournament Team' : 'Edit Team & Placement'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="opacity-75 hover:opacity-100 p-1 rounded-lg hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} noValidate className="p-6 overflow-y-auto space-y-5">
          {/* Live Badge & Logo Preview */}
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl flex items-center gap-4">
            <TeamLogo
              logoUrl={normalizeLogoUrl(logoUrl)}
              name={schoolName || `Seed ${seed}`}
              seed={seed}
              accentColor={accentColor}
              size="xl"
              onImageStatusChange={setImageLoadStatus}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Live Preview
                </span>
                {isQualified ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Confirmed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                    <Clock className="w-3 h-3 text-amber-600" />
                    Pending (TBD)
                  </span>
                )}
              </div>
              <div className="text-base font-bold text-slate-900 truncate mt-0.5">
                {schoolName || `Seed #${seed} (TBD)`} {teamNickname}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                <span>{association || 'Division'}</span>
                <span>•</span>
                <span>
                  Seed #{seed} ({previewSlotLabel})
                </span>
              </div>
            </div>
          </div>

          {/* Seed, Pool & Pool Position Controls */}
          <div className="bg-t-accent-soft border border-t-accent/40 p-3.5 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-t-primary flex items-center gap-1.5">
                <Award className="w-4 h-4 text-sky-600" />
                <span>Seeding &amp; Pool Placement</span>
              </label>
              <span className="text-[11px] font-bold text-t-primary bg-white border border-t-accent/40 px-2 py-0.5 rounded tabular-nums">
                {isBracketOnly
                  ? `Bracket #${seed}`
                  : `Seed #${seed} • Pool ${pool} • Pos #${poolPosition} (${previewSlotLabel})`}
              </span>
            </div>

            <div className={`grid gap-2.5 ${isBracketOnly ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
              {/* Tournament Seed */}
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Tournament Seed #
                </label>
                <select
                  value={seed}
                  onChange={(e) => handleSeedSelect(Number(e.target.value))}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {availableSeeds.map((s) => {
                    if (isNewTeam && s > totalSeedCount) {
                      return (
                        <option key={s} value={s}>
                          #{s} — + New Team Slot
                        </option>
                      );
                    }
                    const other = tournament.teams.find((t) => t.seed === s && t.id !== team?.id);
                    const otherLabel = other
                      ? other.isQualified
                        ? other.schoolName
                        : other.schoolName && !isPlaceholderTeamName(other.schoolName)
                        ? `${other.schoolName} (Pending)`
                        : `Open Slot ${s}`
                      : '';
                    return (
                      <option key={s} value={s}>
                        Seed #{s} {otherLabel ? `— ${otherLabel}` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Pool Selector */}
              {!isBracketOnly && (
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Pool
                  </label>
                  <select
                    value={pool}
                    onChange={(e) => handlePoolSelect(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {poolOptions.map((p) => {
                      const cnt = tournament.teams.filter((t) => t.pool === p).length;
                      return (
                        <option key={p} value={p}>
                          Pool {p} ({cnt} {cnt === 1 ? 'team' : 'teams'})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Pool Position Selector */}
              {!isBracketOnly && (
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    Pool Position
                  </label>
                  <select
                    value={poolPosition}
                    onChange={(e) => handlePoolPositionSelect(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    {Array.from({ length: maxPoolPositions }, (_, idx) => idx + 1).map((pos) => {
                      const isCurrentTeamPos = isEditingSamePool && pos === currentOrigPos;
                      const occupant = isCurrentTeamPos
                        ? team
                        : poolTeammatesSorted.find((t) => getPoolSlotPosition(t) === pos);

                      let posDesc = 'End of Pool';
                      if (isCurrentTeamPos) {
                        posDesc = 'Current Slot';
                      } else if (occupant) {
                        if (isNewTeam && !occupant.isQualified) {
                          posDesc = 'Fill Open Slot';
                        } else if (isNewTeam) {
                          posDesc = `Insert before ${occupant.schoolName || occupant.name}`;
                        } else {
                          posDesc = `Swap with ${occupant.schoolName || occupant.name}`;
                        }
                      }

                      return (
                        <option key={pos} value={pos}>
                          {pool}
                          {pos} (#{pos}) — {posDesc}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>

            {/* Placement & Auto-Schedule Explanation Notices */}
            {!isNewTeam && swappedSeedTeam && !poolChanged && !posChanged && (
              <div className="flex items-start gap-1.5 text-[11px] text-sky-900 bg-white/80 p-2 rounded-lg border border-sky-200">
                <AlertCircle className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                <span>
                  Swaps draw positions &amp; schedule with{' '}
                  <strong>{swappedSeedTeam.schoolName || swappedSeedTeam.name}</strong> (moves to Seed #{team?.seed}).
                </span>
              </div>
            )}

            {!isNewTeam && (poolChanged || posChanged) && (
              <div className="flex items-start gap-1.5 text-[11px] text-sky-900 bg-white/80 p-2 rounded-lg border border-sky-200">
                <AlertCircle className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                <span>
                  {slotHolderTeam ? (
                    <>
                      Moves to <strong>Pool {pool} ({previewSlotLabel})</strong> and swaps pool slot with{' '}
                      <strong>{slotHolderTeam.schoolName || slotHolderTeam.name}</strong>.
                    </>
                  ) : (
                    <>
                      Moves to end of <strong>Pool {pool} ({previewSlotLabel})</strong> and compacts Pool {team?.pool} slots.
                    </>
                  )}{' '}
                  {swappedSeedTeam ? `Also trades Seed #${seed} with ${swappedSeedTeam.schoolName}. ` : ''}
                  Match schedule will update automatically.
                </span>
              </div>
            )}

            {isNewTeam && seed > totalSeedCount && (
              <div className="flex items-start gap-1.5 text-[11px] text-emerald-900 bg-white/85 p-2 rounded-lg border border-emerald-200">
                <AlertCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Expands tournament to <strong>{totalSeedCount + 1} seeds</strong> and auto-schedules{' '}
                  {isBracketOnly
                    ? `Bracket Seed #${seed}`
                    : `Pool ${pool} (${previewSlotLabel})`}
                  .
                </span>
              </div>
            )}

            {isNewTeam && occupiedNewTarget && (
              <div className="flex items-start gap-1.5 text-[11px] text-sky-900 bg-white/85 p-2 rounded-lg border border-sky-200">
                <AlertCircle className="w-3.5 h-3.5 text-sky-700 shrink-0 mt-0.5" />
                <span>
                  Inserts at <strong>Seed #{seed}</strong> (shifts{' '}
                  <strong>{occupiedNewTarget.schoolName}</strong> and lower seeds down to #{totalSeedCount + 1}) and auto-schedules in{' '}
                  {isBracketOnly ? `Bracket #${seed}` : `Pool ${pool} (${previewSlotLabel})`}.
                </span>
              </div>
            )}

            {isNewTeam && openPlaceholderAtSeed && (
              <div className="flex items-start gap-1.5 text-[11px] text-emerald-900 bg-white/85 p-2 rounded-lg border border-emerald-200">
                <AlertCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Fills open slot <strong>Seed #{seed}</strong> in{' '}
                  {isBracketOnly ? `#${seed}` : `Pool ${pool} (${previewSlotLabel})`}.
                </span>
              </div>
            )}
          </div>

          {/* Team Name */}
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Team / School / Club Name *
            </label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => handleSchoolNameChange(e.target.value)}
              placeholder="e.g. Northview Collegiate"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition"
            />
          </div>

          {/* Confirmation Toggle */}
          <div
            className={`p-3.5 rounded-xl border transition-colors ${
              isQualified
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-amber-50/70 border-amber-200'
            }`}
          >
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isQualified}
                onChange={(e) => {
                  setHasTouchedQualified(true);
                  setIsQualified(e.target.checked);
                }}
                className="w-4 h-4 mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
              />
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-900">
                  Team is Confirmed / Active in Draw
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {isQualified
                    ? 'Shown as Confirmed in standings, seeding tables, and progress counts.'
                    : 'Shown as Pending (TBD) until finalized.'}
                </p>
              </div>
            </label>
          </div>

          {/* Nickname */}
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Team Nickname / Mascot (Optional)
            </label>
            <input
              type="text"
              value={teamNickname}
              onChange={(e) => setTeamNickname(e.target.value)}
              placeholder="e.g. Falcons, Storm, Knights"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition"
            />
          </div>

          {/* Division / Affiliation */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 block">
                Division / Region / League
              </label>
              <span className="text-[11px] text-slate-400">Select preset or type custom</span>
            </div>

            <input
              type="text"
              list="association-presets"
              value={association}
              onChange={(e) => setAssociation(e.target.value)}
              placeholder="Type division, region, or conference"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition"
            />
            <datalist id="association-presets">
              {allKnownAssociations.map((assoc) => (
                <option key={assoc} value={assoc} />
              ))}
            </datalist>

            <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto p-1.5 bg-slate-50 rounded-lg border border-slate-200">
              {allKnownAssociations.map((assoc) => (
                <button
                  type="button"
                  key={assoc}
                  onClick={() => setAssociation(assoc)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                    association.trim().toUpperCase() === assoc.toUpperCase()
                      ? 'bg-t-primary text-t-accent ring-1 ring-t-accent shadow-2xs'
                      : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  {assoc}
                </button>
              ))}
            </div>
          </div>

          {/* Logo Upload / URL */}
          <div className="space-y-2.5 pt-1 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 block">
                Team Logo (Upload or Image URL)
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl('');
                    setDidTouchLogo(true);
                    setLogoError(null);
                    setImageLoadStatus('idle');
                  }}
                  className="text-xs text-rose-600 hover:text-rose-800 flex items-center gap-1 font-semibold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Logo</span>
                </button>
              )}
            </div>

            <label
              className={`flex items-center justify-center gap-2.5 p-3 rounded-xl border-2 border-dashed text-xs font-bold cursor-pointer transition-colors shadow-2xs ${
                isProcessingLogo
                  ? 'border-sky-400 bg-sky-100/70 text-sky-900 cursor-wait'
                  : 'border-sky-300 hover:border-sky-500 bg-sky-50/50 hover:bg-sky-50 text-sky-900'
              }`}
            >
              {isProcessingLogo ? (
                <>
                  <Loader2 className="w-4 h-4 text-sky-600 animate-spin" />
                  <span>Optimizing logo for cloud sync...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-sky-600" />
                  <span>Click to Upload Team Logo (PNG, JPG, WebP, SVG)</span>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                disabled={isProcessingLogo}
                className="hidden"
              />
            </label>

            {isUploadedDataLogo && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                <span className="flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Uploaded logo ready (~{uploadedLogoKb} KB)</span>
                </span>
              </div>
            )}

            {logoError && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                <span>{logoError}</span>
              </div>
            )}

            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Globe className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={isUploadedDataLogo ? '' : logoUrl}
                onChange={(e) => {
                  setLogoError(null);
                  setDidTouchLogo(true);
                  setLogoUrl(e.target.value);
                }}
                placeholder="Or paste direct image URL (https://.../logo.png)"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition"
              />
            </div>

            {!isUploadedDataLogo && logoUrl.trim() && imageLoadStatus === 'error' && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>Could not load URL preview. Ensure link points directly to an image file.</span>
              </div>
            )}
          </div>

          {/* Team Color */}
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-slate-500" />
                <span>Team Color</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-7 h-7 rounded border border-slate-300 bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-600 font-semibold">
                  {accentColor}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2 pt-1">
              {TEAM_COLOR_PALETTES.map((palette) => (
                <button
                  type="button"
                  key={palette.label}
                  onClick={() => setAccentColor(palette.primary)}
                  className={`h-7 rounded-lg border-2 transition-all flex items-center justify-center ${
                    accentColor.toLowerCase() === palette.primary.toLowerCase()
                      ? 'ring-2 ring-sky-500 border-white shadow-xs scale-105'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: palette.primary }}
                  title={palette.label}
                />
              ))}
            </div>
          </div>

          {saveError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span>Failed to save: {saveError}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
            {!isNewTeam && team ? (
              confirmAction ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={confirmAction === 'reset' ? handleResetSlot : handleDeleteTeam}
                    disabled={isSaving}
                    className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors disabled:opacity-50"
                  >
                    {isSaving
                      ? 'Working...'
                      : confirmAction === 'reset'
                      ? 'Confirm Reset to TBD'
                      : 'Confirm Delete Team'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    disabled={isSaving}
                    className="text-[11px] font-semibold px-2 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setConfirmAction('reset')}
                    disabled={isSaving}
                    className="text-xs font-semibold text-slate-500 hover:text-amber-700 px-2 py-1.5 rounded-lg hover:bg-amber-50 flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset TBD</span>
                  </button>
                  {tournament.teams.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setConfirmAction('delete')}
                      disabled={isSaving}
                      className="text-xs font-semibold text-slate-500 hover:text-rose-700 px-2 py-1.5 rounded-lg hover:bg-rose-50 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-4 py-2 rounded-lg hover:bg-slate-100 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isProcessingLogo}
                className="text-xs font-bold bg-t-primary hover-bg-t-primary-dark text-t-primary-fg px-5 py-2.5 rounded-lg shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Check className="w-4 h-4 text-t-accent" />
                <span>
                  {isProcessingLogo
                    ? 'Optimizing...'
                    : isSaving
                    ? 'Saving...'
                    : isNewTeam
                    ? 'Add Team'
                    : 'Save Team'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
