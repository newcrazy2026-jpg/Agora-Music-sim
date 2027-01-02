import { ArtistProfile, Billboard200Entry, Genre, RadioStation, ReleaseType, Song } from '../../types';
import { getAdjustedPlayerFactor, normalizeCountryName } from '../../constants';
import { matchesGenreFilter } from './chartFilterUtils';

export type ChartRegion = 'USA' | 'UK' | 'Canada' | 'Korea' | 'Israel' | 'Palestine' | 'Global' | 'GlobalExclUS';

export interface TieredStreams {
  paidAudio: number;
  adAudio: number;
  video: number;
  total: number;
}

export interface AlbumUnitsBreakdown {
  pureAlbumSales: number;
  teaUnits: number;
  seaUnits: number;
  paidSea: number;
  adSea: number;
  videoSea: number;
  totalUnits: number;
  trackDownloads: number;
}

/**
 * Canonical project title stripping edition suffixes so Standard, Deluxe,
 * and Re-Up editions combine into a single Billboard 200 / Sales Graph entry.
 */
export const canonicalizeAlbumTitle = (title?: string | null): string => {
  if (!title) return 'Untitled Project';
  return String(title)
    .replace(/\s*\(deluxe edition\)/gi, '')
    .replace(/\s*\(deluxe\)/gi, '')
    .replace(/\s*\(re-up\)/gi, '')
    .trim();
};

export const getAlbumChartId = (title?: string | null): string => {
  const canonical = canonicalizeAlbumTitle(title);
  return `player-proj-${canonical.replace(/\s+/g, '-').toLowerCase()}`;
};

export const isAlbumReleaseType = (releaseType?: ReleaseType | string): boolean => {
  return (
    releaseType === ReleaseType.EP ||
    releaseType === ReleaseType.ALBUM ||
    releaseType === ReleaseType.DELUXE ||
    releaseType === ReleaseType.RE_UP ||
    releaseType === ReleaseType.MIXTAPE ||
    releaseType === ReleaseType.LIVE_ALBUM ||
    releaseType === ReleaseType.COMPILATION ||
    releaseType === ReleaseType.COLLAB_ALBUM
  );
};

export const isCountryGenre = (genre?: Genre | string | null): boolean => {
  if (!genre) return false;
  return genre === Genre.COUNTRY || String(genre).trim().toLowerCase() === 'country';
};

export const isKpopGenre = (genre?: Genre | string | null): boolean => {
  if (!genre) return false;
  const g = String(genre).trim().toLowerCase();
  return genre === Genre.KPOP || g === 'k-pop' || g === 'kpop';
};

/**
 * Real-world regional streaming share per track based on genre and market.
 * Does NOT force non-Country tracks on a Country album into Country's share.
 */
