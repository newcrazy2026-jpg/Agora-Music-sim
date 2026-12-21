import {
  ArtistProfile,
  ChallengeAlbumStat,
  ChallengePlayerSnapshot,
  ChallengeSongStat,
  ChallengeVideoStat,
  ReleaseType,
} from '../../types';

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

function getSafeRemoteAvatarUrl(profilePic: unknown): string | null {
  if (typeof profilePic !== 'string') return null;
  const trimmed = profilePic.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  // Never store inline base64 data URIs inside leaderboard documents
  return null;
}

/**
 * Computes a compact, quota-friendly Challenge Mode leaderboard snapshot from an ArtistProfile.
 * Mirrors the exact Dashboard formulas used in HomeScreen.tsx (no Snapchat, Spotify streams only).
 */
export function computeChallengePlayerSnapshot(
  artist: ArtistProfile,
  serverCode: string,
  uid: string
): ChallengePlayerSnapshot {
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

  // Top 5 Albums / EPs / Mixtapes by total Spotify streams
  const albumMap = new Map<string, { title: string; streams: number; releaseType: string }>();
  for (const s of releasedSongs) {
    if (!ALBUM_RELEASE_TYPES.has(String(s.releaseType))) continue;
    const rawTitle = (s.projectTitle || s.title || '').trim();
    if (!rawTitle) continue;
    const key = rawTitle.toLowerCase();
    const existing = albumMap.get(key);
    const streamVal = safeNonNeg(s.streams);
    if (existing) {
      existing.streams += streamVal;
    } else {
      albumMap.set(key, {
        title: safeString(rawTitle, 100, 'Untitled Album'),
        streams: streamVal,
        releaseType: safeString(String(s.releaseType || 'Album'), 30, 'Album'),
      });
    }
  }
  const topAlbums: ChallengeAlbumStat[] = Array.from(albumMap.values())
    .sort((a, b) => b.streams - a.streams)
    .slice(0, 5);

  // Top 5 Songs by Spotify streams
  const topSongs: ChallengeSongStat[] = releasedSongs
    .map((s) => ({
      title: safeString(s.title, 100, 'Untitled Song'),
      streams: safeNonNeg(s.streams),
    }))
    .sort((a, b) => b.streams - a.streams)
    .slice(0, 5);

  // Highest-viewed Official Music Video (fallback to highest-viewed video if none tagged Official MV)
  const videos = Array.isArray(artist.youtubeVideos) ? artist.youtubeVideos.filter(Boolean) : [];
  const officialMvs = videos.filter((v) => v.type === 'Official Music Video');
  const videoPool = officialMvs.length > 0 ? officialMvs : videos;
  let topMusicVideo: ChallengeVideoStat | null = null;
  if (videoPool.length > 0) {
    const best = videoPool.reduce((prev, curr) =>
      (Number(curr.views) || 0) > (Number(prev.views) || 0) ? curr : prev
    );
    if (best && safeNonNeg(best.views) > 0) {
      topMusicVideo = {
        title: safeString(best.title, 140, 'Untitled Video'),
        views: safeNonNeg(best.views),
        videoType: safeString(best.type, 60, 'Official Music Video'),
      };
    }
  }

  const rawYear = Math.round(Number(artist.currentYear) || 2024);
  const rawMonth = Math.round(Number(artist.currentMonth) || 0);
  const rawDay = Math.round(Number(artist.currentDay) || 1);

  return {
    uid: safeString(uid, 128, ''),
    serverCode: serverCode.trim(),
    artistName: safeString(artist.name, 80, 'New Artist'),
    genre: safeString(String(artist.mainGenre || 'Pop'), 40, 'Pop'),
    groupType: safeString(String(artist.groupType || 'Solo'), 30, 'Solo'),
    avatarUrl: getSafeRemoteAvatarUrl(artist.profilePic),
    netWorth,
    totalFollowers,
    totalAlbumSales,
    totalSingleSales,
    totalSpotifyStreams,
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
  const safeAvatar = getSafeRemoteAvatarUrl(photoURL);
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
    topAlbums: [],
    topSongs: [],
    topMusicVideo: null,
    careerYear: 2024,
    careerMonth: 0,
    careerDay: 1,
    updatedAt: new Date().toISOString(),
  };
}
