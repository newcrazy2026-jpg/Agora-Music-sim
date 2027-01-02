import { ArtistProfile, Song, YouTubeVideo } from '../../types';
import { toRealCalendarDays } from './dateUtils';

export interface GameDateLike {
  day?: number;
  month?: number;
  year?: number;
}

export const toGameDays = (d?: GameDateLike | null): number => toRealCalendarDays(d);

export const getVideoTypeBaseRatio = (type: string): number => {
  switch (type) {
    case 'Official Music Video':
      return 0.55;
    case 'Official Visualizer':
      return 0.20;
    case 'Official Lyric Video':
      return 0.16;
    case 'Official Audio':
      return 0.15;
    case 'Performance Video':
      return 0.34;
    case 'Choreography Version':
      return 0.58;
    default:
      return 0.10;
  }
};

export const getSongDailyDemand = (song?: Partial<Song> | null, curDate?: GameDateLike | null): number => {
  if (!song) return 0;
  const totalStreams = Math.max(0, Number(song.streams) || 0);
  const gains = Array.isArray(song.dailyStreamGains)
    ? song.dailyStreamGains.map((g) => Math.max(0, Number(g) || 0)).filter((g) => Number.isFinite(g))
    : [];

  if (gains.length >= 3) {
    const recent = gains.slice(-3);
    const avg = recent.reduce((sum, val) => sum + val, 0) / recent.length;
    if (avg > 0) return Math.floor(avg);
  } else if (gains.length > 0) {
    const last = gains[gains.length - 1];
    if (last > 0) return Math.floor(last);
  }

  if (totalStreams <= 0) return 0;

  const curTotal = toGameDays(curDate);
  const relTotal = song.releaseDate ? toGameDays(song.releaseDate) : curTotal;
  const daysOld = Math.max(0, curTotal - relTotal);

  if (daysOld <= 1) {
    const firstDay = Math.max(0, Number(song.firstDayStreams) || 0);
    return Math.floor(Math.max(firstDay, totalStreams));
  }

  // Fallback estimate for older songs missing recent dailyStreamGains
  return Math.floor(totalStreams / Math.max(7, daysOld * 1.4));
};

export const getSongUploadSnapshot = (
  song: Partial<Song> | null | undefined,
  curDate: GameDateLike,
  existingMvViews = 0
) => {
  const curTotal = toGameDays(curDate);
  const relTotal = song?.releaseDate ? toGameDays(song.releaseDate) : curTotal;
  const uploadSongDaysOld = song?.releaseDate ? Math.max(0, curTotal - relTotal) : 0;
  const streamsAtUpload = Math.max(0, Number(song?.streams) || 0);
  const dailyStreamsAtUpload = getSongDailyDemand(song, curDate);
  const firstDayStreams = Math.max(0, Number(song?.firstDayStreams) || 0);

  const isReleased =
    song?.status === 'Released' ||
    (!song?.status && (streamsAtUpload > 0 || uploadSongDaysOld > 0));
  const wasSongAlreadyOut = Boolean(
    isReleased &&
      streamsAtUpload > 0 &&
      (uploadSongDaysOld >= 2 || (firstDayStreams > 0 && streamsAtUpload > firstDayStreams * 1.25))
  );

  return {
    streamsAtUpload,
    dailyStreamsAtUpload,
    uploadSongDaysOld,
    wasSongAlreadyOut,
    mvViewsAtUpload: Math.max(0, Number(existingMvViews) || 0),
  };
};

/**
 * Deterministic teaser growth curve:
 * - Day 0 (upload day): 0
 * - Day 1: 72% (big peak)
 * - Day 2: 90% (+18%, sharp slowdown)
 * - Day 3: 97% (+7%, stabilizes)
 * - Day 4+: tiny decaying trickle capped at 1.03 (+6% max ever after Day 3)
 */
export const getTeaserGrowthFactor = (daysSinceUpload: number): number => {
  const d = Math.max(0, daysSinceUpload);
  if (d <= 0) return 0;
  if (d === 1) return 0.72;
  if (d === 2) return 0.90;
  if (d === 3) return 0.97;
  return 0.97 + Math.min(0.06, 0.06 * (1 - Math.exp(-(d - 3) / 14)));
};

/**
 * BTS front-loaded curve (most views arrive in first ~10-14 days, then trickle flat).
 */
export const getBtsGrowthFactor = (daysSinceUpload: number): number => {
  const d = Math.max(0, daysSinceUpload);
  if (d <= 0) return 0;
  if (d === 1) return 0.45;
  if (d === 2) return 0.65;
  if (d === 3) return 0.77;
  return Math.min(1.0, 0.77 + 0.23 * (1 - Math.exp(-(d - 3) / 10)));
};