export const getRegionalStreamShare = (
  song: Pick<Song, 'id' | 'genre' | 'localizationCampaigns' | 'projectTitle'>,
  region: ChartRegion,
  artist?: Pick<ArtistProfile, 'originCountry' | 'activeBoosts' | 'countryPopularity' | 'playlistPlacements'> & { country?: string }
): number => {
  if (region === 'Global') return 1.0;

  const isCountry = isCountryGenre(song.genre);
  const isKpop = isKpopGenre(song.genre);

  if (region === 'Canada') {
    const baseCanada = getAdjustedPlayerFactor(song as any, 'Canada', 0.12, artist);
    const hasHotHitsCanada = Boolean(
      artist?.playlistPlacements?.some(
        (p) => p.songId === song.id && p.playlistName === 'Hot Hits Canada'
      )
    );
    return Math.min(0.5, hasHotHitsCanada ? baseCanada * 1.18 : baseCanada);
  }

  let share = 0.27;
  if (region === 'USA') {
    share = isCountry ? 0.65 : isKpop ? 0.16 : 0.27;
  } else if (region === 'GlobalExclUS') {
    share = isCountry ? 0.35 : isKpop ? 0.84 : 0.73;
  } else if (region === 'UK') {
    share = isCountry ? 0.05 : isKpop ? 0.06 : 0.12;
  } else if (region === 'Korea') {
    share = isCountry ? 0.02 : isKpop ? 0.38 : 0.08;
  } else if (region === 'Israel') {
    const baseIsrael = getAdjustedPlayerFactor(song as any, 'Israel', 0.022, artist);
    return Math.max(0.002, Math.min(0.45, baseIsrael));
  } else if (region === 'Palestine') {
    const basePalestine = getAdjustedPlayerFactor(song as any, 'Palestine', 0.015, artist);
    return Math.max(0.002, Math.min(0.45, basePalestine));
  }

  if (region !== 'GlobalExclUS' && artist?.activeBoosts?.length) {
    const targetRegion = region === 'Korea' ? 'South Korea' : region;
    const appliedBoostKeys = new Set<string>();
    const canonProj = song.projectTitle ? canonicalizeAlbumTitle(song.projectTitle).toLowerCase() : '';
    artist.activeBoosts.forEach((b) => {
      const isSongMatch = b.songId && b.songId === song.id;
      const isAlbumMatch = b.albumTitle && canonProj && canonicalizeAlbumTitle(b.albumTitle).toLowerCase() === canonProj;
      const isGeneralMatch = !b.songId && !b.albumTitle;
      if ((isSongMatch || isAlbumMatch || isGeneralMatch) && (!b.type || b.type === 'Stream')) {
        const bTarget = normalizeCountryName(b.targetCountry || b.country);
        if (bTarget === targetRegion) {
          const dedupeKey = b.source ? `${b.source}-${bTarget}` : b.songId || b.id;
          if (!appliedBoostKeys.has(dedupeKey)) {
            appliedBoostKeys.add(dedupeKey);
            const mult = Number(b.multiplier);
            if (Number.isFinite(mult) && mult > 0) share *= mult;
          }
        }
      }
    });
  }

  return Math.max(0.01, Math.min(0.95, share));
};

/**
 * Real-world regional iTunes / digital track download share.
 */
export const getRegionalItunesShare = (
  song: Pick<Song, 'id' | 'genre' | 'localizationCampaigns' | 'projectTitle'>,
  region: ChartRegion,
  artist?: Pick<ArtistProfile, 'originCountry' | 'activeBoosts' | 'countryPopularity' | 'playlistPlacements'> & { country?: string }
): number => {
  if (region === 'Global') return 1.0;
  const isCountry = isCountryGenre(song.genre);
  const isKpop = isKpopGenre(song.genre);

  if (region === 'USA') return isCountry ? 0.85 : isKpop ? 0.22 : 0.27;
  if (region === 'GlobalExclUS') return isCountry ? 0.15 : isKpop ? 0.78 : 0.73;
  if (region === 'UK') return isCountry ? 0.04 : isKpop ? 0.08 : 0.14;
  if (region === 'Korea') return isCountry ? 0.02 : isKpop ? 0.42 : 0.08;
  if (region === 'Israel') return Math.min(0.35, getAdjustedPlayerFactor(song as any, 'Israel', 0.018, artist));
  if (region === 'Palestine') return Math.min(0.35, getAdjustedPlayerFactor(song as any, 'Palestine', 0.012, artist));
  return Math.min(0.45, getAdjustedPlayerFactor(song as any, 'Canada', 0.12, artist));
};

/**
 * Sum a slice of a numeric array safely.
 */
export const sumSlice = (arr: number[] | undefined, start: number, end?: number): number => {
  if (!Array.isArray(arr) || arr.length === 0) return 0;
  return arr.slice(start, end).reduce((a, b) => a + (Number(b) || 0), 0);
};

/**
 * Compute real-world tiered stream counts from actual platform breakdown.
 * - Paid audio: Apple Music (100%) + Spotify Premium (65%) + Amazon Unlimited (55%)
 * - Ad-supported audio: Spotify Free (35%) + Amazon Free (45%) + SoundCloud (100%, no arbitrary 0.8 penalty)
 * - Video / Programmed: YouTube Music (100%) + actual official YouTube video views
 */
