import { Song } from '../types';

export type ReleaseFontPresetId =
  | 'clean'
  | 'script'
  | 'thin_wide'
  | 'tech'
  | 'condensed'
  | 'editorial'
  | 'brush';

export type ArtistSubtitleStyleId = 'clean' | 'thin_wide' | 'bold_caps' | 'italic';

export interface AppleMusicReleaseStyle {
  fontPreset?: ReleaseFontPresetId;
  titleColor?: string;
  bgTint?: string;
  titleScale?: number;
  titleOffsetY?: number;
  letterSpacing?: number;
  logoScale?: number;
  textShadow?: boolean;
  logoUrl?: string | null;
  artistSubtitleStyle?: ArtistSubtitleStyleId;
  motionEnabled?: boolean;
  motionMediaUrl?: string | null;
  motionMediaType?: 'image' | 'video' | null;
}

export function isVideoMotionMedia(
  url?: string | null,
  explicitType?: 'image' | 'video' | null
): boolean {
  if (!url) return false;
  if (explicitType === 'video') return true;
  if (explicitType === 'image') return false;
  if (url.startsWith('data:video/')) return true;
  return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);
}

export interface CoverTheme {
  bg: string;
  bgDeep: string;
  accent: string;
  accentSoft: string;
  textMuted: string;
}

export const RELEASE_FONT_PRESETS: Array<{
  id: ReleaseFontPresetId;
  label: string;
  sample: string;
  fontFamily: string;
  fontWeight: number;
  letterSpacing: string;
  textTransform?: 'none' | 'uppercase';
  baseSizePx: number;
  lineHeight: number;
}> = [
  {
    id: 'clean',
    label: 'Clean Bold',
    sample: 'Repeat',
    fontFamily: "'Figtree', 'Plus Jakarta Sans', -apple-system, sans-serif",
    fontWeight: 800,
    letterSpacing: '-0.03em',
    textTransform: 'none',
    baseSizePx: 30,
    lineHeight: 1.08,
  },
  {
    id: 'script',
    label: 'Script',
    sample: 'Yours Truly',
    fontFamily: "'Great Vibes', 'Playfair Display', cursive",
    fontWeight: 400,
    letterSpacing: '0.01em',
    textTransform: 'none',
    baseSizePx: 44,
    lineHeight: 1.0,
  },
  {
    id: 'thin_wide',
    label: 'Thin Wide',
    sample: 'ARIANA',
    fontFamily: "'Montserrat', 'Inter', sans-serif",
    fontWeight: 200,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    baseSizePx: 26,
    lineHeight: 1.15,
  },
  {
    id: 'tech',
    label: 'Futuristic',
    sample: 'SO CLOSE',
    fontFamily: "'Orbitron', 'Oswald', sans-serif",
    fontWeight: 700,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    baseSizePx: 24,
    lineHeight: 1.14,
  },
  {
    id: 'condensed',
    label: 'Condensed',
    sample: 'THINK LATER',
    fontFamily: "'Anton', 'Oswald', sans-serif",
    fontWeight: 400,
    letterSpacing: '0.02em',
    textTransform: 'uppercase',
    baseSizePx: 34,
    lineHeight: 1.0,
  },
  {
    id: 'editorial',
    label: 'Popstar',
    sample: 'POPSTAR',
    fontFamily: "'Syne', 'Plus Jakarta Sans', sans-serif",
    fontWeight: 800,
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    baseSizePx: 27,
    lineHeight: 1.08,
  },
  {
    id: 'brush',
    label: 'Brush',
    sample: 'thank u',
    fontFamily: "'Permanent Marker', cursive",
    fontWeight: 400,
    letterSpacing: '0.01em',
    textTransform: 'none',
    baseSizePx: 31,
    lineHeight: 1.08,
  },
];

export const ARTIST_SUBTITLE_STYLES: Array<{
  id: ArtistSubtitleStyleId;
  label: string;
  fontFamily: string;
  fontWeight: number;
  letterSpacing: string;
  textTransform: 'uppercase' | 'none';
  fontStyle?: 'normal' | 'italic';
  fontSizePx: number;
}> = [
  {
    id: 'clean',
    label: 'Clean',
    fontFamily: "'Figtree', 'Inter', sans-serif",
    fontWeight: 600,
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    fontSizePx: 12,
  },
  {
    id: 'thin_wide',
    label: 'Thin Wide',
    fontFamily: "'Montserrat', 'Inter', sans-serif",
    fontWeight: 300,
    letterSpacing: '0.26em',
    textTransform: 'uppercase',
    fontSizePx: 15,
  },
  {
    id: 'bold_caps',
    label: 'Bold Wide',
    fontFamily: "'Orbitron', 'Syne', sans-serif",
    fontWeight: 800,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    fontSizePx: 13,
  },
  {
    id: 'italic',
    label: 'Italic',
    fontFamily: "'Playfair Display', serif",
    fontWeight: 600,
    letterSpacing: '0.04em',
    textTransform: 'none',
    fontStyle: 'italic',
    fontSizePx: 15,
  },
];

