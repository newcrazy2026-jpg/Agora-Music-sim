import {
  ChallengeNewsItem,
  ChallengeNewsMediaShape,
  ChallengePlayerSnapshot,
} from '../../types';
import { MONTHS } from '../../constants';

const OVERTAKE_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2-hour anti-flicker cooldown bucket
const MAX_NEWS_PER_SYNC = 6;

const SONG_STREAM_MILESTONES = [
  1_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000,
  250_000_000, 500_000_000, 1_000_000_000, 2_000_000_000, 3_000_000_000, 5_000_000_000,
];
const ALBUM_STREAM_MILESTONES = [
  10_000_000, 50_000_000, 100_000_000, 250_000_000, 500_000_000,
  1_000_000_000, 2_000_000_000, 5_000_000_000, 10_000_000_000,
];
const MV_VIEW_MILESTONES = [
  1_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000,
  250_000_000, 500_000_000, 1_000_000_000, 2_000_000_000,
];
const ARTIST_STREAM_MILESTONES = [
  10_000_000, 50_000_000, 100_000_000, 500_000_000,
  1_000_000_000, 5_000_000_000, 10_000_000_000, 25_000_000_000,
];
const FOLLOWER_MILESTONES = [
  100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000, 100_000_000,
];
const NET_WORTH_MILESTONES = [
  100_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000, 500_000_000, 1_000_000_000,
];
const TOTAL_SALES_MILESTONES = [
  100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000,
];
const HOT100_ENTRY_MILESTONES = [5, 10, 25, 50, 100];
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

/** Deterministic FNV-1a 32-bit hash so Firestore IDs stay short & rule-safe */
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
    .map((p) => p.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 24))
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

interface PlayerEntry {
  uid: string;
  artistName: string;
  title: string;
  value: number;
  mediaUrl: string | null;
}

function getArtistEntry(
  p: ChallengePlayerSnapshot,
  getter: (p: ChallengePlayerSnapshot) => number
): PlayerEntry {
  return {
    uid: p.uid,
    artistName: p.artistName,
    title: p.artistName,
    value: Math.max(0, Number(getter(p)) || 0),
    mediaUrl: safeImageUrl(p.avatarUrl),
  };
}