/**
 * Premiere bonus progress for A-List ($500K) music videos.
 * Delivers a huge opening-day spike, cools rapidly on Days 2-3, and flattens to ~0 daily extra after ~1 week.
 */
const getAListPremiereProgress = (daysSinceUpload: number): number => {
  const d = Math.max(0, daysSinceUpload);
  if (d <= 0) return 0;
  if (d === 1) return 0.85;
  if (d === 2) return 0.95;
  if (d === 3) return 0.985;
  return Math.min(1.0, 0.985 + 0.015 * (1 - Math.exp(-(d - 3) / 4)));
};

/**
 * Compute effective stream demand base for a video.
 * Late uploads (wasSongAlreadyOut === true) exclude pre-upload lifetime streams
 * and start fresh from current daily demand + new streams gained after upload.
 */
export const getEffectiveVideoStreams = (
  video: Partial<YouTubeVideo>,
  song: Partial<Song> | null | undefined,
  curDate: GameDateLike,
  demandLeadDays = 1.6
): number => {
  if (!song) return 0;
  const totalStreams = Math.max(0, Number(song.streams) || 0);

  if (video.wasSongAlreadyOut) {
    const startStreams = Math.max(0, Number(video.streamsAtUpload) || 0);
    const newStreamsSinceUpload = Math.max(0, totalStreams - startStreams);
    const demandBase = Math.max(
      0,
      video.dailyStreamsAtUpload !== undefined
        ? Number(video.dailyStreamsAtUpload) || 0
        : getSongDailyDemand(song, curDate)
    );
    return newStreamsSinceUpload + demandBase * demandLeadDays;
  }

  return totalStreams;
};

/**
 * Compute Official Music Video views with NO artificial 50K floor.
 * A-List ($500K) creates a ~2.2x Day-1 debut spike anchored to launch demand,
 * then decays rapidly back to the normal 0.55x stream rate.
 */
export const computeMusicVideoViews = (
  video: Partial<YouTubeVideo>,
  song: Partial<Song> | null | undefined,
  daysSinceUpload: number,
  curDate: GameDateLike,
  overrideStreamVolume?: number
): number => {
  const d = Math.max(0, daysSinceUpload);
  if (d <= 0) return 0;

  const baseRatio = getVideoTypeBaseRatio('Official Music Video');
  const effectiveStreams =
    overrideStreamVolume !== undefined
      ? Math.max(0, overrideStreamVolume)
      : getEffectiveVideoStreams(video, song, curDate, 1.8);

  if (effectiveStreams <= 0) return 0;

  if (video.directorType === 'Indie') {
    const indieGrowth = Math.min(1.12, Math.log10(d + 1) / Math.log10(150));
    const indieBoost = 1.0 + 0.12 * Math.exp(-Math.max(0, d - 1) / 20);
    return Math.max(0, Math.floor(effectiveStreams * baseRatio * indieBoost * indieGrowth));
  }

  const normalGrowth = Math.min(1.0, Math.log10(d + 1) / Math.log10(31));
  const normalViews = effectiveStreams * baseRatio * normalGrowth;

  if (video.directorType === 'A-List') {
    let launchDemand = 0;
    if (overrideStreamVolume !== undefined) {
      launchDemand = Math.max(0, overrideStreamVolume);
    } else if (video.wasSongAlreadyOut) {
      const dailyAtUpload =
        video.dailyStreamsAtUpload !== undefined
          ? Number(video.dailyStreamsAtUpload) || 0
          : getSongDailyDemand(song, curDate);
      launchDemand = Math.max(0, dailyAtUpload * 2.4);
    } else {
      const firstDay = Math.max(0, Number(song?.firstDayStreams) || 0);
      const gain0 =
        Array.isArray(song?.dailyStreamGains) && song!.dailyStreamGains!.length > 0
          ? Math.max(0, Number(song!.dailyStreamGains![0]) || 0)
          : 0;
      const startSnapshot = Math.max(0, Number(video.streamsAtUpload) || 0);
      launchDemand = Math.max(firstDay, gain0, startSnapshot);
      if (launchDemand <= 0) {
        launchDemand = effectiveStreams;
      }
    }

    // Anchored hype pool so Day 1 is ~2.2x a normal MV debut, then fades back to normal daily pace
    const premierePool = launchDemand * baseRatio * 0.28;
    const premiereBonus = premierePool * getAListPremiereProgress(d);
    return Math.max(0, Math.floor(normalViews + premiereBonus));
  }

  return Math.max(0, Math.floor(normalViews));
};

