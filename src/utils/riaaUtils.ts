import { ArtistProfile, CertificationAuditEntry, Song, VideoType } from '../../types';
import { getRegionalItunesShare, getRegionalStreamShare } from './chartMath';

/**
 * Shared single source of truth for real-world RIAA (USA) & BPI (UK) certification math.
 *
 * RIAA official rules (US territory):
 *  - Digital Single Award: 1 pure download/sale = 1 unit, 150 on-demand audio/official video streams = 1 unit
 *  - Album Award: 1 pure physical/digital album sale = 1 unit, 10 track sales = 1 unit (TEA), 1,500 on-demand streams = 1 unit (SEA)
 *  - SoundCloud is NOT counted toward RIAA certifications; official YouTube videos ARE counted.
 *  - Tiers: Gold (500K), Platinum (1M), Multi-Platinum (2M–9M, every million), Diamond (10M+)
 *
 * BPI official rules (UK territory):
 *  - Singles: Silver (200K), Gold (400K), Platinum (600K), Multi-Platinum (1.2M+)
 *  - Albums: Silver (60K), Gold (100K), Platinum (300K), Multi-Platinum (600K+)
 *  - SoundCloud is NOT counted; official YouTube video streams ARE counted.
 */

export const RIAA_SINGLE_STREAMS_PER_UNIT = 150;
export const RIAA_ALBUM_STREAMS_PER_UNIT = 1500;
export const RIAA_ALBUM_TEA_TRACKS_PER_UNIT = 10;

export const BPI_SINGLE_STREAMS_PER_UNIT = 100;
export const BPI_ALBUM_STREAMS_PER_UNIT = 1000;

export const CERT_AUDIT_DURATION_DAYS = 7;

export const RIAA_THRESHOLDS = [
  500_000,
  1_000_000,
  2_000_000,
  3_000_000,
  4_000_000,
  5_000_000,
  6_000_000,
  7_000_000,
  8_000_000,
  9_000_000,
  10_000_000,
  11_000_000,
  12_000_000,
  15_000_000,
  20_000_000,
];

export const BPI_SINGLE_THRESHOLDS = [
  200_000,
  400_000,
  600_000,
  1_200_000,
  1_800_000,
  2_400_000,
  3_000_000,
  3_600_000,
  4_200_000,
  4_800_000,
  5_400_000,
  6_000_000,
];

export const BPI_ALBUM_THRESHOLDS = [
  60_000,
  100_000,
  300_000,
  600_000,
  900_000,
  1_200_000,
  1_500_000,
  1_800_000,
  2_100_000,
  2_400_000,
  2_700_000,
  3_000_000,
];

const OFFICIAL_CERT_VIDEO_TYPES = new Set<VideoType>([
  'Official Music Video',
  'Official Lyric Video',
  'Official Audio',
  'Official Visualizer',
  'Performance Video',
  'Choreography Version',
  'Live Performance',
]);

export interface CertTierResult {
  type: 'Silver' | 'Gold' | 'Platinum' | 'Multi-Platinum' | 'Diamond';
  multiplicity: number;
  label: string;
  threshold: number;
}

export interface RegionalSalesBreakdown {
  combinedSales: number;
  trackDownloads: number;
  pureAlbumOnlySales: number;
}

export interface CertificationUnitsBreakdown {
  pureAlbumSales: number;
  teaUnits: number;
  seaUnits: number;
  eligibleStreams: number;
  videoViews: number;
  trackDownloads: number;
  totalUnits: number;
}

const sumArray = (arr?: number[]): number => {
  if (!Array.isArray(arr) || arr.length === 0) return 0;
  return arr.reduce((sum, v) => sum + (Number(v) || 0), 0);
};

/**
 * Official YouTube video views (MV, Audio, Lyric Video, Visualizer, Performance, Choreography, Live)
 * linked to a song — eligible for RIAA & BPI certification streaming units.
 */
export function getSongOfficialYoutubeVideoViews(song: Song, artist?: ArtistProfile): number {
  const dailyYtVideoSum = sumArray(song.dailyYoutubeVideoViewGains);
  let linkedVideosSum = 0;
  if (artist && Array.isArray(artist.youtubeVideos)) {
    linkedVideosSum = artist.youtubeVideos.reduce((sum, vid) => {
      if (vid && vid.songId === song.id && OFFICIAL_CERT_VIDEO_TYPES.has(vid.type)) {
        return sum + Math.max(0, Number(vid.views) || 0);
      }
      return sum;
    }, 0);
  }
  return Math.max(0, Math.floor(Math.max(dailyYtVideoSum, linkedVideosSum)));
}

/**
 * Global on-demand audio + official video streams eligible for RIAA/BPI certifications.
 * Explicitly EXCLUDES SoundCloud (not counted by RIAA/BPI).
 */