function getPlayerTopSongEntry(p: ChallengePlayerSnapshot): PlayerEntry | null {
  let best: PlayerEntry | null = null;
  for (const s of p.topSongs || []) {
    const val = Math.max(0, Number(s?.streams) || 0);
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
  return best;
}

function getPlayerTopAlbumEntry(p: ChallengePlayerSnapshot): PlayerEntry | null {
  let best: PlayerEntry | null = null;
  for (const a of p.topAlbums || []) {
    const val = Math.max(0, Number(a?.streams) || 0);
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
  return best;
}

function getPlayerTopVideoEntry(p: ChallengePlayerSnapshot): PlayerEntry | null {
  const mv = p.topMusicVideo;
  const val = Math.max(0, Number(mv?.views) || 0);
  if (!mv?.title || val <= 0) return null;
  return {
    uid: p.uid,
    artistName: p.artistName,
    title: mv.title,
    value: val,
    mediaUrl: safeImageUrl(mv.thumbnailUrl || p.avatarUrl),
  };
}

function getPlayerLongestHot100Entry(p: ChallengePlayerSnapshot): PlayerEntry | null {
  let best: PlayerEntry | null = null;
  for (const s of p.topHot100Songs || []) {
    const val = Math.max(0, Number(s?.weeks) || 0);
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
 * Generates high-interest Challenge Mode news headlines:
 * 1) ANY time a player surpasses ANY other player in any ranked stat (not only #1!)
 * 2) Rivalry gap-closing alerts when #2 closes within 8% of #1
 * 3) Major streaming, view, follower, net worth, sales & surge milestones
 * 4) Chart debuts, Top 10 / #1 breakthroughs, entry counts & longevity milestones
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
  // 1) ANY PLAYER-VS-PLAYER OVERTAKE (Any rank pass, not just #1!)
  //    + Rivalry gap-closing alerts when #2 closes within 8% of #1
  // =========================================================================
  if (prevSelf && otherPlayers.length > 0) {
    const checkAllRankOvertakes = (opts: {
      statKey: string;
      mediaShape: ChallengeNewsMediaShape;
      isRecordAtOne?: boolean;
      statLabel: string;
      formatVal: (v: number) => string;
      entryFor: (p: ChallengePlayerSnapshot) => PlayerEntry | null;
      buildPassedText: (
        winner: PlayerEntry,
        passed: PlayerEntry,
        newRank: number,
        wStr: string,
        pStr: string
      ) => { headline: string; subtext: string };
    }) => {
      const prevSelfEntry = opts.entryFor(prevSelf);
      const nextSelfEntry = opts.entryFor(nextSelf);
      if (!prevSelfEntry || !nextSelfEntry || nextSelfEntry.value <= 0) return;

      const othersEntries = otherPlayers
        .map((op) => opts.entryFor(op))
        .filter((e): e is PlayerEntry => Boolean(e && e.value > 0));
      if (othersEntries.length === 0) return;

      // Every other player strictly passed since last snapshot
      const passedPlayers = othersEntries
        .filter((o) => prevSelfEntry.value <= o.value && nextSelfEntry.value > o.value)
        .sort((a, b) => b.value - a.value);

      // Compute player's new rank across the whole server
      const higherCount = othersEntries.filter((o) => o.value >= nextSelfEntry.value).length;
      const newRank = higherCount + 1;

      if (passedPlayers.length > 0) {
        // Spotlight the highest-ranked player passed (keeps headlines crisp if you jump 2+ spots at once)
        const topPassed = passedPlayers[0];
        const wStr = opts.formatVal(nextSelfEntry.value);
        const pStr = opts.formatVal(topPassed.value);
        const isFirstPlace = newRank === 1;
        const text = opts.buildPassedText(nextSelfEntry, topPassed, newRank, wStr, pStr);
        const multiSuffix =
          passedPlayers.length > 1 ? ` (+${passedPlayers.length - 1} other)` : '';
        const id = makeNewsId([
          'ot',
          opts.statKey,
          uidHash,
          shortHash(topPassed.uid),
          String(bucket),
        ]);

        pushIfNew({
          id,
          serverCode,
          actorUid: nextSelf.uid,
          category: 'overtake',
          tag: isFirstPlace && opts.isRecordAtOne ? 'RECORD' : 'OVERTAKE',
          statKey: opts.statKey,
          headline: clampStr(text.headline, 240),
          subtext: clampStr(`${text.subtext}${multiSuffix}`, 260),
          artistName: clampStr(nextSelfEntry.artistName, 80) || 'Artist',
          otherArtistName: clampStr(topPassed.artistName, 80) || null,
          subjectTitle: opts.mediaShape === 'artist' ? null : clampStr(nextSelfEntry.title, 140),
          primaryValue: clampStr(wStr, 40),
          secondaryValue: clampStr(pStr, 40),
          mediaUrl: nextSelfEntry.mediaUrl,
          secondaryMediaUrl: topPassed.mediaUrl,
          mediaShape: opts.mediaShape,
          priority: isFirstPlace ? 5 : 4,
          careerDate,
          createdAt,
          createdAtMs: nowMs,
        });
      }

      // Rivalry Gap-Closing Alert: when #2 moves within 8% of #1!
      const sortedOthers = [...othersEntries].sort((a, b) => b.value - a.value);
      const leader = sortedOthers[0];
      if (
        leader &&
        newRank === 2 &&
        nextSelfEntry.value > 0 &&
        leader.value > nextSelfEntry.value &&
        (leader.value - nextSelfEntry.value) / leader.value <= 0.08 &&
        (prevSelfEntry.value <= 0 || (leader.value - prevSelfEntry.value) / leader.value > 0.08)
      ) {
        const wStr = opts.formatVal(nextSelfEntry.value);
        const lStr = opts.formatVal(leader.value);
        pushIfNew({
          id: makeNewsId(['riv', opts.statKey, uidHash, shortHash(leader.uid), String(bucket)]),
          serverCode,
          actorUid: nextSelf.uid,
          category: 'overtake',
          tag: 'OVERTAKE',
          statKey: `${opts.statKey}_rivalry`,
          headline: clampStr(
            `${nextSelfEntry.artistName} is closing in on ${leader.artistName} for #1 in ${opts.statLabel}!`,
            240
          ),
          subtext: clampStr(
            `Gap narrowed under 8% in Server #${serverCode}: ${wStr} vs ${lStr}.`,
            260
          ),
          artistName: clampStr(nextSelfEntry.artistName, 80) || 'Artist',
          otherArtistName: clampStr(leader.artistName, 80) || null,
          subjectTitle: opts.mediaShape === 'artist' ? null : clampStr(nextSelfEntry.title, 140),
          primaryValue: clampStr(wStr, 40),
          secondaryValue: clampStr(lStr, 40),
          mediaUrl: nextSelfEntry.mediaUrl,
          secondaryMediaUrl: leader.mediaUrl,
          mediaShape: opts.mediaShape,
          priority: 3,
          careerDate,
          createdAt,
          createdAtMs: nowMs,
        });
      }
    };

    checkAllRankOvertakes({
      statKey: 'spotifyStreams',
      statLabel: 'Spotify streams',
      mediaShape: 'artist',
      formatVal: formatNewsCompact,
      entryFor: (p) => getArtistEntry(p, (x) => x.totalSpotifyStreams),
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `${w.artistName} just passed ${o.artistName} as the #1 most-streamed artist on Spotify!`
            : `${w.artistName} surpassed ${o.artistName} to move into #${rank} in Spotify streams!`,
        subtext: `Server #${serverCode} update: ${wStr} vs ${oStr} lifetime streams.`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'topSong',
      statLabel: 'biggest song',
      mediaShape: 'song',
      isRecordAtOne: true,
      formatVal: formatNewsCompact,
      entryFor: getPlayerTopSongEntry,
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `"${w.title}" overtook "${o.title}" as the #1 most-streamed song in Server #${serverCode}!`
            : `${w.artistName}'s "${w.title}" passed ${o.artistName}'s "${o.title}" to hit #${rank}!`,
        subtext: `${w.artistName} moves ahead of ${o.artistName} (${wStr} vs ${oStr} streams).`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'topAlbum',
      statLabel: 'biggest album',
      mediaShape: 'album',
      isRecordAtOne: true,
      formatVal: formatNewsCompact,
      entryFor: getPlayerTopAlbumEntry,
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `"${w.title}" overtook "${o.title}" as the #1 most-streamed album in Server #${serverCode}!`
            : `${w.artistName}'s "${w.title}" surpassed ${o.artistName}'s "${o.title}" for #${rank}!`,
        subtext: `${wStr} vs ${oStr} album streams.`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'netWorth',
      statLabel: 'Net Worth',
      mediaShape: 'artist',
      formatVal: formatNewsCurrency,
      entryFor: (p) => getArtistEntry(p, (x) => x.netWorth),
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `${w.artistName} passed ${o.artistName} to claim #1 Net Worth in Server #${serverCode}!`
            : `${w.artistName} passed ${o.artistName} to climb to #${rank} in Net Worth!`,
        subtext: `Career earnings race: ${wStr} vs ${oStr}.`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'followers',
      statLabel: 'Total Followers',
      mediaShape: 'artist',
      formatVal: formatNewsCompact,
      entryFor: (p) => getArtistEntry(p, (x) => x.totalFollowers),
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `${w.artistName} surpassed ${o.artistName} to take #1 in Total Followers!`
            : `${w.artistName} passed ${o.artistName} to reach #${rank} in Total Followers!`,
        subtext: `Fanbase standings in Server #${serverCode}: ${wStr} vs ${oStr}.`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'albumSales',
      statLabel: 'Album Sales',
      mediaShape: 'artist',
      formatVal: formatNewsCompact,
      entryFor: (p) => getArtistEntry(p, (x) => x.totalAlbumSales),
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `${w.artistName} passed ${o.artistName} for #1 in Total Album Sales!`
            : `${w.artistName} overtook ${o.artistName} to reach #${rank} in Album Sales!`,
        subtext: `Server #${serverCode}: ${wStr} vs ${oStr} units.`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'singleSales',
      statLabel: 'Single Sales',
      mediaShape: 'artist',
      formatVal: formatNewsCompact,
      entryFor: (p) => getArtistEntry(p, (x) => x.totalSingleSales),
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `${w.artistName} passed ${o.artistName} for #1 in Total Single Sales!`
            : `${w.artistName} surpassed ${o.artistName} to move to #${rank} in Single Sales!`,
        subtext: `Server #${serverCode}: ${wStr} vs ${oStr} units.`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'musicVideo',
      statLabel: 'most-viewed MV',
      mediaShape: 'video',
      isRecordAtOne: true,
      formatVal: formatNewsCompact,
      entryFor: getPlayerTopVideoEntry,
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `"${w.title}" surpassed "${o.title}" as the most-viewed music video in Server #${serverCode}!`
            : `${w.artistName}'s "${w.title}" passed "${o.title}" to take #${rank} in MV views!`,
        subtext: `${w.artistName} vs ${o.artistName} (${wStr} vs ${oStr} views).`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'hot100Entries',
      statLabel: 'Hot 100 entries',
      mediaShape: 'artist',
      formatVal: (v) => `${Math.round(v)}`,
      entryFor: (p) => getArtistEntry(p, (x) => x.hot100Entries || 0),
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `${w.artistName} took the #1 lead for Billboard Hot 100 entries (${wStr})!`
            : `${w.artistName} passed ${o.artistName} to hit #${rank} in Hot 100 entries (${wStr})!`,
        subtext: `Moved ahead of ${o.artistName} (${oStr} entries) in Server #${serverCode}.`,
      }),
    });

    checkAllRankOvertakes({
      statKey: 'longestHot100',
      statLabel: 'longest Hot 100 run',
      mediaShape: 'song',
      isRecordAtOne: true,
      formatVal: (v) => `${Math.round(v)} wks`,
      entryFor: getPlayerLongestHot100Entry,
      buildPassedText: (w, o, rank, wStr, oStr) => ({
        headline:
          rank === 1
            ? `"${w.title}" broke the server record for longest Hot 100 run (${wStr})!`
            : `"${w.title}" passed "${o.title}" for #${rank} longest Hot 100 run (${wStr})!`,
        subtext: `${w.artistName} surpasses ${o.artistName} (${oStr}).`,
      }),
    });

    // Big single-sync momentum surges (makes active players feel alive on the news wire)
    const streamDelta = (Number(nextSelf.totalSpotifyStreams) || 0) - (Number(prevSelf.totalSpotifyStreams) || 0);
    if (streamDelta >= 25_000_000) {
      const dLabel = formatNewsCompact(streamDelta);
      pushIfNew({
        id: makeNewsId(['surge_str', uidHash, String(bucket)]),
        serverCode,
        actorUid: nextSelf.uid,
        category: 'milestone',
        tag: 'MILESTONE',
        statKey: 'streamSurge',
        headline: clampStr(`${nextSelf.artistName} is surging — +${dLabel} new Spotify streams!`, 240),
        subtext: clampStr(`Total catalog streams now at ${formatNewsCompact(nextSelf.totalSpotifyStreams)}.`, 260),
        artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
        primaryValue: clampStr(`+${dLabel}`, 40),
        mediaUrl: safeImageUrl(nextSelf.avatarUrl),
        mediaShape: 'artist',
        priority: streamDelta >= 100_000_000 ? 4 : 3,
        careerDate,
        createdAt,
        createdAtMs: nowMs,
      });
    }

    const followerDelta = (Number(nextSelf.totalFollowers) || 0) - (Number(prevSelf.totalFollowers) || 0);
    if (followerDelta >= 250_000) {
      const fLabel = formatNewsCompact(followerDelta);
      pushIfNew({
        id: makeNewsId(['surge_fol', uidHash, String(bucket)]),
        serverCode,
        actorUid: nextSelf.uid,
        category: 'milestone',
        tag: 'MILESTONE',
        statKey: 'followerSurge',
        headline: clampStr(`Breakout buzz: ${nextSelf.artistName} just added +${fLabel} followers!`, 240),
        subtext: clampStr(`Combined fanbase climbs to ${formatNewsCompact(nextSelf.totalFollowers)}.`, 260),
        artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
        primaryValue: clampStr(`+${fLabel}`, 40),
        mediaUrl: safeImageUrl(nextSelf.avatarUrl),
        mediaShape: 'artist',
        priority: 3,
        careerDate,
        createdAt,
        createdAtMs: nowMs,
      });
    }
  }

  // =========================================================================
  // 2) MAJOR MILESTONES (Highest newly crossed threshold per subject)
  // =========================================================================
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
      subtext: clampStr(
        hit >= 1_000_000_000
          ? 'Billion-stream classic milestone reached.'
          : hit >= 100_000_000
          ? 'Certified smash single streaming landmark.'
          : 'Rising single hits a new streaming milestone.',
        260
      ),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(song.title, 140),
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(song.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'song',
      priority: hit >= 1_000_000_000 ? 5 : hit >= 100_000_000 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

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
      subtext: clampStr(`${alb.releaseType || 'Album'} era hits a major streaming landmark.`, 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(alb.title, 140),
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(alb.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'album',
      priority: hit >= 1_000_000_000 ? 5 : hit >= 250_000_000 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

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
        tag: hit >= 500_000_000 ? 'RECORD' : 'MILESTONE',
        statKey: 'videoMilestone',
        headline: clampStr(`"${mv.title}" passed ${label} views on YouTube!`, 240),
        subtext: clampStr(`${nextSelf.artistName}'s ${mv.videoType || 'Official Music Video'} reaches a new view tier.`, 260),
        artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
        subjectTitle: clampStr(mv.title, 140),
        primaryValue: clampStr(`${label} views`, 40),
        mediaUrl: safeImageUrl(mv.thumbnailUrl || nextSelf.avatarUrl),
        mediaShape: 'video',
        priority: hit >= 1_000_000_000 ? 5 : hit >= 100_000_000 ? 4 : 3,
        careerDate,
        createdAt,
        createdAtMs: nowMs,
      });
    }
  }

  const hitArtistStreams = highestThresholdReached(nextSelf.totalSpotifyStreams, ARTIST_STREAM_MILESTONES);
  const prevArtistStreams = prevSelf ? highestThresholdReached(prevSelf.totalSpotifyStreams, ARTIST_STREAM_MILESTONES) : null;
  if (hitArtistStreams && prevArtistStreams !== hitArtistStreams) {
    const label = formatNewsCompact(hitArtistStreams);
    pushIfNew({
      id: makeNewsId(['ms_astr', uidHash, label.toLowerCase()]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: hitArtistStreams >= 1_000_000_000 ? 'RECORD' : 'MILESTONE',
      statKey: 'artistStreamsMilestone',
      headline: clampStr(`${nextSelf.artistName} crosses ${label} lifetime Spotify streams!`, 240),
      subtext: clampStr(`Career catalog milestone in Server #${serverCode}.`, 260),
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

  const hitFollowers = highestThresholdReached(nextSelf.totalFollowers, FOLLOWER_MILESTONES);
  const prevFollowers = prevSelf ? highestThresholdReached(prevSelf.totalFollowers, FOLLOWER_MILESTONES) : null;
  if (hitFollowers && prevFollowers !== hitFollowers) {
    const label = formatNewsCompact(hitFollowers);
    pushIfNew({
      id: makeNewsId(['ms_fol', uidHash, label.toLowerCase()]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'milestone',
      tag: hitFollowers >= 25_000_000 ? 'RECORD' : 'MILESTONE',
      statKey: 'followersMilestone',
      headline: clampStr(`${nextSelf.artistName} just hit ${label} total followers!`, 240),
      subtext: clampStr('Combined fanbase milestone across all social & streaming platforms.', 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      primaryValue: clampStr(label, 40),
      mediaUrl: safeImageUrl(nextSelf.avatarUrl),
      mediaShape: 'artist',
      priority: hitFollowers >= 10_000_000 ? 5 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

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
      subtext: clampStr(`Career earnings milestone recorded in Server #${serverCode}.`, 260),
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
      priority: hitSales >= 50_000_000 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

  // =========================================================================
  // 3) CHART BREAKTHROUGHS (First Hot 100, Top 10, #1, Entry Counts, Longevity)
  // =========================================================================
  const h100Entries = Number(nextSelf.hot100Entries) || 0;
  const h100Songs = nextSelf.topHot100Songs || [];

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

  const top10Song = h100Songs.find((s) => Number(s.peak) > 0 && Number(s.peak) <= 10);
  if (top10Song) {
    pushIfNew({
      id: makeNewsId(['ch_first_t10', uidHash]),
      serverCode,
      actorUid: nextSelf.uid,
      category: 'chart',
      tag: 'CHART DEBUT',
      statKey: 'firstTop10',
      headline: clampStr(`${nextSelf.artistName} cracks the Billboard Hot 100 Top 10 with "${top10Song.title}"!`, 240),
      subtext: clampStr(`Reached #${top10Song.peak} — career-best chart surge.`, 260),
      artistName: clampStr(nextSelf.artistName, 80) || 'Artist',
      subjectTitle: clampStr(top10Song.title, 140),
      primaryValue: clampStr(`#${top10Song.peak}`, 40),
      mediaUrl: safeImageUrl(top10Song.coverUrl || nextSelf.avatarUrl),
      mediaShape: 'song',
      priority: 4,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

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
      priority: hitEntries >= 25 ? 4 : 3,
      careerDate,
      createdAt,
      createdAtMs: nowMs,
    });
  }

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

  return candidates.sort((a, b) => b.priority - a.priority).slice(0, MAX_NEWS_PER_SYNC);
}
