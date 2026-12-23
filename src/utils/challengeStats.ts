import {
  ArtistProfile,
  ChallengeAlbumStat,
  ChallengeHot100SongStat,
  ChallengePlayerSnapshot,
  ChallengeSongStat,
  ChallengeVideoStat,
  ReleaseType,
} from '../../types';
import {
  cleanTitleForMatching,
  getArtistNamesList,
  matchPlayerAlbumEntry,
  matchPlayerSongEntry,
} from './chartFilterUtils';

const ALBUM_RELEASE_TYPES = new Set<string>([
  ReleaseType.EP,
  ReleaseType.ALBUM,
  ReleaseType.DELUXE,
  ReleaseType.RE_UP,
  ReleaseType.MIXTAPE,
  ReleaseType.LIVE_ALBUM,
  ReleaseType.COMPILATION,
  ReleaseType.COLLAB_ALBUM,
]);

const MAX_REMOTE_URL_LEN = 2000;
const MAX_INLINE_COVER_LEN = 20000;
const MAX_INLINE_WIDE_LEN = 22000;
const MAX_INLINE_AVATAR_LEN = 24000;
const MAX_TOTAL_SNAPSHOT_BYTES = 450000;

export function isValidChallengeCode(code: string): boolean {
  return /^[1-9][0-9]{3}$/.test(code.trim());
}

/**
 * Strips Challenge Mode server metadata from an artist profile.
 * Used on BOTH export and import so exported files become standalone Solo saves.
 */
export function stripChallengeServer<T extends Partial<ArtistProfile> | null | undefined>(profile: T): T {
  if (!profile || typeof profile !== 'object') return profile;
  if ('challengeServer' in profile) {
    const copy = { ...(profile as Record<string, any>) };
    delete copy.challengeServer;
    return copy as T;
  }
  return profile;
}

function safeNonNeg(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num);
}

function safeString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return (str || fallback).slice(0, maxLen);
}

function isAllowedRemoteUrl(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= MAX_REMOTE_URL_LEN &&
    (trimmed.startsWith('https://') || trimmed.startsWith('http://'))
  );
}

function isAllowedInlineImage(val: unknown, maxLen: number = MAX_INLINE_COVER_LEN): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= maxLen &&
    /^data:image\/(jpeg|jpg|png|webp);base64,/.test(trimmed)
  );
}

export function getSafeSyncImageUrl(raw: unknown, maxLen: number = MAX_INLINE_COVER_LEN): string | null {
  if (typeof raw !== 'string') return null;
  if (isAllowedRemoteUrl(raw) || isAllowedInlineImage(raw, maxLen)) return raw.trim();
  return null;
}

function getDisplayImageUrl(raw: unknown, allowRawDataUri: boolean, maxLen: number = MAX_INLINE_COVER_LEN): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  if (allowRawDataUri && trimmed.startsWith('data:image/')) return trimmed;
  if (isAllowedInlineImage(trimmed, maxLen)) return trimmed;
  return null;
}

// Cache compressed thumbnails in memory so we only encode each unique image once
const thumbCache = new Map<string, string | null>();

function getInlineLimitForKind(kind: 'square' | 'wide' | 'avatar'): number {
  if (kind === 'avatar') return MAX_INLINE_AVATAR_LEN;
  if (kind === 'wide') return MAX_INLINE_WIDE_LEN;
  return MAX_INLINE_COVER_LEN;
}

function makeImageCacheKey(raw: string, kind: 'square' | 'wide' | 'avatar'): string {
  const len = raw.length;
  const head = raw.slice(0, 64);
  const tail = raw.slice(-48);
  return `v2:${kind}:${len}:${head}:${tail}`;
}

export async function compressDataUriToThumbnail(
  rawUrl: string | null | undefined,
  kind: 'square' | 'wide' | 'avatar'
): Promise<string | null> {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const maxLen = getInlineLimitForKind(kind);
  if (isAllowedRemoteUrl(trimmed)) return trimmed;
  if (isAllowedInlineImage(trimmed, maxLen)) return trimmed;
  if (!trimmed.startsWith('data:image/')) return null;

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }

  const key = makeImageCacheKey(trimmed, kind);
  if (thumbCache.has(key)) {
    return thumbCache.get(key) ?? null;
  }

  const result = await new Promise<string | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        // Prefer WebP first (sharper detail at much smaller byte size) with JPEG fallbacks
        const attempts: Array<{ w: number; h: number; mime: 'image/webp' | 'image/jpeg'; qualities: number[] }> =
          kind === 'avatar'
            ? [
                { w: 320, h: 320, mime: 'image/webp', qualities: [0.86, 0.78, 0.68, 0.56] },
                { w: 256, h: 256, mime: 'image/webp', qualities: [0.78, 0.68, 0.56] },
                { w: 256, h: 256, mime: 'image/jpeg', qualities: [0.84, 0.76, 0.66, 0.54] },
                { w: 200, h: 200, mime: 'image/jpeg', qualities: [0.78, 0.68, 0.56, 0.44] },
              ]
            : kind === 'wide'
              ? [
                  { w: 400, h: 225, mime: 'image/webp', qualities: [0.84, 0.76, 0.66, 0.54] },
                  { w: 320, h: 180, mime: 'image/webp', qualities: [0.76, 0.66, 0.54] },
                  { w: 320, h: 180, mime: 'image/jpeg', qualities: [0.82, 0.74, 0.64, 0.52] },
                  { w: 256, h: 144, mime: 'image/jpeg', qualities: [0.76, 0.66, 0.54, 0.42] },
                ]
              : [
                  { w: 288, h: 288, mime: 'image/webp', qualities: [0.84, 0.76, 0.66, 0.54] },
                  { w: 224, h: 224, mime: 'image/webp', qualities: [0.76, 0.66, 0.54] },
                  { w: 224, h: 224, mime: 'image/jpeg', qualities: [0.82, 0.74, 0.64, 0.52] },
                  { w: 176, h: 176, mime: 'image/jpeg', qualities: [0.76, 0.66, 0.54, 0.42] },
                ];

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        const srcW = img.naturalWidth || img.width || attempts[0].w;
        const srcH = img.naturalHeight || img.height || attempts[0].h;
        const srcAspect = srcW / Math.max(1, srcH);

        for (const attempt of attempts) {
          // Avoid upscaling tiny source images
          const targetW = Math.min(attempt.w, Math.max(1, srcW));
          const targetH = Math.min(attempt.h, Math.max(1, srcH));
          const dstAspect = attempt.w / attempt.h;
          const drawW = srcAspect > dstAspect ? targetW : Math.max(1, Math.round(targetH * dstAspect));
          const drawH = srcAspect > dstAspect ? Math.max(1, Math.round(targetW / dstAspect)) : targetH;
          const finalW = Math.min(attempt.w, drawW);
          const finalH = Math.min(attempt.h, drawH);

          canvas.width = finalW;
          canvas.height = finalH;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          // Center-crop ("object-cover") so covers, avatars, and 16:9 thumbnails stay crisp
          let sx = 0;
          let sy = 0;
          let sw = srcW;
          let sh = srcH;
          if (srcAspect > dstAspect) {
            sw = srcH * dstAspect;
            sx = (srcW - sw) / 2;
          } else {
            sh = srcW / dstAspect;
            sy = (srcH - sh) / 2;
          }

          ctx.clearRect(0, 0, finalW, finalH);
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, finalW, finalH);

          for (const q of attempt.qualities) {
            const out = canvas.toDataURL(attempt.mime, q);
            if (!out.startsWith(`data:${attempt.mime};base64,`)) break;
            if (out.length <= maxLen) {
              resolve(out);
              return;
            }
          }
        }
        resolve(null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = trimmed;
  });

  if (thumbCache.size > 150) {
    thumbCache.clear();
  }
  thumbCache.set(key, result);
  return result;
}

