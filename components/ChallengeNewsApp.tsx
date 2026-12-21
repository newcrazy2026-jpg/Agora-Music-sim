import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  RefreshCw,
  Newspaper,
  Play,
  Disc3,
  Music,
  X,
  ArrowUpRight,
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
type RailMode = 'latest' | 'biggest';

interface ChallengeNewsAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

const SERIF_FONT = "font-['Playfair_Display',Georgia,'Times_New_Roman',serif]";

const FILTER_TABS: { id: NewsFilter; label: string }[] = [
  { id: 'all', label: 'Top Stories' },
  { id: 'overtake', label: 'Overtakes' },
  { id: 'milestone', label: 'Milestones' },
  { id: 'chart', label: 'Charts' },
];

function getTagMeta(tag: ChallengeNewsTag): {
  label: string;
  colorClass: string;
  ruleClass: string;
} {
  if (tag === 'OVERTAKE') {
    return {
      label: 'Overtake',
      colorClass: 'text-[#B81414]',
      ruleClass: 'bg-[#B81414]',
    };
  }
  if (tag === 'RECORD') {
    return {
      label: 'Record',
      colorClass: 'text-[#8A5A00]',
      ruleClass: 'bg-[#8A5A00]',
    };
  }
  if (tag === 'CHART DEBUT') {
    return {
      label: 'Chart Debut',
      colorClass: 'text-[#003891]',
      ruleClass: 'bg-[#003891]',
    };
  }
  return {
    label: 'Milestone',
    colorClass: 'text-[#14532D]',
    ruleClass: 'bg-[#14532D]',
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

function formatCategoryName(cat: ChallengeNewsCategory): string {
  if (cat === 'overtake') return 'Overtakes & Rivalries';
  if (cat === 'chart') return 'Charts';
  return 'Milestones';
}

function getArticleLeadParagraph(item: ChallengeNewsItem, serverName: string): string {
  if (item.category === 'overtake' && item.otherArtistName) {
    const subjectPart = item.subjectTitle ? ` led by "${item.subjectTitle}"` : '';
    const metricsPart =
      item.primaryValue && item.secondaryValue
        ? ` The latest standings place ${item.artistName} at ${item.primaryValue}, moving past ${item.otherArtistName} at ${item.secondaryValue}.`
        : '';
    return `${item.artistName}${subjectPart} has overtaken ${item.otherArtistName} in ${serverName}.${metricsPart} ${item.subtext}`;
  }
  if (item.category === 'chart') {
    const titlePart = item.subjectTitle ? `"${item.subjectTitle}"` : item.artistName;
    const valPart = item.primaryValue ? ` (${item.primaryValue})` : '';
    return `${item.artistName} recorded a notable chart moment in ${serverName} with ${titlePart}${valPart}. ${item.subtext}`;
  }
  const metricPart = item.primaryValue ? ` reaching ${item.primaryValue}` : '';
  const workPart = item.subjectTitle ? ` with "${item.subjectTitle}"` : '';
  return `${item.artistName} reached a verified milestone in ${serverName}${workPart}${metricPart}. ${item.subtext}`;
}

const EditorialMedia: React.FC<{
  url: string | null | undefined;
  alt: string;
  artistName: string;
  shape: ChallengeNewsMediaShape;
  className?: string;
  playSize?: 'sm' | 'lg';
}> = ({ url, alt, artistName, shape, className = '', playSize = 'sm' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  const FallbackIcon =
    shape === 'album' ? Disc3 : shape === 'song' ? Music : shape === 'video' ? Play : null;

  return (
    <div
      className={`overflow-hidden bg-[#F2F2F0] flex items-center justify-center relative shrink-0 ${className}`}
    >
      {url && !failed ? (
        <img
          src={url}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : FallbackIcon ? (
        <FallbackIcon
          className={playSize === 'lg' ? 'w-10 h-10 text-[#999999]' : 'w-6 h-6 text-[#999999]'}
        />
      ) : (
        <span
          className={`${SERIF_FONT} font-bold text-[#767676] ${
            playSize === 'lg' ? 'text-3xl' : 'text-lg'
          }`}
        >
          {getInitials(artistName)}
        </span>
      )}
      {shape === 'video' && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent flex items-center justify-center">
          <span
            className={`${
              playSize === 'lg' ? 'w-14 h-14' : 'w-9 h-9'
            } rounded-full bg-[#181716]/90 text-white flex items-center justify-center border border-white/80`}
          >
            <Play
              className={`${playSize === 'lg' ? 'w-5 h-5' : 'w-3.5 h-3.5'} fill-white ml-0.5`}
            />
          </span>
        </div>
      )}
    </div>
  );
};

const VersusShowcase: React.FC<{ item: ChallengeNewsItem; compact?: boolean }> = ({
  item,
  compact = false,
}) => {
  const isVideo = item.mediaShape === 'video';
  const imgClass = isVideo
    ? compact
      ? 'w-20 sm:w-28 aspect-video'
      : 'w-28 sm:w-44 aspect-video'
    : item.mediaShape === 'artist'
    ? compact
      ? 'w-11 h-11 sm:w-14 sm:h-14 rounded-full'
      : 'w-16 h-16 sm:w-24 sm:h-24 rounded-full'
    : compact
    ? 'w-12 h-12 sm:w-14 sm:h-14'
    : 'w-16 h-16 sm:w-24 sm:h-24';

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 shrink-0">
        <EditorialMedia
          url={item.mediaUrl}
          alt={item.artistName}
          artistName={item.artistName}
          shape={item.mediaShape}
          className={`${imgClass} border border-[#181716]`}
        />
        <span className={`${SERIF_FONT} italic text-[11px] font-bold text-[#767676] px-0.5`}>
          vs
        </span>
        <EditorialMedia
          url={item.secondaryMediaUrl}
          alt={item.otherArtistName || 'Rival'}
          artistName={item.otherArtistName || '?'}
          shape={item.mediaShape}
          className={`${imgClass} opacity-75 grayscale-[25%]`}
        />
      </div>
    );
  }

  return (
    <div className="w-full bg-[#F6F6F5] border-y border-[#E2E2E2] px-4 py-6 sm:px-8 sm:py-8">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
        {/* Leader / Mover */}
        <div className="flex flex-col items-center text-center min-w-0">
          <EditorialMedia
            url={item.mediaUrl}
            alt={item.artistName}
            artistName={item.artistName}
            shape={item.mediaShape}
            className={`${imgClass} border-2 border-[#181716] mb-3`}
            playSize="sm"
          />
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B81414]">
            Ahead
          </p>
          <p className={`${SERIF_FONT} text-[15px] sm:text-[18px] font-bold text-[#181716] leading-tight mt-0.5 max-w-full truncate`}>
            {item.artistName}
          </p>
          {item.primaryValue && (
            <p className="font-mono text-[15px] sm:text-[20px] font-bold text-[#181716] tabular-nums mt-1">
              {item.primaryValue}
            </p>
          )}
        </div>

        {/* Center divider */}
        <div className="flex flex-col items-center justify-center gap-2 h-full">
          <span className="w-px h-8 bg-[#D4D4D4]" />
          <span className={`${SERIF_FONT} italic text-[14px] sm:text-[16px] font-bold text-[#555555]`}>
            vs.
          </span>
          <span className="w-px h-8 bg-[#D4D4D4]" />
        </div>

        {/* Passed / Rival */}
        <div className="flex flex-col items-center text-center min-w-0">
          <EditorialMedia
            url={item.secondaryMediaUrl}
            alt={item.otherArtistName || 'Rival'}
            artistName={item.otherArtistName || '?'}
            shape={item.mediaShape}
            className={`${imgClass} opacity-80 grayscale-[20%] mb-3`}
            playSize="sm"
          />
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#666666]">
            Previous
          </p>
          <p className={`${SERIF_FONT} text-[15px] sm:text-[18px] font-bold text-[#444444] leading-tight mt-0.5 max-w-full truncate`}>
            {item.otherArtistName || 'Rival'}
          </p>
          {item.secondaryValue && (
            <p className="font-mono text-[15px] sm:text-[20px] font-semibold text-[#666666] tabular-nums mt-1">
              {item.secondaryValue}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

const ArticleReader: React.FC<{
  item: ChallengeNewsItem;
  serverName: string;
  serverCode: string;
  related: ChallengeNewsItem[];
  onClose: () => void;
  onSelectArticle: (next: ChallengeNewsItem) => void;
}> = ({ item, serverName, serverCode, related, onClose, onSelectArticle }) => {
  const tag = getTagMeta(item.tag);
  const isOvertake = item.category === 'overtake' && Boolean(item.otherArtistName);
  const leadParagraph = getArticleLeadParagraph(item, serverName);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[130] bg-white overflow-y-auto flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={item.headline}
    >
      {/* Reader Obsidian Masthead */}
      <div className="sticky top-0 z-20 bg-[#181716] text-white border-b border-black">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] flex items-center gap-1.5 text-[13px] font-semibold text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Front Page</span>
          </button>

          <span className={`${SERIF_FONT} text-[22px] sm:text-[26px] font-black tracking-[-0.025em] leading-none whitespace-nowrap shrink-0`}>
            Server Wire
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close article"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <article className="flex-1 w-full max-w-[740px] mx-auto px-4 sm:px-6 pt-8 pb-16">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] mb-3">
          <span className={tag.colorClass}>{tag.label}</span>
          <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
          <span className="text-[#555555]">{formatCategoryName(item.category)}</span>
        </div>

        <h1 className={`${SERIF_FONT} text-[30px] sm:text-[42px] font-bold text-[#181716] leading-[1.1] tracking-[-0.02em] text-balance`}>
          {item.headline}
        </h1>

        <p className="text-[17px] sm:text-[19px] text-[#4A4A4A] leading-[1.5] mt-4">
          {item.subtext}
        </p>

        {/* Forbes-style Byline Rule */}
        <div className="mt-6 py-3.5 border-y border-[#E2E2E2] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#555555]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#181716]">Server Wire Staff</span>
            <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
            <span>{serverName} (#{serverCode})</span>
          </div>
          <div className="flex items-center gap-2 tabular-nums">
            <span>{item.careerDate}</span>
            <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
            <span>{formatTimeAgo(item.createdAtMs)}</span>
          </div>
        </div>

        {/* Visual Showcase */}
        <div className="mt-7">
          {isOvertake ? (
            <VersusShowcase item={item} />
          ) : item.mediaShape === 'video' ? (
            <EditorialMedia
              url={item.mediaUrl}
              alt={item.headline}
              artistName={item.artistName}
              shape="video"
              className="w-full aspect-video"
              playSize="lg"
            />
          ) : (
            <div className="bg-[#F6F6F5] border-y border-[#E2E2E2] p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
              <EditorialMedia
                url={item.mediaUrl}
                alt={item.headline}
                artistName={item.artistName}
                shape={item.mediaShape}
                className={`w-36 h-36 sm:w-44 sm:h-44 ${
                  item.mediaShape === 'artist' ? 'rounded-full' : ''
                }`}
                playSize="lg"
              />
              <div className="text-center sm:text-left min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#666666]">
                  {item.artistName}
                </p>
                {item.subjectTitle && (
                  <p className={`${SERIF_FONT} text-[20px] font-bold text-[#181716] mt-1 leading-snug`}>
                    {item.subjectTitle}
                  </p>
                )}
                {item.primaryValue && (
                  <p className="font-mono text-[32px] sm:text-[40px] font-bold text-[#181716] leading-none tabular-nums mt-3">
                    {item.primaryValue}
                  </p>
                )}
              </div>
            </div>
          )}
          <p className="text-[12px] text-[#767676] italic mt-2">
            Fig. 1 — {item.subjectTitle ? `${item.subjectTitle} · ${item.artistName}` : item.artistName} in {serverName}
          </p>
        </div>

        {/* Editorial Body with Drop Cap */}
        <p className="mt-8 text-[16px] sm:text-[17px] text-[#222222] leading-[1.75] first-letter:text-[52px] first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-[0.82] first-letter:font-['Playfair_Display',Georgia,serif]">
          {leadParagraph}
        </p>

        {/* Key Figures Definition List */}
        <section className="mt-10 pt-4 border-t-2 border-[#181716]">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#181716] mb-3">
            By The Numbers
          </h2>
          <dl className="divide-y divide-[#E5E5E5] border-b border-[#E5E5E5]">
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-[13px] text-[#666666]">Artist</dt>
              <dd className="text-[14px] font-bold text-[#181716] text-right">{item.artistName}</dd>
            </div>
            {item.otherArtistName && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <dt className="text-[13px] text-[#666666]">Surpassed</dt>
                <dd className="text-[14px] font-semibold text-[#444444] text-right">
                  {item.otherArtistName}
                </dd>
              </div>
            )}
            {item.subjectTitle && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <dt className="text-[13px] text-[#666666]">Release</dt>
                <dd className="text-[14px] font-semibold text-[#181716] text-right">
                  {item.subjectTitle}
                </dd>
              </div>
            )}
            {item.primaryValue && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <dt className="text-[13px] text-[#666666]">Recorded Figure</dt>
                <dd className="text-[15px] font-mono font-bold text-[#181716] tabular-nums text-right">
                  {item.primaryValue}
                </dd>
              </div>
            )}
            {item.secondaryValue && (
              <div className="py-3 flex items-baseline justify-between gap-4">
                <dt className="text-[13px] text-[#666666]">Previous Mark</dt>
                <dd className="text-[14px] font-mono font-semibold text-[#666666] tabular-nums text-right">
                  {item.secondaryValue}
                </dd>
              </div>
            )}
            <div className="py-3 flex items-baseline justify-between gap-4">
              <dt className="text-[13px] text-[#666666]">Career Date</dt>
              <dd className="text-[14px] font-semibold text-[#181716] tabular-nums text-right">
                {item.careerDate}
              </dd>
            </div>
          </dl>
        </section>

        {/* Related Stories */}
        {related.length > 0 && (
          <section className="mt-10 pt-4 border-t-2 border-[#181716]">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#181716] mb-2">
              More From Server Wire
            </h2>
            <div className="divide-y divide-[#E5E5E5]">
              {related.map((rel) => {
                const rTag = getTagMeta(rel.tag);
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectArticle(rel)}
                    className="w-full py-4 text-left flex items-start justify-between gap-4 group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className={`text-[10px] font-bold uppercase tracking-[0.14em] ${rTag.colorClass}`}>
                        {rTag.label}
                      </span>
                      <p className={`${SERIF_FONT} text-[17px] font-bold text-[#181716] group-hover:underline decoration-1 underline-offset-2 leading-snug mt-0.5`}>
                        {rel.headline}
                      </p>
                      <p className="text-[12px] text-[#666666] mt-1 tabular-nums">
                        {rel.artistName} · {formatTimeAgo(rel.createdAtMs)}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#999999] group-hover:text-[#181716] shrink-0 mt-1" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <div className="mt-10 pt-6 border-t border-[#E2E2E2] flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 bg-[#181716] hover:bg-[#333333] text-white text-[12px] font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer"
          >
            Back to Front Page
          </button>
        </div>
      </article>
    </div>
  );
};

const ChallengeNewsApp: React.FC<ChallengeNewsAppProps> = ({ artist, onBack }) => {
  const serverCode = artist.challengeServer?.code || '';
  const isChallengeMode = Boolean(serverCode);

  const [filter, setFilter] = useState<NewsFilter>('all');
  const [railMode, setRailMode] = useState<RailMode>('latest');
  const [selectedArticle, setSelectedArticle] = useState<ChallengeNewsItem | null>(null);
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
    const c = { all: items.length, overtake: 0, milestone: 0, chart: 0, records: 0 };
    for (const it of items) {
      if (it.category === 'overtake') c.overtake++;
      else if (it.category === 'milestone') c.milestone++;
      else if (it.category === 'chart') c.chart++;
      if (it.tag === 'RECORD') c.records++;
    }
    return c;
  }, [items]);

  const breakingItem = useMemo(() => {
    return items.find((it) => it.category === 'overtake') || items[0] || null;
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

  const remainingAll = useMemo(() => {
    if (!leadStory) return items;
    return items.filter((it) => it.id !== leadStory.id);
  }, [items, leadStory]);

  const secondaryFeatures = useMemo(() => {
    if (filter !== 'all') return [];
    return remainingAll.slice(0, 2);
  }, [filter, remainingAll]);

  const lowerFeedItems = useMemo(() => {
    if (filter === 'all') {
      return remainingAll.slice(2);
    }
    return items.filter((it) => it.category === filter);
  }, [filter, items, remainingAll]);

  const trendingRailItems = useMemo(() => {
    const pool = items.filter((it) => it.id !== leadStory?.id);
    const source = pool.length >= 3 ? pool : items;
    if (railMode === 'biggest') {
      return [...source]
        .sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0) || (b.createdAtMs - a.createdAtMs))
        .slice(0, 5);
    }
    return source.slice(0, 5);
  }, [items, leadStory, railMode]);

  const relatedForReader = useMemo(() => {
    if (!selectedArticle) return [];
    return items.filter((it) => it.id !== selectedArticle.id).slice(0, 3);
  }, [items, selectedArticle]);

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

  const editionDateLabel = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  return (
    <div className="h-full w-full bg-white text-[#181716] flex flex-col overflow-hidden">
      {/* Top Forbes Obsidian Masthead */}
      <header className="shrink-0 bg-[#181716] text-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] flex items-center gap-1 text-[13px] font-semibold text-white/90 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <h1
            className={`${SERIF_FONT} text-[24px] sm:text-[30px] font-black tracking-[-0.025em] leading-none text-white whitespace-nowrap shrink-0`}
          >
            Server Wire
          </h1>

          {isChallengeMode ? (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing || !authUserUid}
              className="min-h-[40px] px-2 flex items-center gap-1.5 text-[12px] font-semibold text-white/90 hover:text-white transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              title="Refresh Headlines"
              aria-label="Refresh Headlines"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          ) : (
            <div className="w-[56px] shrink-0" />
          )}
        </div>
      </header>

      {/* Forbes White Section Navigation Bar */}
      {isChallengeMode && (
        <nav
          aria-label="News sections"
          className="shrink-0 bg-white border-b border-[#E2E2E2]"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
            <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`relative min-h-[44px] py-3 text-[12px] font-bold tracking-[0.04em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active ? 'text-[#181716]' : 'text-[#666666] hover:text-[#181716]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {active && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#181716]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="hidden md:flex items-center gap-2 text-[11px] font-medium text-[#666666] whitespace-nowrap shrink-0 tabular-nums">
              <span className="font-semibold text-[#181716]">{serverName}</span>
              <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
              <span>#{serverCode}</span>
              <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
              <span>{editionDateLabel}</span>
            </div>
          </div>
        </nav>
      )}

      {/* Scrollable Publication Canvas */}
      <main className="flex-1 overflow-y-auto bg-white">
        {!isChallengeMode ? (
          <div className="max-w-[520px] mx-auto px-6 py-20 text-center">
            <div className="w-12 h-12 mx-auto bg-[#181716] text-white flex items-center justify-center mb-5">
              <Newspaper className="w-6 h-6" />
            </div>
            <h2 className={`${SERIF_FONT} text-[28px] font-bold text-[#181716] leading-tight`}>
              Challenge Mode Only
            </h2>
            <p className="text-[15px] text-[#555555] leading-relaxed mt-3">
              Join or create a <strong className="text-[#181716]">Challenge Mode</strong> server to read live business-style news covering player overtakes, chart breakthroughs, and career milestones.
            </p>
          </div>
        ) : authReady && !authUserUid ? (
          <div className="max-w-[460px] mx-auto px-6 py-20 text-center">
            <h2 className={`${SERIF_FONT} text-[26px] font-bold text-[#181716]`}>
              Sign in to read Server Wire
            </h2>
            <p className="text-[14px] text-[#555555] leading-relaxed mt-2">
              Use the Google account connected to server #{serverCode}.
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="mt-6 w-full min-h-[46px] bg-[#181716] hover:bg-[#333333] text-white text-[13px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            {/* Interactive Breaking Strip */}
            {breakingItem && !isLoading && (
              <div className="bg-[#F6F6F5] border-b border-[#E2E2E2]">
                <button
                  type="button"
                  onClick={() => setSelectedArticle(breakingItem)}
                  className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-3 text-left group cursor-pointer"
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#B81414] whitespace-nowrap shrink-0">
                    {breakingItem.category === 'overtake' ? 'Breaking' : 'Latest'}
                  </span>
                  <span aria-hidden="true" className="text-[#CCCCCC] shrink-0">|</span>
                  <span className="text-[13px] font-semibold text-[#181716] group-hover:underline decoration-1 underline-offset-2 truncate flex-1">
                    {breakingItem.headline}
                  </span>
                  <span className="hidden sm:inline text-[11px] font-medium text-[#666666] whitespace-nowrap shrink-0 tabular-nums">
                    {formatTimeAgo(breakingItem.createdAtMs)}
                  </span>
                </button>
              </div>
            )}

            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              {errorMsg && (
                <div className="mb-6 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] font-medium">
                  {errorMsg}
                </div>
              )}

              {isLoading ? (
                <div className="py-24 flex flex-col items-center gap-3">
                  <div className="w-7 h-7 border-2 border-[#181716] border-t-transparent rounded-full animate-spin" />
                  <p className="text-[13px] text-[#666666] font-medium">Loading latest edition...</p>
                </div>
              ) : items.length === 0 ? (
                <div className="max-w-[520px] mx-auto py-20 text-center">
                  <div className="w-12 h-12 mx-auto bg-[#181716] text-white flex items-center justify-center mb-4">
                    <Newspaper className="w-6 h-6" />
                  </div>
                  <h2 className={`${SERIF_FONT} text-[28px] font-bold text-[#181716]`}>
                    Quiet on the Wire
                  </h2>
                  <p className="text-[14px] text-[#555555] leading-relaxed mt-2">
                    Every time a player passes another artist, hits a milestone, or breaks onto the Hot 100, a full report publishes right here.
                  </p>
                </div>
              ) : (
                <>
                  {/* TOP STORIES: Classic Forbes Asymmetric Front Page */}
                  {filter === 'all' && leadStory && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-[#E2E2E2]">
                      {/* Main Editorial Column */}
                      <div className="lg:col-span-8 min-w-0">
                        <article className="group">
                          <button
                            type="button"
                            onClick={() => setSelectedArticle(leadStory)}
                            className="w-full text-left cursor-pointer block"
                          >
                            {/* Lead Visual */}
                            {(() => {
                              const isOvertake =
                                leadStory.category === 'overtake' &&
                                Boolean(leadStory.otherArtistName);
                              if (isOvertake) {
                                return <VersusShowcase item={leadStory} />;
                              }
                              if (leadStory.mediaShape === 'video') {
                                return (
                                  <EditorialMedia
                                    url={leadStory.mediaUrl}
                                    alt={leadStory.headline}
                                    artistName={leadStory.artistName}
                                    shape="video"
                                    className="w-full aspect-video"
                                    playSize="lg"
                                  />
                                );
                              }
                              return (
                                <div className="bg-[#F6F6F5] border-y border-[#E2E2E2] p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
                                  <EditorialMedia
                                    url={leadStory.mediaUrl}
                                    alt={leadStory.headline}
                                    artistName={leadStory.artistName}
                                    shape={leadStory.mediaShape}
                                    className={`w-32 h-32 sm:w-44 sm:h-44 ${
                                      leadStory.mediaShape === 'artist' ? 'rounded-full' : ''
                                    }`}
                                    playSize="lg"
                                  />
                                  <div className="text-center sm:text-left min-w-0 flex-1">
                                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#666666]">
                                      {leadStory.artistName}
                                    </p>
                                    {leadStory.subjectTitle && (
                                      <p className={`${SERIF_FONT} text-[19px] font-bold text-[#181716] mt-1 leading-snug`}>
                                        {leadStory.subjectTitle}
                                      </p>
                                    )}
                                    {leadStory.primaryValue && (
                                      <p className="font-mono text-[34px] sm:text-[46px] font-bold text-[#181716] leading-none tabular-nums mt-2.5">
                                        {leadStory.primaryValue}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* Lead Headline Stack */}
                            <div className="mt-5 space-y-2.5">
                              {(() => {
                                const tag = getTagMeta(leadStory.tag);
                                return (
                                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em]">
                                    <span className={tag.colorClass}>{tag.label}</span>
                                    <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
                                    <span className="text-[#666666]">Top Story</span>
                                  </div>
                                );
                              })()}

                              <h2
                                className={`${SERIF_FONT} text-[28px] sm:text-[38px] lg:text-[42px] font-bold text-[#181716] leading-[1.09] tracking-[-0.02em] text-balance group-hover:underline decoration-2 underline-offset-4`}
                              >
                                {leadStory.headline}
                              </h2>

                              <p className="text-[15px] sm:text-[17px] text-[#4A4A4A] leading-[1.55] max-w-[66ch]">
                                {leadStory.subtext}
                              </p>

                              <div className="pt-1 flex flex-wrap items-center gap-2 text-[12px] text-[#666666] tabular-nums">
                                <span className="font-bold text-[#181716]">By Server Wire Staff</span>
                                <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
                                <span>{leadStory.careerDate}</span>
                                <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
                                <span>{formatTimeAgo(leadStory.createdAtMs)}</span>
                              </div>
                            </div>
                          </button>
                        </article>

                        {/* 2-Column Secondary Features */}
                        {secondaryFeatures.length > 0 && (
                          <div className="mt-8 pt-8 border-t border-[#E2E2E2] grid grid-cols-1 sm:grid-cols-2 gap-8">
                            {secondaryFeatures.map((item) => {
                              const tag = getTagMeta(item.tag);
                              const isOvertake =
                                item.category === 'overtake' && Boolean(item.otherArtistName);
                              return (
                                <article key={item.id} className="group flex flex-col">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedArticle(item)}
                                    className="w-full text-left flex flex-col flex-1 cursor-pointer"
                                  >
                                    {isOvertake ? (
                                      <div className="bg-[#F6F6F5] border-y border-[#E2E2E2] px-4 py-5 flex items-center justify-center gap-3 aspect-[16/9]">
                                        <EditorialMedia
                                          url={item.mediaUrl}
                                          alt={item.artistName}
                                          artistName={item.artistName}
                                          shape={item.mediaShape}
                                          className={`w-16 h-16 sm:w-20 sm:h-20 border-2 border-[#181716] ${
                                            item.mediaShape === 'artist' ? 'rounded-full' : ''
                                          }`}
                                        />
                                        <span className={`${SERIF_FONT} italic text-[14px] font-bold text-[#666666]`}>
                                          vs.
                                        </span>
                                        <EditorialMedia
                                          url={item.secondaryMediaUrl}
                                          alt={item.otherArtistName || 'Rival'}
                                          artistName={item.otherArtistName || '?'}
                                          shape={item.mediaShape}
                                          className={`w-16 h-16 sm:w-20 sm:h-20 opacity-80 grayscale-[20%] ${
                                            item.mediaShape === 'artist' ? 'rounded-full' : ''
                                          }`}
                                        />
                                      </div>
                                    ) : (
                                      <EditorialMedia
                                        url={item.mediaUrl}
                                        alt={item.headline}
                                        artistName={item.artistName}
                                        shape={item.mediaShape}
                                        className="w-full aspect-[16/9]"
                                      />
                                    )}

                                    <div className="mt-3.5 space-y-1.5 flex-1">
                                      <span className={`text-[10px] font-bold uppercase tracking-[0.14em] ${tag.colorClass}`}>
                                        {tag.label}
                                      </span>
                                      <h3
                                        className={`${SERIF_FONT} text-[20px] sm:text-[21px] font-bold text-[#181716] leading-[1.2] group-hover:underline decoration-1 underline-offset-2`}
                                      >
                                        {item.headline}
                                      </h3>
                                      <p className="text-[13px] text-[#555555] leading-[1.5] line-clamp-2">
                                        {item.subtext}
                                      </p>
                                    </div>

                                    <div className="mt-3 flex items-center gap-2 text-[11px] text-[#666666] tabular-nums">
                                      <span className="font-semibold text-[#181716] truncate">
                                        {item.artistName}
                                      </span>
                                      <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
                                      <span className="shrink-0">{formatTimeAgo(item.createdAtMs)}</span>
                                    </div>
                                  </button>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Right Forbes Sidebar: Trending Now + Edition Summary */}
                      <aside className="lg:col-span-4 lg:border-l lg:border-[#E2E2E2] lg:pl-8 flex flex-col gap-10">
                        <section className="border-t-2 border-[#181716] pt-3">
                          <div className="flex items-center justify-between gap-3 mb-2">
                            <h2 className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#181716]">
                              Trending Now
                            </h2>
                            <div className="flex items-center gap-3 text-[11px] font-bold">
                              <button
                                type="button"
                                onClick={() => setRailMode('latest')}
                                className={`cursor-pointer pb-0.5 transition-colors ${
                                  railMode === 'latest'
                                    ? 'text-[#181716] border-b-2 border-[#181716]'
                                    : 'text-[#767676] hover:text-[#181716]'
                                }`}
                              >
                                Latest
                              </button>
                              <button
                                type="button"
                                onClick={() => setRailMode('biggest')}
                                className={`cursor-pointer pb-0.5 transition-colors ${
                                  railMode === 'biggest'
                                    ? 'text-[#181716] border-b-2 border-[#181716]'
                                    : 'text-[#767676] hover:text-[#181716]'
                                }`}
                              >
                                Biggest
                              </button>
                            </div>
                          </div>

                          <ol className="divide-y divide-[#E5E5E5]">
                            {trendingRailItems.map((item, idx) => {
                              const tag = getTagMeta(item.tag);
                              return (
                                <li key={`${railMode}-${item.id}`}>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedArticle(item)}
                                    className="w-full py-3.5 text-left flex items-start gap-3.5 group cursor-pointer"
                                  >
                                    <span
                                      className={`${SERIF_FONT} text-[28px] font-black leading-none text-[#D0CFCB] tabular-nums w-6 shrink-0 pt-0.5`}
                                    >
                                      {idx + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <span className={`text-[10px] font-bold uppercase tracking-[0.12em] ${tag.colorClass}`}>
                                        {tag.label}
                                      </span>
                                      <p
                                        className={`${SERIF_FONT} text-[15px] font-bold text-[#181716] leading-[1.28] mt-0.5 group-hover:underline decoration-1 underline-offset-2`}
                                      >
                                        {item.headline}
                                      </p>
                                      <p className="text-[11px] text-[#666666] mt-1 tabular-nums truncate">
                                        {item.artistName}
                                        {item.primaryValue ? ` · ${item.primaryValue}` : ''}
                                      </p>
                                    </div>
                                  </button>
                                </li>
                              );
                            })}
                          </ol>
                        </section>

                        {/* Real Edition Counts — Flat Hairline Ledger */}
                        <section className="border-t-2 border-[#181716] pt-3">
                          <h2 className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#181716] mb-3">
                            Edition Ledger
                          </h2>
                          <dl className="divide-y divide-[#E5E5E5] border-b border-[#E5E5E5] text-[13px]">
                            <div className="py-2.5 flex items-center justify-between">
                              <dt className="text-[#555555]">Total Reports</dt>
                              <dd className="font-mono font-bold text-[#181716] tabular-nums">
                                {counts.all}
                              </dd>
                            </div>
                            <div className="py-2.5 flex items-center justify-between">
                              <dt className="text-[#555555]">Overtakes & Rivalries</dt>
                              <dd className="font-mono font-bold text-[#B81414] tabular-nums">
                                {counts.overtake}
                              </dd>
                            </div>
                            <div className="py-2.5 flex items-center justify-between">
                              <dt className="text-[#555555]">Records Set</dt>
                              <dd className="font-mono font-bold text-[#8A5A00] tabular-nums">
                                {counts.records}
                              </dd>
                            </div>
                            <div className="py-2.5 flex items-center justify-between">
                              <dt className="text-[#555555]">Chart Breakthroughs</dt>
                              <dd className="font-mono font-bold text-[#003891] tabular-nums">
                                {counts.chart}
                              </dd>
                            </div>
                            <div className="py-2.5 flex items-center justify-between">
                              <dt className="text-[#555555]">Milestones</dt>
                              <dd className="font-mono font-bold text-[#14532D] tabular-nums">
                                {counts.milestone}
                              </dd>
                            </div>
                          </dl>
                        </section>
                      </aside>
                    </div>
                  )}

                  {/* LOWER SECTION: Full Forbes Hairline-Divided Feed */}
                  {(lowerFeedItems.length > 0 || filter !== 'all') && (
                    <section className={filter === 'all' ? 'mt-10' : ''}>
                      <div className="border-t-2 border-[#181716] pt-3 pb-4 flex items-baseline justify-between gap-4">
                        <h2
                          className={`${SERIF_FONT} text-[22px] sm:text-[26px] font-bold text-[#181716] leading-tight`}
                        >
                          {filter === 'all'
                            ? 'More Headlines'
                            : FILTER_TABS.find((t) => t.id === filter)?.label}
                        </h2>
                        <span className="text-[12px] text-[#666666] tabular-nums shrink-0">
                          {lowerFeedItems.length}{' '}
                          {lowerFeedItems.length === 1 ? 'story' : 'stories'}
                        </span>
                      </div>

                      {lowerFeedItems.length === 0 ? (
                        <div className="py-16 text-center text-[14px] text-[#666666] border-t border-[#E5E5E5]">
                          No stories published in this section yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E5E5E5] border-t border-[#E5E5E5] pb-10">
                          {lowerFeedItems.map((item) => {
                            const tag = getTagMeta(item.tag);
                            const isOvertake =
                              item.category === 'overtake' && Boolean(item.otherArtistName);
                            return (
                              <article key={item.id} className="group">
                                <button
                                  type="button"
                                  onClick={() => setSelectedArticle(item)}
                                  className="w-full py-5 sm:py-6 text-left flex items-start justify-between gap-4 sm:gap-8 cursor-pointer"
                                >
                                  <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.14em]">
                                      <span className={tag.colorClass}>{tag.label}</span>
                                      <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
                                      <span className="text-[#666666] tabular-nums">
                                        {formatTimeAgo(item.createdAtMs)}
                                      </span>
                                    </div>

                                    <h3
                                      className={`${SERIF_FONT} text-[18px] sm:text-[23px] font-bold text-[#181716] leading-[1.2] group-hover:underline decoration-1 underline-offset-2`}
                                    >
                                      {item.headline}
                                    </h3>

                                    <p className="text-[13px] sm:text-[14px] text-[#555555] leading-[1.5] line-clamp-2 max-w-[68ch]">
                                      {item.subtext}
                                    </p>

                                    <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#666666] tabular-nums">
                                      <span className="font-semibold text-[#181716]">
                                        {item.artistName}
                                      </span>
                                      {isOvertake && item.primaryValue && item.secondaryValue && (
                                        <>
                                          <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
                                          <span className="font-mono font-bold text-[#B81414]">
                                            {item.primaryValue}
                                          </span>
                                          <span className="text-[#767676]">vs.</span>
                                          <span className="font-mono text-[#555555]">
                                            {item.secondaryValue}
                                          </span>
                                        </>
                                      )}
                                      <span aria-hidden="true" className="text-[#CCCCCC]">·</span>
                                      <span>{item.careerDate}</span>
                                    </div>
                                  </div>

                                  {isOvertake ? (
                                    <div className="self-center">
                                      <VersusShowcase item={item} compact />
                                    </div>
                                  ) : (
                                    <EditorialMedia
                                      url={item.mediaUrl}
                                      alt={item.headline}
                                      artistName={item.artistName}
                                      shape={item.mediaShape}
                                      className={
                                        item.mediaShape === 'video'
                                          ? 'w-28 sm:w-44 aspect-video'
                                          : `w-20 h-20 sm:w-28 sm:h-28 ${
                                              item.mediaShape === 'artist' ? 'rounded-full' : ''
                                            }`
                                      }
                                    />
                                  )}
                                </button>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Quiet Editorial Footer */}
                  <footer className="mt-8 pt-6 pb-12 border-t border-[#E2E2E2] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#767676]">
                    <span className={`${SERIF_FONT} font-bold text-[14px] text-[#181716]`}>
                      Server Wire
                    </span>
                    <span>
                      {serverName} · Server #{serverCode} · {counts.all} published{' '}
                      {counts.all === 1 ? 'report' : 'reports'}
                    </span>
                  </footer>
                </>
              )}
            </div>
          </>
        )}
      </main>

      {/* Interactive Full Article Reader */}
      {selectedArticle && (
        <ArticleReader
          item={selectedArticle}
          serverName={serverName}
          serverCode={serverCode}
          related={relatedForReader}
          onClose={() => setSelectedArticle(null)}
          onSelectArticle={(next) => setSelectedArticle(next)}
        />
      )}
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
