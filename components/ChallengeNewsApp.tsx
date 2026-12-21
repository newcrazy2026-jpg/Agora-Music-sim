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
  { id: 'all', label: 'Top Stories' },
  { id: 'overtake', label: 'Overtakes' },
  { id: 'milestone', label: 'Milestones' },
  { id: 'chart', label: 'Charts' },
];

function getTagStyle(tag: ChallengeNewsTag): {
  badge: string;
  kicker: string;
  accentBar: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  if (tag === 'OVERTAKE') {
    return {
      badge: 'bg-red-600 text-white',
      kicker: 'text-red-700',
      accentBar: 'bg-red-600',
      icon: Zap,
    };
  }
  if (tag === 'RECORD') {
    return {
      badge: 'bg-amber-500 text-zinc-950',
      kicker: 'text-amber-700',
      accentBar: 'bg-amber-500',
      icon: Trophy,
    };
  }
  if (tag === 'CHART DEBUT') {
    return {
      badge: 'bg-rose-600 text-white',
      kicker: 'text-rose-700',
      accentBar: 'bg-rose-600',
      icon: Flame,
    };
  }
  return {
    badge: 'bg-emerald-600 text-white',
    kicker: 'text-emerald-700',
    accentBar: 'bg-emerald-600',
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
  size: 'card' | 'lead';
}> = ({ url, alt, artistName, shape, size }) => {
  const dim =
    size === 'lead'
      ? shape === 'video'
        ? 'w-full aspect-video rounded-xl'
        : shape === 'artist'
        ? 'w-20 h-20 rounded-full'
        : 'w-20 h-20 rounded-xl'
      : shape === 'video'
      ? 'w-full aspect-video rounded-xl'
      : shape === 'artist'
      ? 'w-[72px] h-[72px] rounded-full'
      : 'w-[72px] h-[72px] rounded-xl';

  const FallbackIcon = shape === 'album' ? Disc3 : shape === 'song' ? Music : shape === 'video' ? Play : null;

  return (
    <div
      className={`${dim} overflow-hidden bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0 relative`}
    >
      {url ? (
        <img src={url} alt={alt} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
      ) : FallbackIcon ? (
        <FallbackIcon className={size === 'lead' ? 'w-7 h-7 text-zinc-400' : 'w-5 h-5 text-zinc-400'} />
      ) : (
        <span className={size === 'lead' ? 'text-xl font-black text-zinc-500' : 'text-sm font-black text-zinc-500'}>
          {getInitials(artistName)}
        </span>
      )}
      {shape === 'video' && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent flex items-center justify-center">
          <span className="w-11 h-11 rounded-full bg-red-600 text-white shadow-lg flex items-center justify-center border-2 border-white">
            <Play className="w-4 h-4 fill-white ml-0.5" />
          </span>
        </div>
      )}
    </div>
  );
};