export const TITLE_COLOR_SWATCHES = [
  { id: 'auto', label: 'White', value: '#ffffff' },
  { id: 'blush', label: 'Rose', value: '#e8b6be' },
  { id: 'pink', label: 'Pink', value: '#f7a8d0' },
  { id: 'ice', label: 'Ice', value: '#a8cdf2' },
  { id: 'cobalt', label: 'Blue', value: '#5c7fe0' },
  { id: 'gold', label: 'Amber', value: '#f2b84b' },
  { id: 'champagne', label: 'Gold', value: '#e5cf8e' },
  { id: 'mint', label: 'Mint', value: '#9be0c4' },
  { id: 'silver', label: 'Silver', value: '#d5d8de' },
];

export const BG_TINT_SWATCHES = [
  { id: 'auto', label: 'Auto', value: '' },
  { id: 'charcoal', label: 'Rose Noir', value: '#2d1c1f' },
  { id: 'navy', label: 'Midnight', value: '#13223b' },
  { id: 'plum', label: 'Mauve', value: '#4a1f36' },
  { id: 'amber', label: 'Amber', value: '#3b2c14' },
  { id: 'espresso', label: 'Bronze', value: '#2e241b' },
  { id: 'slate', label: 'Slate', value: '#2c2928' },
  { id: 'teal', label: 'Forest', value: '#122c2a' },
  { id: 'obsidian', label: 'Black', value: '#101012' },
];

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? null : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? null : [r, g, b];
  }
  return null;
}

export function buildThemeFromHex(baseHex: string): CoverTheme {
  const rgb = hexToRgb(baseHex) || [45, 28, 31];
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const bgScale = max > 120 ? 72 / max : max < 36 ? 1.55 : 0.92;
  const br = clamp(r * bgScale, 14, 110);
  const bg = clamp(g * bgScale, 14, 100);
  const bb = clamp(b * bgScale, 16, 115);

  const deep = rgbToHex(br * 0.42, bg * 0.42, bb * 0.46);
  const base = rgbToHex(br, bg, bb);

  // Soft luminous accent pulled from the same hue family
  const accentMix = 0.56;
  const ar = clamp(r * (1 - accentMix) + 230 * accentMix, 120, 238);
  const ag = clamp(g * (1 - accentMix) + 215 * accentMix, 110, 232);
  const ab = clamp(b * (1 - accentMix) + 220 * accentMix, 115, 236);

  return {
    bg: base,
    bgDeep: deep,
    accent: rgbToHex(ar * 0.92, ag * 0.9, ab * 0.92),
    accentSoft: `rgba(${Math.round(ar)}, ${Math.round(ag)}, ${Math.round(ab)}, 0.48)`,
    textMuted: rgbToHex(
      clamp(ar * 0.85, 165, 225),
      clamp(ag * 0.84, 160, 220),
      clamp(ab * 0.86, 168, 225)
    ),
  };
}

const FALLBACK_PALETTES = [
  '#45282c', // muted rose noir
  '#1b3359', // deep cobalt blue
  '#5e2944', // dusty berry pink
  '#4f3b18', // warm amber gold
  '#3e2e24', // soft bronze
  '#183c39', // deep coastal teal
  '#312842', // twilight indigo
  '#362f2c', // smoky taupe
];

export function getFallbackTheme(seed: string): CoverTheme {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return buildThemeFromHex(FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length]);
}

const themeCache = new Map<string, CoverTheme>();

export function extractCoverTheme(url: string | undefined | null, fallbackSeed: string): Promise<CoverTheme> {
  if (!url) return Promise.resolve(getFallbackTheme(fallbackSeed));
  const cached = themeCache.get(url);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const finish = (theme: CoverTheme) => {
      if (settled) return;
      settled = true;
      themeCache.set(url, theme);
      resolve(theme);
    };

    const timer = window.setTimeout(() => finish(getFallbackTheme(fallbackSeed)), 1800);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(getFallbackTheme(fallbackSeed));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let totalR = 0;
        let totalG = 0;
        let totalB = 0;
        let weightSum = 0;

        // Emphasize lower half of cover where fade meets artwork
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const a = data[idx + 3];
            if (a < 180) continue;

            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const sat = max === 0 ? 0 : (max - min) / max;
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

            if (lum < 0.08 || lum > 0.94) continue;
            const bottomBoost = y >= size / 2 ? 1.5 : 1.0;
            const w = (0.35 + sat * 2.1) * bottomBoost;
            totalR += r * w;
            totalG += g * w;
            totalB += b * w;
            weightSum += w;
          }
        }

        if (weightSum < 1) {
          finish(buildThemeFromHex('#3a2e30'));
          return;
        }

        const avgHex = rgbToHex(totalR / weightSum, totalG / weightSum, totalB / weightSum);
        finish(buildThemeFromHex(avgHex));
      } catch {
        finish(getFallbackTheme(fallbackSeed));
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      finish(getFallbackTheme(fallbackSeed));
    };

    img.src = url;
  });
}

export function parseDurationSeconds(duration?: string): number {
  if (!duration) return 200;
  const parts = String(duration).trim().split(':').map(Number);
  if (parts.length === 2 && parts.every(n => Number.isFinite(n))) {
    return Math.max(30, parts[0] * 60 + parts[1]);
  }
  return 200;
}

export function formatTotalDuration(songs: Song[]): string {
  const totalSec = songs.reduce((sum, s) => sum + parseDurationSeconds(s.duration), 0);
  const totalMin = Math.max(1, Math.round(totalSec / 60));
  if (totalMin >= 60) {
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return mins > 0 ? `${hrs} HR ${mins} MIN` : `${hrs} HR`;
  }
  return `${totalMin} MIN`;
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
