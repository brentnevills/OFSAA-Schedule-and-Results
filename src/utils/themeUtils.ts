import { TournamentTheme } from '../types/tournament';

export interface ThemePreset extends TournamentTheme {
  presetId: string;
  label: string;
}

export const TOURNAMENT_THEME_PRESETS: ThemePreset[] = [
  {
    presetId: 'navy_sky',
    label: 'Championship Navy & Sky',
    primary: '#0b2341',
    primaryDark: '#07172b',
    accent: '#38bdf8',
    accentSoft: '#f0f9ff',
  },
  {
    presetId: 'crimson_gold',
    label: 'Varsity Crimson & Gold',
    primary: '#7f1d1d',
    primaryDark: '#450a0a',
    accent: '#f59e0b',
    accentSoft: '#fffbeb',
  },
  {
    presetId: 'forest_gold',
    label: 'Forest Emerald & Gold',
    primary: '#14532d',
    primaryDark: '#052e16',
    accent: '#facc15',
    accentSoft: '#fefce8',
  },
  {
    presetId: 'royal_ice',
    label: 'Royal Blue & Ice',
    primary: '#1e3a8a',
    primaryDark: '#172554',
    accent: '#60a5fa',
    accentSoft: '#eff6ff',
  },
  {
    presetId: 'purple_silver',
    label: 'Imperial Purple & Gold',
    primary: '#4c1d95',
    primaryDark: '#2e1065',
    accent: '#fbbf24',
    accentSoft: '#f5f3ff',
  },
  {
    presetId: 'charcoal_orange',
    label: 'Slate Charcoal & Tangerine',
    primary: '#1e293b',
    primaryDark: '#0f172a',
    accent: '#fb923c',
    accentSoft: '#fff7ed',
  },
  {
    presetId: 'teal_coral',
    label: 'Deep Teal & Cyan',
    primary: '#134e4a',
    primaryDark: '#042f2e',
    accent: '#2dd4bf',
    accentSoft: '#f0fdfa',
  },
  {
    presetId: 'obsidian_red',
    label: 'Jet Black & Scarlet',
    primary: '#18181b',
    primaryDark: '#09090b',
    accent: '#f87171',
    accentSoft: '#fef2f2',
  },
];

export const DEFAULT_TOURNAMENT_THEME: TournamentTheme = {
  presetId: 'navy_sky',
  primary: '#0b2341',
  primaryDark: '#07172b',
  accent: '#38bdf8',
  accentSoft: '#f0f9ff',
};

export function normalizeHex(hex: string | undefined, fallback: string): string {
  if (!hex) return fallback;
  const cleaned = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned;
  if (/^#[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = cleaned[1];
    const g = cleaned[2];
    const b = cleaned[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): [number, number, number] {
  const safe = normalizeHex(hex, '#0b2341');
  const num = parseInt(safe.slice(1), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function darkenHex(hex: string, amount = 0.28): string {
  const [r, g, b] = hexToRgb(hex);
  const scale = Math.max(0, Math.min(1, 1 - amount));
  const dr = Math.round(r * scale);
  const dg = Math.round(g * scale);
  const db = Math.round(b * scale);
  return `#${[dr, dg, db].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function lightenHex(hex: string, factor = 0.92): string {
  const [r, g, b] = hexToRgb(hex);
  const lr = Math.round(r + (255 - r) * factor);
  const lg = Math.round(g + (255 - g) * factor);
  const lb = Math.round(b + (255 - b) * factor);
  return `#${[lr, lg, lb].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function getContrastForeground(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  // Relative luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
}

export function buildThemeFromCustomColors(primary: string, accent: string, presetId?: string): TournamentTheme {
  const cleanPrimary = normalizeHex(primary, '#0b2341');
  const cleanAccent = normalizeHex(accent, '#38bdf8');
  return {
    presetId: presetId || 'custom',
    primary: cleanPrimary,
    primaryDark: darkenHex(cleanPrimary, 0.3),
    accent: cleanAccent,
    accentSoft: lightenHex(cleanAccent, 0.9),
  };
}

export function applyThemeCssVariables(theme?: TournamentTheme) {
  if (typeof document === 'undefined') return;
  const t = theme || DEFAULT_TOURNAMENT_THEME;
  const primary = normalizeHex(t.primary, '#0b2341');
  const primaryDark = normalizeHex(t.primaryDark || darkenHex(primary, 0.3), '#07172b');
  const accent = normalizeHex(t.accent, '#38bdf8');
  const accentSoft = normalizeHex(t.accentSoft || lightenHex(accent, 0.9), '#f0f9ff');
  const primaryFg = getContrastForeground(primary);
  const accentFg = getContrastForeground(accent);

  const root = document.documentElement;
  root.style.setProperty('--t-primary', primary);
  root.style.setProperty('--t-primary-dark', primaryDark);
  root.style.setProperty('--t-primary-fg', primaryFg);
  root.style.setProperty('--t-accent', accent);
  root.style.setProperty('--t-accent-soft', accentSoft);
  root.style.setProperty('--t-accent-fg', accentFg);
}