/**
 * Computes Billboard Hot 100 entries count and longest-charting Hot 100 songs
 * using the exact same matching rules as ChartHistoryApp.tsx.
 */
function computeHot100Stats(artist: ArtistProfile, allowRawDataUri: boolean): {
  hot100Entries: number;
  topHot100Songs: ChallengeHot100SongStat[];
} {
  const songs = Array.isArray(artist.songs) ? artist.songs : [];
  const releasedSongs = songs.filter((s) => s && s.status === 'Released');
  const artistNamesList = getArtistNamesList(artist);
  const history = Array.isArray(artist.billboardHistory) ? artist.billboardHistory : [];

  const songMap = new Map<
    string,
    { title: string; peak: number; weekDates: Set<string>; maxRecordedWeeks: number; coverRaw: string | null }
  >();

  for (const chart of history) {
    if (!chart || !Array.isArray(chart.entries)) continue;
    const weekDate = String(chart.weekDate || '');
    for (const entry of chart.entries) {
      if (!entry) continue;
      const matched = matchPlayerSongEntry(entry, releasedSongs, artistNamesList);
      if (!matched) continue;
      const key = matched.id;
      const rank = Math.max(1, Math.min(100, Number(entry.rank) || 100));
      const reportedWeeks = safeNonNeg(entry.weeksOnChart);
      const coverRaw = matched.coverArt || matched.originalCoverArt || entry.coverArt || artist.profilePic || null;
      const existing = songMap.get(key);
      if (!existing) {
        const weekDates = new Set<string>();
        if (weekDate) weekDates.add(weekDate);
        songMap.set(key, {
          title: safeString(matched.title, 100, 'Untitled Song'),
          peak: rank,
          weekDates,
          maxRecordedWeeks: Math.max(1, reportedWeeks),
          coverRaw,
        });
      } else {
        if (weekDate) existing.weekDates.add(weekDate);
        if (reportedWeeks > existing.maxRecordedWeeks) existing.maxRecordedWeeks = reportedWeeks;
        if (rank < existing.peak) existing.peak = rank;
        if (!existing.coverRaw && coverRaw) existing.coverRaw = coverRaw;
      }
    }
  }

  // Fallback for songs whose peakHot100Rank exists in tweets even if missing from pruned history
  for (const t of Array.isArray(artist.tweets) ? artist.tweets : []) {
    if (!t || !t.content) continue;
    const isHot100Tweet =
      (t.authorHandle === 'chartdata' || (t.id && t.id.startsWith('cd-hot100'))) &&
      (t.content.toLowerCase().includes('#hot100') || t.content.toLowerCase().includes('hot 100'));
    if (!isHot100Tweet) continue;
    const match = t.content.match(/["“]([^"”]+)["”]/);
    if (!match) continue;
    const songTitle = match[1].trim().toLowerCase();
    const matched = releasedSongs.find((s) => s.title.toLowerCase().trim() === songTitle);
    if (matched && !songMap.has(matched.id)) {
      const peakMatch = t.content.match(/#(\d{1,3})/);
      const parsedPeak = peakMatch ? Math.max(1, Math.min(100, parseInt(peakMatch[1], 10))) : 100;
      const weekDates = new Set<string>();
      songMap.set(matched.id, {
        title: safeString(matched.title, 100, 'Untitled Song'),
        peak: parsedPeak,
        weekDates,
        maxRecordedWeeks: 1,
        coverRaw: matched.coverArt || matched.originalCoverArt || artist.profilePic || null,
      });
    }
  }

  const topHot100Songs: ChallengeHot100SongStat[] = Array.from(songMap.values())
    .map((item) => ({
      title: item.title,
      weeks: Math.max(1, item.weekDates.size, item.maxRecordedWeeks),
      peak: item.peak,
      coverUrl: getDisplayImageUrl(item.coverRaw, allowRawDataUri, MAX_INLINE_COVER_LEN),
    }))
    .sort((a, b) => (b.weeks !== a.weeks ? b.weeks - a.weeks : a.peak - b.peak))
    .slice(0, 3);

  return {
    hot100Entries: songMap.size,
    topHot100Songs,
  };
}

export interface EraAwardEntry {
  id: string;
  show: string;
  title: string;
  category: string;
  year: number;
  isWinner: boolean;
}

export interface DetailedAlbumEra extends ChallengeAlbumStat {
  cleanTitle: string;
  topTrackTitle?: string;
  topTrackStreams?: number;
  topTrackPeak?: number;
  grammyAwards?: Array<{ title: string; category: string; year: number; isWinner: boolean }>;
  allAwards?: EraAwardEntry[];
}

function getSongDailyPairHelper(song: ArtistProfile['songs'][number]): { daily: number; prevDaily: number } {
  const gains = Array.isArray(song.dailyStreamGains) ? song.dailyStreamGains : [];
  const positives: number[] = [];
  for (let i = gains.length - 1; i >= 0 && positives.length < 2; i--) {
    const val = safeNonNeg(gains[i]);
    if (val > 0) positives.push(val);
  }
  const daily = positives[0] ?? safeNonNeg(song.firstDayStreams);
  const prevDaily = positives[1] ?? 0;
  return { daily, prevDaily };
}

function formatReleaseKeyHelper(rd: unknown): string | undefined {
  if (!rd || typeof rd !== 'object') return undefined;
  const obj = rd as { year?: unknown; month?: unknown; day?: unknown };
  const y = Math.round(Number(obj.year));
  const m = Math.round(Number(obj.month));
  const d = Math.round(Number(obj.day));
  if (!Number.isFinite(y) || y < 1900 || y > 3000) return undefined;
  const safeM = Number.isFinite(m) ? Math.min(11, Math.max(0, m)) + 1 : 1;
  const safeD = Number.isFinite(d) ? Math.min(31, Math.max(1, d)) : 1;
  return `${y}-${String(safeM).padStart(2, '0')}-${String(safeD).padStart(2, '0')}`;
}

/**
 * Computes live stats and chart/award history for EVERY officially released album/EP/mixtape
 * belonging to an artist. Used by both Solo Mode Era vs. Era and Challenge Mode sync.
 */
export function computeArtistReleasedEras(
  artist: ArtistProfile,
  options?: { allowRawDataUri?: boolean }
): DetailedAlbumEra[] {
  const allowRawDataUri = Boolean(options?.allowRawDataUri);
  const songs = Array.isArray(artist.songs) ? artist.songs : [];
  const releasedSongs = songs.filter((s) => s && s.status === 'Released');
  if (releasedSongs.length === 0) return [];

  const artistNamesList = getArtistNamesList(artist);
  const hot100History = Array.isArray(artist.billboardHistory) ? artist.billboardHistory : [];
  const bb200History = Array.isArray(artist.billboard200History) ? artist.billboard200History : [];
  const awardSources: Array<{
    show: string;
    items: Array<{ id?: string; year?: number; category?: string; workTitle?: string; isWinner?: boolean }> | undefined;
  }> = [
    { show: 'Grammys', items: artist.grammyHistory },
    { show: 'VMAs', items: artist.vmaHistory },
    { show: 'BBMAs', items: artist.bbmaHistory },
    { show: 'BRITs', items: artist.britHistory },
    { show: 'AMAs', items: artist.amaHistory },
    { show: 'MAMA', items: artist.mamaHistory },
    { show: 'Golden Disc', items: artist.goldenDiscHistory },
  ];

  // Map every released album track into its era bucket
  const albumMap = new Map<
    string,
    {
      title: string;
      cleanTitle: string;
      streams: number;
      dailyStreams: number;
      prevDailyStreams: number;
      firstDayStreams: number;
      sales: number;
      releaseDayKey?: string;
      releaseType: string;
      coverRaw: string | null;
      tracks: ArtistProfile['songs'];
      trackCleanSet: Set<string>;
      trackIdSet: Set<string>;
    }
  >();

  for (const s of releasedSongs) {
    if (!ALBUM_RELEASE_TYPES.has(String(s.releaseType))) continue;
    const rawTitle = (s.projectTitle || s.title || '').trim();
    if (!rawTitle) continue;
    const cleanKey = cleanTitleForMatching(rawTitle);
    if (!cleanKey) continue;
    const existing = albumMap.get(cleanKey);
    const streamVal = safeNonNeg(s.streams);
    const { daily, prevDaily } = getSongDailyPairHelper(s);
    const debutVal = safeNonNeg(s.firstDayStreams);
    const salesVal = safeNonNeg((Number(s.sales) || 0) + (Number(s.itunesSales) || 0));
    const relKey = formatReleaseKeyHelper(s.releaseDate);
    const coverCandidate = s.coverArt || s.originalCoverArt || artist.profilePic || null;
    const trackClean = cleanTitleForMatching(s.title);

    if (existing) {
      existing.streams += streamVal;
      existing.dailyStreams += daily;
      existing.prevDailyStreams += prevDaily;
      existing.firstDayStreams += debutVal;
      existing.sales += salesVal;
      if (!existing.releaseDayKey && relKey) existing.releaseDayKey = relKey;
      if (!existing.coverRaw && coverCandidate) existing.coverRaw = coverCandidate;
      existing.tracks.push(s);
      if (trackClean) existing.trackCleanSet.add(trackClean);
      if (s.id) existing.trackIdSet.add(s.id);
    } else {
      const trackCleanSet = new Set<string>();
      if (trackClean) trackCleanSet.add(trackClean);
      const trackIdSet = new Set<string>();
      if (s.id) trackIdSet.add(s.id);
      albumMap.set(cleanKey, {
        title: safeString(rawTitle, 100, 'Untitled Album'),
        cleanTitle: cleanKey,
        streams: streamVal,
        dailyStreams: daily,
        prevDailyStreams: prevDaily,
        firstDayStreams: debutVal,
        sales: salesVal,
        releaseDayKey: relKey,
        releaseType: safeString(String(s.releaseType || 'Album'), 30, 'Album'),
        coverRaw: coverCandidate,
        tracks: [s],
        trackCleanSet,
        trackIdSet,
      });
    }
  }

  if (albumMap.size === 0) return [];

  // Map each released song ID -> album cleanTitle for fast Hot 100 aggregation
  const songIdToAlbumKey = new Map<string, string>();
  const allAlbumTracks: ArtistProfile['songs'] = [];
  const albumMetaList: { title: string; cleanTitle: string; coverArt: string | null }[] = [];
  for (const alb of albumMap.values()) {
    albumMetaList.push({ title: alb.title, cleanTitle: alb.cleanTitle, coverArt: alb.coverRaw });
    for (const tr of alb.tracks) {
      allAlbumTracks.push(tr);
      if (tr.id) songIdToAlbumKey.set(tr.id, alb.cleanTitle);
    }
  }

  // Hot 100 stats per song inside each album
  const songHot100Stats = new Map<
    string,
    { albumKey: string; peak: number; weekDates: Set<string>; maxRecordedWeeks: number }
  >();
  for (const chart of hot100History) {
    if (!chart || !Array.isArray(chart.entries)) continue;
    const weekDate = String(chart.weekDate || '');
    for (const entry of chart.entries) {
      if (!entry) continue;
      const matched = matchPlayerSongEntry(entry, allAlbumTracks, artistNamesList);
      if (!matched || !matched.id) continue;
      const albKey = songIdToAlbumKey.get(matched.id);
      if (!albKey) continue;
      const rank = Math.max(1, Math.min(100, Number(entry.rank) || 100));
      const reportedWeeks = safeNonNeg(entry.weeksOnChart);
      const prev = songHot100Stats.get(matched.id);
      if (!prev) {
        const weekDates = new Set<string>();
        if (weekDate) weekDates.add(weekDate);
        songHot100Stats.set(matched.id, {
          albumKey: albKey,
          peak: rank,
          weekDates,
          maxRecordedWeeks: Math.max(1, reportedWeeks),
        });
      } else {
        if (weekDate) prev.weekDates.add(weekDate);
        if (reportedWeeks > prev.maxRecordedWeeks) prev.maxRecordedWeeks = reportedWeeks;
        if (rank < prev.peak) prev.peak = rank;
      }
    }
  }

  // Billboard 200 peak & weeks per album
  const bb200Stats = new Map<string, { peak: number; weekDates: Set<string>; maxRecordedWeeks: number }>();
  for (const chart of bb200History) {
    if (!chart || !Array.isArray(chart.entries)) continue;
    const weekDate = String(chart.weekDate || '');
    for (const entry of chart.entries) {
      if (!entry) continue;
      const matched = matchPlayerAlbumEntry(entry, albumMetaList, artistNamesList);
      if (!matched) continue;
      const rank = Math.max(1, Math.min(200, Number(entry.rank) || 200));
      const reportedWeeks = safeNonNeg(entry.weeksOnChart);
      const prev = bb200Stats.get(matched.cleanTitle);
      if (!prev) {
        const weekDates = new Set<string>();
        if (weekDate) weekDates.add(weekDate);
        bb200Stats.set(matched.cleanTitle, {
          peak: rank,
          weekDates,
          maxRecordedWeeks: Math.max(1, reportedWeeks),
        });
      } else {
        if (weekDate) prev.weekDates.add(weekDate);
        if (reportedWeeks > prev.maxRecordedWeeks) prev.maxRecordedWeeks = reportedWeeks;
        if (rank < prev.peak) prev.peak = rank;
      }
    }
  }

  const results: DetailedAlbumEra[] = [];
  for (const alb of albumMap.values()) {
    let hot100Entries = 0;
    let hot100Peak = 0;
    let hot100Weeks = 0;
    for (const tr of alb.tracks) {
      const hs = tr.id ? songHot100Stats.get(tr.id) : undefined;
      if (!hs) continue;
      hot100Entries += 1;
      const w = Math.max(1, hs.weekDates.size, hs.maxRecordedWeeks);
      hot100Weeks += w;
      if (hot100Peak === 0 || hs.peak < hot100Peak) hot100Peak = hs.peak;
    }

    const bb = bb200Stats.get(alb.cleanTitle);
    const bb200Peak = bb ? bb.peak : 0;
    const bb200Weeks = bb ? Math.max(1, bb.weekDates.size, bb.maxRecordedWeeks) : 0;

    // Aggregate ALL award show nominations & wins (matching album OR any track in the era)
    const allAwards: EraAwardEntry[] = [];
    const showStatsMap = new Map<string, { wins: number; noms: number }>();
    let grammyWins = 0;
    let grammyNoms = 0;
    let awardWins = 0;
    let awardNoms = 0;

    for (const source of awardSources) {
      const seenIds = new Set<string>();
      for (const item of source.items || []) {
        if (!item || !item.workTitle) continue;
        const dedupeKey = item.id
          ? String(item.id)
          : `${item.year || 0}|${item.category || ''}|${item.workTitle}`;
        if (seenIds.has(dedupeKey)) continue;
        const rawClean = cleanTitleForMatching(item.workTitle);
        const strippedFeat = cleanTitleForMatching(
          item.workTitle.replace(/\s*\((?:feat\.?|ft\.?|with)\s+[^)]+\)/gi, '')
        );
        if (!rawClean) continue;
        const matchesEra =
          rawClean === alb.cleanTitle ||
          strippedFeat === alb.cleanTitle ||
          alb.trackCleanSet.has(rawClean) ||
          alb.trackCleanSet.has(strippedFeat);
        if (!matchesEra) continue;

        seenIds.add(dedupeKey);
        const won = Boolean(item.isWinner);
        awardNoms += 1;
        if (won) awardWins += 1;
        if (source.show === 'Grammys') {
          grammyNoms += 1;
          if (won) grammyWins += 1;
        }
        const bucket = showStatsMap.get(source.show) || { wins: 0, noms: 0 };
        bucket.noms += 1;
        if (won) bucket.wins += 1;
        showStatsMap.set(source.show, bucket);

        allAwards.push({
          id: `${source.show}-${dedupeKey}`,
          show: source.show,
          title: item.workTitle,
          category: item.category || source.show,
          year: Number(item.year) || 0,
          isWinner: won,
        });
      }
    }

    allAwards.sort(
      (a, b) =>
        Number(b.isWinner) - Number(a.isWinner) ||
        b.year - a.year ||
        a.show.localeCompare(b.show)
    );
    const awardBreakdown = Array.from(showStatsMap.entries()).map(([show, st]) => ({
      show,
      wins: st.wins,
      noms: st.noms,
    }));
    const grammyAwards = allAwards
      .filter((a) => a.show === 'Grammys')
      .map((a) => ({
        title: a.title,
        category: a.category,
        year: a.year,
        isWinner: a.isWinner,
      }));

    // Best-performing track from the era
    const topTrack = [...alb.tracks].sort((a, b) => safeNonNeg(b.streams) - safeNonNeg(a.streams))[0];
    const topTrackHs = topTrack?.id ? songHot100Stats.get(topTrack.id) : undefined;

    results.push({
      title: alb.title,
      cleanTitle: alb.cleanTitle,
      streams: alb.streams,
      dailyStreams: alb.dailyStreams,
      prevDailyStreams: alb.prevDailyStreams,
      firstDayStreams: alb.firstDayStreams,
      sales: alb.sales,
      trackCount: alb.tracks.length,
      hot100Entries,
      hot100Peak,
      hot100Weeks,
      bb200Peak,
      bb200Weeks,
      grammyWins,
      grammyNoms,
      awardWins,
      awardNoms,
      awardBreakdown,
      ...(alb.releaseDayKey ? { releaseDayKey: alb.releaseDayKey } : {}),
      releaseType: alb.releaseType,
      coverUrl: getDisplayImageUrl(alb.coverRaw, allowRawDataUri),
      topTrackTitle: topTrack?.title ? safeString(topTrack.title, 100) : undefined,
      topTrackStreams: topTrack ? safeNonNeg(topTrack.streams) : 0,
      topTrackPeak: topTrackHs?.peak || 0,
      grammyAwards,
      allAwards,
    });
  }

  return results.sort((a, b) => b.streams - a.streams);
}

export interface DetailedSingle extends ChallengeSongStat {
  id: string;
  cleanTitle: string;
  allAwards?: EraAwardEntry[];
}

/**
 * Computes live stats and chart/award history for officially released songs
 * (pass { singlesOnly: true } to include only official singles & former singles).
 * Reused by Single vs. Single (Solo + Challenge Mode) and Challenge Mode sync.
 */
export function computeArtistReleasedSongsDetailed(
  artist: ArtistProfile,
  options?: { allowRawDataUri?: boolean; singlesOnly?: boolean }
): DetailedSingle[] {
  const allowRawDataUri = Boolean(options?.allowRawDataUri);
  const singlesOnly = Boolean(options?.singlesOnly);
  const songs = Array.isArray(artist.songs) ? artist.songs : [];
  const releasedSongs = songs.filter(
    (s) =>
      s &&
      s.status === 'Released' &&
      (!singlesOnly || s.releaseType === ReleaseType.SINGLE || Boolean(s.wasSingle))
  );
  if (releasedSongs.length === 0) return [];

  const artistNamesList = getArtistNamesList(artist);
  const hot100History = Array.isArray(artist.billboardHistory) ? artist.billboardHistory : [];
  const awardSources: Array<{
    show: string;
    items: Array<{ id?: string; year?: number; category?: string; workTitle?: string; isWinner?: boolean }> | undefined;
  }> = [
    { show: 'Grammys', items: artist.grammyHistory },
    { show: 'VMAs', items: artist.vmaHistory },
    { show: 'BBMAs', items: artist.bbmaHistory },
    { show: 'BRITs', items: artist.britHistory },
    { show: 'AMAs', items: artist.amaHistory },
    { show: 'MAMA', items: artist.mamaHistory },
    { show: 'Golden Disc', items: artist.goldenDiscHistory },
  ];

  const songHot100Stats = new Map<
    string,
    { peak: number; weekDates: Set<string>; maxRecordedWeeks: number }
  >();
  for (const chart of hot100History) {
    if (!chart || !Array.isArray(chart.entries)) continue;
    const weekDate = String(chart.weekDate || '');
    for (const entry of chart.entries) {
      if (!entry) continue;
      const matched = matchPlayerSongEntry(entry, releasedSongs, artistNamesList);
      if (!matched || !matched.id) continue;
      const rank = Math.max(1, Math.min(100, Number(entry.rank) || 100));
      const reportedWeeks = safeNonNeg(entry.weeksOnChart);
      const prev = songHot100Stats.get(matched.id);
      if (!prev) {
        const weekDates = new Set<string>();
        if (weekDate) weekDates.add(weekDate);
        songHot100Stats.set(matched.id, {
          peak: rank,
          weekDates,
          maxRecordedWeeks: Math.max(1, reportedWeeks),
        });
      } else {
        if (weekDate) prev.weekDates.add(weekDate);
        if (reportedWeeks > prev.maxRecordedWeeks) prev.maxRecordedWeeks = reportedWeeks;
        if (rank < prev.peak) prev.peak = rank;
      }
    }
  }

  const results: DetailedSingle[] = releasedSongs.map((s) => {
    const { daily, prevDaily } = getSongDailyPairHelper(s);
    const relKey = formatReleaseKeyHelper(s.releaseDate);
    const clean = cleanTitleForMatching(s.title);
    const hs = s.id ? songHot100Stats.get(s.id) : undefined;
    const hot100Peak = hs ? hs.peak : 0;
    const hot100Weeks = hs ? Math.max(1, hs.weekDates.size, hs.maxRecordedWeeks) : 0;
    const isSingle = s.releaseType === ReleaseType.SINGLE || Boolean(s.wasSingle);
    const albumTitle =
      s.projectTitle && cleanTitleForMatching(s.projectTitle) !== clean
        ? safeString(s.projectTitle, 100)
        : undefined;

    const allAwards: EraAwardEntry[] = [];
    const showStatsMap = new Map<string, { wins: number; noms: number }>();
    let grammyWins = 0;
    let grammyNoms = 0;
    let awardWins = 0;
    let awardNoms = 0;

    if (clean) {
      for (const source of awardSources) {
        const seenIds = new Set<string>();
        for (const item of source.items || []) {
          if (!item || !item.workTitle) continue;
          const dedupeKey = item.id
            ? String(item.id)
            : `${item.year || 0}|${item.category || ''}|${item.workTitle}`;
          if (seenIds.has(dedupeKey)) continue;
          const rawClean = cleanTitleForMatching(item.workTitle);
          const strippedFeat = cleanTitleForMatching(
            item.workTitle.replace(/\s*\((?:feat\.?|ft\.?|with)\s+[^)]+\)/gi, '')
          );
          if (rawClean !== clean && strippedFeat !== clean) continue;
          seenIds.add(dedupeKey);
          const won = Boolean(item.isWinner);
          awardNoms += 1;
          if (won) awardWins += 1;
          if (source.show === 'Grammys') {
            grammyNoms += 1;
            if (won) grammyWins += 1;
          }
          const bucket = showStatsMap.get(source.show) || { wins: 0, noms: 0 };
          bucket.noms += 1;
          if (won) bucket.wins += 1;
          showStatsMap.set(source.show, bucket);

          allAwards.push({
            id: `${source.show}-${dedupeKey}`,
            show: source.show,
            title: item.workTitle,
            category: item.category || source.show,
            year: Number(item.year) || 0,
            isWinner: won,
          });
        }
      }
    }

    allAwards.sort(
      (a, b) =>
        Number(b.isWinner) - Number(a.isWinner) ||
        b.year - a.year ||
        a.show.localeCompare(b.show)
    );
    const awardBreakdown = Array.from(showStatsMap.entries()).map(([show, st]) => ({
      show,
      wins: st.wins,
      noms: st.noms,
    }));

    return {
      id: s.id || `${clean}_${relKey || ''}`,
      cleanTitle: clean,
      title: safeString(s.title, 100, 'Untitled Song'),
      streams: safeNonNeg(s.streams),
      dailyStreams: daily,
      prevDailyStreams: prevDaily,
      firstDayStreams: safeNonNeg(s.firstDayStreams),
      sales: safeNonNeg((Number(s.sales) || 0) + (Number(s.itunesSales) || 0)),
      hot100Peak,
      hot100Weeks,
      grammyWins,
      grammyNoms,
      awardWins,
      awardNoms,
      awardBreakdown,
      isSingle,
      ...(albumTitle ? { albumTitle } : {}),
      ...(relKey ? { releaseDayKey: relKey } : {}),
      coverUrl: getDisplayImageUrl(
        s.coverArt || s.originalCoverArt || artist.profilePic || null,
        allowRawDataUri
      ),
      allAwards,
    };
  });

  return results.sort((a, b) => b.streams - a.streams);
}

