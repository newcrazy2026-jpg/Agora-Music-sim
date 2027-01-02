import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ArtistProfile, ReleaseType, Song, Tweet } from '../types';
import { MONTHS, CHART_DATA_AVATAR } from '../constants';
import { compressImageFile } from '../src/utils/imageUtils';
import { loadSafeMediaFile } from '../src/utils/safeMediaUpload';
import { getEffectiveArtistReach, normalizeTweetEngagement } from '../src/utils/tweetEngagement';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  MoreHorizontal,
  Plus,
  X,
  Check,
  Home,
  Disc3,
  Users,
  PlaySquare,
  Music,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Repeat,
  ListMusic,
  Laptop,
  Upload,
  Trash2,
  Eye,
  Film,
  Image as ImageIcon,
  Globe,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  Sparkles,
  Calendar,
  Send,
} from 'lucide-react';

interface SpotifyForArtistsAppProps {
  artist: ArtistProfile;
  onBack: () => void;
  onUpdateArtist: (updated: ArtistProfile) => void;
}

type S4ATab = 'home' | 'music' | 'audience' | 'canvas' | 'profile';
type MusicSubTab = 'songs' | 'releases' | 'playlists' | 'upcoming';
type TimeframeKey = '24h' | '7d' | '28d' | '12m' | 'all';
type SortMetric = 'listeners' | 'streams' | 'views' | 'saves' | 'date';
type CountrySortKey = 'listeners' | 'pctActive' | 'activeListeners';

interface ProjectGroup {
  id: string;
  title: string;
  coverArt: string | null;
  releaseDate: { day: number; month: number; year: number } | null;
  type: ReleaseType;
  songs: Song[];
  totalStreams: number;
  status: 'Released' | 'Scheduled';
}

interface CountryRow {
  code: string;
  name: string;
  listeners: number;
  streams: number;
  pctActive: number;
  activeListeners: number;
}

interface CityRow {
  city: string;
  country: string;
  listeners: number;
  streams: number;
}

interface PlaylistRow {
  id: string;
  title: string;
  subtitle: string;
  coverArt: string | null;
  streams: number;
  dateAddedOrder: number;
  isEditorial?: boolean;
}

const S4A_PURPLE = '#6d28d9';

const TIMEFRAME_LABELS: Record<TimeframeKey, string> = {
  '24h': 'Latest 24 hours',
  '7d': 'Last 7 days',
  '28d': 'Last 28 days',
  '12m': 'Last 12 months',
  'all': 'All-time',
};

const TIMEFRAME_MULTIPLIERS: Record<TimeframeKey, number> = {
  '24h': 0.045,
  '7d': 0.27,
  '28d': 1,
  '12m': 6.4,
  'all': 1,
};

const COUNTRY_NAME_MAP: Record<string, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  UK: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  MX: 'Mexico',
  BR: 'Brazil',
  DE: 'Germany',
  FR: 'France',
  ES: 'Spain',
  IT: 'Italy',
  SE: 'Sweden',
  NL: 'Netherlands',
  PL: 'Poland',
  JP: 'Japan',
  KR: 'South Korea',
  PH: 'Philippines',
  ID: 'Indonesia',
  IN: 'India',
  CL: 'Chile',
  AR: 'Argentina',
  CO: 'Colombia',
  EC: 'Ecuador',
  IL: 'Israel',
  PS: 'Palestine',
  NZ: 'New Zealand',
  IE: 'Ireland',
  NO: 'Norway',
  DK: 'Denmark',
  TR: 'Turkey',
  ZA: 'South Africa',
};

const COUNTRY_CITIES: Record<string, string[]> = {
  'United States': ['Los Angeles', 'New York', 'Chicago', 'Atlanta', 'Houston', 'Miami'],
  'United Kingdom': ['London', 'Manchester', 'Birmingham', 'Glasgow'],
  'Canada': ['Toronto', 'Vancouver', 'Montreal'],
  'Australia': ['Sydney', 'Melbourne', 'Brisbane'],
  'Mexico': ['Mexico City', 'Guadalajara', 'Monterrey'],
  'Brazil': ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte'],
  'Germany': ['Berlin', 'Hamburg', 'Munich'],
  'France': ['Paris', 'Lyon', 'Marseille'],
  'Spain': ['Madrid', 'Barcelona', 'Valencia'],
  'Italy': ['Milan', 'Rome', 'Naples'],
  'Sweden': ['Stockholm', 'Gothenburg', 'Örebro'],
  'Poland': ['Warsaw', 'Kraków', 'Poznań'],
  'Japan': ['Tokyo', 'Osaka', 'Nagoya'],
  'South Korea': ['Seoul', 'Busan', 'Incheon'],
  'Philippines': ['Manila', 'Quezon City', 'Cebu City'],
  'Indonesia': ['Jakarta', 'Surabaya', 'Bandung'],
  'India': ['Mumbai', 'Bengaluru', 'Hyderabad', 'Delhi'],
  'Chile': ['Santiago', 'Valparaíso'],
  'Argentina': ['Buenos Aires', 'Córdoba'],
  'Colombia': ['Bogotá', 'Medellín'],
  'Ecuador': ['Quito', 'Guayaquil'],
  'Israel': ['Tel Aviv', 'Jerusalem', 'Haifa'],
  'Palestine': ['Ramallah', 'Gaza City', 'Bethlehem', 'Nablus'],
  'Netherlands': ['Amsterdam', 'Rotterdam'],
  'New Zealand': ['Auckland', 'Wellington'],
  'Ireland': ['Dublin', 'Cork'],
};

function seededHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function fmtExact(n: number): string {
  return Math.max(0, Math.round(n || 0)).toLocaleString('en-US');
}

function fmtCompact(n: number): string {
  const val = Math.max(0, Math.round(n || 0));
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return val.toLocaleString('en-US');
}

function getOneRowSizeClass(text: string, base: 'lg' | 'md' | 'sm' | 'hero' = 'md'): string {
  const len = (text || '').length;
  if (base === 'hero') {
    if (len > 26) return 'text-[22px]';
    if (len > 20) return 'text-[26px]';
    if (len > 14) return 'text-[30px]';
    return 'text-[36px]';
  }
  if (base === 'lg') {
    if (len > 28) return 'text-[17px]';
    if (len > 20) return 'text-[20px]';
    return 'text-[24px]';
  }
  if (base === 'sm') {
    if (len > 30) return 'text-[11px]';
    if (len > 22) return 'text-[12.5px]';
    return 'text-[14px]';
  }
  if (len > 30) return 'text-[12.5px]';
  if (len > 22) return 'text-[14px]';
  return 'text-[15.5px]';
}

function formatReleaseDate(date: { day: number; month: number; year: number } | null): string {
  if (!date) return 'Coming soon';
  const m = MONTHS[Math.min(11, Math.max(0, date.month || 0))] || 'Jan';
  return `${m.slice(0, 3)} ${date.day || 1}, ${date.year || 2026}`;
}

function formatShortDate(date: { day: number; month: number; year: number }): string {
  const m = MONTHS[Math.min(11, Math.max(0, date.month || 0))] || 'Jan';
  return `${m.slice(0, 3)} ${String(date.day || 1).padStart(2, '0')}`;
}

function shiftGameDate(year: number, month: number, day: number, deltaDays: number) {
  const total = year * 365 + month * 30 + (day - 1) + deltaDays;
  const ny = Math.floor(total / 365);
  const rem = ((total % 365) + 365) % 365;
  const nm = Math.min(11, Math.floor(rem / 30));
  const nd = Math.max(1, (rem % 30) + 1);
  return { year: ny, month: nm, day: nd };
}

function getSongTotalStreams(song: Song): number {
  return Math.max(0, Math.round(Number(song.streams || 0)));
}

function getSongLatestDailyStreams(song: Song): number {
  const arr = Array.isArray(song.dailyStreamGains) ? song.dailyStreamGains : [];
  if (arr.length === 0) return 0;
  return Math.max(0, Number(arr[arr.length - 1] || 0));
}

function getSongTimeframeStreams(song: Song, tf: TimeframeKey): number {
  const total = getSongTotalStreams(song);
  if (tf === 'all') return total;
  const arr = Array.isArray(song.dailyStreamGains) ? song.dailyStreamGains : [];
  if (arr.length > 0) {
    const windowDays = tf === '24h' ? 1 : tf === '7d' ? 7 : tf === '28d' ? 28 : 365;
    const slice = arr.slice(-windowDays);
    const sum = slice.reduce((acc, v) => acc + Math.max(0, Number(v || 0)), 0);
    return Math.min(total, Math.round(sum));
  }
  return Math.min(total, Math.round(total * Math.min(1, TIMEFRAME_MULTIPLIERS[tf] * (tf === '12m' ? 0.16 : 0.72))));
}

function getAlbumTitleFromSong(s: Song): string {
  return String(s.projectTitle || (s.releaseType === ReleaseType.SINGLE ? s.title : 'Untitled Project')).trim();
}

function resolveCountryName(raw: string): string {
  const trimmed = raw.trim();
  const upper = trimmed.toUpperCase();
  if (COUNTRY_NAME_MAP[upper]) return COUNTRY_NAME_MAP[upper];
  return trimmed;
}

const ProfileNoteIcon: React.FC<{ active?: boolean; dark?: boolean }> = ({ active, dark }) => {
  const stroke = dark ? (active ? '#ffffff' : 'rgba(255,255,255,0.72)') : '#111111';
  const fill = dark && active ? '#ffffff' : 'none';
  return (
    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9.5" cy="7.5" r="3.5" stroke={stroke} strokeWidth={active ? '2.2' : '1.9'} fill={fill} />
      <path d="M3.5 19.5c0-3.2 2.7-5.5 6-5.5 1.8 0 3.4.6 4.5 1.7" stroke={stroke} strokeWidth={active ? '2.2' : '1.9'} strokeLinecap="round" />
      <path d="M17.5 12v6.2a2.2 2.2 0 1 1-1.8-2.1" stroke={stroke} strokeWidth={active ? '2.2' : '1.9'} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17.5 12l3.2-.8" stroke={stroke} strokeWidth={active ? '2.2' : '1.9'} strokeLinecap="round" />
    </svg>
  );
};