export const computeTieredStreamsFromPlatforms = (platforms: {
  spotify: number;
  appleMusic: number;
  amazonMusic: number;
  youtubeMusic: number;
  soundCloud: number;
  youtubeVideoViews?: number;
}): TieredStreams => {
  const spotify = Math.max(0, Number(platforms.spotify) || 0);
  const apple = Math.max(0, Number(platforms.appleMusic) || 0);
  const amazon = Math.max(0, Number(platforms.amazonMusic) || 0);
  const ytMusic = Math.max(0, Number(platforms.youtubeMusic) || 0);
  const sc = Math.max(0, Number(platforms.soundCloud) || 0);
  const ytVideo = Math.max(0, Number(platforms.youtubeVideoViews) || 0);

  const paidAudio = apple + spotify * 0.65 + amazon * 0.55;
  const adAudio = spotify * 0.35 + amazon * 0.45 + sc;
  const video = ytMusic + ytVideo;
  return {
    paidAudio: Math.round(paidAudio),
    adAudio: Math.round(adAudio),
    video: Math.round(video),
    total: Math.round(paidAudio + adAudio + video),
  };
};

/**
 * Returns the regional weekly stream totals (tiered) for a song over [start, end),
 * preferring real stored regional daily arrays when populated and falling back cleanly
 * to the per-track genre/market ratio for older saves.
 */
export const getSongRegionalTieredStreams = (
  song: Song,
  region: ChartRegion,
  start: number,
  end: number | undefined,
  artist?: Pick<ArtistProfile, 'originCountry' | 'activeBoosts' | 'countryPopularity' | 'playlistPlacements'> & { country?: string }
): TieredStreams => {
  const globalTiered = computeTieredStreamsFromPlatforms({
    spotify: sumSlice(song.dailyStreamGains, start, end),
    appleMusic: sumSlice(song.dailyAppleMusicStreamGains, start, end),
    amazonMusic: sumSlice(song.dailyAmazonMusicStreamGains, start, end),
    youtubeMusic: sumSlice(song.dailyYoutubeMusicStreamGains, start, end),
    soundCloud: sumSlice(song.dailySoundCloudStreamGains, start, end),
    youtubeVideoViews: sumSlice(song.dailyYoutubeVideoViewGains, start, end),
  });

  if (region === 'Global') return globalTiered;

  // Prefer actual stored regional daily stream arrays when available & aligned
  const regionalArr =
    region === 'USA'
      ? song.dailyUsaStreamGains
      : region === 'UK'
        ? song.dailyUkStreamGains
        : region === 'Canada'
          ? song.dailyCanadaStreamGains
          : region === 'Korea'
            ? song.dailyKoreaStreamGains
            : region === 'Israel'
              ? song.dailyIsraelStreamGains
              : region === 'Palestine'
                ? song.dailyPalestineStreamGains
                : undefined;

  if (region === 'GlobalExclUS' && Array.isArray(song.dailyUsaStreamGains) && song.dailyUsaStreamGains.length > 0 && globalTiered.total > 0) {
    const usaSlice = song.dailyUsaStreamGains.slice(start, end);
    const hasData = usaSlice.some((v) => v > 0);
    if (hasData) {
      const usaSum = usaSlice.reduce((a, b) => a + (Number(b) || 0), 0);
      const ratio = Math.max(0, Math.min(1, 1 - usaSum / Math.max(1, globalTiered.total)));
      return {
        paidAudio: Math.round(globalTiered.paidAudio * ratio),
        adAudio: Math.round(globalTiered.adAudio * ratio),
        video: Math.round(globalTiered.video * ratio),
        total: Math.round(globalTiered.total * ratio),
      };
    }
  }

  if (regionalArr && regionalArr.length > 0 && globalTiered.total > 0) {
    const regSlice = regionalArr.slice(start, end);
    if (regSlice.some((v) => v > 0)) {
      const regSum = regSlice.reduce((a, b) => a + (Number(b) || 0), 0);
      const ratio = Math.max(0, Math.min(1, regSum / Math.max(1, globalTiered.total)));
      return {
        paidAudio: Math.round(globalTiered.paidAudio * ratio),
        adAudio: Math.round(globalTiered.adAudio * ratio),
        video: Math.round(globalTiered.video * ratio),
        total: Math.round(globalTiered.total * ratio),
      };
    }
  }

  const share = getRegionalStreamShare(song, region, artist);
  return {
    paidAudio: Math.round(globalTiered.paidAudio * share),
    adAudio: Math.round(globalTiered.adAudio * share),
    video: Math.round(globalTiered.video * share),
    total: Math.round(globalTiered.total * share),
  };
};

