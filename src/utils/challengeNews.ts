import {
  ChallengeNewsItem,
  ChallengeNewsMediaShape,
  ChallengePlayerSnapshot,
} from '../../types';
import { MONTHS } from '../../constants';

const OVERTAKE_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2-hour anti-flicker cooldown bucket
const MAX_NEWS_PER_SYNC = 4;

const SONG_STREAM_MILESTONES = [50_000_000, 100_000_000, 250_000_000, 500_000_000, 1_000_000_000, 2_000_000_000, 3_000_000_000, 5_000_000_000];
const ALBUM_STREAM_MILESTONES = [100_000_000, 500_000_000, 1_000_000_000, 2_000_000_000, 5_000_000_000, 10_000_000_000];
const MV_VIEW_MILESTONES = [50_000_000, 100_000_000, 250_000_000, 500_000_000, 1_000_000_000, 2_000_000_000];
const ARTIST_STREAM_MILESTONES = [1_000_000_000, 5_000_000_000, 10_000_000_000, 25_000_000_000, 50_000_000_000];
const FOLLOWER_MILESTONES = [10_000_000, 50_000_000, 100_000_000, 250_000_000, 500_000_000];
const NET_WORTH_MILESTONES = [10_000_000, 100_000_000, 500_000_000, 1_000_000_000, 5_000_000_000];
const TOTAL_SALES_MILESTONES = [10_000_000, 50_000_000, 100_000_000, 250_000_000];
const HOT100_ENTRY_MILESTONES = [10, 25, 50, 100];
const HOT100_WEEKS_MILESTONES = [10, 20, 30, 52];

export function formatNewsCompact(num: number): string {
  const safe = Number(num) || 0;
  if (safe >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')}B`;
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (safe >= 1_000) return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.round(safe).toLocaleString();
}

export function formatNewsCurrency(num: number): string {
  return `$${formatNewsCompact(num)}`;
}

function formatCareerDate(p: ChallengePlayerSnapshot): string {
  const m = MONTHS[p.careerMonth] || 'Jan';
  return `${m.slice(0, 3)} ${p.careerDay}, ${p.careerYear}`.slice(0, 40);
}

/** Deterministic FNV-1a 32-bit hex hash so Firestore IDs stay short & rule-safe */
function shortHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function makeNewsId(parts: string[]): string {
  const joined = parts
    .map((p) => p.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 28))
    .filter(Boolean)
    .join('_');
  return (joined || `ev_${Date.now().toString(36)}`).slice(0, 120);
}

function clampStr(val: string | null | undefined, maxLen: number): string {
  return String(val || '').trim().slice(0, maxLen);
}

function highestThresholdReached(value: number, thresholds: number[]): number | null {
  let best: number | null = null;
  for (const t of thresholds) {
    if (value >= t) best = t;
  }
  return best;
}

function safeImageUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > 25000) return null;
  if (/^https?:\/\//.test(trimmed) || /^data:image\/(jpeg|jpg|png|webp);base64,/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

interface BestEntry {
  uid: string;
  artistName: string;
  title: string;
  value: number;
  mediaUrl: string | null;
}

function pickBestArtist(
  players: ChallengePlayerSnapshot[],
  getter: (p: ChallengePlayerSnapshot) => number
): BestEntry | null {
  let best: BestEntry | null = null;
  for (const p of players) {
    const val = Number(getter(p)) || 0;
    if (val <= 0) continue;
    if (!best || val > best.value) {
      best = {
        uid: p.uid,
        artistName: p.artistName,
        title: p.artistName,
        value: val,
        mediaUrl: safeImageUrl(p.avatarUrl),
      };
    }
  }
  return best;
}

function pickBestSong(players: ChallengePlayerSnapshot[]): BestEntry | null {
  let best: BestEntry | null = null;
  for (const p of players) {
    for (const s of p.topSongs || []) {
      const val = Number(s?.streams) || 0;
      if (!s?.title || val <= 0) continue;
      if (!best || val > best.value) {
        best = {
          uid: p.uid,
          artistName: p.artistName,
          title: s.title,
          value: val,
          mediaUrl: safeImageUrl(s.coverUrl || p.avatarUrl),
        };
      }
    }
  }
  return best;
}

function pickBestAlbum(players: ChallengePlayerSnapshot[]): BestEntry | null {
  let best: BestEntry | null = null;
  for (const p of players) {
    for (const a of p.topAlbums || []) {
      const val = Number(a?.streams) || 0;
      if (!a?.title || val <= 0) continue;
      if (!best || val > best.value) {
        best = {
          uid: p.uid,
          artistName: p.artistName,
          title: a.title,
          value: val,
          mediaUrl: safeImageUrl(a.coverUrl || p.avatarUrl),
        };
      }
    }
  }
  return best;
}

function pickBestVideo(players: ChallengePlayerSnapshot[]): BestEntry | null {
  let best: BestEntry | null = null;
  for (const p of players) {
    const mv = p.topMusicVideo;
    const val = Number(mv?.views) || 0;
    if (!mv?.title || val <= 0) continue;
    if (!best || val > best.value) {
      best = {
        uid: p.uid,
        artistName: p.artistName,
        title: mv.title,
        value: val,
        mediaUrl: safeImageUrl(mv.thumbnailUrl || p.avatarUrl),
      };
    }
  }
  return best;
}

function pickLongestHot100(players: ChallengePlayerSnapshot[]): BestEntry | null {
  let best: BestEntry | null = null;
  for (const p of players) {
    for (const s of p.topHot100Songs || []) {
      const val = Number(s?.weeks) || 0;
      if (!s?.title || val <= 0) continue;
      if (!best || val > best.value) {
        best = {
          uid: p.uid,
          artistName: p.artistName,
          title: s.title,
          value: val,
          mediaUrl: safeImageUrl(s.coverUrl || p.avatarUrl),
        };
      }
    }
  }
  return best;
}

export interface DetectNewsParams {
  serverCode: string;
  nextSelf: ChallengePlayerSnapshot;
  prevSelf: ChallengePlayerSnapshot | null;
  otherPlayers: ChallengePlayerSnapshot[];
  existingIds: Set<string>;
  nowMs?: number;
}

/**
 * Computes ONLY high-signal, non-spam Challenge Mode news headlines:
 * 1) Real #1 overtakes vs. another player in the server
 * 2) Major streaming / view / follower / net worth / sales milestones
 * 3) First Hot 100 entry, first #1, entry-count milestones, and longevity milestones
 */
export function detectChallengeNewsEvents({
  serverCode,
  nextSelf,
  prevSelf,
  otherPlayers,
  existingIds,
  nowMs = Date.now(),
}: DetectNewsParams): ChallengeNewsItem[] {
  const candidates: ChallengeNewsItem[] = [];
  const uidHash = shortHash(nextSelf.uid);
  const careerDate = formatCareerDate(nextSelf);
  const createdAt = new Date(nowMs).toISOString();
  const bucket = Math.floor(nowMs / OVERTAKE_COOLDOWN_MS);

  const pushIfNew = (item: ChallengeNewsItem) => {
    if (existingIds.has(item.id)) return;
    if (candidates.some((c) => c.id === item.id)) return;
    candidates.push(item);
  };

  // =========================================================================
  // 1) OVERTAKES (#1 Lead Changes vs. another real player in the server)
  // =========================================================================
  if (prevSelf && otherPlayers.length > 0) {
    const checkOvertake = (opts: {
      statKey: string;
      mediaShape: ChallengeNewsMediaShape;
      isRecord?: boolean;
      prevBest: BestEntry | null;
      nextBest: BestEntry | null;
      formatVal: (v: number) => string;
      buildHeadline: (winner: BestEntry, prev: BestEntry, wStr: string, pStr: string) => { headline: string; subtext: string };
    }) => {
      const { prevBest, nextBest } = opts;
      if (!prevBest || !nextBest) return;
      // Must genuinely pass a different real player who previously held #1
      if (prevBest.uid === nextSelf.uid) return;
      if (nextBest.uid !== nextSelf.uid) return;
      if (nextBest.value <= prevBest.value) return;

      const wStr = opts.formatVal(nextBest.value);
      const pStr = opts.formatVal(prevBest.value);
      const text = opts.buildHeadline(nextBest, prevBest, wStr, pStr);
      const id = makeNewsId(['ot', opts.statKey, uidHash, String(bucket)]);

      pushIfNew({
        id,
        serverCode,
        actorUid: nextSelf.uid,
        category: 'overtake',
        tag: opts.isRecord ? 'RECORD' : 'OVERTAKE',
        statKey: opts.statKey,
        headline: clampStr(text.headline, 240),
        subtext: clampStr(text.subtext, 260),
        artistName: clampStr(nextBest.artistName, 80) || 'Artist',
        otherArtistName: clampStr(prevBest.artistName, 80) || null,
        subjectTitle: opts.mediaShape === 'artist' ? null : clampStr(nextBest.title, 140),
        primaryValue: clampStr(wStr, 40),
        secondaryValue: clampStr(pStr, 40),
        mediaUrl: nextBest.mediaUrl,
        secondaryMediaUrl: prevBest.mediaUrl,
        mediaShape: opts.mediaShape,
        priority: 5,
        careerDate,
        createdAt,
        createdAtMs: nowMs,
      });
    };

    const prevAll = [prevSelf, ...otherPlayers];
    const nextAll = [nextSelf, ...otherPlayers];

    checkOvertake({
      statKey: 'spotifyStreams',
      mediaShape: 'artist',
      prevBest: pickBestArtist(prevAll, (p) => p.totalSpotifyStreams),
      nextBest: pickBestArtist(nextAll, (p) => p.totalSpotifyStreams),
      formatVal: formatNewsCompact,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `${w.artistName} just passed ${o.artistName} as the #1 most-streamed artist on Spotify!`,
        subtext: `Server #${serverCode} lead change: ${wStr} vs ${oStr} lifetime streams.`,
      }),
    });

    checkOvertake({
      statKey: 'topSong',
      mediaShape: 'song',
      prevBest: pickBestSong(prevAll),
      nextBest: pickBestSong(nextAll),
      formatVal: formatNewsCompact,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `"${w.title}" overtook "${o.title}" as the #1 most-streamed song in Server #${serverCode}!`,
        subtext: `${w.artistName} surpasses ${o.artistName} (${wStr} vs ${oStr} streams).`,
      }),
    });

    checkOvertake({
      statKey: 'topAlbum',
      mediaShape: 'album',
      prevBest: pickBestAlbum(prevAll),
      nextBest: pickBestAlbum(nextAll),
      formatVal: formatNewsCompact,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `"${w.title}" overtook "${o.title}" as the #1 most-streamed album in Server #${serverCode}!`,
        subtext: `${w.artistName} leads ${o.artistName} (${wStr} vs ${oStr} streams).`,
      }),
    });

    checkOvertake({
      statKey: 'netWorth',
      mediaShape: 'artist',
      prevBest: pickBestArtist(prevAll, (p) => p.netWorth),
      nextBest: pickBestArtist(nextAll, (p) => p.netWorth),
      formatVal: formatNewsCurrency,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `${w.artistName} passed ${o.artistName} to claim #1 Net Worth in Server #${serverCode}!`,
        subtext: `New top fortune: ${wStr} vs ${oStr}.`,
      }),
    });

    checkOvertake({
      statKey: 'followers',
      mediaShape: 'artist',
      prevBest: pickBestArtist(prevAll, (p) => p.totalFollowers),
      nextBest: pickBestArtist(nextAll, (p) => p.totalFollowers),
      formatVal: formatNewsCompact,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `${w.artistName} surpassed ${o.artistName} in Total Followers!`,
        subtext: `Now #1 in Server #${serverCode} with ${wStr} vs ${oStr} followers.`,
      }),
    });

    checkOvertake({
      statKey: 'albumSales',
      mediaShape: 'artist',
      prevBest: pickBestArtist(prevAll, (p) => p.totalAlbumSales),
      nextBest: pickBestArtist(nextAll, (p) => p.totalAlbumSales),
      formatVal: formatNewsCompact,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `${w.artistName} passed ${o.artistName} in Total Album Sales!`,
        subtext: `New #1 album seller in Server #${serverCode}: ${wStr} vs ${oStr} units.`,
      }),
    });

    checkOvertake({
      statKey: 'singleSales',
      mediaShape: 'artist',
      prevBest: pickBestArtist(prevAll, (p) => p.totalSingleSales),
      nextBest: pickBestArtist(nextAll, (p) => p.totalSingleSales),
      formatVal: formatNewsCompact,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `${w.artistName} passed ${o.artistName} in Total Single Sales!`,
        subtext: `New #1 single seller in Server #${serverCode}: ${wStr} vs ${oStr} units.`,
      }),
    });

    checkOvertake({
      statKey: 'musicVideo',
      mediaShape: 'video',
      prevBest: pickBestVideo(prevAll),
      nextBest: pickBestVideo(nextAll),
      formatVal: formatNewsCompact,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `"${w.title}" surpassed "${o.title}" as the most-viewed music video in Server #${serverCode}!`,
        subtext: `${w.artistName} passes ${o.artistName} (${wStr} vs ${oStr} views).`,
      }),
    });

    checkOvertake({
      statKey: 'hot100Entries',
      mediaShape: 'artist',
      prevBest: pickBestArtist(prevAll, (p) => p.hot100Entries || 0),
      nextBest: pickBestArtist(nextAll, (p) => p.hot100Entries || 0),
      formatVal: (v) => `${Math.round(v)}`,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `${w.artistName} took the lead for most Billboard Hot 100 entries (${wStr} entries)!`,
        subtext: `Surpassed ${o.artistName} (${oStr} entries) in Server #${serverCode}.`,
      }),
    });

    checkOvertake({
      statKey: 'longestHot100',
      mediaShape: 'song',
      isRecord: true,
      prevBest: pickLongestHot100(prevAll),
      nextBest: pickLongestHot100(nextAll),
      formatVal: (v) => `${Math.round(v)} wks`,
      buildHeadline: (w, o, wStr, oStr) => ({
        headline: `"${w.title}" just broke the server record for longest-charting Hot 100 song (${wStr})!`,
        subtext: `${w.artistName} passes ${o.artistName}'s "${o.title}" (${oStr}).`,
      }),
    });
  }

  // =========================================================================
  // 2) MAJOR MILESTONES (Highest newly crossed threshold per subject)
  // =========================================================================
  // Songs
  for (const song of nextSelf.topSongs || []) {
    if (!song?.title) continue;
    const hit = highestThresholdReached(Number(song.streams) || 0, SONG_STREAM_MILESTONES);
    if (!hit) continue;
    const prevSong = prevSelf?.topSongs?.find((s) => s.title.toLowerCase() === song.title.toLowerCase());
    if (prevSong && highestThresholdReached(Number(prevSong.streams) || 0, SONG_STREAM_MILESTONES) === hit) {
      continue;
    }
    const label = formatNewsCompact(hit);
    const id = makeNewsId(['ms_song', uidHash, shortHash(song.title.toLowerCase()), label.toLowerCase()]);
    pushIfNew({
      id,
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: hit >= 1_000_000_000 ? 'RECORD' : 'MILESTONE',
      statKey: 'songMilestone',
      headline: clampStr(`"${song.title}" by ${nextSelf.artistName} just crossed ${label} Spotify streams!`, 240),
      subtext: clampStr(hit >= 1_000_000_000 ? 'Billion-stream classic milestone reached.' : 'Major single streaming milestone on Spotify.', 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(song.title, 140),
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(song.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'song',
      priority: hit >= 1_000_000_000 ? 5 : hit >= 500_000_000 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Albums / EPs / Mixtapes
  for (const alb of nextSelf.topAlbums || []) {
    if (!alb?.title) continue;
    const hit = highestThresholdReached(Number(alb.streams) || 0, ALBUM_STREAM_MILESTONES);
    if (!hit) continue;
    const prevAlb = prevSelf?.topAlbums?.find((a) => a.title.toLowerCase() === alb.title.toLowerCase());
    if (prevAlb && highestThresholdReached(Number(prevAlb.streams) || 0, ALBUM_STREAM_MILESTONES) === hit) {
      continue;
    }
    const label = formatNewsCompact(hit);
    const id = makeNewsId(['ms_alb', uidHash, shortHash(alb.title.toLowerCase()), label.toLowerCase()]);
    pushIfNew({
      id,
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: hit >= 1_000_000_000 ? 'RECORD' : 'MILESTONE',
      statKey: 'albumMilestone',
      headline: clampStr(`"${alb.title}" by ${nextSelf.artistName} surpassed ${label} Spotify streams!`, 240),
      subtext: clampStr(`${alb.releaseType || 'Album'} era reaches a massive streaming landmark.`, 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(alb.title, 140),
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(alb.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'album',
      priority: hit >= 1_000_000_000 ? 5 : hit >= 500_000_000 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Music Video
  if (nextSelf.topMusicVideo?.title) {
    const mv = nextSelf.topMusicVideo;
    const hit = highestThresholdReached(Number(mv.views) || 0, MV_VIEW_MILESTONES);
    const prevHit = prevSelf?.topMusicVideo
      ? highestThresholdReached(Number(prevSelf.topMusicVideo.views) || 0, MV_VIEW_MILESTONES)
      : null;
    if (hit && prevHit !== hit) {
      const label = formatNewsCompact(hit);
      const id = makeNewsId(['ms_mv', uidHash, shortHash(mv.title.toLowerCase()), label.toLowerCase()]);
      pushIfNew({
        id,
        serverCode,
        actorUid: nextSelf.uid,
        category: 'milestone',
        tag: hit >= 1_000_000_000 ? 'RECORD' : 'MILESTONE',
        statKey: 'videoMilestone',
        headline: clampStr(`"${mv.title}" passed ${label} views on YouTube!`, 240),
        subtext: clampStr(`${nextSelf.artistName}'s ${mv.videoType || 'Official Music Video'} hits a major view milestone.`, 260),
        artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
        subjectTitle: clampStr(mv.title, 140),
        primaryValue: clampStr(`${label} views`, 40),
        mediaUrl: safeImageUrl(mv.thumbnailUrl || nextSelf.avatarUrl),
        mediaShape: 'video',
        priority: hit >= 1_000_000_000 ? 5 : hit >= 500_000_000 ? 4 : 3,
        careerDate,
        createdAt,
        createdAtMs: nowMs,
      });
    }
  }

  // Artist lifetime Spotify streams
  const hitArtistStreams = highestThresholdReached(nextSelf.totalSpotifyStreams, ARTIST_STREAM_MILESTONES);
  const prevArtistStreams = prevSelf ? highestThresholdReached(prevSelf.totalSpotifyStreams, ARTIST_STREAM_MILESTONES) : null;
  if (hitArtistStreams && prevArtistStreams !== hitArtistStreams) {
    const label = formatNewsCompact(hitArtistStreams);
    pushIfNew({
      id: makeNewsId(['ms_astr', uidHash, label.toLowerCase()]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: 'RECORD',
      statKey: 'artistStreamsMilestone',
      headline: clampStr(`${nextSelf.artistName} crosses ${label} lifetime Spotify streams!`, 240),
      subtext: clampStr(`Catalog streaming powerhouse in Server #${serverCode}.`, 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(nextSelf.avatarUrl),
      mediaShape: 'artist',
      priority: hitArtistStreams >= 5_000_000_000 ? 5 : 4,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Artist followers
  const hitFollowers = highestThresholdReached(nextSelf.totalFollowers, FOLLOWER_MILESTONES);
  const prevFollowers = prevSelf ? highestThresholdReached(prevSelf.totalFollowers, FOLLOWER_MILESTONES) : null;
  if (hitFollowers && prevFollowers !== hitFollowers) {
    const label = formatNewsCompact(hitFollowers);
    pushIfNew({
      id: makeNewsId(['ms_fol', uidHash, label.toLowerCase()]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: 'MILESTONE',
      statKey: 'followersMilestone',
      headline: clampStr(`${nextSelf.artistName} just hit ${label} total followers!`, 240),
      subtext: clampStr('Combined fanbase milestone across all social & streaming platforms.', 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(nextSelf.avatarUrl),
      mediaShape: 'artist',
      priority: hitFollowers >= 100_000_000 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Artist net worth
  const hitNetWorth = highestThresholdReached(nextSelf.netWorth, NET_WORTH_MILESTONES);
  const prevNetWorth = prevSelf ? highestThresholdReached(prevSelf.netWorth, NET_WORTH_MILESTONES) : null;
  if (hitNetWorth && prevNetWorth !== hitNetWorth) {
    const label = formatNewsCurrency(hitNetWorth);
    pushIfNew({
      id: makeNewsId(['ms_nw', uidHash, formatNewsCompact(hitNetWorth).toLowerCase()]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: hitNetWorth >= 1_000_000_000 ? 'RECORD' : 'MILESTONE',
      statKey: 'netWorthMilestone',
      headline: clampStr(
        hitNetWorth >= 1_000_000_000
          ? `${nextSelf.artistName} officially becomes a billionaire (${label} net worth)!`
          : `${nextSelf.artistName} crossed ${label} net worth!`,
        240
      ),
      subtext: clampStr('Career earnings milestone recorded in Server #' + serverCode + '.', 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(nextSelf.avatarUrl),
      mediaShape: 'artist',
      priority: hitNetWorth >= 1_000_000_000 ? 5 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Total sales (album + single combined)
  const totalSales = (Number(nextSelf.totalAlbumSales) || 0) + (Number(nextSelf.totalSingleSales) || 0);
  const prevTotalSales = prevSelf
    ? (Number(prevSelf.totalAlbumSales) || 0) + (Number(prevSelf.totalSingleSales) || 0)
    : 0;
  const hitSales = highestThresholdReached(totalSales, TOTAL_SALES_MILESTONES);
  const prevSalesHit = prevSelf ? highestThresholdReached(prevTotalSales, TOTAL_SALES_MILESTONES) : null;
  if (hitSales && prevSalesHit !== hitSales) {
    const label = formatNewsCompact(hitSales);
    pushIfNew({
      id: makeNewsId(['ms_sales', uidHash, label.toLowerCase()]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: 'MILESTONE',
      statKey: 'salesMilestone',
      headline: clampStr(`${nextSelf.artistName} surpasses ${label} total units sold!`, 240),
      subtext: clampStr('Combined album & single sales milestone.', 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      primaryValue: clampStr(`${label} units`, 40),
      mediaUrl: safeImageUrl(nextSelf.avatarUrl),
      mediaShape: 'artist',
      priority: hitSales >= 100_000_000 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // =========================================================================
  // 3) CHART BREAKTHROUGHS (First Hot 100 entry, First #1, Count, Longevity)
  // =========================================================================
  const h100Entries = Number(nextSelf.hot100Entries) || 0;
  const h100Songs = nextSelf.topHot100Songs || [];

  // First-ever Hot 100 entry
  if (h100Entries >= 1 && h100Songs.length > 0) {
    const firstSong = h100Songs[0];
    pushIfNew({
      id: makeNewsId(['ch_first_h100', uidHash]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'chart',
      tag: 'CHART DEBUT',
      statKey: 'firstHot100',
      headline: clampStr(`${nextSelf.artistName} scores their first-ever Hot 100 entry with "${firstSong.title}"!`, 240),
      subtext: clampStr(`Peaked at #${firstSong.peak || 100} on the Billboard Hot 100.`, 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(firstSong.title, 140),
      primaryValue: clampStr(`#${firstSong.peak || 100}`, 40),
      mediaUrl: safeImageUrl(firstSong.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'song',
      priority: 4,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // First-ever #1 on Billboard Hot 100
  const no1Song = h100Songs.find((s) => Number(s.peak) === 1);
  if (no1Song) {
    pushIfNew({
      id: makeNewsId(['ch_first_no1', uidHash]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'chart',
      tag: 'RECORD',
      statKey: 'firstHot100No1',
      headline: clampStr(`${nextSelf.artistName} earns their first-ever Billboard Hot 100 #1 with "${no1Song.title}"!`, 240),
      subtext: clampStr(`A career-defining chart crown in Server #${serverCode}.`, 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(no1Song.title, 140),
      primaryValue: '#1',
      mediaUrl: safeImageUrl(no1Song.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'song',
      priority: 5,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Hot 100 entry count milestones (10, 25, 50, 100)
  const hitEntries = highestThresholdReached(h100Entries, HOT100_ENTRY_MILESTONES);
  const prevEntriesHit = prevSelf ? highestThresholdReached(Number(prevSelf.hot100Entries) || 0, HOT100_ENTRY_MILESTONES) : null;
  if (hitEntries && prevEntriesHit !== hitEntries) {
    pushIfNew({
      id: makeNewsId(['ch_cnt', uidHash, String(hitEntries)]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'chart',
      tag: 'MILESTONE',
      statKey: 'hot100CountMilestone',
      headline: clampStr(`${nextSelf.artistName} logs their ${hitEntries}th career Billboard Hot 100 entry!`, 240),
      subtext: clampStr('Sustained hitmaking consistency on the Hot 100.', 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      primaryValue: `${hitEntries} entries`,
      mediaUrl: safeImageUrl(nextSelf.avatarUrl),
      mediaShape: 'artist',
      priority: hitEntries >= 50 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Hot 100 longevity milestones (10, 20, 30, 52 weeks)
  for (const s of h100Songs) {
    if (!s?.title) continue;
    const hitWks = highestThresholdReached(Number(s.weeks) || 0, HOT100_WEEKS_MILESTONES);
    if (!hitWks) continue;
    const prevSong = prevSelf?.topHot100Songs?.find((ps) => ps.title.toLowerCase() === s.title.toLowerCase());
    if (prevSong && highestThresholdReached(Number(prevSong.weeks) || 0, HOT100_WEEKS_MILESTONES) === hitWks) {
      continue;
    }
    pushIfNew({
      id: makeNewsId(['ch_wks', uidHash, shortHash(s.title.toLowerCase()), `${hitWks}w`]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'chart',
      tag: hitWks >= 52 ? 'RECORD' : 'MILESTONE',
      statKey: 'hot100Longevity',
      headline: clampStr(`"${s.title}" has spent ${hitWks} weeks on the Billboard Hot 100!`, 240),
      subtext: clampStr(`${nextSelf.artistName} — Peak #${s.peak || 100}.`, 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(s.title, 140),
      primaryValue: `${hitWks} wks`,
      mediaUrl: safeImageUrl(s.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'song',
      priority: hitWks >= 52 ? 5 : hitWks >= 30 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // Emit highest-priority headlines first, capped per sync so feed stays crisp and clean
  return candidates.sort((a, b) => b.priority - a.priority).slice(0, MAX_NEWS_PER_SYNC);
}
