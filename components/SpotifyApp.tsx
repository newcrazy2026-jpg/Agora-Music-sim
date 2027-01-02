import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ArtistProfile, ReleaseType, Song, MerchItem } from '../types';
import { MONTHS, REAL_ARTISTS, getSongCoverArt } from '../constants';
import { isAiArtistRemoved } from '../src/utils/aiArtistRemoval';
import { loadSafeMediaFile } from '../src/utils/safeMediaUpload';
import { 
  ChevronLeft, 
  ChevronRight, 
  MoreHorizontal, 
  Play, 
  Pause, 
  Shuffle, 
  Repeat, 
  Heart, 
  Plus, 
  Check, 
  Share2, 
  Search, 
  Volume2, 
  VolumeX, 
  X, 
  ArrowLeft,
  Calendar,
  MapPin,
  Sparkles,
  ShoppingBag,
  ExternalLink,
  Laptop,
  Smartphone,
  ListMusic,
  Clock,
  Lock,
  Film,
  Edit3,
  Music,
  Upload,
  Trash2,
  PlusCircle,
  CheckCircle2,
  ArrowDownCircle,
  Share,
  Image as ImageIcon
} from 'lucide-react';

interface SpotifyAppProps {
  artist: ArtistProfile;
  onBack: () => void;
  onUpdateArtist?: (updated: ArtistProfile) => void;
}

interface ProjectGroup {
  id: string;
  title: string;
  artist: string;
  coverArt: string | null;
  releaseDate: { day: number; month: number; year: number } | null;
  type: ReleaseType;
  songs: Song[];
  totalStreams?: number;
  status: 'Released' | 'Scheduled';
}

interface TourEventItem {
  id: string;
  month: string;
  day: number | string;
  city: string;
  venue: string;
  dateStr: string;
}

interface SpotifyPlaylistCard {
  id: string;
  title: string;
  subtitle: string;
  coverArt: string | null;
  accentGradient: string;
  isThisIs?: boolean;
  isRadio?: boolean;
  radioThumbs?: string[];
  savesCount?: number;
  songs: Song[];
}

