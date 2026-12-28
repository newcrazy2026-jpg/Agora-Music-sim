import React, { useMemo, useState, useEffect } from 'react';
import { ArtistProfile, ReleaseType, Song } from '../types';
import { Icons } from '../constants';
import {
  canonicalizeAlbumTitle,
  computeAlbumUnitsFromTiers,
  computeTieredStreamsFromPlatforms,
  findOfficialAlbumDebutUnits,
  getCompletedTrackingWindow,
  getRegionalItunesShare,
  getRegionalStreamShare,
  getSongRegionalTieredStreams,
  isAlbumReleaseType,
  sumSlice,
} from '../src/utils/chartMath';
import { toRealCalendarDays } from '../src/utils/dateUtils';

interface SalesGraphAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

type MetricKey = 'TotalStreams' | 'Total' | 'FirstWeek' | 'GlobalTotal';

interface ProjectData {
  id: string;
  title: string;
  cover: string | null;
  totalStreams: number;
  totalSales: number;
  firstWeekSales: number;
  globalTotalSales: number;
}

interface ExtractedPalette {
  primary: string;
  swatches: string[];
}

const STUDIO_COLOR_PRESETS = [
  '#D8B2C4', // Dusty Pink
  '#DF88B5', // Rosy Pink
  '#F46BB0', // Hot Pink
  '#EC4899', // Magenta
  '#E64800', // Burnt Orange
  '#5982B0', // Steel Blue
  '#F59E0B', // Amber Gold
  '#A78BFA', // Soft Violet
  '#34D399', // Mint Emerald
  '#FB7185', // Coral Rose
  '#38BDF8', // Sky Blue
  '#E4E4E7', // Cool Silver
];

const rgbToHex = (r: number, g: number, b: number): string => {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
};

const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return null;
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return null;
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
};

const rgbToHsl = (r: number, g: number, b: number): { h: number; s: number; l: number } => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h, s, l };
};

const hslToHex = (h: number, s: number, l: number): string => {
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r: number;
  let g: number;
  let b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return rgbToHex(r * 255, g * 255, b * 255);
};

// Keep extracted colors vibrant and readable under dark bar labels
const ensureReadableBarColor = (r: number, g: number, b: number): string => {
  const { h, s, l } = rgbToHsl(r, g, b);
  const adjustedL = l < 0.44 ? 0.54 : l > 0.86 ? 0.82 : l;
  const adjustedS = s < 0.14 ? Math.max(s, 0.2) : Math.min(0.92, s * 1.08);
  return hslToHex(h, adjustedS, adjustedL);
};

const getReadableInkColor = (bgHex: string): string => {
  const rgb = hexToRgb(bgHex);
  if (!rgb) return '#09090B';
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum =
    0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
  return lum > 0.22 ? '#09090B' : '#FFFFFF';
};

const getFallbackColor = (title: string): string => {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = title.charCodeAt(i) + ((hash << 5) - hash);
  }
  return STUDIO_COLOR_PRESETS[Math.abs(hash) % STUDIO_COLOR_PRESETS.length];
};

