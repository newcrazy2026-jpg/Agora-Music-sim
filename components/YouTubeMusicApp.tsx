import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Search,
  Forward,
  MoreVertical,
  Play,
  Pause,
  Plus,
  Radio,
  Home,
  Compass,
  Library,
  SkipForward,
  Download,
  ArrowDownToLine,
  Bookmark,
  MessageSquare,
  CheckCircle2,
  X,
  ListMusic,
  Share2,
  MapPin,
  Ticket,
  ShoppingBag,
  ThumbsUp,
  MessageCircle,
} from 'lucide-react';
import { ArtistProfile, ReleaseType, Song } from '../types';
import { MONTHS, REAL_ARTISTS, getSongCoverArt, POP_BASE_AVATAR } from '../constants';
import { isAiArtistRemoved } from '../src/utils/aiArtistRemoval';
import { VevoLogo } from './YouTubeApp';

interface YouTubeMusicAppProps {
  artist: ArtistProfile;
  onBack: () => void;
  onUpdateArtist?: (updated: ArtistProfile) => void;
}

interface ProjectGroup {
  id: string;
  title: string;
  songs: Song[];
  coverArt: string;
  releaseDate?: { day: number; month: number; year: number };
  releaseType: ReleaseType;
  isSingle: boolean;
}

const ExplicitBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    className={`inline-flex items-center justify-center w-[13px] h-[13px] rounded-[2px] bg-[#909090] text-[#000000] text-[8.5px] font-black leading-none shrink-0 ${className}`}
  >
    E
  </span>
);