const VsMatchupBox: React.FC<{ item: ChallengeNewsItem; lead?: boolean }> = ({ item, lead = false }) => {
  const isArtist = item.mediaShape === 'artist';
  const isVideo = item.mediaShape === 'video';
  const mediaCls = isVideo
    ? lead
      ? 'w-[126px] aspect-video rounded-lg'
      : 'w-[106px] aspect-video rounded-lg'
    : isArtist
    ? lead
      ? 'w-14 h-14 rounded-full'
      : 'w-11 h-11 rounded-full'
    : lead
    ? 'w-14 h-14 rounded-xl'
    : 'w-11 h-11 rounded-lg';

  return (
    <div className="rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2.5 flex items-center justify-between gap-2">
      {/* Winner */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <div className={`${mediaCls} overflow-hidden bg-white border-2 border-red-600 shadow-sm shrink-0 flex items-center justify-center`}>
          {item.mediaUrl ? (
            <img src={item.mediaUrl} alt={item.artistName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          ) : (
            <span className="text-[11px] font-black text-zinc-700">{getInitials(item.artistName)}</span>
          )}
        </div>
        {!isVideo && (
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-zinc-950 truncate">{item.artistName}</p>
            {item.primaryValue && (
              <p className="text-[11px] font-mono font-black text-red-700 tabular-nums truncate">
                {item.primaryValue}
              </p>
            )}
          </div>
        )}
      </div>

      <span className="shrink-0 px-2 py-0.5 rounded bg-zinc-950 text-white text-[9px] font-black tracking-widest uppercase">
        VS
      </span>

      {/* Passed */}
      <div className="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
        {!isVideo && (
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-zinc-600 truncate">{item.otherArtistName || 'Rival'}</p>
            {item.secondaryValue && (
              <p className="text-[11px] font-mono font-semibold text-zinc-500 tabular-nums truncate">
                {item.secondaryValue}
              </p>
            )}
          </div>
        )}
        <div className={`${mediaCls} overflow-hidden bg-white border border-zinc-300 opacity-85 shrink-0 flex items-center justify-center`}>
          {item.secondaryMediaUrl ? (
            <img src={item.secondaryMediaUrl} alt={item.otherArtistName || 'Rival'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          ) : (
            <span className="text-[11px] font-black text-zinc-400">{getInitials(item.otherArtistName || '?')}</span>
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

  const leadStory = useMemo(() => {
    if (filter !== 'all' || items.length === 0) return null;
    const recentPool = items.slice(0, 12);
    return (
      recentPool.find((it) => it.category === 'overtake') ||
      recentPool.find((it) => (Number(it.priority) || 0) >= 5) ||
      recentPool[0] ||
      null
    );
  }, [items, filter]);

  const feedItems = useMemo(() => {
    const base = filter === 'all' ? items : items.filter((it) => it.category === filter);
    if (leadStory && filter === 'all') {
      return base.filter((it) => it.id !== leadStory.id);
    }
    return base;
  }, [items, filter, leadStory]);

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
    <div className="h-full w-full bg-[#EFEFEF] text-zinc-950 flex flex-col overflow-hidden">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-white flex flex-col relative overflow-hidden border-x border-zinc-200 shadow-sm">
        {/* Top Breaking Red Bar */}
        <div className="h-1 w-full bg-red-600 shrink-0" />

        {/* Classic Editorial Masthead */}
        <header className="shrink-0 bg-white border-b border-zinc-200">
          <div className="px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[36px] px-2.5 -ml-1 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center gap-1 text-zinc-900 text-xs font-bold transition cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="text-center min-w-0">
              <div className="flex items-center justify-center gap-1.5">
                <span className="relative flex h-2 w-2 shrink-0">
                  {isChallengeMode && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                  )}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${isChallengeMode ? 'bg-red-600' : 'bg-zinc-400'}`} />
                </span>
                <h1 className="text-[20px] font-black tracking-tight text-zinc-950 leading-none font-['Playfair_Display',Georgia,serif]">
                  Server Wire
                </h1>
              </div>
              {isChallengeMode && (
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500 mt-0.5 truncate">
                  {serverName} · #{serverCode}
                </p>
              )}
            </div>

            {isChallengeMode ? (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || !authUserUid}
                className="min-h-[36px] w-[36px] rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-800 transition cursor-pointer disabled:opacity-50 shrink-0"
                title="Refresh Headlines"
                aria-label="Refresh Headlines"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-red-600' : ''}`} />
              </button>
            ) : (
              <div className="w-[36px] shrink-0" />
            )}
          </div>

          {/* Crisp Editorial Section Tabs */}
          {isChallengeMode && (
            <nav className="px-3.5 flex items-center gap-4 overflow-x-auto no-scrollbar border-t border-zinc-100">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                const cnt = counts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`relative py-2.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
                      active ? 'text-zinc-950' : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded-full ${
                        active ? 'bg-zinc-950 text-white' : 'bg-zinc-100 text-zinc-500'
                      }`}
                    >
                      {cnt}
                    </span>
                    {active && <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-red-600 rounded-t" />}
                  </button>
                );
              })}
            </nav>
          )}
        </header>

        {/* Bright White Editorial Feed */}
        <div className="flex-1 overflow-y-auto bg-white">
          {!isChallengeMode ? (
            <div className="m-4 rounded-2xl bg-zinc-50 border border-zinc-200 p-7 text-center space-y-3 mt-10">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-red-600 text-white flex items-center justify-center shadow-sm">
                <Newspaper className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-black text-zinc-950 font-['Playfair_Display',Georgia,serif]">
                Challenge Mode Only
              </h2>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Join or create a <strong className="text-zinc-950">Challenge Mode</strong> server to read live breaking news about player overtakes, chart debuts, rivalries, and career milestones.
              </p>
            </div>
          ) : authReady && !authUserUid ? (
            <div className="m-4 rounded-2xl bg-zinc-50 border border-zinc-200 p-6 text-center space-y-4 mt-8">
              <h2 className="text-base font-black text-zinc-950">Sign in to read Server Wire</h2>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Sign in with the Google account linked to server #{serverCode}.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full min-h-[46px] rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold text-sm transition cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              {errorMsg && (
                <div className="m-3.5 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Subtle Dateline Strip */}
              <div className="px-4 py-2 bg-[#F8F8F9] border-b border-zinc-200 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-red-600">
                  Live Edition
                </span>
                <span className="text-[10px] font-semibold text-zinc-500">
                  {items.length} {items.length === 1 ? 'report' : 'reports'}
                </span>
              </div>

              {isLoading ? (
                <div className="py-20 flex flex-col items-center gap-3">
                  <div className="w-7 h-7 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs text-zinc-500 font-semibold">Updating the front page...</p>
                </div>
              ) : items.length === 0 ? (
                <div className="m-4 rounded-2xl bg-zinc-50 border border-zinc-200 py-14 px-6 text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-zinc-950 text-white flex items-center justify-center mb-1">
                    <Newspaper className="w-6 h-6" />
                  </div>
                  <p className="text-base font-black text-zinc-950 font-['Playfair_Display',Georgia,serif]">
                    Quiet on the Wire
                  </p>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    Every time a player passes another artist, hits a major milestone, or debuts on the Hot 100, a story breaks right here.
                  </p>
                </div>
              ) : (
                <>
                  {/* LEAD BREAKING STORY */}
                  {leadStory && (() => {
                    const style = getTagStyle(leadStory.tag);
                    const TagIcon = style.icon;
                    const isOvertake = leadStory.category === 'overtake' && Boolean(leadStory.otherArtistName);
                    return (
                      <article className="px-4 pt-4 pb-5 border-b-4 border-zinc-100 bg-white space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase tracking-widest">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            <span>Breaking</span>
                          </span>
                          <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider ${style.kicker}`}>
                            <TagIcon className="w-3 h-3" />
                            <span>{leadStory.tag}</span>
                          </span>
                        </div>

                        {isOvertake ? (
                          <VsMatchupBox item={leadStory} lead />
                        ) : leadStory.mediaShape === 'video' ? (
                          <NewsArtwork
                            url={leadStory.mediaUrl}
                            alt={leadStory.headline}
                            artistName={leadStory.artistName}
                            shape="video"
                            size="lead"
                          />
                        ) : (
                          <div className="flex items-center gap-3.5 pt-0.5">
                            <NewsArtwork
                              url={leadStory.mediaUrl}
                              alt={leadStory.headline}
                              artistName={leadStory.artistName}
                              shape={leadStory.mediaShape}
                              size="lead"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500 truncate">
                                {leadStory.artistName}
                              </p>
                              {leadStory.primaryValue && (
                                <p className="text-[30px] font-black font-mono text-zinc-950 leading-none tabular-nums mt-1">
                                  {leadStory.primaryValue}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <h2 className="text-[22px] font-black text-zinc-950 leading-[1.18] tracking-tight font-['Playfair_Display',Georgia,serif]">
                            {leadStory.headline}
                          </h2>
                          <p className="text-[13px] text-zinc-600 leading-relaxed">
                            {leadStory.subtext}
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500 pt-2 border-t border-zinc-200">
                          <span className="font-bold text-zinc-800">{leadStory.careerDate}</span>
                          <span className="tabular-nums">{formatTimeAgo(leadStory.createdAtMs)}</span>
                        </div>
                      </article>
                    );
                  })()}

                  {/* Section Subheader */}
                  {feedItems.length > 0 && (
                    <div className="px-4 pt-4 pb-1 flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-900">
                        {filter === 'all' ? 'Latest Headlines' : FILTER_TABS.find((t) => t.id === filter)?.label}
                      </span>
                      <div className="h-px flex-1 bg-zinc-200" />
                    </div>
                  )}

                  {/* Feed List */}
                  {feedItems.length === 0 ? (
                    <div className="py-14 px-6 text-center text-xs text-zinc-500 font-semibold">
                      No stories in this section yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-200 pb-10">
                      {feedItems.map((item) => {
                        const style = getTagStyle(item.tag);
                        const TagIcon = style.icon;
                        const isOvertake = item.category === 'overtake' && Boolean(item.otherArtistName);
                        return (
                          <article key={item.id} className="px-4 py-4 bg-white space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${style.badge}`}
                              >
                                <TagIcon className="w-2.5 h-2.5" />
                                <span>{item.tag}</span>
                              </span>
                              <span className="text-[11px] font-medium text-zinc-500 tabular-nums shrink-0">
                                {formatTimeAgo(item.createdAtMs)}
                              </span>
                            </div>

                            {isOvertake ? (
                              <div className="space-y-2.5">
                                <VsMatchupBox item={item} />
                                {item.mediaShape === 'video' && item.primaryValue && item.secondaryValue && (
                                  <p className="text-[11px] font-mono font-bold text-red-700 text-center tabular-nums">
                                    {item.primaryValue}{' '}
                                    <span className="text-zinc-400 font-sans font-semibold">vs</span>{' '}
                                    <span className="text-zinc-600">{item.secondaryValue}</span>
                                  </p>
                                )}
                                <div>
                                  <h3 className="text-[16px] font-black text-zinc-950 leading-snug font-['Playfair_Display',Georgia,serif]">
                                    {item.headline}
                                  </h3>
                                  <p className="text-[12px] text-zinc-600 leading-relaxed mt-1">
                                    {item.subtext}
                                  </p>
                                </div>
                              </div>
                            ) : item.mediaShape === 'video' ? (
                              <div className="space-y-2.5">
                                <NewsArtwork
                                  url={item.mediaUrl}
                                  alt={item.headline}
                                  artistName={item.artistName}
                                  shape="video"
                                  size="card"
                                />
                                <div>
                                  <h3 className="text-[16px] font-black text-zinc-950 leading-snug font-['Playfair_Display',Georgia,serif]">
                                    {item.headline}
                                  </h3>
                                  <p className="text-[12px] text-zinc-600 leading-relaxed mt-1">
                                    {item.subtext}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <h3 className="text-[15px] font-black text-zinc-950 leading-snug font-['Playfair_Display',Georgia,serif]">
                                    {item.headline}
                                  </h3>
                                  <p className="text-[12px] text-zinc-600 leading-snug mt-1">
                                    {item.subtext}
                                  </p>
                                </div>
                                <NewsArtwork
                                  url={item.mediaUrl}
                                  alt={item.headline}
                                  artistName={item.artistName}
                                  shape={item.mediaShape}
                                  size="card"
                                />
                              </div>
                            )}

                            <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-500 pt-0.5">
                              <span className="truncate font-bold text-zinc-700">{item.artistName}</span>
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