/**
 * Compute Day-1 MV debut views using timeline-accurate streams (no 50K/100K fake floors).
 */
export const computeMvDay1Views = (
  video: Partial<YouTubeVideo>,
  song: Partial<Song> | null | undefined,
  curDate: GameDateLike,
  includeReleaseDayExtra = true
): number => {
  if (video.wasSongAlreadyOut) {
    const demand = Math.max(
      0,
      video.dailyStreamsAtUpload !== undefined
        ? Number(video.dailyStreamsAtUpload) || 0
        : getSongDailyDemand(song, curDate)
    );
    const day1Volume = demand * 2.4;
    return computeMusicVideoViews(video, song, 1, curDate, day1Volume);
  }

  const gains: number[] = Array.isArray(song?.dailyStreamGains)
    ? song!.dailyStreamGains!.map((g) => Math.max(0, Number(g) || 0))
    : [];
  const totalGains = gains.reduce((a, b) => a + b, 0);
  const baselineStreams = Math.max(0, (Number(song?.streams) || 0) - totalGains);

  let streamsAtMvDay1 = Math.max(0, Number(song?.streams) || 0);
  if (gains.length > 0 && video.uploadDate) {
    const upTotal = toGameDays(video.uploadDate);
    const relTotal = song?.releaseDate ? toGameDays(song.releaseDate) : upTotal;
    const daysDiff = Math.max(1, upTotal + 1 - relTotal + (includeReleaseDayExtra ? 1 : 0));
    if (gains.length > daysDiff) {
      const slicedGains = gains.slice(0, daysDiff).reduce((a, b) => a + b, 0);
      streamsAtMvDay1 = baselineStreams + slicedGains;
    }
  }

  const streamVolume = Math.max(
    streamsAtMvDay1,
    Math.max(0, Number(song?.firstDayStreams) || 0),
    gains[0] || 0
  );

  return computeMusicVideoViews(video, song, 1, curDate, streamVolume);
};

export const getVideoDeterministicHash = (video: Partial<YouTubeVideo>): number => {
  let hash = 0;
  const seedStr = String(video.id || '') + String(video.title || '');
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash << 5) - hash + seedStr.charCodeAt(i);
    hash |= 0;
  }
  return hash;
};

/**
 * Unified realistic view calculator for all YouTube video types.
 */
