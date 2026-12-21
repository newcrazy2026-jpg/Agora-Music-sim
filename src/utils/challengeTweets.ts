import {
  ChallengePlayerSnapshot,
  ChallengeTweet,
  ChallengeTweetCollageItem,
} from '../../types';

/** Real-world UTC day key (YYYY-MM-DD) so all players in a server share the same daily feed reset. */
export function getTodayUtcDayKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatCollageCompact(num: number | undefined): string {
  const safe = Math.max(0, Number(num) || 0);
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

      rows.push({
        title,
        artistName,
        artistUid: clampStr(player.uid, 128),
        dailyStreams,
        totalStreams,
        avatarUrl,
      });
    }
  }

  return rows;
}

/**
 * Builds both Chart Data Top 9 daily collage tweets for Twitter 2.0:
 *   1) top9_total_{dayKey}: Top 9 most streamed songs overall across all players
 *   2) top9_daily_{dayKey}: Top 9 most streamed songs that day across all players
 * Posts even when fewer than 9 total songs exist across the server.
 */
export function buildDailyTop9ChartTweets(params: {
  serverCode: string;
  serverName: string;
  authorUid: string;
  players: ChallengePlayerSnapshot[];
  dayKey?: string;
  nowMs?: number;
}): ChallengeTweet[] {
  const { serverCode, serverName, authorUid, players } = params;
  const nowMs = params.nowMs ?? Date.now();
  const dayKey = params.dayKey ?? getTodayUtcDayKey(nowMs);

  const allSongs = collectAllPlayerSongs(players);
  if (allSongs.length === 0) return [];

  const namesList = formatPlayerNamesList(players);
  const headerText = clampStr((serverName || `SERVER #${serverCode}`).toUpperCase(), 40);
  const createdAt = new Date(nowMs).toISOString();

  const totalTop9 = [...allSongs]
    .sort((a, b) => b.totalStreams - a.totalStreams || b.dailyStreams - a.dailyStreams)
    .slice(0, 9);

  const dailyTop9 = [...allSongs]
    .sort((a, b) => b.dailyStreams - a.dailyStreams || b.totalStreams - a.totalStreams)
    .slice(0, 9);

  const totalTweet: ChallengeTweet = {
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
    createdAtMs: nowMs,
  };

  const dailyTweet: ChallengeTweet = {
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
    createdAtMs: nowMs + 1,
  };

  return [totalTweet, dailyTweet];
}