/**
 * Returns real-world SEA / TEA / pure album unit breakdown using:
 * - US / Canada (Billboard 200): 1,250 paid / 3,750 ad-supported / 3,750 video
 * - UK (OCC): 1,000 paid / 2,500 ad-supported / 2,500 video
 * - Global (blended IFPI-style): 1,500 paid / 4,500 ad-supported / 4,500 video
 * Track downloads are counted ONCE as TEA (10 downloads = 1 unit), never double-counted in pure sales.
 */
export const computeAlbumUnitsFromTiers = (params: {
  tieredStreams: TieredStreams;
  rawCombinedRegionalSales: number; // Physical + regional iTunes track downloads (as stored in dailyUsaSalesGains / usaSales)
  regionalTrackDownloads: number;   // Actual regional iTunes track downloads for the same window
  region: ChartRegion;
  statisticalFilteredBulk?: number;
}): AlbumUnitsBreakdown => {
  const { tieredStreams, rawCombinedRegionalSales, regionalTrackDownloads, region } = params;
  const statBulk = Math.max(0, Math.floor(params.statisticalFilteredBulk || 0));

  const paidDiv = region === 'UK' ? 1000 : region === 'Global' ? 1500 : 1250;
  const adDiv = region === 'UK' ? 2500 : region === 'Global' ? 4500 : 3750;
  const videoDiv = adDiv;

  const paidSea = Math.floor(Math.max(0, tieredStreams.paidAudio) / paidDiv);
  const adSea = Math.floor(Math.max(0, tieredStreams.adAudio) / adDiv);
  const videoSea = Math.floor(Math.max(0, tieredStreams.video) / videoDiv);
  const seaUnits = paidSea + adSea + videoSea;

  const cleanDownloads = Math.max(0, Math.floor(regionalTrackDownloads));
  const teaUnits = Math.floor(cleanDownloads / 10);

  // Strip single-track digital downloads out of the combined sales pool so they are NOT double-counted with TEA
  const physicalAndAlbumOnly = Math.max(0, Math.floor(rawCombinedRegionalSales) - cleanDownloads);
  const pureAlbumSales = Math.max(0, physicalAndAlbumOnly - statBulk);

  return {
    pureAlbumSales,
    teaUnits,
    seaUnits,
    paidSea,
    adSea,
    videoSea,
    totalUnits: pureAlbumSales + teaUnits + seaUnits,
    trackDownloads: cleanDownloads,
  };
};

/**
 * Computes the exact aligned 7-day tracking window indices within a song's daily array
 * starting from `daysSinceRelease` days ago.
 * Example: if an array has length 15 and the song/album released 7 days ago,
 * completed tracking week is indices [length-8, length-1).
 */
export const getCompletedTrackingWindow = (
  arrLength: number,
  daysOut: number,
  isDebutWeek: boolean
): { start: number; end: number } => {
  const end = Math.max(0, arrLength - 1);
  if (isDebutWeek) {
    const start = Math.max(0, end - Math.min(7, Math.max(1, daysOut)));
    return { start, end };
  }
  const start = Math.max(0, end - 7);
  return { start, end };
};

/**
 * Front-loaded first-week cumulative share curve for real-world midweek projections.
 * Day 1 ≈ 26%, Day 2 ≈ 17%, Day 3 ≈ 13%, Day 4 ≈ 12%, Day 5 ≈ 11%, Day 6 ≈ 11%, Day 7 ≈ 10%.
 */
const FIRST_WEEK_CUMULATIVE_SHARE = [0, 0.26, 0.43, 0.56, 0.68, 0.79, 0.90, 1.0];

export const getFrontLoadProjectionFactor = (daysOut: number): number => {
  const d = Math.max(1, Math.min(7, Math.round(daysOut)));
  const cumShare = FIRST_WEEK_CUMULATIVE_SHARE[d] || 1.0;
  return 1 / cumShare;
};