export const computeYouTubeVideoViews = (
  video: YouTubeVideo,
  artist: ArtistProfile,
  song: Song | undefined,
  mvVideo: YouTubeVideo | undefined,
  curDate: GameDateLike
): number => {
  const curTotal = toGameDays(curDate);
  const upTotal = toGameDays(video.uploadDate);
  const daysSinceUpload = Math.max(0, curTotal - upTotal);

  if (video.type === 'Live Performance' || video.type === 'Interview' || video.type === 'Vlog') {
    // Always grow from the locked initialViews baseline so daily ticks never compound exponentially
    const rawBase = Number(video.initialViews ?? video.views) || 0;
    const baseViews = Math.max(0, rawBase);
    let growthFactor = 1.0;
    if (video.type === 'Vlog') {
      if (daysSinceUpload <= 0) growthFactor = 1.0;
      else if (daysSinceUpload === 1) growthFactor = 1.22;
      else if (daysSinceUpload <= 7) growthFactor = 1.22 + (daysSinceUpload - 1) * 0.085;
      else growthFactor = 1.73 + Math.min(0.65, Math.log10(1 + (daysSinceUpload - 7) / 10) * 0.42);
    } else {
      if (daysSinceUpload <= 1) growthFactor = 1.0;
      else if (daysSinceUpload <= 7) growthFactor = 1.0 + (daysSinceUpload - 1) * 0.015;
      else growthFactor = 1.09 + Math.min(0.18, Math.log10(1 + (daysSinceUpload - 7) / 14) * 0.12);
    }
    return Math.max(0, Math.floor(baseViews * growthFactor));
  }

  if (video.type === 'MV Teaser') {
    if (daysSinceUpload <= 0) return 0;

    const title = video.title || '';
    const isTeaser1 = title.includes('Teaser 1');
    const isTeaser2 = title.includes('Teaser 2');
    const isTeaser3 = title.includes('Teaser 3');
    const teaserOrderMultiplier = isTeaser1 ? 1.08 : isTeaser2 ? 0.82 : isTeaser3 ? 0.90 : 1.0;

    const hash = getVideoDeterministicHash(video);
    const variance = 0.86 + (Math.abs(hash % 280) / 1000); // 0.86 to 1.14
    const growthFactor = getTeaserGrowthFactor(daysSinceUpload);

    const subs = Math.max(0, Number(artist.stats?.youtubeSubscribers) || 0);
    const followers = Math.max(0, Number(artist.stats?.followers) || 0);
    const subReach = subs * 0.08 + followers * 0.03;

    let basePotential = 0;
    if (video.wasSongAlreadyOut) {
      const demand = Math.max(
        0,
        video.dailyStreamsAtUpload !== undefined
          ? Number(video.dailyStreamsAtUpload) || 0
          : getSongDailyDemand(song, curDate)
      );
      basePotential = demand * 0.35 + subReach * 0.15;
    } else if (song && (Number(song.firstDayStreams) > 0 || (song.dailyStreamGains?.length || 0) > 0)) {
      const releaseDemand = Math.max(
        Number(song.firstDayStreams) || 0,
        getSongDailyDemand(song, curDate)
      );
      const cappedDemandReach = Math.min(subReach * 2.0 + releaseDemand * 0.04, releaseDemand * 0.10);
      basePotential = subReach * 0.7 + cappedDemandReach * 0.3;
    } else {
      basePotential = subReach;
    }

    return Math.max(0, Math.floor(basePotential * teaserOrderMultiplier * variance * growthFactor));
  }

  if (video.type === 'Behind The Scenes') {
    if (daysSinceUpload <= 0) return 0;

    const isPt1 = (video.title || '').includes('Pt.1');
    const baseRatio = isPt1 ? 0.075 : 0.045;
    const growthFactor = getBtsGrowthFactor(daysSinceUpload);

    const mvViews = mvVideo
      ? Math.max(0, Number(mvVideo.views) || 0)
      : Math.floor(getEffectiveVideoStreams(video, song, curDate, 1.4) * 0.55);

    let effectiveMvBase = mvViews;
    if (video.wasSongAlreadyOut) {
      const mvAtUpload = Math.max(0, Number(video.mvViewsAtUpload) || 0);
      const newMvViews = Math.max(0, mvViews - mvAtUpload);
      const demand = Math.max(
        0,
        video.dailyStreamsAtUpload !== undefined
          ? Number(video.dailyStreamsAtUpload) || 0
          : getSongDailyDemand(song, curDate)
      );
      effectiveMvBase = newMvViews + demand * 0.55 * 1.4;
    }

    return Math.max(0, Math.floor(effectiveMvBase * baseRatio * growthFactor));
  }

  if (video.type === 'Choreography Version') {
    if (daysSinceUpload <= 0) return 0;

    const mvViews = mvVideo
      ? Math.max(0, Number(mvVideo.views) || 0)
      : Math.floor(getEffectiveVideoStreams(video, song, curDate, 1.5) * 0.55);

    let effectiveMvBase = mvViews;
    if (video.wasSongAlreadyOut) {
      const mvAtUpload = Math.max(0, Number(video.mvViewsAtUpload) || 0);
      const newMvViews = Math.max(0, mvViews - mvAtUpload);
      const demand = Math.max(
        0,
        video.dailyStreamsAtUpload !== undefined
          ? Number(video.dailyStreamsAtUpload) || 0
          : getSongDailyDemand(song, curDate)
      );
      effectiveMvBase = newMvViews + demand * 0.55 * 1.6;
    }

    const growthFactor = Math.min(1.0, Math.log10(daysSinceUpload + 1) / Math.log10(45));
    return Math.max(0, Math.floor(effectiveMvBase * 0.58 * growthFactor));
  }

  if (video.type === 'Performance Video') {
    if (daysSinceUpload <= 0) return 0;
    const effectiveStreams = getEffectiveVideoStreams(video, song, curDate, 1.6);
    const growthFactor = Math.min(1.0, Math.log10(daysSinceUpload + 1) / Math.log10(38));
    return Math.max(0, Math.floor(effectiveStreams * 0.34 * growthFactor));
  }

  if (!song) return Math.max(0, video.views || 0);

  if (video.type === 'Official Music Video') {
    return computeMusicVideoViews(video, song, daysSinceUpload, curDate);
  }

  // Official Visualizer (20%), Official Lyric Video (16%), Official Audio (15%)
  if (daysSinceUpload <= 0) return 0;
  const ratio = getVideoTypeBaseRatio(video.type);
  const effectiveStreams = getEffectiveVideoStreams(video, song, curDate, 1.5);
  const growthFactor = Math.min(1.0, Math.log10(daysSinceUpload + 1) / Math.log10(31));
  return Math.max(0, Math.floor(effectiveStreams * ratio * growthFactor));
};

/**
 * Steep diminishing conversion multiplier so hitting 10M YouTube subs is super hard
 * and 50M+ subs is practically impossible even for global icons.
 */