export const YouTubeMusicApp: React.FC<YouTubeMusicAppProps> = ({ artist, onBack, onUpdateArtist }) => {
  // Navigation & View state
  const [viewingProject, setViewingProject] = useState<ProjectGroup | null>(null);
  const [discographyFilter, setDiscographyFilter] = useState<'albums' | 'singles' | null>(null);
  const [discographySort, setDiscographySort] = useState<'default' | 'newest' | 'oldest' | 'title'>('default');
  const [showSortMenu, setShowSortMenu] = useState<boolean>(false);
  const [artistTab, setArtistTab] = useState<'music' | 'store' | 'posts'>('music');
  const [bottomTab, setBottomTab] = useState<'home' | 'samples' | 'explore' | 'library'>('home');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [artistScrollY, setArtistScrollY] = useState<number>(0);
  const [projectScrollY, setProjectScrollY] = useState<number>(0);
  const [isBioExpanded, setIsBioExpanded] = useState<boolean>(false);
  const [showAllTopSongs, setShowAllTopSongs] = useState<boolean>(false);

  // Player state
  const [playingSong, setPlayingSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioProgress, setAudioProgress] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const projectScrollRef = useRef<HTMLDivElement | null>(null);

  // Subscription & Saved states
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [subscribersCount, setSubscribersCount] = useState<number>(() => {
    return artist.stats.youtubeSubscribers || 3060000;
  });
  const [savedProjectIds, setSavedProjectIds] = useState<Set<string>>(() => new Set());
  const [downloadedProjectIds, setDownloadedProjectIds] = useState<Set<string>>(() => new Set());

  // Modals
  const [activeVideoModal, setActiveVideoModal] = useState<{
    id: string;
    title: string;
    thumbnail: string | null;
    views: number;
    type: string;
    isVevo?: boolean;
    songId?: string;
  } | null>(null);
  const [selectedConcertShow, setSelectedConcertShow] = useState<{
    tourName: string;
    venueName: string;
    city: string;
    dateStr: string;
    capacity: number;
    status: string;
  } | null>(null);
  const [selectedSimilarArtist, setSelectedSimilarArtist] = useState<(typeof REAL_ARTISTS)[number] | null>(null);
  const [actionMenuSong, setActionMenuSong] = useState<Song | null>(null);
  const [actionMenuProject, setActionMenuProject] = useState<ProjectGroup | null>(null);
  const [showCommentsToast, setShowCommentsToast] = useState<boolean>(false);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2400);
  };

  const formatNumber = (num: number) => {
    if (num === undefined || num === null) return '0';
    if (num >= 1000000000) return (num / 1000000000).toFixed(1).replace(/\.0$/, '') + 'B';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return num.toLocaleString();
  };

  const parseDurationSeconds = (duration?: number | string): number => {
    if (typeof duration === 'number' && duration > 0) return duration;
    if (typeof duration === 'string' && duration.includes(':')) {
      const parts = duration.split(':').map(Number);
      if (parts.length === 2 && parts.every((n) => Number.isFinite(n))) {
        return parts[0] * 60 + parts[1];
      }
    }
    return 209;
  };

  const formatDuration = (seconds?: number | string) => {
    if (typeof seconds === 'string' && seconds.includes(':')) return seconds;
    const total = parseDurationSeconds(seconds);
    const mins = Math.floor(total / 60);
    const secs = Math.floor(total % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const formatTotalRuntime = (songs: Song[]) => {
    const count = songs.length;
    const totalSeconds = songs.reduce((acc, s) => acc + parseDurationSeconds(s.duration), 0);
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    const songWord = `${count} ${count === 1 ? 'song' : 'songs'}`;
    if (hrs > 0) {
      return `${songWord} • ${hrs} ${hrs === 1 ? 'hour' : 'hours'}, ${mins} ${mins === 1 ? 'minute' : 'minutes'}`;
    }
    return `${songWord} • ${mins} ${mins === 1 ? 'minute' : 'minutes'}${count === 1 && secs > 0 ? `, ${secs} seconds` : ''}`;
  };

  // Released songs
  const releasedSongs = useMemo(() => {
    return (artist.songs || []).filter((s) => s.status === 'Released');
  }, [artist.songs]);

  // Top Songs sorted by YouTube Music streams
  const topSongsAll = useMemo(() => {
    return [...releasedSongs]
      .sort((a, b) => {
        const streamA = (a.youtubeMusicStreams || 0) + (a.streams ? a.streams * 0.4 : 0);
        const streamB = (b.youtubeMusicStreams || 0) + (b.streams ? b.streams * 0.4 : 0);
        return streamB - streamA;
      })
      .slice(0, 16);
  }, [releasedSongs]);

  // Columns of 4 rows each for YouTube Music horizontal carousel
  const topSongColumns = useMemo(() => {
    const cols: Song[][] = [];
    for (let i = 0; i < topSongsAll.length; i += 4) {
      cols.push(topSongsAll.slice(i, i + 4));
    }
    return cols;
  }, [topSongsAll]);

  const announcedProjectTitles = useMemo(() => {
    const set = new Set<string>();
    (artist.songs || []).forEach((s) => {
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

  // Projects grouped by announced projectTitle or single title
  const { albums, singlesAndEPs } = useMemo(() => {
    const albumGroups: Record<string, Song[]> = {};
    const singleGroups: Record<string, Song[]> = {};

    releasedSongs.forEach((s) => {
      const rawProject = (s.projectTitle || '').trim();
      const isAnnounced = Boolean(rawProject && announcedProjectTitles.has(rawProject.toLowerCase()));
      const isAlbumTrack =
        (s.releaseType === ReleaseType.ALBUM ||
          s.releaseType === ReleaseType.DELUXE ||
          s.releaseType === ReleaseType.RE_UP ||
          s.releaseType === ReleaseType.LIVE_ALBUM ||
          s.releaseType === ReleaseType.COMPILATION) &&
        isAnnounced;
      if (isAlbumTrack && rawProject) {
        if (!albumGroups[rawProject]) albumGroups[rawProject] = [];
        albumGroups[rawProject].push(s);
      } else {
        const key = isAnnounced ? rawProject : s.title;
        if (!singleGroups[key]) singleGroups[key] = [];
        singleGroups[key].push(s);
      }
    });

    const dateVal = (d?: { day: number; month: number; year: number }) =>
      d ? d.year * 10000 + d.month * 100 + d.day : 0;

    const albumList: ProjectGroup[] = Object.entries(albumGroups)
      .map(([title, songs]) => ({
        id: `alb-${songs[0].id}`,
        title,
        songs: songs.sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0)),
        coverArt:
          songs[0].coverArt ||
          songs[0].originalCoverArt ||
          getSongCoverArt(songs[0].title, undefined, artist.name),
        releaseDate: songs[0].releaseDate || undefined,
        releaseType: songs[0].releaseType || ReleaseType.ALBUM,
        isSingle: false,
      }))
      .sort((a, b) => dateVal(b.releaseDate) - dateVal(a.releaseDate));

    const singleList: ProjectGroup[] = Object.entries(singleGroups)
      .map(([title, songs]) => ({
        id: `sng-${songs[0].id}`,
        title,
        songs: songs.sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0)),
        coverArt:
          songs[0].coverArt ||
          songs[0].originalCoverArt ||
          getSongCoverArt(songs[0].title, undefined, artist.name),
        releaseDate: songs[0].postReleaseSingleDate || songs[0].releaseDate || undefined,
        releaseType: songs[0].releaseType || ReleaseType.SINGLE,
        isSingle: true,
      }))
      .sort((a, b) => dateVal(b.releaseDate) - dateVal(a.releaseDate));

    releasedSongs.forEach((s) => {
      if ((s.wasSingle || s.releaseType === ReleaseType.ALBUM_SINGLE) && s.projectTitle) {
        if (!singleList.some((p) => p.title.toLowerCase() === s.title.toLowerCase())) {
          singleList.push({
            id: `sng-ex-${s.id}`,
            title: s.title,
            songs: [s],
            coverArt:
              s.coverArt || s.originalCoverArt || getSongCoverArt(s.title, undefined, artist.name),
            releaseDate: s.postReleaseSingleDate || s.releaseDate || undefined,
            releaseType: ReleaseType.SINGLE,
            isSingle: true,
          });
        }
      }
    });

    return { albums: albumList, singlesAndEPs: singleList };
  }, [releasedSongs, artist.name, announcedProjectTitles]);

  const sortedDiscography = useMemo(() => {
    const base = discographyFilter === 'singles' ? singlesAndEPs : albums;
    const copy = [...base];
    const dateVal = (d?: { day: number; month: number; year: number }) =>
      d ? d.year * 10000 + d.month * 100 + d.day : 0;
    if (discographySort === 'newest') {
      copy.sort((a, b) => dateVal(b.releaseDate) - dateVal(a.releaseDate));
    } else if (discographySort === 'oldest') {
      copy.sort((a, b) => dateVal(a.releaseDate) - dateVal(b.releaseDate));
    } else if (discographySort === 'title') {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    }
    return copy;
  }, [discographyFilter, discographySort, albums, singlesAndEPs]);

  // Split Videos vs Live Performances
  const { musicVideos, livePerformances } = useMemo(() => {
    const channelVideos = artist.youtubeVideos || [];
    const live = channelVideos.filter(
      (v) =>
        v.type === 'Live Performance' ||
        v.type === 'Performance Video' ||
        v.title.toLowerCase().includes('live')
    );
    const official = channelVideos.filter(
      (v) =>
        v.type !== 'Live Performance' &&
        v.type !== 'Performance Video' &&
        !v.title.toLowerCase().includes('live')
    );

    const officialVideos =
      official.length > 0
        ? official
        : releasedSongs.slice(0, 4).map((s, idx) => ({
            id: `mv-${s.id}-${idx}`,
            title: s.title,
            thumbnail: s.coverArt || s.originalCoverArt || artist.profilePic || artist.headerPic,
            views: (s.youtubeMusicStreams || 15000) * 3,
            uploadDate: s.releaseDate || { day: 1, month: 1, year: artist.currentYear },
            songId: s.id,
            type: 'Official Music Video' as const,
            isVevo: true,
          }));

    const liveList =
      live.length > 0
        ? live
        : releasedSongs.slice(0, 3).map((s, idx) => ({
            id: `live-${s.id}-${idx}`,
            title: `${artist.name} – ${s.title} (Live)`,
            thumbnail: s.coverArt || artist.profilePic || artist.youtubeProfilePic || artist.headerPic,
            views: Math.max(8500, Math.floor((s.youtubeMusicStreams || 12000) * 1.4)),
            uploadDate: s.releaseDate || { day: 1, month: 1, year: artist.currentYear },
            songId: s.id,
            type: 'Live Performance' as const,
            isVevo: true,
          }));

    return { musicVideos: officialVideos, livePerformances: liveList };
  }, [artist.youtubeVideos, releasedSongs, artist.profilePic, artist.headerPic, artist.youtubeHeaderPic, artist.name, artist.currentYear]);

  // Total channel views for About section
  const totalChannelViews = useMemo(() => {
    const vidViews = (artist.youtubeVideos || []).reduce((sum, v) => sum + (v.views || 0), 0);
    const streamViews = artist.stats.youtubeMusicStreams || releasedSongs.reduce((sum, s) => sum + (s.youtubeMusicStreams || 0), 0);
    return Math.max(vidViews + streamViews, 0);
  }, [artist.youtubeVideos, artist.stats.youtubeMusicStreams, releasedSongs]);

  // Artist merch for STORE tab
  const storeItems = useMemo(() => {
    return (artist.merch || []).filter((m) => m.status === 'Active');
  }, [artist.merch]);

  // Artist posts for POSTS tab
  const artistPosts = useMemo(() => {
    const tweetPosts = (artist.tweets || [])
      .filter((t) => t.isPlayerTweet)
      .slice(0, 8)
      .map((t) => ({
        id: `tw-${t.id}`,
        content: t.content,
        media: Array.isArray(t.media) ? t.media[0] : t.media || null,
        timestamp: t.timestamp || 'Recently',
        likes: t.likes || 0,
        replies: t.replies || 0,
      }));
    if (tweetPosts.length > 0) return tweetPosts;
    return (artist.instagramPosts || []).slice(0, 6).map((p) => ({
      id: `ig-${p.id}`,
      content: p.caption,
      media: p.image || null,
      timestamp: p.time || 'Recently',
      likes: p.likes || 0,
      replies: (p.comments || []).length,
    }));
  }, [artist.tweets, artist.instagramPosts]);

  // Fans Might Also Like
  const fansMightLikeArtists = useMemo(() => {
    return REAL_ARTISTS.filter(
      (a) => a.name.toLowerCase() !== artist.name.toLowerCase() && !isAiArtistRemoved(a.name, artist.removedAiArtists)
    ).slice(0, 8);
  }, [artist.name, artist.removedAiArtists]);

  // Upcoming concerts (kept accessible in modals if triggered)
  const upcomingConcerts = useMemo(() => {
    const list: Array<{
      id: string;
      tourName: string;
      venueName: string;
      city: string;
      dateStr: string;
      capacity: number;
      status: string;
    }> = [];
    (artist.tours || []).forEach((tour) => {
      if (tour.status === 'Completed') return;
      (tour.shows || []).forEach((show) => {
        if (show.status !== 'Cancelled') {
          const monthAbbr = MONTHS[show.date?.month]?.slice(0, 3) || 'Jun';
          list.push({
            id: show.id,
            tourName: tour.name,
            venueName: show.venueName,
            city: show.city,
            dateStr: `${monthAbbr} ${show.date?.day || 1}, ${show.date?.year || artist.currentYear}`,
            capacity: show.capacity || 18000,
            status: show.status,
          });
        }
      });
    });
    return list;
  }, [artist.tours, artist.currentYear]);

  // Other versions for Album/Single detail page
  const getOtherVersions = (current: ProjectGroup): ProjectGroup[] => {
    const base = current.title
      .toLowerCase()
      .replace(/\(.*?\)|\[.*?\]/g, '')
      .replace(/-\s*(single|ep|deluxe|clean|explicit).*$/i, '')
      .trim();
    return [...albums, ...singlesAndEPs].filter((cand) => {
      if (cand.id === current.id) return false;
      const candBase = cand.title
        .toLowerCase()
        .replace(/\(.*?\)|\[.*?\]/g, '')
        .replace(/-\s*(single|ep|deluxe|clean|explicit).*$/i, '')
        .trim();
      return base.length >= 2 && candBase === base;
    });
  };

  // Audio playback
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handleTimeUpdate = () => {
      if (audio.duration) setAudioProgress((audio.currentTime / audio.duration) * 100);
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setAudioProgress(0);
    };
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const handleTogglePlaySong = (song: Song) => {
    if (playingSong?.id === song.id) {
      if (isPlaying) {
        audioRef.current?.pause();
        setIsPlaying(false);
      } else {
        if (song.audioUrl || song.previewUrl) audioRef.current?.play().catch(() => {});
        setIsPlaying(true);
      }
    } else {
      setPlayingSong(song);
      setIsPlaying(true);
      setAudioProgress(0);
      const src = song.audioUrl || song.previewUrl;
      if (audioRef.current && src) {
        audioRef.current.src = src;
        audioRef.current.play().catch(() => {});
      }
    }
  };

  const handlePlayProject = (project: ProjectGroup) => {
    if (project.songs.length > 0) handleTogglePlaySong(project.songs[0]);
  };

  const openProject = (project: ProjectGroup) => {
    setProjectScrollY(0);
    setViewingProject(project);
    requestAnimationFrame(() => {
      if (projectScrollRef.current) projectScrollRef.current.scrollTop = 0;
    });
  };

  const handleToggleSubscribe = () => {
    if (isSubscribed) {
      setIsSubscribed(false);
      setSubscribersCount((prev) => Math.max(0, prev - 1));
      showToast('Subscription removed');
      if (onUpdateArtist) {
        onUpdateArtist({
          ...artist,
          stats: {
            ...artist.stats,
            youtubeSubscribers: Math.max(0, (artist.stats.youtubeSubscribers || 3060000) - 1),
          },
        });
      }
    } else {
      setIsSubscribed(true);
      setSubscribersCount((prev) => prev + 1);
      showToast(`Subscribed to ${artist.name}`);
      if (onUpdateArtist) {
        onUpdateArtist({
          ...artist,
          stats: {
            ...artist.stats,
            youtubeSubscribers: (artist.stats.youtubeSubscribers || 3060000) + 1,
          },
        });
      }
    }
  };

  const handleShare = (title: string) => {
    showToast(`Link for "${title}" copied`);
  };

  const filteredSearchSongs = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return releasedSongs.filter((s) => s.title.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [releasedSongs, searchQuery]);

  const artistAvatar = artist.profilePic || artist.youtubeProfilePic || POP_BASE_AVATAR;
  const artistHero = artist.profilePic || artist.youtubeProfilePic || POP_BASE_AVATAR;

  const getSongSubtitle = (song: Song) => {
    const own = (artist.name || '').trim();
    const feats = (song.featuredArtists || []).filter((f) => f && f.toLowerCase() !== own.toLowerCase());
    if (song.primaryArtist && song.primaryArtist.toLowerCase() !== own.toLowerCase()) {
      return `${song.primaryArtist} & ${own}`;
    }
    if (feats.length > 0) return `${own} & ${feats.join(', ')}`;
    return own;
  };

  return (
    <div className="h-full w-full bg-[#000000] text-white flex flex-col font-sans overflow-hidden select-none">
      <audio ref={audioRef} />

      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[140] px-4 py-2 bg-[#212121] text-white text-xs font-semibold rounded-full shadow-2xl border border-white/10 flex items-center gap-2">
          <CheckCircle2 size={15} className="text-red-500 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Mobile App Frame */}
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-[#000000] flex flex-col relative overflow-hidden border-x border-white/[0.06]">
        {/* ================================================================= */}
        {/* SUB-VIEW 1: SINGLE / ALBUM DETAIL PAGE                            */}
        {/* ================================================================= */}
        {viewingProject ? (() => {
          const isSaved = savedProjectIds.has(viewingProject.id);
          const isDownloaded = downloadedProjectIds.has(viewingProject.id);
          const otherVersions = getOtherVersions(viewingProject);
          const typeLabel = viewingProject.isSingle
            ? viewingProject.releaseType === ReleaseType.EP
              ? 'EP'
              : 'Single'
            : 'Album';
          const releaseYear = viewingProject.releaseDate?.year || artist.currentYear;
          const isScrolled = projectScrollY > 180;

          return (
            <div className="flex-1 flex flex-col relative overflow-hidden bg-[#000000]">
              {/* Sticky Header */}
              <div
                className={`absolute top-0 inset-x-0 z-30 h-[56px] px-3 flex items-center justify-between transition-colors duration-200 ${
                  isScrolled ? 'bg-[#000000] border-b border-white/[0.08]' : 'bg-gradient-to-b from-black/60 to-transparent'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    onClick={() => setViewingProject(null)}
                    aria-label="Back"
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform shrink-0"
                  >
                    <ChevronLeft size={26} />
                  </button>
                  {isScrolled && (
                    <span className="text-[19px] font-bold text-white truncate tracking-tight">
                      {viewingProject.title}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleShare(viewingProject.title)}
                    aria-label="Share"
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
                  >
                    <Forward size={22} />
                  </button>
                  <button
                    onClick={() => setActionMenuProject(viewingProject)}
                    aria-label="More"
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
                  >
                    <MoreVertical size={22} />
                  </button>
                </div>
              </div>

              {/* Scrollable Content */}
              <div
                ref={projectScrollRef}
                onScroll={(e) => setProjectScrollY(e.currentTarget.scrollTop)}
                className="flex-1 overflow-y-auto no-scrollbar pb-28 bg-[#000000]"
              >
                {/* Edge-to-Edge Cover Art fading smoothly into pure black */}
                <div className="relative w-full aspect-square overflow-hidden bg-black">
                  <img
                    src={viewingProject.coverArt || POP_BASE_AVATAR}
                    alt={viewingProject.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#000000] via-[#000000]/75 to-transparent pointer-events-none" />
                </div>

                {/* Centered Title, Description & Artist Meta */}
                <div className="relative z-10 -mt-12 px-5 flex flex-col items-center text-center">
                  <h1 className="text-[31px] font-black text-white tracking-[-0.025em] leading-[1.08]">
                    {viewingProject.title}
                  </h1>

                  {!viewingProject.isSingle && (
                    <p className="text-[13px] text-[#aaaaaa] leading-snug mt-2.5 line-clamp-2 max-w-[340px]">
                      {viewingProject.songs.find((s) => s.editorsNotes)?.editorsNotes ||
                        `${viewingProject.title} is a studio ${typeLabel.toLowerCase()} by ${artist.name}. Released in ${releaseYear}.`}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setViewingProject(null)}
                    className="flex items-center gap-2 mt-3.5 text-[14px] hover:opacity-80 transition-opacity"
                  >
                    <img
                      src={artistAvatar}
                      alt={artist.name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover shrink-0"
                    />
                    <span className="font-bold text-white">{artist.name}</span>
                    <span className="text-[#aaaaaa] font-normal">
                      • {typeLabel} • {releaseYear}
                    </span>
                  </button>
                </div>

                {/* Action Row: Download, Bookmark, Comments (left) | Large White Play Circle (right) */}
                <div className="px-4 pt-5 pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDownloadedProjectIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(viewingProject.id)) {
                            next.delete(viewingProject.id);
                            showToast('Removed from downloads');
                          } else {
                            next.add(viewingProject.id);
                            showToast('Downloaded for offline playback');
                          }
                          return next;
                        });
                      }}
                      aria-label="Download"
                      className={`w-12 h-12 rounded-full flex items-center justify-center active:scale-90 transition-all ${
                        isDownloaded ? 'bg-white text-black' : 'bg-[#212121] text-white hover:bg-[#2c2c2c]'
                      }`}
                    >
                      <ArrowDownToLine size={20} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSavedProjectIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(viewingProject.id)) {
                            next.delete(viewingProject.id);
                            showToast('Removed from library');
                          } else {
                            next.add(viewingProject.id);
                            showToast('Saved to library');
                          }
                          return next;
                        });
                      }}
                      aria-label="Save"
                      className={`w-12 h-12 rounded-full flex items-center justify-center active:scale-90 transition-all ${
                        isSaved ? 'bg-white text-black' : 'bg-[#212121] text-white hover:bg-[#2c2c2c]'
                      }`}
                    >
                      <Bookmark size={20} fill={isSaved ? 'currentColor' : 'none'} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowCommentsToast(true);
                        showToast('Opening listener comments');
                      }}
                      aria-label="Comments"
                      className="w-12 h-12 rounded-full bg-[#212121] hover:bg-[#2c2c2c] text-white flex items-center justify-center active:scale-90 transition-all"
                    >
                      <MessageSquare size={19} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePlayProject(viewingProject)}
                    aria-label="Play"
                    className="w-[56px] h-[56px] rounded-full bg-white text-black flex items-center justify-center active:scale-95 transition-transform shadow-lg"
                  >
                    {isPlaying && viewingProject.songs.some((s) => s.id === playingSong?.id) ? (
                      <Pause size={24} fill="black" />
                    ) : (
                      <Play size={24} fill="black" className="ml-0.5" />
                    )}
                  </button>
                </div>

                {/* Numbered Tracklist */}
                <div className="pt-2 divide-y divide-white/[0.04]">
                  {viewingProject.songs.map((song, idx) => {
                    const trackNum = song.trackNumber || idx + 1;
                    const isCurrentlyPlaying = playingSong?.id === song.id && isPlaying;
                    const playsCount =
                      (song.youtubeMusicStreams || 0) + (song.streams ? Math.floor(song.streams * 0.4) : 0);

                    return (
                      <div
                        key={song.id}
                        onClick={() => handleTogglePlaySong(song)}
                        className="px-4 py-3 flex items-center justify-between gap-3 active:bg-white/[0.08] cursor-pointer"
                      >
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                          <span
                            className={`w-6 text-center text-[15px] font-bold tabular-nums shrink-0 ${
                              isCurrentlyPlaying ? 'text-red-500' : 'text-white'
                            }`}
                          >
                            {trackNum}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-[15.5px] font-semibold truncate leading-snug ${
                                isCurrentlyPlaying ? 'text-red-500' : 'text-white'
                              }`}
                            >
                              {song.title}
                            </p>
                            <div className="flex items-center gap-1.5 text-[13.5px] text-[#aaaaaa] mt-0.5 truncate tabular-nums">
                              {song.isExplicit && <ExplicitBadge />}
                              <span className="truncate">
                                {getSongSubtitle(song)} • {formatDuration(song.duration)} • {formatNumber(playsCount)} plays
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActionMenuSong(song);
                          }}
                          aria-label="Track options"
                          className="w-9 h-9 -mr-2 rounded-full flex items-center justify-center text-[#aaaaaa] hover:text-white shrink-0"
                        >
                          <MoreVertical size={19} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Centered Runtime Footer */}
                <p className="text-center text-[13.5px] text-[#aaaaaa] pt-7 pb-6 tabular-nums">
                  {formatTotalRuntime(viewingProject.songs)}
                </p>

                {/* Other Versions */}
                {otherVersions.length > 0 && (
                  <div className="px-4 pt-3 pb-4 space-y-3">
                    <h3 className="text-[22px] font-black text-white tracking-tight">Other versions</h3>
                    <div className="flex gap-3.5 overflow-x-auto no-scrollbar">
                      {otherVersions.map((ver) => (
                        <div
                          key={ver.id}
                          onClick={() => openProject(ver)}
                          className="w-[162px] shrink-0 cursor-pointer active:opacity-80"
                        >
                          <div className="w-[162px] h-[162px] rounded-[6px] overflow-hidden bg-zinc-900">
                            <img
                              src={ver.coverArt || POP_BASE_AVATAR}
                              alt={ver.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <p className="text-[14.5px] font-bold text-white truncate mt-2 leading-tight">
                            {ver.title}
                          </p>
                          <p className="text-[13px] text-[#aaaaaa] truncate mt-0.5">
                            {ver.isSingle ? 'Single' : 'Album'} • {artist.name}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {showCommentsToast && (
                  <div className="mx-4 mb-4 p-3.5 rounded-xl bg-[#161616] border border-white/10 text-xs text-[#aaaaaa] flex items-center justify-between">
                    <span>Listeners are loving “{viewingProject.title}”.</span>
                    <button onClick={() => setShowCommentsToast(false)} className="text-white font-bold ml-3">
                      Hide
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })() : discographyFilter ? (
          /* ================================================================= */
          /* SUB-VIEW 2: DISCOGRAPHY 2-COLUMN GRID (Albums / Singles & EPs)    */
          /* ================================================================= */
          <div className="flex-1 flex flex-col bg-[#000000] overflow-hidden">
            {/* Sticky Black Header */}
            <div className="h-[56px] px-3 flex items-center justify-between shrink-0 bg-[#000000]">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={() => {
                    setDiscographyFilter(null);
                    setShowSortMenu(false);
                  }}
                  aria-label="Back"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <ChevronLeft size={26} />
                </button>
                <h2 className="text-[20px] font-bold text-white truncate tracking-tight">
                  {artist.name}
                </h2>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => handleShare(artist.name)}
                  aria-label="Share"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white"
                >
                  <Forward size={22} />
                </button>
                <button
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white"
                >
                  <MoreVertical size={22} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar px-4 pb-28">
              {/* Filter Pills: Albums | Singles & EPs */}
              <div className="flex items-center gap-2.5 pt-1 pb-4">
                <button
                  type="button"
                  onClick={() => setDiscographyFilter('albums')}
                  className={`px-4 py-2 rounded-[8px] text-[14px] font-semibold transition-colors whitespace-nowrap ${
                    discographyFilter === 'albums'
                      ? 'bg-white text-black'
                      : 'bg-[#1f1f1f] text-white hover:bg-[#2a2a2a]'
                  }`}
                >
                  Albums
                </button>
                <button
                  type="button"
                  onClick={() => setDiscographyFilter('singles')}
                  className={`px-4 py-2 rounded-[8px] text-[14px] font-semibold transition-colors whitespace-nowrap ${
                    discographyFilter === 'singles'
                      ? 'bg-white text-black'
                      : 'bg-[#1f1f1f] text-white hover:bg-[#2a2a2a]'
                  }`}
                >
                  Singles &amp; EPs
                </button>
              </div>

              {/* Sort Dropdown */}
              <div className="relative mb-4">
                <button
                  type="button"
                  onClick={() => setShowSortMenu((s) => !s)}
                  className="flex items-center gap-1.5 text-[15px] font-semibold text-white py-1"
                >
                  <span>
                    {discographySort === 'default'
                      ? 'Default'
                      : discographySort === 'newest'
                      ? 'Newest'
                      : discographySort === 'oldest'
                      ? 'Oldest'
                      : 'Title'}
                  </span>
                  <ChevronDown size={18} />
                </button>
                {showSortMenu && (
                  <div className="absolute left-0 top-9 z-20 w-36 rounded-xl bg-[#212121] border border-white/10 overflow-hidden shadow-2xl">
                    {(
                      [
                        { id: 'default', label: 'Default' },
                        { id: 'newest', label: 'Newest' },
                        { id: 'oldest', label: 'Oldest' },
                        { id: 'title', label: 'Title' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => {
                          setDiscographySort(opt.id);
                          setShowSortMenu(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 text-sm font-medium ${
                          discographySort === opt.id ? 'bg-white/15 text-white' : 'text-zinc-300 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 2-Column Square Cover Grid */}
              {sortedDiscography.length === 0 ? (
                <p className="text-sm text-[#aaaaaa] py-10 text-center">No releases found here yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-x-3.5 gap-y-5">
                  {sortedDiscography.map((item) => {
                    const isExp = item.songs.some((s) => s.isExplicit);
                    const label =
                      discographyFilter === 'albums'
                        ? 'Album'
                        : item.releaseType === ReleaseType.EP
                        ? 'EP'
                        : 'Single';
                    return (
                      <div
                        key={item.id}
                        onClick={() => openProject(item)}
                        className="cursor-pointer active:opacity-80"
                      >
                        <div className="w-full aspect-square rounded-[6px] overflow-hidden bg-zinc-900">
                          <img
                            src={item.coverArt || POP_BASE_AVATAR}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <h4
                          className={`font-bold text-white leading-tight whitespace-nowrap truncate mt-2 ${
                            item.title.length > 24
                              ? 'text-[11px]'
                              : item.title.length > 16
                              ? 'text-[13px]'
                              : 'text-[15px]'
                          }`}
                        >
                          {item.title}
                        </h4>
                        <p className="text-[13.5px] text-[#aaaaaa] flex items-center gap-1.5 mt-1">
                          {isExp && <ExplicitBadge />}
                          <span>
                            {label} • {item.releaseDate?.year || artist.currentYear}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ================================================================= */
          /* MAIN ARTIST PROFILE VIEW                                          */
          /* ================================================================= */
          <div className="flex-1 flex flex-col relative overflow-hidden bg-[#000000]">
            {/* Top Bar (transitions from transparent to solid black on scroll) */}
            <div
              className={`absolute top-0 inset-x-0 z-30 h-[56px] px-3 flex items-center justify-between transition-colors duration-200 ${
                artistScrollY > 190 ? 'bg-[#000000] border-b border-white/[0.08]' : 'bg-gradient-to-b from-black/55 to-transparent'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <button
                  onClick={onBack}
                  aria-label="Back"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform shrink-0"
                >
                  <ChevronLeft size={26} />
                </button>
                {artistScrollY > 190 && (
                  <span className="text-[20px] font-bold text-white truncate tracking-tight">
                    {artist.name}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => handleShare(artist.name)}
                  aria-label="Share"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <Forward size={22} />
                </button>
                <button
                  onClick={() => setSearchOpen(true)}
                  aria-label="More"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <MoreVertical size={22} />
                </button>
              </div>
            </div>

            {/* Scrollable Artist Body */}
            <div
              onScroll={(e) => setArtistScrollY(e.currentTarget.scrollTop)}
              className="flex-1 overflow-y-auto no-scrollbar pb-28 bg-[#000000]"
            >
              {/* Full-Bleed Artist Banner */}
              <div className="relative w-full h-[335px] overflow-hidden bg-black">
                <img
                  src={artistHero}
                  alt={artist.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/35 to-black/20 pointer-events-none" />

                <div className="absolute bottom-3 left-4 right-4 z-10">
                  <h1 className="text-[36px] font-black text-white tracking-[-0.03em] leading-[1.05] truncate">
                    {artist.name}
                  </h1>
                  <p className="text-[14.5px] font-normal text-[#b5b5b5] mt-2 tabular-nums">
                    {formatNumber(artist.stats.youtubeMusicMonthlyListeners || 14900000)} monthly audience
                  </p>
                </div>
              </div>

              {/* Action Row: Subscribe Pill (left) | Radio Icon + Large White Play Circle (right) */}
              <div className="px-4 pt-3 pb-4 flex items-center justify-between gap-3 bg-[#000000]">
                <button
                  type="button"
                  onClick={handleToggleSubscribe}
                  className={`h-[42px] px-5 rounded-full text-[15px] font-semibold transition-all active:scale-95 tabular-nums whitespace-nowrap ${
                    isSubscribed
                      ? 'bg-[#212121] text-white border border-white/15'
                      : 'bg-white text-black hover:bg-zinc-200'
                  }`}
                >
                  {isSubscribed ? 'Subscribed' : 'Subscribe'}&nbsp;&nbsp;{formatNumber(subscribersCount)}
                </button>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (topSongsAll.length > 0) handleTogglePlaySong(topSongsAll[0]);
                      showToast(`Playing ${artist.name} Radio`);
                    }}
                    aria-label="Radio"
                    className="w-11 h-11 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-90 transition-all"
                  >
                    <Radio size={23} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (topSongsAll.length > 0) handleTogglePlaySong(topSongsAll[0]);
                      else showToast('No released tracks yet');
                    }}
                    aria-label="Play"
                    className="w-[54px] h-[54px] rounded-full bg-white text-black flex items-center justify-center active:scale-95 transition-transform shadow-lg"
                  >
                    {isPlaying && topSongsAll.some((s) => s.id === playingSong?.id) ? (
                      <Pause size={22} fill="black" />
                    ) : (
                      <Play size={22} fill="black" className="ml-0.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Sticky-Style Tab Bar: MUSIC | STORE | POSTS */}
              <div className="px-4 flex items-center gap-7 border-b border-white/[0.08] bg-[#000000]">
                {(
                  [
                    { id: 'music', label: 'MUSIC' },
                    { id: 'store', label: 'STORE' },
                    { id: 'posts', label: 'POSTS' },
                  ] as const
                ).map((t) => {
                  const active = artistTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setArtistTab(t.id)}
                      className={`py-3 text-[14.5px] font-bold tracking-[0.04em] border-b-[2.5px] transition-colors whitespace-nowrap ${
                        active ? 'text-white border-white' : 'text-[#9e9e9e] border-transparent hover:text-zinc-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* ============================================================= */}
              {/* TAB: MUSIC                                                    */}
              {/* ============================================================= */}
              {artistTab === 'music' && (
                <div className="pt-6 space-y-8 bg-[#000000]">
                  {/* Top songs (Paged 4-row horizontal columns) */}
                  <section className="space-y-3">
                    <div className="px-4 flex items-center justify-between">
                      <h3 className="text-[22px] font-black text-white tracking-[-0.02em]">
                        Top songs
                      </h3>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (topSongsAll.length > 0) handleTogglePlaySong(topSongsAll[0]);
                            showToast(`Playing top songs by ${artist.name}`);
                          }}
                          className="px-3.5 py-1 rounded-full border border-white/25 text-[12.5px] font-semibold text-white hover:bg-white/10 active:scale-95 transition-all whitespace-nowrap"
                        >
                          Play all
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAllTopSongs((v) => !v)}
                          aria-label="Show all top songs"
                          className="text-white p-0.5 active:scale-90 transition-transform"
                        >
                          <ChevronRight size={22} />
                        </button>
                      </div>
                    </div>

                    {topSongsAll.length === 0 ? (
                      <p className="px-4 text-sm text-[#aaaaaa]">No released songs yet.</p>
                    ) : showAllTopSongs ? (
                      <div className="px-4 space-y-0.5">
                        {topSongsAll.map((song) => {
                          const isCurr = playingSong?.id === song.id && isPlaying;
                          const playsCount =
                            (song.youtubeMusicStreams || 0) + (song.streams ? Math.floor(song.streams * 0.4) : 0);
                          return (
                            <div
                              key={song.id}
                              onClick={() => handleTogglePlaySong(song)}
                              className="py-2 flex items-center justify-between gap-3 active:bg-white/[0.06] cursor-pointer"
                            >
                              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                <img
                                  src={
                                    song.coverArt ||
                                    song.originalCoverArt ||
                                    getSongCoverArt(song.title, undefined, artist.name)
                                  }
                                  alt={song.title}
                                  referrerPolicy="no-referrer"
                                  className="w-[54px] h-[54px] rounded-[4px] object-cover shrink-0 bg-zinc-900"
                                />
                                <div className="min-w-0 flex-1">
                                  <h4
                                    className={`text-[15.5px] font-semibold truncate leading-snug ${
                                      isCurr ? 'text-red-500' : 'text-white'
                                    }`}
                                  >
                                    {song.title}
                                  </h4>
                                  <p className="text-[14px] text-[#aaaaaa] flex items-center gap-1.5 truncate mt-0.5 tabular-nums">
                                    {song.isExplicit && <ExplicitBadge />}
                                    <span className="truncate">
                                      {getSongSubtitle(song)} • {formatNumber(playsCount)} plays
                                    </span>
                                  </p>
                                </div>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActionMenuSong(song);
                                }}
                                className="w-8 h-8 -mr-2 flex items-center justify-center text-[#aaaaaa] hover:text-white shrink-0"
                              >
                                <MoreVertical size={19} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex gap-4 overflow-x-auto no-scrollbar px-4 snap-x snap-mandatory">
                        {topSongColumns.map((col, colIdx) => (
                          <div key={colIdx} className="w-[88%] shrink-0 snap-start space-y-1">
                            {col.map((song) => {
                              const isCurr = playingSong?.id === song.id && isPlaying;
                              const playsCount =
                                (song.youtubeMusicStreams || 0) + (song.streams ? Math.floor(song.streams * 0.4) : 0);
                              return (
                                <div
                                  key={song.id}
                                  onClick={() => handleTogglePlaySong(song)}
                                  className="py-1.5 flex items-center justify-between gap-2.5 active:bg-white/[0.06] cursor-pointer"
                                >
                                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                    <img
                                      src={
                                        song.coverArt ||
                                        song.originalCoverArt ||
                                        getSongCoverArt(song.title, undefined, artist.name)
                                      }
                                      alt={song.title}
                                      referrerPolicy="no-referrer"
                                      className="w-[54px] h-[54px] rounded-[4px] object-cover shrink-0 bg-zinc-900"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <h4
                                        className={`text-[15.5px] font-semibold truncate leading-snug ${
                                          isCurr ? 'text-red-500' : 'text-white'
                                        }`}
                                      >
                                        {song.title}
                                      </h4>
                                      <p className="text-[14px] text-[#aaaaaa] flex items-center gap-1.5 truncate mt-0.5 tabular-nums">
                                        {song.isExplicit && <ExplicitBadge />}
                                        <span className="truncate">
                                          {getSongSubtitle(song)} • {formatNumber(playsCount)} plays
                                        </span>
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActionMenuSong(song);
                                    }}
                                    className="w-8 h-8 -mr-2 flex items-center justify-center text-white/80 hover:text-white shrink-0"
                                  >
                                    <MoreVertical size={19} />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Albums */}
                  {albums.length > 0 && (
                    <section className="space-y-3">
                      <div className="px-4 flex items-center justify-between">
                        <h3 className="text-[22px] font-black text-white tracking-[-0.02em]">
                          Albums
                        </h3>
                        <button
                          type="button"
                          onClick={() => setDiscographyFilter('albums')}
                          aria-label="See all albums"
                          className="text-white active:scale-90 transition-transform"
                        >
                          <ChevronRight size={22} />
                        </button>
                      </div>

                      <div className="flex gap-3.5 overflow-x-auto no-scrollbar px-4">
                        {albums.map((album) => {
                          const isExp = album.songs.some((s) => s.isExplicit);
                          return (
                            <div
                              key={album.id}
                              onClick={() => openProject(album)}
                              className="w-[164px] shrink-0 cursor-pointer active:opacity-80"
                            >
                              <div className="w-[164px] h-[164px] rounded-[6px] overflow-hidden bg-zinc-900">
                                <img
                                  src={album.coverArt || POP_BASE_AVATAR}
                                  alt={album.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <h4 className="text-[15px] font-bold text-white truncate mt-2 leading-tight">
                                {album.title}
                              </h4>
                              <p className="text-[13.5px] text-[#aaaaaa] flex items-center gap-1.5 mt-0.5 tabular-nums">
                                {isExp && <ExplicitBadge />}
                                <span>{album.releaseDate?.year || artist.currentYear}</span>
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Singles & EPs */}
                  {singlesAndEPs.length > 0 && (
                    <section className="space-y-3">
                      <div className="px-4 flex items-center justify-between">
                        <h3 className="text-[22px] font-black text-white tracking-[-0.02em]">
                          Singles &amp; EPs
                        </h3>
                        <button
                          type="button"
                          onClick={() => setDiscographyFilter('singles')}
                          aria-label="See all singles and EPs"
                          className="text-white active:scale-90 transition-transform"
                        >
                          <ChevronRight size={22} />
                        </button>
                      </div>

                      <div className="flex gap-3.5 overflow-x-auto no-scrollbar px-4">
                        {singlesAndEPs.map((item) => {
                          const isExp = item.songs.some((s) => s.isExplicit);
                          const typeStr = item.releaseType === ReleaseType.EP ? 'EP' : 'Single';
                          return (
                            <div
                              key={item.id}
                              onClick={() => openProject(item)}
                              className="w-[164px] shrink-0 cursor-pointer active:opacity-80"
                            >
                              <div className="w-[164px] h-[164px] rounded-[6px] overflow-hidden bg-zinc-900">
                                <img
                                  src={item.coverArt || POP_BASE_AVATAR}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <h4 className="text-[15px] font-bold text-white truncate mt-2 leading-tight">
                                {item.title}
                              </h4>
                              <p className="text-[13.5px] text-[#aaaaaa] flex items-center gap-1.5 mt-0.5 tabular-nums">
                                {isExp && <ExplicitBadge />}
                                <span>
                                  {typeStr} • {item.releaseDate?.year || artist.currentYear}
                                </span>
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Videos */}
                  {musicVideos.length > 0 && (
                    <section className="space-y-3">
                      <div className="px-4 flex items-center justify-between">
                        <h3 className="text-[22px] font-black text-white tracking-[-0.02em]">
                          Videos
                        </h3>
                        <ChevronRight size={22} className="text-white" />
                      </div>

                      <div className="flex gap-3.5 overflow-x-auto no-scrollbar px-4">
                        {musicVideos.map((video) => (
                          <div
                            key={video.id}
                            onClick={() =>
                              setActiveVideoModal({
                                id: video.id,
                                title: video.title,
                                thumbnail: video.thumbnail,
                                views: video.views,
                                type: video.type,
                                isVevo: video.isVevo,
                                songId: video.songId,
                              })
                            }
                            className="w-[310px] shrink-0 cursor-pointer active:opacity-85"
                          >
                            <div className="w-[310px] aspect-video rounded-[8px] overflow-hidden bg-zinc-900 relative">
                              <img
                                src={video.thumbnail || POP_BASE_AVATAR}
                                alt={video.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              {video.isVevo && (
                                <div className="absolute bottom-2.5 left-3 pointer-events-none">
                                  <VevoLogo className="h-3.5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]" />
                                </div>
                              )}
                            </div>
                            <h4 className="text-[15.5px] font-bold text-white truncate mt-2.5 leading-snug">
                              {video.title}
                            </h4>
                            <p className="text-[13.5px] text-[#aaaaaa] mt-0.5 tabular-nums truncate">
                              {artist.name} • {formatNumber(video.views)} views
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Live performances */}
                  {livePerformances.length > 0 && (
                    <section className="space-y-3">
                      <div className="px-4 flex items-center justify-between">
                        <h3 className="text-[22px] font-black text-white tracking-[-0.02em]">
                          Live performances
                        </h3>
                        <ChevronRight size={22} className="text-white" />
                      </div>

                      <div className="flex gap-3.5 overflow-x-auto no-scrollbar px-4">
                        {livePerformances.map((live) => (
                          <div
                            key={live.id}
                            onClick={() =>
                              setActiveVideoModal({
                                id: live.id,
                                title: live.title,
                                thumbnail: live.thumbnail,
                                views: live.views,
                                type: 'Live Performance',
                                isVevo: live.isVevo,
                                songId: live.songId,
                              })
                            }
                            className="w-[310px] shrink-0 cursor-pointer active:opacity-85"
                          >
                            <div className="w-[310px] aspect-video rounded-[8px] overflow-hidden bg-zinc-900 relative">
                              <img
                                src={live.thumbnail || POP_BASE_AVATAR}
                                alt={live.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              {live.isVevo && (
                                <div className="absolute bottom-2.5 left-3 pointer-events-none">
                                  <VevoLogo className="h-3.5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]" />
                                </div>
                              )}
                            </div>
                            <h4 className="text-[15.5px] font-bold text-white truncate mt-2.5 leading-snug">
                              {live.title}
                            </h4>
                            <p className="text-[13.5px] text-[#aaaaaa] mt-0.5 tabular-nums truncate">
                              {artist.name} • {formatNumber(live.views)} views
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Fans might also like */}
                  <section className="space-y-4">
                    <h3 className="px-4 text-[22px] font-black text-white tracking-[-0.02em]">
                      Fans might also like
                    </h3>
                    <div className="flex gap-4 overflow-x-auto no-scrollbar px-4">
                      {fansMightLikeArtists.map((sim, idx) => (
                        <div
                          key={`${sim.name}-${idx}`}
                          onClick={() => setSelectedSimilarArtist(sim)}
                          className="w-[152px] shrink-0 flex flex-col items-center text-center cursor-pointer active:opacity-80"
                        >
                          <div className="w-[152px] h-[152px] rounded-full overflow-hidden bg-zinc-900">
                            <img
                              src={sim.photo}
                              alt={sim.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                          <h4 className="text-[15px] font-bold text-white truncate w-full mt-2.5">
                            {sim.name}
                          </h4>
                          <p className="text-[13.5px] text-[#aaaaaa] truncate w-full mt-0.5 tabular-nums">
                            {formatNumber((42 + ((idx * 17) % 180)) * 1000000)} monthly audience
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* About */}
                  <section className="px-4 pt-1 pb-6 space-y-2.5">
                    <h3 className="text-[22px] font-black text-white tracking-[-0.02em]">
                      About
                    </h3>
                    <p className="text-[14px] text-[#aaaaaa] tabular-nums">
                      {totalChannelViews.toLocaleString()} views
                    </p>
                    <p
                      className={`text-[14.5px] text-[#d4d4d4] leading-[1.45] ${
                        isBioExpanded ? '' : 'line-clamp-5'
                      }`}
                    >
                      {artist.youtubeBio ||
                        `${artist.name} is a ${artist.mainGenre} artist shaping modern music with chart-topping releases, millions of monthly listeners, and signature visual storytelling.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsBioExpanded((e) => !e)}
                      aria-label={isBioExpanded ? 'Collapse bio' : 'Expand bio'}
                      className="w-full flex items-center justify-center pt-1 text-[#aaaaaa] hover:text-white"
                    >
                      {isBioExpanded ? <ChevronUp size={22} /> : <ChevronDown size={22} />}
                    </button>
                  </section>
                </div>
              )}

              {/* ============================================================= */}
              {/* TAB: STORE (Merch Featured Grid)                              */}
              {/* ============================================================= */}
              {artistTab === 'store' && (
                <div className="px-4 pt-5 pb-8 space-y-4 bg-[#000000]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[22px] font-black text-white tracking-[-0.02em]">
                      Featured
                    </h3>
                    <button
                      type="button"
                      onClick={() => showToast('Official Artist Store')}
                      className="text-white"
                    >
                      <MoreVertical size={20} />
                    </button>
                  </div>

                  {storeItems.length === 0 ? (
                    <div className="py-16 text-center space-y-2">
                      <ShoppingBag size={30} className="mx-auto text-zinc-600" />
                      <p className="text-sm font-semibold text-zinc-300">No store items yet</p>
                      <p className="text-xs text-[#aaaaaa]">Drop vinyl, CDs, or merch to feature them here.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3.5">
                      {storeItems.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => showToast(`${item.name} — $${item.price}`)}
                          className="cursor-pointer active:opacity-85 space-y-2"
                        >
                          <div className="w-full aspect-square rounded-[10px] overflow-hidden bg-[#f2f2f2] flex items-center justify-center p-2">
                            {item.productImage ? (
                              <img
                                src={item.productImage}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <ShoppingBag size={36} className="text-zinc-400" />
                            )}
                          </div>
                          <div>
                            <h4
                              className={`font-bold text-white whitespace-nowrap truncate leading-tight ${
                                item.name.length > 24
                                  ? 'text-[10.5px]'
                                  : item.name.length > 16
                                  ? 'text-[12px]'
                                  : 'text-[14px]'
                              }`}
                            >
                              {item.name}
                            </h4>
                            <p className="text-[13px] text-[#aaaaaa] mt-0.5 tabular-nums">
                              ${item.price.toFixed(2)} • {item.type}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ============================================================= */}
              {/* TAB: POSTS (Community Updates)                                */}
              {/* ============================================================= */}
              {artistTab === 'posts' && (
                <div className="px-4 pt-5 pb-8 space-y-4 bg-[#000000]">
                  {artistPosts.length === 0 ? (
                    <div className="py-16 text-center space-y-2">
                      <MessageSquare size={28} className="mx-auto text-zinc-600" />
                      <p className="text-sm font-semibold text-zinc-300">No posts yet</p>
                      <p className="text-xs text-[#aaaaaa]">Updates shared with fans will appear here.</p>
                    </div>
                  ) : (
                    artistPosts.map((post) => (
                      <div
                        key={post.id}
                        className="rounded-xl bg-[#121212] border border-white/[0.08] p-4 space-y-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={artistAvatar}
                            alt={artist.name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-bold text-white truncate">{artist.name}</p>
                            <p className="text-[11.5px] text-[#aaaaaa]">{post.timestamp}</p>
                          </div>
                        </div>
                        <p className="text-[14px] text-zinc-100 leading-relaxed whitespace-pre-wrap">
                          {post.content}
                        </p>
                        {post.media && (
                          <div className="rounded-lg overflow-hidden bg-zinc-900">
                            <img
                              src={post.media}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full max-h-64 object-cover"
                            />
                          </div>
                        )}
                        <div className="flex items-center gap-5 text-[12px] text-[#aaaaaa] tabular-nums pt-0.5">
                          <span className="flex items-center gap-1.5">
                            <ThumbsUp size={14} /> {formatNumber(post.likes)}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <MessageCircle size={14} /> {formatNumber(post.replies)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Upcoming concerts link if tours exist */}
              {artistTab === 'music' && upcomingConcerts.length > 0 && (
                <div className="px-4 pb-8 space-y-2.5">
                  <h3 className="text-[20px] font-black text-white tracking-[-0.02em]">Events</h3>
                  {upcomingConcerts.slice(0, 3).map((show) => (
                    <div
                      key={show.id}
                      onClick={() => setSelectedConcertShow(show)}
                      className="p-3 rounded-xl bg-[#121212] border border-white/[0.08] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold text-[#aaaaaa]">{show.dateStr}</p>
                        <p className="text-[14px] font-bold text-white truncate">{show.venueName}</p>
                        <p className="text-[12px] text-[#aaaaaa] truncate">{show.city}</p>
                      </div>
                      <span className="px-3.5 py-1.5 rounded-full bg-white text-black text-xs font-bold shrink-0">
                        Tickets
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* FLOATING MINI-PLAYER */}
        {playingSong && (
          <div className="absolute bottom-14 left-0 right-0 z-40 bg-[#212121] border-t border-white/10 overflow-hidden flex flex-col">
            <div className="w-full h-[2px] bg-white/15 overflow-hidden">
              <div className="h-full bg-white transition-all duration-300" style={{ width: `${audioProgress}%` }} />
            </div>
            <div className="px-3 py-2 flex items-center justify-between gap-3">
              <div
                onClick={() => {
                  const proj =
                    albums.find((a) => a.songs.some((s) => s.id === playingSong.id)) ||
                    singlesAndEPs.find((s) => s.songs.some((t) => t.id === playingSong.id));
                  if (proj) openProject(proj);
                }}
                className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
              >
                <img
                  src={
                    playingSong.coverArt ||
                    playingSong.originalCoverArt ||
                    getSongCoverArt(playingSong.title, undefined, artist.name)
                  }
                  alt={playingSong.title}
                  className="w-10 h-10 rounded-[4px] object-cover shrink-0 bg-zinc-800"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-white truncate">{playingSong.title}</p>
                  <p className="text-[12px] text-[#aaaaaa] truncate">{artist.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  onClick={() => handleTogglePlaySong(playingSong)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white"
                >
                  {isPlaying ? <Pause size={20} fill="white" /> : <Play size={20} fill="white" />}
                </button>
                <button
                  onClick={() => {
                    const idx = topSongsAll.findIndex((s) => s.id === playingSong.id);
                    const next = topSongsAll[(idx + 1) % topSongsAll.length];
                    if (next) handleTogglePlaySong(next);
                  }}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white"
                >
                  <SkipForward size={20} />
                </button>
                <button
                  onClick={() => {
                    setPlayingSong(null);
                    setIsPlaying(false);
                    audioRef.current?.pause();
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[#aaaaaa] hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BOTTOM NAVIGATION BAR */}
        <div className="h-14 bg-[#000000] border-t border-white/[0.08] shrink-0 flex items-center justify-around px-2 z-40">
          <button
            onClick={() => {
              setBottomTab('home');
              setViewingProject(null);
              setDiscographyFilter(null);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1 ${
              bottomTab === 'home' && !viewingProject && !discographyFilter ? 'text-white' : 'text-[#aaaaaa]'
            }`}
          >
            <Home size={20} />
            <span className="text-[10px] font-medium">Home</span>
          </button>

          <button
            onClick={() => {
              setBottomTab('samples');
              showToast('Samples');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1 ${
              bottomTab === 'samples' ? 'text-white' : 'text-[#aaaaaa]'
            }`}
          >
            <div className="w-[18px] h-[18px] rounded-[3px] border-[1.75px] border-current flex items-center justify-center">
              <Play size={8} fill="currentColor" className="ml-0.5" />
            </div>
            <span className="text-[10px] font-medium">Samples</span>
          </button>

          <button
            onClick={() => {
              setBottomTab('explore');
              showToast('Explore');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1 ${
              bottomTab === 'explore' ? 'text-white' : 'text-[#aaaaaa]'
            }`}
          >
            <Compass size={20} />
            <span className="text-[10px] font-medium">Explore</span>
          </button>

          <button
            onClick={() => {
              setBottomTab('library');
              showToast('Library');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1 ${
              bottomTab === 'library' ? 'text-white' : 'text-[#aaaaaa]'
            }`}
          >
            <Library size={20} />
            <span className="text-[10px] font-medium">Library</span>
          </button>
        </div>
      </div>

      {/* SEARCH MODAL */}
      {searchOpen && (
        <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-[420px] bg-[#1a1a1a] rounded-2xl border border-white/10 overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-white/10 flex items-center gap-3">
              <Search size={20} className="text-[#aaaaaa]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search songs, albums..."
                autoFocus
                className="w-full bg-transparent text-sm font-medium outline-none text-white placeholder:text-zinc-500"
              />
              <button
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                className="text-[#aaaaaa] hover:text-white"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2 flex-1 no-scrollbar">
              {searchQuery.trim() === '' ? (
                <div className="text-center py-10 text-xs text-[#aaaaaa]">
                  Search across {artist.name}&apos;s discography
                </div>
              ) : filteredSearchSongs.length === 0 ? (
                <div className="text-center py-10 text-xs text-[#aaaaaa]">
                  No matching tracks found for &quot;{searchQuery}&quot;
                </div>
              ) : (
                filteredSearchSongs.map((song) => (
                  <div
                    key={song.id}
                    onClick={() => {
                      handleTogglePlaySong(song);
                      setSearchOpen(false);
                    }}
                    className="p-2 rounded-xl hover:bg-white/10 flex items-center gap-3 cursor-pointer"
                  >
                    <img
                      src={
                        song.coverArt ||
                        song.originalCoverArt ||
                        getSongCoverArt(song.title, undefined, artist.name)
                      }
                      alt={song.title}
                      className="w-10 h-10 rounded-[4px] object-cover shrink-0 bg-zinc-800"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold text-white truncate">{song.title}</h4>
                      <p className="text-[11px] text-[#aaaaaa] truncate">
                        {artist.name} • {formatDuration(song.duration)}
                      </p>
                    </div>
                    <Play size={16} className="text-[#aaaaaa]" />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SONG ACTION MENU */}
      {actionMenuSong && (
        <div
          onClick={() => setActionMenuSong(null)}
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-[#212121] rounded-t-3xl border-t border-white/10 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3.5 pb-3 border-b border-white/10">
              <img
                src={
                  actionMenuSong.coverArt ||
                  actionMenuSong.originalCoverArt ||
                  getSongCoverArt(actionMenuSong.title, undefined, artist.name)
                }
                alt={actionMenuSong.title}
                className="w-12 h-12 rounded-[6px] object-cover shrink-0 bg-zinc-800"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-white truncate">{actionMenuSong.title}</h4>
                <p className="text-xs text-[#aaaaaa] truncate">{getSongSubtitle(actionMenuSong)}</p>
              </div>
              <button onClick={() => setActionMenuSong(null)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#aaaaaa] hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1">
              <button
                onClick={() => {
                  handleTogglePlaySong(actionMenuSong);
                  setActionMenuSong(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Play size={18} /> <span>Play</span>
              </button>
              <button
                onClick={() => {
                  showToast(`Radio started from "${actionMenuSong.title}"`);
                  handleTogglePlaySong(actionMenuSong);
                  setActionMenuSong(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Radio size={18} /> <span>Start radio</span>
              </button>
              <button
                onClick={() => {
                  showToast(`"${actionMenuSong.title}" will play next`);
                  setActionMenuSong(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <ListMusic size={18} /> <span>Play next</span>
              </button>
              <button
                onClick={() => {
                  showToast('Downloaded for offline playback');
                  setActionMenuSong(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Download size={18} /> <span>Download</span>
              </button>
              <button
                onClick={() => {
                  handleShare(actionMenuSong.title);
                  setActionMenuSong(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Share2 size={18} /> <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROJECT ACTION MENU */}
      {actionMenuProject && (
        <div
          onClick={() => setActionMenuProject(null)}
          className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-end justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] bg-[#212121] rounded-t-3xl border-t border-white/10 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3.5 pb-3 border-b border-white/10">
              <img
                src={actionMenuProject.coverArt || POP_BASE_AVATAR}
                alt={actionMenuProject.title}
                className="w-12 h-12 rounded-[6px] object-cover shrink-0 bg-zinc-800"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-white truncate">{actionMenuProject.title}</h4>
                <p className="text-xs text-[#aaaaaa] truncate">
                  {artist.name} • {actionMenuProject.isSingle ? 'Single' : 'Album'}
                </p>
              </div>
              <button onClick={() => setActionMenuProject(null)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#aaaaaa] hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1">
              <button
                onClick={() => {
                  handlePlayProject(actionMenuProject);
                  setActionMenuProject(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Play size={18} /> <span>Play all</span>
              </button>
              <button
                onClick={() => {
                  showToast(`Saved "${actionMenuProject.title}" to library`);
                  setActionMenuProject(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Plus size={18} /> <span>Save to library</span>
              </button>
              <button
                onClick={() => {
                  showToast('Downloaded for offline playback');
                  setActionMenuProject(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Download size={18} /> <span>Download</span>
              </button>
              <button
                onClick={() => {
                  handleShare(actionMenuProject.title);
                  setActionMenuProject(null);
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-white/10 flex items-center gap-3 text-sm font-medium text-white"
              >
                <Share2 size={18} /> <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIDEO WATCH MODAL */}
      {activeVideoModal && (
        <div
          onClick={() => setActiveVideoModal(null)}
          className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] bg-[#141414] rounded-2xl border border-white/15 overflow-hidden shadow-2xl"
          >
            <div className="relative aspect-video bg-black">
              <img
                src={activeVideoModal.thumbnail || POP_BASE_AVATAR}
                alt={activeVideoModal.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => setActiveVideoModal(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center"
              >
                <X size={16} />
              </button>
              {activeVideoModal.isVevo && (
                <div className="absolute bottom-3 left-3">
                  <VevoLogo className="h-3.5 text-white drop-shadow" />
                </div>
              )}
            </div>
            <div className="p-4 space-y-3">
              <div>
                <h4 className="text-base font-bold text-white leading-snug">{activeVideoModal.title}</h4>
                <p className="text-xs text-[#aaaaaa] mt-1 tabular-nums">
                  {artist.name} • {formatNumber(activeVideoModal.views)} views
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const matched = releasedSongs.find((s) => s.id === activeVideoModal.songId) || topSongsAll[0];
                    if (matched) handleTogglePlaySong(matched);
                    setActiveVideoModal(null);
                  }}
                  className="flex-1 py-2.5 rounded-full bg-white text-black font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Play size={14} fill="currentColor" /> Play Song Audio
                </button>
                <button
                  onClick={() => handleShare(activeVideoModal.title)}
                  className="px-4 py-2.5 rounded-full bg-white/10 text-white font-semibold text-xs flex items-center gap-1.5"
                >
                  <Share2 size={14} /> Share
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONCERT DETAILS MODAL */}
      {selectedConcertShow && (
        <div
          onClick={() => setSelectedConcertShow(null)}
          className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-md flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#1a1a1a] border border-white/15 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-[#aaaaaa]">{selectedConcertShow.tourName}</p>
                <h4 className="text-lg font-bold text-white mt-0.5">{selectedConcertShow.venueName}</h4>
              </div>
              <button
                onClick={() => setSelectedConcertShow(null)}
                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-1.5 text-xs text-zinc-300">
              <p className="flex items-center gap-1.5">
                <MapPin size={14} className="text-[#aaaaaa]" /> {selectedConcertShow.city}
              </p>
              <p className="flex items-center gap-1.5">
                <Ticket size={14} className="text-[#aaaaaa]" /> {selectedConcertShow.dateStr} • Capacity{' '}
                {selectedConcertShow.capacity.toLocaleString()}
              </p>
            </div>
            <button
              onClick={() => {
                showToast(`Ticket reminder set for ${selectedConcertShow.city}`);
                setSelectedConcertShow(null);
              }}
              className="w-full py-2.5 rounded-full bg-white text-black font-bold text-xs"
            >
              Get Tickets
            </button>
          </div>
        </div>
      )}

      {/* SIMILAR ARTIST MODAL */}
      {selectedSimilarArtist && (
        <div
          onClick={() => setSelectedSimilarArtist(null)}
          className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-md flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#181818] border border-white/15 rounded-2xl p-5 text-center space-y-4 shadow-2xl"
          >
            <div className="w-24 h-24 rounded-full overflow-hidden mx-auto">
              <img
                src={selectedSimilarArtist.photo}
                alt={selectedSimilarArtist.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div>
              <p className="text-xs text-[#aaaaaa]">Fans might also like</p>
              <h4 className="text-xl font-bold text-white mt-0.5">{selectedSimilarArtist.name}</h4>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  showToast(`Playing ${selectedSimilarArtist.name} Radio`);
                  setSelectedSimilarArtist(null);
                }}
                className="flex-1 py-2.5 rounded-full bg-white text-black font-bold text-xs"
              >
                Start Radio
              </button>
              <button
                onClick={() => setSelectedSimilarArtist(null)}
                className="px-4 py-2.5 rounded-full bg-white/10 text-white font-semibold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default YouTubeMusicApp;