export function getSongTotalOnDemandStreams(song: Song, artist?: ArtistProfile): number {
  const audioAndYtMusic =
    Math.max(0, Number(song.streams) || 0) +
    Math.max(0, Number(song.appleMusicStreams) || 0) +
    Math.max(0, Number(song.amazonMusicStreams) || 0) +
    Math.max(0, Number(song.youtubeMusicStreams) || 0);
  return Math.floor(audioAndYtMusic + getSongOfficialYoutubeVideoViews(song, artist));
}

/**
 * Regional RIAA/BPI-eligible streams using real stored regional arrays when available,
 * falling back to per-song genre/market regional share (never a flat 27% / 14% for everyone).
 * SoundCloud is ALWAYS excluded from the eligible stream pool.
 */
export function getSongRegionalEligibleStreams(
  song: Song,
  region: 'USA' | 'UK',
  artist?: ArtistProfile
): { eligibleStreams: number; videoViews: number } {
  const globalVideoViews = getSongOfficialYoutubeVideoViews(song, artist);
  const globalEligible = getSongTotalOnDemandStreams(song, artist);
  const globalAllInclSoundCloud =
    Math.max(0, Number(song.streams) || 0) +
    Math.max(0, Number(song.appleMusicStreams) || 0) +
    Math.max(0, Number(song.amazonMusicStreams) || 0) +
    Math.max(0, Number(song.youtubeMusicStreams) || 0) +
    Math.max(0, Number(song.soundCloudStreams) || 0);

  let share = getRegionalStreamShare(song, region, artist);
  const regionalArr = region === 'USA' ? song.dailyUsaStreamGains : song.dailyUkStreamGains;
  if (Array.isArray(regionalArr) && regionalArr.length > 0 && globalAllInclSoundCloud > 0) {
    const regSum = sumArray(regionalArr);
    const totalDailyGlobal =
      sumArray(song.dailyStreamGains) +
      sumArray(song.dailyAppleMusicStreamGains) +
      sumArray(song.dailyAmazonMusicStreamGains) +
      sumArray(song.dailyYoutubeMusicStreamGains) +
      sumArray(song.dailySoundCloudStreamGains);
    if (regSum > 0 && totalDailyGlobal > 0) {
      share = Math.max(0.01, Math.min(0.95, regSum / totalDailyGlobal));
    }
  }

  return {
    eligibleStreams: Math.floor(globalEligible * share),
    videoViews: Math.floor(globalVideoViews * share),
  };
}

/**
 * Real-world regional sales breakdown that NEVER double-counts iTunes sales on top of
 * dailyUsaSalesGains / dailyUkSalesGains (those arrays already contain physical + iTunes sales).
 */
export function getSongRegionalSalesBreakdown(
  song: Song,
  region: 'USA' | 'UK',
  artist?: ArtistProfile
): RegionalSalesBreakdown {
  const dailyRegSum = sumArray(region === 'USA' ? song.dailyUsaSalesGains : song.dailyUkSalesGains);
  const storedRegSales = Math.max(0, Number(region === 'USA' ? song.usaSales : song.ukSales) || 0);
  const itunesShare = getRegionalItunesShare(song, region, artist);

  const globalItunesTotal = Math.max(
    sumArray(song.dailyItunesSalesGains),
    Math.max(0, Number(song.itunesSales) || 0)
  );
  const regionalTrackDownloads = Math.floor(globalItunesTotal * itunesShare);

  let combinedSales: number;
  if (dailyRegSum > 0 || storedRegSales > 0) {
    // Already includes physical merch/album sales + daily regional iTunes downloads
    combinedSales = Math.floor(Math.max(dailyRegSum, storedRegSales));
  } else {
    // Legacy save fallback (no stored regional sales yet)
    const fallbackGlobal = Math.max(0, Number(song.sales) || 0) + Math.max(0, Number(song.itunesSales) || 0);
    combinedSales = Math.floor(fallbackGlobal * itunesShare);
  }

  const pureAlbumOnlySales = Math.max(0, combinedSales - regionalTrackDownloads);
  return {
    combinedSales,
    trackDownloads: Math.min(combinedSales, regionalTrackDownloads),
    pureAlbumOnlySales,
  };
}

export function getSongUSSales(song: Song, artist?: ArtistProfile): number {
  return getSongRegionalSalesBreakdown(song, 'USA', artist).combinedSales;
}

export function getSongUKSales(song: Song, artist?: ArtistProfile): number {
  return getSongRegionalSalesBreakdown(song, 'UK', artist).combinedSales;
}

/** Real-world RIAA Digital Single units (US: 1 sale = 1 unit, 150 eligible streams/official video views = 1 unit) */
export function getRIAASingleUnits(song: Song, artist?: ArtistProfile): number {
  const { eligibleStreams } = getSongRegionalEligibleStreams(song, 'USA', artist);
  const usSales = getSongUSSales(song, artist);
  return usSales + Math.floor(eligibleStreams / RIAA_SINGLE_STREAMS_PER_UNIT);
}

