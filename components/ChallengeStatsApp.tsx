import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Copy,
  Check,
  RefreshCw,
  Trophy,
  Users,
  DollarSign,
  Disc3,
  Music,
  Play,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { ArtistProfile, ChallengePlayerSnapshot } from '../types';
import { MONTHS } from '../constants';
import {
  fetchChallengeServerMeta,
  fetchChallengeServerPlayersOnce,
  subscribeToChallengeServer,
  syncChallengePlayerStats,
} from '../src/services/challengeService';
import { auth, onAuthStateChanged, signInWithGoogle } from '../src/services/firebaseService';
import { computeChallengePlayerSnapshot } from '../src/utils/challengeStats';

type LeaderboardCategory =
  | 'albums'
  | 'songs'
  | 'netWorth'
  | 'followers'
  | 'albumSales'
  | 'singleSales'
  | 'spotifyStreams'
  | 'musicVideo';

const CATEGORIES: { id: LeaderboardCategory; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'albums', label: 'Most Streamed Albums', shortLabel: 'Top Albums', icon: Disc3 },
  { id: 'songs', label: 'Most Streamed Songs', shortLabel: 'Top Songs', icon: Music },
  { id: 'netWorth', label: 'Net Worth', shortLabel: 'Net Worth', icon: DollarSign },
  { id: 'followers', label: 'Total Followers', shortLabel: 'Followers', icon: Users },
  { id: 'albumSales', label: 'Total Album Sales', shortLabel: 'Album Sales', icon: Disc3 },
  { id: 'singleSales', label: 'Total Single Sales', shortLabel: 'Single Sales', icon: Tag },
  { id: 'spotifyStreams', label: 'Total Spotify Streams', shortLabel: 'Spotify Streams', icon: TrendingUp },
  { id: 'musicVideo', label: 'Most Viewed Music Video', shortLabel: 'Top MV', icon: Play },
];

interface ChallengeStatsAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