const SmoothBlueAreaChart: React.FC<{
  values: number[];
  startLabel: string;
  endLabel: string;
  endPointLabel: string;
  lastPeriodTotal: number;
  thisPeriodTotal: number;
  unitLabel?: string;
}> = ({ values, startLabel, endLabel, endPointLabel, lastPeriodTotal, thisPeriodTotal }) => {
  const safeValues = values.length >= 2 ? values : [0, 0];
  const maxRaw = Math.max(1, ...safeValues);
  const yMax = Math.ceil(maxRaw / (maxRaw > 1000 ? 500 : maxRaw > 100 ? 50 : maxRaw > 20 ? 10 : 2)) * (maxRaw > 1000 ? 500 : maxRaw > 100 ? 50 : maxRaw > 20 ? 10 : 2);
  const width = 340;
  const height = 148;
  const padTop = 18;
  const padBottom = 14;
  const usableH = height - padTop - padBottom;

  const pts = safeValues.map((v, idx) => {
    const x = (idx / Math.max(1, safeValues.length - 1)) * width;
    const y = padTop + usableH - (Math.max(0, v) / Math.max(1, yMax)) * usableH;
    return { x, y, v };
  });

  // Smooth cubic path
  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cpx = (prev.x + curr.x) / 2;
    linePath += ` C ${cpx} ${prev.y}, ${cpx} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padTop + usableH} L ${pts[0].x} ${padTop + usableH} Z`;
  const lastPt = pts[pts.length - 1];
  const gradId = useMemo(() => `s4aArea-${Math.random().toString(36).slice(2, 8)}`, []);

  return (
    <div className="bg-[#f4f7fb] rounded-2xl px-3.5 pt-3 pb-4 -mx-1">
      <div className="flex justify-end mb-1">
        <span className="bg-black text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full tabular-nums">
          {endPointLabel}
        </span>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[148px] overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line x1="0" y1={padTop} x2={width} y2={padTop} stroke="#d7e1ef" strokeWidth="1" />
          <line x1="0" y1={padTop + usableH / 2} x2={width} y2={padTop + usableH / 2} stroke="#d7e1ef" strokeWidth="1" />
          <line x1="0" y1={padTop + usableH} x2={width} y2={padTop + usableH} stroke="#d7e1ef" strokeWidth="1" />
          <path d={areaPath} fill={`url(#${gradId})`} />
          <path d={linePath} fill="none" stroke="#2563eb" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <line x1={lastPt.x} y1={padTop - 8} x2={lastPt.x} y2={padTop + usableH} stroke="#111111" strokeWidth="1.2" />
          <circle cx={lastPt.x} cy={lastPt.y} r="4.5" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
        </svg>

        <span className="absolute left-0 top-1 bg-white/95 text-[#374151] text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-sm tabular-nums">
          {fmtCompact(yMax)}
        </span>
        <span className="absolute left-0 top-[44%] bg-white/95 text-[#374151] text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-sm tabular-nums">
          {fmtCompact(Math.round(yMax / 2))}
        </span>
        <span className="absolute left-0 bottom-[18px] bg-white/95 text-[#374151] text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-sm tabular-nums">
          0
        </span>
      </div>

      <div className="flex items-center justify-between text-[11px] font-semibold text-[#6b7280] mt-1">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>

      <div className="flex items-center justify-between mt-4 pt-1">
        <div>
          <p className="text-[11px] font-bold text-[#6b7280]">Last period</p>
          <p className="text-[15px] font-extrabold text-[#111111] tabular-nums">{fmtExact(lastPeriodTotal)}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-bold text-[#6b7280]">This period</p>
          <p className="text-[15px] font-extrabold text-[#111111] tabular-nums">{fmtExact(thisPeriodTotal)}</p>
        </div>
      </div>
    </div>
  );
};

export const SpotifyForArtistsApp: React.FC<SpotifyForArtistsAppProps> = ({
  artist,
  onBack,
  onUpdateArtist,
}) => {
  const [activeTab, setActiveTab] = useState<S4ATab>('home');
  const [musicSubTab, setMusicSubTab] = useState<MusicSubTab>('songs');
  const [musicSort, setMusicSort] = useState<SortMetric>('streams');
  const [playlistSort, setPlaylistSort] = useState<'streams' | 'date'>('streams');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('28d');
  const [audienceMetric, setAudienceMetric] = useState<'listeners' | 'active' | 'streams'>('listeners');
  const [detailMetric, setDetailMetric] = useState<'streams' | 'listeners' | 'ratio' | 'adds' | 'saves'>('streams');
  const [countrySort, setCountrySort] = useState<CountrySortKey>('listeners');
  const [showCountrySortSheet, setShowCountrySortSheet] = useState(false);

  // Dropdown popovers
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showTimeMenu, setShowTimeMenu] = useState(false);
  const [showDetailTimeMenu, setShowDetailTimeMenu] = useState(false);
  const [showCanvasSongMenu, setShowCanvasSongMenu] = useState(false);

  // Detail & Editor Views
  const [detailItem, setDetailItem] = useState<{ kind: 'song' | 'release'; id: string } | null>(null);
  const [selectedCanvasSongId, setSelectedCanvasSongId] = useState<string>('');
  const [canvasEditorStep, setCanvasEditorStep] = useState<'closed' | 'preview' | 'choose'>('closed');
  const [canvasDraftUrl, setCanvasDraftUrl] = useState<string | null>(null);
  const [canvasDraftIsVideo, setCanvasDraftIsVideo] = useState<boolean>(false);

  // Upcoming Countdown Editor & Tracklist Reveal @chartdata popup
  const [editingCountdownTitle, setEditingCountdownTitle] = useState<string | null>(null);
  const [tracklistRevealModal, setTracklistRevealModal] = useState<{
    project: ProjectGroup;
    tracklistPic: string | null;
    caption: string;
  } | null>(null);

  // Profile modals (Edit image, Artist Pick, Artist Playlists, Edit About Bio)
  const [showProfilePicSheet, setShowProfilePicSheet] = useState(false);
  const [showEditPickModal, setShowEditPickModal] = useState(false);
  const [pickCommentDraft, setPickCommentDraft] = useState(artist.spotifyArtistPick?.comment || '');
  const [pickBgDraft, setPickBgDraft] = useState<string | null>(artist.spotifyArtistPick?.bgImage || null);
  const [pickExpiryDraft, setPickExpiryDraft] = useState(artist.spotifyArtistPick?.expiresLabel || '');
  const [pickFilter, setPickFilter] = useState<'all' | 'albums' | 'songs' | 'playlists'>('all');
  const [showFeaturedPlaylistsModal, setShowFeaturedPlaylistsModal] = useState(false);
  const [showEditBioModal, setShowEditBioModal] = useState(false);
  const [bioDraft, setBioDraft] = useState(artist.spotifyBio || '');

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Live "people listening now" subtle realistic jitter (HOME HERO ONLY — never per song/album!)
  const [liveJitter, setLiveJitter] = useState(0);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const avatarSrc = artist.spotifyProfilePic || artist.profilePic || artist.headerPic || '';
  const monthlyListeners = Math.max(0, Math.round(artist.stats?.monthlyListeners || 0));
  const spotifyFollowers = Math.max(0, Math.round(artist.stats?.followers || 0));

  // Songs & Releases
  const releasedSongs = useMemo(() => {
    return (artist.songs || [])
      .filter(s => s && s.status === 'Released')
      .sort((a, b) => getSongTotalStreams(b) - getSongTotalStreams(a));
  }, [artist.songs]);

  useEffect(() => {
    if (!selectedCanvasSongId && releasedSongs.length > 0) {
      setSelectedCanvasSongId(releasedSongs[0].id);
    }
  }, [selectedCanvasSongId, releasedSongs]);

  const projectGroups = useMemo<ProjectGroup[]>(() => {
    const map = new Map<string, ProjectGroup>();
    (artist.songs || []).forEach(s => {
      if (!s) return;
      if (s.status !== 'Released' && s.status !== 'Scheduled') return;
      const title = getAlbumTitleFromSong(s);
      const existing = map.get(title);
      const dateObj = s.releaseDate
        ? { day: s.releaseDate.day || 1, month: s.releaseDate.month || 0, year: s.releaseDate.year || artist.currentYear || 2026 }
        : null;
      if (existing) {
        existing.songs.push(s);
        existing.totalStreams += getSongTotalStreams(s);
        if (s.status === 'Scheduled') existing.status = 'Scheduled';
        if (!existing.coverArt && (s.coverArt || s.originalCoverArt)) {
          existing.coverArt = s.coverArt || s.originalCoverArt || null;
        }
      } else {
        map.set(title, {
          id: `proj-${title}`,
          title,
          coverArt: s.coverArt || s.originalCoverArt || null,
          releaseDate: dateObj,
          type: s.releaseType || ReleaseType.SINGLE,
          songs: [s],
          totalStreams: getSongTotalStreams(s),
          status: s.status === 'Scheduled' ? 'Scheduled' : 'Released',
        });
      }
    });
    return Array.from(map.values()).map(p => ({
      ...p,
      songs: [...p.songs].sort((a, b) => ((a as any).trackNumber || 0) - ((b as any).trackNumber || 0)),
    }));
  }, [artist.songs, artist.currentYear]);

  const releasedProjects = useMemo(() => {
    return projectGroups
      .filter(p => p.songs.some(s => s.status === 'Released'))
      .sort((a, b) => b.totalStreams - a.totalStreams);
  }, [projectGroups]);

  const upcomingProjects = useMemo(() => {
    return projectGroups
      .filter(p => p.songs.some(s => s.status === 'Scheduled'))
      .sort((a, b) => {
        const da = a.releaseDate ? a.releaseDate.year * 365 + a.releaseDate.month * 30 + a.releaseDate.day : 9999999;
        const db = b.releaseDate ? b.releaseDate.year * 365 + b.releaseDate.month * 30 + b.releaseDate.day : 9999999;
        return da - db;
      });
  }, [projectGroups]);

  const latestRelease = useMemo(() => {
    if (releasedProjects.length === 0) return null;
    return [...releasedProjects].sort((a, b) => {
      const da = a.releaseDate ? a.releaseDate.year * 365 + a.releaseDate.month * 30 + a.releaseDate.day : 0;
      const db = b.releaseDate ? b.releaseDate.year * 365 + b.releaseDate.month * 30 + b.releaseDate.day : 0;
      return db - da;
    })[0];
  }, [releasedProjects]);

  // Realistic "people listening now" counter (ONLY on Home hero!)
  const totalDailySpotifyStreams = useMemo(() => {
    const songDaily = releasedSongs.reduce((acc, s) => acc + getSongLatestDailyStreams(s), 0);
    if (songDaily > 0) return songDaily;
    return monthlyListeners * 0.065;
  }, [releasedSongs, monthlyListeners]);

  const baseListeningNow = useMemo(() => {
    if (monthlyListeners <= 0 && totalDailySpotifyStreams <= 0) return 0;
    // Avg listen session ~ 3.5 minutes (210s) out of 86,400s/day -> realistic concurrent listeners
    const rawConcurrent = (totalDailySpotifyStreams / 86400) * 210;
    if (monthlyListeners < 500) {
      return Math.max(0, Math.round(rawConcurrent + (monthlyListeners > 80 ? 1 : 0)));
    }
    return Math.max(1, Math.round(rawConcurrent));
  }, [monthlyListeners, totalDailySpotifyStreams]);

  useEffect(() => {
    if (activeTab !== 'home') return;
    const id = window.setInterval(() => {
      setLiveJitter(Math.random() * 0.24 - 0.12); // subtle ±12% real-time fluctuation
    }, 3200);
    return () => window.clearInterval(id);
  }, [activeTab]);

  const peopleListeningNow = useMemo(() => {
    if (baseListeningNow <= 0) return monthlyListeners > 40 ? 1 : 0;
    const fluctuated = Math.round(baseListeningNow * (1 + liveJitter));
    return Math.max(0, Math.min(Math.max(5, Math.round(monthlyListeners * 0.035)), fluctuated));
  }, [baseListeningNow, liveJitter, monthlyListeners]);

  const totalCatalogStreams = useMemo(() => {
    return releasedSongs.reduce((sum, s) => sum + getSongTotalStreams(s), 0);
  }, [releasedSongs]);

  const last7DaysStreams = useMemo(() => {
    if (releasedSongs.length === 0) return Math.round(monthlyListeners * 0.22);
    const sum = releasedSongs.reduce((acc, s) => acc + getSongTimeframeStreams(s, '7d'), 0);
    return Math.max(0, Math.round(sum || totalDailySpotifyStreams * 6.5));
  }, [releasedSongs, monthlyListeners, totalDailySpotifyStreams]);

  const last7DaysListeners = useMemo(() => {
    return Math.max(0, Math.round(monthlyListeners * 0.34));
  }, [monthlyListeners]);

  // Derived Playlists list
  const playlistRows = useMemo<PlaylistRow[]>(() => {
    const placements = (artist.playlistPlacements || []).map((pl, idx) => {
      const matchedSong = releasedSongs.find(s => s.id === pl.songId);
      const posFactor = Math.max(0.25, 1.15 - Math.min(90, pl.position || 20) * 0.01);
      const base = Math.max(
        1,
        Math.round(
          Math.max(matchedSong ? getSongTotalStreams(matchedSong) * 0.18 : 0, totalCatalogStreams * 0.05) *
            posFactor *
            (timeframe === 'all' ? 1 : Math.min(1.3, TIMEFRAME_MULTIPLIERS[timeframe] * (timeframe === '12m' ? 0.2 : 0.72)))
        )
      );
      return {
        id: `pl-${pl.playlistName}-${pl.songId || idx}-${idx}`,
        title: pl.playlistName || 'Editorial Playlist',
        subtitle: matchedSong ? matchedSong.title : `#${pl.position || 1}`,
        coverArt: pl.playlistCover || matchedSong?.coverArt || releasedSongs[idx % Math.max(1, releasedSongs.length)]?.coverArt || avatarSrc || null,
        streams: base,
        dateAddedOrder: pl.addedDay || idx,
        isEditorial: true,
      };
    });

    const scale = Math.max(1, Math.round(totalCatalogStreams * 0.18));
    const tfScale = timeframe === 'all' ? 1 : Math.min(1.3, TIMEFRAME_MULTIPLIERS[timeframe] * (timeframe === '12m' ? 0.2 : 0.75));
    const fallbackAlgo: PlaylistRow[] = [
      {
        id: 'algo-release-radar',
        title: 'Release Radar',
        subtitle: `${Math.min(releasedSongs.length || 1, 3)} ${releasedSongs.length === 1 ? 'song' : 'songs'}`,
        coverArt: null,
        streams: Math.max(0, Math.round(scale * 0.56 * tfScale)),
        dateAddedOrder: 100,
      },
      {
        id: 'algo-radio',
        title: 'Radio',
        subtitle: `${Math.min(releasedSongs.length || 1, 5)} ${releasedSongs.length === 1 ? 'song' : 'songs'}`,
        coverArt: null,
        streams: Math.max(0, Math.round(scale * 0.22 * tfScale)),
        dateAddedOrder: 101,
      },
      {
        id: 'algo-mixes',
        title: 'Mixes',
        subtitle: `${Math.min(releasedSongs.length || 1, 2)} ${releasedSongs.length === 1 ? 'song' : 'songs'}`,
        coverArt: null,
        streams: Math.max(0, Math.round(scale * 0.12 * tfScale)),
        dateAddedOrder: 102,
      },
      {
        id: `algo-this-is-${artist.name}`,
        title: `This Is ${artist.name}`,
        subtitle: `${Math.max(1, releasedSongs.length)} songs`,
        coverArt: avatarSrc || null,
        streams: Math.max(0, Math.round(scale * 0.15 * tfScale)),
        dateAddedOrder: 103,
      },
    ];

    const combined = [...placements, ...fallbackAlgo];
    if (playlistSort === 'date') {
      return combined.sort((a, b) => a.dateAddedOrder - b.dateAddedOrder);
    }
    return combined.sort((a, b) => b.streams - a.streams);
  }, [artist.playlistPlacements, artist.name, releasedSongs, avatarSrc, totalCatalogStreams, timeframe, playlistSort]);

  // Realistic country breakdown (respecting artist.countryPopularity including IL / PS!)
  const countryRows = useMemo<CountryRow[]>(() => {
    const tfScale = timeframe === '24h' ? 0.05 : timeframe === '7d' ? 0.3 : timeframe === '12m' ? 2.4 : 1;
    const totalL = Math.max(0, Math.round(monthlyListeners * tfScale));
    const totalS = Math.max(0, Math.round(totalCatalogStreams * (timeframe === 'all' ? 1 : tfScale * 0.45)));
    const cp = artist.countryPopularity || {};
    const entries = Object.entries(cp)
      .filter(([, val]) => val && (val.popularity > 0 || val.fans > 0))
      .sort((a, b) => (b[1].fans || b[1].popularity || 0) - (a[1].fans || a[1].popularity || 0));

    if (entries.length >= 3 && totalL > 0) {
      const weightSum = entries.reduce((sum, [, v]) => sum + Math.max(1, v.fans || (v.popularity || 1) * 50), 0);
      return entries.slice(0, 12).map(([code, v]) => {
        const name = resolveCountryName(v.country || code);
        const w = Math.max(1, v.fans || (v.popularity || 1) * 50) / weightSum;
        const listeners = Math.max(1, Math.round(totalL * w));
        const streams = Math.max(listeners, Math.round(totalS * w));
        const pctActive = Math.min(96, Math.max(58, Math.round(72 + seededHash(`${artist.name}-${code}`) * 22)));
        return {
          code,
          name,
          listeners,
          streams,
          pctActive,
          activeListeners: Math.round((listeners * pctActive) / 100),
        };
      });
    }

    const defaultShares = [
      { code: 'US', weight: 0.34 },
      { code: 'MX', weight: 0.16 },
      { code: 'GB', weight: 0.1 },
      { code: 'BR', weight: 0.08 },
      { code: 'CL', weight: 0.06 },
      { code: 'DE', weight: 0.05 },
      { code: 'CA', weight: 0.05 },
      { code: 'ES', weight: 0.04 },
      { code: 'AU', weight: 0.04 },
      { code: 'SE', weight: 0.03 },
      { code: 'IN', weight: 0.03 },
      { code: 'IL', weight: 0.02 },
    ];
    return defaultShares.map(({ code, weight }) => {
      const name = resolveCountryName(code);
      const listeners = totalL > 0 ? Math.max(1, Math.round(totalL * weight)) : 0;
      const streams = totalS > 0 ? Math.max(listeners, Math.round(totalS * weight)) : 0;
      const pctActive = Math.min(95, Math.max(60, Math.round(74 + seededHash(`${artist.name}-${code}`) * 20)));
      return {
        code,
        name,
        listeners,
        streams,
        pctActive,
        activeListeners: Math.round((listeners * pctActive) / 100),
      };
    });
  }, [artist.countryPopularity, artist.name, monthlyListeners, totalCatalogStreams, timeframe]);

  const sortedCountries = useMemo(() => {
    const arr = [...countryRows];
    if (countrySort === 'pctActive') return arr.sort((a, b) => b.pctActive - a.pctActive);
    if (countrySort === 'activeListeners') return arr.sort((a, b) => b.activeListeners - a.activeListeners);
    return arr.sort((a, b) => b.listeners - a.listeners);
  }, [countryRows, countrySort]);

  const cityRows = useMemo<CityRow[]>(() => {
    const rows: CityRow[] = [];
    countryRows.slice(0, 5).forEach(c => {
      const cities = COUNTRY_CITIES[c.name] || [`${c.name} Metro`];
      cities.slice(0, 2).forEach((city, idx) => {
        const share = idx === 0 ? 0.16 : 0.11;
        rows.push({
          city,
          country: c.name,
          listeners: c.listeners > 0 ? Math.max(1, Math.round(c.listeners * share)) : 0,
          streams: c.streams > 0 ? Math.max(1, Math.round(c.streams * share)) : 0,
        });
      });
    });
    return rows.sort((a, b) => b.listeners - a.listeners).slice(0, 5);
  }, [countryRows]);

  // Gender & age demographics (deterministic per artist)
  const demographics = useMemo(() => {
    const s = seededHash(`${artist.name}-${artist.mainGenre}`);
    const female = Math.round(44 + s * 18);
    const male = Math.round(32 + (1 - s) * 16);
    const nonBinary = Math.round(1 + s * 2);
    const notSpecified = Math.max(1, 100 - female - male - nonBinary);
    const ages = [
      { label: '<18', pct: Math.round(7 + s * 5) },
      { label: '18-22', pct: Math.round(24 + s * 9) },
      { label: '23-27', pct: Math.round(26 + (1 - s) * 6) },
      { label: '28-34', pct: Math.round(17 + (1 - s) * 4) },
      { label: '35-44', pct: Math.round(10 + s * 2) },
      { label: '45-59', pct: 5 },
      { label: '60+', pct: 1 },
    ];
    const ageSum = ages.reduce((a, b) => a + b.pct, 0);
    ages[1].pct += 100 - ageSum;
    return { male, female, nonBinary, notSpecified, ages };
  }, [artist.name, artist.mainGenre]);

  const sourceBreakdown = useMemo(() => {
    const hasEditorial = (artist.playlistPlacements || []).length > 0;
    const editorial = hasEditorial ? Math.min(28, 6 + (artist.playlistPlacements || []).length * 3) : 0;
    const personalized = hasEditorial ? 11 : 6;
    const otherPlaylists = hasEditorial ? 4 : 1;
    const programmed = editorial + personalized + otherPlaylists;
    const other = 3;
    const active = Math.max(20, 100 - programmed - other);
    const profileCatalog = Math.round(active * 0.86);
    const ownLibrary = Math.round(active * 0.11);
    const queue = Math.max(0, active - profileCatalog - ownLibrary);
    return { active, profileCatalog, ownLibrary, queue, programmed, editorial, personalized, otherPlaylists, other };
  }, [artist.playlistPlacements]);

  // Sorted Music list
  const sortedSongs = useMemo(() => {
    return [...releasedSongs].sort((a, b) => {
      if (musicSort === 'date') {
        const da = a.releaseDate ? a.releaseDate.year * 365 + a.releaseDate.month * 30 + a.releaseDate.day : 0;
        const db = b.releaseDate ? b.releaseDate.year * 365 + b.releaseDate.month * 30 + b.releaseDate.day : 0;
        return db - da;
      }
      if (musicSort === 'listeners') {
        return getSongTimeframeStreams(b, timeframe) - getSongTimeframeStreams(a, timeframe);
      }
      if (musicSort === 'saves') {
        return (getSongTimeframeStreams(b, timeframe) * 0.12) - (getSongTimeframeStreams(a, timeframe) * 0.12);
      }
      if (musicSort === 'views') {
        return ((b as any).youtubeViews || getSongTotalStreams(b) * 0.4) - ((a as any).youtubeViews || getSongTotalStreams(a) * 0.4);
      }
      return getSongTimeframeStreams(b, timeframe) - getSongTimeframeStreams(a, timeframe);
    });
  }, [releasedSongs, musicSort, timeframe]);

  const sortedReleases = useMemo(() => {
    return [...releasedProjects].sort((a, b) => {
      if (musicSort === 'date') {
        const da = a.releaseDate ? a.releaseDate.year * 365 + a.releaseDate.month * 30 + a.releaseDate.day : 0;
        const db = b.releaseDate ? b.releaseDate.year * 365 + b.releaseDate.month * 30 + b.releaseDate.day : 0;
        return db - da;
      }
      return b.totalStreams - a.totalStreams;
    });
  }, [releasedProjects, musicSort]);

  // Chart curve generator
  const buildSeries = (total: number, seed: string, count = 14) => {
    if (total <= 0) return Array.from({ length: count }, () => 0);
    const h = seededHash(seed);
    const raw: number[] = [];
    for (let i = 0; i < count; i++) {
      const wave = 0.5 + 0.45 * Math.sin(i * 0.8 + h * 12) + 0.3 * seededHash(`${seed}-${i}`);
      raw.push(Math.max(0.08, wave));
    }
    const rawSum = raw.reduce((a, b) => a + b, 0);
    return raw.map(v => Math.max(0, Math.round((v / rawSum) * total)));
  };

  const gameYear = artist.currentYear || 2026;
  const gameMonth = artist.currentMonth || 0;
  const gameDay = artist.currentDay || 1;
  const spanDays = timeframe === '24h' ? 1 : timeframe === '7d' ? 7 : timeframe === '12m' ? 365 : 28;
  const startDateObj = shiftGameDate(gameYear, gameMonth, gameDay, -spanDays);
  const startLabel = formatShortDate(startDateObj);
  const endLabel = formatShortDate({ year: gameYear, month: gameMonth, day: gameDay });
  const endShortBadge = `${gameMonth + 1}/${gameDay}/${String(gameYear).slice(-2)}`;

  // File upload helpers (keep GIFs animated & videos smooth without ever crashing saves/memory)
  const handleMediaFileUpload = async (
    file: File | undefined,
    opts: { allowVideo?: boolean; maxDim?: number; quality?: number; onLoaded: (url: string, isVideo: boolean) => void }
  ) => {
    if (!file) return;
    try {
      const result = await loadSafeMediaFile(file, {
        allowVideo: opts.allowVideo,
        maxDim: opts.maxDim ?? 800,
        quality: opts.quality ?? 0.8,
      });
      if (!result) {
        showToast(opts.allowVideo ? 'Please choose a photo, GIF, or video.' : 'Please choose an image file.');
        return;
      }
      if (result.isSessionOnly && (result.isVideo || result.isGif)) {
        showToast(`Loaded ${result.isVideo ? 'video' : 'GIF'} smoothly for this session`);
      }
      opts.onLoaded(result.url, result.isVideo);
    } catch {
      showToast('Could not load that file.');
    }
  };

  // Update helpers
  const saveSpotifyProfilePic = (url: string | null) => {
    onUpdateArtist({ ...artist, spotifyProfilePic: url });
    setShowProfilePicSheet(false);
    showToast(url ? 'Spotify profile picture updated' : 'Reset Spotify profile picture');
  };

  const saveSpotifyBio = () => {
    onUpdateArtist({ ...artist, spotifyBio: bioDraft.trim() });
    setShowEditBioModal(false);
    showToast('Spotify bio updated');
  };

  const saveSongCanvas = (songId: string, url: string, isVideo: boolean) => {
    const prev = artist.spotifySongCanvases || {};
    onUpdateArtist({
      ...artist,
      spotifySongCanvases: {
        ...prev,
        [songId]: { url, isVideo },
      },
    });
    setCanvasEditorStep('closed');
    setCanvasDraftUrl(null);
    showToast('Canvas saved to Spotify!');
  };

  const removeSongCanvas = (songId: string) => {
    const prev = { ...(artist.spotifySongCanvases || {}) };
    delete prev[songId];
    onUpdateArtist({ ...artist, spotifySongCanvases: prev });
    showToast('Canvas removed');
  };

  const setCountdownHero = (projectTitle: string, url: string | null, isVideo = false) => {
    const prevAll = artist.spotifyCountdownMedia || {};
    const prevEntry = prevAll[projectTitle] || {};
    onUpdateArtist({
      ...artist,
      spotifyCountdownMedia: {
        ...prevAll,
        [projectTitle]: { ...prevEntry, heroUrl: url, heroIsVideo: isVideo },
      },
    });
    showToast(url ? 'Countdown visual updated' : 'Reset to album cover');
  };

  const addCountdownClip = (projectTitle: string, url: string, isVideo = false) => {
    const prevAll = artist.spotifyCountdownMedia || {};
    const prevEntry = prevAll[projectTitle] || {};
    const newClip = { id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, url, isVideo };
    onUpdateArtist({
      ...artist,
      spotifyCountdownMedia: {
        ...prevAll,
        [projectTitle]: {
          ...prevEntry,
          heroUrl: prevEntry.heroUrl || url,
          heroIsVideo: prevEntry.heroUrl ? prevEntry.heroIsVideo : isVideo,
          clips: [newClip, ...(prevEntry.clips || [])].slice(0, 8),
        },
      },
    });
    showToast('Countdown clip added');
  };

  const removeCountdownClip = (projectTitle: string, clipId: string) => {
    const prevAll = artist.spotifyCountdownMedia || {};
    const prevEntry = prevAll[projectTitle] || {};
    onUpdateArtist({
      ...artist,
      spotifyCountdownMedia: {
        ...prevAll,
        [projectTitle]: {
          ...prevEntry,
          clips: (prevEntry.clips || []).filter(c => c.id !== clipId),
        },
      },
    });
    showToast('Removed clip');
  };

  const buildTracklistTweetCaption = (proj: ProjectGroup): string => {
    const safeTitle = String(proj?.title || 'Untitled Project');
    const trackCount = Array.isArray(proj?.songs) ? proj.songs.length : 0;
    const typeLabel = proj?.type === ReleaseType.EP ? 'EP' : proj?.type === ReleaseType.MIXTAPE ? 'mixtape' : 'album';
    const dateStr = proj?.releaseDate ? formatReleaseDate(proj.releaseDate) : 'soon';
    return `${artist.name || 'Artist'} has officially revealed the tracklist for their upcoming ${typeLabel} ‘${safeTitle}’ (${trackCount} ${trackCount === 1 ? 'track' : 'tracks'}), releasing ${dateStr}.`;
  };

  const handleRevealTracklist = (proj: ProjectGroup) => {
    try {
      if (!proj) return;
      const safeTitle = String(proj.title || '').trim() || 'Untitled Project';
      const prev = artist.spotifyRevealedTracklists && typeof artist.spotifyRevealedTracklists === 'object'
        ? artist.spotifyRevealedTracklists
        : {};
      const existingPic = prev[safeTitle]?.tracklistPic || null;
      const caption = buildTracklistTweetCaption(proj);

      // Open the modal first so mobile Safari paints cleanly without synchronous heavy save thrashing
      setTracklistRevealModal({
        project: { ...proj, title: safeTitle, songs: Array.isArray(proj.songs) ? proj.songs : [] },
        tracklistPic: existingPic,
        caption,
      });

      if (!prev[safeTitle]?.revealed) {
        const revealedDay = gameYear * 365 + gameMonth * 30 + gameDay;
        window.setTimeout(() => {
          try {
            onUpdateArtist({
              ...artist,
              spotifyRevealedTracklists: {
                ...prev,
                [safeTitle]: {
                  revealed: true,
                  tracklistPic: null,
                  revealedDay,
                },
              },
            });
          } catch {
            showToast('Could not save tracklist status right now.');
          }
        }, 0);
      }
    } catch {
      showToast('Could not open tracklist reveal right now.');
    }
  };

  const handlePostTracklistToChartData = () => {
    if (!tracklistRevealModal) return;
    try {
      const { project, tracklistPic, caption } = tracklistRevealModal;
      const safeTitle = String(project?.title || 'Untitled Project');
      const albumCover = project?.coverArt || avatarSrc || '';
      const mediaArr: string[] = [];
      if (albumCover) mediaArr.push(albumCover);
      if (tracklistPic && tracklistPic !== albumCover) mediaArr.push(tracklistPic);

      const reach = getEffectiveArtistReach(artist.stats);
      const rawLikes = Math.max(25, Math.round(reach * 0.045));
      const rawTweet: Tweet = {
        id: `cd-tracklist-${safeTitle.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${Date.now()}`,
        authorHandle: 'chartdata',
        authorName: 'chart data',
        authorAvatar: CHART_DATA_AVATAR,
        content: caption.trim() || buildTracklistTweetCaption(project),
        timestamp: 'Just now',
        likes: rawLikes,
        retweets: Math.max(4, Math.floor(rawLikes * 0.14)),
        replies: Math.max(2, Math.floor(rawLikes * 0.06)),
        views: rawLikes * 22,
        isVerified: true,
        media: mediaArr.length > 0 ? mediaArr : null,
        // Avoid duplicating tracklistPic in headerMedia when media array already contains both images
        headerMedia: mediaArr.length >= 2 ? null : (tracklistPic || null),
      };
      const finalTweet = normalizeTweetEngagement(rawTweet, artist.stats);

      const prevRevealed = artist.spotifyRevealedTracklists && typeof artist.spotifyRevealedTracklists === 'object'
        ? artist.spotifyRevealedTracklists
        : {};
      const nextTweets = [finalTweet, ...(Array.isArray(artist.tweets) ? artist.tweets : [])];

      setTracklistRevealModal(null);
      onUpdateArtist({
        ...artist,
        spotifyRevealedTracklists: {
          ...prevRevealed,
          [safeTitle]: {
            revealed: true,
            // Do not store a second full base64 copy of tracklistPic outside the tweet
            tracklistPic: null,
            revealedDay: gameYear * 365 + gameMonth * 30 + gameDay,
          },
        },
        tweets: nextTweets,
      });
      showToast('@chartdata posted the tracklist reveal!');
    } catch {
      showToast('Could not post tracklist reveal. Try a smaller image.');
    }
  };

  const handleSelectArtistPick = (choice: {
    targetType: 'song' | 'album' | 'playlist' | 'tour';
    targetId: string;
    title: string;
    subtitle: string;
    coverArt: string | null;
  }) => {
    onUpdateArtist({
      ...artist,
      spotifyArtistPick: {
        ...choice,
        comment: pickCommentDraft.trim() || artist.spotifyArtistPick?.comment || '',
        bgImage: pickBgDraft || choice.coverArt || avatarSrc || null,
        expiresLabel: pickExpiryDraft.trim() || undefined,
      },
    });
    setShowEditPickModal(false);
    showToast(`Artist Pick set to "${choice.title}"`);
  };

  const pickChoices = useMemo(() => {
    const items: Array<{
      key: string;
      group: 'albums' | 'songs' | 'playlists';
      targetType: 'song' | 'album' | 'playlist' | 'tour';
      targetId: string;
      title: string;
      subtitle: string;
      coverArt: string | null;
    }> = [];
    upcomingProjects.forEach(p =>
      items.push({
        key: `up-${p.title}`,
        group: 'albums',
        targetType: 'album',
        targetId: p.title,
        title: p.title,
        subtitle: `Countdown • ${p.type}`,
        coverArt: p.coverArt || avatarSrc || null,
      })
    );
    releasedProjects.forEach(p =>
      items.push({
        key: `rel-${p.title}`,
        group: 'albums',
        targetType: 'album',
        targetId: p.title,
        title: p.title,
        subtitle: `${p.type} • New Release`,
        coverArt: p.coverArt || avatarSrc || null,
      })
    );
    releasedSongs.forEach(s =>
      items.push({
        key: `song-${s.id}`,
        group: 'songs',
        targetType: 'song',
        targetId: s.id,
        title: s.title,
        subtitle: 'Single • Song',
        coverArt: s.coverArt || s.originalCoverArt || avatarSrc || null,
      })
    );
    playlistRows.forEach(pl =>
      items.push({
        key: `pl-${pl.id}`,
        group: 'playlists',
        targetType: 'playlist',
        targetId: pl.id,
        title: pl.title,
        subtitle: 'Playlist',
        coverArt: pl.coverArt || avatarSrc || null,
      })
    );
    return items;
  }, [upcomingProjects, releasedProjects, releasedSongs, playlistRows, avatarSrc]);

  const activeSongForCanvas = useMemo(() => {
    return releasedSongs.find(s => s.id === selectedCanvasSongId) || releasedSongs[0] || null;
  }, [releasedSongs, selectedCanvasSongId]);

  const isDarkTab = activeTab === 'profile' || canvasEditorStep !== 'closed';

  // Active Detail Item (Song or Release)
  const activeDetailData = useMemo(() => {
    if (!detailItem) return null;
    if (detailItem.kind === 'song') {
      const song = releasedSongs.find(s => s.id === detailItem.id);
      if (!song) return null;
      const allTime = getSongTotalStreams(song);
      const tfStreams = getSongTimeframeStreams(song, timeframe);
      const tfListeners = tfStreams > 0 ? Math.max(1, Math.round(tfStreams / (1.8 + seededHash(song.id) * 1.4))) : 0;
      const ratio = tfListeners > 0 ? Number((tfStreams / tfListeners).toFixed(1)) : 0;
      const adds = Math.round(tfStreams * 0.08);
      const saves = Math.round(tfStreams * 0.14);
      const pctDelta = Math.round(12 + seededHash(song.id + timeframe) * 155);
      return {
        kind: 'song' as const,
        id: song.id,
        canvasSongId: song.id,
        title: song.title,
        coverArt: song.coverArt || song.originalCoverArt || avatarSrc || null,
        releaseDate: song.releaseDate || null,
        allTimeStreams: allTime,
        tfStreams,
        tfListeners,
        ratio,
        adds,
        saves,
        pctDelta,
      };
    }
    const proj = releasedProjects.find(p => p.title === detailItem.id || p.id === detailItem.id);
    if (!proj) return null;
    const allTime = proj.totalStreams;
    const tfStreams = proj.songs.reduce((acc, s) => acc + (s.status === 'Released' ? getSongTimeframeStreams(s, timeframe) : 0), 0);
    const tfListeners = tfStreams > 0 ? Math.max(1, Math.round(tfStreams / (2.1 + seededHash(proj.title) * 1.6))) : 0;
    const ratio = tfListeners > 0 ? Number((tfStreams / tfListeners).toFixed(1)) : 0;
    const adds = Math.round(tfStreams * 0.09);
    const saves = Math.round(tfStreams * 0.16);
    const pctDelta = Math.round(15 + seededHash(proj.title + timeframe) * 130);
    return {
      kind: 'release' as const,
      id: proj.title,
      canvasSongId: proj.songs.find(s => s.status === 'Released')?.id || '',
      title: proj.title,
      coverArt: proj.coverArt || avatarSrc || null,
      releaseDate: proj.releaseDate || null,
      allTimeStreams: allTime,
      tfStreams,
      tfListeners,
      ratio,
      adds,
      saves,
      pctDelta,
    };
  }, [detailItem, releasedSongs, releasedProjects, timeframe, avatarSrc]);

  const avatarTopRight = (
    <button
      type="button"
      onClick={() => setActiveTab('profile')}
      className="w-9 h-9 rounded-full overflow-hidden border border-black/10 bg-zinc-200 shrink-0 shadow-sm active:scale-95 transition-transform"
      title="Open Artist Profile"
    >
      {avatarSrc ? (
        <img src={avatarSrc} alt={artist.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-zinc-800 text-white text-xs font-black">
          {artist.name.charAt(0)}
        </div>
      )}
    </button>
  );

  // Full-screen Dark Canvas Flow (matches screenshots)
  if (canvasEditorStep !== 'closed' && activeSongForCanvas) {
    const existingCanvas = artist.spotifySongCanvases?.[activeSongForCanvas.id];
    const previewUrl = canvasDraftUrl || existingCanvas?.url || null;
    const previewIsVideo = canvasDraftUrl ? canvasDraftIsVideo : Boolean(existingCanvas?.isVideo);

    if (canvasEditorStep === 'choose') {
      return (
        <div className="fixed inset-0 z-[120] bg-[#121212] text-white flex flex-col max-w-[430px] mx-auto">
          <div className="flex items-center justify-between px-5 pt-10 pb-4">
            <button
              type="button"
              onClick={() => setCanvasEditorStep('preview')}
              className="text-[15px] font-bold text-white/90 hover:text-white"
            >
              Back
            </button>
            <span className="text-[16px] font-extrabold tracking-tight">Choose artwork</span>
            <button
              type="button"
              disabled={!previewUrl}
              onClick={() => {
                if (previewUrl) {
                  saveSongCanvas(activeSongForCanvas.id, previewUrl, previewIsVideo);
                }
              }}
              className={`text-[15px] font-bold ${previewUrl ? 'text-[#a78bfa] hover:text-white' : 'text-white/40'}`}
            >
              Next
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center px-6 overflow-hidden">
            {previewUrl ? (
              <div className="w-[215px] aspect-[9/16] rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
                {previewIsVideo ? (
                  <video src={previewUrl} autoPlay loop muted playsInline onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-full h-full object-cover" />
                ) : (
                  <img src={previewUrl} alt="" className="w-full h-full object-cover" />
                )}
              </div>
            ) : (
              <div className="w-[215px] aspect-[9/16] rounded-2xl border border-dashed border-white/15 bg-white/[0.02] flex items-center justify-center">
                <Film size={36} className="text-white/25" />
              </div>
            )}
          </div>

          <div className="px-6 pb-12 pt-4 space-y-5">
            <div>
              <p className={`font-extrabold text-white whitespace-nowrap truncate ${getOneRowSizeClass(activeSongForCanvas.title, 'lg')}`}>
                {activeSongForCanvas.title}
              </p>
              <p className="text-[14px] font-bold text-white/90 uppercase tracking-wide mt-0.5 truncate">
                {artist.name}
              </p>
            </div>
            <div className="h-px bg-white/15" />
            <div className="text-center space-y-4">
              <p className="text-[15px] font-bold text-white leading-snug max-w-[270px] mx-auto">
                Select a photo or video from your library to use as your Canvas.
              </p>
              <label className="inline-flex items-center justify-center h-12 px-8 rounded-full bg-[#6d28d9] hover:bg-[#7c3aed] text-white text-[15px] font-extrabold cursor-pointer active:scale-95 transition-transform shadow-lg">
                <span>Choose artwork</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    handleMediaFileUpload(f, {
                      allowVideo: true,
                      onLoaded: (url, isVideo) => {
                        setCanvasDraftUrl(url);
                        setCanvasDraftIsVideo(isVideo);
                      },
                    });
                  }}
                />
              </label>
            </div>
          </div>

          {toast && (
            <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[160] bg-white text-black px-4 py-2 rounded-full text-xs font-extrabold shadow-xl">
              {toast}
            </div>
          )}
        </div>
      );
    }

    // Canvas Dark Preview screen (exact screenshot match with purple '+' and Spotify controls)
    return (
      <div className="fixed inset-0 z-[120] bg-[#181818] text-white flex flex-col max-w-[430px] mx-auto overflow-hidden">
        {previewUrl && (
          <div className="absolute inset-0">
            {previewIsVideo ? (
              <video src={previewUrl} autoPlay loop muted playsInline onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-full h-full object-cover" />
            ) : (
              <img src={previewUrl} alt="" className="w-full h-full object-cover" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/15 to-black/80" />
          </div>
        )}

        <div className="relative z-10 flex items-center justify-between px-5 pt-10">
          <button
            type="button"
            onClick={() => {
              setCanvasEditorStep('closed');
              setCanvasDraftUrl(null);
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10"
          >
            <X size={28} strokeWidth={2.2} />
          </button>
          {existingCanvas && (
            <button
              type="button"
              onClick={() => {
                removeSongCanvas(activeSongForCanvas.id);
                setCanvasDraftUrl(null);
              }}
              className="px-3 py-1.5 rounded-full bg-black/60 border border-white/20 text-xs font-bold text-red-300 flex items-center gap-1"
            >
              <Trash2 size={13} />
              <span>Remove</span>
            </button>
          )}
        </div>

        <div className="relative z-10 flex-1 flex items-center justify-center">
          <button
            type="button"
            onClick={() => setCanvasEditorStep('choose')}
            className="w-24 h-24 rounded-full flex items-center justify-center active:scale-95 transition-transform"
            title="Choose Canvas artwork"
          >
            <Plus size={78} strokeWidth={2.4} style={{ color: S4A_PURPLE }} className="drop-shadow-[0_4px_24px_rgba(109,40,217,0.65)]" />
          </button>
        </div>

        <div className="relative z-10 px-6 pb-10 space-y-5">
          <div>
            <p className={`font-extrabold text-white whitespace-nowrap truncate ${getOneRowSizeClass(activeSongForCanvas.title, 'lg')}`}>
              {activeSongForCanvas.title}
            </p>
            <p className="text-[14px] font-bold text-white/90 uppercase tracking-wide mt-0.5 truncate">
              {artist.name}
            </p>
          </div>
          <div className="h-[2px] bg-white/25 rounded-full" />
          <div className="flex items-center justify-between px-1 text-white/90">
            <Shuffle size={22} />
            <SkipBack size={28} fill="currentColor" />
            <div className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-lg">
              <Play size={28} fill="currentColor" className="ml-1" />
            </div>
            <SkipForward size={28} fill="currentColor" />
            <Repeat size={22} />
          </div>
          <div className="flex items-center justify-between text-white/75 pt-1">
            <Laptop size={18} />
            <ListMusic size={18} />
          </div>
        </div>
      </div>
    );
  }

  // Countdown Page Editor Drawer
  const editingProject = editingCountdownTitle
    ? upcomingProjects.find(p => p.title === editingCountdownTitle) || null
    : null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col max-w-[430px] mx-auto overflow-hidden ${
        isDarkTab ? 'bg-[#121212] text-white' : 'bg-white text-[#111111]'
      }`}
    >
      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar pb-28">
        {/* ======================================================= */}
        {/* 1. HOME TAB (Warm Pastel Hero + Live Listening Now) */}
        {/* ======================================================= */}
        {activeTab === 'home' && (
          <div className="min-h-full bg-white">
            {/* Warm yellow/pastel hero matching Spotify for Artists reference */}
            <div className="bg-[#f9e79f] px-5 pt-9 pb-7 text-[#2d3436]">
              <div className="flex items-center justify-between mb-6">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/10 hover:bg-black/15 text-[#111111] text-[12px] font-extrabold active:scale-95 transition-transform"
                >
                  <ChevronLeft size={16} />
                  <span>Home</span>
                </button>
                {avatarTopRight}
              </div>

              {latestRelease ? (
                <>
                  <div className="flex items-start gap-4 mb-5">
                    <div className="w-[88px] h-[88px] rounded-md overflow-hidden shadow-lg bg-black/10 shrink-0">
                      {(latestRelease.coverArt || avatarSrc) ? (
                        <img
                          src={latestRelease.coverArt || avatarSrc}
                          alt={latestRelease.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Music size={28} className="text-black/40" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5 space-y-1.5">
                      <span className="inline-block px-2 py-0.5 rounded-[3px] bg-[#2d3436] text-[#f9e79f] text-[9px] font-black uppercase tracking-widest">
                        Live
                      </span>
                      <p className="text-[10px] font-black uppercase tracking-wider text-[#2d3436]/75">
                        Latest Release • {latestRelease.type}
                      </p>
                      <h2
                        className={`font-extrabold text-[#1f2937] leading-tight whitespace-nowrap truncate ${getOneRowSizeClass(
                          latestRelease.title,
                          'md'
                        )}`}
                      >
                        {latestRelease.title}
                      </h2>
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center gap-3">
                      <span className="text-[38px] font-black tracking-tight leading-none text-[#2d3436] tabular-nums">
                        {fmtExact(latestRelease.totalStreams)}
                      </span>
                      <div className="flex-1 h-[2px] bg-[#2d3436]/45 mt-1" />
                    </div>
                    <p className="text-[28px] font-extrabold leading-[1.08] tracking-tight text-[#2d3436]">
                      all time streams
                      <br />
                      for this release
                    </p>
                  </div>
                </>
              ) : (
                <div className="space-y-2 py-4">
                  <span className="inline-block px-2 py-0.5 rounded-[3px] bg-[#2d3436] text-[#f9e79f] text-[9px] font-black uppercase tracking-widest">
                    Spotify for Artists
                  </span>
                  <h2 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#2d3436]">
                    Welcome, {artist.name}
                  </h2>
                  <p className="text-[14px] font-semibold text-[#2d3436]/80">
                    Release music to track streams, audience stats, Canvas visuals, and countdown pages here.
                  </p>
                </div>
              )}
            </div>

            {/* Realistic "people listening now" bar (ONLY live number in app!) */}
            <div className="px-5 py-4 border-b border-black/[0.06] flex items-center gap-3 bg-white">
              <div className="flex items-end gap-[2.5px] h-5 shrink-0">
                <span className="w-[3px] h-2.5 bg-[#111111] rounded-full animate-pulse" />
                <span className="w-[3px] h-5 bg-[#111111] rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
                <span className="w-[3px] h-3 bg-[#111111] rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
                <span className="w-[3px] h-4 bg-[#111111] rounded-full animate-pulse" style={{ animationDelay: '450ms' }} />
              </div>
              <p className="text-[15px] font-extrabold text-[#111111] tabular-nums">
                {fmtExact(peopleListeningNow)} {peopleListeningNow === 1 ? 'person' : 'people'} listening now
              </p>
            </div>

            {/* Last 7 days quick metrics */}
            <div className="px-5 py-5 border-b border-black/[0.06]">
              <p className="text-[10.5px] font-black uppercase tracking-wider text-[#6b7280] mb-3">
                Last 7 days
              </p>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('audience')}
                  className="text-left active:opacity-70"
                >
                  <p className="text-[20px] font-black text-[#111111] tabular-nums leading-tight">
                    {fmtCompact(last7DaysListeners)}
                  </p>
                  <p className="text-[12px] font-semibold text-[#6b7280] mt-0.5">listeners</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('music');
                    setMusicSubTab('songs');
                  }}
                  className="text-left active:opacity-70"
                >
                  <p className="text-[20px] font-black text-[#111111] tabular-nums leading-tight">
                    {fmtCompact(last7DaysStreams)}
                  </p>
                  <p className="text-[12px] font-semibold text-[#6b7280] mt-0.5">streams</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="text-left active:opacity-70"
                >
                  <p className="text-[20px] font-black text-[#111111] tabular-nums leading-tight">
                    {fmtCompact(spotifyFollowers)}
                  </p>
                  <p className="text-[12px] font-semibold text-[#6b7280] mt-0.5">followers</p>
                </button>
              </div>
            </div>

            {/* Quick Upcoming Alert Card if player has scheduled releases */}
            {upcomingProjects.length > 0 && (
              <div className="px-5 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('music');
                    setMusicSubTab('upcoming');
                  }}
                  className="w-full rounded-2xl bg-[#f5f3ff] border border-[#ddd6fe] p-4 flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
                >
                  <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#ede9fe] shrink-0">
                    {(upcomingProjects[0].coverArt || avatarSrc) ? (
                      <img src={upcomingProjects[0].coverArt || avatarSrc} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Calendar size={22} className="m-auto mt-3 text-[#6d28d9]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-black uppercase tracking-wider text-[#6d28d9]">
                      Upcoming Countdown
                    </p>
                    <p className={`font-extrabold text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(upcomingProjects[0].title, 'sm')}`}>
                      {upcomingProjects[0].title}
                    </p>
                    <p className="text-[12px] font-semibold text-[#6b7280]">
                      Edit video/GIF &amp; reveal tracklist
                    </p>
                  </div>
                  <ChevronRight size={20} className="text-[#6d28d9] shrink-0" />
                </button>
              </div>
            )}

            {/* Your top songs (total streams ONLY — no live counters!) */}
            <div className="px-5 py-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[18px] font-extrabold text-[#111111] tracking-tight">Your top songs</h3>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('music');
                    setMusicSubTab('songs');
                  }}
                  className="text-[12.5px] font-bold text-[#6d28d9]"
                >
                  See all
                </button>
              </div>
              {releasedSongs.length === 0 ? (
                <p className="text-[13.5px] font-medium text-[#6b7280] py-3">
                  Your released songs and total streams will show up here.
                </p>
              ) : (
                <div className="space-y-3">
                  {releasedSongs.slice(0, 5).map((song, idx) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => {
                        setActiveTab('music');
                        setDetailItem({ kind: 'song', id: song.id });
                      }}
                      className="w-full flex items-center gap-3 text-left active:opacity-75"
                    >
                      <span className="w-4 text-[13px] font-bold text-[#6b7280] tabular-nums">{idx + 1}</span>
                      <div className="w-11 h-11 rounded-md overflow-hidden bg-zinc-200 shrink-0">
                        {(song.coverArt || song.originalCoverArt || avatarSrc) && (
                          <img
                            src={song.coverArt || song.originalCoverArt || avatarSrc}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`font-bold text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(song.title, 'sm')}`}>
                          {song.title}
                        </p>
                        <p className="text-[12px] font-medium text-[#6b7280]">Total streams</p>
                      </div>
                      <span className="text-[14px] font-extrabold text-[#111111] tabular-nums">
                        {fmtExact(getSongTotalStreams(song))}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ======================================================= */}
        {/* 2. MUSIC TAB (Songs / Releases / Playlists / Upcoming + Detail) */}
        {/* ======================================================= */}
        {activeTab === 'music' && activeDetailData && (
          <div className="min-h-full bg-white">
            {/* Pastel tinted header matching real Spotify for Artists detail page */}
            <div className="bg-gradient-to-b from-[#f3e7ea] via-[#f8eff2] to-[#fbf4f6] px-5 pt-9 pb-7">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="w-10 h-10 rounded-full bg-white/85 shadow-sm flex items-center justify-center active:scale-95"
                >
                  <ChevronLeft size={22} />
                </button>
                <span className={`font-bold text-[#111111] whitespace-nowrap truncate px-3 ${getOneRowSizeClass(activeDetailData.title, 'sm')}`}>
                  {activeDetailData.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (activeDetailData.canvasSongId) {
                      setSelectedCanvasSongId(activeDetailData.canvasSongId);
                      setCanvasEditorStep('preview');
                    }
                  }}
                  className="w-10 h-10 rounded-full bg-white/85 shadow-sm flex items-center justify-center active:scale-95"
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>

              <div className="flex flex-col items-center text-center mt-5">
                <div className="w-[152px] h-[152px] rounded-lg overflow-hidden shadow-xl bg-zinc-200">
                  {activeDetailData.coverArt && (
                    <img
                      src={activeDetailData.coverArt}
                      alt={activeDetailData.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <h1 className={`font-black text-[#111111] tracking-tight mt-5 px-2 leading-tight ${getOneRowSizeClass(activeDetailData.title, 'lg')}`}>
                  {activeDetailData.title}
                </h1>
                <p className="text-[13.5px] font-bold text-[#5b5557] mt-1">
                  Released: {formatReleaseDate(activeDetailData.releaseDate)}
                </p>

                <div className="flex items-center gap-1.5 mt-4 text-[22px] font-black text-[#111111] tabular-nums">
                  <span className="inline-flex items-center justify-center w-5 h-5 border-2 border-[#111111] rounded-[4px] text-[10px]">
                    ♪
                  </span>
                  <span>{fmtExact(activeDetailData.allTimeStreams)}</span>
                </div>
                <p className="text-[12.5px] font-bold text-[#5b5557] mt-0.5">All-time streams</p>
              </div>
            </div>

            <div className="px-5 py-5 space-y-6">
              {/* + Canvas Black Pill */}
              {activeDetailData.canvasSongId && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCanvasSongId(activeDetailData.canvasSongId);
                      setCanvasEditorStep('preview');
                    }}
                    className="h-12 px-8 rounded-full bg-[#111111] text-white text-[15px] font-extrabold inline-flex items-center gap-2.5 shadow-md active:scale-95 transition-transform"
                  >
                    <Plus size={20} strokeWidth={2.3} />
                    <span>{artist.spotifySongCanvases?.[activeDetailData.canvasSongId] ? 'Edit Canvas' : 'Canvas'}</span>
                  </button>
                </div>
              )}

              {/* Timeframe Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowDetailTimeMenu(!showDetailTimeMenu)}
                  className="w-full h-11 px-4 rounded-full bg-[#f3f4f6] flex items-center justify-between text-[14px] font-extrabold text-[#111111]"
                >
                  <span>{TIMEFRAME_LABELS[timeframe]}</span>
                  <ChevronDown size={18} />
                </button>
                {showDetailTimeMenu && (
                  <div className="absolute left-0 right-0 top-12 z-30 bg-white rounded-2xl shadow-2xl border border-black/10 py-1.5">
                    {(['7d', '28d', '12m', 'all'] as TimeframeKey[]).map(tf => (
                      <button
                        key={tf}
                        type="button"
                        onClick={() => {
                          setTimeframe(tf);
                          setShowDetailTimeMenu(false);
                        }}
                        className="w-full px-4 py-2.5 text-left text-[14px] font-bold flex items-center gap-2.5 hover:bg-black/5"
                      >
                        <Check size={16} className={timeframe === tf ? 'text-[#111111]' : 'opacity-0'} />
                        <span>{TIMEFRAME_LABELS[tf]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Streams Horizontal Metric Selector */}
              <div className="space-y-3">
                <h2 className="text-[20px] font-black text-[#111111] tracking-tight">
                  {detailMetric === 'streams' ? 'Streams' : detailMetric === 'listeners' ? 'Listeners' : detailMetric === 'ratio' ? 'Streams / Listener' : detailMetric === 'adds' ? 'Playlist adds' : 'Saves'}
                </h2>
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {[
                    { key: 'streams' as const, label: 'Streams', val: fmtExact(activeDetailData.tfStreams) },
                    { key: 'listeners' as const, label: 'Listeners', val: fmtExact(activeDetailData.tfListeners) },
                    { key: 'ratio' as const, label: 'Streams / listener', val: String(activeDetailData.ratio) },
                    { key: 'adds' as const, label: 'Playlist adds', val: fmtExact(activeDetailData.adds) },
                    { key: 'saves' as const, label: 'Saves', val: fmtExact(activeDetailData.saves) },
                  ].map(card => {
                    const active = detailMetric === card.key;
                    return (
                      <button
                        key={card.key}
                        type="button"
                        onClick={() => setDetailMetric(card.key)}
                        className={`min-w-[136px] rounded-xl p-3 text-left shrink-0 transition-colors ${
                          active ? 'bg-[#2563eb] text-white' : 'bg-[#f4f5f7] text-[#111111]'
                        }`}
                      >
                        <p className={`text-[12px] font-bold ${active ? 'text-white/95' : 'text-[#374151]'}`}>{card.label}</p>
                        <p className="text-[19px] font-black mt-0.5 tabular-nums">{card.val}</p>
                        <span className={`inline-flex items-center gap-0.5 mt-2 px-1.5 py-0.5 rounded bg-white text-[11px] font-extrabold text-[#16a34a]`}>
                          ▲ {activeDetailData.pctDelta}%
                        </span>
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const activeVal =
                    detailMetric === 'listeners'
                      ? activeDetailData.tfListeners
                      : detailMetric === 'adds'
                      ? activeDetailData.adds
                      : detailMetric === 'saves'
                      ? activeDetailData.saves
                      : activeDetailData.tfStreams;
                  const lastVal = Math.max(0, Math.round(activeVal / (1 + activeDetailData.pctDelta / 100)));
                  const series = buildSeries(activeVal, `${activeDetailData.id}-${detailMetric}-${timeframe}`);
                  return (
                    <SmoothBlueAreaChart
                      values={series}
                      startLabel={startLabel}
                      endLabel={endLabel}
                      endPointLabel={`${endShortBadge} • ${fmtCompact(series[series.length - 1] || 0)}`}
                      lastPeriodTotal={lastVal}
                      thisPeriodTotal={activeVal}
                    />
                  );
                })()}
              </div>

              {/* Source of streams */}
              <div className="space-y-3">
                <h2 className="text-[20px] font-black text-[#111111] tracking-tight">Source of streams</h2>
                <p className="text-[12.5px] font-bold text-[#6b7280] -mt-2">{TIMEFRAME_LABELS[timeframe]}</p>
                <div className="space-y-2.5">
                  <p className="text-[15px] font-extrabold">All active sources - {sourceBreakdown.active}%</p>
                  {[
                    { label: 'Artist profile and catalog', pct: sourceBreakdown.profileCatalog },
                    { label: "Listener's own playlists and library", pct: sourceBreakdown.ownLibrary },
                    { label: "Listener's queue", pct: sourceBreakdown.queue },
                  ].map(row => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-[13.5px] font-bold">
                        <span>{row.label}</span>
                        <span className="tabular-nums">{row.pct}%</span>
                      </div>
                      <div className="h-3 rounded-sm bg-transparent">
                        <div className="h-full rounded-[3px] bg-[#ef7c45]" style={{ width: `${Math.max(2, row.pct)}%` }} />
                      </div>
                    </div>
                  ))}
                  <p className="text-[15px] font-extrabold pt-2">All programmed sources - {sourceBreakdown.programmed}%</p>
                  {[
                    { label: 'Editorial and personalized editorial playlists', pct: sourceBreakdown.editorial },
                    { label: 'Personalized playlists, autoplay and mixes', pct: sourceBreakdown.personalized },
                    { label: "Other listeners' playlists", pct: sourceBreakdown.otherPlaylists },
                  ].map(row => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-[13.5px] font-bold">
                        <span className="pr-3">{row.label}</span>
                        <span className="tabular-nums">{row.pct}%</span>
                      </div>
                      <div className="h-3 rounded-sm bg-transparent">
                        <div className="h-full rounded-[3px] bg-[#ef7c45]" style={{ width: `${Math.max(1.5, row.pct)}%` }} />
                      </div>
                    </div>
                  ))}
                  <p className="text-[15px] font-extrabold pt-2">Other - {sourceBreakdown.other}%</p>
                </div>
              </div>

              {/* Top Countries */}
              <div className="space-y-2.5">
                <div className="flex items-end justify-between">
                  <div>
                    <h2 className="text-[20px] font-black text-[#111111] tracking-tight">Top countries</h2>
                    <p className="text-[12.5px] font-bold text-[#6b7280]">{TIMEFRAME_LABELS[timeframe]}</p>
                  </div>
                  <span className="text-[12px] font-bold text-[#6b7280]">Streams</span>
                </div>
                <div className="space-y-3 pt-1">
                  {countryRows.slice(0, 5).map((c, idx) => (
                    <div key={c.code} className="flex items-center justify-between text-[15px]">
                      <div className="flex items-center gap-4">
                        <span className="w-4 text-[#6b7280] font-bold tabular-nums">{idx + 1}</span>
                        <span className="font-extrabold text-[#111111]">{c.name}</span>
                      </div>
                      <span className="font-extrabold text-[#111111] tabular-nums">
                        {fmtExact(Math.round(activeDetailData.tfStreams * (c.streams / Math.max(1, totalCatalogStreams || 1)) || c.streams))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Cities */}
              <div className="space-y-2.5">
                <div className="flex items-end justify-between">
                  <div>
                    <h2 className="text-[20px] font-black text-[#111111] tracking-tight">Top cities</h2>
                    <p className="text-[12.5px] font-bold text-[#6b7280]">{TIMEFRAME_LABELS[timeframe]}</p>
                  </div>
                  <span className="text-[12px] font-bold text-[#6b7280]">Streams</span>
                </div>
                <div className="space-y-3 pt-1">
                  {cityRows.slice(0, 5).map((c, idx) => (
                    <div key={c.city} className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <span className="w-4 text-[#6b7280] font-bold text-[14px] tabular-nums">{idx + 1}</span>
                        <div>
                          <p className="font-extrabold text-[15px] text-[#111111] leading-tight">{c.city}</p>
                          <p className="text-[13px] font-semibold text-[#6b7280]">{c.country}</p>
                        </div>
                      </div>
                      <span className="font-extrabold text-[15px] text-[#111111] tabular-nums">
                        {fmtExact(c.streams)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Playlists */}
              <div className="space-y-3">
                <div className="flex items-end justify-between">
                  <div>
                    <h2 className="text-[20px] font-black text-[#111111] tracking-tight">Top playlists</h2>
                    <p className="text-[12.5px] font-bold text-[#6b7280]">{TIMEFRAME_LABELS[timeframe]}</p>
                  </div>
                  <span className="text-[12px] font-bold text-[#6b7280]">Streams</span>
                </div>
                {activeDetailData.tfListeners < 15 && (artist.playlistPlacements || []).length === 0 ? (
                  <div className="relative py-2">
                    <div className="space-y-3 opacity-75">
                      {[1, 2, 3, 4].map(n => (
                        <div key={n} className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded bg-[#e5e7eb]" />
                          <div className="h-3.5 w-36 rounded bg-[#e5e7eb]" />
                          <div className="h-3.5 w-10 rounded bg-[#e5e7eb] ml-auto" />
                        </div>
                      ))}
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center px-3">
                      <div className="bg-white rounded-xl border border-black/10 shadow-lg px-5 py-4 text-center">
                        <p className="text-[14px] font-extrabold text-[#111111]">
                          You’ll see stats when you reach multiple listeners on a playlist
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {playlistRows.slice(0, 5).map(pl => (
                      <div key={pl.id} className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded overflow-hidden bg-gradient-to-br from-indigo-500 to-purple-600 shrink-0 flex items-center justify-center text-white text-xs font-black">
                          {pl.coverArt ? (
                            <img src={pl.coverArt} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <ListMusic size={18} />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`font-extrabold text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(pl.title, 'sm')}`}>{pl.title}</p>
                          <p className="text-[12.5px] font-semibold text-[#6b7280]">{pl.subtitle}</p>
                        </div>
                        <span className="font-extrabold text-[14.5px] text-[#111111] tabular-nums">{fmtExact(pl.streams)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'music' && !activeDetailData && (
          <div className="min-h-full bg-white px-5 pt-10 pb-8">
            <div className="flex items-center justify-between mb-3">
              <h1 className="text-[32px] font-black tracking-tight text-[#111111]">Music</h1>
              {avatarTopRight}
            </div>

            {/* Horizontal Sub-tabs */}
            <div className="flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-black/[0.06] pb-2.5 mb-5">
              {([
                { key: 'songs', label: 'Songs' },
                { key: 'releases', label: 'Releases' },
                { key: 'playlists', label: 'Playlists' },
                { key: 'upcoming', label: 'Upcoming' },
              ] as Array<{ key: MusicSubTab; label: string }>).map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setMusicSubTab(tab.key);
                    setShowSortMenu(false);
                    setShowTimeMenu(false);
                  }}
                  className={`relative text-[17px] font-extrabold whitespace-nowrap pb-1 transition-colors ${
                    musicSubTab === tab.key ? 'text-[#111111]' : 'text-[#6b7280]'
                  }`}
                >
                  {tab.label}
                  {musicSubTab === tab.key && (
                    <span className="absolute left-0 right-0 -bottom-[10px] h-[2.5px] bg-[#111111] rounded-full" />
                  )}
                </button>
              ))}
            </div>

            {/* Sort & Timeframe Pills (Songs / Releases / Playlists) */}
            {musicSubTab !== 'upcoming' && (
              <div className="grid grid-cols-2 gap-3 mb-6 relative">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSortMenu(!showSortMenu);
                      setShowTimeMenu(false);
                    }}
                    className="w-full h-11 px-4 rounded-full bg-[#f4f5f7] flex items-center justify-between text-[14px] font-extrabold text-[#111111]"
                  >
                    <span className="truncate">
                      {musicSubTab === 'playlists'
                        ? playlistSort === 'streams' ? 'Streams' : 'Date added'
                        : musicSort === 'date' ? 'Release date' : musicSort.charAt(0).toUpperCase() + musicSort.slice(1)}
                    </span>
                    <ChevronDown size={17} />
                  </button>
                  {showSortMenu && (
                    <div className="absolute left-0 top-12 w-48 z-30 bg-white rounded-2xl shadow-2xl border border-black/10 py-1.5">
                      {musicSubTab === 'playlists'
                        ? ([
                            { key: 'streams', label: 'Streams' },
                            { key: 'date', label: 'Date added' },
                          ] as const).map(opt => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                setPlaylistSort(opt.key);
                                setShowSortMenu(false);
                              }}
                              className="w-full px-4 py-2.5 text-left text-[14px] font-bold flex items-center gap-2.5 hover:bg-black/5"
                            >
                              <Check size={16} className={playlistSort === opt.key ? 'text-[#111111]' : 'opacity-0'} />
                              <span>{opt.label}</span>
                            </button>
                          ))
                        : ([
                            { key: 'listeners', label: 'Listeners' },
                            { key: 'streams', label: 'Streams' },
                            { key: 'views', label: 'Views' },
                            { key: 'saves', label: 'Saves' },
                            { key: 'date', label: 'Release date' },
                          ] as const).map(opt => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                setMusicSort(opt.key);
                                setShowSortMenu(false);
                              }}
                              className="w-full px-4 py-2.5 text-left text-[14px] font-bold flex items-center gap-2.5 hover:bg-black/5"
                            >
                              <Check size={16} className={musicSort === opt.key ? 'text-[#111111]' : 'opacity-0'} />
                              <span>{opt.label}</span>
                            </button>
                          ))}
                    </div>
                  )}
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTimeMenu(!showTimeMenu);
                      setShowSortMenu(false);
                    }}
                    className="w-full h-11 px-4 rounded-full bg-[#f4f5f7] flex items-center justify-between text-[14px] font-extrabold text-[#111111]"
                  >
                    <span className="truncate">{TIMEFRAME_LABELS[timeframe]}</span>
                    <ChevronDown size={17} />
                  </button>
                  {showTimeMenu && (
                    <div className="absolute right-0 top-12 w-52 z-30 bg-white rounded-2xl shadow-2xl border border-black/10 py-1.5">
                      {(['24h', '7d', '28d', '12m', 'all'] as TimeframeKey[]).map(tf => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => {
                            setTimeframe(tf);
                            setShowTimeMenu(false);
                          }}
                          className="w-full px-4 py-2.5 text-left text-[14px] font-bold flex items-center gap-2.5 hover:bg-black/5"
                        >
                          <Check size={16} className={timeframe === tf ? 'text-[#111111]' : 'opacity-0'} />
                          <span>{TIMEFRAME_LABELS[tf]}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Songs List */}
            {musicSubTab === 'songs' && (
              <div>
                <div className="flex items-center justify-between text-[12.5px] font-bold text-[#6b7280] mb-3">
                  <span>{TIMEFRAME_LABELS[timeframe]}</span>
                  <span>{musicSort === 'date' ? 'Total streams' : 'Streams'}</span>
                </div>
                {sortedSongs.length === 0 ? (
                  <p className="text-center text-[14px] font-semibold text-[#6b7280] py-10">
                    Songs appear here once they go live on Spotify.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {sortedSongs.map(song => (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => setDetailItem({ kind: 'song', id: song.id })}
                        className="w-full flex items-center gap-3 text-left active:opacity-75"
                      >
                        <div className="w-12 h-12 rounded-md overflow-hidden bg-zinc-200 shrink-0">
                          {(song.coverArt || song.originalCoverArt || avatarSrc) && (
                            <img
                              src={song.coverArt || song.originalCoverArt || avatarSrc}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`font-extrabold text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(song.title, 'sm')}`}>
                            {song.title}
                          </p>
                          <p className="text-[12.5px] font-semibold text-[#6b7280] truncate">
                            {song.releaseType || 'Single'} • {fmtExact(getSongTotalStreams(song))} total
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[14.5px] font-extrabold text-[#111111] tabular-nums">
                            {fmtExact(timeframe === 'all' ? getSongTotalStreams(song) : getSongTimeframeStreams(song, timeframe))}
                          </span>
                          <ChevronRight size={17} className="text-[#6b7280]" />
                        </div>
                      </button>
                    ))}
                    <p className="text-center text-[12px] font-bold text-[#6b7280] pt-4">
                      Showing {sortedSongs.length} released {sortedSongs.length === 1 ? 'song' : 'songs'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Releases List */}
            {musicSubTab === 'releases' && (
              <div>
                <div className="flex items-center justify-between text-[12.5px] font-bold text-[#6b7280] mb-3">
                  <span>{TIMEFRAME_LABELS[timeframe]}</span>
                  <span>Streams</span>
                </div>
                {sortedReleases.length === 0 ? (
                  <p className="text-center text-[14px] font-semibold text-[#6b7280] py-10">
                    Releases appear here once they go live on Spotify.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {sortedReleases.map(rel => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setDetailItem({ kind: 'release', id: rel.title })}
                        className="w-full flex items-center gap-3 text-left active:opacity-75"
                      >
                        <div className="w-12 h-12 rounded-md overflow-hidden bg-zinc-200 shrink-0">
                          {(rel.coverArt || avatarSrc) && (
                            <img src={rel.coverArt || avatarSrc} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`font-extrabold text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(rel.title, 'sm')}`}>
                            {rel.title}
                          </p>
                          <p className="text-[13px] font-semibold text-[#6b7280]">{rel.type}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[14.5px] font-extrabold text-[#111111] tabular-nums">
                            {fmtExact(rel.totalStreams)}
                          </span>
                          <ChevronRight size={17} className="text-[#6b7280]" />
                        </div>
                      </button>
                    ))}
                    <p className="text-center text-[12.5px] font-bold text-[#6b7280] pt-4">
                      Releases appear here once they go live on Spotify.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Playlists List */}
            {musicSubTab === 'playlists' && (
              <div>
                <div className="flex items-center justify-between text-[12.5px] font-bold text-[#6b7280] mb-3">
                  <span>{TIMEFRAME_LABELS[timeframe]}</span>
                  <span>Streams</span>
                </div>
                <div className="space-y-4">
                  {playlistRows.map((pl, idx) => (
                    <div key={pl.id} className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-md overflow-hidden shrink-0 flex items-center justify-center ${
                          pl.title === 'Release Radar'
                            ? 'bg-gradient-to-br from-[#e0e7ff] to-[#c7d2fe] text-[#4338ca]'
                            : pl.title === 'Radio'
                            ? 'bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] text-white'
                            : pl.title === 'Mixes'
                            ? 'bg-[#111111] text-[#22c55e]'
                            : 'bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white'
                        }`}
                      >
                        {pl.coverArt ? (
                          <img src={pl.coverArt} alt="" className="w-full h-full object-cover" />
                        ) : pl.title === 'Radio' ? (
                          <span className="text-[10px] font-black">Radio</span>
                        ) : pl.title === 'Release Radar' ? (
                          <Sparkles size={18} />
                        ) : (
                          <Music size={18} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`font-extrabold text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(pl.title, 'sm')}`}>
                          {pl.title}
                        </p>
                        <p className="text-[13px] font-semibold text-[#6b7280] truncate">{pl.subtitle}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[14.5px] font-extrabold text-[#111111] tabular-nums">
                          {fmtExact(pl.streams)}
                        </span>
                        {idx > 0 && pl.isEditorial && <ChevronRight size={17} className="text-[#6b7280]" />}
                      </div>
                    </div>
                  ))}
                  <p className="text-center text-[12px] font-bold text-[#6b7280] pt-4">
                    Showing {playlistRows.length} playlists • Playlists appear the day after multiple listeners play
                  </p>
                </div>
              </div>
            )}

            {/* Upcoming (Countdown Page Editor + Reveal Tracklist!) */}
            {musicSubTab === 'upcoming' && (
              <div>
                {upcomingProjects.length === 0 ? (
                  <div className="relative py-6">
                    <div className="space-y-5">
                      {[1, 2, 3, 4, 5].map(n => (
                        <div key={n} className="flex items-center gap-3.5">
                          <div className="w-14 h-14 rounded-md bg-[#ececec] shrink-0" />
                          <div className="space-y-2 flex-1">
                            <div className="h-3.5 w-44 rounded bg-[#ececec]" />
                            <div className="h-3 w-20 rounded bg-[#ececec]" />
                          </div>
                          <div className="h-3.5 w-12 rounded bg-[#ececec]" />
                        </div>
                      ))}
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center px-2">
                      <div className="bg-white rounded-xl border border-black/10 shadow-[0_12px_36px_rgba(0,0,0,0.12)] px-6 py-5 text-center max-w-[320px]">
                        <p className="text-[16px] font-extrabold text-[#111111] leading-snug">
                          When you have unreleased music you’ll find it here.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {upcomingProjects.map(proj => {
                      const cd = artist.spotifyCountdownMedia?.[proj.title] || {};
                      const revealed = Boolean(artist.spotifyRevealedTracklists?.[proj.title]?.revealed);
                      const isExpanded = editingProject?.title === proj.title;

                      return (
                        <div key={proj.id} className="rounded-2xl border border-black/10 bg-[#fafafa] overflow-hidden shadow-sm">
                          <div className="p-4 flex items-center gap-3.5">
                            <div className="w-16 h-16 rounded-lg overflow-hidden bg-zinc-200 shrink-0 shadow relative">
                              {cd.heroUrl && isExpanded ? (
                                cd.heroIsVideo ? (
                                  <video src={cd.heroUrl} autoPlay loop muted playsInline onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-full h-full object-cover" />
                                ) : (
                                  <img
                                    src={cd.heroUrl}
                                    alt=""
                                    decoding="async"
                                    onError={(e) => {
                                      const fallback = proj.coverArt || avatarSrc || '';
                                      if (fallback && e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                                      else e.currentTarget.style.display = 'none';
                                    }}
                                    className="w-full h-full object-cover"
                                  />
                                )
                              ) : (proj.coverArt || avatarSrc) ? (
                                <>
                                  <img src={proj.coverArt || avatarSrc} alt="" decoding="async" className="w-full h-full object-cover" />
                                  {cd.heroUrl && (
                                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                                      <Film size={16} className="text-white" />
                                    </div>
                                  )}
                                </>
                              ) : (
                                <div className="w-full h-full bg-zinc-800" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="inline-block px-2 py-0.5 rounded-full bg-[#ede9fe] text-[#6d28d9] text-[9.5px] font-black uppercase tracking-wider mb-1">
                                Countdown • {proj.type}
                              </span>
                              <p className={`font-black text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(proj.title, 'sm')}`}>
                                {proj.title}
                              </p>
                              <p className="text-[12px] font-semibold text-[#6b7280]">
                                Releases {formatReleaseDate(proj.releaseDate)} • {proj.songs.length} tracks
                              </p>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="px-4 pb-4 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingCountdownTitle(isExpanded ? null : proj.title)}
                              className="flex-1 min-w-[140px] h-10 px-3 rounded-full bg-[#111111] text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-95"
                            >
                              <Film size={14} />
                              <span>{isExpanded ? 'Done Editing' : 'Edit Countdown'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevealTracklist(proj)}
                              className="flex-1 min-w-[140px] h-10 px-3 rounded-full bg-[#6d28d9] text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-95"
                            >
                              <Eye size={14} />
                              <span>{revealed ? 'Post Tracklist' : 'Reveal Tracklist'}</span>
                            </button>
                          </div>

                          {/* Expanded Countdown Page Editor */}
                          {isExpanded && (
                            <div className="border-t border-black/10 bg-white p-4 space-y-4">
                              {/* Hero Video / GIF / Photo */}
                              <div className="space-y-2">
                                <p className="text-[12px] font-black uppercase tracking-wider text-[#6b7280]">
                                  Countdown Hero (Video, GIF, or Photo)
                                </p>
                                <div className="flex gap-2">
                                  <label className="flex-1 h-10 rounded-xl bg-[#f4f5f7] hover:bg-[#e5e7eb] text-[12.5px] font-extrabold text-[#111111] flex items-center justify-center gap-2 cursor-pointer">
                                    <Upload size={14} />
                                    <span>Upload Video / GIF</span>
                                    <input
                                      type="file"
                                      accept="image/*,image/gif,video/*"
                                      className="hidden"
                                      onChange={e => {
                                        const f = e.target.files?.[0];
                                        e.target.value = '';
                                        handleMediaFileUpload(f, {
                                          allowVideo: true,
                                          onLoaded: (url, isVideo) => setCountdownHero(proj.title, url, isVideo),
                                        });
                                      }}
                                    />
                                  </label>
                                  {cd.heroUrl && (
                                    <button
                                      type="button"
                                      onClick={() => setCountdownHero(proj.title, null, false)}
                                      className="px-3 h-10 rounded-xl border border-black/10 text-[12px] font-bold text-[#6b7280]"
                                    >
                                      Reset
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Countdown Clips */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <p className="text-[12px] font-black uppercase tracking-wider text-[#6b7280]">
                                    Countdown Clips
                                  </p>
                                  <label className="text-[12px] font-extrabold text-[#6d28d9] cursor-pointer inline-flex items-center gap-1">
                                    <Plus size={14} />
                                    <span>Add clip</span>
                                    <input
                                      type="file"
                                      accept="image/*,image/gif,video/*"
                                      className="hidden"
                                      onChange={e => {
                                        const f = e.target.files?.[0];
                                        e.target.value = '';
                                        handleMediaFileUpload(f, {
                                          allowVideo: true,
                                          onLoaded: (url, isVideo) => addCountdownClip(proj.title, url, isVideo),
                                        });
                                      }}
                                    />
                                  </label>
                                </div>
                                {(cd.clips || []).length > 0 ? (
                                  <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                                    {(cd.clips || []).map(clip => (
                                      <div key={clip.id} className="relative w-20 h-32 rounded-xl overflow-hidden bg-black shrink-0">
                                        {clip.isVideo ? (
                                          <video src={clip.url} autoPlay loop muted playsInline onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-full h-full object-cover" />
                                        ) : (
                                          <img src={clip.url} alt="" decoding="async" onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-full h-full object-cover" />
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => removeCountdownClip(proj.title, clip.id)}
                                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center"
                                        >
                                          <X size={11} />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-[12px] font-medium text-[#6b7280]">
                                    Add teaser video clips or GIFs that show on your Spotify Countdown page.
                                  </p>
                                )}
                              </div>

                              {/* Tracklist Preview */}
                              <div className="space-y-2 pt-1 border-t border-black/5">
                                <div className="flex items-center justify-between">
                                  <p className="text-[12px] font-black uppercase tracking-wider text-[#6b7280]">
                                    Tracklist ({revealed ? 'Revealed' : 'Hidden'})
                                  </p>
                                  <span className={`text-[11px] font-black ${revealed ? 'text-emerald-600' : 'text-amber-600'}`}>
                                    {revealed ? 'Visible on Spotify' : 'Showing as Track 1, 2...'}
                                  </span>
                                </div>
                                <div className="space-y-1.5">
                                  {proj.songs.map((track, i) => {
                                    const showTitle = track.status === 'Released' || revealed;
                                    return (
                                      <div key={track.id} className="flex items-center justify-between text-[13px] py-1">
                                        <span className={showTitle ? 'font-bold text-[#111111] truncate pr-2' : 'font-semibold text-[#9ca3af]'}>
                                          {i + 1}. {showTitle ? track.title : `Track ${i + 1}`}
                                        </span>
                                        <span className="text-[11px] font-bold text-[#6b7280] shrink-0">
                                          {track.status === 'Released' ? 'Out' : revealed ? 'Revealed' : 'Locked'}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ======================================================= */}
        {/* 3. AUDIENCE TAB (White UI matching all screenshots) */}
        {/* ======================================================= */}
        {activeTab === 'audience' && (
          <div className="min-h-full bg-white px-5 pt-10 pb-8 space-y-6">
            <div className="flex items-center justify-between">
              <h1 className="text-[32px] font-black tracking-tight text-[#111111]">Audience</h1>
              {avatarTopRight}
            </div>

            {/* Timeframe pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowTimeMenu(!showTimeMenu)}
                className="w-full h-11 px-4 rounded-full bg-[#f4f5f7] flex items-center justify-between text-[14px] font-extrabold text-[#111111]"
              >
                <span>{TIMEFRAME_LABELS[timeframe]}</span>
                <ChevronDown size={18} />
              </button>
              {showTimeMenu && (
                <div className="absolute left-0 right-0 top-12 z-30 bg-white rounded-2xl shadow-2xl border border-black/10 py-1.5">
                  {(['7d', '28d', '12m', 'all'] as TimeframeKey[]).map(tf => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        setTimeframe(tf);
                        setShowTimeMenu(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-[14px] font-bold flex items-center gap-2.5 hover:bg-black/5"
                    >
                      <Check size={16} className={timeframe === tf ? 'text-[#111111]' : 'opacity-0'} />
                      <span>{TIMEFRAME_LABELS[tf]}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Metric Cards + Blue Area Chart */}
            <div className="space-y-3">
              <h2 className="text-[22px] font-black tracking-tight text-[#111111]">
                {audienceMetric === 'listeners' ? 'Listeners' : audienceMetric === 'active' ? 'Monthly active listeners' : 'Streams'}
              </h2>
              {(() => {
                const tfScale = timeframe === '24h' ? 0.06 : timeframe === '7d' ? 0.34 : timeframe === '12m' ? 2.6 : 1;
                const listenersVal = Math.max(0, Math.round(monthlyListeners * tfScale));
                const activeVal = Math.round(listenersVal * 0.88);
                const streamsVal = Math.max(0, Math.round(totalCatalogStreams * (timeframe === 'all' ? 1 : tfScale * 0.42)));
                const trendPct = Math.round(8 + seededHash(`${artist.name}-${timeframe}`) * 46);
                const isUp = (artist.stats?.monthlyListeners || 0) >= 500 || totalDailySpotifyStreams > 15;
                const activeNum = audienceMetric === 'listeners' ? listenersVal : audienceMetric === 'active' ? activeVal : streamsVal;
                const prevNum = isUp ? Math.round(activeNum / (1 + trendPct / 100)) : Math.round(activeNum * (1 + trendPct / 100));
                const series = buildSeries(activeNum, `aud-${artist.name}-${audienceMetric}-${timeframe}`);

                return (
                  <>
                    <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                      {[
                        { key: 'listeners' as const, label: 'Listeners', val: fmtCompact(listenersVal) },
                        { key: 'active' as const, label: 'Monthly active listeners', val: fmtCompact(activeVal) },
                        { key: 'streams' as const, label: 'Streams', val: fmtCompact(streamsVal) },
                      ].map(card => {
                        const selected = audienceMetric === card.key;
                        return (
                          <button
                            key={card.key}
                            type="button"
                            onClick={() => setAudienceMetric(card.key)}
                            className={`min-w-[146px] rounded-xl p-3.5 text-left shrink-0 transition-colors ${
                              selected ? 'bg-[#2563eb] text-white' : 'bg-[#f4f5f7] text-[#111111]'
                            }`}
                          >
                            <p className={`text-[12.5px] font-bold leading-snug whitespace-nowrap ${selected ? 'text-white' : 'text-[#111111]'}`}>
                              {card.label}
                            </p>
                            <p className="text-[20px] font-black mt-1 tabular-nums">{card.val}</p>
                            <span
                              className={`inline-flex items-center gap-0.5 mt-2 px-1.5 py-0.5 rounded bg-white text-[11px] font-extrabold ${
                                isUp ? 'text-[#16a34a]' : 'text-[#dc2626]'
                              }`}
                            >
                              {isUp ? '▲' : '▼'} {isUp ? '' : '-'}{trendPct}%
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <SmoothBlueAreaChart
                      values={series}
                      startLabel={startLabel}
                      endLabel={endLabel}
                      endPointLabel={`${endShortBadge} • ${fmtCompact(series[series.length - 1] || 0)}`}
                      lastPeriodTotal={prevNum}
                      thisPeriodTotal={activeNum}
                    />
                  </>
                );
              })()}
            </div>

            {/* Monthly active listener insights */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[20px] font-black tracking-tight text-[#111111]">Your monthly active listeners</h2>
                <span className="text-[12.5px] font-bold text-[#111111] inline-flex items-center gap-0.5">
                  Learn more <ArrowUpRight size={14} />
                </span>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                <div className="min-w-[270px] rounded-2xl bg-[#f4f5f7] p-4 flex items-center justify-between gap-3 shrink-0">
                  <div>
                    <p className="text-[19px] font-black text-[#111111]">91% of your streams</p>
                    <p className="text-[12.5px] font-semibold text-[#374151] mt-1">
                      came from your monthly active listeners in the last 28 days
                    </p>
                  </div>
                  <div className="w-10 h-16 rounded-md bg-gradient-to-b from-[#2563eb] via-[#2563eb] to-[#c4b5fd] shrink-0" />
                </div>
                <div className="min-w-[270px] rounded-2xl bg-[#f4f5f7] p-4 flex items-center justify-between gap-3 shrink-0">
                  <div>
                    <p className="text-[17px] font-black text-[#111111] leading-snug">
                      {countryRows.slice(0, 3).map(c => c.name).join(', ')}
                    </p>
                    <p className="text-[12.5px] font-semibold text-[#374151] mt-1">
                      have the highest share of monthly active listeners
                    </p>
                  </div>
                  <Globe size={38} className="text-[#2563eb] shrink-0" strokeWidth={1.6} />
                </div>
              </div>
            </div>

            {/* Source of streams */}
            <div className="space-y-2.5">
              <h2 className="text-[20px] font-black tracking-tight text-[#111111]">Source of streams</h2>
              <p className="text-[12.5px] font-bold text-[#6b7280] -mt-1.5">Listeners - {TIMEFRAME_LABELS[timeframe]}</p>
              <p className="text-[15.5px] font-extrabold pt-1">All active sources - {sourceBreakdown.active}%</p>
              {[
                { label: 'Artist profile and catalog', pct: sourceBreakdown.profileCatalog },
                { label: "Listener's own playlists and library", pct: sourceBreakdown.ownLibrary },
                { label: "Listener's queue", pct: sourceBreakdown.queue },
              ].map(row => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-[13.5px] font-bold">
                    <span>{row.label}</span>
                    <span className="tabular-nums">{row.pct}%</span>
                  </div>
                  <div className="h-3.5 rounded-[3px] bg-[#ef7c45]" style={{ width: `${Math.max(2.5, row.pct)}%` }} />
                </div>
              ))}
              <p className="text-[15.5px] font-extrabold pt-3">All programmed sources - {sourceBreakdown.programmed}%</p>
              {[
                { label: 'Editorial and personalized editorial playlists', pct: sourceBreakdown.editorial },
                { label: 'Personalized playlists, autoplay and mixes', pct: sourceBreakdown.personalized },
                { label: "Other listeners' playlists", pct: sourceBreakdown.otherPlaylists },
              ].map(row => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-[13.5px] font-bold">
                    <span className="pr-3">{row.label}</span>
                    <span className="tabular-nums">{row.pct}%</span>
                  </div>
                  <div className="h-3.5 rounded-[3px] bg-[#ef7c45]" style={{ width: `${Math.max(2, row.pct)}%` }} />
                </div>
              ))}
              <p className="text-[15.5px] font-extrabold pt-2">Other - {sourceBreakdown.other}%</p>
            </div>

            {/* Their gender Donut Chart */}
            <div className="space-y-3">
              <h2 className="text-[20px] font-black tracking-tight text-[#111111]">Their gender</h2>
              <p className="text-[12.5px] font-bold text-[#6b7280] -mt-2">{TIMEFRAME_LABELS[timeframe]}</p>
              <div className="flex items-center justify-center py-2">
                {(() => {
                  const r = 82;
                  const circ = 2 * Math.PI * r;
                  const maleLen = (demographics.male / 100) * circ;
                  const femaleLen = (demographics.female / 100) * circ;
                  const nbLen = (demographics.nonBinary / 100) * circ;
                  const nsLen = (demographics.notSpecified / 100) * circ;
                  return (
                    <div className="relative w-[196px] h-[196px]">
                      <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90">
                        <circle cx="100" cy="100" r={r} fill="none" stroke="#8ad8fa" strokeWidth="10" strokeDasharray={`${maleLen} ${circ}`} strokeDashoffset={0} />
                        <circle cx="100" cy="100" r={r} fill="none" stroke="#2f5bea" strokeWidth="10" strokeDasharray={`${femaleLen} ${circ}`} strokeDashoffset={-maleLen} />
                        <circle cx="100" cy="100" r={r} fill="none" stroke="#f5a6b8" strokeWidth="10" strokeDasharray={`${nbLen} ${circ}`} strokeDashoffset={-(maleLen + femaleLen)} />
                        <circle cx="100" cy="100" r={r} fill="none" stroke="#4a1d57" strokeWidth="10" strokeDasharray={`${nsLen} ${circ}`} strokeDashoffset={-(maleLen + femaleLen + nbLen)} />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-[13px] font-extrabold text-[#111111] space-y-1">
                        <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#8ad8fa]" />{demographics.male}% Male</span>
                        <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#2f5bea]" />{demographics.female}% Female</span>
                        <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#f5a6b8]" />{demographics.nonBinary}% Non-binary</span>
                        <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#4a1d57]" />{demographics.notSpecified}% Not specified</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Their age Yellow Bar Chart */}
            <div className="space-y-3">
              <h2 className="text-[20px] font-black tracking-tight text-[#111111]">Their age</h2>
              <p className="text-[12.5px] font-bold text-[#6b7280] -mt-2">{TIMEFRAME_LABELS[timeframe]}</p>
              <div className="space-y-2.5">
                {demographics.ages.map(a => (
                  <div key={a.label} className="space-y-1">
                    <div className="flex justify-between text-[13.5px] font-extrabold">
                      <span>{a.label}</span>
                      <span className="tabular-nums">{a.pct}%</span>
                    </div>
                    <div className="h-3 rounded-sm bg-transparent">
                      <div className="h-full rounded-[3px] bg-[#f4c430]" style={{ width: `${Math.max(2, a.pct * 2.5)}%`, maxWidth: '100%' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Top countries with Sort by bottom sheet */}
            <div className="space-y-3">
              <div>
                <h2 className="text-[20px] font-black tracking-tight text-[#111111]">Top countries</h2>
                <p className="text-[12.5px] font-bold text-[#6b7280]">{TIMEFRAME_LABELS[timeframe]}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCountrySortSheet(true)}
                className="w-full h-11 px-4 rounded-full bg-[#f4f5f7] flex items-center justify-between text-[14px] font-extrabold text-[#111111]"
              >
                <span>{countrySort === 'listeners' ? 'Listeners' : countrySort === 'pctActive' ? '% Active' : 'Active listeners'}</span>
                <ChevronDown size={18} />
              </button>
              <div className="space-y-3.5 pt-1">
                {sortedCountries.slice(0, 5).map((c, idx) => (
                  <div key={c.code} className="flex items-center justify-between text-[15px]">
                    <div className="flex items-center gap-4">
                      <span className="w-4 text-[#6b7280] font-bold tabular-nums">{idx + 1}</span>
                      <span className="font-extrabold text-[#111111]">{c.name}</span>
                    </div>
                    <span className="font-extrabold text-[#111111] tabular-nums">
                      {countrySort === 'pctActive'
                        ? `${c.pctActive}%`
                        : countrySort === 'activeListeners'
                        ? fmtExact(c.activeListeners)
                        : fmtExact(c.listeners)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top cities */}
            <div className="space-y-3">
              <div className="flex items-end justify-between">
                <div>
                  <h2 className="text-[20px] font-black tracking-tight text-[#111111]">Top cities</h2>
                  <p className="text-[12.5px] font-bold text-[#6b7280]">{TIMEFRAME_LABELS[timeframe]}</p>
                </div>
                <span className="text-[12px] font-bold text-[#6b7280]">Listeners</span>
              </div>
              <div className="space-y-3.5">
                {cityRows.map((c, idx) => (
                  <div key={c.city} className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <span className="w-4 text-[#6b7280] font-bold text-[14px] tabular-nums">{idx + 1}</span>
                      <div>
                        <p className="font-extrabold text-[15px] text-[#111111] leading-tight">{c.city}</p>
                        <p className="text-[13px] font-semibold text-[#6b7280]">{c.country}</p>
                      </div>
                    </div>
                    <span className="font-extrabold text-[15px] text-[#111111] tabular-nums">{fmtExact(c.listeners)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================= */}
        {/* 4. VIDEO & VISUALS (CANVAS) TAB */}
        {/* ======================================================= */}
        {activeTab === 'canvas' && (
          <div className="min-h-full bg-white px-5 pt-10 pb-8 space-y-5">
            <div className="flex items-center justify-between">
              <h1 className="text-[30px] font-black tracking-tight text-[#111111]">Video &amp; Visuals</h1>
              {avatarTopRight}
            </div>

            <div className="border-b border-black/[0.06] pb-2">
              <span className="relative text-[16px] font-extrabold text-[#111111] pb-2 inline-block">
                Canvas
                <span className="absolute left-0 right-0 -bottom-[9px] h-[2.5px] rounded-full" style={{ backgroundColor: S4A_PURPLE }} />
              </span>
            </div>

            {releasedSongs.length === 0 ? (
              <div className="rounded-2xl bg-[#f4f5f7] p-6 text-center space-y-2 mt-4">
                <Film size={28} className="mx-auto text-[#6d28d9]" />
                <p className="text-[15px] font-extrabold text-[#111111]">No released songs yet</p>
                <p className="text-[13px] font-medium text-[#6b7280]">
                  Release a song first, then upload a looping video, GIF, or image Canvas here.
                </p>
              </div>
            ) : (
              <>
                {/* Song selector dropdown matching screenshot */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowCanvasSongMenu(!showCanvasSongMenu)}
                    className="w-full rounded-xl bg-[#ededed] p-3 flex items-center gap-3 text-left"
                  >
                    <div className="w-12 h-12 rounded overflow-hidden bg-zinc-300 shrink-0">
                      {(activeSongForCanvas?.coverArt || activeSongForCanvas?.originalCoverArt || avatarSrc) && (
                        <img
                          src={activeSongForCanvas?.coverArt || activeSongForCanvas?.originalCoverArt || avatarSrc}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`font-extrabold text-[#111111] whitespace-nowrap truncate ${getOneRowSizeClass(activeSongForCanvas?.title || '', 'sm')}`}>
                        {activeSongForCanvas?.title}
                      </p>
                      <p className="text-[12.5px] font-semibold text-[#6b7280]">
                        {activeSongForCanvas?.releaseType || 'Single'} • {activeSongForCanvas?.releaseDate?.year || gameYear}
                      </p>
                    </div>
                    <ChevronDown size={20} className="text-[#111111] shrink-0" />
                  </button>

                  {showCanvasSongMenu && (
                    <div className="absolute left-0 right-0 top-[76px] z-30 max-h-64 overflow-y-auto bg-white rounded-2xl shadow-2xl border border-black/10 py-1.5">
                      {releasedSongs.map(s => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedCanvasSongId(s.id);
                            setShowCanvasSongMenu(false);
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-black/5 text-left"
                        >
                          <img
                            src={s.coverArt || s.originalCoverArt || avatarSrc || ''}
                            alt=""
                            className="w-9 h-9 rounded object-cover bg-zinc-200 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[13.5px] font-bold text-[#111111] truncate">{s.title}</p>
                            <p className="text-[11px] font-semibold text-[#6b7280]">
                              {artist.spotifySongCanvases?.[s.id] ? 'Has Canvas' : 'No Canvas'}
                            </p>
                          </div>
                          {s.id === activeSongForCanvas?.id && <Check size={16} style={{ color: S4A_PURPLE }} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tall vertical Canvas card matching screenshot */}
                {activeSongForCanvas && (() => {
                  const songCanvas = artist.spotifySongCanvases?.[activeSongForCanvas.id];
                  if (songCanvas) {
                    return (
                      <div className="flex items-start gap-4">
                        <div
                          onClick={() => {
                            setCanvasDraftUrl(null);
                            setCanvasEditorStep('preview');
                          }}
                          className="w-[144px] h-[256px] rounded-xl overflow-hidden bg-black relative shadow-lg cursor-pointer active:scale-[0.98] transition-transform"
                        >
                          {songCanvas.isVideo ? (
                            <video src={songCanvas.url} autoPlay loop muted playsInline onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-full h-full object-cover" />
                          ) : (
                            <img src={songCanvas.url} alt="" className="w-full h-full object-cover" />
                          )}
                          <div className="absolute bottom-2 inset-x-2 bg-black/70 backdrop-blur-sm text-white text-[11px] font-extrabold text-center py-1 rounded-full">
                            Edit Canvas
                          </div>
                        </div>
                        <div className="space-y-2 pt-2 flex-1">
                          <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10.5px] font-black uppercase tracking-wider">
                            Active on Spotify
                          </span>
                          <p className="text-[13px] font-semibold text-[#4b5563]">
                            Loops behind the full-screen player whenever listeners play this song on Spotify.
                          </p>
                          <button
                            type="button"
                            onClick={() => removeSongCanvas(activeSongForCanvas.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 text-red-600 text-[12px] font-extrabold"
                          >
                            <Trash2 size={13} />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setCanvasDraftUrl(null);
                        setCanvasEditorStep('preview');
                      }}
                      className="w-[138px] h-[242px] rounded-lg bg-[#ededed] hover:bg-[#e5e5e5] flex flex-col items-center justify-center gap-2.5 active:scale-[0.98] transition-transform"
                    >
                      <Plus size={56} strokeWidth={1.8} style={{ color: S4A_PURPLE }} />
                      <span className="text-[14.5px] font-extrabold" style={{ color: S4A_PURPLE }}>
                        Add Canvas
                      </span>
                    </button>
                  );
                })()}
              </>
            )}
          </div>
        )}

        {/* ======================================================= */}
        {/* 5. PROFILE TAB (Dark UI matching exact screenshots!) */}
        {/* ======================================================= */}
        {activeTab === 'profile' && (
          <div className="min-h-full bg-[#121212] text-white pb-10">
            {/* Full-bleed Hero Header */}
            <div className="relative h-[380px] w-full overflow-hidden bg-zinc-900">
              {avatarSrc ? (
                <img src={avatarSrc} alt={artist.name} referrerPolicy="no-referrer" className="w-full h-full object-cover object-top" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-zinc-700 to-zinc-950" />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-[#121212]" />

              {/* Top Spotify Logo + Avatar */}
              <div className="absolute top-10 left-4 right-4 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onBack}
                  className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center active:scale-95"
                  title="Back to Home"
                >
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="white" aria-hidden="true">
                    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.58 14.42a.62.62 0 0 1-.86.21c-2.36-1.44-5.34-1.77-8.84-.97a.62.62 0 1 1-.27-1.22c3.83-.87 7.12-.5 9.77 1.12.29.18.38.57.2.86zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.7-1.66-6.82-2.14-10.02-1.17a.78.78 0 0 1-.45-1.5c3.65-1.1 8.19-.57 11.29 1.34.37.22.48.7.25 1.07zm.1-2.83C14.66 8.95 9.32 8.77 6.23 9.71a.94.94 0 0 1-.55-1.8c3.55-1.07 9.45-.87 13.19 1.35a.94.94 0 0 1-.97 1.61z" />
                  </svg>
                </button>
                <div className="w-10 h-10 rounded-full overflow-hidden border border-white/25 shadow-lg bg-zinc-800">
                  {avatarSrc && <img src={avatarSrc} alt="" className="w-full h-full object-cover" />}
                </div>
              </div>

              {/* Bottom Hero Text + Edit image pill */}
              <div className="absolute bottom-5 left-4 right-4 space-y-2">
                <h1 className={`font-black tracking-tight uppercase leading-none whitespace-nowrap truncate drop-shadow-lg ${getOneRowSizeClass(artist.name, 'hero')}`}>
                  {artist.name}
                </h1>
                <p className="text-[11.5px] font-bold uppercase tracking-wider text-white/85 tabular-nums">
                  {fmtExact(monthlyListeners)} monthly listeners
                </p>
                <button
                  type="button"
                  onClick={() => setShowProfilePicSheet(true)}
                  className="mt-2 h-9 px-5 rounded-full bg-black/35 backdrop-blur-md border border-white/40 text-[13.5px] font-extrabold text-white active:scale-95 transition-transform"
                >
                  Edit image
                </button>
              </div>
            </div>

            <div className="px-4 space-y-7 pt-2">
              {/* Artist Pick */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[20px] font-black tracking-tight">Artist Pick</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setPickCommentDraft(artist.spotifyArtistPick?.comment || '');
                      setPickBgDraft(artist.spotifyArtistPick?.bgImage || null);
                      setPickExpiryDraft(artist.spotifyArtistPick?.expiresLabel || '');
                      setShowEditPickModal(true);
                    }}
                    className="text-[14px] font-extrabold text-[#a78bfa]"
                  >
                    Edit
                  </button>
                </div>

                {artist.spotifyArtistPick ? (
                  <div className="space-y-2.5">
                    <div
                      onClick={() => {
                        setPickCommentDraft(artist.spotifyArtistPick?.comment || '');
                        setPickBgDraft(artist.spotifyArtistPick?.bgImage || null);
                        setPickExpiryDraft(artist.spotifyArtistPick?.expiresLabel || '');
                        setShowEditPickModal(true);
                      }}
                      className="relative h-[228px] rounded-lg overflow-hidden bg-zinc-800 cursor-pointer"
                    >
                      {(artist.spotifyArtistPick.bgImage || artist.spotifyArtistPick.coverArt || avatarSrc) && (
                        <img
                          src={artist.spotifyArtistPick.bgImage || artist.spotifyArtistPick.coverArt || avatarSrc}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/10 to-black/80" />
                      {artist.spotifyArtistPick.comment && (
                        <div className="absolute top-3.5 left-3.5 right-3.5 flex">
                          <div className="bg-white rounded-full pl-1 pr-3.5 py-1 flex items-center gap-2 shadow-lg max-w-full">
                            <div className="w-6 h-6 rounded-full overflow-hidden bg-zinc-200 shrink-0">
                              {avatarSrc && <img src={avatarSrc} alt="" className="w-full h-full object-cover" />}
                            </div>
                            <span className="text-[13px] font-extrabold text-[#111111] whitespace-nowrap truncate">
                              {artist.spotifyArtistPick.comment}
                            </span>
                          </div>
                        </div>
                      )}
                      <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-end gap-3.5">
                        <div className="w-[74px] h-[74px] rounded overflow-hidden bg-zinc-900 shadow-xl shrink-0">
                          {(artist.spotifyArtistPick.coverArt || avatarSrc) && (
                            <img src={artist.spotifyArtistPick.coverArt || avatarSrc} alt="" className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 pb-1">
                          <p className={`font-black text-white whitespace-nowrap truncate ${getOneRowSizeClass(artist.spotifyArtistPick.title, 'md')}`}>
                            {artist.spotifyArtistPick.title}
                          </p>
                          <p className="text-[13px] font-semibold text-white/80 truncate">
                            {artist.spotifyArtistPick.subtitle}
                          </p>
                        </div>
                      </div>
                    </div>
                    <p className="text-[12.5px] font-bold text-white/85">
                      {artist.spotifyArtistPick.expiresLabel ? `Expires ${artist.spotifyArtistPick.expiresLabel}` : 'Live on your Spotify profile'}
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowEditPickModal(true)}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/10 p-4 flex items-center gap-3.5 text-left"
                  >
                    <div className="w-12 h-12 rounded-md border border-white/25 flex items-center justify-center shrink-0">
                      <Plus size={22} className="text-white/75" />
                    </div>
                    <p className="text-[14px] font-bold text-white/90">
                      Pin a song, album, countdown, playlist, or tour on your Spotify profile
                    </p>
                  </button>
                )}
              </div>

              {/* Artist Playlists */}
              <div className="space-y-3">
                <h2 className="text-[20px] font-black tracking-tight">Artist Playlists</h2>
                <button
                  type="button"
                  onClick={() => setShowFeaturedPlaylistsModal(true)}
                  className="w-full flex items-center gap-4 text-left active:opacity-80"
                >
                  <div className="w-14 h-14 rounded-[4px] border border-white/30 bg-white/[0.03] flex items-center justify-center shrink-0">
                    <Plus size={28} strokeWidth={1.6} className="text-white/75" />
                  </div>
                  <p className="text-[15px] font-extrabold text-white leading-snug">
                    {(artist.spotifyFeaturedPlaylists || []).length > 0
                      ? `${artist.spotifyFeaturedPlaylists!.length} featured ${(artist.spotifyFeaturedPlaylists!.length === 1 ? 'playlist' : 'playlists')} selected`
                      : 'Choose playlists you made on Spotify to feature on your profile'}
                  </p>
                </button>
              </div>

              {/* About / Edit Bio */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[20px] font-black tracking-tight">About</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setBioDraft(artist.spotifyBio || '');
                      setShowEditBioModal(true);
                    }}
                    className="text-[14px] font-extrabold text-[#a78bfa]"
                  >
                    Edit
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBioDraft(artist.spotifyBio || '');
                    setShowEditBioModal(true);
                  }}
                  className="w-full flex items-center justify-between gap-3 py-1 text-left"
                >
                  <p className="text-[15px] font-bold text-white/95 line-clamp-2 leading-snug">
                    {artist.spotifyBio?.trim() ? artist.spotifyBio : `${artist.name}.`}
                  </p>
                  <ChevronRight size={22} className="text-white/75 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================= */}
      {/* FLOATING GLASS 5-ICON BOTTOM NAVIGATION PILL */}
      {/* ======================================================= */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-[398px] z-[110] pointer-events-none">
        <div
          className={`pointer-events-auto h-[62px] rounded-full px-2 flex items-center justify-between shadow-[0_10px_32px_rgba(0,0,0,0.22)] backdrop-blur-xl border ${
            isDarkTab
              ? 'bg-[#1c1c1e]/85 border-white/15'
              : 'bg-white/90 border-black/[0.08]'
          }`}
        >
          {([
            { id: 'home', Icon: Home, label: 'Home' },
            { id: 'music', Icon: Disc3, label: 'Music' },
            { id: 'audience', Icon: Users, label: 'Audience' },
            { id: 'canvas', Icon: PlaySquare, label: 'Canvas' },
            { id: 'profile', Icon: null, label: 'Profile' },
          ] as const).map(item => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                onClick={() => {
                  setActiveTab(item.id);
                  setShowSortMenu(false);
                  setShowTimeMenu(false);
                  setShowDetailTimeMenu(false);
                  setShowCanvasSongMenu(false);
                  if (item.id !== 'music') setDetailItem(null);
                }}
                className={`h-[48px] flex-1 max-w-[74px] rounded-full flex items-center justify-center transition-all active:scale-95 ${
                  active
                    ? isDarkTab
                      ? 'bg-white/20 text-white'
                      : 'bg-black/[0.07] text-[#111111]'
                    : isDarkTab
                    ? 'text-white/75'
                    : 'text-[#111111]/85'
                }`}
              >
                {item.Icon ? (
                  <item.Icon size={23} strokeWidth={active ? 2.4 : 1.9} />
                ) : (
                  <ProfileNoteIcon active={active} dark={isDarkTab} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ======================================================= */}
      {/* MODALS & SHEETS */}
      {/* ======================================================= */}

      {/* Tracklist Reveal Pop-up Alert → Post straight to @chartdata with Album Cover + Tracklist Pic */}
      {tracklistRevealModal && (
        <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-[430px] max-h-[90vh] overflow-y-auto bg-[#18181b] text-white rounded-t-3xl sm:rounded-3xl border border-white/10 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10.5px] font-black uppercase tracking-wider text-[#a78bfa]">Tracklist Revealed!</p>
                <h3 className="text-[18px] font-black leading-tight">Send to @chartdata</h3>
              </div>
              <button
                type="button"
                onClick={() => setTracklistRevealModal(null)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-[13px] font-medium text-white/80">
              Your tracklist is now live on the Spotify Countdown page. Add your tracklist picture below and <span className="font-bold text-white">@chartdata</span> will post it right away with the album cover.
            </p>

            {/* 2-pane Tweet Media Preview */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl overflow-hidden border border-white/15 bg-black aspect-[2/1]">
              <div className="relative h-full bg-zinc-900">
                {(tracklistRevealModal.project.coverArt || avatarSrc) ? (
                  <img
                    src={tracklistRevealModal.project.coverArt || avatarSrc}
                    alt="Album cover"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-white/50">Album Cover</div>
                )}
                <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/75 text-[10px] font-bold">
                  Cover
                </span>
              </div>

              <label className="relative h-full bg-zinc-900 flex flex-col items-center justify-center gap-1 cursor-pointer hover:bg-zinc-800 transition-colors">
                {tracklistRevealModal.tracklistPic ? (
                  <>
                    <img
                      src={tracklistRevealModal.tracklistPic}
                      alt="Tracklist"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/75 text-[10px] font-bold">
                      Tracklist
                    </span>
                  </>
                ) : (
                  <>
                    <ImageIcon size={22} className="text-[#a78bfa]" />
                    <span className="text-[11px] font-extrabold text-[#c4b5fd] text-center px-2">
                      Add Tracklist Pic
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    handleMediaFileUpload(f, {
                      allowVideo: false,
                      maxDim: 700,
                      quality: 0.76,
                      onLoaded: url =>
                        setTracklistRevealModal(prev => (prev ? { ...prev, tracklistPic: url } : null)),
                    });
                  }}
                />
              </label>
            </div>

            {/* @chartdata Tweet Copy Preview */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-white/60">
                @chartdata caption
              </label>
              <textarea
                rows={3}
                value={tracklistRevealModal.caption}
                onChange={e =>
                  setTracklistRevealModal(prev => (prev ? { ...prev, caption: e.target.value } : null))
                }
                className="w-full rounded-xl bg-black/50 border border-white/15 p-3 text-[13px] font-medium text-white focus:outline-none focus:border-[#a78bfa]"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setTracklistRevealModal(null)}
                className="flex-1 h-11 rounded-full bg-white/10 text-white text-[13.5px] font-extrabold"
              >
                Skip Post
              </button>
              <button
                type="button"
                onClick={handlePostTracklistToChartData}
                className="flex-[1.5] h-11 rounded-full bg-[#6d28d9] hover:bg-[#7c3aed] text-white text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2"
              >
                <Send size={15} />
                <span>Post to @chartdata</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Countries Sort By Bottom Sheet (exact screenshot match) */}
      {showCountrySortSheet && (
        <div
          onClick={() => setShowCountrySortSheet(false)}
          className="fixed inset-0 z-[140] bg-black/45 flex items-end justify-center"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[430px] bg-white rounded-t-3xl p-5 pb-10 space-y-5 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-black/20 mx-auto" />
            <h3 className="text-[19px] font-black text-[#111111]">Sort by...</h3>
            {([
              {
                key: 'listeners' as CountrySortKey,
                title: 'Listeners',
                desc: '',
              },
              {
                key: 'pctActive' as CountrySortKey,
                title: '% Active',
                desc: 'The percentage of your listeners in the country who are monthly active listeners.',
              },
              {
                key: 'activeListeners' as CountrySortKey,
                title: 'Active listeners',
                desc: 'The number of listeners who intentionally streamed your music in the last 28 days from active sources like your artist profile, your release pages, or their own library and playlists.',
              },
            ]).map(opt => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setCountrySort(opt.key);
                  setShowCountrySortSheet(false);
                }}
                className="w-full flex items-start gap-3 text-left"
              >
                <div className="w-5 pt-0.5 shrink-0">
                  {countrySort === opt.key && <Check size={19} style={{ color: S4A_PURPLE }} />}
                </div>
                <div>
                  <p className={`text-[15.5px] font-extrabold ${countrySort === opt.key ? 'text-[#6d28d9]' : 'text-[#111111]'}`}>
                    {opt.title}
                  </p>
                  {opt.desc && <p className="text-[12.5px] font-medium text-[#6b7280] mt-0.5 leading-snug">{opt.desc}</p>}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Edit Spotify Profile Picture Sheet */}
      {showProfilePicSheet && (
        <div
          onClick={() => setShowProfilePicSheet(false)}
          className="fixed inset-0 z-[140] bg-black/75 backdrop-blur-sm flex items-end justify-center"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[430px] bg-[#1c1c1e] text-white rounded-t-3xl p-6 space-y-4 border-t border-white/10"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-black">Edit Spotify Profile Image</h3>
              <button type="button" onClick={() => setShowProfilePicSheet(false)}>
                <X size={20} />
              </button>
            </div>
            <label className="w-full h-12 rounded-full bg-[#6d28d9] hover:bg-[#7c3aed] text-white text-[14.5px] font-extrabold flex items-center justify-center gap-2 cursor-pointer">
              <Upload size={17} />
              <span>Upload new photo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  handleMediaFileUpload(f, {
                    allowVideo: false,
                    onLoaded: url => saveSpotifyProfilePic(url),
                  });
                }}
              />
            </label>
            {artist.spotifyProfilePic && (
              <button
                type="button"
                onClick={() => saveSpotifyProfilePic(null)}
                className="w-full h-11 rounded-full border border-white/20 text-[13.5px] font-bold text-white/90"
              >
                Use main artist photo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Edit Artist Pick Modal */}
      {showEditPickModal && (
        <div className="fixed inset-0 z-[145] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-[430px] max-h-[88vh] flex flex-col bg-[#18181b] text-white rounded-t-3xl sm:rounded-3xl border border-white/10 overflow-hidden">
            <div className="p-5 pb-3 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-[18px] font-black">Edit Artist Pick</h3>
              <button type="button" onClick={() => setShowEditPickModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-[11px] font-black uppercase tracking-wider text-white/60">Message bubble</label>
                <input
                  value={pickCommentDraft}
                  onChange={e => setPickCommentDraft(e.target.value)}
                  placeholder="OUR DEBUT EP OUT NOW!"
                  className="w-full h-11 rounded-xl bg-black/50 border border-white/15 px-3 text-[13.5px] font-semibold focus:outline-none focus:border-[#a78bfa]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="h-10 rounded-xl bg-white/10 hover:bg-white/15 text-[12.5px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImageIcon size={15} />
                  <span>{pickBgDraft ? 'Change bg photo' : 'Upload bg photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleMediaFileUpload(f, {
                        allowVideo: false,
                        onLoaded: url => setPickBgDraft(url),
                      });
                    }}
                  />
                </label>
                <input
                  value={pickExpiryDraft}
                  onChange={e => setPickExpiryDraft(e.target.value)}
                  placeholder="Expires May 7, 2027"
                  className="h-10 rounded-xl bg-black/50 border border-white/15 px-3 text-[12.5px] font-semibold focus:outline-none focus:border-[#a78bfa]"
                />
              </div>

              <div className="flex gap-2">
                {(['all', 'albums', 'songs', 'playlists'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPickFilter(f)}
                    className={`px-3 py-1 rounded-full text-[12px] font-extrabold capitalize ${
                      pickFilter === f ? 'bg-[#6d28d9] text-white' : 'bg-white/10 text-white/75'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {pickChoices
                  .filter(item => pickFilter === 'all' || item.group === pickFilter)
                  .map(item => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        handleSelectArtistPick({
                          targetType: item.targetType,
                          targetId: item.targetId,
                          title: item.title,
                          subtitle: item.subtitle,
                          coverArt: item.coverArt,
                        })
                      }
                      className="w-full p-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] flex items-center gap-3 text-left"
                    >
                      <div className="w-11 h-11 rounded overflow-hidden bg-zinc-800 shrink-0">
                        {item.coverArt && <img src={item.coverArt} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-extrabold truncate">{item.title}</p>
                        <p className="text-[11.5px] font-semibold text-white/60 truncate">{item.subtitle}</p>
                      </div>
                      <ChevronRight size={17} className="text-white/50 shrink-0" />
                    </button>
                  ))}
              </div>

              {artist.spotifyArtistPick && (
                <button
                  type="button"
                  onClick={() => {
                    const { spotifyArtistPick: _removed, ...rest } = artist;
                    onUpdateArtist(rest as ArtistProfile);
                    setShowEditPickModal(false);
                    showToast('Artist Pick removed');
                  }}
                  className="w-full h-10 rounded-full border border-red-400/40 text-red-300 text-[12.5px] font-bold"
                >
                  Remove Artist Pick
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Featured Artist Playlists Modal */}
      {showFeaturedPlaylistsModal && (
        <div
          onClick={() => setShowFeaturedPlaylistsModal(false)}
          className="fixed inset-0 z-[145] bg-black/80 backdrop-blur-sm flex items-end justify-center"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[75vh] overflow-y-auto bg-[#1c1c1e] text-white rounded-t-3xl p-5 space-y-3 border-t border-white/10"
          >
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-[18px] font-black">Artist Playlists</h3>
              <button type="button" onClick={() => setShowFeaturedPlaylistsModal(false)}>
                <X size={20} />
              </button>
            </div>
            {playlistRows.map(pl => {
              const list = artist.spotifyFeaturedPlaylists || [];
              const checked = list.includes(pl.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    const next = checked ? list.filter(id => id !== pl.id) : [...list, pl.id];
                    onUpdateArtist({ ...artist, spotifyFeaturedPlaylists: next });
                  }}
                  className="w-full p-3 rounded-xl bg-white/[0.05] flex items-center justify-between"
                >
                  <div className="text-left min-w-0 pr-3">
                    <p className="text-[14px] font-extrabold truncate">{pl.title}</p>
                    <p className="text-[12px] text-white/60">{pl.subtitle}</p>
                  </div>
                  <div className={`w-6 h-6 rounded-full border flex items-center justify-center ${checked ? 'bg-[#6d28d9] border-[#6d28d9]' : 'border-white/35'}`}>
                    {checked && <Check size={14} />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Bio Modal */}
      {showEditBioModal && (
        <div className="fixed inset-0 z-[145] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-[430px] bg-[#1c1c1e] text-white rounded-t-3xl sm:rounded-3xl p-5 space-y-4 border border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-black">Edit About Bio</h3>
              <button type="button" onClick={() => setShowEditBioModal(false)}>
                <X size={20} />
              </button>
            </div>
            <textarea
              rows={5}
              value={bioDraft}
              onChange={e => setBioDraft(e.target.value)}
              placeholder={`Write your Spotify bio for ${artist.name}...`}
              className="w-full rounded-xl bg-black/50 border border-white/15 p-3 text-[14px] font-medium text-white focus:outline-none focus:border-[#a78bfa]"
            />
            <button
              type="button"
              onClick={saveSpotifyBio}
              className="w-full h-11 rounded-full bg-[#6d28d9] hover:bg-[#7c3aed] text-white text-[14.5px] font-extrabold"
            >
              Save bio
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-[170] bg-[#111111] text-white px-4 py-2 rounded-full text-[12.5px] font-extrabold shadow-2xl border border-white/15 whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
};

export default SpotifyForArtistsApp;
