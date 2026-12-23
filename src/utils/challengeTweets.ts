import {
  ArtistProfile,
  ChallengePlayerSnapshot,
  ChallengeTweet,
  ChallengeTweetCollageItem,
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

/** Real-world UTC day key (YYYY-MM-DD) so all players in a server share the same daily feed reset. */
export function getTodayUtcDayKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatCollageCompact(num: number | undefined): string {
  const safe = Math.max(0, Math.abs(Number(num) || 0));
  if (safe >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (safe >= 1_000) return `${(safe / 1_000).toFixed(safe >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return Math.round(safe).toLocaleString();
}

export function formatPlayerNamesList(players: ChallengePlayerSnapshot[]): string {
  const names = players
    .map((p) => (p.artistName || '').trim())
    .filter(Boolean);
  const uniqueNames = Array.from(new Set(names));
  if (uniqueNames.length === 0) return 'players';
  if (uniqueNames.length === 1) return uniqueNames[0];
  if (uniqueNames.length === 2) return `${uniqueNames[0]} and ${uniqueNames[1]}`;
  return `${uniqueNames.slice(0, -1).join(', ')} and ${uniqueNames[uniqueNames.length - 1]}`;
}

function safeImageUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 25000) return null;
  if (/^https?:\/\//.test(trimmed) || /^data:image\/(jpeg|jpg|png|webp);base64,/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function clampStr(val: string | null | undefined, maxLen: number, fallback = ''): string {
  return String(val ?? fallback).trim().slice(0, maxLen);
}

function shortHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function readLsJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLsJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function daysBetweenDayKeys(a: string, b: string): number {
  const pa = Date.parse(`${a}T00:00:00Z`);
  const pb = Date.parse(`${b}T00:00:00Z`);
  if (!Number.isFinite(pa) || !Number.isFinite(pb)) return 999;
  return Math.round(Math.abs(pb - pa) / 86_400_000);
}

function getPlayerDailyStreamsTotal(player: ChallengePlayerSnapshot): number {
  const topSongs = Array.isArray(player.topSongs) ? player.topSongs : [];
  return topSongs.reduce((acc, s) => acc + Math.max(0, Math.round(Number(s?.dailyStreams) || 0)), 0);
}

function getPlayerTotalSales(player: ChallengePlayerSnapshot): number {
  return (
    Math.max(0, Math.round(Number(player.totalAlbumSales) || 0)) +
    Math.max(0, Math.round(Number(player.totalSingleSales) || 0))
  );
}

/**
 * Removes undefined values inside collage items and tweets so Firestore setDoc never rejects them.
 */
function sanitizeCollageItem(item: ChallengeTweetCollageItem): ChallengeTweetCollageItem {
  const clean: ChallengeTweetCollageItem = {
    title: clampStr(item.title, 100, 'Untitled'),
    artistName: clampStr(item.artistName, 80, 'Artist'),
    artistUid: clampStr(item.artistUid, 128),
    dailyStreams: Math.max(0, Math.round(Number(item.dailyStreams) || 0)),
    totalStreams: Math.max(0, Math.round(Number(item.totalStreams) || 0)),
  };
  const avatar = safeImageUrl(item.avatarUrl);
  if (avatar) clean.avatarUrl = avatar;
  const cover = safeImageUrl(item.coverUrl);
  if (cover) clean.coverUrl = cover;
  if (typeof item.delta === 'number' && Number.isFinite(item.delta)) {
    clean.delta = Math.round(item.delta);
  }
  if (typeof item.rank === 'number' && Number.isFinite(item.rank)) {
    clean.rank = Math.round(item.rank);
  }
  if (typeof item.prevRank === 'number' && Number.isFinite(item.prevRank)) {
    clean.prevRank = Math.round(item.prevRank);
  }
  if (item.tag) clean.tag = clampStr(item.tag, 24);
  if (item.valueLabel) clean.valueLabel = clampStr(item.valueLabel, 48);
  if (item.secondaryLabel) clean.secondaryLabel = clampStr(item.secondaryLabel, 60);
  return clean;
}

/**
 * Collects every synced song across all players in the Challenge Mode server.
 * Uses each player's profile picture as the tile artwork (matching the reference layout).
 */
export function collectAllPlayerSongs(
  players: ChallengePlayerSnapshot[]
): ChallengeTweetCollageItem[] {
  const seen = new Set<string>();
  const rows: ChallengeTweetCollageItem[] = [];

  for (const player of players) {
    if (!player || !player.uid) continue;
    const avatarUrl = safeImageUrl(player.avatarUrl);
    const artistName = clampStr(player.artistName, 80, 'Artist');
    const topSongs = Array.isArray(player.topSongs) ? player.topSongs : [];

    for (const song of topSongs) {
      if (!song || !song.title) continue;
      const title = clampStr(song.title, 100, 'Untitled');
      const totalStreams = Math.max(0, Math.round(Number(song.streams) || 0));
      const dailyStreams = Math.max(0, Math.round(Number(song.dailyStreams) || 0));
      if (totalStreams <= 0 && dailyStreams <= 0) continue;

      const dedupeKey = `${player.uid}::${title.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const prevDaily = Math.max(0, Math.round(Number(song.prevDailyStreams) || 0));
      const item: ChallengeTweetCollageItem = {
        title,
        artistName,
        artistUid: clampStr(player.uid, 128),
        dailyStreams,
        totalStreams,
      };
      if (avatarUrl) item.avatarUrl = avatarUrl;
      const coverUrl = safeImageUrl(song.coverUrl);
      if (coverUrl) item.coverUrl = coverUrl;
      if (prevDaily > 0) item.delta = dailyStreams - prevDaily;
      rows.push(item);
    }
  }

  return rows;
}

/**
 * Collects every synced album/EP/mixtape across all players in the Challenge Mode server.
 */
export function collectAllPlayerAlbums(
  players: ChallengePlayerSnapshot[]
): ChallengeTweetCollageItem[] {
  const seen = new Set<string>();
  const rows: ChallengeTweetCollageItem[] = [];

  for (const player of players) {
    if (!player || !player.uid) continue;
    const avatarUrl = safeImageUrl(player.avatarUrl);
    const artistName = clampStr(player.artistName, 80, 'Artist');
    const topAlbums = Array.isArray(player.topAlbums) ? player.topAlbums : [];

    for (const album of topAlbums) {
      if (!album || !album.title) continue;
      const title = clampStr(album.title, 100, 'Untitled');
      const totalStreams = Math.max(0, Math.round(Number(album.streams) || 0));
      const dailyStreams = Math.max(0, Math.round(Number(album.dailyStreams) || 0));
      if (totalStreams <= 0 && dailyStreams <= 0) continue;

      const dedupeKey = `${player.uid}::${title.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const item: ChallengeTweetCollageItem = {
        title,
        artistName,
        artistUid: clampStr(player.uid, 128),
        dailyStreams,
        totalStreams,
        tag: clampStr((album.releaseType || 'Album').toUpperCase(), 20),
      };
      if (avatarUrl) item.avatarUrl = avatarUrl;
      const coverUrl = safeImageUrl(album.coverUrl);
      if (coverUrl) item.coverUrl = coverUrl;
      rows.push(item);
    }
  }

  return rows;
}

interface StoredStreakState {
  dayKey: string;
  songKey: string;
  streak: number;
}

function resolveDailyLeaderStreak(
  serverCode: string,
  dayKey: string,
  leaderKey: string,
  persist: boolean
): number {
  const lsKey = `agora_ch_daily_streak_${serverCode}`;
  const stored = readLsJson<StoredStreakState>(lsKey);
  let nextStreak = 1;
  if (stored && stored.songKey === leaderKey) {
    if (stored.dayKey === dayKey) {
      nextStreak = Math.max(1, stored.streak || 1);
    } else if (daysBetweenDayKeys(stored.dayKey, dayKey) === 1) {
      nextStreak = Math.max(1, (stored.streak || 1) + 1);
    } else {
      nextStreak = Math.max(1, stored.streak || 1);
    }
  }
  if (persist) {
    writeLsJson(lsKey, { dayKey, songKey: leaderKey, streak: nextStreak });
  }
  return nextStreak;
}

interface StoredPowerRankState {
  dayKey: string;
  prevRanks: Record<string, number>;
  currRanks: Record<string, number>;
}

function resolvePowerRankDeltas(
  serverCode: string,
  dayKey: string,
  sortedPlayers: ChallengePlayerSnapshot[],
  persist: boolean
): Record<string, number> {
  const lsKey = `agora_ch_prank_${serverCode}`;
  const currRanks: Record<string, number> = {};
  sortedPlayers.forEach((p, idx) => {
    currRanks[p.uid] = idx + 1;
  });

  const stored = readLsJson<StoredPowerRankState>(lsKey);
  let prevRanks: Record<string, number> = {};
  if (stored) {
    prevRanks = stored.dayKey === dayKey ? stored.prevRanks || {} : stored.currRanks || {};
  }
  if (persist) {
    writeLsJson(lsKey, { dayKey, prevRanks, currRanks });
  }
  return prevRanks;
}

/**
 * Builds Chart Data daily tweets for Twitter 2.0:
 *   1) top9_total_{dayKey} — Top 9 most streamed songs overall
 *   2) top9_daily_{dayKey} — Top 9 most streamed songs today
 *   3) top9_albums_{dayKey} — Album Era Totals Collage (up to 9 albums)
 *   4) h2h_daily_{dayKey} — Head-to-Head Daily Streams Graphic (when 2+ players exist)
 *   5) movers_{dayKey} — Peak vs. Flop / Biggest Gainers & Biggest Fallers
 *   6) records_{dayKey} — Streaks & Longest-Running Records
 *   7) power_ranking_{dayKey} — Top 5 / Top 10 Artist Power Ranking with ▲ / ▼ arrows
 */
export function buildDailyTop9ChartTweets(params: {
  serverCode: string;
  serverName: string;
  authorUid: string;
  players: ChallengePlayerSnapshot[];
  dayKey?: string;
  nowMs?: number;
  persistTracking?: boolean;
}): ChallengeTweet[] {
  const { serverCode, serverName, authorUid, players } = params;
  const nowMs = params.nowMs ?? Date.now();
  const dayKey = params.dayKey ?? getTodayUtcDayKey(nowMs);
  const persistTracking = params.persistTracking ?? false;

  const allSongs = collectAllPlayerSongs(players);
  const allAlbums = collectAllPlayerAlbums(players);
  const namesList = formatPlayerNamesList(players);
  const headerText = clampStr((serverName || `SERVER #${serverCode}`).toUpperCase(), 40);
  const createdAt = new Date(nowMs).toISOString();

  const out: ChallengeTweet[] = [];

  if (allSongs.length > 0) {
    const totalTop9 = [...allSongs]
      .sort((a, b) => b.totalStreams - a.totalStreams || b.dailyStreams - a.dailyStreams)
      .slice(0, 9)
      .map(sanitizeCollageItem);

    const dailyTop9 = [...allSongs]
      .sort((a, b) => b.dailyStreams - a.dailyStreams || b.totalStreams - a.totalStreams)
      .slice(0, 9)
      .map(sanitizeCollageItem);

    out.push({
      id: `top9_total_${dayKey}`,
      serverCode,
      authorUid,
      kind: 'top9_total',
      authorName: 'chart data',
      authorHandle: 'chartdata',
      authorAvatarUrl: null,
      isVerified: true,
      content: clampStr(`Most streamed songs by ${namesList}`, 500),
      collageHeader: headerText,
      collageItems: totalTop9,
      dayKey,
      createdAt,
      createdAtMs: nowMs + 10,
    });

    out.push({
      id: `top9_daily_${dayKey}`,
      serverCode,
      authorUid,
      kind: 'top9_daily',
      authorName: 'chart data',
      authorHandle: 'chartdata',
      authorAvatarUrl: null,
      isVerified: true,
      content: clampStr(`Most streamed songs today by ${namesList}`, 500),
      collageHeader: headerText,
      collageItems: dailyTop9,
      dayKey,
      createdAt,
      createdAtMs: nowMs + 20,
    });
  }

  // Album Era Totals Collage
  if (allAlbums.length > 0) {
    const top9Albums = [...allAlbums]
      .sort((a, b) => b.totalStreams - a.totalStreams || b.dailyStreams - a.dailyStreams)
      .slice(0, 9)
      .map(sanitizeCollageItem);

    out.push({
      id: `top9_albums_${dayKey}`,
      serverCode,
      authorUid,
      kind: 'top9_albums',
      authorName: 'chart data',
      authorHandle: 'chartdata',
      authorAvatarUrl: null,
      isVerified: true,
      content: clampStr(`Biggest album eras by total streams across ${namesList}`, 500),
      collageHeader: `${headerText} ALBUMS`.slice(0, 60),
      collageItems: top9Albums,
      dayKey,
      createdAt,
      createdAtMs: nowMs + 15,
    });
  }

  // Head-to-Head Daily Streams Graphic (requires at least 2 players)
  if (players.length >= 2) {
    const rankedByDaily = players
      .map((p) => ({
        player: p,
        daily: getPlayerDailyStreamsTotal(p),
      }))
      .sort((a, b) => b.daily - a.daily || b.player.totalSpotifyStreams - a.player.totalSpotifyStreams);

    const leader = rankedByDaily[0];
    const runner = rankedByDaily[1];
    if (leader.daily > 0 || runner.daily > 0) {
      const gap = Math.max(0, leader.daily - runner.daily);
      const h2hItems: ChallengeTweetCollageItem[] = [
        sanitizeCollageItem({
          title: leader.player.artistName,
          artistName: leader.player.artistName,
          artistUid: leader.player.uid,
          dailyStreams: leader.daily,
          totalStreams: Math.max(0, Math.round(leader.player.totalSpotifyStreams || 0)),
          avatarUrl: leader.player.avatarUrl,
          rank: 1,
          delta: gap,
          tag: 'LEADER',
          valueLabel: formatCollageCompact(leader.daily),
          secondaryLabel: gap > 0 ? `+${formatCollageCompact(gap)} ahead` : 'TIED',
        }),
        sanitizeCollageItem({
          title: runner.player.artistName,
          artistName: runner.player.artistName,
          artistUid: runner.player.uid,
          dailyStreams: runner.daily,
          totalStreams: Math.max(0, Math.round(runner.player.totalSpotifyStreams || 0)),
          avatarUrl: runner.player.avatarUrl,
          rank: 2,
          delta: -gap,
          tag: 'CHALLENGER',
          valueLabel: formatCollageCompact(runner.daily),
          secondaryLabel: gap > 0 ? `-${formatCollageCompact(gap)} behind` : 'TIED',
        }),
      ];

      const h2hText =
        gap > 0
          ? `Head-to-head daily streams: ${leader.player.artistName} (${formatCollageCompact(leader.daily)}) tops ${runner.player.artistName} (${formatCollageCompact(runner.daily)}) — +${formatCollageCompact(gap)} difference.`
          : `Head-to-head daily streams: ${leader.player.artistName} and ${runner.player.artistName} are tied at ${formatCollageCompact(leader.daily)} streams today.`;

      out.push({
        id: `h2h_daily_${dayKey}`,
        serverCode,
        authorUid,
        kind: 'h2h_daily',
        authorName: 'chart data',
        authorHandle: 'chartdata',
        authorAvatarUrl: null,
        isVerified: true,
        content: clampStr(h2hText, 500),
        collageHeader: 'DAILY STREAMS H2H',
        collageItems: h2hItems,
        dayKey,
        createdAt,
        createdAtMs: nowMs + 18,
      });
    }
  }

  // Peak vs. Flop / Biggest Gainers & Biggest Fallers
  const moversPool = allSongs.filter((s) => typeof s.delta === 'number' && s.delta !== 0);
  if (moversPool.length > 0) {
    const biggestGain = [...moversPool].sort((a, b) => (b.delta || 0) - (a.delta || 0))[0];
    const biggestDrop = [...moversPool].sort((a, b) => (a.delta || 0) - (b.delta || 0))[0];
    const moverItems: ChallengeTweetCollageItem[] = [];
    const parts: string[] = [];

    if (biggestGain && (biggestGain.delta || 0) > 0) {
      moverItems.push(
        sanitizeCollageItem({
          ...biggestGain,
          tag: 'GAIN',
          valueLabel: `+${formatCollageCompact(biggestGain.delta)}`,
          secondaryLabel: `${formatCollageCompact(biggestGain.dailyStreams)} today`,
        })
      );
      parts.push(
        `Biggest Gainer: "${biggestGain.title}" (+${formatCollageCompact(biggestGain.delta)})`
      );
    }

    if (biggestDrop && (biggestDrop.delta || 0) < 0) {
      moverItems.push(
        sanitizeCollageItem({
          ...biggestDrop,
          tag: 'DROP',
          valueLabel: `-${formatCollageCompact(Math.abs(biggestDrop.delta || 0))}`,
          secondaryLabel: `${formatCollageCompact(biggestDrop.dailyStreams)} today`,
        })
      );
      parts.push(
        `Biggest Faller: "${biggestDrop.title}" (-${formatCollageCompact(Math.abs(biggestDrop.delta || 0))})`
      );
    }

    if (moverItems.length > 0) {
      out.push({
        id: `movers_${dayKey}`,
        serverCode,
        authorUid,
        kind: 'movers',
        authorName: 'chart data',
        authorHandle: 'chartdata',
        authorAvatarUrl: null,
        isVerified: true,
        content: clampStr(`Daily stream movers — ${parts.join(' · ')}.`, 500),
        collageHeader: 'PEAK VS. FLOP',
        collageItems: moverItems,
        dayKey,
        createdAt,
        createdAtMs: nowMs + 14,
      });
    }
  }

  // Streaks & Longest-Running Records
  const recordItems: ChallengeTweetCollageItem[] = [];
  const recordTextParts: string[] = [];

  // Record 1: Most weeks on the Billboard Hot 100
  let bestHot100: {
    title: string;
    weeks: number;
    peak: number;
    artistName: string;
    artistUid: string;
    coverUrl?: string | null;
    avatarUrl?: string | null;
  } | null = null;
  for (const player of players) {
    const list = Array.isArray(player.topHot100Songs) ? player.topHot100Songs : [];
    for (const h of list) {
      if (!h || !h.title || !(Number(h.weeks) > 0)) continue;
      if (
        !bestHot100 ||
        h.weeks > bestHot100.weeks ||
        (h.weeks === bestHot100.weeks && (h.peak || 100) < bestHot100.peak)
      ) {
        bestHot100 = {
          title: clampStr(h.title, 100),
          weeks: Math.max(1, Math.round(h.weeks)),
          peak: Math.max(1, Math.min(100, Math.round(h.peak || 100))),
          artistName: clampStr(player.artistName, 80, 'Artist'),
          artistUid: clampStr(player.uid, 128),
          coverUrl: safeImageUrl(h.coverUrl),
          avatarUrl: safeImageUrl(player.avatarUrl),
        };
      }
    }
  }
  if (bestHot100) {
    recordItems.push(
      sanitizeCollageItem({
        title: bestHot100.title,
        artistName: bestHot100.artistName,
        artistUid: bestHot100.artistUid,
        dailyStreams: bestHot100.weeks,
        totalStreams: bestHot100.peak,
        coverUrl: bestHot100.coverUrl,
        avatarUrl: bestHot100.avatarUrl,
        tag: 'HOT100',
        valueLabel: `${bestHot100.weeks} ${bestHot100.weeks === 1 ? 'week' : 'weeks'}`,
        secondaryLabel: `Peak #${bestHot100.peak}`,
      })
    );
    recordTextParts.push(
      `Most weeks on the Hot 100: ${bestHot100.artistName}'s "${bestHot100.title}" (${bestHot100.weeks} wks)`
    );
  }

  // Record 2: #1 daily streamed song streak
  if (allSongs.length > 0) {
    const dailyLeader = [...allSongs].sort(
      (a, b) => b.dailyStreams - a.dailyStreams || b.totalStreams - a.totalStreams
    )[0];
    if (dailyLeader && dailyLeader.dailyStreams > 0) {
      const leaderKey = `${dailyLeader.artistUid}::${dailyLeader.title.toLowerCase()}`;
      const streakDays = resolveDailyLeaderStreak(serverCode, dayKey, leaderKey, persistTracking);
      recordItems.push(
        sanitizeCollageItem({
          ...dailyLeader,
          tag: 'STREAK',
          valueLabel: `${streakDays} ${streakDays === 1 ? 'day' : 'days'} at #1`,
          secondaryLabel: `${formatCollageCompact(dailyLeader.dailyStreams)} daily`,
        })
      );
      recordTextParts.push(
        `#1 daily streamed song for ${streakDays} straight ${streakDays === 1 ? 'day' : 'days'}: "${dailyLeader.title}"`
      );
    }
  }

  if (recordItems.length > 0) {
    out.push({
      id: `records_${dayKey}`,
      serverCode,
      authorUid,
      kind: 'records',
      authorName: 'chart data',
      authorHandle: 'chartdata',
      authorAvatarUrl: null,
      isVerified: true,
      content: clampStr(`Server records & streaks — ${recordTextParts.join(' · ')}.`, 500),
      collageHeader: 'RECORDS & STREAKS',
      collageItems: recordItems,
      dayKey,
      createdAt,
      createdAtMs: nowMs + 12,
    });
  }

  // Top 5 / Top 10 Artist Power Ranking
  if (players.length > 0) {
    const sortedByStreams = [...players]
      .sort((a, b) => (b.totalSpotifyStreams || 0) - (a.totalSpotifyStreams || 0))
      .slice(0, 10);

    const prevRanks = resolvePowerRankDeltas(serverCode, dayKey, sortedByStreams, persistTracking);
    const rankingItems = sortedByStreams.map((p, idx) => {
      const rank = idx + 1;
      const prevRank = prevRanks[p.uid] ?? rank;
      const sales = getPlayerTotalSales(p);
      const nw = Math.max(0, Math.round(Number(p.netWorth) || 0));
      return sanitizeCollageItem({
        title: clampStr(p.artistName, 80, 'Artist'),
        artistName: clampStr(p.artistName, 80, 'Artist'),
        artistUid: clampStr(p.uid, 128),
        dailyStreams: sales,
        totalStreams: Math.max(0, Math.round(Number(p.totalSpotifyStreams) || 0)),
        avatarUrl: p.avatarUrl,
        rank,
        prevRank,
        delta: prevRank - rank,
        valueLabel: formatCollageCompact(p.totalSpotifyStreams),
        secondaryLabel: `${formatCollageCompact(sales)} sales · $${formatCollageCompact(nw)}`,
      });
    });

    const topCountLabel = sortedByStreams.length > 5 ? 'Top 10' : `Top ${sortedByStreams.length}`;
    out.push({
      id: `power_ranking_${dayKey}`,
      serverCode,
      authorUid,
      kind: 'power_ranking',
      authorName: 'chart data',
      authorHandle: 'chartdata',
      authorAvatarUrl: null,
      isVerified: true,
      content: clampStr(
        `${topCountLabel} Artist Power Ranking in ${serverName || `Server #${serverCode}`} — led by ${sortedByStreams[0].artistName}.`,
        500
      ),
      collageHeader: `${topCountLabel.toUpperCase()} POWER RANKING`,
      collageItems: rankingItems,
      dayKey,
      createdAt,
      createdAtMs: nowMs + 16,
    });
  }

  return out;
}

export interface DetectedDebutCandidate {
  idKey: string;
  title: string;
  type: 'song' | 'album';
  firstDayStreams: number;
  currentStreams: number;
  coverRaw: string | null;
  releaseDayKey: string;
}

function getArtistCurrentDayKey(artist: ArtistProfile): string {
  const y = Math.round(Number(artist.currentYear) || 2024);
  const m = Math.min(11, Math.max(0, Math.round(Number(artist.currentMonth) || 0))) + 1;
  const d = Math.min(31, Math.max(1, Math.round(Number(artist.currentDay) || 1)));
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getSongReleaseDayKey(rd: unknown): string | null {
  if (!rd || typeof rd !== 'object') return null;
  const obj = rd as { year?: unknown; month?: unknown; day?: unknown };
  const y = Math.round(Number(obj.year));
  const m = Math.round(Number(obj.month));
  const d = Math.round(Number(obj.day));
  if (!Number.isFinite(y) || y < 1900 || y > 3000) return null;
  const safeM = Number.isFinite(m) ? Math.min(11, Math.max(0, m)) + 1 : 1;
  const safeD = Number.isFinite(d) ? Math.min(31, Math.max(1, d)) : 1;
  return `${y}-${String(safeM).padStart(2, '0')}-${String(safeD).padStart(2, '0')}`;
}

/**
 * Detects the player's latest song or album drop on their current career day (or within 1 game day)
 * that has positive debut/first-day streams.
 */
export function detectLatestDebutCandidate(artist: ArtistProfile): DetectedDebutCandidate | null {
  const songs = Array.isArray(artist.songs) ? artist.songs : [];
  const released = songs.filter((s) => s && s.status === 'Released');
  if (released.length === 0) return null;

  const currentKey = getArtistCurrentDayKey(artist);

  // Check albums dropped today (or within 1 game day) first so full album eras shine
  const albumGroups = new Map<
    string,
    {
      title: string;
      firstDayStreams: number;
      currentStreams: number;
      coverRaw: string | null;
      releaseDayKey: string;
    }
  >();

  for (const s of released) {
    if (!ALBUM_RELEASE_TYPES.has(String(s.releaseType))) continue;
    const relKey = getSongReleaseDayKey(s.releaseDate);
    if (!relKey || daysBetweenDayKeys(relKey, currentKey) > 1) continue;
    const projTitle = (s.projectTitle || s.title || '').trim();
    if (!projTitle) continue;
    const key = projTitle.toLowerCase();
    const debutVal = Math.max(
      0,
      Math.round(Number(s.firstDayStreams) || (Array.isArray(s.dailyStreamGains) ? Number(s.dailyStreamGains[0]) || 0 : 0) || Number(s.streams) || 0)
    );
    const currVal = Math.max(0, Math.round(Number(s.streams) || 0));
    const cover = s.coverArt || s.originalCoverArt || null;
    const existing = albumGroups.get(key);
    if (existing) {
      existing.firstDayStreams += debutVal;
      existing.currentStreams += currVal;
      if (!existing.coverRaw && cover) existing.coverRaw = cover;
    } else {
      albumGroups.set(key, {
        title: projTitle,
        firstDayStreams: debutVal,
        currentStreams: currVal,
        coverRaw: cover,
        releaseDayKey: relKey,
      });
    }
  }

  let bestAlbum: DetectedDebutCandidate | null = null;
  for (const [k, g] of albumGroups.entries()) {
    if (g.firstDayStreams <= 0 && g.currentStreams <= 0) continue;
    if (!bestAlbum || g.firstDayStreams > bestAlbum.firstDayStreams) {
      bestAlbum = {
        idKey: `alb_${shortHash(k)}_${g.releaseDayKey}`,
        title: clampStr(g.title, 100),
        type: 'album',
        firstDayStreams: Math.max(g.firstDayStreams, g.currentStreams),
        currentStreams: g.currentStreams,
        coverRaw: g.coverRaw,
        releaseDayKey: g.releaseDayKey,
      };
    }
  }
  if (bestAlbum) return bestAlbum;

  // Otherwise check newest single dropped today (or within 1 game day)
  let bestSong: DetectedDebutCandidate | null = null;
  for (const s of released) {
    if (ALBUM_RELEASE_TYPES.has(String(s.releaseType))) continue;
    const relKey = getSongReleaseDayKey(s.releaseDate);
    if (!relKey || daysBetweenDayKeys(relKey, currentKey) > 1) continue;
    const title = (s.title || '').trim();
    if (!title) continue;
    const debutVal = Math.max(
      0,
      Math.round(Number(s.firstDayStreams) || (Array.isArray(s.dailyStreamGains) ? Number(s.dailyStreamGains[0]) || 0 : 0) || Number(s.streams) || 0)
    );
    const currVal = Math.max(0, Math.round(Number(s.streams) || 0));
    if (debutVal <= 0 && currVal <= 0) continue;
    if (!bestSong || debutVal > bestSong.firstDayStreams) {
      bestSong = {
        idKey: `sng_${shortHash(title.toLowerCase())}_${relKey}`,
        title: clampStr(title, 100),
        type: 'song',
        firstDayStreams: Math.max(debutVal, currVal),
        currentStreams: currVal,
        coverRaw: s.coverArt || s.originalCoverArt || null,
        releaseDayKey: relKey,
      };
    }
  }
  return bestSong;
}

/**
 * Builds an instant Chart Data Debut Day Update tweet displaying BOTH:
 *   - mediaUrl: song or album cover art
 *   - secondaryMediaUrl: artist profile picture
 */
export function buildDebutDayTweet(params: {
  serverCode: string;
  authorUid: string;
  artistName: string;
  artistAvatarUrl: string | null;
  candidate: DetectedDebutCandidate;
  coverUrl: string | null;
  allPlayers: ChallengePlayerSnapshot[];
  dayKey?: string;
  nowMs?: number;
}): ChallengeTweet {
  const { serverCode, authorUid, artistName, artistAvatarUrl, candidate, coverUrl, allPlayers } = params;
  const nowMs = params.nowMs ?? Date.now();
  const dayKey = params.dayKey ?? getTodayUtcDayKey(nowMs);
  const safeName = clampStr(artistName, 80, 'Artist');
  const safeTitle = clampStr(candidate.title, 100, 'Untitled');
  const debutStreams = Math.max(0, Math.round(candidate.firstDayStreams));

  // Rank against synced server songs or albums (using firstDayStreams fallback to dailyStreams)
  const pool: number[] = [];
  for (const p of allPlayers) {
    if (candidate.type === 'album') {
      for (const a of p.topAlbums || []) {
        if (p.uid === authorUid && a.title.toLowerCase() === safeTitle.toLowerCase()) continue;
        const val = Math.max(0, Math.round(Number(a.firstDayStreams || a.dailyStreams) || 0));
        if (val > 0) pool.push(val);
      }
    } else {
      for (const s of p.topSongs || []) {
        if (p.uid === authorUid && s.title.toLowerCase() === safeTitle.toLowerCase()) continue;
        const val = Math.max(0, Math.round(Number(s.firstDayStreams || s.dailyStreams) || 0));
        if (val > 0) pool.push(val);
      }
    }
  }
  const allTimeRank = 1 + pool.filter((v) => v > debutStreams).length;
  const weekLabel = allTimeRank === 1 ? 'biggest debut in the server this week' : `#${allTimeRank} debut in the server`;
  const rankBadge = allTimeRank === 1 ? '#1 this week / #1 all-time' : `#${allTimeRank} all-time`;

  const tweetId = `debut_${shortHash(authorUid)}_${candidate.idKey}_${dayKey}`.slice(0, 120);
  const safeCover = safeImageUrl(coverUrl);
  const safeAvatar = safeImageUrl(artistAvatarUrl);

  const tweet: ChallengeTweet = {
    id: tweetId,
    serverCode,
    authorUid,
    kind: 'debut',
    authorName: 'chart data',
    authorHandle: 'chartdata',
    authorAvatarUrl: null,
    isVerified: true,
    content: clampStr(
      `${safeName}'s '${safeTitle}' debuts with ${formatCollageCompact(debutStreams)} streams — ${weekLabel} / #${allTimeRank} all-time.`,
      500
    ),
    collageHeader: candidate.type === 'album' ? 'ALBUM DEBUT' : 'DEBUT DAY',
    collageItems: [
      sanitizeCollageItem({
        title: safeTitle,
        artistName: safeName,
        artistUid: authorUid,
        dailyStreams: debutStreams,
        totalStreams: Math.max(debutStreams, Math.round(candidate.currentStreams)),
        avatarUrl: safeAvatar,
        coverUrl: safeCover,
        rank: allTimeRank,
        tag: candidate.type === 'album' ? 'ALBUM' : 'SINGLE',
        valueLabel: `${formatCollageCompact(debutStreams)} streams`,
        secondaryLabel: rankBadge,
      }),
    ],
    dayKey,
    createdAt: new Date(nowMs).toISOString(),
    createdAtMs: nowMs,
  };
  if (safeCover) tweet.mediaUrl = safeCover;
  if (safeAvatar) tweet.secondaryMediaUrl = safeAvatar;
  return tweet;
}

/**
 * Detects #1 overtakes between nextSelf and other players in the server (compared against prevSelf)
 * and builds Breaking News tweets for Twitter 2.0.
 */
export function buildOvertakeTweets(params: {
  serverCode: string;
  prevSelf: ChallengePlayerSnapshot | null;
  nextSelf: ChallengePlayerSnapshot;
  otherPlayers: ChallengePlayerSnapshot[];
  dayKey?: string;
  nowMs?: number;
}): ChallengeTweet[] {
  const { serverCode, prevSelf, nextSelf, otherPlayers } = params;
  if (!prevSelf || otherPlayers.length === 0) return [];
  const nowMs = params.nowMs ?? Date.now();
  const dayKey = params.dayKey ?? getTodayUtcDayKey(nowMs);
  const createdAt = new Date(nowMs).toISOString();
  const tweets: ChallengeTweet[] = [];

  const checkMetric = (
    statKey: string,
    label: string,
    prevVal: number,
    nextVal: number,
    getOtherVal: (p: ChallengePlayerSnapshot) => number,
    subjectTitle?: string
  ) => {
    if (nextVal <= prevVal) return;
    let topOther: { player: ChallengePlayerSnapshot; val: number } | null = null;
    for (const p of otherPlayers) {
      const v = getOtherVal(p);
      if (v > 0 && (!topOther || v > topOther.val)) {
        topOther = { player: p, val: v };
      }
    }
    if (!topOther) return;
    if (prevVal <= topOther.val && nextVal > topOther.val) {
      const selfAvatar = safeImageUrl(nextSelf.avatarUrl);
      const otherAvatar = safeImageUrl(topOther.player.avatarUrl);
      const pairHash = shortHash(`${nextSelf.uid}_${topOther.player.uid}_${statKey}`);
      const tweetId = `ovt_${statKey}_${pairHash}_${dayKey}`.slice(0, 120);
      const content = subjectTitle
        ? `JUST IN: ${nextSelf.artistName}'s '${subjectTitle}' passes ${topOther.player.artistName} for ${label} (${formatCollageCompact(nextVal)}).`
        : `JUST IN: ${nextSelf.artistName} passes ${topOther.player.artistName} for ${label} (${formatCollageCompact(nextVal)}).`;

      const tweet: ChallengeTweet = {
        id: tweetId,
        serverCode,
        authorUid: nextSelf.uid,
        kind: 'overtake',
        authorName: 'chart data',
        authorHandle: 'chartdata',
        authorAvatarUrl: null,
        isVerified: true,
        content: clampStr(content, 500),
        collageHeader: 'BREAKING OVERTAKE',
        collageItems: [
          sanitizeCollageItem({
            title: subjectTitle || nextSelf.artistName,
            artistName: nextSelf.artistName,
            artistUid: nextSelf.uid,
            dailyStreams: Math.round(nextVal),
            totalStreams: Math.round(topOther.val),
            avatarUrl: selfAvatar,
            tag: 'NEW #1',
            valueLabel: formatCollageCompact(nextVal),
            secondaryLabel: `vs ${formatCollageCompact(topOther.val)}`,
          }),
          sanitizeCollageItem({
            title: topOther.player.artistName,
            artistName: topOther.player.artistName,
            artistUid: topOther.player.uid,
            dailyStreams: Math.round(topOther.val),
            totalStreams: Math.round(topOther.val),
            avatarUrl: otherAvatar,
            tag: 'PASSED',
            valueLabel: formatCollageCompact(topOther.val),
            secondaryLabel: label,
          }),
        ],
        dayKey,
        createdAt,
        createdAtMs: nowMs + tweets.length,
      };
      if (selfAvatar) tweet.mediaUrl = selfAvatar;
      if (otherAvatar) tweet.secondaryMediaUrl = otherAvatar;
      tweets.push(tweet);
    }
  };

  checkMetric(
    'streams',
    '#1 most streamed artist in the server',
    prevSelf.totalSpotifyStreams || 0,
    nextSelf.totalSpotifyStreams || 0,
    (p) => p.totalSpotifyStreams || 0
  );
  checkMetric(
    'followers',
    '#1 most followed artist in the server',
    prevSelf.totalFollowers || 0,
    nextSelf.totalFollowers || 0,
    (p) => p.totalFollowers || 0
  );
  checkMetric(
    'hot100',
    '#1 most Hot 100 entries in the server',
    prevSelf.hot100Entries || 0,
    nextSelf.hot100Entries || 0,
    (p) => p.hot100Entries || 0
  );

  const prevBestSong = prevSelf.topSongs?.[0];
  const nextBestSong = nextSelf.topSongs?.[0];
  if (nextBestSong && nextBestSong.streams > 0) {
    checkMetric(
      'topsong',
      '#1 most streamed song in the server',
      prevBestSong?.streams || 0,
      nextBestSong.streams,
      (p) => p.topSongs?.[0]?.streams || 0,
      nextBestSong.title
    );
  }

  return tweets;
}