export const getYoutubeSubConversionTier = (currentSubs: number): number => {
  const subs = Math.max(0, currentSubs);
  if (subs < 10_000) return 0.72;
  if (subs < 100_000) return 0.44;
  if (subs < 500_000) return 0.24;
  if (subs < 1_000_000) return 0.14;
  if (subs < 5_000_000) return 0.065;
  if (subs < 10_000_000) return 0.024;
  if (subs < 25_000_000) return 0.0075;
  if (subs < 50_000_000) return 0.0018;
  return 0.00025;
};

/**
 * Realistic daily YouTube subscriber gain tied strictly to genuine new video views
 * with steep real-life diminishing returns and daily sanity caps.
 */
export const computeDailyYoutubeSubGain = (params: {
  dailyNewVideoViews: number;
  dailyYoutubeMusicStreams: number;
  totalDailyActiveStreams: number;
  currentSubs: number;
  rookieSocialPacing: number;
  randomRoll?: number;
}): number => {
  const {
    dailyNewVideoViews,
    dailyYoutubeMusicStreams,
    totalDailyActiveStreams,
    currentSubs,
    rookieSocialPacing,
    randomRoll = Math.random(),
  } = params;

  const safeSubs = Math.max(0, Number(currentSubs) || 0);
  const tier = getYoutubeSubConversionTier(safeSubs);
  const viewVariance = 0.85 + Math.max(0, Math.min(1, randomRoll)) * 0.28; // 0.85 - 1.13

  // Guard against any legacy save spikes feeding absurd daily view deltas
  const clampedNewViews = Math.min(Math.max(0, Number(dailyNewVideoViews) || 0), 25_000_000);
  const clampedYtMusic = Math.min(Math.max(0, Number(dailyYoutubeMusicStreams) || 0), 40_000_000);
  const clampedAllStreams = Math.min(Math.max(0, Number(totalDailyActiveStreams) || 0), 120_000_000);

  const fromVideoViews = clampedNewViews * 0.00042 * tier * viewVariance;
  const fromYtMusic = (clampedYtMusic / 75_000) * tier;
  const fromOtherPlatforms =
    (clampedAllStreams / 550_000) * tier * rookieSocialPacing;

  const rawGain = Math.floor(fromVideoViews + fromYtMusic + fromOtherPlatforms);

  // Hard daily ceiling scales by channel size so runaway gains can never happen
  const dailyCap =
    safeSubs < 10_000
      ? 600
      : safeSubs < 100_000
      ? 2_200
      : safeSubs < 1_000_000
      ? 6_500
      : safeSubs < 10_000_000
      ? 14_000
      : safeSubs < 25_000_000
      ? 9_000
      : safeSubs < 50_000_000
      ? 3_500
      : 800;

  return Math.max(0, Math.min(dailyCap, rawGain));
};

/**
 * Realistic Short view & subscriber scaling (for standard/organic tiers).
 */
export const computeRealisticShortStats = (params: {
  isViral: boolean;
  currentSubs: number;
  followers: number;
}): { views: number; likes: number; commentsCount: number; subGained: number } => {
  const subs = Math.max(0, params.currentSubs);
  const followers = Math.max(0, params.followers);
  const audience = Math.max(100, subs + followers * 0.35);
  const tier = getYoutubeSubConversionTier(subs);

  if (params.isViral) {
    const baseMin = Math.max(18_000, Math.min(900_000, audience * 0.65));
    const baseMax = Math.max(85_000, Math.min(4_500_000, audience * 2.1));
    const views = Math.floor(baseMin + Math.random() * Math.max(1, baseMax - baseMin));
    const likes = Math.floor(views * (0.06 + Math.random() * 0.035));
    const commentsCount = Math.floor(views * (0.0009 + Math.random() * 0.0009));
    const subGained = Math.max(5, Math.min(6_000, Math.floor(views * (0.00045 + Math.random() * 0.00045) * Math.max(0.18, tier))));
    return { views, likes, commentsCount, subGained };
  }

  const baseMin = Math.max(150, Math.min(80_000, audience * 0.04));
  const baseMax = Math.max(950, Math.min(280_000, audience * 0.16));
  const views = Math.floor(baseMin + Math.random() * Math.max(1, baseMax - baseMin));
  const likes = Math.floor(views * (0.045 + Math.random() * 0.025));
  const commentsCount = Math.floor(views * (0.0007 + Math.random() * 0.0007));
  const subGained = Math.max(1, Math.min(1_200, Math.floor(views * (0.0003 + Math.random() * 0.0004) * Math.max(0.18, tier))));
  return { views, likes, commentsCount, subGained };
};
