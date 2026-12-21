import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  RefreshCw,
  Newspaper,
  Flame,
  Trophy,
  Zap,
  Play,
  Disc3,
  Music,
  TrendingUp,
} from 'lucide-react';
import {
  ArtistProfile,
  ChallengeNewsCategory,
  ChallengeNewsItem,
  ChallengeNewsMediaShape,
  ChallengeNewsTag,
} from '../types';
import {
  fetchChallengeNewsOnce,
  fetchChallengeServerMeta,
  markNewsRead,
  subscribeToChallengeNews,
  syncChallengePlayerStats,
} from '../src/services/challengeService';
import { auth, onAuthStateChanged, signInWithGoogle } from '../src/services/firebaseService';

type NewsFilter = 'all' | ChallengeNewsCategory;

interface ChallengeNewsAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

const FILTER_TABS: { id: NewsFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'overtake', label: 'Overtakes' },
  { id: 'milestone', label: 'Milestones' },
  { id: 'chart', label: 'Charts' },
];

function getTagStyle(tag: ChallengeNewsTag): { pill: string; bar: string; icon: React.ComponentType<{ className?: string }> } {
  if (tag === 'OVERTAKE') {
    return {
      pill: 'bg-red-500/20 text-red-200 border-red-400/50',
      bar: 'from-red-600/35 via-rose-600/10 to-transparent',
      icon: Zap,
    };
  }
  if (tag === 'RECORD') {
    return {
      pill: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
      bar: 'from-amber-500/35 via-yellow-600/10 to-transparent',
      icon: Trophy,
    };
  }
  if (tag === 'CHART DEBUT') {
    return {
      pill: 'bg-pink-500/20 text-pink-200 border-pink-400/50',
      bar: 'from-pink-600/35 via-fuchsia-600/10 to-transparent',
      icon: Flame,
    };
  }
  return {
    pill: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    bar: 'from-emerald-600/35 via-teal-600/10 to-transparent',
    icon: TrendingUp,
  };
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

function formatTimeAgo(ms: number): string {
  const diff = Math.max(0, Date.now() - (Number(ms) || 0));
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const NewsArtwork: React.FC<{
  url: string | null | undefined;
  alt: string;
  artistName: string;
  shape: ChallengeNewsMediaShape;
  size: 'sm' | 'md' | 'hero';
}> = ({ url, alt, artistName, shape, size }) => {
  const dim =
    size === 'hero'
      ? shape === 'video'
        ? 'w-full aspect-video rounded-2xl'
        : shape === 'artist'
        ? 'w-20 h-20 rounded-full'
        : 'w-20 h-20 rounded-2xl'
      : size === 'md'
      ? shape === 'video'
        ? 'w-full aspect-video rounded-2xl'
        : shape === 'artist'
        ? 'w-14 h-14 rounded-full'
        : 'w-14 h-14 rounded-xl'
      : shape === 'video'
      ? 'w-24 aspect-video rounded-xl'
      : shape === 'artist'
      ? 'w-12 h-12 rounded-full'
      : 'w-12 h-12 rounded-xl';

  const FallbackIcon = shape === 'album' ? Disc3 : shape === 'song' ? Music : shape === 'video' ? Play : null;

  return (
    <div
      className={`${dim} overflow-hidden bg-zinc-900 border border-white/15 flex items-center justify-center shrink-0 relative shadow-xl`}
    >
      {url ? (
        <img src={url} alt={alt} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
      ) : FallbackIcon ? (
        <FallbackIcon className={size === 'hero' ? 'w-7 h-7 text-white/35' : 'w-4 h-4 text-white/35'} />
      ) : (
        <span className={size === 'hero' ? 'text-xl font-black text-zinc-200' : 'text-xs font-black text-zinc-300'}>
          {getInitials(artistName)}
        </span>
      )}
      {shape === 'video' && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent flex items-center justify-center">
          <span
            className={`${
              size === 'sm' ? 'w-7 h-7' : 'w-11 h-11'
            } rounded-full bg-red-600/90 border border-white/30 flex items-center justify-center shadow-xl`}
          >
            <Play className={`${size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} text-white fill-white ml-0.5`} />
          </span>
        </div>
      )}
    </div>
  );
};

const VsSplitGraphic: React.FC<{ item: ChallengeNewsItem; hero?: boolean }> = ({ item, hero = false }) => {
  const isArtist = item.mediaShape === 'artist';
  const isVideo = item.mediaShape === 'video';
  const sizeClass = isVideo
    ? hero
      ? 'w-[122px] aspect-video rounded-xl'
      : 'w-[104px] aspect-video rounded-xl'
    : isArtist
    ? hero
      ? 'w-16 h-16 rounded-full'
      : 'w-12 h-12 rounded-full'
    : hero
    ? 'w-16 h-16 rounded-2xl'
    : 'w-12 h-12 rounded-xl';

  return (
    <div className="rounded-2xl bg-black/40 border border-white/[0.09] px-3 py-2.5 flex items-center justify-between gap-2">
      {/* New #1 */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <div className={`${sizeClass} overflow-hidden bg-zinc-900 border-2 border-red-400/70 shadow-lg shrink-0 flex items-center justify-center`}>
          {item.mediaUrl ? (
            <img src={item.mediaUrl} alt={item.artistName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          ) : (
            <span className="text-xs font-black text-white">{getInitials(item.artistName)}</span>
          )}
        </div>
        {!isVideo && (
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-white truncate">{item.artistName}</p>
            {item.primaryValue && (
              <p className="text-[11px] font-mono font-black text-emerald-300 tabular-nums truncate">
                {item.primaryValue}
              </p>
            )}
          </div>
        )}
      </div>

      {/* VS Badge */}
      <div className="shrink-0 px-2 py-1 rounded-full bg-gradient-to-tr from-red-600 to-rose-500 border border-white/25 text-[9px] font-black tracking-widest text-white shadow-lg">
        VS
      </div>

      {/* Previous #1 */}
      <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
        {!isVideo && (
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-zinc-300 truncate">{item.otherArtistName || 'Prev #1'}</p>
            {item.secondaryValue && (
              <p className="text-[11px] font-mono font-bold text-zinc-400 tabular-nums truncate">
                {item.secondaryValue}
              </p>
            )}
          </div>
        )}
        <div className={`${sizeClass} overflow-hidden bg-zinc-900 border border-white/20 opacity-85 shrink-0 flex items-center justify-center`}>
          {item.secondaryMediaUrl ? (
            <img src={item.secondaryMediaUrl} alt={item.otherArtistName || 'Previous #1'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          ) : (
            <span className="text-xs font-black text-zinc-400">{getInitials(item.otherArtistName || '?')}</span>
          )}
        </div>
      </div>
    </div>
  );
};

const ChallengeNewsApp: React.FC<ChallengeNewsAppProps> = ({ artist, onBack }) => {
  const serverCode = artist.challengeServer?.code || '';
  const isChallengeMode = Boolean(serverCode);

  const [filter, setFilter] = useState<NewsFilter>('all');
  const [authUserUid, setAuthUserUid] = useState<string | null>(() => auth?.currentUser?.uid || null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [items, setItems] = useState<ChallengeNewsItem[]>([]);
  const [serverName, setServerName] = useState<string>(
    artist.challengeServer?.serverName || (serverCode ? `Server #${serverCode}` : '')
  );
  const [isLoading, setIsLoading] = useState<boolean>(isChallengeMode);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    markNewsRead(serverCode, Date.now());

    // Push latest snapshot once so milestones/debuts evaluate for the current artist right away
    syncChallengePlayerStats(authUserUid, artist, { force: true }).catch(() => {});

    fetchChallengeServerMeta(serverCode)
      .then((meta) => {
        if (active && meta?.serverName) setServerName(meta.serverName);
      })
      .catch(() => {});

    const unsub = subscribeToChallengeNews(
      serverCode,
      (list) => {
        if (!active) return;
        setItems(list);
        setIsLoading(false);
        const newest = list.reduce((m, it) => Math.max(m, Number(it.createdAtMs) || 0), 0);
        if (newest > 0) markNewsRead(serverCode, newest);
      },
      (err) => {
        if (!active) return;
        setIsLoading(false);
        setErrorMsg(parseErrorMessage(err));
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, [isChallengeMode, serverCode, authReady, authUserUid]);

  const counts = useMemo(() => {
    const c = { all: items.length, overtake: 0, milestone: 0, chart: 0 };
    for (const it of items) {
      if (it.category === 'overtake') c.overtake++;
      else if (it.category === 'milestone') c.milestone++;
      else if (it.category === 'chart') c.chart++;
    }
    return c;
  }, [items]);

  // Breaking News hero: biggest recent overtake or priority 5 record/milestone
  const breakingHero = useMemo(() => {
    if (filter !== 'all' || items.length === 0) return null;
    const recentPool = items.slice(0, 12);
    return (
      recentPool.find((it) => it.category === 'overtake') ||
      recentPool.find((it) => (Number(it.priority) || 0) >= 5) ||
      recentPool[0] ||
      null
    );
  }, [items, filter]);

  const visibleItems = useMemo(() => {
    const base = filter === 'all' ? items : items.filter((it) => it.category === filter);
    if (breakingHero && filter === 'all') {
      return base.filter((it) => it.id !== breakingHero.id);
    }
    return base;
  }, [items, filter, breakingHero]);

  const handleRefresh = async () => {
    if (!isChallengeMode || !authUserUid || isRefreshing) return;
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      await syncChallengePlayerStats(authUserUid, artist, { force: true });
      const fresh = await fetchChallengeNewsOnce(serverCode);
      setItems(fresh);
      const newest = fresh.reduce((m, it) => Math.max(m, Number(it.createdAtMs) || 0), 0);
      if (newest > 0) markNewsRead(serverCode, newest);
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
    <div className="h-full w-full bg-[#050508] text-white flex flex-col overflow-hidden">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-[#07070c] flex flex-col relative overflow-hidden border-x border-white/[0.08]">
        {/* Atmospheric glow */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[280px] rounded-full blur-[95px] opacity-55"
          style={{
            background:
              'radial-gradient(circle, rgba(239,68,68,0.42) 0%, rgba(217,70,239,0.16) 45%, rgba(0,0,0,0) 75%)',
          }}
        />

        {/* Header */}
        <header className="relative z-20 shrink-0 px-3 pt-3 pb-3 bg-black/55 backdrop-blur-2xl border-b border-white/[0.1] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] px-2.5 -ml-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center gap-1 text-white text-xs font-semibold transition cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0">
                {isChallengeMode && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isChallengeMode ? 'bg-red-500' : 'bg-zinc-500'}`} />
              </span>
              <h1 className="text-base font-black tracking-tight text-white uppercase italic truncate">
                Server Wire
              </h1>
            </div>

            {isChallengeMode ? (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || !authUserUid}
                className="min-h-[38px] w-[38px] rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-zinc-200 transition cursor-pointer disabled:opacity-50 shrink-0"
                title="Refresh Wire"
                aria-label="Refresh Wire"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-red-400' : ''}`} />
              </button>
            ) : (
              <div className="w-[38px] shrink-0" />
            )}
          </div>

          {/* Filter Pills */}
          {isChallengeMode && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                const cnt = counts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`min-h-[34px] px-3 rounded-full text-[11px] font-extrabold tracking-wide whitespace-nowrap transition-all flex items-center gap-1.5 border cursor-pointer shrink-0 ${
                      active
                        ? 'bg-white text-black border-white shadow-md'
                        : 'bg-white/[0.06] text-zinc-300 border-white/10 hover:bg-white/[0.11]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        active ? 'text-black/60' : 'text-zinc-500'
                      }`}
                    >
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Feed Body */}
        <div className="relative z-10 flex-1 overflow-y-auto px-3.5 pt-4 pb-8 space-y-3.5">
          {!isChallengeMode ? (
            <div className="rounded-3xl bg-zinc-900/80 border border-white/10 p-6 text-center space-y-3 mt-6">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-red-500 to-rose-700 flex items-center justify-center shadow-lg">
                <Newspaper className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-base font-black text-white">Challenge Mode Only</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Start a new career in <strong className="text-white">Challenge Mode</strong> to unlock live breaking news, #1 overtakes, and major chart records with real players.
              </p>
            </div>
          ) : authReady && !authUserUid ? (
            <div className="rounded-3xl bg-zinc-900/80 border border-white/10 p-6 text-center space-y-4 mt-4">
              <h2 className="text-base font-bold text-white">Sign in to read Server Wire</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sign in with the Google account linked to server #{serverCode}.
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
              {errorMsg && (
                <div className="px-3.5 py-3 rounded-2xl bg-red-950/70 border border-red-500/40 text-red-100 text-xs">
                  {errorMsg}
                </div>
              )}

              {/* Server Strip */}
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 truncate">
                  {serverName}
                </span>
                <span className="text-[10px] font-mono font-bold text-red-300 shrink-0">
                  #{serverCode} · Live Feed
                </span>
              </div>

              {isLoading ? (
                <div className="rounded-3xl bg-white/[0.04] border border-white/10 py-16 flex flex-col items-center gap-3">
                  <div className="w-7 h-7 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-zinc-400 font-semibold">Loading breaking stories...</p>
                </div>
              ) : items.length === 0 ? (
                <div className="rounded-3xl bg-white/[0.04] border border-white/10 py-14 px-6 text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-tr from-red-500/80 to-rose-700/80 flex items-center justify-center mb-1">
                    <Newspaper className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-sm font-black text-white">No Headlines Yet</p>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Server Wire only reports real big moments — #1 overtakes, 50M–1B+ milestones, first Hot 100 entries, and server records.
                  </p>
                </div>
              ) : (
                <>
                  {/* BREAKING NEWS HERO BANNER */}
                  {breakingHero && (() => {
                    const style = getTagStyle(breakingHero.tag);
                    const TagIcon = style.icon;
                    return (
                      <article className="relative rounded-3xl overflow-hidden border border-white/20 bg-zinc-950 shadow-2xl">
                        {breakingHero.mediaUrl && (
                          <img
                            src={breakingHero.mediaUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover opacity-28 blur-2xl scale-125 pointer-events-none"
                          />
                        )}
                        <div className={`absolute inset-0 bg-gradient-to-br ${style.bar} pointer-events-none`} />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/35 pointer-events-none" />

                        <div className="relative z-10 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 text-white text-[9px] font-black uppercase tracking-widest shadow-lg">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                              <span>Breaking News</span>
                            </span>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wider ${style.pill}`}>
                              <TagIcon className="w-2.5 h-2.5" />
                              <span>{breakingHero.tag}</span>
                            </span>
                          </div>

                          {breakingHero.category === 'overtake' && breakingHero.otherArtistName ? (
                            <VsSplitGraphic item={breakingHero} hero />
                          ) : breakingHero.mediaShape === 'video' ? (
                            <NewsArtwork
                              url={breakingHero.mediaUrl}
                              alt={breakingHero.headline}
                              artistName={breakingHero.artistName}
                              shape="video"
                              size="hero"
                            />
                          ) : (
                            <div className="flex items-center gap-3.5">
                              <NewsArtwork
                                url={breakingHero.mediaUrl}
                                alt={breakingHero.headline}
                                artistName={breakingHero.artistName}
                                shape={breakingHero.mediaShape}
                                size="hero"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-white/70 truncate">
                                  {breakingHero.artistName}
                                </p>
                                {breakingHero.primaryValue && (
                                  <p className="text-3xl font-black font-mono text-white leading-none tabular-nums mt-1">
                                    {breakingHero.primaryValue}
                                  </p>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="space-y-1">
                            <h2 className="text-lg font-black text-white leading-snug tracking-tight">
                              {breakingHero.headline}
                            </h2>
                            <p className="text-xs text-zinc-300 leading-relaxed">
                              {breakingHero.subtext}
                            </p>
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-400 pt-1 border-t border-white/10">
                            <span>{breakingHero.careerDate}</span>
                            <span>{formatTimeAgo(breakingHero.createdAtMs)}</span>
                          </div>
                        </div>
                      </article>
                    );
                  })()}

                  {/* Story Cards */}
                  {visibleItems.length === 0 ? (
                    <div className="rounded-3xl bg-white/[0.04] border border-white/10 py-10 px-4 text-center text-xs text-zinc-400 font-semibold">
                      No stories in this category yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleItems.map((item) => {
                        const style = getTagStyle(item.tag);
                        const TagIcon = style.icon;
                        const isOvertake = item.category === 'overtake' && Boolean(item.otherArtistName);
                        return (
                          <article
                            key={item.id}
                            className={`rounded-3xl p-3.5 bg-gradient-to-br ${style.bar} bg-zinc-900/75 backdrop-blur-xl border border-white/[0.1] shadow-xl space-y-2.5`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wider ${style.pill}`}
                              >
                                <TagIcon className="w-2.5 h-2.5" />
                                <span>{item.tag}</span>
                              </span>
                              <span className="text-[10px] font-semibold text-zinc-400 tabular-nums shrink-0">
                                {formatTimeAgo(item.createdAtMs)}
                              </span>
                            </div>

                            {isOvertake ? (
                              <>
                                <VsSplitGraphic item={item} />
                                {item.mediaShape === 'video' && item.primaryValue && item.secondaryValue && (
                                  <p className="text-[11px] font-mono font-black text-emerald-300 text-center tabular-nums">
                                    {item.primaryValue} <span className="text-zinc-500 font-sans">vs</span>{' '}
                                    <span className="text-zinc-300">{item.secondaryValue}</span>
                                  </p>
                                )}
                                <div>
                                  <h3 className="text-[14px] font-extrabold text-white leading-snug">
                                    {item.headline}
                                  </h3>
                                  <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">
                                    {item.subtext}
                                  </p>
                                </div>
                              </>
                            ) : item.mediaShape === 'video' ? (
                              <div className="space-y-2.5">
                                <NewsArtwork
                                  url={item.mediaUrl}
                                  alt={item.headline}
                                  artistName={item.artistName}
                                  shape="video"
                                  size="md"
                                />
                                <div>
                                  <h3 className="text-[14px] font-extrabold text-white leading-snug">
                                    {item.headline}
                                  </h3>
                                  <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">
                                    {item.subtext}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start gap-3">
                                <NewsArtwork
                                  url={item.mediaUrl}
                                  alt={item.headline}
                                  artistName={item.artistName}
                                  shape={item.mediaShape}
                                  size="md"
                                />
                                <div className="min-w-0 flex-1">
                                  <h3 className="text-[13px] font-extrabold text-white leading-snug">
                                    {item.headline}
                                  </h3>
                                  <p className="text-[11px] text-zinc-400 leading-snug mt-1">
                                    {item.subtext}
                                  </p>
                                </div>
                              </div>
                            )}

                            <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-500 pt-1 border-t border-white/[0.06]">
                              <span className="truncate">{item.artistName}</span>
                              <span className="shrink-0">{item.careerDate}</span>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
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
  return raw || 'Unable to load Server Wire right now.';
}

export default ChallengeNewsApp;