const sampleCoverPalette = (src: string): Promise<ExtractedPalette | null> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 20;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Group pixels into 12 hue buckets + neutral bucket, weighted by saturation & mid-luminance
        const buckets: Record<
          string,
          { weight: number; rSum: number; gSum: number; bSum: number; count: number }
        > = {};

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 128) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const { h, s, l } = rgbToHsl(r, g, b);

          // Downweight near-pure black and near-pure white backgrounds
          const extremePenalty = l < 0.08 || l > 0.94 ? 0.12 : 1;
          const weight = (0.25 + s * 2.2) * extremePenalty;
          const bucketKey = s < 0.14 ? 'neutral' : `hue-${Math.floor(h * 12) % 12}`;

          if (!buckets[bucketKey]) {
            buckets[bucketKey] = { weight: 0, rSum: 0, gSum: 0, bSum: 0, count: 0 };
          }
          buckets[bucketKey].weight += weight;
          buckets[bucketKey].rSum += r;
          buckets[bucketKey].gSum += g;
          buckets[bucketKey].bSum += b;
          buckets[bucketKey].count += 1;
        }

        const sorted = Object.values(buckets)
          .filter((b) => b.count > 0)
          .sort((a, b) => b.weight - a.weight);

        if (sorted.length === 0) {
          resolve(null);
          return;
        }

        const swatches: string[] = [];
        for (const bucket of sorted.slice(0, 4)) {
          const avgR = bucket.rSum / bucket.count;
          const avgG = bucket.gSum / bucket.count;
          const avgB = bucket.bSum / bucket.count;
          const hex = ensureReadableBarColor(avgR, avgG, avgB);
          if (!swatches.includes(hex)) {
            swatches.push(hex);
          }
        }

        resolve({
          primary: swatches[0],
          swatches,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
};

// Compute clean rounded top X-axis ticks (0, 2,000,000,000, 4,000,000,000 style)
const computeAxisTicks = (maxVal: number): number[] => {
  if (maxVal <= 0) return [0];
  if (maxVal < 10) return [0, Math.max(1, Math.floor(maxVal / 2)), maxVal];

  const pow = Math.pow(10, Math.floor(Math.log10(maxVal)));
  const candidates = [pow * 2, pow, pow * 0.5, pow * 0.25, pow * 0.2, pow * 0.1];

  for (const step of candidates) {
    if (step < 1) continue;
    const count = Math.floor(maxVal / step);
    if (count >= 2 && count <= 3) {
      const ticks: number[] = [0];
      for (let i = 1; i <= count; i++) {
        ticks.push(Math.round(i * step));
      }
      return ticks;
    }
  }

  const fallbackStep = Math.max(1, Math.floor(maxVal / 2));
  return [0, fallbackStep, fallbackStep * 2];
};

const SalesGraphApp: React.FC<SalesGraphAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
}) => {
  const [metric, setMetric] = useState<MetricKey>('TotalStreams');
  const [animate, setAnimate] = useState(false);
  const [autoPalettes, setAutoPalettes] = useState<Record<string, ExtractedPalette>>({});
  const [editingProject, setEditingProject] = useState<ProjectData | null>(null);
  const [customHexInput, setCustomHexInput] = useState('#DF88B5');

  useEffect(() => {
    setAnimate(false);
    const timer = setTimeout(() => setAnimate(true), 60);
    return () => clearTimeout(timer);
  }, [metric]);

  const rawProjects = useMemo((): ProjectData[] => {
    // Merge Standard, Deluxe, and Re-Up editions into ONE canonical project entry (Billboard 200 rule)
    const grouped: Record<string, { canonicalKey: string; canonicalTitle: string; displayTitle: string; cover: string | undefined; songs: Song[] }> = {};
    // Track ALL released songs linked to a project (including ALBUM_SINGLE and SINGLE with matching projectTitle)
    const allReleasedByProject: Record<string, Song[]> = {};

    (artist.songs || []).forEach((song) => {
      if (song.status !== 'Released') return;

      const trimmedProjectTitle = song.projectTitle?.trim();
      if (trimmedProjectTitle) {
        const projKey = canonicalizeAlbumTitle(trimmedProjectTitle).toLowerCase();
        if (!allReleasedByProject[projKey]) {
          allReleasedByProject[projKey] = [];
        }
        allReleasedByProject[projKey].push(song);
      }

      if (isAlbumReleaseType(song.releaseType)) {
        const canonicalTitle = canonicalizeAlbumTitle(song.projectTitle);
        const canonicalKey = canonicalTitle.toLowerCase();
        if (!grouped[canonicalKey]) {
          grouped[canonicalKey] = {
            canonicalKey,
            canonicalTitle,
            displayTitle: canonicalTitle,
            cover: song.coverArt || undefined,
            songs: [],
          };
        }
        grouped[canonicalKey].songs.push(song);
        if (song.releaseType === ReleaseType.DELUXE) {
          grouped[canonicalKey].displayTitle = `${canonicalTitle} (Deluxe)`;
          if (song.coverArt) grouped[canonicalKey].cover = song.coverArt;
        } else if (!grouped[canonicalKey].cover && song.coverArt) {
          grouped[canonicalKey].cover = song.coverArt;
        }
      }
    });

    const todayTotal = toRealCalendarDays({
      year: artist.currentYear,
      month: artist.currentMonth,
      day: artist.currentDay,
    });

    return Object.values(grouped).map((proj) => {
      // All-time Spotify album streams include every released track on the album,
      // including lead/pre-release/post-release singles (ALBUM_SINGLE / SINGLE) and Deluxe/Re-Up tracks.
      const spotifySongMap = new Map<string, Song>();
      proj.songs.forEach((s) => spotifySongMap.set(s.id, s));
      if (proj.canonicalKey !== 'untitled project') {
        (allReleasedByProject[proj.canonicalKey] || []).forEach((s) => {
          spotifySongMap.set(s.id, s);
        });
      }
      let totalSpotify = 0;
      spotifySongMap.forEach((song) => {
        totalSpotify += Math.max(0, Number(song.streams) || 0);
      });

      let totalPaidUsa = 0;
      let totalAdUsa = 0;
      let totalVideoUsa = 0;
      let totalCombinedUsaSales = 0;
      let totalUsaDownloads = 0;

      let totalGlobalPaid = 0;
      let totalGlobalAd = 0;
      let totalGlobalVideo = 0;
      let totalCombinedGlobalSales = 0;
      let totalGlobalDownloads = 0;

      proj.songs.forEach((song) => {
        // Real platform-tiered streams (includes YouTube Music + actual video views; no SoundCloud × 0.8)
        const globalLifetimeTiered = computeTieredStreamsFromPlatforms({
          spotify: song.streams || 0,
          appleMusic: song.appleMusicStreams || 0,
          amazonMusic: song.amazonMusicStreams || 0,
          youtubeMusic: song.youtubeMusicStreams || 0,
          soundCloud: song.soundCloudStreams || 0,
          youtubeVideoViews: sumSlice(song.dailyYoutubeVideoViewGains, 0),
        });

        totalGlobalPaid += globalLifetimeTiered.paidAudio;
        totalGlobalAd += globalLifetimeTiered.adAudio;
        totalGlobalVideo += globalLifetimeTiered.video;

        const usaStreamShare = getRegionalStreamShare(song, 'USA', artist);
        const usaItunesShare = getRegionalItunesShare(song, 'USA', artist);

        // Prefer stored daily regional streams when populated
        if (Array.isArray(song.dailyUsaStreamGains) && song.dailyUsaStreamGains.some((v) => v > 0) && globalLifetimeTiered.total > 0) {
          const usaTotalRecorded = sumSlice(song.dailyUsaStreamGains, 0);
          const ratio = Math.max(0, Math.min(1, usaTotalRecorded / Math.max(1, globalLifetimeTiered.total)));
          totalPaidUsa += Math.round(globalLifetimeTiered.paidAudio * ratio);
          totalAdUsa += Math.round(globalLifetimeTiered.adAudio * ratio);
          totalVideoUsa += Math.round(globalLifetimeTiered.video * ratio);
        } else {
          totalPaidUsa += Math.round(globalLifetimeTiered.paidAudio * usaStreamShare);
          totalAdUsa += Math.round(globalLifetimeTiered.adAudio * usaStreamShare);
          totalVideoUsa += Math.round(globalLifetimeTiered.video * usaStreamShare);
        }

        // Combined sales (physical + iTunes) — DO NOT double-count iTunes or fabricate 27% when usaSales === 0!
        const songGlobalSales = song.sales || 0;
        const songGlobalItunes = song.itunesSales || 0;
        const songUsaSales = typeof song.usaSales === 'number' ? song.usaSales : Math.floor(songGlobalSales * usaItunesShare);

        totalCombinedUsaSales += songUsaSales;
        totalUsaDownloads += Math.floor(songGlobalItunes * usaItunesShare);

        // Global chart-eligible sales exclude already-logged bulk filtered copies
        const globalBulkLogged = song.bulkFilteredSalesCount || 0;
        totalCombinedGlobalSales += Math.max(0, songGlobalSales - globalBulkLogged);
        totalGlobalDownloads += Math.max(0, songGlobalItunes - globalBulkLogged);
      });

      // Statistical bulk-audit alignment for US total
      const preUsUnits = computeAlbumUnitsFromTiers({
        tieredStreams: { paidAudio: totalPaidUsa, adAudio: totalAdUsa, video: totalVideoUsa, total: totalPaidUsa + totalAdUsa + totalVideoUsa },
        rawCombinedRegionalSales: totalCombinedUsaSales,
        regionalTrackDownloads: totalUsaDownloads,
        region: 'USA',
      });
      let statUsBulk = 0;
      if (preUsUnits.pureAlbumSales > 400 && preUsUnits.seaUnits > 50) {
        const maxExpected = Math.max(300, Math.floor(preUsUnits.seaUnits * 0.9));
        if (preUsUnits.pureAlbumSales > maxExpected * 2) {
          statUsBulk = Math.max(0, Math.floor((preUsUnits.pureAlbumSales - Math.floor(maxExpected * 1.5)) * 0.65));
        }
      }
      const usUnits = computeAlbumUnitsFromTiers({
        tieredStreams: { paidAudio: totalPaidUsa, adAudio: totalAdUsa, video: totalVideoUsa, total: totalPaidUsa + totalAdUsa + totalVideoUsa },
        rawCombinedRegionalSales: totalCombinedUsaSales,
        regionalTrackDownloads: totalUsaDownloads,
        region: 'USA',
        statisticalFilteredBulk: statUsBulk,
      });

      // Global IFPI-style blended units (1,500 paid / 4,500 ad & video + real TEA, zero double-counting)
      const globalUnits = computeAlbumUnitsFromTiers({
        tieredStreams: { paidAudio: totalGlobalPaid, adAudio: totalGlobalAd, video: totalGlobalVideo, total: totalGlobalPaid + totalGlobalAd + totalGlobalVideo },
        rawCombinedRegionalSales: totalCombinedGlobalSales,
        regionalTrackDownloads: totalGlobalDownloads,
        region: 'Global',
      });

      // Official debut lookup checks BB200, Country, Rap, and Alternative (strictly weeksOnChart === 1 / earliest)
      const officialDebutUnits = findOfficialAlbumDebutUnits(artist, proj.canonicalTitle);

      let firstWeekSales = officialDebutUnits;
      if (firstWeekSales <= 0) {
        // Fallback aligned to the album's actual release date (latest base-track release date)
        const baseTracks = proj.songs.filter(
          (s) => s.releaseType !== ReleaseType.DELUXE && s.releaseType !== ReleaseType.RE_UP
        );
        const dateTracks = baseTracks.length > 0 ? baseTracks : proj.songs;
        const albumRelDay = dateTracks
          .map((s) => (s.releaseDate ? toRealCalendarDays(s.releaseDate) : 0))
          .reduce((max, d) => Math.max(max, d), 0);
        const daysSinceAlbumRelease = albumRelDay > 0 ? Math.max(1, todayTotal - albumRelDay) : 7;

        let fwPaid = 0;
        let fwAd = 0;
        let fwVideo = 0;
        let fwCombinedUsaSales = 0;
        let fwUsaDownloads = 0;

        proj.songs.forEach((s) => {
          const streamLen = (s.dailyStreamGains || []).length;
          const win = getCompletedTrackingWindow(streamLen, daysSinceAlbumRelease, true);
          const tiered = getSongRegionalTieredStreams(s, 'USA', win.start, win.end, artist);
          fwPaid += tiered.paidAudio;
          fwAd += tiered.adAudio;
          fwVideo += tiered.video;

          const itunesShare = getRegionalItunesShare(s, 'USA', artist);
          if (Array.isArray(s.dailyUsaSalesGains) && s.dailyUsaSalesGains.length > 0) {
            const sWin = getCompletedTrackingWindow(s.dailyUsaSalesGains.length, daysSinceAlbumRelease, true);
            fwCombinedUsaSales += sumSlice(s.dailyUsaSalesGains, sWin.start, sWin.end);
          } else {
            const sWin = getCompletedTrackingWindow((s.dailySalesGains || []).length, daysSinceAlbumRelease, true);
            fwCombinedUsaSales += Math.floor(sumSlice(s.dailySalesGains, sWin.start, sWin.end) * itunesShare);
          }
          const iWin = getCompletedTrackingWindow((s.dailyItunesSalesGains || []).length, daysSinceAlbumRelease, true);
          fwUsaDownloads += Math.floor(sumSlice(s.dailyItunesSalesGains, iWin.start, iWin.end) * itunesShare);
        });

        firstWeekSales = computeAlbumUnitsFromTiers({
          tieredStreams: { paidAudio: fwPaid, adAudio: fwAd, video: fwVideo, total: fwPaid + fwAd + fwVideo },
          rawCombinedRegionalSales: fwCombinedUsaSales,
          regionalTrackDownloads: fwUsaDownloads,
          region: 'USA',
        }).totalUnits;
      }

      return {
        id: proj.songs[0].id,
        title: proj.displayTitle,
        cover: proj.cover || null,
        totalStreams: Math.floor(totalSpotify),
        totalSales: usUnits.totalUnits,
        firstWeekSales,
        globalTotalSales: globalUnits.totalUnits,
      };
    });
  }, [
    artist,
    artist.songs,
    artist.billboard200History,
    artist.billboardAlternative200History,
    artist.billboardRap200History,
    artist.billboardCountry200History,
  ]);

  // Extract dominant bar colors from project covers
  useEffect(() => {
    let cancelled = false;
    const missing = rawProjects.filter((p) => p.cover && !autoPalettes[p.title]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (p) => {
        if (!p.cover) return null;
        const palette = await sampleCoverPalette(p.cover);
        return palette ? { title: p.title, palette } : null;
      })
    ).then((results) => {
      if (cancelled) return;
      const updates: Record<string, ExtractedPalette> = {};
      results.forEach((res) => {
        if (res) updates[res.title] = res.palette;
      });
      if (Object.keys(updates).length > 0) {
        setAutoPalettes((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [rawProjects, autoPalettes]);

  const getMetricValue = (project: ProjectData, activeMetric: MetricKey): number => {
    if (activeMetric === 'TotalStreams') return project.totalStreams;
    if (activeMetric === 'Total') return project.totalSales;
    if (activeMetric === 'FirstWeek') return project.firstWeekSales;
    return project.globalTotalSales;
  };

  // Strict Highest to Lowest sort by active metric
  const projects = useMemo(() => {
    return [...rawProjects].sort((a, b) => {
      const diff = getMetricValue(b, metric) - getMetricValue(a, metric);
      if (diff !== 0) return diff;
      return a.title.localeCompare(b.title);
    });
  }, [rawProjects, metric]);

  const maxVal = useMemo(() => {
    const vals = projects.map((p) => getMetricValue(p, metric));
    return Math.max(...vals, 1);
  }, [projects, metric]);

  const axisTicks = useMemo(() => computeAxisTicks(maxVal), [maxVal]);

  // Reserve ~34% right margin of the plot track for exact comma-formatted totals
  const BAR_MAX_PCT = 66;

  const getProjectBarColor = (project: ProjectData): string => {
    return (
      artist.salesGraphColors?.[project.title] ||
      autoPalettes[project.title]?.primary ||
      getFallbackColor(project.title)
    );
  };

  const handleOpenColorPicker = (project: ProjectData) => {
    setCustomHexInput(getProjectBarColor(project));
    setEditingProject(project);
  };

  const handleSetProjectColor = (projectTitle: string, hexColor: string) => {
    const normalized = hexColor.startsWith('#') ? hexColor.toUpperCase() : `#${hexColor.toUpperCase()}`;
    setCustomHexInput(normalized);
    onUpdateArtist({
      ...artist,
      salesGraphColors: {
        ...(artist.salesGraphColors || {}),
        [projectTitle]: normalized,
      },
    });
  };

  const handleResetProjectColor = (projectTitle: string) => {
    const nextColors = { ...(artist.salesGraphColors || {}) };
    delete nextColors[projectTitle];
    onUpdateArtist({
      ...artist,
      salesGraphColors: nextColors,
    });
    const fallbackAuto =
      autoPalettes[projectTitle]?.primary || getFallbackColor(projectTitle);
    setCustomHexInput(fallbackAuto);
  };

  const metricTabs: { id: MetricKey; label: string }[] = [
    { id: 'TotalStreams', label: 'Spotify' },
    { id: 'Total', label: 'US Total' },
    { id: 'FirstWeek', label: 'US Debut' },
    { id: 'GlobalTotal', label: 'Global' },
  ];

  return (
    <div className="h-full w-full bg-black flex flex-col overflow-hidden select-none">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-black text-white flex flex-col font-sans relative overflow-hidden">
        {/* Compact Header (<15% viewport height) */}
        <header className="px-3 pt-3 pb-2.5 flex flex-col gap-2.5 bg-black border-b border-zinc-900 shrink-0 z-30">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={onBack}
                aria-label="Back"
                className="w-11 h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                <Icons.ArrowLeft />
              </button>
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-white leading-tight truncate">
                  {artist.name}
                </h1>
                <p className="text-[11px] text-zinc-400 truncate">
                  {metric === 'TotalStreams'
                    ? 'Spotify streams (Albums, EPs & Mixtapes)'
                    : metric === 'Total'
                    ? 'Cumulative US album units'
                    : metric === 'FirstWeek'
                    ? 'First-week US debut units'
                    : 'Global equivalent sales'}
                </p>
              </div>
            </div>

            <div className="w-9 h-9 rounded-full overflow-hidden border border-zinc-800 shrink-0 bg-zinc-900">
              {artist.profilePic ? (
                <img
                  src={artist.profilePic}
                  alt={artist.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-zinc-500">
                  <Icons.User size={18} />
                </div>
              )}
            </div>
          </div>

          {/* 4-Metric Segmented Control */}
          <div className="grid grid-cols-4 bg-[#141417] p-1 rounded-xl border border-zinc-800/80 gap-1">
            {metricTabs.map((tab) => {
              const isActive = metric === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setMetric(tab.id)}
                  className={`min-h-[34px] px-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                    isActive
                      ? 'bg-zinc-800 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Chart Area */}
        {projects.length > 0 ? (
          <div className="flex-1 flex flex-col overflow-hidden px-3 pt-2.5 pb-4">
            {/* Top X-Axis Header Row */}
            <div className="flex items-end pb-1.5 shrink-0">
              <div className="w-[58px] shrink-0" />
              <div className="flex-1 relative h-5">
                {axisTicks.map((tick, i) => {
                  const pct = (tick / maxVal) * BAR_MAX_PCT;
                  return (
                    <span
                      key={`${tick}-${i}`}
                      style={{ left: `${pct}%` }}
                      className={`absolute bottom-0 text-[11px] font-normal text-zinc-200 tabular-nums whitespace-nowrap ${
                        i === 0 ? 'translate-x-0' : '-translate-x-1/2'
                      }`}
                    >
                      {tick.toLocaleString('en-US')}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Horizontal Bars + Continuous Vertical Gridlines */}
            <div className="flex-1 overflow-y-auto no-scrollbar relative">
              <div className="flex min-h-full relative pb-3">
                {/* Vertical Gridlines Overlay spanning chart track */}
                <div className="absolute inset-0 flex pointer-events-none">
                  <div className="w-[58px] shrink-0" />
                  <div className="flex-1 relative">
                    {axisTicks.map((tick, i) => {
                      const pct = (tick / maxVal) * BAR_MAX_PCT;
                      return (
                        <div
                          key={`grid-${tick}-${i}`}
                          style={{ left: `${pct}%` }}
                          className="absolute top-0 bottom-0 w-px bg-zinc-800/80"
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Stacked Album Rows */}
                <div className="w-full flex flex-col gap-[5px] relative z-10">
                  {projects.map((project, idx) => {
                    const currentVal = getMetricValue(project, metric);
                    const rawPct = maxVal > 0 ? (currentVal / maxVal) * BAR_MAX_PCT : 0;
                    const barWidthPct = currentVal > 0 ? Math.max(2.5, rawPct) : 0;
                    const showTitleInside = barWidthPct >= 24;
                    const barColor = getProjectBarColor(project);
                    const inkColor = getReadableInkColor(barColor);

                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => handleOpenColorPicker(project)}
                        aria-label={`Customize bar color for ${project.title}`}
                        className="w-full flex items-center text-left group focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/60 active:opacity-85 transition-opacity"
                      >
                        {/* Square Album Cover */}
                        <div className="w-[54px] h-[54px] mr-[4px] shrink-0 bg-zinc-900 overflow-hidden relative">
                          {project.cover ? (
                            <img
                              src={project.cover}
                              alt={project.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center text-zinc-500"
                              style={{
                                background:
                                  'linear-gradient(135deg, #18181b 0%, #27272a 100%)',
                              }}
                            >
                              <Icons.Disc />
                            </div>
                          )}
                        </div>

                        {/* Bar Track & Exact Number Readout */}
                        <div className="flex-1 h-[54px] flex items-center relative min-w-0">
                          {barWidthPct > 0 && (
                            <div
                              className="h-full flex items-center justify-end overflow-hidden transition-[width,background-color] duration-700 ease-out shrink-0"
                              style={{
                                width: animate ? `${barWidthPct}%` : '0%',
                                backgroundColor: barColor,
                                transitionDelay: `${Math.min(idx * 35, 300)}ms`,
                              }}
                            >
                              {showTitleInside && (
                                <span
                                  style={{ color: inkColor }}
                                  className="text-[13px] font-medium tracking-tight truncate px-2.5 text-right w-full"
                                >
                                  {project.title}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Exact Value + Short-Bar Title Fallback */}
                          <div
                            className={`ml-2 flex items-baseline gap-1.5 min-w-0 transition-opacity duration-500 ${
                              animate ? 'opacity-100' : 'opacity-0'
                            }`}
                            style={{ transitionDelay: `${Math.min(idx * 35 + 120, 420)}ms` }}
                          >
                            <span className="text-[13px] font-normal text-white tabular-nums whitespace-nowrap shrink-0">
                              {currentVal.toLocaleString('en-US')}
                            </span>
                            {!showTitleInside && (
                              <span className="text-[12px] text-zinc-400 truncate">
                                · {project.title}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
              <Icons.BarChart2 />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">No released projects yet</p>
              <p className="text-xs text-zinc-400">
                Release an EP, Album, or Mixtape to track streams and sales here.
              </p>
            </div>
          </div>
        )}

        {/* Tap-to-Edit Bar Color Picker Bottom Sheet */}
        {editingProject && (
          <div
            onClick={() => setEditingProject(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] bg-[#141417] border-t border-zinc-800 rounded-t-3xl px-5 pt-2 pb-6 space-y-4 shadow-2xl"
            >
              {/* Grab Handle */}
              <div className="w-10 h-1.5 bg-zinc-700 rounded-full mx-auto my-1" />

              {/* Selected Project Header */}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-900 shrink-0 border border-zinc-800">
                  {editingProject.cover ? (
                    <img
                      src={editingProject.cover}
                      alt={editingProject.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-500">
                      <Icons.Disc />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-white truncate">
                    {editingProject.title}
                  </h2>
                  <p className="text-xs text-zinc-400 tabular-nums">
                    {getMetricValue(editingProject, metric).toLocaleString('en-US')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-400 hover:text-white rounded-full"
                  aria-label="Close color picker"
                >
                  <Icons.X />
                </button>
              </div>

              {/* Extracted Cover Swatches */}
              {autoPalettes[editingProject.title]?.swatches?.length ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-zinc-400">From album cover</p>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {autoPalettes[editingProject.title].swatches.map((hex) => {
                      const active = getProjectBarColor(editingProject) === hex;
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => handleSetProjectColor(editingProject.title, hex)}
                          aria-label={`Select cover swatch ${hex}`}
                          style={{ backgroundColor: hex }}
                          className={`w-11 h-11 rounded-full transition-transform active:scale-95 ${
                            active
                              ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141417]'
                              : 'border border-white/15'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Studio Color Presets */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-zinc-400">Bar color presets</p>
                <div className="grid grid-cols-6 gap-2.5">
                  {STUDIO_COLOR_PRESETS.map((hex) => {
                    const active = getProjectBarColor(editingProject) === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => handleSetProjectColor(editingProject.title, hex)}
                        aria-label={`Select preset color ${hex}`}
                        style={{ backgroundColor: hex }}
                        className={`w-11 h-11 rounded-full mx-auto transition-transform active:scale-95 ${
                          active
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141417]'
                            : 'border border-white/15'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Custom Color Input */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-3 cursor-pointer flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 min-h-[44px]">
                  <input
                    type="color"
                    value={customHexInput}
                    onChange={(e) =>
                      handleSetProjectColor(editingProject.title, e.target.value)
                    }
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                  <span className="text-xs font-medium text-zinc-200">Custom color</span>
                  <span className="text-xs font-mono text-zinc-400 ml-auto tabular-nums">
                    {getProjectBarColor(editingProject)}
                  </span>
                </label>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleResetProjectColor(editingProject.title)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 active:scale-[0.98] transition-all"
                >
                  Auto-Match Cover
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-white text-black text-xs font-semibold active:scale-[0.98] transition-all"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SalesGraphApp;