/**
 * Strict genre chart eligibility: at least 50% of the album's tracks must match
 * the target genre filter (prevents off-genre albums sneaking in via 1 bonus track or artist tag).
 */
export const isAlbumEligibleForGenre = (songs: Song[], genreFilter: Genre): boolean => {
  if (!songs || songs.length === 0) return false;
  const matchingCount = songs.filter((s) => matchesGenreFilter(s.genre, genreFilter)).length;
  return matchingCount >= Math.ceil(songs.length * 0.5);
};

/**
 * Realistic genre album chart market-size multiplier relative to overall Billboard 200.
 */
export const getGenreAlbumMarketScale = (genreFilter: Genre): number => {
  if (genreFilter === Genre.COUNTRY) return 0.55;
  if (genreFilter === Genre.RAP || genreFilter === Genre.RB) return 0.50;
  if (genreFilter === Genre.ALTERNATIVE || genreFilter === Genre.ROCK || genreFilter === Genre.INDIE) return 0.28;
  return 0.45;
};

/**
 * Strict radio station country matchers so foreign stations never leak into US/UK/Canada charts.
 */
export const isUsRadioStation = (st?: RadioStation | null): boolean => {
  if (!st) return false;
  const c = String(st.country || '').trim().toLowerCase();
  if (c === 'usa' || c === 'us' || c === 'united states') return true;
  // SiriusXM satellite radio networks are North American (count for US Billboard airplay)
  if (String(st.name || '').toLowerCase().includes('siriusxm')) return true;
  return false;
};

export const isUkRadioStation = (st?: RadioStation | null): boolean => {
  if (!st) return false;
  const c = String(st.country || '').trim().toLowerCase();
  return c === 'uk' || c === 'united kingdom' || c === 'gb';
};

export const isCanadaRadioStation = (st?: RadioStation | null): boolean => {
  if (!st) return false;
  const c = String(st.country || '').trim().toLowerCase();
  if (c === 'canada' || c === 'ca') return true;
  // SiriusXM satellite radio also reaches Canada (~11% North American listener share)
  if (String(st.name || '').toLowerCase().includes('siriusxm')) return true;
  return false;
};

export const isIsraelRadioStation = (st?: RadioStation | null): boolean => {
  if (!st) return false;
  const c = String(st.country || '').trim().toLowerCase();
  return c === 'israel' || c === 'il';
};

export const isPalestineRadioStation = (st?: RadioStation | null): boolean => {
  if (!st) return false;
  const c = String(st.country || '').trim().toLowerCase();
  return c === 'palestine' || c === 'ps';
};

/**
 * Safe chronological debut-entry lookup across all relevant Billboard album histories.
 * Checks Billboard 200, Alternative, Rap/R&B, and Country. Only returns an entry marked
 * weeksOnChart === 1 (or the earliest chronologically if weeksOnChart is missing) — never
 * blindly grabbing a later week.
 */
export const findOfficialAlbumDebutUnits = (
  artist: ArtistProfile,
  canonicalTitle: string
): number => {
  const albumId = getAlbumChartId(canonicalTitle);
  const histories = [
    artist.billboard200History || [],
    artist.billboardCountry200History || [],
    artist.billboardRap200History || [],
    artist.billboardAlternative200History || [],
  ];

  for (const history of histories) {
    const matches: { entry: Billboard200Entry; order: number }[] = [];
    history.forEach((week, idx) => {
      (week?.entries || []).forEach((e) => {
        if (e && e.albumId === albumId) {
          matches.push({ entry: e, order: idx });
        }
      });
    });

    if (matches.length > 0) {
      const explicitDebut = matches.find((m) => m.entry.weeksOnChart === 1);
      if (explicitDebut) return explicitDebut.entry.activity;
      const earliest = matches.sort((a, b) => a.entry.weeksOnChart - b.entry.weeksOnChart || a.order - b.order)[0];
      if (earliest && earliest.entry.weeksOnChart <= 2) return earliest.entry.activity;
    }
  }
  return 0;
};