/** Real-world RIAA Album units breakdown (US: 1 pure album sale = 1 unit, 10 track sales = 1 TEA, 1,500 eligible streams = 1 SEA) */
export function getRIAAAlbumUnitsBreakdown(songs: Song[], artist?: ArtistProfile): CertificationUnitsBreakdown {
  if (!songs || songs.length === 0) {
    return { pureAlbumSales: 0, teaUnits: 0, seaUnits: 0, eligibleStreams: 0, videoViews: 0, trackDownloads: 0, totalUnits: 0 };
  }
  let pureAlbumSales = 0;
  let trackDownloads = 0;
  let eligibleStreams = 0;
  let videoViews = 0;

  for (const s of songs) {
    const regStreams = getSongRegionalEligibleStreams(s, 'USA', artist);
    const regSales = getSongRegionalSalesBreakdown(s, 'USA', artist);
    eligibleStreams += regStreams.eligibleStreams;
    videoViews += regStreams.videoViews;
    pureAlbumSales += regSales.pureAlbumOnlySales;
    trackDownloads += regSales.trackDownloads;
  }

  const teaUnits = Math.floor(trackDownloads / RIAA_ALBUM_TEA_TRACKS_PER_UNIT);
  const seaUnits = Math.floor(eligibleStreams / RIAA_ALBUM_STREAMS_PER_UNIT);
  return {
    pureAlbumSales,
    teaUnits,
    seaUnits,
    eligibleStreams,
    videoViews,
    trackDownloads,
    totalUnits: pureAlbumSales + teaUnits + seaUnits,
  };
}

export function getRIAAAlbumUnits(songs: Song[], artist?: ArtistProfile): number {
  return getRIAAAlbumUnitsBreakdown(songs, artist).totalUnits;
}

/** Real-world BPI Single units (UK: 1 sale = 1 unit, 100 eligible streams/official video views = 1 unit) */
export function getBPISingleUnits(song: Song, artist?: ArtistProfile): number {
  const { eligibleStreams } = getSongRegionalEligibleStreams(song, 'UK', artist);
  const ukSales = getSongUKSales(song, artist);
  return ukSales + Math.floor(eligibleStreams / BPI_SINGLE_STREAMS_PER_UNIT);
}

/** Real-world BPI Album units breakdown (UK: 1 pure album sale = 1 unit, 10 track sales = 1 TEA, 1,000 eligible streams = 1 SEA) */
export function getBPIAlbumUnitsBreakdown(songs: Song[], artist?: ArtistProfile): CertificationUnitsBreakdown {
  if (!songs || songs.length === 0) {
    return { pureAlbumSales: 0, teaUnits: 0, seaUnits: 0, eligibleStreams: 0, videoViews: 0, trackDownloads: 0, totalUnits: 0 };
  }
  let pureAlbumSales = 0;
  let trackDownloads = 0;
  let eligibleStreams = 0;
  let videoViews = 0;

  for (const s of songs) {
    const regStreams = getSongRegionalEligibleStreams(s, 'UK', artist);
    const regSales = getSongRegionalSalesBreakdown(s, 'UK', artist);
    eligibleStreams += regStreams.eligibleStreams;
    videoViews += regStreams.videoViews;
    pureAlbumSales += regSales.pureAlbumOnlySales;
    trackDownloads += regSales.trackDownloads;
  }

  const teaUnits = Math.floor(trackDownloads / 10);
  const seaUnits = Math.floor(eligibleStreams / BPI_ALBUM_STREAMS_PER_UNIT);
  return {
    pureAlbumSales,
    teaUnits,
    seaUnits,
    eligibleStreams,
    videoViews,
    trackDownloads,
    totalUnits: pureAlbumSales + teaUnits + seaUnits,
  };
}

export function getBPIAlbumUnits(songs: Song[], artist?: ArtistProfile): number {
  return getBPIAlbumUnitsBreakdown(songs, artist).totalUnits;
}

export function getRIAATierForThreshold(threshold: number): CertTierResult {
  if (threshold >= 10_000_000) {
    const mult = Math.floor(threshold / 10_000_000);
    return {
      type: 'Diamond',
      multiplicity: mult,
      label: mult > 1 ? `${mult}x Diamond` : 'Diamond',
      threshold,
    };
  }
  if (threshold >= 1_000_000) {
    const mult = Math.floor(threshold / 1_000_000);
    return {
      type: mult > 1 ? 'Multi-Platinum' : 'Platinum',
      multiplicity: mult,
      label: mult > 1 ? `${mult}x Platinum` : 'Platinum',
      threshold,
    };
  }
  return { type: 'Gold', multiplicity: 1, label: 'Gold', threshold };
}