export const SpotifyApp: React.FC<SpotifyAppProps> = ({ artist, onBack, onUpdateArtist }) => {
  // Navigation & Sub-views
  const [activeBottomNav, setActiveBottomNav] = useState<'home' | 'search' | 'library'>('home');
  const [activeTab, setActiveTab] = useState<'Music' | 'Clips' | 'Events' | 'Merch'>('Music');
  const [viewingReleases, setViewingReleases] = useState<boolean>(false);
  const [releasesFilter, setReleasesFilter] = useState<'all' | 'albums' | 'singles' | 'compilations' | 'features'>('all');
  const [musicReleasesFilter, setMusicReleasesFilter] = useState<'popular' | 'albums' | 'singles' | 'compilations'>('popular');
  const [viewingProject, setViewingProject] = useState<ProjectGroup | null>(null);
  
  // Toggles & Expansion
  const [showAllPopular, setShowAllPopular] = useState<boolean>(false);
  const [showFullPlayer, setShowFullPlayer] = useState<boolean>(false);
  const [canvasViewerSong, setCanvasViewerSong] = useState<Song | null>(null);
  const [canvasMuted, setCanvasMuted] = useState<boolean>(false);
  const [showAboutModal, setShowAboutModal] = useState<boolean>(false);
  const [showActionSheet, setShowActionSheet] = useState<boolean>(false);
  const [showEditPickModal, setShowEditPickModal] = useState<boolean>(false);
  const [countdownModalProject, setCountdownModalProject] = useState<ProjectGroup | null>(null);
  const [activePlaylistModal, setActivePlaylistModal] = useState<SpotifyPlaylistCard | null>(null);
  const [trackedEvents, setTrackedEvents] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [localPreSaves, setLocalPreSaves] = useState<Record<string, boolean>>({});
  const [showCanvasInPlayer, setShowCanvasInPlayer] = useState<boolean>(true);

  // Search state
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Audio & Playback state
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [shuffleMode, setShuffleMode] = useState<'off' | 'smart' | 'standard'>('off');
  const isShuffle = shuffleMode !== 'off';
  const [isRepeat, setIsRepeat] = useState<boolean>(false);
  const [isPlayerDismissed, setIsPlayerDismissed] = useState<boolean>(false);
  const [likedSongIds, setLikedSongIds] = useState<Record<string, boolean>>({});
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(210);
  const [scrolledDown, setScrolledDown] = useState<boolean>(false);

  // Artist Pick draft state
  const [pickCommentDraft, setPickCommentDraft] = useState<string>(
    artist.spotifyArtistPick?.comment || ''
  );
  const [pickBgDraft, setPickBgDraft] = useState<string | null>(
    artist.spotifyArtistPick?.bgImage || null
  );
  const [pickFilterTab, setPickFilterTab] = useState<'all' | 'albums' | 'songs' | 'playlists'>('all');

  // Countdown Page UI state
  const [countdownMuted, setCountdownMuted] = useState<boolean>(true);
  const [countdownScrolled, setCountdownScrolled] = useState<boolean>(false);
  const [showCountdownMenu, setShowCountdownMenu] = useState<boolean>(false);
  const [countdownTick, setCountdownTick] = useState<number>(0);

  // Audio HTML element ref
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pickBgFileInputRef = useRef<HTMLInputElement | null>(null);
  const countdownHeroFileInputRef = useRef<HTMLInputElement | null>(null);
  const countdownClipFileInputRef = useRef<HTMLInputElement | null>(null);

  // Live 1-second tick only while Countdown Page is open
  useEffect(() => {
    if (!countdownModalProject) {
      setCountdownScrolled(false);
      setShowCountdownMenu(false);
      return;
    }
    const id = window.setInterval(() => {
      setCountdownTick((t) => (t + 1) % 86400);
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdownModalProject]);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Format full stream numbers with commas e.g. 1,160,322,257 (matching user screenshots)
  const formatStreamsFull = (num?: number) => {
    if (num === undefined || num === null) return '0';
    return Math.floor(num).toLocaleString('en-US');
  };

  // Real-life Spotify artist profile displays exact comma-separated under 1M, and "1 million" / "1.1 million" at 1M+
  const formatMonthlyListeners = (num?: number) => {
    if (num === undefined || num === null || num <= 0) return '0';
    if (num >= 1000000) {
      const tenths = Math.floor(num / 100000);
      const whole = Math.floor(tenths / 10);
      const dec = tenths % 10;
      return dec === 0 ? `${whole} million` : `${whole}.${dec} million`;
    }
    return Math.floor(num).toLocaleString('en-US');
  };

  const formatCompact = (num?: number) => {
    if (!num) return '0';
    if (num >= 1000000000) {
      return (num / 1000000000).toFixed(1).replace(/\.0$/, '') + 'B';
    }
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    }
    return Math.floor(num).toLocaleString('en-US');
  };

  // Released songs
  const releasedSongs = useMemo(() => {
    return (artist.songs || []).filter(s => s.status === 'Released');
  }, [artist.songs]);

  // Popular songs: ranked like real Spotify by recent streaming velocity & current momentum (not just all-time streams)
  const popularSongs = useMemo(() => {
    const getSpotifyPopularityScore = (song: Song): number => {
      const gains = song.dailyStreamGains || [];
      if (gains.length > 0) {
        const recent = gains.slice(-28);
        let weightedSum = 0;
        let weightTotal = 0;
        for (let i = 0; i < recent.length; i++) {
          const daysAgo = recent.length - 1 - i;
          const weight = Math.exp(-daysAgo / 5.5);
          weightedSum += Math.max(0, recent[i] || 0) * weight;
          weightTotal += weight;
        }
        const recentVelocity = weightTotal > 0 ? weightedSum / weightTotal : 0;
        const latestDay = Math.max(0, recent[recent.length - 1] || 0);
        const activePopularity = recentVelocity * 0.7 + latestDay * 0.3;
        if (activePopularity > 0) {
          return activePopularity + (song.streams || 0) * 0.00001;
        }
      }
      if (song.firstDayStreams && song.firstDayStreams > 0) {
        return song.firstDayStreams + (song.streams || 0) * 0.00001;
      }
      return (song.streams || 0) * 0.00001;
    };

    return [...releasedSongs]
      .sort((a, b) => {
        const scoreDiff = getSpotifyPopularityScore(b) - getSpotifyPopularityScore(a);
        if (scoreDiff !== 0) return scoreDiff;
        return (b.streams || 0) - (a.streams || 0);
      })
      .slice(0, 10);
  }, [releasedSongs]);

  // Displayed popular songs (5 or 10 based on showAllPopular)
  const displayedPopular = useMemo(() => {
    return showAllPopular ? popularSongs : popularSongs.slice(0, 5);
  }, [popularSongs, showAllPopular]);

  // Group into Projects (Albums & Singles/EPs)
  const announcedProjectTitles = useMemo(() => {
    const set = new Set<string>();
    (artist.songs || []).forEach(s => {
      if (
        (s.status === 'Released' || s.status === 'Scheduled') &&
        !s.wasSingle &&
        s.releaseType !== ReleaseType.SINGLE &&
        s.releaseType !== ReleaseType.ALBUM_SINGLE
      ) {
        const pt = (s.projectTitle || '').trim().toLowerCase();
        if (pt) set.add(pt);
      }
    });
    return set;
  }, [artist.songs]);

  // Projects that still have at least one Scheduled track (active in Countdown)
  const scheduledProjectKeys = useMemo(() => {
    const set = new Set<string>();
    (artist.songs || []).forEach(s => {
      if (s.status === 'Scheduled') {
        const pt = (s.projectTitle || '').trim().toLowerCase();
        if (pt) set.add(pt);
      }
    });
    return set;
  }, [artist.songs]);

  const projectGroups = useMemo((): ProjectGroup[] => {
    const albumMap: Record<string, ProjectGroup> = {};
    const singlesList: ProjectGroup[] = [];

    const isProjectReleaseType = (rt?: ReleaseType) =>
      rt === ReleaseType.ALBUM ||
      rt === ReleaseType.DELUXE ||
      rt === ReleaseType.EP ||
      rt === ReleaseType.RE_UP ||
      rt === ReleaseType.MIXTAPE ||
      rt === ReleaseType.COLLAB_ALBUM ||
      rt === ReleaseType.LIVE_ALBUM ||
      rt === ReleaseType.COMPILATION;

    releasedSongs.forEach(song => {
      const rawProject = (song.projectTitle || '').trim();
      const rawProjectKey = rawProject.toLowerCase();
      const isStillScheduled = Boolean(rawProject && scheduledProjectKeys.has(rawProjectKey));
      const isPartOfReleasedProject = Boolean(
        rawProject &&
        announcedProjectTitles.has(rawProjectKey) &&
        !isStillScheduled
      );
      const isSingleRelease =
        song.wasSingle ||
        song.releaseType === ReleaseType.SINGLE ||
        song.releaseType === ReleaseType.ALBUM_SINGLE;

      // Released album/EP/deluxe: keep ALL tracks (including pre-release lead singles) grouped under the album card.
      // Scheduled/Countdown album: do NOT create a duplicate released "Album" card — only show its released pre-singles as Singles.
      if (
        isPartOfReleasedProject ||
        (!isStillScheduled && !isSingleRelease && isProjectReleaseType(song.releaseType))
      ) {
        const key = rawProject || (song.title || "Untitled Project");
        if (!albumMap[key]) {
          albumMap[key] = {
            id: `project-${song.id}`,
            title: key,
            artist: artist.name,
            coverArt: song.coverArt || song.originalCoverArt || getSongCoverArt(song.title, undefined, artist.name),
            releaseDate: song.releaseDate,
            type: song.releaseType || ReleaseType.ALBUM,
            songs: [],
            status: 'Released'
          };
        } else if (!isSingleRelease && isProjectReleaseType(song.releaseType)) {
          albumMap[key].type = song.releaseType;
          if (song.coverArt) albumMap[key].coverArt = song.coverArt;
          if (song.releaseDate) {
            const cur = albumMap[key].releaseDate;
            const curVal = cur ? cur.year * 10000 + cur.month * 100 + cur.day : 0;
            const nextVal = song.releaseDate.year * 10000 + song.releaseDate.month * 100 + song.releaseDate.day;
            if (nextVal > curVal) albumMap[key].releaseDate = song.releaseDate;
          }
        }
        albumMap[key].songs.push(song);

        // Keep released pre-release singles visible in Singles & All sections with their single covers,
        // while keeping them grouped inside the album tracklist and keeping Popular top 10 songs on album covers.
        if (
          isPartOfReleasedProject &&
          isSingleRelease &&
          !singlesList.some(existing => existing.id === `single-${song.id}`)
        ) {
          singlesList.push({
            id: `single-${song.id}`,
            title: song.title,
            artist: song.primaryArtist ? `${song.primaryArtist} feat. ${artist.name}` : artist.name,
            coverArt: song.originalCoverArt || song.coverArt || getSongCoverArt(song.title, undefined, artist.name),
            releaseDate: song.postReleaseSingleDate || song.releaseDate,
            type: ReleaseType.SINGLE,
            songs: [song],
            status: 'Released'
          });
        }
      } else {
        if (!singlesList.some(existing => existing.id === `single-${song.id}`)) {
          singlesList.push({
            id: `single-${song.id}`,
            title: song.title,
            artist: song.primaryArtist ? `${song.primaryArtist} feat. ${artist.name}` : artist.name,
            coverArt: song.originalCoverArt || song.coverArt || getSongCoverArt(song.title, undefined, artist.name),
            releaseDate: song.postReleaseSingleDate || song.releaseDate,
            type: ReleaseType.SINGLE,
            songs: [song],
            status: 'Released'
          });
        }
      }
    });

    const albumList = Object.values(albumMap).map(a => {
      a.songs.sort((x, y) => (x.trackNumber || 0) - (y.trackNumber || 0));
      return a;
    });

    return [...albumList, ...singlesList].sort((a, b) => {
      const dateA = a.releaseDate ? a.releaseDate.year * 10000 + a.releaseDate.month * 100 + a.releaseDate.day : 0;
      const dateB = b.releaseDate ? b.releaseDate.year * 10000 + b.releaseDate.month * 100 + b.releaseDate.day : 0;
      return dateB - dateA;
    });
  }, [releasedSongs, artist.name, announcedProjectTitles, scheduledProjectKeys]);

  // Separate Albums, Singles/EPs & Compilations
  const albumProjects = useMemo(() => {
    return projectGroups.filter(p => 
      p.type === ReleaseType.ALBUM || 
      p.type === ReleaseType.DELUXE || 
      p.type === ReleaseType.RE_UP || 
      p.type === ReleaseType.COLLAB_ALBUM ||
      p.type === ReleaseType.MIXTAPE ||
      (p.type !== ReleaseType.COMPILATION && p.type !== ReleaseType.LIVE_ALBUM && p.songs.length > 2)
    );
  }, [projectGroups]);

  const singlesAndEps = useMemo(() => {
    return projectGroups.filter(p => 
      p.type === ReleaseType.SINGLE || 
      p.type === ReleaseType.EP || 
      p.type === ReleaseType.ALBUM_SINGLE || 
      (p.type !== ReleaseType.COMPILATION && p.songs.length <= 2)
    );
  }, [projectGroups]);

  const compilationProjects = useMemo(() => {
    return projectGroups.filter(p => 
      p.type === ReleaseType.COMPILATION || 
      p.type === ReleaseType.LIVE_ALBUM
    );
  }, [projectGroups]);

  // Scheduled upcoming projects for Countdown / Pre-save cards
  const scheduledProjects = useMemo((): ProjectGroup[] => {
    const scheduledSongs = (artist.songs || []).filter(s => s.status === 'Scheduled');
    if (scheduledSongs.length === 0) return [];
    const grouped: Record<string, ProjectGroup> = {};

    scheduledSongs.forEach(song => {
      const key = (song.projectTitle || '').trim() || song.title;
      if (!grouped[key]) {
        const releasedSameProject = (artist.songs || []).filter(
          s => s.status === 'Released' && ((s.projectTitle || '').trim() === key)
        );
        grouped[key] = {
          id: `countdown-${song.id}`,
          title: key,
          artist: artist.name,
          coverArt: song.coverArt || song.originalCoverArt || artist.profilePic || null,
          releaseDate: song.releaseDate,
          type: song.releaseType || ReleaseType.ALBUM,
          songs: [...releasedSameProject],
          status: 'Scheduled',
        };
      }
      if (!grouped[key].songs.some(x => x.id === song.id)) {
        grouped[key].songs.push(song);
      }
    });

    return Object.values(grouped).map(g => ({
      ...g,
      songs: [...g.songs].sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0))
    }));
  }, [artist.songs, artist.name, artist.profilePic]);

  // Latest Release for banner & "Latest release" section
  const latestRelease = useMemo(() => {
    return projectGroups[0] || null;
  }, [projectGroups]);

  // Music tab Popular Releases filtered by selected chip
  const filteredScheduledReleases = useMemo(() => {
    if (musicReleasesFilter === 'albums') {
      return scheduledProjects.filter(
        p => p.type === ReleaseType.ALBUM || p.type === ReleaseType.DELUXE || p.type === ReleaseType.RE_UP || p.type === ReleaseType.COLLAB_ALBUM || p.type === ReleaseType.MIXTAPE || p.songs.length > 2
      );
    }
    if (musicReleasesFilter === 'singles') {
      return scheduledProjects.filter(p => p.type === ReleaseType.SINGLE || p.type === ReleaseType.ALBUM_SINGLE);
    }
    if (musicReleasesFilter === 'compilations') {
      return scheduledProjects.filter(p => p.type === ReleaseType.EP);
    }
    return scheduledProjects;
  }, [musicReleasesFilter, scheduledProjects]);

  const filteredMusicReleases = useMemo(() => {
    if (musicReleasesFilter === 'albums') return albumProjects.slice(0, 6);
    if (musicReleasesFilter === 'singles') {
      return projectGroups.filter(p => p.type === ReleaseType.SINGLE || p.type === ReleaseType.ALBUM_SINGLE || p.songs.length === 1).slice(0, 6);
    }
    if (musicReleasesFilter === 'compilations') {
      return projectGroups.filter(p => p.type === ReleaseType.EP).slice(0, 6);
    }
    return projectGroups.slice(0, 5);
  }, [musicReleasesFilter, projectGroups, albumProjects]);

  // Featuring [Artist] playlists — authentic "This Is" (strictly player's own released songs) & Radio & Editorial
  const featuringPlaylists = useMemo((): SpotifyPlaylistCard[] => {
    const ownReleasedSongs = popularSongs.filter(s => !s.primaryArtist || s.primaryArtist === artist.name);
    const totalSavesBase = Math.max(12000, Math.round((artist.stats?.followers || 50000) * 0.045));
    const sideArtist1 = REAL_ARTISTS[0]?.photo || latestRelease?.coverArt || artist.profilePic || '';
    const sideArtist2 = REAL_ARTISTS[1]?.photo || popularSongs[1]?.coverArt || artist.profilePic || '';

    return [
      {
        id: 'this-is-artist',
        title: `This Is ${artist.name}`,
        subtitle: `The essential tracks, all in one playlist.`,
        coverArt: artist.spotifyProfilePic || artist.profilePic || artist.headerPic || latestRelease?.coverArt || null,
        accentGradient: 'from-[#f9a8d4] to-[#f472b6]',
        isThisIs: true,
        savesCount: totalSavesBase,
        songs: ownReleasedSongs,
      },
      {
        id: 'artist-radio',
        title: `${artist.name} Radio`,
        subtitle: `With ${REAL_ARTISTS[0]?.name || 'Top Artists'}, ${REAL_ARTISTS[1]?.name || 'Stars'} and more`,
        coverArt: artist.spotifyProfilePic || artist.profilePic || latestRelease?.coverArt || null,
        accentGradient: 'from-[#9ef0b3] to-[#6ee7b7]',
        isRadio: true,
        radioThumbs: [sideArtist1, artist.spotifyProfilePic || artist.profilePic || '', sideArtist2],
        savesCount: Math.max(5000, Math.round(totalSavesBase * 0.42)),
        songs: ownReleasedSongs.slice(0, 12),
      },
      {
        id: 'genre-mix',
        title: `${artist.mainGenre} Mix`,
        subtitle: `${artist.name} and today's biggest ${artist.mainGenre} hits`,
        coverArt: popularSongs[0]?.coverArt || artist.headerPic || artist.profilePic || null,
        accentGradient: 'from-amber-500 to-rose-800',
        savesCount: Math.max(2500, Math.round(totalSavesBase * 0.25)),
        songs: ownReleasedSongs.slice(0, 10),
      },
    ];
  }, [artist.name, artist.spotifyProfilePic, artist.profilePic, artist.headerPic, artist.mainGenre, artist.stats?.followers, latestRelease, popularSongs]);

  // Discovered On playlists (from actual playlistPlacements + genre flagship fallback)
  const discoveredOnPlaylists = useMemo((): SpotifyPlaylistCard[] => {
    const cards: SpotifyPlaylistCard[] = [];
    const seen = new Set<string>();
    const totalSavesBase = Math.max(150000, Math.round((artist.stats?.followers || 250000) * 0.08));

    (artist.playlistPlacements || []).forEach((pl, idx) => {
      if (!pl.playlistName || seen.has(pl.playlistName.toLowerCase())) return;
      seen.add(pl.playlistName.toLowerCase());
      const matchingSongs = releasedSongs.filter(s =>
        (artist.playlistPlacements || []).some(p => p.playlistName === pl.playlistName && p.songId === s.id)
      );
      cards.push({
        id: `pl-${idx}-${pl.playlistName}`,
        title: pl.playlistName,
        subtitle: `Featured at #${pl.position || 1} on Spotify. Cover: ${artist.name}`,
        coverArt: pl.playlistCover || matchingSongs[0]?.coverArt || artist.profilePic || null,
        accentGradient: 'from-[#9f2a1f] to-[#52150e]',
        savesCount: Math.max(40000, Math.round(totalSavesBase * (1 - idx * 0.12))),
        songs: matchingSongs.length > 0 ? matchingSongs : popularSongs.slice(0, 8),
      });
    });

    const fallbacks: Array<{ title: string; subtitle: string; gradient: string; saves: number }> = [
      { title: 'Hot Hits USA', subtitle: `The hottest tracks in the United States. Cover: ${artist.name}`, gradient: 'from-[#9f2a1f] to-[#4a120c]', saves: 1579132 },
      { title: "Today's Top Hits", subtitle: `${artist.name} is on top of the Hottest 50!`, gradient: 'from-rose-600 to-amber-700', saves: 34210000 },
      { title: 'Pop Rising', subtitle: `Next-gen stars featuring ${artist.name}.`, gradient: 'from-[#7e22ce] to-[#3b0764]', saves: 3120400 },
      { title: 'New Music Friday', subtitle: 'The very best in new music this week.', gradient: 'from-blue-600 to-cyan-800', saves: 4280900 },
    ];

    fallbacks.forEach((fb, idx) => {
      if (cards.length >= 6 || seen.has(fb.title.toLowerCase())) return;
      cards.push({
        id: `fb-pl-${idx}`,
        title: fb.title,
        subtitle: fb.subtitle,
        coverArt: popularSongs[idx]?.coverArt || artist.profilePic || null,
        accentGradient: fb.gradient,
        savesCount: fb.saves,
        songs: popularSongs.slice(0, 8),
      });
    });

    return cards.slice(0, 6);
  }, [artist.playlistPlacements, artist.name, artist.profilePic, artist.stats?.followers, releasedSongs, popularSongs]);

  // Active Pinned Artist Pick (strictly optional — only shown when the player sets one)
  const activeArtistPick = useMemo(() => {
    return artist.spotifyArtistPick || null;
  }, [artist.spotifyArtistPick]);

  // Features list
  const featuredSongs = useMemo(() => {
    return releasedSongs.filter(s => {
      if (!s) return false;
      const title = String(s.title || '');
      return Boolean(s.isPlayerFeature || title.includes('feat.') || title.includes('ft.'));
    });
  }, [releasedSongs]);

  // Real upcoming tour concerts only (exact dates and locations, no fake placeholder events)
  const tourEvents = useMemo((): TourEventItem[] => {
    if (!artist.tours || artist.tours.length === 0) return [];
    const stops: Array<TourEventItem & { sortKey: number }> = [];

    artist.tours.forEach(t => {
      if (!t || t.status === 'Completed' || !Array.isArray(t.shows)) return;
      t.shows.forEach((show, idx) => {
        if (!show || show.status !== 'Upcoming' || !show.date) return;
        const monthIdx =
          typeof show.date.month === 'number' && show.date.month >= 0 && show.date.month < 12
            ? show.date.month
            : -1;
        const day = typeof show.date.day === 'number' && show.date.day > 0 ? show.date.day : -1;
        const year = typeof show.date.year === 'number' && show.date.year > 0 ? show.date.year : (artist.currentYear || 2026);
        const city = (show.city || '').trim();
        const venueName = (show.venueName || '').trim();
        if (monthIdx < 0 || day < 0 || (!city && !venueName)) return;

        const m = MONTHS[monthIdx]?.substring(0, 3) || '';
        stops.push({
          id: show.id || `${t.id}-show-${idx}`,
          month: m,
          day,
          city: city || venueName,
          venue: venueName || city,
          dateStr: `${m} ${day}, ${year}${venueName ? ` • ${venueName}` : ''}`,
          sortKey: year * 10000 + monthIdx * 100 + day,
        });
      });
    });

    return stops
      .sort((a, b) => a.sortKey - b.sortKey)
      .map(({ sortKey: _sortKey, ...ev }) => ev);
  }, [artist.tours, artist.currentYear]);

  // Merchandise items — only show real merch created by the player
  const merchItems = useMemo(() => {
    if (artist.merch && artist.merch.length > 0) {
      return artist.merch.slice(0, 8);
    }
    return [];
  }, [artist.merch]);

  // Similar artists pool
  const similarArtists = useMemo(() => {
    return (REAL_ARTISTS || [])
      .filter(a => a.name.toLowerCase() !== artist.name.toLowerCase() && !isAiArtistRemoved(a.name, artist.removedAiArtists))
      .slice(0, 6);
  }, [artist.name, artist.removedAiArtists]);

  // World rank calculation (only shown on Spotify if in the top 500 in the world)
  const worldRank = useMemo(() => {
    const listeners = artist.stats?.monthlyListeners || 0;
    if (listeners <= 0) return null;
    if (listeners >= 115000000) return '#1 in the world';
    if (listeners >= 105000000) return '#2 in the world';
    if (listeners >= 95000000) return '#5 in the world';
    if (listeners >= 80000000) return '#10 in the world';
    if (listeners >= 65000000) return '#20 in the world';
    if (listeners >= 50000000) return '#45 in the world';
    if (listeners >= 35000000) return '#85 in the world';
    if (listeners >= 25000000) return '#150 in the world';
    if (listeners >= 18000000) return '#280 in the world';
    if (listeners >= 12000000) return '#450 in the world';
    return null;
  }, [artist.stats?.monthlyListeners]);

  // Default initial song to play
  useEffect(() => {
    if (!isPlayerDismissed && !currentSong && popularSongs.length > 0) {
      setCurrentSong(popularSongs[0]);
    }
  }, [popularSongs, currentSong, isPlayerDismissed]);

  const handleDismissPlayer = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setCurrentSong(null);
    setIsPlayerDismissed(true);
    setShowFullPlayer(false);
    triggerToast("Player closed");
  };

  // Audio Playback Handler
  const handleTogglePlaySong = (song: Song, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsPlayerDismissed(false);

    if (currentSong?.id === song.id) {
      if (isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      } else {
        audioRef.current?.play().catch(() => {});
        setIsPlaying(true);
      }
    } else {
      setCurrentSong(song);
      setCurrentTimeSec(0);
      setIsPlaying(true);
      if (audioRef.current) {
        audioRef.current.src = song.audioUrl || song.previewUrl || '';
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      triggerToast(`Playing "${song.title}"`);
    }
  };

  const handleTogglePlayCurrent = () => {
    setIsPlayerDismissed(false);
    if (!currentSong) {
      if (popularSongs.length > 0) {
        handleTogglePlaySong(popularSongs[0]);
      }
      return;
    }
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      audioRef.current?.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleNextTrack = () => {
    const pool = viewingProject ? viewingProject.songs : popularSongs;
    if (pool.length === 0) return;
    const curIdx = pool.findIndex(s => s.id === currentSong?.id);
    const nextIdx = (curIdx + 1) % pool.length;
    handleTogglePlaySong(pool[nextIdx]);
  };

  const handlePrevTrack = () => {
    const pool = viewingProject ? viewingProject.songs : popularSongs;
    if (pool.length === 0) return;
    if (currentTimeSec > 3) {
      setCurrentTimeSec(0);
      if (audioRef.current) audioRef.current.currentTime = 0;
      return;
    }
    const curIdx = pool.findIndex(s => s.id === currentSong?.id);
    const prevIdx = curIdx <= 0 ? pool.length - 1 : curIdx - 1;
    handleTogglePlaySong(pool[prevIdx]);
  };

  const toggleHeart = (songId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setLikedSongIds(prev => {
      const next = !prev[songId];
      triggerToast(next ? "Added to Liked Songs" : "Removed from Liked Songs");
      return { ...prev, [songId]: next };
    });
  };

  const toggleFollow = () => {
    triggerToast(`Viewing your artist profile`);
  };

  // Timer simulation ticker when song is playing
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isPlaying) {
      timer = setInterval(() => {
        setCurrentTimeSec(prev => {
          if (prev >= durationSec) {
            if (isRepeat) return 0;
            handleNextTrack();
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, durationSec, isRepeat]);

  // Sync duration when song changes
  useEffect(() => {
    if (currentSong?.duration) {
      const parts = currentSong.duration.split(':');
      if (parts.length === 2) {
        const sec = (parseInt(parts[0], 10) || 3) * 60 + (parseInt(parts[1], 10) || 0);
        setDurationSec(sec);
      } else {
        setDurationSec(210);
      }
    } else {
      setDurationSec(210);
    }
    setCurrentTimeSec(0);
  }, [currentSong]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Scroll listener to toggle sticky top bar title
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrolledDown(e.currentTarget.scrollTop > 180);
  };

  // Filtered search results
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    const songs = releasedSongs.filter(s => s && String(s.title || '').toLowerCase().includes(q));
    const projects = projectGroups.filter(p => p && String(p.title || '').toLowerCase().includes(q));
    return { songs, projects };
  }, [searchQuery, releasedSongs, projectGroups]);

  // Hero image uses Spotify for Artists custom profile pic if set, otherwise main artist photo
  const spotifyAvatar = artist.spotifyProfilePic || artist.profilePic || artist.headerPic || '';
  const heroImage = spotifyAvatar;

  const getDaysUntilRelease = (date: { day: number; month: number; year: number } | null) => {
    if (!date) return 7;
    const nowDays = (artist.currentYear || 2026) * 365 + (artist.currentMonth || 0) * 30 + (artist.currentDay || 1);
    const targetDays = date.year * 365 + date.month * 30 + date.day;
    return Math.max(1, targetDays - nowDays);
  };

  const isPreSaved = (title: string) =>
    Boolean(localPreSaves[title] || (artist.spotifyPreSavedProjectTitles || []).includes(title));

  const togglePreSave = (proj: ProjectGroup) => {
    const currentlySaved = isPreSaved(proj.title);
    const nextSaved = !currentlySaved;
    setLocalPreSaves(prev => ({ ...prev, [proj.title]: nextSaved }));
    if (onUpdateArtist) {
      const existing = artist.spotifyPreSavedProjectTitles || [];
      const nextList = nextSaved
        ? Array.from(new Set([...existing, proj.title]))
        : existing.filter(t => t !== proj.title);
      onUpdateArtist({ ...artist, spotifyPreSavedProjectTitles: nextList });
    }
    triggerToast(nextSaved ? `Pre-saved "${proj.title}"` : `Removed pre-save for "${proj.title}"`);
  };

  const getReleaseDateShort = (date: { day: number; month: number; year: number } | null) => {
    if (!date) return 'Soon';
    const monthName = MONTHS[Math.min(11, Math.max(0, date.month || 0))] || 'Jan';
    return `${monthName.slice(0, 3)} ${date.day || 1}`;
  };

  const getReleaseDateFull = (date: { day: number; month: number; year: number } | null) => {
    if (!date) return 'Coming Soon';
    const monthName = MONTHS[Math.min(11, Math.max(0, date.month || 0))] || 'January';
    return `${monthName} ${date.day || 1}, ${date.year || artist.currentYear || 2027}`;
  };

  const getCountdownBreakdown = (date: { day: number; month: number; year: number } | null) => {
    const daysTotal = getDaysUntilRelease(date);
    const seedHours = 19 - (((artist.currentDay || 1) * 3) % 12);
    const seedMins = 29;
    const seedSecs = 50;
    const totalSecsInDay = Math.max(0, seedHours * 3600 + seedMins * 60 + seedSecs - countdownTick);
    const hours = Math.floor((totalSecsInDay % 86400) / 3600);
    const minutes = Math.floor((totalSecsInDay % 3600) / 60);
    const seconds = totalSecsInDay % 60;
    return {
      days: String(Math.max(0, daysTotal)).padStart(2, '0'),
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
      seconds: String(seconds).padStart(2, '0'),
    };
  };

  const getReleaseTypeLabel = (type?: ReleaseType) => {
    if (type === ReleaseType.SINGLE || type === ReleaseType.ALBUM_SINGLE) return 'Single';
    if (type === ReleaseType.EP) return 'EP';
    if (type === ReleaseType.MIXTAPE) return 'Mixtape';
    if (type === ReleaseType.COMPILATION) return 'Compilation';
    return 'Album';
  };

  const handleReadMediaFile = async (file: File, onLoaded: (dataUrl: string, isVideo: boolean) => void) => {
    try {
      const result = await loadSafeMediaFile(file, { allowVideo: true, maxDim: 900, quality: 0.82 });
      if (!result) {
        triggerToast('Could not load that file');
        return;
      }
      if (result.isSessionOnly && (result.isVideo || result.isGif)) {
        triggerToast(`Loaded ${result.isVideo ? 'video' : 'GIF'} smoothly for this session`);
      }
      onLoaded(result.url, result.isVideo);
    } catch {
      triggerToast('Could not load that file');
    }
  };

  const handleSetCountdownHero = (projectTitle: string, url: string | null, isVideo = false) => {
    if (!onUpdateArtist) return;
    const prevAll = artist.spotifyCountdownMedia || {};
    const prevEntry = prevAll[projectTitle] || {};
    onUpdateArtist({
      ...artist,
      spotifyCountdownMedia: {
        ...prevAll,
        [projectTitle]: {
          ...prevEntry,
          heroUrl: url,
          heroIsVideo: isVideo,
        },
      },
    });
    triggerToast(url ? 'Countdown hero updated' : 'Reset countdown hero to cover art');
  };

  const handleAddCountdownClip = (projectTitle: string, url: string, isVideo = false) => {
    if (!onUpdateArtist) return;
    const prevAll = artist.spotifyCountdownMedia || {};
    const prevEntry = prevAll[projectTitle] || {};
    const existingClips = prevEntry.clips || [];
    const newClip = { id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, url, isVideo };
    onUpdateArtist({
      ...artist,
      spotifyCountdownMedia: {
        ...prevAll,
        [projectTitle]: {
          ...prevEntry,
          heroUrl: prevEntry.heroUrl || url,
          heroIsVideo: prevEntry.heroUrl ? prevEntry.heroIsVideo : isVideo,
          clips: [newClip, ...existingClips].slice(0, 8),
        },
      },
    });
    triggerToast('Added countdown video');
  };

  const handleRemoveCountdownClip = (projectTitle: string, clipId: string) => {
    if (!onUpdateArtist) return;
    const prevAll = artist.spotifyCountdownMedia || {};
    const prevEntry = prevAll[projectTitle] || {};
    const nextClips = (prevEntry.clips || []).filter(c => c.id !== clipId);
    onUpdateArtist({
      ...artist,
      spotifyCountdownMedia: {
        ...prevAll,
        [projectTitle]: {
          ...prevEntry,
          clips: nextClips,
        },
      },
    });
    triggerToast('Removed countdown clip');
  };

  const handleOpenArtistPick = () => {
    if (!activeArtistPick) return;
    if (activeArtistPick.targetType === 'tour') {
      setActiveTab('Events');
      return;
    }
    if (activeArtistPick.targetType === 'playlist') {
      setActivePlaylistModal(featuringPlaylists[0]);
      return;
    }
    const foundScheduled = scheduledProjects.find(p => p.id === activeArtistPick.targetId || p.title === activeArtistPick.title);
    if (foundScheduled) {
      setCountdownModalProject(foundScheduled);
      return;
    }
    const foundProj = projectGroups.find(p => p.id === activeArtistPick.targetId || p.title === activeArtistPick.title);
    if (foundProj) {
      setViewingProject(foundProj);
      return;
    }
    const foundSong = releasedSongs.find(s => s.id === activeArtistPick.targetId || s.title === activeArtistPick.title);
    if (foundSong) {
      handleTogglePlaySong(foundSong);
    }
  };

  const cycleShuffleMode = () => {
    const next = shuffleMode === 'off' ? 'smart' : shuffleMode === 'smart' ? 'standard' : 'off';
    setShuffleMode(next);
    triggerToast(
      next === 'smart'
        ? 'Smart Shuffle On'
        : next === 'standard'
          ? 'Shuffle On'
          : 'Shuffle Off'
    );
  };

  return (
    <div className="h-full w-full bg-[#000000] text-white flex flex-col font-sans select-none overflow-hidden relative">
      {/* Hidden Audio Player Element */}
      <audio 
        ref={audioRef} 
        onEnded={handleNextTrack}
        onError={() => {}}
      />

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-full bg-[#282828] text-white text-xs font-bold shadow-2xl border border-white/10 animate-in fade-in slide-in-from-top-3 flex items-center gap-2">
          <Check size={14} className="text-[#1ed760]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MAIN MOBILE SCREEN FRAME */}
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-[#121212] flex flex-col relative overflow-hidden shadow-2xl border-x border-zinc-900/80">
        
        {/* ======================================================== */}
        {/* VIEW 1: RELEASES SUB-PAGE (Screenshots 3, 4, 5) */}
        {/* ======================================================== */}
        {viewingReleases ? (
          <div className="flex-1 flex flex-col bg-[#121212] overflow-hidden">
            {/* Header: < Back arrow, Releases centered title */}
            <div className="h-14 px-4 flex items-center justify-between shrink-0 border-b border-white/5 bg-[#121212] z-30">
              <button 
                onClick={() => setViewingReleases(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
              >
                <ChevronLeft size={26} className="-ml-1" />
              </button>
              <h1 className="text-base font-bold text-white tracking-tight">Releases</h1>
              <div className="w-9" />
            </div>

            {/* Filter Chips Horizontal Row (Screenshots 3, 4, 5) */}
            <div className="px-4 py-3 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0 border-b border-white/5">
              {releasesFilter !== 'all' && (
                <button 
                  onClick={() => setReleasesFilter('all')}
                  className="w-8 h-8 rounded-full bg-[#242424] hover:bg-[#2e2e2e] flex items-center justify-center text-white shrink-0 active:scale-95 transition-all"
                >
                  <X size={15} />
                </button>
              )}

              <button
                onClick={() => setReleasesFilter(releasesFilter === 'albums' ? 'all' : 'albums')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all ${
                  releasesFilter === 'albums' 
                    ? 'bg-[#1ed760] text-black font-extrabold shadow-md' 
                    : 'bg-[#242424] text-white hover:bg-[#2e2e2e]'
                }`}
              >
                Albums
              </button>

              <button
                onClick={() => setReleasesFilter(releasesFilter === 'singles' ? 'all' : 'singles')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all ${
                  releasesFilter === 'singles' 
                    ? 'bg-[#1ed760] text-black font-extrabold shadow-md' 
                    : 'bg-[#242424] text-white hover:bg-[#2e2e2e]'
                }`}
              >
                Singles and EPs
              </button>

              <button
                onClick={() => setReleasesFilter(releasesFilter === 'compilations' ? 'all' : 'compilations')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all ${
                  releasesFilter === 'compilations' 
                    ? 'bg-[#1ed760] text-black font-extrabold shadow-md' 
                    : 'bg-[#242424] text-white hover:bg-[#2e2e2e]'
                }`}
              >
                Compilations
              </button>

              <button
                onClick={() => setReleasesFilter(releasesFilter === 'features' ? 'all' : 'features')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all ${
                  releasesFilter === 'features' 
                    ? 'bg-[#1ed760] text-black font-extrabold shadow-md' 
                    : 'bg-[#242424] text-white hover:bg-[#2e2e2e]'
                }`}
              >
                Features
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto custom-scroll px-4 py-4 space-y-6 pb-28">
              {/* Latest Release section */}
              {releasesFilter === 'all' && latestRelease && (
                <div className="space-y-3">
                  <h2 className="text-xl font-bold text-white tracking-tight">Latest release</h2>
                  <div 
                    onClick={() => {
                      setViewingProject(latestRelease);
                      setViewingReleases(false);
                    }}
                    className="flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/5 cursor-pointer active:bg-white/10 transition-colors"
                  >
                    <div className="w-16 h-16 rounded-md overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                      <img src={latestRelease.coverArt || artist.profilePic || ''} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-base text-white truncate">{latestRelease.title}</h3>
                      <p className="text-xs text-[#b3b3b3] mt-0.5">{latestRelease.releaseDate?.year || 2025}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Albums section (Screenshots 3, 4) */}
              {(releasesFilter === 'all' || releasesFilter === 'albums') && albumProjects.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-xl font-bold text-white tracking-tight">Albums</h2>
                  <div className="space-y-2">
                    {albumProjects.map(album => (
                      <div 
                        key={album.id}
                        onClick={() => {
                          setViewingProject(album);
                          setViewingReleases(false);
                        }}
                        className="flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/5 cursor-pointer active:bg-white/10 transition-colors"
                      >
                        <div className="w-16 h-16 rounded-md overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                          <img src={album.coverArt || artist.profilePic || ''} alt="" className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-base text-white truncate">{album.title}</h3>
                          <p className="text-xs text-[#b3b3b3] mt-0.5">{album.releaseDate?.year || 2024}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Singles and EPs section (Screenshot 5) */}
              {(releasesFilter === 'all' || releasesFilter === 'singles') && singlesAndEps.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-xl font-bold text-white tracking-tight">Singles and EPs</h2>
                  <div className="space-y-2">
                    {singlesAndEps.map(single => (
                      <div 
                        key={single.id}
                        onClick={() => {
                          setViewingProject(single);
                          setViewingReleases(false);
                        }}
                        className="flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/5 cursor-pointer active:bg-white/10 transition-colors"
                      >
                        <div className="w-16 h-16 rounded-md overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                          <img src={single.coverArt || artist.profilePic || ''} alt="" className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-base text-white truncate">{single.title}</h3>
                          <p className="text-xs text-[#b3b3b3] mt-0.5">{single.releaseDate?.year || 2025}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Features section */}
              {(releasesFilter === 'all' || releasesFilter === 'features') && featuredSongs.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-xl font-bold text-white tracking-tight">Features</h2>
                  <div className="space-y-2">
                    {featuredSongs.map(song => (
                      <div 
                        key={song.id}
                        onClick={() => handleTogglePlaySong(song)}
                        className="flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/5 cursor-pointer active:bg-white/10 transition-colors"
                      >
                        <div className="w-16 h-16 rounded-md overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                          <img src={song.coverArt || song.originalCoverArt || artist.profilePic || ''} alt="" className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold text-base text-white truncate">{song.title}</h3>
                          <p className="text-xs text-[#b3b3b3] mt-0.5">{song.primaryArtist ? `${song.primaryArtist} • ` : ''}{song.releaseDate?.year || 2025}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : viewingProject ? (
          /* ======================================================== */
          /* VIEW 2: ALBUM / SINGLE DETAIL VIEW (Exact Lana Screenshots) */
          /* ======================================================== */
          (() => {
            const firstSong = viewingProject.songs[0];
            const firstCanvas = firstSong ? artist.spotifySongCanvases?.[firstSong.id] : undefined;
            const totalMinutes = Math.max(
              viewingProject.songs.length,
              viewingProject.songs.reduce((acc, s) => {
                const parts = String(s.duration || '3:30').split(':');
                const mins = parseInt(parts[0], 10) || 3;
                const secs = parseInt(parts[1], 10) || 30;
                return acc + mins + secs / 60;
              }, 0)
            );
            const hrs = Math.floor(totalMinutes / 60);
            const remMins = Math.max(1, Math.round(totalMinutes % 60));
            const durationText = hrs > 0 ? `${hrs}hr ${remMins}min` : `${Math.max(1, Math.round(totalMinutes))}min`;
            const releaseYear = viewingProject.releaseDate?.year || artist.currentYear || 2026;
            const releaseDateFull = viewingProject.releaseDate
              ? `${(MONTHS[viewingProject.releaseDate.month] || 'Jan').slice(0, 3)} ${viewingProject.releaseDate.day || 1}, ${releaseYear}`
              : `${releaseYear}`;
            const isLatest = latestRelease?.id === viewingProject.id;
            const isSingleView = viewingProject.type === ReleaseType.SINGLE || viewingProject.songs.length === 1;
            const moreByArtist = projectGroups.filter(p => p.id !== viewingProject.id).slice(0, 6);

            return (
              <div className="flex-1 flex flex-col bg-gradient-to-b from-[#3d3a2f] via-[#121212] to-[#121212] overflow-y-auto custom-scroll pb-28 relative">
                {/* Floating Top Bar */}
                <div className="sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-[#121212]/20 backdrop-blur-sm">
                  <button
                    onClick={() => setViewingProject(null)}
                    className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-transform"
                  >
                    <ChevronLeft size={24} className="-ml-0.5" />
                  </button>
                  <div className="w-9" />
                </div>

                {/* Centered Artwork + Left-Aligned Metadata */}
                <div className="px-4 pt-0 pb-4 flex flex-col space-y-4">
                  <div className="w-[244px] h-[244px] mx-auto rounded-lg overflow-hidden shadow-[0_18px_46px_rgba(0,0,0,0.65)] bg-zinc-900 shrink-0">
                    <img
                      src={viewingProject.coverArt || artist.spotifyProfilePic || artist.profilePic || ''}
                      alt={viewingProject.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="space-y-1.5 text-left pt-1">
                    <h1
                      className={`font-black text-white tracking-tight leading-tight ${
                        (viewingProject.title || '').length > 26
                          ? 'text-[19px]'
                          : 'text-[24px]'
                      }`}
                    >
                      {viewingProject.title}
                    </h1>
                    <div className="flex items-center gap-2 pt-0.5">
                      <div className="w-6 h-6 rounded-full overflow-hidden bg-zinc-800 shrink-0">
                        <img src={artist.spotifyProfilePic || artist.profilePic || ''} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      </div>
                      <span className="text-[13.5px] font-bold text-white">{artist.name}</span>
                    </div>
                    <p className="text-[13px] font-medium text-[#b3b3b3]">
                      {getReleaseTypeLabel(viewingProject.type)} • {releaseDateFull}{isLatest ? ' • Latest release' : ''}
                    </p>
                  </div>

                  {/* Action Row (mini Canvas preview, +, Download, ... | Shuffle + Big Green Play) */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-4">
                      {/* Mini Canvas Card Stack */}
                      <button
                        type="button"
                        onClick={() => {
                          if (firstSong) setCanvasViewerSong(firstSong);
                        }}
                        className="relative w-8 h-11 rounded-[5px] overflow-hidden border border-white/25 bg-zinc-800 shadow-md active:scale-95 transition-transform shrink-0"
                        title="Open Canvas"
                      >
                        {firstCanvas?.url && !firstCanvas.isVideo ? (
                          <img src={firstCanvas.url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <img src={viewingProject.coverArt || artist.profilePic || ''} alt="" className="w-full h-full object-cover opacity-80" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleHeart(viewingProject.id)}
                        className="text-[#b3b3b3] hover:text-white transition-colors"
                      >
                        {likedSongIds[viewingProject.id] ? (
                          <CheckCircle2 size={24} className="text-[#1ed760]" />
                        ) : (
                          <PlusCircle size={24} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerToast('Saved for offline listening')}
                        className="text-[#b3b3b3] hover:text-white transition-colors"
                      >
                        <ArrowDownCircle size={24} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowActionSheet(true)}
                        className="text-[#b3b3b3] hover:text-white transition-colors"
                      >
                        <MoreHorizontal size={22} />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={cycleShuffleMode}
                        className="relative text-[#1ed760] transition-colors"
                        title="Shuffle"
                      >
                        <Shuffle size={22} />
                        <span className="w-1 h-1 rounded-full bg-[#1ed760] block mx-auto mt-0.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (viewingProject.songs.length > 0) {
                            handleTogglePlaySong(viewingProject.songs[0]);
                          }
                        }}
                        className="w-13 h-13 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] active:scale-95 text-black flex items-center justify-center shadow-lg transition-transform cursor-pointer"
                      >
                        {isPlaying && viewingProject.songs.some(s => s.id === currentSong?.id) ? (
                          <Pause size={22} fill="currentColor" />
                        ) : (
                          <Play size={22} fill="currentColor" className="ml-0.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Clean Tracklist (matching Lana screenshots — NO track numbers clutter or durations column) */}
                <div className="px-4 space-y-1">
                  {viewingProject.songs.map(song => {
                    const isThisPlaying = currentSong?.id === song.id && isPlaying;
                    return (
                      <div
                        key={song.id}
                        onClick={() => handleTogglePlaySong(song)}
                        className="py-2.5 flex items-center justify-between gap-3 active:bg-white/5 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <h4 className={`text-[15.5px] font-bold truncate leading-snug ${isThisPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
                            {song.title}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {song.isExplicit && (
                              <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[2px] bg-[#b3b3b3] text-[#121212] text-[9px] font-black leading-none shrink-0">
                                E
                              </span>
                            )}
                            <p className="text-[13px] font-medium text-[#b3b3b3] truncate">
                              {song.artistName || artist.name}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setShowActionSheet(true);
                          }}
                          className="text-[#b3b3b3] hover:text-white p-1 shrink-0"
                        >
                          <MoreHorizontal size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Songs count & duration */}
                <div className="px-4 pt-4 pb-5">
                  <p className="text-[13.5px] font-bold text-white">
                    {viewingProject.songs.length} {viewingProject.songs.length === 1 ? 'song' : 'songs'} • {durationText}
                  </p>
                </div>

                {/* More by [Artist] */}
                {moreByArtist.length > 0 && (
                  <div className="px-4 space-y-3 pb-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[19px] font-black text-white tracking-tight truncate pr-2">
                        More by {artist.name}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setViewingProject(null);
                          setViewingReleases(true);
                        }}
                        className="text-[13px] font-bold text-[#b3b3b3] hover:text-white shrink-0"
                      >
                        Show all
                      </button>
                    </div>
                    <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                      {moreByArtist.map(item => (
                        <div
                          key={`more-${item.id}`}
                          onClick={() => setViewingProject(item)}
                          className="w-[144px] shrink-0 space-y-2 cursor-pointer"
                        >
                          <div className="w-[144px] h-[144px] rounded-md overflow-hidden bg-zinc-800 shadow-md">
                            <img src={item.coverArt || artist.profilePic || ''} alt={item.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <p className="text-[14px] font-bold text-white truncate">{item.title}</p>
                            <p className="text-[12px] font-medium text-[#b3b3b3] truncate">
                              {latestRelease?.id === item.id ? 'Latest' : (item.releaseDate?.year || releaseYear)} • {getReleaseTypeLabel(item.type)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* You might also like (Album view) */}
                {!isSingleView && discoveredOnPlaylists.length > 0 && (
                  <div className="px-4 space-y-3 pb-6">
                    <h2 className="text-[19px] font-black text-white tracking-tight">You might also like</h2>
                    <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                      {discoveredOnPlaylists.slice(0, 4).map(pl => (
                        <div
                          key={`ymal-${pl.id}`}
                          onClick={() => setActivePlaylistModal(pl)}
                          className="w-[144px] shrink-0 space-y-2 cursor-pointer"
                        >
                          <div className={`w-[144px] h-[144px] rounded-md overflow-hidden bg-gradient-to-br ${pl.accentGradient} relative shadow-md`}>
                            {pl.coverArt && (
                              <img src={pl.coverArt} alt={pl.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                            <span className="absolute bottom-2 left-2 right-2 text-[13px] font-black text-white truncate drop-shadow">
                              {pl.title}
                            </span>
                          </div>
                          <p className="text-[12px] font-medium text-[#b3b3b3] line-clamp-2 leading-snug">{pl.subtitle}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Copyright Lines */}
                <div className="px-4 pt-1 pb-4 space-y-0.5 text-[11.5px] font-medium text-[#b3b3b3] leading-relaxed">
                  <p>© {releaseYear} {artist.name}, under exclusive licence</p>
                  <p>℗ {releaseYear} {artist.name}, under exclusive licence</p>
                </div>
              </div>
            );
          })()
        ) : activeBottomNav === 'search' ? (
          /* ======================================================== */
          /* VIEW 3: SEARCH TAB */
          /* ======================================================== */
          <div className="flex-1 flex flex-col bg-[#121212] overflow-y-auto custom-scroll p-4 space-y-5 pb-28">
            <h1 className="text-2xl font-black text-white pt-2">Search</h1>
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input 
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="What do you want to listen to?"
                className="w-full h-11 pl-10 pr-9 rounded-md bg-white text-black font-semibold text-sm placeholder:text-zinc-500 outline-none"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-black font-bold text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {searchResults ? (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-white">Top Songs</h2>
                <div className="space-y-2">
                  {searchResults.songs.map(song => (
                    <div 
                      key={song.id}
                      onClick={() => handleTogglePlaySong(song)}
                      className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer active:bg-white/10"
                    >
                      <img src={song.coverArt || artist.profilePic || ''} alt="" className="w-11 h-11 rounded object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-bold truncate ${currentSong?.id === song.id ? 'text-[#1ed760]' : 'text-white'}`}>{song.title}</p>
                        <p className="text-xs text-[#b3b3b3] truncate">{artist.name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4 pt-2">
                <h2 className="text-base font-bold text-white">Browse all</h2>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { title: 'Pop', color: 'from-pink-600 to-rose-700' },
                    { title: 'Hip-Hop', color: 'from-amber-600 to-orange-700' },
                    { title: 'R&B', color: 'from-purple-600 to-indigo-700' },
                    { title: 'Charts', color: 'from-blue-600 to-cyan-700' },
                    { title: 'Live Events', color: 'from-emerald-600 to-teal-700' },
                    { title: 'New Releases', color: 'from-red-600 to-rose-800' }
                  ].map(c => (
                    <div key={c.title} className={`h-24 rounded-lg bg-gradient-to-br ${c.color} p-3 font-bold text-base text-white relative overflow-hidden shadow-md cursor-pointer hover:scale-[1.02] transition-transform`}>
                      {c.title}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : activeBottomNav === 'library' ? (
          /* ======================================================== */
          /* VIEW 4: YOUR LIBRARY TAB */
          /* ======================================================== */
          <div className="flex-1 flex flex-col bg-[#121212] overflow-y-auto custom-scroll p-4 space-y-4 pb-28">
            <h1 className="text-2xl font-black text-white pt-2">Your Library</h1>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {['Playlists', 'Artists', 'Albums'].map(pill => (
                <span key={pill} className="px-3.5 py-1.5 rounded-full bg-[#242424] text-xs font-bold text-white shrink-0 cursor-pointer hover:bg-[#2e2e2e]">
                  {pill}
                </span>
              ))}
            </div>

            <div className="space-y-2 pt-2">
              <div 
                onClick={() => setActiveBottomNav('home')}
                className="flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/5 cursor-pointer"
              >
                <div className="w-14 h-14 rounded-full overflow-hidden bg-zinc-800 shrink-0">
                  <img src={artist.profilePic || ''} alt="" className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-white truncate">{artist.name}</p>
                  <p className="text-xs text-[#b3b3b3]">Artist • {formatMonthlyListeners(artist.stats?.monthlyListeners)} listeners</p>
                </div>
              </div>

              {albumProjects.map(a => (
                <div 
                  key={a.id}
                  onClick={() => setViewingProject(a)}
                  className="flex items-center gap-3.5 p-2 rounded-xl hover:bg-white/5 cursor-pointer"
                >
                  <div className="w-14 h-14 rounded-md overflow-hidden bg-zinc-800 shrink-0">
                    <img src={a.coverArt || ''} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-white truncate">{a.title}</p>
                    <p className="text-xs text-[#b3b3b3]">Album • {artist.name}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* VIEW 5: MAIN ARTIST PROFILE (Screenshots 1, 2, 6, 7, 8, 9, 10) */
          /* ======================================================== */
          <div 
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto custom-scroll relative pb-32"
          >
            {/* STICKY TOP NAV BAR WITH FADE-IN (Screenshots 8 & 9) */}
            <div className={`sticky top-0 z-40 h-14 px-4 flex items-center justify-between transition-all duration-300 ${
              scrolledDown ? 'bg-[#121212]/95 backdrop-blur-md shadow-lg border-b border-white/5' : 'bg-transparent'
            }`}>
              {/* Back button `<` */}
              <button 
                onClick={onBack}
                className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-transform shadow-md"
                title="Back to Dashboard"
              >
                <ChevronLeft size={24} className="-ml-0.5" />
              </button>

              {/* Centered Artist Name shown on scroll */}
              <h2 className={`text-base font-bold text-white truncate max-w-[200px] transition-opacity duration-300 ${
                scrolledDown ? 'opacity-100' : 'opacity-0'
              }`}>
                {artist.name}
              </h2>

              {/* Three dots option */}
              <button 
                onClick={() => setShowActionSheet(true)}
                className="w-9 h-9 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-transform shadow-md"
              >
                <MoreHorizontal size={18} />
              </button>
            </div>

            {/* ARTIST HERO HEADER */}
            <div className="relative -mt-14 w-full h-[340px] sm:h-[370px] overflow-hidden bg-gradient-to-br from-zinc-800 via-zinc-900 to-black">
              {heroImage ? (
                <img 
                  src={heroImage} 
                  alt={artist.name} 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top" 
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-950/50 via-zinc-900 to-black">
                  <Music size={64} className="text-zinc-700" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

              {/* Artist Name & Green Verified Badge Overlay */}
              <div className="absolute bottom-3.5 left-4 right-4 z-10 flex flex-col gap-2">
                <h1
                  className={`font-extrabold font-[family-name:'Figtree','Plus_Jakarta_Sans',sans-serif] text-white tracking-[-0.03em] leading-[1.05] drop-shadow-md whitespace-nowrap truncate ${
                    (artist.name || '').length > 26
                      ? 'text-[18px]'
                      : (artist.name || '').length > 20
                      ? 'text-[21px]'
                      : (artist.name || '').length > 16
                      ? 'text-[25px]'
                      : (artist.name || '').length > 13
                      ? 'text-[30px]'
                      : (artist.name || '').length > 10
                      ? 'text-[36px]'
                      : 'text-[44px]'
                  }`}
                >
                  {artist.name}
                </h1>
                <div className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] shrink-0 drop-shadow" aria-hidden="true">
                    <path
                      fill="#c2f4d1"
                      d="M12 1.5l2.35 1.58 2.83-.13 1.38 2.47 2.58 1.15.13 2.83L22.85 11.75 21.27 14.1l.13 2.83-2.47 1.38-1.15 2.58-2.83.13L12 22.6l-2.35-1.58-2.83.13-1.38-2.47-2.58-1.15-.13-2.83L1.15 12.25 2.73 9.9l-.13-2.83 2.47-1.38 1.15-2.58 2.83-.13L12 1.5z"
                    />
                    <path
                      fill="none"
                      stroke="#0a0a0a"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8.5 12.3l2.3 2.3 4.8-5"
                    />
                  </svg>
                  <span className="text-[13px] font-semibold font-[family-name:'Figtree','Plus_Jakarta_Sans',sans-serif] text-white drop-shadow leading-none">
                    Verified by Spotify
                  </span>
                </div>
              </div>
            </div>

            {/* MONTHLY LISTENERS & GLOBAL RANK */}
            <div className="px-4 pt-3 pb-0.5 bg-[#121212] flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#b3b3b3] tabular-nums">
                {formatMonthlyListeners(artist.stats?.monthlyListeners)} monthly listeners
              </p>
              {worldRank && (
                <button
                  type="button"
                  onClick={() => setShowAboutModal(true)}
                  className="text-[11px] font-bold text-[#3d91ff] hover:underline whitespace-nowrap shrink-0"
                >
                  {worldRank}
                </button>
              )}
            </div>

            {/* ACTION CONTROLS ROW */}
            <div className="px-4 pt-2.5 pb-3 flex items-center justify-between">
              {/* Left: Avatar Thumbnail + Follow Button + Options */}
              <div className="flex items-center gap-3">
                <div 
                  onClick={() => setShowAboutModal(true)}
                  className="w-9 h-9 rounded-md overflow-hidden border border-white/20 bg-zinc-800 shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  {heroImage ? (
                    <img src={heroImage} alt={artist.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-black text-zinc-400">{artist.name.charAt(0)}</div>
                  )}
                </div>

                {/* Follow Pill (always Follow on player's own Spotify) */}
                <button
                  onClick={toggleFollow}
                  className="px-4 py-1.5 rounded-full border border-zinc-500 hover:border-white text-xs font-bold text-white transition-all active:scale-95 min-h-[34px]"
                >
                  Follow
                </button>

                {/* Three dots */}
                <button 
                  onClick={() => setShowActionSheet(true)}
                  className="text-[#b3b3b3] hover:text-white p-1.5 transition-colors"
                  aria-label="More options"
                >
                  <MoreHorizontal size={22} />
                </button>
              </div>

              {/* Right: Smart Shuffle Toggle + Big Green Play Button */}
              <div className="flex items-center gap-4">
                <button 
                  onClick={cycleShuffleMode}
                  className={`relative transition-colors p-1.5 ${isShuffle ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'}`}
                  title={shuffleMode === 'smart' ? 'Smart Shuffle On' : isShuffle ? 'Shuffle On' : 'Smart Shuffle'}
                  aria-label="Toggle shuffle"
                >
                  <Shuffle size={22} />
                  {shuffleMode === 'smart' && (
                    <Sparkles size={11} className="absolute -top-0.5 -right-0.5 text-[#1ed760]" />
                  )}
                </button>

                <button 
                  onClick={handleTogglePlayCurrent}
                  className="w-13 h-13 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] hover:scale-105 active:scale-95 text-black flex items-center justify-center shadow-lg transition-transform cursor-pointer"
                  title="Play"
                >
                  {isPlaying ? (
                    <Pause size={22} fill="currentColor" />
                  ) : (
                    <Play size={22} fill="currentColor" className="ml-0.5" />
                  )}
                </button>
              </div>
            </div>

            {/* TABS BAR: Music, Clips, Events (and Merch only when artist has merch) */}
            <div className="px-4 flex items-center gap-6 shrink-0 font-[family-name:'Figtree','Plus_Jakarta_Sans',sans-serif]">
              {((merchItems.length > 0 ? ['Music', 'Clips', 'Events', 'Merch'] : ['Music', 'Clips', 'Events']) as Array<'Music' | 'Clips' | 'Events' | 'Merch'>).map(tab => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className="flex flex-col items-center py-2 transition-colors cursor-pointer"
                  >
                    <span className={`text-[15px] font-bold tracking-[-0.01em] ${isActive ? 'text-white' : 'text-[#b3b3b3] hover:text-white'}`}>
                      {tab}
                    </span>
                    {isActive ? (
                      <span className="h-[2.5px] bg-[#1ed760] rounded-full mt-1.5 w-full" />
                    ) : (
                      <span className="h-[2.5px] bg-transparent mt-1.5 w-full" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* ======================================================== */}
            {/* TAB CONTENT: MUSIC */}
            {/* ======================================================== */}
            {activeTab === 'Music' && (
              <div className="px-4 py-4 space-y-7">

                {/* 1. POPULAR TRACKS */}
                <div className="space-y-3 font-[family-name:'Figtree','Plus_Jakarta_Sans',sans-serif]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[20px] font-extrabold text-white tracking-[-0.02em] leading-none">Popular</h2>
                    {popularSongs.length > 5 && (
                      <button
                        type="button"
                        onClick={() => setShowAllPopular(!showAllPopular)}
                        className="text-[13px] font-bold text-[#b3b3b3] hover:text-white active:scale-95 transition-all cursor-pointer"
                      >
                        {showAllPopular ? 'Show less' : 'Show all'}
                      </button>
                    )}
                  </div>
                  
                  <div className="space-y-1">
                    {displayedPopular.map((song, idx) => {
                      const isThisPlaying = currentSong?.id === song.id && isPlaying;
                      return (
                        <div 
                          key={song.id}
                          onClick={() => handleTogglePlaySong(song)}
                          className="flex items-center justify-between group active:bg-white/5 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5 min-w-0 flex-1 pr-2">
                            <span className={`w-5 text-[14px] font-medium text-center tabular-nums shrink-0 ${isThisPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
                              {idx + 1}
                            </span>
                            
                            {/* Artwork thumbnail */}
                            <div className="w-[48px] h-[48px] rounded-[4px] overflow-hidden bg-zinc-800 shrink-0 relative">
                              {song.coverArt || song.originalCoverArt || artist.profilePic ? (
                                <img 
                                  src={song.coverArt || song.originalCoverArt || artist.profilePic || ''} 
                                  alt={song.title} 
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover" 
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-zinc-500">
                                  <Music size={16} />
                                </div>
                              )}
                            </div>

                            {/* Title, Explicit Tag & Stream Count */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className={`text-[15px] font-bold truncate leading-tight tracking-[-0.01em] ${isThisPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
                                  {song.title}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                {song.isExplicit && (
                                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[2px] bg-[#b3b3b3] text-[#121212] text-[9px] font-black leading-none shrink-0">
                                    E
                                  </span>
                                )}
                                <p className="text-[13px] text-[#b3b3b3] tabular-nums font-medium leading-tight truncate">
                                  {formatStreamsFull(song.streams ?? 0)}
                                </p>
                              </div>
                            </div>
                          </div>

                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowActionSheet(true);
                            }}
                            className="text-[#b3b3b3] hover:text-white p-1.5 shrink-0"
                          >
                            <MoreHorizontal size={19} />
                          </button>
                        </div>
                      );
                    })}

                    {/* Faded 6th song peek with overlapping Show more pill when collapsed */}
                    {!showAllPopular && popularSongs.length > 5 && (() => {
                      const peekSong = popularSongs[5];
                      const isPeekPlaying = currentSong?.id === peekSong.id && isPlaying;
                      return (
                        <div className="relative overflow-hidden">
                          <div
                            onClick={() => handleTogglePlaySong(peekSong)}
                            className="flex items-center justify-between py-1.5 rounded-lg pointer-events-none select-none"
                          >
                            <div className="flex items-center gap-3.5 min-w-0 flex-1 pr-2">
                              <span className={`w-5 text-[14px] font-medium text-center tabular-nums shrink-0 ${isPeekPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
                                6
                              </span>
                              <div className="w-[48px] h-[48px] rounded-[4px] overflow-hidden bg-zinc-800 shrink-0 relative">
                                {peekSong.coverArt || peekSong.originalCoverArt || artist.profilePic ? (
                                  <img
                                    src={peekSong.coverArt || peekSong.originalCoverArt || artist.profilePic || ''}
                                    alt={peekSong.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-zinc-500">
                                    <Music size={16} />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className={`text-[15px] font-bold truncate leading-tight tracking-[-0.01em] ${isPeekPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
                                  {peekSong.title}
                                </p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  {peekSong.isExplicit && (
                                    <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[2px] bg-[#b3b3b3] text-[#121212] text-[9px] font-black leading-none shrink-0">
                                      E
                                    </span>
                                  )}
                                  <p className="text-[13px] text-[#b3b3b3] tabular-nums font-medium leading-tight truncate">
                                    {formatStreamsFull(peekSong.streams ?? 0)}
                                  </p>
                                </div>
                              </div>
                            </div>
                            <span className="text-[#b3b3b3] p-1.5 shrink-0">
                              <MoreHorizontal size={19} />
                            </span>
                          </div>

                          {/* Smooth dark fade over the 6th track */}
                          <div className="absolute inset-0 bg-gradient-to-b from-[#121212]/25 via-[#121212]/70 to-[#121212] pointer-events-none" />

                          {/* Centered Show more pill overlapping the faded 6th track */}
                          <div className="absolute inset-x-0 bottom-0 flex justify-center pb-0.5">
                            <button
                              type="button"
                              onClick={() => setShowAllPopular(true)}
                              className="px-5 py-1.5 rounded-full border border-[#727272] bg-[#121212]/80 hover:border-white active:scale-95 text-[13px] font-bold text-white transition-all cursor-pointer backdrop-blur-sm"
                            >
                              Show more
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {showAllPopular && popularSongs.length > 5 && (
                    <div className="pt-2 flex justify-center">
                      <button 
                        type="button"
                        onClick={() => setShowAllPopular(false)}
                        className="px-5 py-1.5 rounded-full border border-[#727272] bg-transparent hover:border-white active:scale-95 text-[13px] font-bold text-white transition-all cursor-pointer"
                      >
                        Show less
                      </button>
                    </div>
                  )}
                </div>

                {/* 1B. ARTIST PICK (Exact Spotify placement: right under "Show more" — configured via top 3 dots) */}
                {activeArtistPick && (
                  <div className="space-y-3 pt-1 font-[family-name:'Figtree','Plus_Jakarta_Sans',sans-serif]">
                    <h2 className="text-[20px] font-extrabold text-white tracking-[-0.02em] leading-none">
                      Artist pick
                    </h2>
                    <div
                      onClick={handleOpenArtistPick}
                      className="relative w-full h-[216px] rounded-xl overflow-hidden bg-[#1e1e1e] cursor-pointer active:scale-[0.99] transition-transform shadow-xl"
                    >
                      {/* Full-bleed background photo */}
                      {(activeArtistPick.bgImage || activeArtistPick.coverArt || artist.headerPic || artist.profilePic) && (
                        <img
                          src={activeArtistPick.bgImage || activeArtistPick.coverArt || artist.headerPic || artist.profilePic || ''}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      )}
                      {/* Soft dark vignette gradient for crisp readability */}
                      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/15 to-black/80" />

                      {/* Top white speech bubble pill with tiny artist avatar */}
                      {activeArtistPick.comment && (
                        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center">
                          <div className="bg-white rounded-full pl-1 pr-3.5 py-1 flex items-center gap-2 shadow-lg max-w-full">
                            <div className="w-6 h-6 rounded-full overflow-hidden bg-zinc-200 shrink-0">
                              {(artist.profilePic || heroImage) && (
                                <img
                                  src={artist.profilePic || heroImage}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </div>
                            <span className="text-[13px] font-bold text-[#121212] tracking-[-0.01em] whitespace-nowrap truncate">
                              {activeArtistPick.comment}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Bottom row: square artwork + bold title + type + chevron */}
                      <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-end gap-3.5">
                        <div className="w-[74px] h-[74px] rounded-md overflow-hidden bg-zinc-800 shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
                          {activeArtistPick.coverArt || artist.profilePic ? (
                            <img
                              src={activeArtistPick.coverArt || artist.profilePic || ''}
                              alt={activeArtistPick.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-500">
                              <Music size={24} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 pb-1">
                          <h3
                            className={`font-extrabold text-white leading-tight whitespace-nowrap truncate drop-shadow ${
                              activeArtistPick.title.length > 26
                                ? 'text-[13.5px]'
                                : activeArtistPick.title.length > 18
                                ? 'text-[15px]'
                                : 'text-[16.5px]'
                            }`}
                          >
                            {activeArtistPick.title}
                          </h3>
                          <p className="text-[13.5px] font-medium text-white/85 truncate mt-0.5 drop-shadow">
                            {activeArtistPick.subtitle}
                          </p>
                        </div>
                        <ChevronRight size={22} className="text-white/90 shrink-0 mb-2 drop-shadow" />
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. POPULAR RELEASES (Exact Lana screenshot: uniform size & font across all pills and rows) */}
                <div className="space-y-3 pt-1 font-[family-name:'Figtree','Plus_Jakarta_Sans',sans-serif]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[20px] font-extrabold text-white tracking-[-0.02em] leading-none">
                      Popular Releases
                    </h2>
                    <button
                      type="button"
                      onClick={() => setViewingReleases(true)}
                      className="text-[13px] font-bold text-[#b3b3b3] hover:text-white active:scale-95 transition-all cursor-pointer"
                    >
                      Show all
                    </button>
                  </div>

                  {/* Filter Chips Row — identical font size, weight, height, padding */}
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    {(
                      [
                        { id: 'popular', label: 'All' },
                        { id: 'albums', label: 'Albums' },
                        { id: 'singles', label: 'Singles' },
                        { id: 'compilations', label: 'EPs' },
                      ] as const
                    ).map(chip => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setMusicReleasesFilter(chip.id)}
                        className={`h-[34px] px-4 rounded-full text-[13px] font-bold leading-none shrink-0 inline-flex items-center justify-center transition-colors cursor-pointer ${
                          musicReleasesFilter === chip.id
                            ? 'bg-[#1ed760] text-black'
                            : 'bg-[#2a2a2a] text-white hover:bg-[#333333]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  {filteredScheduledReleases.length === 0 && filteredMusicReleases.length === 0 ? (
                    <p className="text-[13px] text-[#b3b3b3] py-3">
                      No releases in this category yet.
                    </p>
                  ) : (
                    <div className="space-y-3.5 pt-1">
                      {/* Cap total visible Popular Releases strictly to 4 items matching reference screenshot */}
                      {filteredScheduledReleases.slice(0, 4).map(proj => (
                        <div
                          key={proj.id}
                          onClick={() => setCountdownModalProject(proj)}
                          className="flex items-center gap-4 rounded-xl hover:bg-white/5 active:bg-white/10 cursor-pointer transition-colors"
                        >
                          <div className="w-[88px] h-[88px] rounded-[6px] overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                            {proj.coverArt || artist.profilePic ? (
                              <img
                                src={proj.coverArt || artist.profilePic || ''}
                                alt={proj.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-500">
                                <Music size={26} />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[13px] font-medium text-[#b3b3b3] flex items-center gap-1.5 truncate">
                              <Calendar size={13} className="text-[#b3b3b3] shrink-0" />
                              <span>Releases on {getReleaseDateShort(proj.releaseDate)}</span>
                            </p>
                            <h3 className="text-[16px] font-bold text-white whitespace-nowrap truncate leading-snug">
                              {proj.title}
                            </h3>
                            <p className="text-[13.5px] font-medium text-[#b3b3b3] truncate">
                              {getReleaseTypeLabel(proj.type)} • {proj.releaseDate?.year || artist.currentYear || 2027}
                            </p>
                          </div>
                        </div>
                      ))}

                      {/* Released projects — fill remaining slots up to 4 total, 88x88 cover */}
                      {filteredMusicReleases.slice(0, Math.max(0, 4 - filteredScheduledReleases.length)).map(release => {
                        const isExplicitRelease = release.songs.some(s => s.isExplicit);
                        const isLatest = latestRelease?.id === release.id;
                        return (
                          <div
                            key={release.id}
                            onClick={() => setViewingProject(release)}
                            className="flex items-center gap-4 rounded-xl hover:bg-white/5 active:bg-white/10 cursor-pointer transition-colors"
                          >
                            <div className="w-[88px] h-[88px] rounded-[6px] overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                              {release.coverArt || artist.profilePic ? (
                                <img
                                  src={release.coverArt || artist.profilePic || ''}
                                  alt={release.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-zinc-500">
                                  <Music size={26} />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              {isLatest && (
                                <p className="text-[13px] font-medium text-[#b3b3b3] leading-tight">
                                  Latest release
                                </p>
                              )}
                              <h3 className="text-[16px] font-bold text-white whitespace-nowrap truncate leading-snug">
                                {release.title}
                              </h3>
                              <div className="flex items-center gap-1.5">
                                {isExplicitRelease && (
                                  <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-[2px] bg-[#b3b3b3] text-[#121212] text-[9px] font-black leading-none shrink-0">
                                    E
                                  </span>
                                )}
                                <p className="text-[13.5px] font-medium text-[#b3b3b3] truncate">
                                  {getReleaseTypeLabel(release.type)} • {release.releaseDate?.year || artist.currentYear || 2026}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setViewingReleases(true)}
                      className="px-6 py-2 rounded-full border border-[#6e6e6e] bg-transparent hover:border-white active:scale-95 text-[13.5px] font-bold text-white transition-all cursor-pointer"
                    >
                      See discography
                    </button>
                  </div>
                </div>

                {/* 3. FEATURING [ARTIST] PLAYLIST SHELF (Exact Lana "This Is" & "Radio" card designs) */}
                <div className="space-y-3 pt-2">
                  <h2 className="text-[20px] font-black text-white tracking-tight whitespace-nowrap truncate">
                    Featuring {artist.name}
                  </h2>
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                    {featuringPlaylists.map(pl => (
                      <div
                        key={pl.id}
                        onClick={() => setActivePlaylistModal(pl)}
                        className="w-[152px] shrink-0 space-y-2 cursor-pointer group"
                      >
                        {pl.isThisIs ? (
                          <div className="w-[152px] h-[152px] rounded-md overflow-hidden relative shadow-lg bg-white flex flex-col justify-between">
                            {/* Top White Strip with Spotify icon + THIS IS */}
                            <div className="relative h-[44%] bg-white px-2 pt-2 flex flex-col items-center justify-start">
                              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-black absolute top-2 left-2">
                                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                              </svg>
                              <span className="text-[13px] font-black text-black tracking-[0.04em] uppercase mt-0.5">
                                THIS IS
                              </span>
                            </div>
                            {/* Bottom Pink Half with centered artist name */}
                            <div className="h-[56%] bg-[#f59dc9] px-1.5 pb-2 flex items-end justify-center">
                              <span
                                className={`font-black text-black tracking-tight leading-none text-center whitespace-nowrap truncate w-full ${
                                  artist.name.length > 16 ? 'text-[10px]' : artist.name.length > 12 ? 'text-[12px]' : 'text-[14px]'
                                }`}
                              >
                                {artist.name}
                              </span>
                            </div>
                            {/* Overlapping Square Photo */}
                            {pl.coverArt && (
                              <img
                                src={pl.coverArt}
                                alt={pl.title}
                                referrerPolicy="no-referrer"
                                className="absolute top-[22%] left-1/2 -translate-x-1/2 w-[90px] h-[90px] object-cover shadow-md group-hover:scale-105 transition-transform"
                              />
                            )}
                          </div>
                        ) : pl.isRadio ? (
                          <div className="w-[152px] h-[152px] rounded-md overflow-hidden relative shadow-lg bg-[#9bf0b3] p-2.5 flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-black">
                                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                              </svg>
                              <span className="text-[9.5px] font-black text-black tracking-[0.06em] uppercase">RADIO</span>
                            </div>
                            <div className="relative flex items-center justify-center my-auto">
                              <img
                                src={pl.radioThumbs?.[0] || pl.coverArt || ''}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover absolute left-0 opacity-95"
                              />
                              <img
                                src={pl.radioThumbs?.[2] || pl.coverArt || ''}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover absolute right-0 opacity-95"
                              />
                              <img
                                src={pl.coverArt || ''}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-[74px] h-[74px] rounded-full object-cover relative z-10 shadow-md group-hover:scale-105 transition-transform"
                              />
                            </div>
                            <span
                              className={`font-black text-black tracking-tight leading-none text-center whitespace-nowrap truncate w-full ${
                                artist.name.length > 16 ? 'text-[11px]' : artist.name.length > 12 ? 'text-[13px]' : 'text-[15px]'
                              }`}
                            >
                              {artist.name}
                            </span>
                          </div>
                        ) : (
                          <div className={`w-[152px] h-[152px] rounded-md overflow-hidden bg-gradient-to-br ${pl.accentGradient} relative shadow-lg p-3 flex flex-col justify-between`}>
                            {pl.coverArt && (
                              <img
                                src={pl.coverArt}
                                alt={pl.title}
                                referrerPolicy="no-referrer"
                                className="w-24 h-24 rounded-md object-cover shadow-xl mx-auto mt-1 group-hover:scale-105 transition-transform"
                              />
                            )}
                            <p className="text-[12px] font-black text-white tracking-tight leading-tight drop-shadow mt-auto truncate text-center">
                              {pl.title}
                            </p>
                          </div>
                        )}
                        <p className="text-[12.5px] font-medium text-[#b3b3b3] line-clamp-2 leading-snug">
                          {pl.subtitle}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. DISCOVERED ON PLAYLIST CAROUSEL */}
                <div className="space-y-3 pt-2">
                  <h2 className="text-[20px] font-black text-white tracking-tight">Discovered on</h2>
                  <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                    {discoveredOnPlaylists.map(pl => (
                      <div
                        key={pl.id}
                        onClick={() => setActivePlaylistModal(pl)}
                        className="w-[152px] shrink-0 space-y-2 cursor-pointer group"
                      >
                        <div className={`w-[152px] h-[152px] rounded-md overflow-hidden bg-gradient-to-br ${pl.accentGradient} relative shadow-lg`}>
                          {pl.coverArt ? (
                            <img
                              src={pl.coverArt}
                              alt={pl.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ListMusic size={28} className="text-white/80" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                          <span className="absolute bottom-2.5 left-2.5 right-2.5 text-[14px] font-black text-white drop-shadow leading-tight truncate">
                            {pl.title}
                          </span>
                        </div>
                        <p className="text-[12.5px] font-medium text-[#b3b3b3] line-clamp-2 leading-snug">{pl.subtitle}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5. ABOUT SECTION CARD */}
                <div className="space-y-3 pt-2">
                  <h2 className="text-[22px] font-black text-white tracking-tight">About</h2>
                  
                  <div 
                    onClick={() => setShowAboutModal(true)}
                    className="rounded-2xl overflow-hidden bg-[#212121] shadow-xl relative cursor-pointer active:scale-[0.99] transition-transform"
                  >
                    {/* Top Hero Photo (full-bleed, no floating badge or heavy wash) */}
                    <div className="relative h-72 sm:h-80 w-full overflow-hidden bg-zinc-800">
                      {heroImage ? (
                        <img 
                          src={heroImage} 
                          alt={artist.name} 
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top" 
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-zinc-700 to-zinc-900" />
                      )}
                    </div>

                    {/* Solid Dark Card Body */}
                    <div className="bg-[#212121] px-5 pt-4 pb-5 space-y-2">
                      {worldRank && (
                        <p className="text-[13px] font-bold text-white leading-tight tabular-nums">
                          {worldRank.split(' ')[0]} in Top Artists
                        </p>
                      )}

                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3
                            className={`font-black text-white tracking-tight flex items-center gap-1.5 min-w-0 leading-tight ${
                              (artist.name || '').length > 24
                                ? 'text-[14px]'
                                : (artist.name || '').length > 18
                                ? 'text-[17px]'
                                : (artist.name || '').length > 13
                                ? 'text-[20px]'
                                : 'text-[24px]'
                            }`}
                          >
                            <span className="whitespace-nowrap truncate">{artist.name}</span>
                            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-[#b8f0c8] shrink-0" aria-label="Verified Artist">
                              <path d="M12 1.8l2.2 1.9 2.9-.3.9 2.8 2.6 1.3-.7 2.8 1.5 2.5-2.1 2 .1 2.9-2.9.6-1.4 2.5-2.8-1-2.8 1-1.4-2.5-2.9-.6.1-2.9-2.1-2 1.5-2.5-.7-2.8 2.6-1.3.9-2.8 2.9.3L12 1.8zm-1.1 13.7l5.4-5.4-1.4-1.4-4 4-2.1-2.1-1.4 1.4 3.5 3.5z" />
                            </svg>
                          </h3>
                          <p className="text-[14px] font-medium text-[#b3b3b3] mt-1 tabular-nums">
                            {formatMonthlyListeners(artist.stats?.monthlyListeners)} monthly listeners
                          </p>
                        </div>

                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFollow();
                          }}
                          className="px-5 py-1.5 rounded-full border border-[#8e8e8e] hover:border-white text-[13.5px] font-bold text-white shrink-0 transition-colors"
                        >
                          Follow
                        </button>
                      </div>

                      <p className="text-[14px] text-[#d4d4d4] leading-relaxed font-normal line-clamp-3 pt-1">
                        {artist.spotifyBio?.trim() ? artist.spotifyBio : '.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 6. FANS ALSO LIKE */}
                <div className="space-y-3 pt-2">
                  <h2 className="text-xl font-black text-white tracking-tight">Fans Also Like</h2>
                  <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-2">
                    {similarArtists.map(other => (
                      <div key={other.name} className="flex flex-col items-center text-center w-28 shrink-0 cursor-pointer">
                        <div className="w-24 h-24 rounded-full overflow-hidden bg-zinc-800 shadow-md mb-2">
                          <img src={other.photo} alt={other.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        </div>
                        <p className="font-bold text-xs text-white truncate w-full">{other.name}</p>
                        <p className="text-[10px] text-[#b3b3b3]">Artist</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB CONTENT: CLIPS */}
            {/* ======================================================== */}
            {activeTab === 'Clips' && (
              <div className="px-4 py-4 space-y-4">
                <h2 className="text-xl font-black text-white tracking-tight">Clips</h2>
                <div className="grid grid-cols-2 gap-3">
                  {popularSongs.slice(0, 4).map((song, i) => (
                    <div 
                      key={song.id}
                      onClick={() => handleTogglePlaySong(song)}
                      className="aspect-[9/16] rounded-2xl overflow-hidden bg-zinc-800 relative shadow-xl cursor-pointer group"
                    >
                      <img src={song.coverArt || artist.profilePic || ''} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                      <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/60 text-[10px] font-bold text-white">
                        CLIP
                      </div>
                      <div className="absolute bottom-3 left-3 right-3 space-y-1">
                        <p className="font-black text-sm text-white truncate">{song.title}</p>
                        <p className="text-[10px] text-zinc-300 font-medium">Official Visual • {formatMonthlyListeners(song.streams)} views</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB CONTENT: EVENTS (Screenshot 2) */}
            {/* ======================================================== */}
            {activeTab === 'Events' && (
              <div className="px-4 py-4 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-white tracking-tight">Live Events</h2>
                  <p className="text-xs text-[#b3b3b3]">Upcoming tour dates</p>
                </div>

                {tourEvents.length === 0 ? (
                  <div className="py-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-white">No upcoming tour dates</p>
                    <p className="text-xs text-[#b3b3b3]">Book a tour to see your real concert dates here.</p>
                  </div>
                ) : (
                <div className="space-y-3 divide-y divide-white/5">
                  {tourEvents.map(event => {
                    const isTracked = trackedEvents[event.id];
                    return (
                      <div 
                        key={event.id}
                        className="pt-3 flex items-center justify-between group active:bg-white/5 px-2 rounded-xl transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1 pr-2">
                          {/* Dark rounded date box (Screenshot 2: Month in small gray, Day in bold white) */}
                          <div className="w-12 h-12 rounded-xl bg-[#242424] flex flex-col items-center justify-center shrink-0 shadow-sm border border-white/5">
                            <span className="text-[10px] font-black uppercase text-[#b3b3b3] tracking-wider leading-none">
                              {event.month}
                            </span>
                            <span className="text-base font-black text-white leading-none mt-0.5">
                              {event.day}
                            </span>
                          </div>

                          {/* City & Venue info */}
                          <div className="min-w-0 flex-1">
                            <h3 className="font-bold text-base text-white truncate leading-tight">
                              {event.city}
                            </h3>
                            <p className="text-xs text-[#b3b3b3] truncate mt-0.5">
                              {event.venue}
                            </p>
                          </div>
                        </div>

                        {/* Circled plus icon (+) to save/track event (Screenshot 2) */}
                        <button 
                          onClick={() => {
                            setTrackedEvents(prev => ({ ...prev, [event.id]: !isTracked }));
                            triggerToast(isTracked ? `Removed ${event.city} from tracked events` : `Tracked event in ${event.city}!`);
                          }}
                          className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all ${
                            isTracked 
                              ? 'border-[#1ed760] bg-[#1ed760] text-black font-bold' 
                              : 'border-zinc-500 text-zinc-400 hover:text-white hover:border-white'
                          }`}
                        >
                          {isTracked ? <Check size={14} /> : <Plus size={16} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
                )}
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB CONTENT: MERCH (Screenshot 1) */}
            {/* ======================================================== */}
            {activeTab === 'Merch' && merchItems.length > 0 && (
              <div className="px-4 py-4 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-black text-white tracking-tight">Official Merch</h2>
                  <p className="text-xs text-[#b3b3b3]">Direct from {artist.name}'s official store</p>
                </div>

                {/* 2-Column Grid (Screenshot 1) */}
                <div className="grid grid-cols-2 gap-4">
                  {merchItems.map(item => (
                    <div 
                      key={item.id}
                      onClick={() => triggerToast(`Added "${item.name}" to cart!`)}
                      className="space-y-2 cursor-pointer group"
                    >
                      {/* Product Mockup Container */}
                      <div className="aspect-square w-full rounded-2xl bg-[#181818] border border-white/5 overflow-hidden flex items-center justify-center p-3 shadow-md group-hover:border-white/20 transition-all">
                        <img 
                          src={item.productImage || artist.profilePic || ''} 
                          alt={item.name} 
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300" 
                        />
                      </div>

                      {/* Product Name & Variant */}
                      <div>
                        <h3
                          className={`font-bold text-white whitespace-nowrap truncate leading-tight ${
                            item.name.length > 26
                              ? 'text-[10px]'
                              : item.name.length > 18
                              ? 'text-[12px]'
                              : 'text-sm'
                          }`}
                        >
                          {item.name}
                        </h3>
                        <p className="text-xs text-[#b3b3b3] mt-0.5 font-semibold">
                          ${item.price} • {item.type}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* FLOATING MOBILE MINI PLAYER */}
        {/* ======================================================== */}
        {!isPlayerDismissed && currentSong && (
          <div className="absolute bottom-2 left-0 right-0 px-2 z-40 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div 
              onClick={() => setShowFullPlayer(true)}
              className="bg-[#282828] hover:bg-[#333333] active:bg-[#202020] rounded-lg p-2 flex items-center justify-between shadow-2xl border border-white/5 cursor-pointer relative overflow-hidden transition-colors"
            >
              {/* Left: Thumbnail + Title & Artist */}
              <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                <img 
                  src={currentSong.coverArt || currentSong.originalCoverArt || artist.profilePic || ''} 
                  alt="" 
                  className="w-10 h-10 rounded object-cover shrink-0 shadow-sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">{currentSong.title}</p>
                  <p className="text-[11px] text-[#b3b3b3] truncate mt-0.5">{currentSong.artistName || artist.name}</p>
                </div>
              </div>

              {/* Right: Connect icon, Heart, Play/Pause, Close/Dismiss */}
              <div className="flex items-center gap-2.5 shrink-0">
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerToast("Connected to Phone Speaker");
                  }}
                  className="text-[#b3b3b3] hover:text-white p-1"
                >
                  <Laptop size={18} />
                </button>

                <button 
                  onClick={(e) => toggleHeart(currentSong.id, e)}
                  className="p-1 transition-colors"
                >
                  <Heart size={18} fill={likedSongIds[currentSong.id] ? '#1ed760' : 'none'} color={likedSongIds[currentSong.id] ? '#1ed760' : '#b3b3b3'} />
                </button>

                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTogglePlayCurrent();
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:scale-105 active:scale-95 transition-transform"
                >
                  {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
                </button>

                {/* Dismiss button to get rid of the song bar */}
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDismissPlayer(e);
                  }}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#b3b3b3] hover:text-white hover:bg-white/10 active:scale-90 transition-all ml-0.5"
                  title="Close song bar"
                  aria-label="Close song bar"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Thin green progress bar at the very bottom */}
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10">
                <div 
                  className="h-full bg-[#1ed760] transition-all duration-300"
                  style={{ width: `${Math.min(100, (currentTimeSec / Math.max(1, durationSec)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* FULL-SCREEN NOW PLAYING MODAL (Mobile Player Overlay) */}
      {/* ======================================================== */}
      {showFullPlayer && currentSong && (() => {
        const activeCanvas = artist.spotifySongCanvases?.[currentSong.id];
        const hasRealCanvas = Boolean(activeCanvas?.url);
        return (
        <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#2a2a2a] via-[#121212] to-[#000000] flex flex-col p-6 max-w-[430px] mx-auto animate-in slide-in-from-bottom duration-300 overflow-hidden">
          {/* Real Spotify Full-Bleed Looping Canvas Background */}
          {hasRealCanvas && showCanvasInPlayer && activeCanvas && (
            <div className="absolute inset-0 z-0 pointer-events-none">
              {activeCanvas.isVideo ? (
                <video
                  src={activeCanvas.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={activeCanvas.url}
                  alt=""
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/15 to-black/85" />
            </div>
          )}

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between pb-6">
            <button 
              onClick={() => setShowFullPlayer(false)}
              className="p-1 text-white hover:opacity-80 active:scale-90 transition-transform"
            >
              <ChevronLeft size={28} className="rotate-[-90deg]" />
            </button>
            <div className="text-center">
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/75">Playing From Artist</span>
              <p className="text-xs font-bold text-white truncate max-w-[200px]">{artist.name}</p>
            </div>
            <div className="flex items-center gap-1">
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  handleDismissPlayer();
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 active:scale-90 transition-all"
                title="Close player"
              >
                <X size={20} />
              </button>
              <button 
                onClick={() => setShowActionSheet(true)}
                className="p-1 text-white hover:opacity-80"
              >
                <MoreHorizontal size={22} />
              </button>
            </div>
          </div>

          {/* Large Artwork Square / Canvas Visual */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-4 gap-3">
            {hasRealCanvas && showCanvasInPlayer ? (
              <div className="flex-1 flex items-end justify-center w-full pb-2">
                <div className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[10px] font-bold text-[#1ed760] flex items-center gap-1 border border-white/10">
                  <Film size={11} />
                  <span>Canvas</span>
                </div>
              </div>
            ) : (
              <div className="w-72 h-72 sm:w-80 sm:h-80 rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.8)] bg-zinc-900 border border-white/10 relative">
                <img 
                  src={currentSong.coverArt || currentSong.originalCoverArt || heroImage || ''} 
                  alt={currentSong.title} 
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-1000 ${isPlaying && showCanvasInPlayer ? 'scale-105' : 'scale-100'}`} 
                />
                {showCanvasInPlayer && hasRealCanvas && (
                  <div className="absolute top-2.5 right-2.5 px-2 py-1 rounded bg-black/70 backdrop-blur-md text-[10px] font-bold text-[#1ed760] flex items-center gap-1">
                    <Film size={11} />
                    <span>Canvas</span>
                  </div>
                )}
              </div>
            )}
            {hasRealCanvas && (
              <button
                type="button"
                onClick={() => setShowCanvasInPlayer(!showCanvasInPlayer)}
                className="text-[11px] font-semibold text-white/80 hover:text-white transition-colors drop-shadow"
              >
                {showCanvasInPlayer ? 'Hide Canvas' : 'Show Canvas'}
              </button>
            )}
          </div>

          {/* Song Info Row */}
          <div className="relative z-10 flex items-center justify-between py-4">
            <div className="min-w-0 flex-1 pr-3">
              <div className="flex items-center gap-1.5">
                {currentSong.isExplicit && (
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-[2px] bg-[#b3b3b3] text-[#121212] text-[10px] font-black leading-none shrink-0">
                    E
                  </span>
                )}
                <h2 className="text-xl font-black text-white truncate">{currentSong.title}</h2>
              </div>
              <p className="text-sm font-semibold text-[#b3b3b3] truncate mt-0.5">{currentSong.artistName || artist.name}</p>
            </div>
            <button 
              onClick={() => toggleHeart(currentSong.id)}
              className="p-2 transition-transform active:scale-125"
            >
              <Heart 
                size={26} 
                fill={likedSongIds[currentSong.id] ? '#1ed760' : 'none'} 
                color={likedSongIds[currentSong.id] ? '#1ed760' : 'white'} 
              />
            </button>
          </div>

          {/* Progress Bar & Scrubber */}
          <div className="relative z-10 space-y-1.5 py-2">
            <div 
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const newSec = Math.floor(ratio * durationSec);
                setCurrentTimeSec(newSec);
                if (audioRef.current) audioRef.current.currentTime = newSec;
              }}
              className="w-full h-1 bg-white/20 rounded-full overflow-hidden cursor-pointer relative"
            >
              <div 
                className="h-full bg-white rounded-full transition-all"
                style={{ width: `${Math.min(100, (currentTimeSec / Math.max(1, durationSec)) * 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] font-semibold text-[#b3b3b3] tabular-nums">
              <span>{formatTimer(currentTimeSec)}</span>
              <span>{formatTimer(durationSec)}</span>
            </div>
          </div>

          {/* Full Player Control Buttons */}
          <div className="relative z-10 flex items-center justify-between py-6">
            <button 
              onClick={cycleShuffleMode}
              className={`relative p-2 transition-colors ${isShuffle ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'}`}
            >
              <Shuffle size={22} />
              {shuffleMode === 'smart' && (
                <Sparkles size={10} className="absolute top-0.5 right-0.5 text-[#1ed760]" />
              )}
            </button>

            <button 
              onClick={handlePrevTrack}
              className="p-2 text-white hover:opacity-80 active:scale-95 transition-transform"
            >
              {/* Prev icon */}
              <svg viewBox="0 0 24 24" className="w-8 h-8 fill-current">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
              </svg>
            </button>

            <button 
              onClick={handleTogglePlayCurrent}
              className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 shadow-2xl transition-transform"
            >
              {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="ml-1" />}
            </button>

            <button 
              onClick={handleNextTrack}
              className="p-2 text-white hover:opacity-80 active:scale-95 transition-transform"
            >
              {/* Next icon */}
              <svg viewBox="0 0 24 24" className="w-8 h-8 fill-current">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
              </svg>
            </button>

            <button 
              onClick={() => {
                setIsRepeat(!isRepeat);
                triggerToast(isRepeat ? "Repeat Off" : "Repeat On");
              }}
              className={`p-2 transition-colors ${isRepeat ? 'text-[#1ed760]' : 'text-[#b3b3b3] hover:text-white'}`}
            >
              <Repeat size={22} />
            </button>
          </div>

          {/* Bottom device & share row */}
          <div className="relative z-10 flex items-center justify-between pt-2 text-white/80">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Laptop size={16} />
              <span>Mobile Audio Stream</span>
            </div>
            <button 
              onClick={() => triggerToast("Share link copied!")}
              className="p-2 hover:text-white"
            >
              <Share2 size={18} />
            </button>
          </div>
        </div>
        );
      })()}

      {/* ======================================================== */}
      {/* ABOUT ARTIST MODAL (Screenshot 7 Expanded) */}
      {/* ======================================================== */}
      {showAboutModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-[430px] max-h-[85vh] bg-[#242424] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl border border-white/10 text-white">
            {/* Header image in modal */}
            <div className="relative h-60 w-full overflow-hidden bg-zinc-900 shrink-0">
              <img src={heroImage} alt="" className="w-full h-full object-cover" />
              <button 
                onClick={() => setShowAboutModal(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center text-white active:scale-90"
              >
                ✕
              </button>
              <div className="absolute inset-0 bg-gradient-to-t from-[#242424] via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-5 right-5">
                {worldRank && <span className="text-xs font-bold text-white/80">{worldRank}</span>}
                <h3
                  className={`font-black text-white flex items-center gap-1.5 min-w-0 ${
                    (artist.name || '').length > 24
                      ? 'text-[15px]'
                      : (artist.name || '').length > 18
                      ? 'text-[18px]'
                      : (artist.name || '').length > 13
                      ? 'text-[20px]'
                      : 'text-2xl'
                  }`}
                >
                  <span className="whitespace-nowrap truncate">{artist.name}</span>
                  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-[#3d91ff] shrink-0">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1.8 14.2l-3.5-3.5 1.4-1.4 2.1 2.1 5.9-5.9 1.4 1.4-7.3 7.3z" />
                  </svg>
                </h3>
              </div>
            </div>

            {/* Modal Body with Stats & Story */}
            <div className="p-6 overflow-y-auto custom-scroll space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-2xl font-black text-white">{formatMonthlyListeners(artist.stats?.monthlyListeners)}</p>
                  <p className="text-xs text-[#b3b3b3] font-semibold">Monthly Listeners</p>
                </div>
                <div>
                  <p className="text-2xl font-black text-white">{formatStreamsFull(artist.stats?.followers)}</p>
                  <p className="text-xs text-[#b3b3b3] font-semibold">Followers</p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">Biography</h4>
                {artist.spotifyBio?.trim() ? (
                  <p className="text-xs text-zinc-300 leading-relaxed font-medium whitespace-pre-line">
                    {artist.spotifyBio}
                  </p>
                ) : (
                  <>
                    <p className="text-xs text-zinc-300 leading-relaxed font-medium">
                      {artist.name} is a groundbreaking modern powerhouse in the global music industry. Since their emergence in {artist.startYear || 2024}, they have redefined {artist.mainGenre} music with iconic phrasing, conceptual vision, and monumental streaming velocity.
                    </p>
                    <p className="text-xs text-zinc-300 leading-relaxed font-medium">
                      With headlining stadium runs, record-breaking Spotify chart peaks, and multi-platinum certifications, {artist.name} continues to pioneer contemporary sound for tens of millions of fans around the world.
                    </p>
                  </>
                )}
              </div>

              {/* Top Cities */}
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider">Where people listen</h4>
                <div className="space-y-1.5 text-xs text-zinc-300">
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span>1. London, GB</span>
                    <span className="font-bold text-white">1,420,500 listeners</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span>2. Los Angeles, US</span>
                    <span className="font-bold text-white">1,215,800 listeners</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span>3. Sydney, AU</span>
                    <span className="font-bold text-white">980,400 listeners</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-white/5">
                    <span>4. São Paulo, BR</span>
                    <span className="font-bold text-white">850,200 listeners</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>5. Melbourne, AU</span>
                    <span className="font-bold text-white">790,600 listeners</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setShowAboutModal(false)}
                className="w-full py-3 rounded-full bg-white text-black font-black text-xs uppercase tracking-wider hover:bg-zinc-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ACTION SHEET BOTTOM DRAWER */}
      {/* ======================================================== */}
      {showActionSheet && (
        <div 
          onClick={() => setShowActionSheet(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 animate-in fade-in duration-200"
        >
          <div 
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[430px] bg-[#242424] rounded-t-3xl p-6 space-y-4 shadow-2xl border-t border-white/10"
          >
            <div className="flex items-center gap-3.5 pb-2 border-b border-white/10">
              <img src={artist.profilePic || heroImage} alt="" className="w-12 h-12 rounded-md object-cover" />
              <div>
                <h3 className="font-bold text-sm text-white">{artist.name}</h3>
                <p className="text-xs text-[#b3b3b3]">Verified Artist • Spotify</p>
              </div>
            </div>

            <div className="space-y-1 text-sm font-semibold text-white">
              <button 
                onClick={() => {
                  toggleFollow();
                  setShowActionSheet(false);
                }}
                className="w-full py-3 flex items-center gap-3 hover:bg-white/5 px-3 rounded-xl transition-colors"
              >
                <Check size={18} className="text-[#1ed760]" />
                <span>Follow</span>
              </button>

              <button 
                onClick={() => {
                  triggerToast("Added to your Liked Songs");
                  setShowActionSheet(false);
                }}
                className="w-full py-3 flex items-center gap-3 hover:bg-white/5 px-3 rounded-xl transition-colors"
              >
                <Heart size={18} />
                <span>Save to your Liked Songs</span>
              </button>

              <button 
                onClick={() => {
                  triggerToast("Spotify Artist Radio created");
                  setShowActionSheet(false);
                }}
                className="w-full py-3 flex items-center gap-3 hover:bg-white/5 px-3 rounded-xl transition-colors"
              >
                <Shuffle size={18} />
                <span>Go to Artist Radio</span>
              </button>

              <button
                onClick={() => {
                  setPickCommentDraft(activeArtistPick?.comment || '');
                  setPickBgDraft(activeArtistPick?.bgImage || null);
                  setPickFilterTab('all');
                  setShowActionSheet(false);
                  setShowEditPickModal(true);
                }}
                className="w-full py-3 flex items-center gap-3 hover:bg-white/5 px-3 rounded-xl transition-colors"
              >
                <Edit3 size={18} />
                <span>{activeArtistPick ? 'Edit Artist Pick' : 'Set Artist Pick'}</span>
              </button>

              {scheduledProjects.length > 0 && (
                <button
                  onClick={() => {
                    setShowActionSheet(false);
                    setCountdownModalProject(scheduledProjects[0]);
                    setShowCountdownMenu(true);
                  }}
                  className="w-full py-3 flex items-center gap-3 hover:bg-white/5 px-3 rounded-xl transition-colors"
                >
                  <Film size={18} />
                  <span>Edit Countdown Page</span>
                </button>
              )}

              <button 
                onClick={() => {
                  triggerToast("Spotify link copied to clipboard!");
                  setShowActionSheet(false);
                }}
                className="w-full py-3 flex items-center gap-3 hover:bg-white/5 px-3 rounded-xl transition-colors"
              >
                <Share2 size={18} />
                <span>Share</span>
              </button>

              {currentSong && (
                <button 
                  onClick={() => {
                    handleDismissPlayer();
                    setShowActionSheet(false);
                  }}
                  className="w-full py-3 flex items-center gap-3 hover:bg-white/5 px-3 rounded-xl transition-colors text-red-400"
                >
                  <X size={18} />
                  <span>Close Player Bar</span>
                </button>
              )}
            </div>

            <button 
              onClick={() => setShowActionSheet(false)}
              className="w-full py-3 bg-[#181818] rounded-2xl font-bold text-sm text-[#b3b3b3] hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* EDIT ARTIST PICK MODAL (Songs, Albums, EPs, Playlists & Tours + Custom Background & Note) */}
      {/* ======================================================== */}
      {showEditPickModal && (
        <div
          onClick={() => setShowEditPickModal(false)}
          className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[86vh] bg-[#1e1e1e] rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-3.5 border border-white/10 shadow-2xl"
          >
            <div className="flex items-center justify-between shrink-0">
              <h3 className="text-base font-black text-white">Customize Artist Pick</h3>
              <button
                type="button"
                onClick={() => setShowEditPickModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Write custom bubble note */}
            <div className="space-y-1.5 shrink-0">
              <label className="text-xs font-bold text-[#b3b3b3]">Write a message (top white bubble)</label>
              <input
                type="text"
                maxLength={70}
                value={pickCommentDraft}
                onChange={e => setPickCommentDraft(e.target.value)}
                placeholder="e.g. New album out February 19"
                className="w-full h-11 px-3.5 rounded-xl bg-[#121212] border border-white/10 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#1ed760]"
              />
            </div>

            {/* Optional custom background image */}
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={pickBgFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleReadMediaFile(file, (dataUrl) => setPickBgDraft(dataUrl));
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => pickBgFileInputRef.current?.click()}
                className="flex-1 h-9 px-3 rounded-xl bg-[#2a2a2a] hover:bg-[#333333] text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ImageIcon size={14} />
                <span>{pickBgDraft ? 'Change background photo' : 'Upload background photo (optional)'}</span>
              </button>
              {pickBgDraft && (
                <button
                  type="button"
                  onClick={() => setPickBgDraft(null)}
                  className="h-9 px-3 rounded-xl bg-red-500/15 text-red-400 text-xs font-bold hover:bg-red-500/25 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Category filter tabs: All / Albums / Songs / Playlists */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'albums', label: 'Albums & EPs' },
                  { id: 'songs', label: 'Songs' },
                  { id: 'playlists', label: 'Playlists' },
                ] as const
              ).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPickFilterTab(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer transition-colors ${
                    pickFilterTab === tab.id ? 'bg-[#1ed760] text-black' : 'bg-[#2a2a2a] text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto custom-scroll space-y-2 pr-1">
              {(() => {
                const albumOptions = [
                  ...scheduledProjects.map(p => ({
                    targetType: 'album' as const,
                    targetId: p.id,
                    title: p.title,
                    subtitle: `Countdown • ${getReleaseTypeLabel(p.type)}`,
                    coverArt: p.coverArt || artist.profilePic || null,
                  })),
                  ...projectGroups.map(p => ({
                    targetType: (p.songs.length > 1 ? 'album' : 'song') as 'album' | 'song',
                    targetId: p.id,
                    title: p.title,
                    subtitle: getReleaseTypeLabel(p.type),
                    coverArt: p.coverArt || artist.profilePic || null,
                  })),
                ];

                const songOptions = releasedSongs.slice(0, 25).map(s => ({
                  targetType: 'song' as const,
                  targetId: s.id,
                  title: s.title,
                  subtitle: 'Song',
                  coverArt: s.coverArt || s.originalCoverArt || artist.profilePic || null,
                }));

                const playlistOptions = [
                  {
                    targetType: 'playlist' as const,
                    targetId: 'this-is-artist',
                    title: `This Is ${artist.name}`,
                    subtitle: 'Playlist',
                    coverArt: artist.profilePic || artist.headerPic || null,
                  },
                  ...featuringPlaylists.slice(1, 3).map(pl => ({
                    targetType: 'playlist' as const,
                    targetId: pl.id,
                    title: pl.title,
                    subtitle: 'Playlist',
                    coverArt: pl.coverArt || artist.profilePic || null,
                  })),
                ];

                const tourOptions = tourEvents.slice(0, 2).map(ev => ({
                  targetType: 'tour' as const,
                  targetId: ev.id,
                  title: `${ev.city} — ${ev.month} ${ev.day}`,
                  subtitle: `Live Event • ${ev.venue}`,
                  coverArt: artist.headerPic || artist.profilePic || null,
                }));

                const list =
                  pickFilterTab === 'albums'
                    ? albumOptions
                    : pickFilterTab === 'songs'
                    ? songOptions
                    : pickFilterTab === 'playlists'
                    ? playlistOptions
                    : [...playlistOptions.slice(0, 1), ...albumOptions.slice(0, 8), ...songOptions.slice(0, 6), ...tourOptions];

                return list.map(option => (
                  <button
                    key={`${option.targetType}-${option.targetId}`}
                    type="button"
                    onClick={() => {
                      if (onUpdateArtist) {
                        onUpdateArtist({
                          ...artist,
                          spotifyArtistPick: {
                            ...option,
                            comment: pickCommentDraft.trim(),
                            bgImage: pickBgDraft || null,
                          },
                        });
                      }
                      setShowEditPickModal(false);
                      triggerToast(`Pinned "${option.title}" as Artist Pick`);
                    }}
                    className="w-full p-2.5 rounded-xl bg-[#121212] hover:bg-[#2a2a2a] flex items-center gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded bg-zinc-800 overflow-hidden shrink-0">
                      {option.coverArt && (
                        <img src={option.coverArt} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white truncate">{option.title}</p>
                      <p className="text-xs text-[#b3b3b3] truncate">{option.subtitle}</p>
                    </div>
                  </button>
                ));
              })()}
            </div>

            {activeArtistPick && (
              <button
                type="button"
                onClick={() => {
                  if (onUpdateArtist) {
                    const { spotifyArtistPick: _removed, ...restArtist } = artist;
                    onUpdateArtist(restArtist);
                  }
                  setShowEditPickModal(false);
                  triggerToast('Removed Artist Pick');
                }}
                className="w-full py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-bold text-red-400 transition-colors cursor-pointer shrink-0"
              >
                Remove Artist Pick
              </button>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* FULL-SCREEN SPOTIFY ALBUM COUNTDOWN PAGE */}
      {/* ======================================================== */}
      {countdownModalProject && (() => {
        const countdownData = artist.spotifyCountdownMedia?.[countdownModalProject.title] || {};
        const heroMediaUrl = countdownData.heroUrl || countdownModalProject.coverArt || artist.headerPic || artist.profilePic || '';
        const heroIsVideo = Boolean(countdownData.heroUrl && countdownData.heroIsVideo);
        const clips = countdownData.clips || [];
        const timer = getCountdownBreakdown(countdownModalProject.releaseDate);
        const saved = isPreSaved(countdownModalProject.title);
        const projKey = countdownModalProject.title.toLowerCase();
        const relatedMerch = merchItems.filter(m =>
          m.name.toLowerCase().includes(projKey) || (m.projectId || '').toLowerCase().includes(projKey)
        );
        const displayMerch = relatedMerch.length > 0 ? relatedMerch : merchItems.slice(0, 6);

        return (
          <div className="fixed inset-0 z-[70] bg-black flex justify-center animate-in fade-in duration-200 font-[family-name:'Figtree','Plus_Jakarta_Sans',sans-serif]">
            <div
              className="w-full max-w-[430px] h-full bg-[#121212] relative overflow-y-auto custom-scroll"
              onScroll={(e) => setCountdownScrolled(e.currentTarget.scrollTop > 220)}
            >
              {/* Hidden file inputs for 3-dot Countdown customization */}
              <input
                ref={countdownHeroFileInputRef}
                type="file"
                accept="image/*,image/gif,video/*"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleReadMediaFile(file, (dataUrl, isVideo) => {
                      handleSetCountdownHero(countdownModalProject.title, dataUrl, isVideo);
                    });
                  }
                  e.target.value = '';
                }}
              />
              <input
                ref={countdownClipFileInputRef}
                type="file"
                accept="image/*,image/gif,video/*"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleReadMediaFile(file, (dataUrl, isVideo) => {
                      handleAddCountdownClip(countdownModalProject.title, dataUrl, isVideo);
                    });
                  }
                  e.target.value = '';
                }}
              />

              {/* Sticky Floating Top Bar (matches real Spotify Countdown Page screenshots) */}
              <div
                className={`sticky top-0 z-30 h-14 -mb-14 px-4 flex items-center justify-between transition-colors duration-200 ${
                  countdownScrolled ? 'bg-[#121212]/90 backdrop-blur-md' : 'bg-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setShowCountdownMenu(false);
                    setCountdownModalProject(null);
                  }}
                  aria-label="Back"
                  className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 transition-transform cursor-pointer"
                >
                  <ChevronLeft size={24} className="-ml-0.5" />
                </button>

                <span
                  className={`text-[15px] font-extrabold text-white whitespace-nowrap truncate max-w-[220px] transition-opacity duration-200 ${
                    countdownScrolled ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  {countdownModalProject.title}
                </span>

                <button
                  type="button"
                  onClick={() => setCountdownMuted((m) => !m)}
                  aria-label={countdownMuted ? 'Unmute' : 'Mute'}
                  className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 transition-transform cursor-pointer"
                >
                  {countdownMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
              </div>

              {/* Full-bleed vertical hero image / looping video */}
              <div className="relative w-full h-[64vh] min-h-[430px] max-h-[560px] bg-[#1a1a1a] overflow-hidden">
                {heroIsVideo ? (
                  <video
                    src={heroMediaUrl}
                    autoPlay
                    loop
                    muted={countdownMuted}
                    playsInline
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    className="w-full h-full object-cover"
                  />
                ) : heroMediaUrl ? (
                  <img
                    src={heroMediaUrl}
                    alt={countdownModalProject.title}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const fallback = countdownModalProject.coverArt || artist.profilePic || '';
                      if (fallback && e.currentTarget.src !== fallback) {
                        e.currentTarget.src = fallback;
                      } else {
                        e.currentTarget.style.display = 'none';
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : null}

                {/* Bottom dark gradient fade into #121212 */}
                <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#121212] via-[#121212]/65 to-transparent pointer-events-none" />

                {/* Floating rounded translucent countdown bar (exact Screenshot 3) */}
                <div className="absolute bottom-5 left-3.5 right-3.5 rounded-xl bg-black/75 backdrop-blur-md border border-white/10 px-3 py-3 flex items-center gap-3 shadow-2xl">
                  <div className="w-[50px] h-[50px] rounded-md overflow-hidden bg-zinc-800 shrink-0 shadow-md">
                    {countdownModalProject.coverArt && (
                      <img
                        src={countdownModalProject.coverArt}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 grid grid-cols-4 items-center text-center tabular-nums">
                    {[
                      { val: timer.days, label: 'Days' },
                      { val: timer.hours, label: 'Hours' },
                      { val: timer.minutes, label: 'Minutes' },
                      { val: timer.seconds, label: 'Seconds' },
                    ].map((unit, i) => (
                      <div
                        key={unit.label}
                        className={`px-1 ${i > 0 ? 'border-l border-white/15' : ''}`}
                      >
                        <p className="text-[20px] font-extrabold text-white leading-tight tracking-tight">
                          {unit.val}
                        </p>
                        <p className="text-[10.5px] font-medium text-white/75 mt-0.5">
                          {unit.label}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Release info + Action Row */}
              <div className="px-4 pt-2 pb-12 space-y-6">
                <div className="space-y-2.5">
                  <h1
                    className={`font-extrabold text-white tracking-[-0.02em] leading-tight whitespace-nowrap truncate ${
                      countdownModalProject.title.length > 26
                        ? 'text-[19px]'
                        : countdownModalProject.title.length > 18
                        ? 'text-[23px]'
                        : 'text-[27px]'
                    }`}
                  >
                    {countdownModalProject.title}
                  </h1>

                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full overflow-hidden bg-zinc-700 shrink-0">
                      {(artist.profilePic || heroImage) && (
                        <img
                          src={artist.profilePic || heroImage}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <span className="text-[13.5px] font-bold text-white truncate">{artist.name}</span>
                  </div>

                  <p className="text-[13px] font-semibold text-white/85">
                    {getReleaseTypeLabel(countdownModalProject.type)} • Releases on {getReleaseDateFull(countdownModalProject.releaseDate)}
                  </p>

                  {/* Action bar: Share + 3 dots (left) | Green Pre-save pill (right) */}
                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-5">
                      <button
                        type="button"
                        onClick={() => triggerToast(`Copied link for "${countdownModalProject.title}"`)}
                        className="text-white/85 hover:text-white active:scale-90 transition-all cursor-pointer"
                        aria-label="Share"
                      >
                        <Upload size={21} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCountdownMenu(true)}
                        className="text-white/85 hover:text-white active:scale-90 transition-all cursor-pointer"
                        aria-label="More options"
                      >
                        <MoreHorizontal size={22} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePreSave(countdownModalProject)}
                      className={`h-9 px-4 rounded-full text-[13.5px] font-extrabold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                        saved
                          ? 'bg-[#242424] text-[#1ed760] border border-[#1ed760]/60'
                          : 'bg-[#1ed760] text-black hover:bg-[#1fdf64]'
                      }`}
                    >
                      <span>{saved ? 'Pre-saved' : 'Pre-save'}</span>
                      {saved ? <CheckCircle2 size={16} /> : <PlusCircle size={16} />}
                    </button>
                  </div>
                </div>

                {/* Tracklist Preview (exact Screenshot 2) */}
                <div className="space-y-3 pt-1">
                  <h2 className="text-[20px] font-extrabold text-white tracking-[-0.02em]">
                    Tracklist preview
                  </h2>
                  <div className="space-y-4">
                    {countdownModalProject.songs.map((track, idx) => {
                      const isReleased = track.status === 'Released';
                      const isTracklistRevealed = Boolean(artist.spotifyRevealedTracklists?.[countdownModalProject.title]?.revealed);
                      const showRealTitle = isReleased || isTracklistRevealed;
                      return (
                        <div
                          key={track.id}
                          onClick={() => isReleased && handleTogglePlaySong(track)}
                          className={`flex items-center justify-between gap-3 ${
                            isReleased ? 'cursor-pointer active:opacity-75' : ''
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-bold leading-snug whitespace-nowrap truncate ${
                                showRealTitle ? 'text-white' : 'text-[#6a6a6a]'
                              } ${
                                (showRealTitle ? track.title : `Track ${idx + 1}`).length > 26
                                  ? 'text-[13.5px]'
                                  : 'text-[15.5px]'
                              }`}
                            >
                              {showRealTitle ? track.title : `Track ${idx + 1}`}
                            </p>
                            <p
                              className={`text-[13px] font-medium truncate mt-0.5 ${
                                showRealTitle ? 'text-[#b3b3b3]' : 'text-[#555555]'
                              }`}
                            >
                              {track.artistName || artist.name}
                            </p>
                          </div>
                          {isReleased && (
                            <MoreHorizontal size={19} className="text-[#b3b3b3] shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Countdown videos from [artist.name] (exact Screenshot 1) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h2
                      className={`font-extrabold text-white tracking-[-0.02em] leading-snug ${
                        `Countdown videos from ${artist.name}`.length > 34 ? 'text-[17px]' : 'text-[20px]'
                      }`}
                    >
                      Countdown videos from {artist.name}
                    </h2>
                  </div>

                  <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                    {clips.length > 0 ? (
                      clips.map(clip => (
                        <div
                          key={clip.id}
                          onClick={() => handleSetCountdownHero(countdownModalProject.title, clip.url, clip.isVideo)}
                          className="relative w-[132px] h-[220px] rounded-xl overflow-hidden bg-zinc-900 shrink-0 cursor-pointer border border-white/10 active:scale-[0.98] transition-transform"
                        >
                          {clip.isVideo ? (
                            <video
                              src={clip.url}
                              muted
                              loop
                              autoPlay
                              playsInline
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img
                              src={clip.url}
                              alt=""
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              className="w-full h-full object-cover"
                            />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCountdownClip(countdownModalProject.title, clip.id);
                            }}
                            aria-label="Remove clip"
                            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div
                        onClick={() => countdownClipFileInputRef.current?.click()}
                        className="relative w-[132px] h-[220px] rounded-xl overflow-hidden bg-zinc-900 shrink-0 cursor-pointer border border-white/10 flex flex-col items-center justify-center gap-2 text-center p-3"
                      >
                        {(countdownModalProject.coverArt || (heroMediaUrl && !heroIsVideo && !heroMediaUrl.startsWith('blob:') && !heroMediaUrl.startsWith('data:image/gif'))) && (
                          <img
                            src={countdownModalProject.coverArt || heroMediaUrl}
                            alt=""
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover opacity-35"
                          />
                        )}
                        <div className="relative z-10 flex flex-col items-center gap-1.5">
                          <div className="w-9 h-9 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white">
                            <Plus size={18} />
                          </div>
                          <span className="text-[11px] font-bold text-white leading-tight">
                            Add countdown clip
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Merch section on Countdown Page (exact Screenshot 1) */}
                {displayMerch.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h2 className="text-[20px] font-extrabold text-white tracking-[-0.02em]">
                      Merch
                    </h2>
                    <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2">
                      {displayMerch.map(item => (
                        <div
                          key={`cd-merch-${item.id}`}
                          onClick={() => {
                            setCountdownModalProject(null);
                            setActiveTab('Merch');
                          }}
                          className="w-[144px] shrink-0 space-y-2 cursor-pointer active:opacity-80 transition-opacity"
                        >
                          <div className="w-[144px] h-[144px] rounded-lg bg-[#1d1d1d] overflow-hidden flex items-center justify-center p-2">
                            {item.productImage || artist.profilePic ? (
                              <img
                                src={item.productImage || artist.profilePic || ''}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <ShoppingBag size={28} className="text-zinc-500" />
                            )}
                          </div>
                          <p
                            className={`font-bold text-white whitespace-nowrap truncate ${
                              item.name.length > 22 ? 'text-[11.5px]' : 'text-[13px]'
                            }`}
                          >
                            {item.name}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Countdown Page 3-Dot Customization Sheet */}
              {showCountdownMenu && (
                <div
                  onClick={() => setShowCountdownMenu(false)}
                  className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-end justify-center"
                >
                  <div
                    onClick={e => e.stopPropagation()}
                    className="w-full max-w-[430px] bg-[#242424] rounded-t-3xl p-5 space-y-2 border-t border-white/10 shadow-2xl"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                      <span className="text-sm font-extrabold text-white truncate">
                        Edit {countdownModalProject.title} Countdown
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCountdownMenu(false)}
                        className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowCountdownMenu(false);
                        countdownHeroFileInputRef.current?.click();
                      }}
                      className="w-full py-3 px-3 rounded-xl hover:bg-white/5 flex items-center gap-3 text-sm font-semibold text-white cursor-pointer"
                    >
                      <Upload size={18} className="text-[#1ed760]" />
                      <span>Upload hero video or photo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowCountdownMenu(false);
                        countdownClipFileInputRef.current?.click();
                      }}
                      className="w-full py-3 px-3 rounded-xl hover:bg-white/5 flex items-center gap-3 text-sm font-semibold text-white cursor-pointer"
                    >
                      <Film size={18} className="text-[#1ed760]" />
                      <span>Add countdown video / clip</span>
                    </button>

                    {countdownData.heroUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          handleSetCountdownHero(countdownModalProject.title, null, false);
                          setShowCountdownMenu(false);
                        }}
                        className="w-full py-3 px-3 rounded-xl hover:bg-white/5 flex items-center gap-3 text-sm font-semibold text-red-400 cursor-pointer"
                      >
                        <Trash2 size={18} />
                        <span>Reset hero to cover art</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowCountdownMenu(false)}
                      className="w-full py-2.5 mt-1 rounded-2xl bg-[#181818] text-xs font-bold text-[#b3b3b3] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ======================================================== */}
      {/* FULL-SCREEN SPOTIFY PLAYLIST VIEW (Exact Lana Screenshots) */}
      {/* ======================================================== */}
      {activePlaylistModal && (() => {
        const isThisIs = Boolean(activePlaylistModal.isThisIs);
        const totalSaves = activePlaylistModal.savesCount || 1579132;
        const totalMins = Math.max(
          activePlaylistModal.songs.length * 3,
          Math.round(
            activePlaylistModal.songs.reduce((acc, s) => {
              const parts = String(s.duration || '3:30').split(':');
              return acc + (parseInt(parts[0], 10) || 3) + (parseInt(parts[1], 10) || 30) / 60;
            }, 0)
          )
        );
        const hrs = Math.floor(totalMins / 60);
        const rem = totalMins % 60;
        const durText = hrs > 0 ? `${hrs}h ${rem}m` : `${totalMins}m`;
        const firstSong = activePlaylistModal.songs[0];
        const firstCanvas = firstSong ? artist.spotifySongCanvases?.[firstSong.id] : undefined;

        return (
          <div className="fixed inset-0 z-[70] bg-[#121212] flex flex-col max-w-[430px] mx-auto overflow-y-auto custom-scroll animate-in slide-in-from-right duration-200 pb-24">
            {/* Tall Full-Bleed Hero Cover with title bottom-left */}
            <div className="relative w-full aspect-[4/4.2] shrink-0 overflow-hidden bg-zinc-900">
              {activePlaylistModal.coverArt ? (
                <img
                  src={activePlaylistModal.coverArt}
                  alt={activePlaylistModal.title}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover object-top ${isThisIs ? 'grayscale contrast-110' : ''}`}
                />
              ) : (
                <div className={`w-full h-full bg-gradient-to-br ${activePlaylistModal.accentGradient}`} />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-black/15 to-black/30" />

              <button
                type="button"
                onClick={() => setActivePlaylistModal(null)}
                className="absolute top-4 left-4 w-9 h-9 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-transform"
              >
                <ChevronLeft size={24} className="-ml-0.5" />
              </button>

              <h1
                className={`absolute bottom-4 left-4 right-4 font-black text-white tracking-tight leading-[1.02] drop-shadow-xl ${
                  activePlaylistModal.title.length > 22 ? 'text-[30px]' : 'text-[38px]'
                }`}
              >
                {activePlaylistModal.title}
              </h1>
            </div>

            {/* Metadata Body */}
            <div className="px-4 pt-3 pb-2 space-y-2.5">
              <p className="text-[13.5px] font-medium text-[#b3b3b3] leading-snug">
                {activePlaylistModal.subtitle}
              </p>

              {/* Spotify Attribution Row */}
              <div className="flex items-center gap-2 text-[13.5px] font-bold text-white flex-wrap">
                <span className="w-5 h-5 rounded-full bg-[#1ed760] flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-black">
                    <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                  </svg>
                </span>
                <span>Spotify</span>
                {isThisIs && (
                  <>
                    <span className="text-[#b3b3b3]">•</span>
                    <img
                      src={artist.spotifyProfilePic || artist.profilePic || ''}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                    />
                    <span>{artist.name}</span>
                  </>
                )}
              </div>

              <p className="text-[13px] font-medium text-[#b3b3b3] tabular-nums">
                {totalSaves.toLocaleString()} saves • {durText}
              </p>

              {/* Action Row */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => firstSong && setCanvasViewerSong(firstSong)}
                    className="w-8 h-11 rounded-[5px] overflow-hidden border border-white/25 bg-zinc-800 shadow-md shrink-0"
                  >
                    <img
                      src={(firstCanvas?.url && !firstCanvas.isVideo ? firstCanvas.url : firstSong?.coverArt) || activePlaylistModal.coverArt || ''}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHeart(activePlaylistModal.id)}
                    className="text-[#b3b3b3] hover:text-white"
                  >
                    {likedSongIds[activePlaylistModal.id] ? (
                      <CheckCircle2 size={24} className="text-[#1ed760]" />
                    ) : (
                      <PlusCircle size={24} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerToast('Downloaded playlist')}
                    className="text-[#b3b3b3] hover:text-white"
                  >
                    <ArrowDownCircle size={24} />
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerToast('Link copied!')}
                    className="text-[#b3b3b3] hover:text-white"
                  >
                    <MoreHorizontal size={22} />
                  </button>
                </div>

                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={cycleShuffleMode}
                    className="text-[#1ed760]"
                  >
                    <Shuffle size={22} />
                    <span className="w-1 h-1 rounded-full bg-[#1ed760] block mx-auto mt-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (firstSong) handleTogglePlaySong(firstSong);
                    }}
                    className="w-13 h-13 rounded-full bg-[#1ed760] hover:bg-[#1fdf64] active:scale-95 text-black flex items-center justify-center shadow-lg transition-transform"
                  >
                    {isPlaying && activePlaylistModal.songs.some(s => s.id === currentSong?.id) ? (
                      <Pause size={22} fill="currentColor" />
                    ) : (
                      <Play size={22} fill="currentColor" className="ml-0.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Song Rows */}
            <div className="px-4 pt-3 space-y-2.5">
              {activePlaylistModal.songs.length === 0 ? (
                <p className="text-[13px] text-[#b3b3b3] py-6 text-center">
                  Release songs to fill this playlist.
                </p>
              ) : (
                activePlaylistModal.songs.map((song, idx) => {
                  const isThisPlaying = currentSong?.id === song.id && isPlaying;
                  return (
                    <div
                      key={`pl-song-${song.id}-${idx}`}
                      onClick={() => handleTogglePlaySong(song)}
                      className="flex items-center justify-between gap-3 cursor-pointer active:bg-white/5 py-1 rounded-lg"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <img
                          src={song.coverArt || song.originalCoverArt || artist.profilePic || ''}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-[4px] object-cover shrink-0 bg-zinc-800"
                        />
                        <div className="min-w-0 flex-1">
                          <p className={`text-[15px] font-bold truncate leading-snug ${isThisPlaying ? 'text-[#1ed760]' : 'text-white'}`}>
                            {song.title}
                          </p>
                          <p className="text-[13px] font-medium text-[#b3b3b3] truncate">
                            {isThisIs ? artist.name : (song.artistName || artist.name)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          triggerToast(`${song.title} options`);
                        }}
                        className="text-[#b3b3b3] hover:text-white p-1 shrink-0"
                      >
                        <MoreHorizontal size={18} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })()}

      {/* ======================================================== */}
      {/* FULL-SCREEN CANVAS VIEWER (Exact Calico Christmas Screenshot) */}
      {/* ======================================================== */}
      {canvasViewerSong && (() => {
        const songCanvas = artist.spotifySongCanvases?.[canvasViewerSong.id];
        const coverSrc = canvasViewerSong.coverArt || canvasViewerSong.originalCoverArt || artist.profilePic || '';
        const genreTag = (artist.mainGenre || 'pop').toLowerCase().replace(/\s+/g, '');
        const tags = [`#${genreTag}`, `#${artist.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'music'}`, '#nowplaying'];

        return (
          <div className="fixed inset-0 z-[90] bg-black flex flex-col max-w-[430px] mx-auto overflow-hidden animate-in fade-in duration-200">
            {/* Full-Bleed Canvas Media */}
            <div className="absolute inset-0">
              {songCanvas?.url ? (
                songCanvas.isVideo ? (
                  <video
                    src={songCanvas.url}
                    autoPlay
                    loop
                    muted={canvasMuted}
                    playsInline
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img src={songCanvas.url} alt="" className="w-full h-full object-cover" />
                )
              ) : (
                <img src={coverSrc} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover blur-[1px] scale-105 opacity-75" />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/90 pointer-events-none" />
            </div>

            {/* Top Bar */}
            <div className="relative z-10 flex items-center justify-between px-4 pt-5 pb-3">
              <button
                type="button"
                onClick={() => setCanvasViewerSong(null)}
                className="p-1.5 text-white active:scale-90 transition-transform"
              >
                <ChevronLeft size={28} />
              </button>
              <p className="text-[15px] font-bold text-white truncate max-w-[230px]">
                {canvasViewerSong.title}
              </p>
              <button
                type="button"
                onClick={() => setCanvasMuted(m => !m)}
                className="p-1.5 text-white active:scale-90 transition-transform"
              >
                {canvasMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
              </button>
            </div>

            {/* Bottom Overlay */}
            <div className="relative z-10 mt-auto px-4 pb-6 space-y-3.5">
              {/* Artist Row */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={artist.spotifyProfilePic || artist.profilePic || ''}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-white/20 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold text-white truncate">{artist.name}</span>
                      <button
                        type="button"
                        onClick={toggleFollow}
                        className="px-3.5 py-0.5 rounded-full border border-white/70 text-[12px] font-bold text-white shrink-0"
                      >
                        Follow
                      </button>
                    </div>
                    <p className="text-[12px] font-medium text-white/80 tabular-nums">
                      {formatMonthlyListeners(artist.stats?.followers || 0)} followers
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => triggerToast('Canvas link copied!')}
                  className="text-white p-1 shrink-0"
                >
                  <Share size={21} />
                </button>
              </div>

              {/* Tags + More Row */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-[13.5px] font-bold text-white">
                  {tags.map(t => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowActionSheet(true)}
                  className="text-white p-1"
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>

              {/* Frosted Song Bar at Bottom */}
              <div
                onClick={() => {
                  handleTogglePlaySong(canvasViewerSong);
                  setCanvasViewerSong(null);
                  setShowFullPlayer(true);
                }}
                className="relative rounded-xl bg-white/15 backdrop-blur-md border border-white/10 p-2.5 flex items-center justify-between gap-3 cursor-pointer overflow-hidden"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img src={coverSrc} alt="" referrerPolicy="no-referrer" className="w-11 h-11 rounded-md object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-bold text-white truncate">{canvasViewerSong.title}</p>
                    <p className="text-[12.5px] font-medium text-white/80 truncate">{canvasViewerSong.artistName || artist.name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    toggleHeart(canvasViewerSong.id);
                  }}
                  className="text-white p-1 shrink-0"
                >
                  {likedSongIds[canvasViewerSong.id] ? (
                    <CheckCircle2 size={24} className="text-[#1ed760]" />
                  ) : (
                    <PlusCircle size={24} />
                  )}
                </button>
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/20">
                  <div className="h-full w-1/3 bg-white rounded-full" />
                </div>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
};

export default SpotifyApp;