/**
 * Computes a Challenge Mode leaderboard snapshot from an ArtistProfile.
 * Pass { includeFullLocalArtwork: true } when displaying the local player's own stats for full-resolution covers.
 */
export function computeChallengePlayerSnapshot(
  artist: ArtistProfile,
  serverCode: string,
  uid: string,
  options?: { includeFullLocalArtwork?: boolean }
): ChallengePlayerSnapshot {
  const allowRawDataUri = Boolean(options?.includeFullLocalArtwork);
  const stats = artist.stats || ({} as ArtistProfile['stats']);
  const songs = Array.isArray(artist.songs) ? artist.songs : [];
  const releasedSongs = songs.filter((s) => s && s.status === 'Released');

  const netWorth = safeNonNeg(stats.money);

  const totalFollowers = safeNonNeg(
    (stats.followers || 0) +
      (stats.instagramFollowers || 0) +
      (stats.tiktokFollowers || 0) +
      (stats.twitterFollowers || 0) +
      (stats.youtubeSubscribers || 0) +
      (stats.soundCloudFollowers || 0)
  );

  const totalSingleSales = safeNonNeg(
    releasedSongs
      .filter((s) => s.releaseType === ReleaseType.SINGLE || s.wasSingle)
      .reduce((acc, s) => acc + (Number(s.sales) || 0) + (Number(s.itunesSales) || 0), 0)
  );

  const totalAlbumSales = safeNonNeg(
    releasedSongs
      .filter((s) => ALBUM_RELEASE_TYPES.has(String(s.releaseType)))
      .reduce((acc, s) => acc + (Number(s.sales) || 0) + (Number(s.itunesSales) || 0), 0)
  );

  const totalSpotifyStreams = safeNonNeg(
    releasedSongs.reduce((acc, s) => acc + (Number(s.streams) || 0), 0)
  );

  // Helpers for latest & prior recorded daily stream gains and release date key
  const getSongDailyPair = (song: ArtistProfile['songs'][number]): { daily: number; prevDaily: number } => {
    const gains = Array.isArray(song.dailyStreamGains) ? song.dailyStreamGains : [];
    const positives: number[] = [];
    for (let i = gains.length - 1; i >= 0 && positives.length < 2; i--) {
      const val = safeNonNeg(gains[i]);
      if (val > 0) positives.push(val);
    }
    const daily = positives[0] ?? safeNonNeg(song.firstDayStreams);
    const prevDaily = positives[1] ?? 0;
    return { daily, prevDaily };
  };

  const formatReleaseKey = (rd: unknown): string | undefined => {
    if (!rd || typeof rd !== 'object') return undefined;
    const obj = rd as { year?: unknown; month?: unknown; day?: unknown };
    const y = Math.round(Number(obj.year));
    const m = Math.round(Number(obj.month));
    const d = Math.round(Number(obj.day));
    if (!Number.isFinite(y) || y < 1900 || y > 3000) return undefined;
    const safeM = Number.isFinite(m) ? Math.min(11, Math.max(0, m)) + 1 : 1;
    const safeD = Number.isFinite(d) ? Math.min(31, Math.max(1, d)) : 1;
    return `${y}-${String(safeM).padStart(2, '0')}-${String(safeD).padStart(2, '0')}`;
  };

  // Top 10 Albums / EPs / Mixtapes by total Spotify streams (with full era stats for Era vs. Era)
  const topAlbums: ChallengeAlbumStat[] = computeArtistReleasedEras(artist, { allowRawDataUri })
    .slice(0, 10)
    .map((a) => ({
      title: a.title,
      streams: a.streams,
      dailyStreams: a.dailyStreams,
      prevDailyStreams: a.prevDailyStreams,
      firstDayStreams: a.firstDayStreams,
      sales: safeNonNeg(a.sales),
      trackCount: safeNonNeg(a.trackCount),
      hot100Entries: safeNonNeg(a.hot100Entries),
      hot100Peak: safeNonNeg(a.hot100Peak),
      hot100Weeks: safeNonNeg(a.hot100Weeks),
      bb200Peak: safeNonNeg(a.bb200Peak),
      bb200Weeks: safeNonNeg(a.bb200Weeks),
      grammyWins: safeNonNeg(a.grammyWins),
      grammyNoms: safeNonNeg(a.grammyNoms),
      awardWins: safeNonNeg(a.awardWins),
      awardNoms: safeNonNeg(a.awardNoms),
      awardBreakdown: (a.awardBreakdown || []).map((b) => ({
        show: safeString(b.show, 24),
        wins: safeNonNeg(b.wins),
        noms: safeNonNeg(b.noms),
      })),
      ...(a.releaseDayKey ? { releaseDayKey: a.releaseDayKey } : {}),
      releaseType: a.releaseType,
      coverUrl: a.coverUrl,
    }));

  // Top 10 Songs by Spotify streams (with song cover art, Hot 100, sales & all-award stats for Single vs. Single)
  const topSongs: ChallengeSongStat[] = computeArtistReleasedSongsDetailed(artist, {
    allowRawDataUri,
    singlesOnly: false,
  })
    .slice(0, 10)
    .map((s) => ({
      title: s.title,
      streams: s.streams,
      dailyStreams: safeNonNeg(s.dailyStreams),
      prevDailyStreams: safeNonNeg(s.prevDailyStreams),
      firstDayStreams: safeNonNeg(s.firstDayStreams),
      sales: safeNonNeg(s.sales),
      hot100Peak: safeNonNeg(s.hot100Peak),
      hot100Weeks: safeNonNeg(s.hot100Weeks),
      grammyWins: safeNonNeg(s.grammyWins),
      grammyNoms: safeNonNeg(s.grammyNoms),
      awardWins: safeNonNeg(s.awardWins),
      awardNoms: safeNonNeg(s.awardNoms),
      awardBreakdown: (s.awardBreakdown || []).map((b) => ({
        show: safeString(b.show, 24),
        wins: safeNonNeg(b.wins),
        noms: safeNonNeg(b.noms),
      })),
      isSingle: Boolean(s.isSingle),
      ...(s.albumTitle ? { albumTitle: s.albumTitle } : {}),
      ...(s.releaseDayKey ? { releaseDayKey: s.releaseDayKey } : {}),
      coverUrl: s.coverUrl,
    }));

  // Highest-viewed Official Music Video (with video thumbnail, fallback to matching song cover art)
  const videos = Array.isArray(artist.youtubeVideos) ? artist.youtubeVideos.filter(Boolean) : [];
  const officialMvs = videos.filter((v) => v.type === 'Official Music Video');
  const videoPool = officialMvs.length > 0 ? officialMvs : videos;
  let topMusicVideo: ChallengeVideoStat | null = null;
  if (videoPool.length > 0) {
    const best = videoPool.reduce((prev, curr) =>
      (Number(curr.views) || 0) > (Number(prev.views) || 0) ? curr : prev
    );
    if (best && safeNonNeg(best.views) > 0) {
      const matchedSong = best.songId ? songs.find((s) => s.id === best.songId) : undefined;
      const thumbRaw =
        best.thumbnail ||
        matchedSong?.coverArt ||
        matchedSong?.originalCoverArt ||
        artist.profilePic ||
        null;
      topMusicVideo = {
        title: safeString(best.title, 140, 'Untitled Video'),
        views: safeNonNeg(best.views),
        videoType: safeString(best.type, 60, 'Official Music Video'),
        thumbnailUrl: getDisplayImageUrl(thumbRaw, allowRawDataUri, MAX_INLINE_WIDE_LEN),
      };
    }
  }

  // Hot 100 stats (entries + top 3 longest charting songs)
  const { hot100Entries, topHot100Songs } = computeHot100Stats(artist, allowRawDataUri);

  const rawYear = Math.round(Number(artist.currentYear) || 2024);
  const rawMonth = Math.round(Number(artist.currentMonth) || 0);
  const rawDay = Math.round(Number(artist.currentDay) || 1);

  return {
    uid: safeString(uid, 128, ''),
    serverCode: serverCode.trim(),
    artistName: safeString(artist.name, 80, 'New Artist'),
    genre: safeString(String(artist.mainGenre || 'Pop'), 40, 'Pop'),
    groupType: safeString(String(artist.groupType || 'Solo'), 30, 'Solo'),
    avatarUrl: getDisplayImageUrl(artist.profilePic, allowRawDataUri, MAX_INLINE_AVATAR_LEN),
    netWorth,
    totalFollowers,
    totalAlbumSales,
    totalSingleSales,
    totalSpotifyStreams,
    hot100Entries,
    topHot100Songs,
    topAlbums,
    topSongs,
    topMusicVideo,
    careerYear: Math.min(3000, Math.max(1900, rawYear)),
    careerMonth: Math.min(11, Math.max(0, rawMonth)),
    careerDay: Math.min(31, Math.max(1, rawDay)),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Builds a Firestore-safe ChallengePlayerSnapshot with compact compressed thumbnails
 * so real cover art, profile pics, and MV thumbnails show up for everyone in the server.
 */
export async function buildSyncableChallengePlayerSnapshot(
  artist: ArtistProfile,
  serverCode: string,
  uid: string
): Promise<ChallengePlayerSnapshot> {
  const full = computeChallengePlayerSnapshot(artist, serverCode, uid, {
    includeFullLocalArtwork: true,
  });

  const [avatarUrl, topAlbums, topSongs, topHot100Songs, topMusicVideo] = await Promise.all([
    compressDataUriToThumbnail(full.avatarUrl, 'avatar'),
    Promise.all(
      full.topAlbums.map(async (alb) => ({
        title: alb.title,
        streams: alb.streams,
        dailyStreams: safeNonNeg(alb.dailyStreams),
        prevDailyStreams: safeNonNeg(alb.prevDailyStreams),
        firstDayStreams: safeNonNeg(alb.firstDayStreams),
        sales: safeNonNeg(alb.sales),
        trackCount: safeNonNeg(alb.trackCount),
        hot100Entries: safeNonNeg(alb.hot100Entries),
        hot100Peak: safeNonNeg(alb.hot100Peak),
        hot100Weeks: safeNonNeg(alb.hot100Weeks),
        bb200Peak: safeNonNeg(alb.bb200Peak),
        bb200Weeks: safeNonNeg(alb.bb200Weeks),
        grammyWins: safeNonNeg(alb.grammyWins),
        grammyNoms: safeNonNeg(alb.grammyNoms),
        awardWins: safeNonNeg(alb.awardWins),
        awardNoms: safeNonNeg(alb.awardNoms),
        awardBreakdown: (alb.awardBreakdown || []).map((b) => ({
          show: safeString(b.show, 24),
          wins: safeNonNeg(b.wins),
          noms: safeNonNeg(b.noms),
        })),
        ...(alb.releaseDayKey ? { releaseDayKey: alb.releaseDayKey } : {}),
        releaseType: alb.releaseType,
        coverUrl: await compressDataUriToThumbnail(alb.coverUrl, 'square'),
      }))
    ),
    Promise.all(
      full.topSongs.map(async (s) => ({
        title: s.title,
        streams: s.streams,
        dailyStreams: safeNonNeg(s.dailyStreams),
        prevDailyStreams: safeNonNeg(s.prevDailyStreams),
        firstDayStreams: safeNonNeg(s.firstDayStreams),
        sales: safeNonNeg(s.sales),
        hot100Peak: safeNonNeg(s.hot100Peak),
        hot100Weeks: safeNonNeg(s.hot100Weeks),
        grammyWins: safeNonNeg(s.grammyWins),
        grammyNoms: safeNonNeg(s.grammyNoms),
        awardWins: safeNonNeg(s.awardWins),
        awardNoms: safeNonNeg(s.awardNoms),
        awardBreakdown: (s.awardBreakdown || []).map((b) => ({
          show: safeString(b.show, 24),
          wins: safeNonNeg(b.wins),
          noms: safeNonNeg(b.noms),
        })),
        isSingle: Boolean(s.isSingle),
        ...(s.albumTitle ? { albumTitle: s.albumTitle } : {}),
        ...(s.releaseDayKey ? { releaseDayKey: s.releaseDayKey } : {}),
        coverUrl: await compressDataUriToThumbnail(s.coverUrl, 'square'),
      }))
    ),
    Promise.all(
      (full.topHot100Songs || []).map(async (s) => ({
        title: s.title,
        weeks: s.weeks,
        peak: s.peak,
        coverUrl: await compressDataUriToThumbnail(s.coverUrl, 'square'),
      }))
    ),
    full.topMusicVideo
      ? (async () => ({
          title: full.topMusicVideo!.title,
          views: full.topMusicVideo!.views,
          videoType: full.topMusicVideo!.videoType,
          thumbnailUrl: await compressDataUriToThumbnail(full.topMusicVideo!.thumbnailUrl, 'wide'),
        }))()
      : Promise.resolve(null),
  ]);

  const snapshot: ChallengePlayerSnapshot = {
    ...full,
    avatarUrl: getSafeSyncImageUrl(avatarUrl, MAX_INLINE_AVATAR_LEN),
    topAlbums: topAlbums.map((a) => ({ ...a, coverUrl: getSafeSyncImageUrl(a.coverUrl, MAX_INLINE_COVER_LEN) })),
    topSongs: topSongs.map((s) => ({ ...s, coverUrl: getSafeSyncImageUrl(s.coverUrl, MAX_INLINE_COVER_LEN) })),
    topHot100Songs: topHot100Songs.map((s) => ({ ...s, coverUrl: getSafeSyncImageUrl(s.coverUrl, MAX_INLINE_COVER_LEN) })),
    topMusicVideo: topMusicVideo
      ? { ...topMusicVideo, thumbnailUrl: getSafeSyncImageUrl(topMusicVideo.thumbnailUrl, MAX_INLINE_WIDE_LEN) }
      : null,
  };

  // Safety guard against Firestore 1MB doc limit: trim only lowest-ranked inline covers if ever needed
  try {
    let size = JSON.stringify(snapshot).length;
    if (size > MAX_TOTAL_SNAPSHOT_BYTES) {
      for (let i = snapshot.topSongs.length - 1; i >= 0 && size > MAX_TOTAL_SNAPSHOT_BYTES; i--) {
        if (snapshot.topSongs[i].coverUrl && !isAllowedRemoteUrl(snapshot.topSongs[i].coverUrl)) {
          snapshot.topSongs[i] = { ...snapshot.topSongs[i], coverUrl: null };
          size = JSON.stringify(snapshot).length;
        }
      }
      for (let i = snapshot.topAlbums.length - 1; i >= 0 && size > MAX_TOTAL_SNAPSHOT_BYTES; i--) {
        if (snapshot.topAlbums[i].coverUrl && !isAllowedRemoteUrl(snapshot.topAlbums[i].coverUrl)) {
          snapshot.topAlbums[i] = { ...snapshot.topAlbums[i], coverUrl: null };
          size = JSON.stringify(snapshot).length;
        }
      }
    }
  } catch {}

  return snapshot;
}

/**
 * Deterministic fingerprint excluding updatedAt so we skip redundant no-op Firestore writes.
 */
export function getSnapshotFingerprint(snapshot: ChallengePlayerSnapshot): string {
  const { updatedAt: _ignored, ...comparable } = snapshot;
  return JSON.stringify(comparable);
}

export function createPlaceholderPlayerSnapshot(
  serverCode: string,
  uid: string,
  displayName?: string | null,
  photoURL?: string | null
): ChallengePlayerSnapshot {
  const safeAvatar = getSafeSyncImageUrl(photoURL, MAX_INLINE_AVATAR_LEN);
  return {
    uid: safeString(uid, 128, ''),
    serverCode: serverCode.trim(),
    artistName: safeString(displayName, 80, 'New Artist'),
    genre: 'Pop',
    groupType: 'Solo',
    avatarUrl: safeAvatar,
    netWorth: 0,
    totalFollowers: 0,
    totalAlbumSales: 0,
    totalSingleSales: 0,
    totalSpotifyStreams: 0,
    hot100Entries: 0,
    topHot100Songs: [],
    topAlbums: [],
    topSongs: [],
    topMusicVideo: null,
    careerYear: 2024,
    careerMonth: 0,
    careerDay: 1,
    updatedAt: new Date().toISOString(),
  };
}