export function getBPITierForThreshold(
  threshold: number,
  format: 'SINGLE' | 'ALBUM' | 'EP'
): CertTierResult {
  const isAlbum = format === 'ALBUM' || format === 'EP';
  if (isAlbum) {
    if (threshold >= 300_000) {
      const mult = Math.floor(threshold / 300_000);
      return {
        type: mult > 1 ? 'Multi-Platinum' : 'Platinum',
        multiplicity: mult,
        label: mult > 1 ? `${mult}x Platinum` : 'Platinum',
        threshold,
      };
    }
    if (threshold >= 100_000) return { type: 'Gold', multiplicity: 1, label: 'Gold', threshold };
    return { type: 'Silver', multiplicity: 1, label: 'Silver', threshold };
  }

  if (threshold >= 600_000) {
    const mult = Math.floor(threshold / 600_000);
    return {
      type: mult > 1 ? 'Multi-Platinum' : 'Platinum',
      multiplicity: mult,
      label: mult > 1 ? `${mult}x Platinum` : 'Platinum',
      threshold,
    };
  }
  if (threshold >= 400_000) return { type: 'Gold', multiplicity: 1, label: 'Gold', threshold };
  return { type: 'Silver', multiplicity: 1, label: 'Silver', threshold };
}

export function getRIAACertTier(units: number): CertTierResult | null {
  const matched = [...RIAA_THRESHOLDS].reverse().find((t) => units >= t);
  return matched ? getRIAATierForThreshold(matched) : null;
}

export function getBPICertTier(
  units: number,
  format: 'SINGLE' | 'ALBUM' | 'EP'
): CertTierResult | null {
  const list = format === 'ALBUM' || format === 'EP' ? BPI_ALBUM_THRESHOLDS : BPI_SINGLE_THRESHOLDS;
  const matched = [...list].reverse().find((t) => units >= t);
  return matched ? getBPITierForThreshold(matched, format) : null;
}

export function getCertThresholds(
  body: 'RIAA' | 'BPI',
  format: 'SINGLE' | 'ALBUM' | 'EP'
): number[] {
  if (body === 'RIAA') return RIAA_THRESHOLDS;
  return format === 'ALBUM' || format === 'EP' ? BPI_ALBUM_THRESHOLDS : BPI_SINGLE_THRESHOLDS;
}

export function buildCertMilestoneId(
  body: 'RIAA' | 'BPI',
  format: 'SINGLE' | 'ALBUM' | 'EP',
  targetId: string,
  threshold: number
): string {
  const isAlbum = format === 'ALBUM' || format === 'EP';
  if (body === 'RIAA') {
    return isAlbum ? `riaa-album-${targetId}-${threshold}` : `riaa-${targetId}-${threshold}`;
  }
  return isAlbum ? `bpi-album-${targetId}-${threshold}` : `bpi-single-${targetId}-${threshold}`;
}

export function getHighestUncertifiedThreshold(params: {
  body: 'RIAA' | 'BPI';
  format: 'SINGLE' | 'ALBUM' | 'EP';
  targetId: string;
  units: number;
  achievedMilestones: string[];
  auditQueue?: Record<string, CertificationAuditEntry>;
}): CertTierResult | null {
  const { body, format, targetId, units, achievedMilestones, auditQueue } = params;
  const thresholds = getCertThresholds(body, format);
  const eligible = thresholds.filter((t) => units >= t);
  if (eligible.length === 0) return null;
  const highest = eligible[eligible.length - 1];
  const mId = buildCertMilestoneId(body, format, targetId, highest);
  const alreadyCertified = achievedMilestones.includes(mId) || auditQueue?.[mId]?.status === 'certified';
  if (alreadyCertified) return null;
  return body === 'RIAA' ? getRIAATierForThreshold(highest) : getBPITierForThreshold(highest, format);
}

export function getHighestCertifiedTier(params: {
  body: 'RIAA' | 'BPI';
  format: 'SINGLE' | 'ALBUM' | 'EP';
  targetId: string;
  achievedMilestones: string[];
  auditQueue?: Record<string, CertificationAuditEntry>;
}): { tier: CertTierResult; auditEntry?: CertificationAuditEntry } | null {
  const { body, format, targetId, achievedMilestones, auditQueue } = params;
  const thresholds = [...getCertThresholds(body, format)].reverse();
  for (const t of thresholds) {
    const mId = buildCertMilestoneId(body, format, targetId, t);
    const entry = auditQueue?.[mId];
    if (entry?.status === 'certified' || achievedMilestones.includes(mId)) {
      const tier = body === 'RIAA' ? getRIAATierForThreshold(t) : getBPITierForThreshold(t, format);
      return { tier, auditEntry: entry };
    }
  }
  return null;
}
