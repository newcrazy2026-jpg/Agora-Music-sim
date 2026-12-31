import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import {
  ArtistProfile,
  ChallengePlayerSnapshot,
  ChallengeTweet,
  ChallengeTweetCollageItem,
} from '../types';
import { Icons, CHART_DATA_AVATAR } from '../constants';
import {
  deleteChallengeTweet,
  ensureDailyTop9TweetsAndCleanup,
  fetchChallengeServerMeta,
  fetchChallengeServerPlayersOnce,
  fetchChallengeTweetsOnce,
  postChallengePlayerTweet,
  subscribeToChallengeServer,
  subscribeToChallengeTweets,
  syncChallengePlayerStats,
} from '../src/services/challengeService';
import { auth, onAuthStateChanged, signInWithGoogle } from '../src/services/firebaseService';
import { computeChallengePlayerSnapshot } from '../src/utils/challengeStats';
import {
  buildDailyTop9ChartTweets,
  formatCollageCompact,
  getTodayUtcDayKey,
} from '../src/utils/challengeTweets';

interface Twitter2AppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

type FeedTab = 'for_you' | 'players';

function formatTimeAgo(ms: number): string {
  const diff = Math.max(0, Date.now() - (Number(ms) || 0));
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

function getInitials(name: string): string {
  return (
    (name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || '?'
  );
}

const SpotifyMark: React.FC = () => (
  <div
    className="w-8 h-8 rounded-full bg-[#1DB954] shadow-lg flex items-center justify-center shrink-0"
    aria-hidden="true"
  >
    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-black">
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.59 14.42a.62.62 0 0 1-.86.2c-2.35-1.44-5.31-1.76-8.8-.96a.62.62 0 1 1-.28-1.22c3.82-.87 7.1-.5 9.74 1.12a.62.62 0 0 1 .2.86zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.66-6.79-2.14-9.97-1.17a.78.78 0 1 1-.45-1.5c3.64-1.1 8.15-.57 11.23 1.34a.78.78 0 0 1 .26 1.07zm.1-2.84C14.7 8.95 9.38 8.77 6.3 9.7a.94.94 0 1 1-.54-1.8c3.54-1.07 9.42-.86 13.14 1.34a.94.94 0 0 1-.96 1.62z" />
    </svg>
  </div>
);

/**
 * 3x3 Chart Data Collage matching the user's reference screenshot:
 * - Artist profile pic fills each tile
 * - Song title uppercase white
 * - Daily streams HUGE bold white on top (+231K)
 * - Total streams compact bold white on bottom (71.7M)
 * - Server name centered at the top + Spotify badge in top-right
 * Gracefully handles 1..9 songs.
 */
const Top9CollageCard: React.FC<{
  items: ChallengeTweetCollageItem[];
  headerText?: string | null;
  playersByUid: Map<string, ChallengePlayerSnapshot>;
  preferCoverArt?: boolean;
}> = ({ items, headerText, playersByUid, preferCoverArt = false }) => {
  const safeItems = items.slice(0, 9);
  const count = safeItems.length;
  if (count === 0) return null;

  const gridClass =
    count === 1
      ? 'grid-cols-1'
      : count === 2 || count === 4
      ? 'grid-cols-2'
      : count === 5 || count === 7 || count === 8
      ? 'grid-cols-6'
      : 'grid-cols-3';

  const getTileClass = (idx: number): string => {
    if (count === 1) return 'aspect-[4/3]';
    if (count === 2) return 'aspect-square';
    if (count === 3) return 'aspect-[3/4]';
    if (count === 4) return 'aspect-square';
    if (count === 5) return idx < 3 ? 'col-span-2 aspect-square' : 'col-span-3 aspect-[4/3]';
    if (count === 7) return idx < 3 ? 'col-span-2 aspect-square' : 'col-span-3 aspect-[4/3]';
    if (count === 8) return idx < 6 ? 'col-span-2 aspect-square' : 'col-span-3 aspect-[4/3]';
    return 'aspect-square';
  };

  return (
    <div className="mt-2.5 relative overflow-hidden rounded-2xl border border-zinc-800 bg-black w-full">
      {/* Top-center server watermark (e.g., SPICE2K style) */}
      {headerText && (
        <div className="pointer-events-none absolute top-1.5 left-0 right-0 z-10 flex justify-center px-12">
          <span className="text-[12px] sm:text-[13px] font-black uppercase tracking-[0.06em] text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] truncate">
            {headerText}
          </span>
        </div>
      )}

      {/* Top-right Spotify circular badge */}
      <div className="pointer-events-none absolute top-2 right-2 z-10">
        <SpotifyMark />
      </div>

      <div className={`grid ${gridClass} gap-0 bg-zinc-950`}>
        {safeItems.map((item, idx) => {
          const livePlayer = playersByUid.get(item.artistUid);
          const imgSrc = preferCoverArt
            ? item.coverUrl || livePlayer?.avatarUrl || item.avatarUrl || ''
            : livePlayer?.avatarUrl || item.avatarUrl || item.coverUrl || '';
          const dailyLabel = preferCoverArt
            ? formatCollageCompact(item.totalStreams)
            : `+${formatCollageCompact(item.dailyStreams)}`;
          const totalLabel = preferCoverArt
            ? item.dailyStreams > 0
              ? `+${formatCollageCompact(item.dailyStreams)}/day`
              : item.artistName
            : formatCollageCompact(item.totalStreams);
          const isSingleOrPair = count <= 2;
          const isDenseRow = count >= 5;

          const dailySize = isSingleOrPair
            ? 'text-[34px]'
            : dailyLabel.length >= 7
            ? 'text-[15px]'
            : dailyLabel.length >= 6
            ? 'text-[17px]'
            : isDenseRow
            ? 'text-[20px]'
            : 'text-[22px]';

          return (
            <div
              key={`${item.artistUid}-${item.title}-${idx}`}
              className={`relative w-full overflow-hidden bg-zinc-900 ${getTileClass(idx)}`}
            >
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={`${item.title} by ${item.artistName}`}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover block ${preferCoverArt ? 'object-center' : 'object-top'}`}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-zinc-800 to-zinc-950 flex items-center justify-center">
                  <span className="text-2xl font-black text-zinc-600">
                    {getInitials(item.artistName)}
                  </span>
                </div>
              )}

              {/* Smooth bottom fade for crisp white typography */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/15 pointer-events-none" />

              {preferCoverArt && item.tag && (
                <div className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 border border-white/15">
                  <span className="text-[8px] font-black uppercase tracking-wider text-zinc-200">
                    {item.tag}
                  </span>
                </div>
              )}

              {/* Centered bottom stat stack */}
              <div className="absolute inset-x-1 bottom-1.5 sm:bottom-2 text-center pointer-events-none flex flex-col items-center leading-none">
                <p
                  className={`${
                    isSingleOrPair ? 'text-[13px]' : 'text-[9px]'
                  } font-black uppercase tracking-[0.02em] text-white truncate max-w-full px-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]`}
                >
                  {item.title}
                </p>
                <p
                  className={`${dailySize} font-black text-white tabular-nums tracking-tight leading-[1.02] mt-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]`}
                >
                  {dailyLabel}
                </p>
                <p
                  className={`${
                    isSingleOrPair ? 'text-[13px]' : 'text-[10px]'
                  } font-extrabold text-white/95 tabular-nums mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] truncate max-w-full px-1`}
                >
                  {totalLabel}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Debut Day Update card — explicitly displays BOTH the artist profile picture AND the song/album cover art.
 */
const DebutUpdateCard: React.FC<{
  tweet: ChallengeTweet;
  playersByUid: Map<string, ChallengePlayerSnapshot>;
}> = ({ tweet, playersByUid }) => {
  const item = tweet.collageItems?.[0];
  const livePlayer = item ? playersByUid.get(item.artistUid) : playersByUid.get(tweet.authorUid);
  const coverSrc = tweet.mediaUrl || item?.coverUrl || '';
  const avatarSrc = tweet.secondaryMediaUrl || livePlayer?.avatarUrl || item?.avatarUrl || '';
  const artistName = item?.artistName || livePlayer?.artistName || 'Artist';
  const title = item?.title || 'New Release';
  const isAlbum = item?.tag === 'ALBUM' || tweet.collageHeader === 'ALBUM DEBUT';
  const debutCount = formatCollageCompact(item?.dailyStreams);
  const rankBadge = item?.secondaryLabel || (item?.rank ? `#${item.rank} all-time` : 'NEW DEBUT');

  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
      <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-full overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={artistName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[9px] font-black text-zinc-400">
                {getInitials(artistName)}
              </div>
            )}
          </div>
          <span className="text-[10px] font-black uppercase tracking-[0.08em] text-[#1DB954] truncate">
            {isAlbum ? 'ALBUM DEBUT DAY' : 'DEBUT DAY UPDATE'}
          </span>
        </div>
        <div className="scale-75 -mr-1">
          <SpotifyMark />
        </div>
      </div>

      <div className="p-3 flex items-center gap-3">
        {/* Song or Album Cover + Paired Artist Profile Pic */}
        <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0">
          <div className="w-full h-full rounded-xl overflow-hidden bg-zinc-800 border border-zinc-700 shadow-lg">
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={`${title} cover`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : avatarSrc ? (
              <img
                src={avatarSrc}
                alt={artistName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xl font-black text-zinc-500">
                {getInitials(title)}
              </div>
            )}
          </div>
          {/* Circular Artist Profile Pic badge */}
          <div className="absolute -bottom-1.5 -right-1.5 w-10 h-10 rounded-full overflow-hidden bg-zinc-900 border-2 border-zinc-950 ring-2 ring-[#1DB954]/80 shadow-md">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={artistName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-black text-zinc-300">
                {getInitials(artistName)}
              </div>
            )}
          </div>
        </div>

        {/* Stat Stack */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
              {isAlbum ? 'ALBUM' : 'SINGLE'}
            </span>
            <span className="text-[10px] font-bold text-amber-400 truncate">
              {rankBadge}
            </span>
          </div>
          <p className="text-[15px] font-black text-white leading-tight truncate">
            {title}
          </p>
          <p className="text-[12px] font-semibold text-zinc-400 truncate">
            {artistName}
          </p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[26px] font-black text-white leading-none tabular-nums tracking-tight">
              {debutCount}
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              debut streams
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Head-to-Head Daily Streams Graphic — side-by-side comparison of top 2 players with gap badge & share bar.
 */
const HeadToHeadCard: React.FC<{
  items: ChallengeTweetCollageItem[];
  playersByUid: Map<string, ChallengePlayerSnapshot>;
}> = ({ items, playersByUid }) => {
  if (items.length < 2) return null;
  const left = items[0];
  const right = items[1];
  const leftSrc = playersByUid.get(left.artistUid)?.avatarUrl || left.avatarUrl || '';
  const rightSrc = playersByUid.get(right.artistUid)?.avatarUrl || right.avatarUrl || '';
  const total = Math.max(1, left.dailyStreams + right.dailyStreams);
  const leftPct = Math.max(12, Math.min(88, Math.round((left.dailyStreams / total) * 100)));
  const gap = Math.max(0, left.dailyStreams - right.dailyStreams);

  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-900 via-black to-zinc-950 p-3">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-black uppercase tracking-[0.08em] text-[#1DB954]">
          DAILY STREAMS · HEAD-TO-HEAD
        </span>
        <span className="text-[10px] font-black tabular-nums px-2 py-0.5 rounded-full bg-[#1DB954]/15 text-[#1DB954] border border-[#1DB954]/30">
          {gap > 0 ? `+${formatCollageCompact(gap)} gap` : 'TIED'}
        </span>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {/* Leader */}
        <div className="flex flex-col items-center text-center min-w-0">
          <div className="w-16 h-16 rounded-full overflow-hidden bg-zinc-800 border-2 border-[#1DB954] shadow-lg">
            {leftSrc ? (
              <img
                src={leftSrc}
                alt={left.artistName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-base font-black text-zinc-400">
                {getInitials(left.artistName)}
              </div>
            )}
          </div>
          <p className="text-[12px] font-black text-white truncate max-w-full mt-1.5">
            {left.artistName}
          </p>
          <p className="text-[20px] font-black text-[#1DB954] tabular-nums leading-tight">
            {formatCollageCompact(left.dailyStreams)}
          </p>
          <p className="text-[10px] font-bold text-zinc-500 uppercase">today</p>
        </div>

        {/* VS Divider */}
        <div className="flex flex-col items-center justify-center">
          <span className="text-[11px] font-black text-zinc-500 tracking-widest">VS</span>
        </div>

        {/* Runner-up */}
        <div className="flex flex-col items-center text-center min-w-0">
          <div className="w-16 h-16 rounded-full overflow-hidden bg-zinc-800 border-2 border-zinc-700 shadow-lg">
            {rightSrc ? (
              <img
                src={rightSrc}
                alt={right.artistName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-base font-black text-zinc-400">
                {getInitials(right.artistName)}
              </div>
            )}
          </div>
          <p className="text-[12px] font-black text-white truncate max-w-full mt-1.5">
            {right.artistName}
          </p>
          <p className="text-[20px] font-black text-white tabular-nums leading-tight">
            {formatCollageCompact(right.dailyStreams)}
          </p>
          <p className="text-[10px] font-bold text-zinc-500 uppercase">today</p>
        </div>
      </div>

      {/* Share bar */}
      <div className="mt-3">
        <div className="h-2 w-full rounded-full overflow-hidden bg-zinc-800 flex">
          <div className="h-full bg-[#1DB954] transition-all" style={{ width: `${leftPct}%` }} />
          <div className="h-full bg-zinc-600 transition-all" style={{ width: `${100 - leftPct}%` }} />
        </div>
        <div className="flex justify-between text-[10px] font-bold text-zinc-400 mt-1 tabular-nums">
          <span>{leftPct}% share</span>
          <span>{100 - leftPct}% share</span>
        </div>
      </div>
    </div>
  );
};

/**
 * Peak vs. Flop / Biggest Gainer & Biggest Faller daily streams card.
 */
const PeakVsFlopCard: React.FC<{
  items: ChallengeTweetCollageItem[];
  playersByUid: Map<string, ChallengePlayerSnapshot>;
}> = ({ items, playersByUid }) => {
  if (items.length === 0) return null;

  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 divide-y divide-zinc-800/80">
      <div className="px-3 py-1.5 bg-zinc-900/70 flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-[0.08em] text-zinc-300">
          PEAK VS. FLOP · DAILY MOVERS
        </span>
        <span className="text-[9px] font-bold uppercase text-zinc-500">vs prior day</span>
      </div>

      {items.map((item, idx) => {
        const isGain = item.tag === 'GAIN' || (item.delta ?? 0) > 0;
        const imgSrc =
          item.coverUrl || playersByUid.get(item.artistUid)?.avatarUrl || item.avatarUrl || '';
        const deltaText =
          item.valueLabel ||
          `${isGain ? '+' : '-'}${formatCollageCompact(Math.abs(item.delta || 0))}`;

        return (
          <div
            key={`${item.artistUid}-${item.title}-${idx}`}
            className="p-2.5 flex items-center gap-3"
          >
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-black text-zinc-500">
                  {getInitials(item.title)}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded ${
                    isGain
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  {isGain ? '▲ BIGGEST GAINER' : '▼ BIGGEST FALLER'}
                </span>
              </div>
              <p className="text-[13px] font-black text-white truncate mt-0.5">
                {item.title}
              </p>
              <p className="text-[11px] font-semibold text-zinc-400 truncate">
                {item.artistName} · {formatCollageCompact(item.dailyStreams)} today
              </p>
            </div>
            <div className="text-right shrink-0">
              <p
                className={`text-[16px] font-black tabular-nums ${
                  isGain ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {deltaText}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Overtake Breaking News card showing both players' avatars.
 */
const OvertakeCard: React.FC<{
  tweet: ChallengeTweet;
  playersByUid: Map<string, ChallengePlayerSnapshot>;
}> = ({ tweet, playersByUid }) => {
  const newLeader = tweet.collageItems?.[0];
  const passed = tweet.collageItems?.[1];
  const leftAvatar =
    tweet.mediaUrl ||
    (newLeader ? playersByUid.get(newLeader.artistUid)?.avatarUrl || newLeader.avatarUrl : '') ||
    '';
  const rightAvatar =
    tweet.secondaryMediaUrl ||
    (passed ? playersByUid.get(passed.artistUid)?.avatarUrl || passed.avatarUrl : '') ||
    '';

  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl border border-red-500/40 bg-gradient-to-br from-red-950/50 via-zinc-950 to-black p-3">
      <div className="flex items-center gap-2 mb-2.5">
        <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase tracking-wider">
          JUST IN
        </span>
        <span className="text-[10px] font-black uppercase tracking-[0.06em] text-red-300 truncate">
          #1 OVERTAKE
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-[#1DB954] shrink-0">
            {leftAvatar ? (
              <img
                src={leftAvatar}
                alt={newLeader?.artistName || 'New #1'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-black text-zinc-400">
                {getInitials(newLeader?.artistName || 'A')}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[12px] font-black text-white truncate">
              {newLeader?.artistName || 'New #1'}
            </p>
            <p className="text-[13px] font-black text-[#1DB954] tabular-nums">
              {newLeader?.valueLabel || formatCollageCompact(newLeader?.dailyStreams)}
            </p>
          </div>
        </div>

        <span className="text-[14px] font-black text-red-400 shrink-0">→</span>

        <div className="flex items-center gap-2 min-w-0 justify-end">
          <div className="text-right min-w-0">
            <p className="text-[12px] font-bold text-zinc-300 truncate">
              {passed?.artistName || 'Previous #1'}
            </p>
            <p className="text-[12px] font-bold text-zinc-500 tabular-nums">
              {passed?.valueLabel || formatCollageCompact(passed?.dailyStreams)}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border border-zinc-700 opacity-85 shrink-0">
            {rightAvatar ? (
              <img
                src={rightAvatar}
                alt={passed?.artistName || 'Previous #1'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-black text-zinc-400">
                {getInitials(passed?.artistName || 'B')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Streaks & Longest-Running Records card (Hot 100 weeks + #1 daily song streak).
 */
const RecordsCard: React.FC<{
  items: ChallengeTweetCollageItem[];
  playersByUid: Map<string, ChallengePlayerSnapshot>;
}> = ({ items, playersByUid }) => {
  if (items.length === 0) return null;

  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/30 via-zinc-950 to-black divide-y divide-zinc-800/80">
      <div className="px-3 py-1.5 bg-zinc-900/60">
        <span className="text-[10px] font-black uppercase tracking-[0.08em] text-amber-400">
          RECORDS &amp; STREAKS
        </span>
      </div>
      {items.map((item, idx) => {
        const isHot100 = item.tag === 'HOT100';
        const imgSrc =
          item.coverUrl || playersByUid.get(item.artistUid)?.avatarUrl || item.avatarUrl || '';
        return (
          <div
            key={`${item.tag}-${item.artistUid}-${item.title}-${idx}`}
            className="p-2.5 flex items-center gap-3"
          >
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-black text-zinc-500">
                  {getInitials(item.title)}
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[9px] font-black uppercase tracking-wider text-amber-400">
                {isHot100 ? 'MOST WEEKS ON HOT 100' : '#1 DAILY STREAMED STREAK'}
              </p>
              <p className="text-[13px] font-black text-white truncate">{item.title}</p>
              <p className="text-[11px] font-semibold text-zinc-400 truncate">
                {item.artistName}
                {item.secondaryLabel ? ` · ${item.secondaryLabel}` : ''}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[14px] font-black text-amber-300 tabular-nums">
                {item.valueLabel}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

type PowerMetric = 'streams' | 'sales' | 'netWorth';

/**
 * Top 5 / Top 10 Artist Power Ranking leaderboard card with ▲ / ▼ arrows and live metric tabs.
 */
const PowerRankingCard: React.FC<{
  items: ChallengeTweetCollageItem[];
  players: ChallengePlayerSnapshot[];
  playersByUid: Map<string, ChallengePlayerSnapshot>;
}> = ({ items, players, playersByUid }) => {
  const [metric, setMetric] = useState<PowerMetric>('streams');

  const prevRankByUid = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((it) => {
      if (it.artistUid && typeof it.prevRank === 'number') {
        map.set(it.artistUid, it.prevRank);
      }
    });
    return map;
  }, [items]);

  const rows = useMemo(() => {
    if (players.length > 0) {
      const getVal = (p: ChallengePlayerSnapshot) => {
        if (metric === 'sales') return (p.totalAlbumSales || 0) + (p.totalSingleSales || 0);
        if (metric === 'netWorth') return p.netWorth || 0;
        return p.totalSpotifyStreams || 0;
      };
      return [...players]
        .sort((a, b) => getVal(b) - getVal(a))
        .slice(0, 10)
        .map((p, idx) => {
          const rank = idx + 1;
          const prevRank = prevRankByUid.get(p.uid) ?? rank;
          const val = getVal(p);
          return {
            uid: p.uid,
            name: p.artistName,
            avatarUrl: p.avatarUrl || '',
            rank,
            delta: metric === 'streams' ? prevRank - rank : 0,
            value: metric === 'netWorth' ? `$${formatCollageCompact(val)}` : formatCollageCompact(val),
          };
        });
    }
    return items.slice(0, 10).map((it, idx) => ({
      uid: it.artistUid,
      name: it.artistName,
      avatarUrl: playersByUid.get(it.artistUid)?.avatarUrl || it.avatarUrl || '',
      rank: it.rank || idx + 1,
      delta: it.delta || 0,
      value: it.valueLabel || formatCollageCompact(it.totalStreams),
    }));
  }, [players, metric, prevRankByUid, items, playersByUid]);

  if (rows.length === 0) return null;

  return (
    <div className="mt-2.5 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
      <div className="px-3 py-2 bg-zinc-900/70 border-b border-zinc-800 flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-[0.08em] text-[#1d9bf0] truncate">
          {rows.length > 5 ? 'TOP 10 POWER RANKING' : `TOP ${rows.length} POWER RANKING`}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {(['streams', 'sales', 'netWorth'] as PowerMetric[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase transition cursor-pointer ${
                metric === m
                  ? 'bg-[#1d9bf0] text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {m === 'netWorth' ? 'WORTH' : m}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-zinc-800/70">
        {rows.map((row) => (
          <div
            key={row.uid}
            className="px-3 py-2 flex items-center gap-2.5"
          >
            <span className="w-5 text-center text-[12px] font-black tabular-nums text-zinc-300 shrink-0">
              {row.rank}
            </span>
            <span
              className={`w-6 text-center text-[10px] font-black tabular-nums shrink-0 ${
                row.delta > 0
                  ? 'text-emerald-400'
                  : row.delta < 0
                  ? 'text-rose-400'
                  : 'text-zinc-600'
              }`}
            >
              {row.delta > 0 ? `▲${row.delta}` : row.delta < 0 ? `▼${Math.abs(row.delta)}` : '—'}
            </span>
            <div className="w-7 h-7 rounded-full overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0">
              {row.avatarUrl ? (
                <img
                  src={row.avatarUrl}
                  alt={row.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-zinc-400">
                  {getInitials(row.name)}
                </div>
              )}
            </div>
            <p className="flex-1 min-w-0 text-[12px] font-bold text-white truncate">
              {row.name}
            </p>
            <span className="text-[12px] font-black text-white tabular-nums shrink-0">
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const Twitter2App: React.FC<Twitter2AppProps> = ({ artist, onBack }) => {
  const serverCode = artist.challengeServer?.code || '';
  const isChallengeMode = Boolean(serverCode);

  const [tab, setTab] = useState<FeedTab>('for_you');
  const [authUserUid, setAuthUserUid] = useState<string | null>(() => auth?.currentUser?.uid || null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [players, setPlayers] = useState<ChallengePlayerSnapshot[]>([]);
  const [allTweets, setAllTweets] = useState<ChallengeTweet[]>([]);
  const [serverName, setServerName] = useState<string>(
    artist.challengeServer?.serverName || (serverCode ? `Server #${serverCode}` : '')
  );
  const [composerText, setComposerText] = useState<string>('');
  const [isPosting, setIsPosting] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(isChallengeMode);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const ensureRunningRef = useRef<boolean>(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUserUid(u?.uid || null);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!isChallengeMode || !authReady) return;
    if (!authUserUid) {
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    setErrorMsg(null);

    syncChallengePlayerStats(authUserUid, artist).catch(() => {});

    fetchChallengeServerMeta(serverCode)
      .then((meta) => {
        if (active && meta?.serverName) setServerName(meta.serverName);
      })
      .catch(() => {});

    const unsubPlayers = subscribeToChallengeServer(
      serverCode,
      (list) => {
        if (!active) return;
        setPlayers(list);
      },
      () => {}
    );

    const unsubTweets = subscribeToChallengeTweets(
      serverCode,
      (list) => {
        if (!active) return;
        setAllTweets(list);
        setIsLoading(false);
      },
      (err) => {
        if (!active) return;
        setIsLoading(false);
        setErrorMsg(parseErrorMessage(err));
      }
    );

    return () => {
      active = false;
      unsubPlayers();
      unsubTweets();
    };
  }, [isChallengeMode, serverCode, authReady, authUserUid]);

  // Sync local artist stats to Firestore whenever the career day advances while Twitter 2.0 is open
  useEffect(() => {
    if (!isChallengeMode || !authUserUid) return;
    syncChallengePlayerStats(authUserUid, artist).catch(() => {});
  }, [isChallengeMode, authUserUid, artist.currentYear, artist.currentMonth, artist.currentDay]);

  // Overlay the local player's freshest snapshot onto the live Firestore server roster
  // so advancing a day updates daily & total streams immediately without waiting for a round-trip
  const effectivePlayers = useMemo(() => {
    if (!isChallengeMode || !authUserUid) return players;
    const localSnap = computeChallengePlayerSnapshot(artist, serverCode, authUserUid, {
      includeFullLocalArtwork: true,
    });
    let replaced = false;
    const merged = players.map((p) => {
      if (p.uid === authUserUid) {
        replaced = true;
        return localSnap;
      }
      return p;
    });
    if (!replaced) merged.push(localSnap);
    return merged;
  }, [isChallengeMode, authUserUid, artist, serverCode, players]);

  const todayKey = getTodayUtcDayKey();

  const liveTop9Tweets = useMemo(() => {
    if (!isChallengeMode || effectivePlayers.length === 0) return [];
    return buildDailyTop9ChartTweets({
      serverCode,
      serverName,
      authorUid: authUserUid || 'chartdata',
      players: effectivePlayers,
      dayKey: todayKey,
    });
  }, [isChallengeMode, serverCode, serverName, authUserUid, effectivePlayers, todayKey]);

  // Publish today's two Chart Data Top 9 tweets & clean up yesterday's expired tweets owned by this user
  useEffect(() => {
    if (!isChallengeMode || !authUserUid || isLoading || effectivePlayers.length === 0) return;
    if (ensureRunningRef.current) return;
    ensureRunningRef.current = true;
    ensureDailyTop9TweetsAndCleanup({
      serverCode,
      userId: authUserUid,
      serverName,
      players: effectivePlayers,
      existingTweets: allTweets,
    })
      .catch(() => {})
      .finally(() => {
        ensureRunningRef.current = false;
      });
  }, [isChallengeMode, authUserUid, isLoading, serverCode, serverName, effectivePlayers, allTweets]);

  const playersByUid = useMemo(() => {
    const map = new Map<string, ChallengePlayerSnapshot>();
    for (const p of effectivePlayers) {
      if (p && p.uid) map.set(p.uid, p);
    }
    return map;
  }, [effectivePlayers]);

  // Just like the first Twitter, old tweets disappear the next day.
  // Daily Chart Data cards always reflect each player's latest synced & local stats.
  const liveOverlayKinds = useMemo(
    () =>
      new Set<string>([
        'top9_total',
        'top9_daily',
        'top9_albums',
        'h2h_daily',
        'movers',
        'records',
        'power_ranking',
      ]),
    []
  );

  const visibleTweets = useMemo(() => {
    const todayOnly = allTweets.filter((t) => t.dayKey === todayKey);
    if (tab === 'players') {
      return todayOnly.filter((t) => t.kind === 'player');
    }

    const liveByKind = new Map<string, ChallengeTweet>();
    for (const lt of liveTop9Tweets) {
      liveByKind.set(lt.kind, lt);
    }

    const seenKinds = new Set<string>();
    const updatedToday = todayOnly.map((t) => {
      if (liveOverlayKinds.has(t.kind)) {
        seenKinds.add(t.kind);
        const live = liveByKind.get(t.kind);
        if (live) {
          return {
            ...t,
            content: live.content,
            collageHeader: live.collageHeader,
            collageItems: live.collageItems,
          };
        }
      }
      return t;
    });

    const missingLive = liveTop9Tweets.filter((lt) => !seenKinds.has(lt.kind));
    const combined = missingLive.length > 0 ? [...missingLive, ...updatedToday] : updatedToday;
    return combined.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
  }, [allTweets, todayKey, tab, liveTop9Tweets, liveOverlayKinds]);

  const handleRefresh = async () => {
    if (!isChallengeMode || !authUserUid || isRefreshing) return;
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      await syncChallengePlayerStats(authUserUid, artist, { force: true });
      const [freshPlayers, freshTweets] = await Promise.all([
        fetchChallengeServerPlayersOnce(serverCode),
        fetchChallengeTweetsOnce(serverCode),
      ]);
      setPlayers(freshPlayers);
      setAllTweets(freshTweets);
    } catch (err) {
      setErrorMsg(parseErrorMessage(err));
    } finally {
      setIsRefreshing(false);
    }
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isChallengeMode || !authUserUid || isPosting) return;
    const text = composerText.trim();
    if (!text) return;
    setIsPosting(true);
    setErrorMsg(null);
    try {
      await postChallengePlayerTweet(authUserUid, artist, text);
      setComposerText('');
    } catch (err) {
      setErrorMsg(parseErrorMessage(err));
    } finally {
      setIsPosting(false);
    }
  };

  const handleDelete = async (tweetId: string) => {
    if (!isChallengeMode || !authUserUid) return;
    try {
      await deleteChallengeTweet(serverCode, tweetId);
    } catch (err) {
      setErrorMsg(parseErrorMessage(err));
    }
  };

  const handleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to sign in with Google.');
    }
  };

  const remainingChars = 280 - composerText.length;

  return (
    <div className="h-full w-full bg-black text-white flex justify-center font-sans overflow-hidden relative">
      <div className="w-full max-w-[430px] h-full flex flex-col border-x border-[#2f3336] bg-black overflow-hidden relative">
        {/* Sticky X/Twitter Header */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-black/90 border-b border-zinc-800 shrink-0">
          <div className="flex items-center justify-between px-3 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="p-1.5 hover:bg-zinc-900 rounded-full transition-colors text-zinc-400 hover:text-white shrink-0 cursor-pointer"
                title="Back to Apps"
                aria-label="Back to Apps"
              >
                <Icons.ArrowLeft size={18} />
              </button>
              <div className="w-8 h-8 rounded-full bg-zinc-800 overflow-hidden shrink-0 border border-zinc-700">
                {artist.profilePic ? (
                  <img
                    src={artist.profilePic}
                    alt={artist.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-zinc-700 text-white font-black text-xs">
                    {getInitials(artist.name)}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <div className="scale-75 flex items-center justify-center">
                <Icons.Twitter />
              </div>
              <span className="text-[11px] font-black text-[#1d9bf0] tracking-tight -ml-1">
                2.0
              </span>
            </div>

            {isChallengeMode ? (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || !authUserUid}
                className="p-1.5 hover:bg-zinc-900 rounded-full transition-colors text-zinc-400 hover:text-white disabled:opacity-40 shrink-0 cursor-pointer"
                title="Refresh Twitter 2.0"
                aria-label="Refresh Twitter 2.0"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#1d9bf0]' : ''}`} />
              </button>
            ) : (
              <div className="w-7 shrink-0" />
            )}
          </div>

          {isChallengeMode && (
            <div className="flex">
              <button
                type="button"
                onClick={() => setTab('for_you')}
                className={`flex-1 py-2.5 text-center hover:bg-zinc-900 transition-colors font-bold text-xs cursor-pointer ${
                  tab === 'for_you' ? 'border-b-2 border-[#1d9bf0] text-white' : 'text-zinc-500'
                }`}
              >
                For you
              </button>
              <button
                type="button"
                onClick={() => setTab('players')}
                className={`flex-1 py-2.5 text-center hover:bg-zinc-900 transition-colors font-bold text-xs cursor-pointer ${
                  tab === 'players' ? 'border-b-2 border-[#1d9bf0] text-white' : 'text-zinc-500'
                }`}
              >
                Players
              </button>
            </div>
          )}
        </header>

        {/* Scrollable Feed */}
        <main className="flex-1 overflow-y-auto custom-scroll">
          {!isChallengeMode ? (
            <div className="px-6 py-20 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <Icons.Twitter />
              </div>
              <h2 className="text-lg font-black text-white">Twitter 2.0 is Challenge Mode Only</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Join or create a Challenge Mode server to see player tweets and daily Chart Data Top 9 updates across everyone in your server.
              </p>
            </div>
          ) : authReady && !authUserUid ? (
            <div className="px-6 py-20 text-center space-y-4">
              <h2 className="text-base font-black text-white">Sign in to use Twitter 2.0</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sign in with the Google account linked to server #{serverCode}.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full py-2.5 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] text-white font-black text-sm transition cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              {/* Text-Only Composer (no video/media uploads per user request) */}
              <form onSubmit={handlePost} className="p-3 flex gap-2.5 border-b border-zinc-800">
                <div className="w-9 h-9 rounded-full bg-zinc-800 shrink-0 overflow-hidden">
                  {artist.profilePic ? (
                    <img
                      src={artist.profilePic}
                      alt={artist.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-zinc-700 text-white font-black text-xs">
                      {getInitials(artist.name)}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <textarea
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value.slice(0, 280))}
                    placeholder="What is happening?!"
                    rows={2}
                    maxLength={280}
                    className="w-full bg-transparent text-white placeholder-zinc-500 text-[15px] leading-snug resize-none focus:outline-none"
                  />

                  <div className="flex items-center justify-between pt-1.5 border-t border-zinc-900">
                    <span className="text-[11px] font-medium text-zinc-500 truncate">
                      {serverName} · #{serverCode}
                    </span>
                    <div className="flex items-center gap-2.5 shrink-0">
                      {composerText.length > 0 && (
                        <span
                          className={`text-[11px] tabular-nums font-semibold ${
                            remainingChars <= 20 ? 'text-amber-400' : 'text-zinc-500'
                          }`}
                        >
                          {remainingChars}
                        </span>
                      )}
                      <button
                        type="submit"
                        disabled={!composerText.trim() || isPosting}
                        className="px-4 py-1.5 rounded-full bg-[#1d9bf0] hover:bg-[#1a8cd8] disabled:opacity-45 text-white text-xs font-black transition cursor-pointer"
                      >
                        {isPosting ? 'Posting...' : 'Post'}
                      </button>
                    </div>
                  </div>
                </div>
              </form>

              {errorMsg && (
                <div className="m-3 px-3 py-2 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
                  {errorMsg}
                </div>
              )}

              {isLoading ? (
                <div className="py-16 flex flex-col items-center gap-3">
                  <div className="w-6 h-6 border-2 border-[#1d9bf0] border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-zinc-500 font-semibold">Loading timeline...</p>
                </div>
              ) : visibleTweets.length === 0 ? (
                <div className="py-16 px-6 text-center space-y-1.5">
                  <p className="text-sm font-black text-white">No tweets today yet</p>
                  <p className="text-xs text-zinc-500">
                    Tweets reset daily. Post an update or wait for Chart Data to drop today&apos;s Top 9.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800 pb-10">
                  {visibleTweets.map((tweet) => {
                    const isChartData = tweet.kind !== 'player';
                    const liveAuthor = !isChartData ? playersByUid.get(tweet.authorUid) : undefined;
                    const avatarSrc = isChartData
                      ? CHART_DATA_AVATAR
                      : liveAuthor?.avatarUrl || tweet.authorAvatarUrl || '';
                    const canDelete = !isChartData && tweet.authorUid === authUserUid;

                    return (
                      <article
                        key={tweet.id}
                        className="px-3 py-3 flex gap-2.5 hover:bg-white/[0.02] transition-colors"
                      >
                        {/* Avatar */}
                        <div className="w-10 h-10 rounded-full bg-zinc-800 overflow-hidden shrink-0 border border-zinc-800">
                          {avatarSrc ? (
                            <img
                              src={avatarSrc}
                              alt={tweet.authorName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-zinc-700 text-white font-black text-xs">
                              {getInitials(tweet.authorName)}
                            </div>
                          )}
                        </div>

                        {/* Body */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="text-[14px] font-bold text-white truncate">
                                {tweet.authorName}
                              </span>
                              {tweet.isVerified && <Icons.Verified />}
                              <span className="text-[13px] text-zinc-500 truncate">
                                @{tweet.authorHandle}
                              </span>
                              <span className="text-zinc-600 text-xs shrink-0">·</span>
                              <span className="text-[12px] text-zinc-500 tabular-nums shrink-0">
                                {formatTimeAgo(tweet.createdAtMs)}
                              </span>
                            </div>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => handleDelete(tweet.id)}
                                className="p-1 text-zinc-600 hover:text-red-400 transition-colors cursor-pointer shrink-0"
                                title="Delete tweet"
                                aria-label="Delete tweet"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <p className="text-[16px] font-bold font-[family-name:'Chirp','Inter',-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,sans-serif] tracking-[-0.012em] text-[#e7e9ea] leading-[1.3] mt-0.5 whitespace-pre-wrap break-words select-text">
                            {tweet.content}
                          </p>

                          {tweet.kind === 'debut' && (
                            <DebutUpdateCard tweet={tweet} playersByUid={playersByUid} />
                          )}

                          {tweet.kind === 'overtake' && (
                            <OvertakeCard tweet={tweet} playersByUid={playersByUid} />
                          )}

                          {tweet.kind === 'h2h_daily' && Array.isArray(tweet.collageItems) && (
                            <HeadToHeadCard
                              items={tweet.collageItems}
                              playersByUid={playersByUid}
                            />
                          )}

                          {tweet.kind === 'movers' && Array.isArray(tweet.collageItems) && (
                            <PeakVsFlopCard
                              items={tweet.collageItems}
                              playersByUid={playersByUid}
                            />
                          )}

                          {tweet.kind === 'records' && Array.isArray(tweet.collageItems) && (
                            <RecordsCard
                              items={tweet.collageItems}
                              playersByUid={playersByUid}
                            />
                          )}

                          {tweet.kind === 'power_ranking' && Array.isArray(tweet.collageItems) && (
                            <PowerRankingCard
                              items={tweet.collageItems}
                              players={effectivePlayers}
                              playersByUid={playersByUid}
                            />
                          )}

                          {(tweet.kind === 'top9_total' ||
                            tweet.kind === 'top9_daily' ||
                            tweet.kind === 'top9_albums') &&
                            Array.isArray(tweet.collageItems) &&
                            tweet.collageItems.length > 0 && (
                              <Top9CollageCard
                                items={tweet.collageItems}
                                headerText={tweet.collageHeader}
                                playersByUid={playersByUid}
                                preferCoverArt={tweet.kind === 'top9_albums'}
                              />
                            )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};

function parseErrorMessage(err: any): string {
  const raw = err?.message || String(err || '');
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.error) return String(parsed.error);
    } catch {}
  }
  return raw || 'Unable to load Twitter 2.0 right now.';
}

export default Twitter2App;
