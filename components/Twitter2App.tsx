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
}> = ({ items, headerText, playersByUid }) => {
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
          const imgSrc = livePlayer?.avatarUrl || item.avatarUrl || '';
          const dailyLabel = `+${formatCollageCompact(item.dailyStreams)}`;
          const totalLabel = formatCollageCompact(item.totalStreams);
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
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-zinc-800 to-zinc-950 flex items-center justify-center">
                  <span className="text-2xl font-black text-zinc-600">
                    {getInitials(item.artistName)}
                  </span>
                </div>
              )}

              {/* Smooth bottom fade for crisp white typography */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15 pointer-events-none" />

              {/* Centered bottom stat stack: Title -> +Daily -> Total */}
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
                    isSingleOrPair ? 'text-[15px]' : 'text-[10px]'
                  } font-extrabold text-white/95 tabular-nums mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]`}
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

    syncChallengePlayerStats(authUserUid, artist, { force: true }).catch(() => {});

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
  // Top 9 Chart Data cards always reflect each song's latest daily streams and total streams.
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
      if (t.kind === 'top9_total' || t.kind === 'top9_daily') {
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
    return missingLive.length > 0 ? [...missingLive, ...updatedToday] : updatedToday;
  }, [allTweets, todayKey, tab, liveTop9Tweets]);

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

                          <p className="text-[14px] text-white leading-snug mt-0.5 whitespace-pre-wrap break-words select-text">
                            {tweet.content}
                          </p>

                          {isChartData && Array.isArray(tweet.collageItems) && tweet.collageItems.length > 0 && (
                            <Top9CollageCard
                              items={tweet.collageItems}
                              headerText={tweet.collageHeader}
                              playersByUid={playersByUid}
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