function formatCompact(num: number): string {
  const safe = Number(num) || 0;
  if (safe >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')}B`;
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (safe >= 1_000) return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.round(safe).toLocaleString();
}

function formatCurrency(num: number): string {
  return `$${formatCompact(num)}`;
}

function formatCareerDate(player: ChallengePlayerSnapshot): string {
  const monthName = MONTHS[player.careerMonth] || 'Jan';
  return `${monthName.slice(0, 3)} ${player.careerDay}, ${player.careerYear}`;
}

function getInitials(name: string): string {
  return (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';
}

interface RankedRow {
  key: string;
  primaryText: string;
  secondaryText: string;
  value: number;
  valueDisplay: string;
  avatarUrl: string | null;
  artistName: string;
  isMe: boolean;
  badge?: string;
}

const ChallengeStatsApp: React.FC<ChallengeStatsAppProps> = ({ artist, onBack }) => {
  const serverCode = artist.challengeServer?.code || '';
  const isChallengeMode = Boolean(serverCode);

  const [category, setCategory] = useState<LeaderboardCategory>('netWorth');
  const [authUserUid, setAuthUserUid] = useState<string | null>(() => auth?.currentUser?.uid || null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [players, setPlayers] = useState<ChallengePlayerSnapshot[]>([]);
  const [serverName, setServerName] = useState<string>(
    artist.challengeServer?.serverName || (serverCode ? `Server #${serverCode}` : '')
  );
  const [isLoading, setIsLoading] = useState<boolean>(isChallengeMode);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Track auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setAuthUserUid(u?.uid || null);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Push fresh local stats + subscribe to real-time leaderboard while Stats app is open
  useEffect(() => {
    if (!isChallengeMode || !authReady) return;
    if (!authUserUid) {
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    setErrorMsg(null);

    // Push latest snapshot immediately on open so the viewer always sees up-to-date self stats
    syncChallengePlayerStats(authUserUid, artist, { force: true }).catch(() => {});

    fetchChallengeServerMeta(serverCode)
      .then((meta) => {
        if (active && meta?.serverName) {
          setServerName(meta.serverName);
        }
      })
      .catch(() => {});

    const unsubscribe = subscribeToChallengeServer(
      serverCode,
      (list) => {
        if (!active) return;
        setPlayers(list);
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
      unsubscribe();
    };
  }, [isChallengeMode, serverCode, authReady, authUserUid]);

  // Keep current player's own row immediately responsive even before round-trip snapshot arrives
  const mergedPlayers = useMemo(() => {
    if (!isChallengeMode) {
      return [computeChallengePlayerSnapshot(artist, '0000', 'local')];
    }
    const localUid = authUserUid || 'local';
    const localSnap = computeChallengePlayerSnapshot(artist, serverCode, localUid);
    const others = players.filter((p) => p.uid !== localUid);
    return [localSnap, ...others];
  }, [isChallengeMode, players, artist, serverCode, authUserUid]);

  const activeCategoryMeta = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];

  const rankedRows: RankedRow[] = useMemo(() => {
    const myUid = isChallengeMode ? authUserUid || 'local' : 'local';

    if (category === 'albums') {
      const items: RankedRow[] = [];
      for (const p of mergedPlayers) {
        const albums = Array.isArray(p.topAlbums) ? p.topAlbums : [];
        for (let i = 0; i < albums.length; i++) {
          const alb = albums[i];
          if (!alb || !alb.title) continue;
          items.push({
            key: `${p.uid}-alb-${alb.title}-${i}`,
            primaryText: alb.title,
            secondaryText: `${p.artistName} · ${alb.releaseType || 'Album'}`,
            value: Number(alb.streams) || 0,
            valueDisplay: formatCompact(alb.streams),
            avatarUrl: p.avatarUrl,
            artistName: p.artistName,
            isMe: p.uid === myUid,
          });
        }
      }
      return items.sort((a, b) => b.value - a.value).slice(0, 50);
    }

    if (category === 'songs') {
      const items: RankedRow[] = [];
      for (const p of mergedPlayers) {
        const songs = Array.isArray(p.topSongs) ? p.topSongs : [];
        for (let i = 0; i < songs.length; i++) {
          const s = songs[i];
          if (!s || !s.title) continue;
          items.push({
            key: `${p.uid}-song-${s.title}-${i}`,
            primaryText: s.title,
            secondaryText: p.artistName,
            value: Number(s.streams) || 0,
            valueDisplay: formatCompact(s.streams),
            avatarUrl: p.avatarUrl,
            artistName: p.artistName,
            isMe: p.uid === myUid,
          });
        }
      }
      return items.sort((a, b) => b.value - a.value).slice(0, 50);
    }

    if (category === 'musicVideo') {
      const items: RankedRow[] = [];
      for (const p of mergedPlayers) {
        if (!p.topMusicVideo || !p.topMusicVideo.views) continue;
        items.push({
          key: `${p.uid}-mv`,
          primaryText: p.topMusicVideo.title,
          secondaryText: `${p.artistName} · ${p.topMusicVideo.videoType || 'Music Video'}`,
          value: Number(p.topMusicVideo.views) || 0,
          valueDisplay: `${formatCompact(p.topMusicVideo.views)} views`,
          avatarUrl: p.avatarUrl,
          artistName: p.artistName,
          isMe: p.uid === myUid,
        });
      }
      return items.sort((a, b) => b.value - a.value);
    }

    const fieldConfig: Record<
      'netWorth' | 'followers' | 'albumSales' | 'singleSales' | 'spotifyStreams',
      (p: ChallengePlayerSnapshot) => { value: number; display: string }
    > = {
      netWorth: (p) => ({ value: p.netWorth, display: formatCurrency(p.netWorth) }),
      followers: (p) => ({ value: p.totalFollowers, display: formatCompact(p.totalFollowers) }),
      albumSales: (p) => ({ value: p.totalAlbumSales, display: formatCompact(p.totalAlbumSales) }),
      singleSales: (p) => ({ value: p.totalSingleSales, display: formatCompact(p.totalSingleSales) }),
      spotifyStreams: (p) => ({ value: p.totalSpotifyStreams, display: formatCompact(p.totalSpotifyStreams) }),
    };

    const getter = fieldConfig[category];
    return mergedPlayers
      .map((p) => {
        const res = getter(p);
        return {
          key: `${p.uid}-${category}`,
          primaryText: p.artistName,
          secondaryText: `${p.genre} · ${formatCareerDate(p)}`,
          value: res.value,
          valueDisplay: res.display,
          avatarUrl: p.avatarUrl,
          artistName: p.artistName,
          isMe: p.uid === myUid,
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [category, mergedPlayers, isChallengeMode, authUserUid]);

  const handleCopyCode = async () => {
    if (!serverCode) return;
    try {
      await navigator.clipboard.writeText(serverCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  };

  const handleManualRefresh = async () => {
    if (!isChallengeMode || !authUserUid || isRefreshing) return;
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      await syncChallengePlayerStats(authUserUid, artist, { force: true });
      const fresh = await fetchChallengeServerPlayersOnce(serverCode);
      setPlayers(fresh);
    } catch (err) {
      setErrorMsg(parseErrorMessage(err));
    } finally {
      setIsRefreshing(false);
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

  return (
    <div className="h-full w-full bg-[#07070b] text-white flex flex-col overflow-hidden">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-[#09090f] flex flex-col relative overflow-hidden border-x border-white/[0.08]">
        {/* Header */}
        <header className="shrink-0 px-3 pt-3 pb-3 bg-black/60 backdrop-blur-2xl border-b border-white/10 space-y-3 z-20">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] px-2.5 -ml-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] flex items-center gap-1 text-zinc-200 text-xs font-semibold transition cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <h1 className="text-base font-black tracking-tight text-white truncate">Stats</h1>
            </div>

            {isChallengeMode ? (
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing || !authUserUid}
                className="min-h-[38px] w-[38px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-zinc-300 transition cursor-pointer disabled:opacity-50 shrink-0"
                title="Refresh Stats"
                aria-label="Refresh Stats"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-indigo-400' : ''}`} />
              </button>
            ) : (
              <div className="w-[38px] shrink-0" />
            )}
          </div>

          {/* Server Banner */}
          {isChallengeMode ? (
            <div className="rounded-2xl bg-gradient-to-r from-indigo-950/90 via-zinc-900 to-purple-950/70 border border-indigo-400/30 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 truncate">
                  {serverName}
                </p>
                <p className="text-xs text-zinc-300 flex items-center gap-1.5 mt-0.5 tabular-nums">
                  <Users className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>{mergedPlayers.length} {mergedPlayers.length === 1 ? 'player' : 'players'} competing</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[38px] px-3 rounded-xl bg-black/50 hover:bg-black/70 border border-white/15 flex items-center gap-1.5 text-xs font-mono font-black tracking-widest text-white transition cursor-pointer shrink-0"
                title="Copy server code"
              >
                <span>#{serverCode}</span>
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                )}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-zinc-900/70 border border-white/10 px-3.5 py-2.5">
              <p className="text-xs font-bold text-white">Solo Career Stats</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Start a new career in Challenge Mode to compare stats live with friends.
              </p>
            </div>
          )}

          {/* Category Strip (all 8 comparisons) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border transition cursor-pointer ${
                    active
                      ? 'bg-indigo-600 border-indigo-400 text-white shadow-md shadow-indigo-600/30'
                      : 'bg-white/[0.05] border-white/10 text-zinc-400 hover:text-white hover:bg-white/[0.09]'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-3.5 pt-4 pb-8 space-y-3">
          {isChallengeMode && authReady && !authUserUid ? (
            <div className="rounded-3xl bg-zinc-900/80 border border-white/10 p-6 text-center space-y-4 mt-4">
              <h2 className="text-base font-bold text-white">Sign in to view server rankings</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sign in with the Google account linked to Challenge server #{serverCode}.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full min-h-[48px] rounded-2xl bg-white hover:bg-zinc-100 text-black font-bold text-sm transition cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-black uppercase tracking-wider text-zinc-300">
                  {activeCategoryMeta.label}
                </h2>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {rankedRows.length} {rankedRows.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              {errorMsg && (
                <div className="px-3.5 py-3 rounded-2xl bg-red-950/70 border border-red-500/40 text-red-100 text-xs leading-snug">
                  {errorMsg}
                </div>
              )}

              {isLoading ? (
                <div className="rounded-3xl bg-zinc-900/60 border border-white/10 py-14 flex flex-col items-center justify-center gap-3">
                  <div className="w-7 h-7 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-zinc-400 font-semibold">Loading live server rankings...</p>
                </div>
              ) : rankedRows.length === 0 ? (
                <div className="rounded-3xl bg-zinc-900/60 border border-white/10 py-14 px-6 text-center space-y-1.5">
                  <p className="text-sm font-bold text-zinc-200">No entries yet</p>
                  <p className="text-xs text-zinc-500">
                    {category === 'albums'
                      ? 'Release an album, EP, or mixtape to appear here.'
                      : category === 'songs'
                      ? 'Release songs to compete for the most streamed track.'
                      : category === 'musicVideo'
                      ? 'Upload a music video on YouTube to compete here.'
                      : 'Keep playing to climb the leaderboard!'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {rankedRows.map((row, idx) => {
                    const rank = idx + 1;
                    const rankStyle =
                      rank === 1
                        ? 'text-amber-300 bg-amber-500/15 border-amber-400/40'
                        : rank === 2
                        ? 'text-zinc-200 bg-zinc-400/15 border-zinc-300/35'
                        : rank === 3
                        ? 'text-orange-300 bg-orange-500/15 border-orange-400/35'
                        : 'text-zinc-400 bg-white/[0.04] border-white/10';

                    return (
                      <div
                        key={row.key}
                        className={`rounded-2xl p-3 flex items-center gap-3 border transition ${
                          row.isMe
                            ? 'bg-indigo-500/[0.14] border-indigo-400/45 shadow-lg shadow-indigo-950/30'
                            : 'bg-zinc-900/65 border-white/[0.08]'
                        }`}
                      >
                        {/* Rank */}
                        <div
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-black tabular-nums shrink-0 ${rankStyle}`}
                        >
                          {rank}
                        </div>

                        {/* Avatar */}
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-zinc-800 border border-white/10 flex items-center justify-center shrink-0">
                          {row.avatarUrl ? (
                            <img
                              src={row.avatarUrl}
                              alt={row.artistName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-black text-zinc-300">
                              {getInitials(row.artistName)}
                            </span>
                          )}
                        </div>

                        {/* Label */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-[13px] font-bold text-white truncate leading-snug">
                              {row.primaryText}
                            </p>
                            {row.isMe && isChallengeMode && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-500 text-[8px] font-black uppercase tracking-wider text-white shrink-0">
                                You
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-400 truncate leading-snug mt-0.5">
                            {row.secondaryText}
                          </p>
                        </div>

                        {/* Stat Value */}
                        <div className="text-right shrink-0 pl-1">
                          <p className="text-sm font-black font-mono text-white tabular-nums">
                            {row.valueDisplay}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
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
  return raw || 'Unable to load server stats right now.';
}

export default ChallengeStatsApp;
