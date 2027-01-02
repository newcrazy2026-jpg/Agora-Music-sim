import React, { useEffect, useMemo, useRef, useState } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  MoreHorizontal, 
  Share2, 
  Play, 
  Pause, 
  Shuffle, 
  Plus, 
  Check, 
  Music, 
  Radio, 
  Home, 
  Compass, 
  BarChart2, 
  Search, 
  SkipForward, 
  Sparkles,
  Sliders,
  X,
  Volume2,
  Star,
  ChevronDown,
  ChevronUp,
  MapPin,
  Heart,
  Pin,
  Layers,
  BookOpen,
  Film,
  Upload,
  Trash2
} from 'lucide-react';
import { ArtistProfile, ReleaseType, Song, Genre, Gender } from '../types';
import { loadSafeMediaFile } from '../src/utils/safeMediaUpload';
import { Icons, MONTHS, REAL_ARTISTS, POP_BASE_AVATAR, getSongCoverArt, APPLE_MUSIC_TWEET_LOGO, getAIChartCoverArt } from '../constants';
import { isAiArtistRemoved } from '../src/utils/aiArtistRemoval';
import AppleMusicChartsApp from './AppleMusicChartsApp';
import AppleMusicReleaseEditor from './AppleMusicReleaseEditor';
import AppleMusicNowPlaying from './AppleMusicNowPlaying';
import {
  AppleMusicReleaseStyle,
  ARTIST_SUBTITLE_STYLES,
  buildThemeFromHex,
  CoverTheme,
  extractCoverTheme,
  formatTotalDuration,
  getFallbackTheme,
  isVideoMotionMedia,
  RELEASE_FONT_PRESETS,
} from './AppleMusicReleaseTheme';

interface AppleMusicAppProps {
  artist: ArtistProfile;
  onUpdateArtist?: (updated: ArtistProfile) => void;
  onBack: () => void;
}

interface ProjectGroup {
  id: string;
  title: string;
  songs: Song[];
  coverArt?: string;
  releaseDate?: { day: number; month: number; year: number };
  releaseType: ReleaseType;
  isPreAdd?: boolean;
}

const AppleMusicApp: React.FC<AppleMusicAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  // Navigation & View state
  const [viewingProject, setViewingProject] = useState<ProjectGroup | null>(null);
  const [activeTab, setActiveTab] = useState<'listenNow' | 'browse' | 'radio' | 'charts' | 'search'>('listenNow');
  
  // Audio playback state
  const [playingSong, setPlayingSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  
  // UI toggles & Modals
  const [artistScrollY, setArtistScrollY] = useState<number>(0);
  const [isBioExpanded, setIsBioExpanded] = useState<boolean>(false);
  const [isAlbumBlurbExpanded, setIsAlbumBlurbExpanded] = useState<boolean>(false);
  const [isEditorBoxOpen, setIsEditorBoxOpen] = useState<boolean>(true);
  const [addedSongIds, setAddedSongIds] = useState<Set<string>>(() => new Set());
  const [preAddedIds, setPreAddedIds] = useState<Set<string>>(() => new Set());
  const albumScrollRef = useRef<HTMLDivElement | null>(null);
  const [activePlaylistModal, setActivePlaylistModal] = useState<{
    id: string;
    title: string;
    subtitle: string;
    description: string;
    gradientClass: string;
    coverArt?: string;
    songs: Song[];
    tourInfo?: string;
  } | null>(null);
  const [selectedSimilarArtist, setSelectedSimilarArtist] = useState<(typeof REAL_ARTISTS)[number] | null>(null);
  const [showActionSheet, setShowActionSheet] = useState<boolean>(false);
  const [showFidelityModal, setShowFidelityModal] = useState<boolean>(false);
  const [selectedFidelityTab, setSelectedFidelityTab] = useState<'all' | 'adm' | 'dolby' | 'lossless'>('all');
  const [showEditorNotesModal, setShowEditorNotesModal] = useState<boolean>(false);
  const [editingNotesText, setEditingNotesText] = useState<string>('');
  const [showToast, setShowToast] = useState<string | null>(null);
  const [showReleaseEditor, setShowReleaseEditor] = useState<boolean>(false);
  const [draftReleaseStyle, setDraftReleaseStyle] = useState<AppleMusicReleaseStyle>({});
  const [showNowPlaying, setShowNowPlaying] = useState<boolean>(false);
  const [showProfileMotionModal, setShowProfileMotionModal] = useState<boolean>(false);
  const profileMotionInputRef = useRef<HTMLInputElement | null>(null);
  const [autoCoverTheme, setAutoCoverTheme] = useState<CoverTheme>(() => getFallbackTheme('default'));
  const otherVersionsRef = useRef<HTMLDivElement | null>(null);

  const isFavorite = Boolean(artist.appleMusicFavorite);
  const pinnedIds = useMemo(() => new Set(artist.appleMusicPinnedIds || []), [artist.appleMusicPinnedIds]);
  const likedSongIds = useMemo(() => new Set(artist.appleMusicLikedSongIds || []), [artist.appleMusicLikedSongIds]);

  const getReleaseStyleKey = (project: ProjectGroup) =>
    (project.title || project.id).trim().toLowerCase();

  const getSavedReleaseStyle = (project: ProjectGroup): AppleMusicReleaseStyle => {
    const key = getReleaseStyleKey(project);
    return (artist.appleMusicReleaseStyles && artist.appleMusicReleaseStyles[key]) || {};
  };

  useEffect(() => {
    if (!viewingProject) return;
    let active = true;
    extractCoverTheme(viewingProject.coverArt, viewingProject.title).then((t) => {
      if (active) setAutoCoverTheme(t);
    });
    return () => {
      active = false;
    };
  }, [viewingProject?.id, viewingProject?.coverArt, viewingProject?.title]);

  const handleTogglePinProject = (project: ProjectGroup) => {
    const key = getReleaseStyleKey(project);
    const next = new Set(artist.appleMusicPinnedIds || []);
    const willPin = !next.has(key);
    if (willPin) next.add(key);
    else next.delete(key);
    if (onUpdateArtist) {
      onUpdateArtist({ ...artist, appleMusicPinnedIds: Array.from(next) });
    }
    triggerToast(willPin ? `Pinned "${project.title}"` : `Unpinned "${project.title}"`);
  };

  const handleToggleLikeSong = (song: Song) => {
    const next = new Set(artist.appleMusicLikedSongIds || []);
    const willLike = !next.has(song.id);
    if (willLike) next.add(song.id);
    else next.delete(song.id);
    if (onUpdateArtist) {
      onUpdateArtist({ ...artist, appleMusicLikedSongIds: Array.from(next) });
    }
    triggerToast(willLike ? `Favorited "${song.title}"` : `Removed "${song.title}" from Favorites`);
  };

  const handleOpenReleaseEditor = (project: ProjectGroup) => {
    setDraftReleaseStyle(getSavedReleaseStyle(project));
    setShowReleaseEditor(true);
  };

  const handleSaveReleaseStyle = (project: ProjectGroup, finalStyle: AppleMusicReleaseStyle) => {
    const key = getReleaseStyleKey(project);
    const existing = artist.appleMusicReleaseStyles || {};
    if (onUpdateArtist) {
      onUpdateArtist({
        ...artist,
        appleMusicReleaseStyles: {
          ...existing,
          [key]: finalStyle,
        },
      });
    }
    setShowReleaseEditor(false);
    triggerToast(`Saved custom look for "${project.title}"`);
  };

  const handleResetReleaseStyle = (project: ProjectGroup) => {
    const key = getReleaseStyleKey(project);
    const nextStyles = { ...(artist.appleMusicReleaseStyles || {}) };
    delete nextStyles[key];
    if (onUpdateArtist) {
      onUpdateArtist({
        ...artist,
        appleMusicReleaseStyles: nextStyles,
      });
    }
    setDraftReleaseStyle({});
    setShowReleaseEditor(false);
    triggerToast(`Reset "${project.title}" to default look`);
  };

  const handleUploadProfileMotion = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateArtist) return;
    try {
      const result = await loadSafeMediaFile(file, { allowVideo: true, maxDim: 1000, quality: 0.82 });
      if (!result) {
        triggerToast('Could not load that file.');
        return;
      }
      onUpdateArtist({
        ...artist,
        appleMusicProfileMotionUrl: result.url,
        appleMusicProfileMotionType: result.isVideo ? 'video' : 'image',
        appleMusicProfileMotionEnabled: true,
      });
      triggerToast(
        result.isSessionOnly && (result.isVideo || result.isGif)
          ? `Profile motion ${result.isVideo ? 'video' : 'GIF'} loaded for this session!`
          : 'Profile live motion cover updated!'
      );
    } catch {
      triggerToast('Could not load that file.');
    }
  };

  const getSongReleaseStyle = (song: Song | null): AppleMusicReleaseStyle => {
    if (!song) return {};
    if (viewingProject && viewingProject.songs.some((s) => s.id === song.id)) {
      return showReleaseEditor ? draftReleaseStyle : getSavedReleaseStyle(viewingProject);
    }
    const rawProject = (song.projectTitle || '').trim().toLowerCase();
    const styles = artist.appleMusicReleaseStyles || {};
    if (rawProject && styles[rawProject]) return styles[rawProject];
    const titleKey = (song.title || '').trim().toLowerCase();
    if (titleKey && styles[titleKey]) return styles[titleKey];
    return {};
  };

  const handleToggleFavorite = () => {
    const nextFav = !isFavorite;
    if (onUpdateArtist) {
      onUpdateArtist({ ...artist, appleMusicFavorite: nextFav });
    }
    triggerToast(nextFav ? `Favorited ${artist.name}` : `Removed ${artist.name} from Favorites`);
  };

  const handleToggleAddSong = (song: Song) => {
    setAddedSongIds(prev => {
      const next = new Set(prev);
      if (next.has(song.id)) {
        next.delete(song.id);
        triggerToast(`Removed "${song.title}" from Library`);
      } else {
        next.add(song.id);
        triggerToast(`Added "${song.title}" to Library`);
      }
      return next;
    });
  };

  const handleTogglePreAdd = (project: ProjectGroup) => {
    setPreAddedIds(prev => {
      const next = new Set(prev);
      if (next.has(project.id)) {
        next.delete(project.id);
        triggerToast(`Removed Pre-Add for "${project.title}"`);
      } else {
        next.add(project.id);
        triggerToast(`Pre-Added "${project.title}" to Library`);
      }
      return next;
    });
  };

  const openProjectPage = (project: ProjectGroup) => {
    setArtistScrollY(0);
    setViewingProject(project);
    setIsAlbumBlurbExpanded(false);
    requestAnimationFrame(() => {
      if (albumScrollRef.current) {
        albumScrollRef.current.scrollTop = 0;
      }
    });
  };

  const triggerToast = (msg: string) => {
    setShowToast(msg);
    setTimeout(() => setShowToast(null), 2500);
  };

  const formatNumber = (num: number) => {
    if (num === undefined || num === null) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return num.toLocaleString();
  };

  // Released and sorted songs
  const releasedSongs = useMemo(() => {
    return (artist.songs || []).filter(s => s.status === 'Released');
  }, [artist.songs]);

  // Scheduled (Pre-Add / Coming Soon) songs
  const scheduledSongs = useMemo(() => {
    return (artist.songs || []).filter(s => s.status === 'Scheduled');
  }, [artist.songs]);

  // Top Songs sorted by Apple Music streams
  const topSongs = useMemo(() => {
    return [...releasedSongs]
      .sort((a, b) => (b.appleMusicStreams || 0) - (a.appleMusicStreams || 0))
      .slice(0, 20);
  }, [releasedSongs]);

  // Group top songs into columns of 4 for Apple Music horizontal carousel
  const topSongColumns = useMemo(() => {
    const cols: Song[][] = [];
    for (let i = 0; i < topSongs.length; i += 4) {
      cols.push(topSongs.slice(i, i + 4));
    }
    return cols;
  }, [topSongs]);

  // Project titles that actually have at least one Released or Scheduled non-single track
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

  // Projects grouped by announced projectTitle or single title
  const projects = useMemo(() => {
    const groups: Record<string, Song[]> = {};
    releasedSongs.forEach(s => {
      const rawProject = (s.projectTitle || '').trim();
      const isAnnounced = Boolean(rawProject && announcedProjectTitles.has(rawProject.toLowerCase()));
      const key = isAnnounced ? rawProject : s.title;
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    });

    const toDateVal = (d?: { day: number; month: number; year: number }) =>
      d ? d.year * 10000 + d.month * 100 + d.day : 0;

    return Object.entries(groups).map(([title, songs]) => {
      const sortedTracks = [...songs].sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));
      const albumTracks = sortedTracks.filter(
        s => !s.wasSingle && s.releaseType !== ReleaseType.SINGLE && s.releaseType !== ReleaseType.ALBUM_SINGLE
      );
      const isMultiTrack = sortedTracks.length > 1;
      // For albums/multi-track projects, use the non-single album track drop date (or latest track date)
      // rather than songs[0], which is often an earlier pre-release lead single.
      let projectReleaseDate = sortedTracks[0].releaseDate;
      if (isMultiTrack) {
        const datedAlbumTracks = albumTracks.filter(s => Boolean(s.releaseDate));
        if (datedAlbumTracks.length > 0) {
          projectReleaseDate = datedAlbumTracks.reduce((latest, s) =>
            toDateVal(s.releaseDate) > toDateVal(latest.releaseDate) ? s : latest
          ).releaseDate;
        } else {
          const allDated = sortedTracks.filter(s => Boolean(s.releaseDate));
          if (allDated.length > 0) {
            projectReleaseDate = allDated.reduce((latest, s) =>
              toDateVal(s.releaseDate) > toDateVal(latest.releaseDate) ? s : latest
            ).releaseDate;
          }
        }
      }
      const primaryAlbumTrack = albumTracks[0] || sortedTracks[0];
      const primaryProject = (sortedTracks[0].projectTitle || '').trim();
      const isSingleWithoutAnnouncedProject =
        sortedTracks.length === 1 &&
        (!primaryProject || !announcedProjectTitles.has(primaryProject.toLowerCase()));
      return {
        id: sortedTracks[0].id,
        title,
        songs: sortedTracks,
        coverArt: primaryAlbumTrack.coverArt || primaryAlbumTrack.originalCoverArt || sortedTracks[0].coverArt || sortedTracks[0].originalCoverArt || getSongCoverArt(sortedTracks[0].title, undefined, artist.name),
        releaseDate: projectReleaseDate,
        releaseType: isSingleWithoutAnnouncedProject ? ReleaseType.SINGLE : primaryAlbumTrack.releaseType
      };
    }).sort((a, b) => {
      const dateA = toDateVal(a.releaseDate);
      const dateB = toDateVal(b.releaseDate);
      return dateB - dateA;
    });
  }, [releasedSongs, artist.name, announcedProjectTitles]);

  // Scheduled / Coming Soon projects (including any already-released pre-singles on the same project)
  const scheduledProjects = useMemo((): ProjectGroup[] => {
    if (scheduledSongs.length === 0) return [];
    const groups: Record<string, Song[]> = {};

    const toDateVal = (d?: { day: number; month: number; year: number } | null) =>
      d ? d.year * 10000 + d.month * 100 + d.day : 0;

    scheduledSongs.forEach(s => {
      const rawProject = (s.projectTitle || '').trim();
      const isAnnounced = Boolean(rawProject && announcedProjectTitles.has(rawProject.toLowerCase()));
      const key = isAnnounced ? rawProject : s.title;
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    });

    // Attach any already-released pre-singles sharing the same announced projectTitle so they stay playable
    Object.keys(groups).forEach(key => {
      if (!announcedProjectTitles.has(key.trim().toLowerCase())) return;
      const relatedReleased = releasedSongs.filter(
        s => s.projectTitle && s.projectTitle === key && !groups[key].some(existing => existing.id === s.id)
      );
      if (relatedReleased.length > 0) {
        groups[key] = [...groups[key], ...relatedReleased];
      }
    });

    return Object.entries(groups).map(([title, songs]) => {
      const sortedTracks = [...songs].sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));
      const onlyScheduled = sortedTracks.filter(s => s.status === 'Scheduled');
      const albumTracks = onlyScheduled.filter(
        s => !s.wasSingle && s.releaseType !== ReleaseType.SINGLE && s.releaseType !== ReleaseType.ALBUM_SINGLE
      );
      const datedScheduled = (albumTracks.length > 0 ? albumTracks : onlyScheduled).filter(s => Boolean(s.releaseDate));
      const projectReleaseDate = datedScheduled.length > 0
        ? datedScheduled.reduce((latest, s) =>
            toDateVal(s.releaseDate) > toDateVal(latest.releaseDate) ? s : latest
          ).releaseDate
        : onlyScheduled[0]?.releaseDate || sortedTracks[0]?.releaseDate || undefined;
      const primaryTrack = albumTracks[0] || onlyScheduled[0] || sortedTracks[0];
      return {
        id: `preadd-${primaryTrack.id}`,
        title,
        songs: sortedTracks,
        coverArt: primaryTrack.coverArt || primaryTrack.originalCoverArt || sortedTracks[0].coverArt || sortedTracks[0].originalCoverArt || getSongCoverArt(primaryTrack.title, undefined, artist.name),
        releaseDate: projectReleaseDate || undefined,
        releaseType: primaryTrack.releaseType || ReleaseType.ALBUM,
        isPreAdd: true
      };
    }).sort((a, b) => toDateVal(a.releaseDate) - toDateVal(b.releaseDate));
  }, [scheduledSongs, releasedSongs, artist.name]);

  const liveAlbums = useMemo(() => {
    return projects.filter(p =>
      p.releaseType === ReleaseType.LIVE_ALBUM ||
      p.title.toLowerCase().includes('live from') ||
      p.title.toLowerCase().includes('live at') ||
      p.title.toLowerCase().includes('(live)')
    );
  }, [projects]);

  const compilations = useMemo(() => {
    return projects.filter(p =>
      p.releaseType === ReleaseType.COMPILATION ||
      p.title.toLowerCase().includes('greatest hits') ||
      p.title.toLowerCase().includes('anthology') ||
      p.title.toLowerCase().includes('collection') ||
      p.title.toLowerCase().includes('essentials')
    );
  }, [projects]);

  const albums = useMemo(() => {
    const liveIds = new Set(liveAlbums.map(a => a.id));
    const compIds = new Set(compilations.map(a => a.id));
    return projects.filter(p =>
      !liveIds.has(p.id) &&
      !compIds.has(p.id) &&
      (
        p.releaseType === ReleaseType.ALBUM ||
        p.releaseType === ReleaseType.DELUXE ||
        (p.releaseType === ReleaseType.EP && p.songs.length > 3) ||
        p.songs.length > 2
      )
    );
  }, [projects, liveAlbums, compilations]);

  const essentialAlbums = useMemo(() => {
    if (albums.length === 0) return [];
    const scored = albums
      .map(album => {
        const amStreams = album.songs.reduce((acc, s) => acc + (s.appleMusicStreams || 0), 0);
        const totalStreams = album.songs.reduce(
          (acc, s) => acc + (s.streams || 0) + (s.appleMusicStreams || 0) + (s.youtubeMusicStreams || 0) + (s.amazonMusicStreams || 0) + (s.soundCloudStreams || 0),
          0
        );
        const score = Math.max(amStreams, totalStreams * 0.35);
        return { album, amStreams, totalStreams, score };
      })
      .sort((a, b) => b.score - a.score);

    const eligible: typeof albums = [];
    // Most artists earn 0 Essential Albums early on, and at most 1 for a defining hit era.
    if (scored[0] && (scored[0].amStreams >= 150_000_000 || scored[0].totalStreams >= 400_000_000)) {
      eligible.push(scored[0].album);
    }
    // A 2nd Essential Album is reserved strictly for a second massive, blockbuster-scale era.
    if (
      eligible.length === 1 &&
      scored[1] &&
      (scored[1].amStreams >= 450_000_000 || scored[1].totalStreams >= 1_000_000_000)
    ) {
      eligible.push(scored[1].album);
    }
    return eligible;
  }, [albums]);

  const singlesAndEPs = useMemo(() => {
    const albumIds = new Set(albums.map(a => a.id));
    const liveIds = new Set(liveAlbums.map(a => a.id));
    const compIds = new Set(compilations.map(a => a.id));
    const list = projects
      .filter(p =>
        !albumIds.has(p.id) &&
        !liveIds.has(p.id) &&
        !compIds.has(p.id) &&
        (p.releaseType === ReleaseType.SINGLE ||
          p.releaseType === ReleaseType.EP ||
          p.songs.length <= 2)
      )
      .map(p => {
        if (
          p.songs.length === 1 &&
          (p.songs[0].wasSingle || p.songs[0].releaseType === ReleaseType.SINGLE || p.songs[0].releaseType === ReleaseType.ALBUM_SINGLE) &&
          p.songs[0].originalCoverArt
        ) {
          return { ...p, coverArt: p.songs[0].originalCoverArt };
        }
        return p;
      });

    releasedSongs.forEach(s => {
      if ((s.wasSingle || s.releaseType === ReleaseType.ALBUM_SINGLE) && s.projectTitle && !list.some(p => p.id === s.id || (p.songs.length === 1 && p.songs[0].id === s.id))) {
        list.push({
          id: s.id,
          title: s.title,
          songs: [s],
          coverArt: s.originalCoverArt || s.coverArt || getSongCoverArt(s.title, undefined, artist.name),
          releaseDate: s.postReleaseSingleDate || s.releaseDate,
          releaseType: ReleaseType.SINGLE
        });
      }
    });

    return list.sort((a, b) => {
      const dateA = a.releaseDate ? a.releaseDate.year * 10000 + a.releaseDate.month * 100 + a.releaseDate.day : 0;
      const dateB = b.releaseDate ? b.releaseDate.year * 10000 + b.releaseDate.month * 100 + b.releaseDate.day : 0;
      return dateB - dateA;
    });
  }, [projects, albums, liveAlbums, compilations, releasedSongs, artist.name]);

  // Latest release item
  const latestRelease = useMemo(() => {
    return projects[0] || null;
  }, [projects]);

  const activeTour = useMemo(() => {
    const tours = artist.tours || [];
    return tours.find(t => t.status === 'Active') || tours.find(t => t.status === 'Planning') || tours[0] || null;
  }, [artist.tours]);

  const setListSongs = useMemo(() => {
    if (activeTour?.setlist && activeTour.setlist.length > 0) {
      const mapped = activeTour.setlist
        .map(id => releasedSongs.find(s => s.id === id))
        .filter((s): s is Song => Boolean(s));
      if (mapped.length > 0) return mapped;
    }
    return topSongs.slice(0, 12);
  }, [activeTour, releasedSongs, topSongs]);

  const careerStartYear = useMemo(() => {
    const years = releasedSongs
      .map(s => s.releaseDate?.year)
      .filter((y): y is number => typeof y === 'number' && y > 1950);
    return years.length > 0 ? Math.min(...years) : artist.currentYear;
  }, [releasedSongs, artist.currentYear]);

  const decadeActiveLabel = useMemo(() => {
    const decade = Math.floor(careerStartYear / 10) * 10;
    const endDecade = Math.floor(artist.currentYear / 10) * 10;
    return decade === endDecade ? `${decade}s` : `${decade}s – ${endDecade}s`;
  }, [careerStartYear, artist.currentYear]);

  const hasMotionHero = useMemo(() => {
    return releasedSongs.some(s => Boolean(s.appleMusicMotionCover) || Boolean(s.spatialAudioDolbyAtmos));
  }, [releasedSongs]);

  const getProjectAudioBadges = (project: ProjectGroup) => {
    const hasAtmos = project.songs.some(s =>
      Boolean(s.spatialAudioDolbyAtmos) ||
      s.studioTier === 'TopTier' ||
      s.studioTier === 'Top Tier Studio ($5,000)' ||
      s.studioTier === 'Commercial' ||
      s.studioTier === 'Legendary'
    );
    const hasAdm = project.songs.some(s =>
      Boolean(s.appleDigitalMaster) ||
      s.studioTier === 'Indie' ||
      s.studioTier === 'Indie Studio ($1,200)' ||
      s.studioTier === 'Commercial' ||
      s.studioTier === 'TopTier' ||
      s.studioTier === 'Top Tier Studio ($5,000)' ||
      s.studioTier === 'Legendary'
    );
    const losslessTier = project.songs.find(s => s.losslessTier)?.losslessTier || 'Lossless';
    return {
      dolbyAtmos: hasAtmos,
      spatialAudio: hasAtmos,
      appleDigitalMaster: hasAdm,
      lossless: losslessTier
    };
  };

  // Similar artists pool
  const similarArtists = useMemo(() => {
    return [...REAL_ARTISTS]
      .filter(a => a.name.toLowerCase() !== artist.name.toLowerCase() && !isAiArtistRemoved(a.name, artist.removedAiArtists))
      .slice(0, 8);
  }, [artist.name, artist.removedAiArtists]);

  // Appears On (collaborations and features)
  const appearsOnSongs = useMemo(() => {
    return releasedSongs.filter(s => 
      s.isPlayerFeature || 
      (s.featuredArtists && s.featuredArtists.length > 0) || 
      (s.collabAlbumArtists && s.collabAlbumArtists.length > 0) || 
      s.title.includes('feat.') || 
      s.title.includes('ft.')
    );
  }, [releasedSongs]);

  // Official Music Videos list
  const musicVideos = useMemo(() => {
    const official = (artist.youtubeVideos || []).filter(v => v.type === 'Official Music Video');
    if (official.length > 0) {
      return official;
    }
    return releasedSongs.slice(0, 4).map((s, idx) => ({
      id: `mv-${s.id}-${idx}`,
      title: s.title,
      thumbnail: s.coverArt || s.originalCoverArt || artist.profilePic || artist.headerPic,
      views: (s.appleMusicStreams || 10000) * 2,
      releaseDay: s.releaseDate?.day || 1,
      type: 'Official Music Video' as const
    }));
  }, [artist.youtubeVideos, releasedSongs, artist.profilePic, artist.headerPic]);

  // More To See (interviews, clips, live/lyric/behind-the-scenes videos)
  const moreToSeeVideos = useMemo(() => {
    const fallbackDurations = ['11:22', '1:02', '1:27', '4:18', '2:45'];
    const nonOfficial = (artist.youtubeVideos || []).filter(v => v.type !== 'Official Music Video');
    if (nonOfficial.length > 0) {
      return nonOfficial.slice(0, 6).map((v, idx) => ({
        id: v.id,
        title: v.title,
        thumbnail: v.thumbnail || artist.profilePic || artist.headerPic || POP_BASE_AVATAR,
        durationLabel: fallbackDurations[idx % fallbackDurations.length]
      }));
    }
    const baseItems = [
      latestRelease && {
        id: `mts-int-${latestRelease.id}`,
        title: `${artist.name} on ${latestRelease.title}`,
        thumbnail: artist.profilePic || latestRelease.coverArt || POP_BASE_AVATAR,
        durationLabel: '11:22'
      },
      latestRelease && {
        id: `mts-ann-${latestRelease.id}`,
        title: `${artist.name} announces ${latestRelease.title}`,
        thumbnail: latestRelease.coverArt || artist.headerPic || POP_BASE_AVATAR,
        durationLabel: '1:02'
      },
      topSongs[0] && {
        id: `mts-bts-${topSongs[0].id}`,
        title: `${artist.name}: Behind "${topSongs[0].title}"`,
        thumbnail: topSongs[0].coverArt || topSongs[0].originalCoverArt || artist.profilePic || POP_BASE_AVATAR,
        durationLabel: '1:27'
      }
    ].filter(Boolean) as { id: string; title: string; thumbnail: string; durationLabel: string }[];
    return baseItems;
  }, [artist.youtubeVideos, artist.name, artist.profilePic, artist.headerPic, latestRelease, topSongs]);

  // Calculate Birthdate
  const birthYear = artist.currentYear - artist.age;
  const birthMonthName = MONTHS[artist.birthMonth || 9] || 'October';
  const birthDayNumber = artist.birthDay || 6;

  // City & Country string
  const artistLocation = useMemo(() => {
    if (artist.originCountry === 'United States' || artist.originCountry === 'USA' || !artist.originCountry) {
      return `${artist.gender === Gender.FEMALE ? 'Atlanta, GA' : 'New York, NY'}, United States`;
    }
    return `${artist.originCountry}`;
  }, [artist.originCountry, artist.gender]);

  // Play / Toggle song
  const handleTogglePlaySong = (song: Song) => {
    if (playingSong?.id === song.id) {
      setIsPlaying(!isPlaying);
    } else {
      setPlayingSong(song);
      setIsPlaying(true);
    }
  };

  const handlePlayProject = (project: ProjectGroup) => {
    const playableSongs = project.isPreAdd
      ? project.songs.filter(s => s.status === 'Released')
      : project.songs;
    if (playableSongs.length > 0) {
      const first = isShuffle ? playableSongs[Math.floor(Math.random() * playableSongs.length)] : playableSongs[0];
      setPlayingSong(first);
      setIsPlaying(true);
    } else if (project.isPreAdd) {
      triggerToast(`Available ${formatReleaseDateLong(project.releaseDate)}`);
    }
  };

  // Match alternate editions of an album (Standard, Deluxe, Re-Up, Clean, Live, etc.)
  const normalizeAlbumBaseTitle = (rawTitle: string): string => {
    return rawTitle
      .toLowerCase()
      .replace(/\(.*?(deluxe|re-?up|expanded|complete|anniversary|bonus|clean|explicit|live|special|collector|encore|edition|version|remaster|instrumental|acoustic|sped up|slowed).*?\)/gi, '')
      .replace(/\[.*?(deluxe|re-?up|expanded|complete|anniversary|bonus|clean|explicit|live|special|edition|version).*?\]/gi, '')
      .replace(/\s*[-–—:]\s*(deluxe|re-?up|expanded|complete|anniversary|clean|explicit|live|special|encore|bonus track version|standard).*$/gi, '')
      .replace(/\b(deluxe edition|re-?up|expanded edition|clean version|live album|greatest hits)\b/gi, '')
      .replace(/^live\s+(from|at)\s+/gi, '')
      .replace(/[\s\-–—:·]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const getEditionLabel = (project: ProjectGroup): string => {
    const lower = project.title.toLowerCase();
    if (project.isPreAdd) return 'Coming Soon';
    if (project.releaseType === ReleaseType.DELUXE || lower.includes('deluxe')) return 'Deluxe';
    if (project.releaseType === ReleaseType.RE_UP || lower.includes('re-up') || lower.includes('reup')) return 'Re-Up';
    if (project.releaseType === ReleaseType.LIVE_ALBUM || lower.includes('live from') || lower.includes('live at') || lower.includes('(live)')) return 'Live';
    if (lower.includes('clean')) return 'Clean';
    if (lower.includes('expanded')) return 'Expanded';
    if (lower.includes('anniversary')) return 'Anniversary';
    if (lower.includes('acoustic')) return 'Acoustic';
    if (lower.includes('instrumental')) return 'Instrumental';
    if (lower.includes('complete')) return 'Complete';
    if (project.songs.some(s => s.isExplicit)) return 'Explicit';
    return 'Standard';
  };

  const getOtherVersions = (current: ProjectGroup): ProjectGroup[] => {
    const baseCurrent = normalizeAlbumBaseTitle(current.title);
    const currentTracks = new Set(current.songs.map(s => s.title.toLowerCase().trim()));
    const pool = [...projects, ...scheduledProjects];
    const currentIsSpecial =
      current.releaseType === ReleaseType.DELUXE ||
      current.releaseType === ReleaseType.RE_UP ||
      current.releaseType === ReleaseType.LIVE_ALBUM;

    return pool.filter(candidate => {
      if (candidate.id === current.id || candidate.title.toLowerCase() === current.title.toLowerCase()) return false;
      // Avoid matching single-track releases against multi-track albums as "other versions"
      if ((current.songs.length > 1) !== (candidate.songs.length > 1)) return false;

      const baseCandidate = normalizeAlbumBaseTitle(candidate.title);
      if (baseCurrent.length >= 2 && baseCurrent === baseCandidate) return true;

      const candidateIsSpecial =
        candidate.releaseType === ReleaseType.DELUXE ||
        candidate.releaseType === ReleaseType.RE_UP ||
        candidate.releaseType === ReleaseType.LIVE_ALBUM;

      if (
        (currentIsSpecial || candidateIsSpecial) &&
        baseCurrent.length >= 3 &&
        baseCandidate.length >= 3 &&
        (baseCandidate.includes(baseCurrent) || baseCurrent.includes(baseCandidate))
      ) {
        return true;
      }

      if (current.songs.length >= 2 && candidate.songs.length >= 2) {
        let overlap = 0;
        candidate.songs.forEach(s => {
          if (currentTracks.has(s.title.toLowerCase().trim())) overlap++;
        });
        const minLen = Math.min(current.songs.length, candidate.songs.length);
        if (overlap >= 2 && overlap / minLen >= 0.6) return true;
      }

      return false;
    });
  };

  // Editorial blurb generator
  const getProjectEditorialBlurb = (project: ProjectGroup) => {
    const customNote = project.songs.find(s => s.editorsNotes)?.editorsNotes;
    if (customNote) return customNote;

    const genre = project.songs[0]?.genre || artist.mainGenre || 'Pop';
    const standout = project.songs.slice(0, 2).map(s => `“${s.title}”`).join(' and ');

    return `With ${project.title}, ${artist.name} inaugurates a career-defining era of modern ${genre.toLowerCase()}. Anchored by bold melodic phrasing and pristine Spatial Audio engineering, standout moments like ${standout || 'its lead tracks'} demonstrate an artist operating at the absolute peak of their creative confidence. Available in high-definition Spatial Audio with Dolby Atmos and Apple Lossless.`;
  };

  const handleSaveEditorialNote = (projectId: string, noteText: string) => {
    if (!onUpdateArtist) return;
    const updatedSongs = (artist.songs || []).map(s => {
      const match = (s.projectTitle || s.title) === projectId;
      if (match) {
        return { ...s, editorsNotes: noteText };
      }
      return s;
    });
    onUpdateArtist({ ...artist, songs: updatedSongs });
    setShowEditorNotesModal(false);
    triggerToast("Apple Music Editors' Notes updated!");
  };

  // Format release date nicely: e.g. "Jun 6, 2025" or "June 6, 2025"
  const formatReleaseDateShort = (date?: { day: number; month: number; year: number }) => {
    if (!date) return '2025';
    const monthStr = MONTHS[date.month]?.substring(0, 3).toUpperCase() || 'JAN';
    return `${monthStr} ${date.day}, ${date.year}`;
  };

  const formatReleaseDateLong = (date?: { day: number; month: number; year: number }) => {
    if (!date) return 'June 6, 2025';
    const monthStr = MONTHS[date.month] || 'June';
    return `${monthStr} ${date.day}, ${date.year}`;
  };

  // Apple Music Charts are rendered by AppleMusicChartsApp (no city charts or stream counts)

  return (
    <div className="h-full w-full bg-[#000000] text-white flex flex-col font-sans select-none overflow-hidden relative">
      {/* Toast Notification */}
      {showToast && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-[300] px-4 py-2 rounded-full bg-white/90 text-black text-xs font-bold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-3">
          {showToast}
        </div>
      )}

      {/* Main Mobile Screen Frame */}
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-[#000000] flex flex-col relative overflow-hidden shadow-2xl border-x border-zinc-900/60">
        


        {/* ======================================================== */}
        {/* SUB-VIEW: ALBUM / SINGLE DETAIL PAGE (Images 1, 9, 10, 11, 13) */}
        {/* ======================================================== */}
        {viewingProject ? (() => {
          const appliedStyle = showReleaseEditor
            ? draftReleaseStyle
            : getSavedReleaseStyle(viewingProject);
          const activeTheme = appliedStyle.bgTint
            ? buildThemeFromHex(appliedStyle.bgTint)
            : autoCoverTheme;
          const activeFont =
            RELEASE_FONT_PRESETS.find((p) => p.id === (appliedStyle.fontPreset || 'clean')) ||
            RELEASE_FONT_PRESETS[0];
          const activeSubtitle =
            ARTIST_SUBTITLE_STYLES.find((p) => p.id === (appliedStyle.artistSubtitleStyle || 'clean')) ||
            ARTIST_SUBTITLE_STYLES[0];
          const titleScale = appliedStyle.titleScale ?? 1;
          const titleOffsetY = appliedStyle.titleOffsetY ?? 0;
          const logoScale = appliedStyle.logoScale ?? 1;
          const hasCustomLetterSpacing = typeof appliedStyle.letterSpacing === 'number';
          const textShadowEnabled = Boolean(appliedStyle.textShadow);
          const motionEnabled = Boolean(appliedStyle.motionEnabled);
          const motionUrl = appliedStyle.motionMediaUrl || null;
          const motionIsVideo = isVideoMotionMedia(motionUrl, appliedStyle.motionMediaType);
          const isSingleRelease =
            viewingProject.releaseType === ReleaseType.SINGLE ||
            viewingProject.songs.length === 1;
          const displayReleaseTitle =
            isSingleRelease && !appliedStyle.logoUrl && !viewingProject.title.endsWith(' - Single')
              ? `${viewingProject.title} - Single`
              : viewingProject.title;
          const projectIsExplicit = viewingProject.songs.some((s) => s.isExplicit);
          const isPinned = pinnedIds.has(getReleaseStyleKey(viewingProject));
          const otherVersions = getOtherVersions(viewingProject);
          const releaseTypeLabel =
            viewingProject.releaseType === ReleaseType.SINGLE
              ? 'SINGLE'
              : viewingProject.releaseType === ReleaseType.EP
              ? 'EP'
              : viewingProject.releaseType === ReleaseType.LIVE_ALBUM
              ? 'LIVE ALBUM'
              : viewingProject.releaseType === ReleaseType.COMPILATION
              ? 'COMPILATION'
              : 'ALBUM';
          const releaseGenre = (viewingProject.songs[0]?.genre || artist.mainGenre || 'POP').toUpperCase();
          const totalDurationLabel = formatTotalDuration(viewingProject.songs);
          const metaLine = `${releaseTypeLabel} · ${viewingProject.songs.length} ${viewingProject.songs.length === 1 ? 'SONG' : 'SONGS'} · ${totalDurationLabel} · ${releaseGenre}`;
          const titleColor = appliedStyle.titleColor || '#ffffff';
          const subtitleColor =
            appliedStyle.titleColor && appliedStyle.titleColor !== '#ffffff'
              ? appliedStyle.titleColor
              : activeTheme.textMuted;
          const appliedTitleShadow = textShadowEnabled
            ? '0 2px 16px rgba(0,0,0,0.88), 0 0 28px rgba(0,0,0,0.6), 0 0 12px rgba(255,255,255,0.22)'
            : '0 3px 14px rgba(0,0,0,0.38)';

          return (
          <div
            ref={albumScrollRef}
            className="flex-1 overflow-y-auto relative custom-scroll pb-36"
            style={{
              background: `linear-gradient(180deg, ${activeTheme.bg} 0%, ${activeTheme.bg} 42%, ${activeTheme.bgDeep} 100%)`,
            }}
          >
            {/* Floating Liquid Glass Top Controls */}
            <div className="sticky top-0 z-30 h-[56px] px-4 flex items-center justify-between pointer-events-none">
              <button
                onClick={() => {
                  setShowReleaseEditor(false);
                  setViewingProject(null);
                }}
                aria-label="Back"
                className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-all pointer-events-auto bg-white/[0.14] backdrop-blur-2xl border border-white/[0.2] shadow-[inset_0_1px_1px_rgba(255,255,255,0.24),0_4px_16px_rgba(0,0,0,0.3)]"
              >
                <ChevronLeft size={22} className="-ml-0.5 stroke-[2.4]" />
              </button>

              <button
                onClick={() => handleOpenReleaseEditor(viewingProject)}
                aria-label="Customize Release"
                className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-all pointer-events-auto bg-white/[0.14] backdrop-blur-2xl border border-white/[0.2] shadow-[inset_0_1px_1px_rgba(255,255,255,0.24),0_4px_16px_rgba(0,0,0,0.3)]"
              >
                <MoreHorizontal size={20} />
              </button>
            </div>

            {/* Full-Bleed Edge-to-Edge Hero Cover Melting into Theme Color */}
            <div className="relative -mt-[56px] w-full">
              <div className="relative w-full h-[380px] overflow-hidden">
                {motionIsVideo && motionUrl ? (
                  <video
                    src={motionUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <img
                    src={motionUrl || viewingProject.coverArt || POP_BASE_AVATAR}
                    alt={viewingProject.title}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover object-top ${motionEnabled ? 'am-motion-zoom' : ''}`}
                  />
                )}
                {/* Soft Top Vignette for Glass Controls */}
                <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/30 to-transparent pointer-events-none" />
                {/* Seamless Bottom Fade into Dominant Theme Color */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 44%, ${activeTheme.bg}85 72%, ${activeTheme.bg}e8 89%, ${activeTheme.bg} 100%)`,
                  }}
                />
                {(motionUrl || motionEnabled || viewingProject.songs.some((s) => s.appleMusicMotionCover)) && (
                  <span className="absolute top-[64px] left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[9px] font-bold text-white flex items-center gap-1">
                    <Sparkles size={10} style={{ color: activeTheme.accent }} /> Motion Art
                  </span>
                )}
              </div>

              {/* Centered Custom Release Title + Artist Subtitle + Glass Controls */}
              <div className="relative z-10 -mt-12 px-5 flex flex-col items-center text-center">
                <div
                  className="flex flex-col items-center transition-transform duration-150"
                  style={{ transform: `translateY(${titleOffsetY}px)` }}
                >
                  {viewingProject.isPreAdd && (
                    <p
                      className="text-[11px] font-bold uppercase tracking-[0.09em] mb-1.5"
                      style={{ color: activeTheme.accent }}
                    >
                      Coming {formatReleaseDateShort(viewingProject.releaseDate)}
                    </p>
                  )}

                  {appliedStyle.logoUrl ? (
                    <img
                      src={appliedStyle.logoUrl}
                      alt={viewingProject.title}
                      className="max-w-[82%] object-contain"
                      style={{
                        maxHeight: `${Math.round(74 * logoScale)}px`,
                        filter: textShadowEnabled
                          ? 'drop-shadow(0 4px 18px rgba(0,0,0,0.9)) drop-shadow(0 0 12px rgba(255,255,255,0.22))'
                          : 'drop-shadow(0 4px 18px rgba(0,0,0,0.45))',
                      }}
                    />
                  ) : (
                    <h1
                      className="max-w-full break-words flex items-center justify-center gap-1.5 flex-wrap"
                      style={{
                        fontFamily: activeFont.fontFamily,
                        fontWeight: activeFont.fontWeight,
                        letterSpacing: hasCustomLetterSpacing
                          ? `${appliedStyle.letterSpacing}em`
                          : activeFont.letterSpacing,
                        textTransform: activeFont.textTransform,
                        color: titleColor,
                        fontSize: `${Math.round(activeFont.baseSizePx * titleScale)}px`,
                        lineHeight: activeFont.lineHeight,
                        textShadow: appliedTitleShadow,
                      }}
                    >
                      <span>{displayReleaseTitle}</span>
                      {projectIsExplicit && !isSingleRelease && (
                        <Icons.Explicit size={13} className="inline-block opacity-75 shrink-0" />
                      )}
                    </h1>
                  )}

                  <button
                    type="button"
                    onClick={() => setViewingProject(null)}
                    className="mt-1.5 hover:opacity-80 active:opacity-65 transition-opacity"
                    style={{
                      fontFamily: activeSubtitle.fontFamily,
                      fontWeight: activeSubtitle.fontWeight,
                      letterSpacing: activeSubtitle.letterSpacing,
                      textTransform: activeSubtitle.textTransform,
                      fontStyle: activeSubtitle.fontStyle,
                      color: subtitleColor,
                      fontSize: `${activeSubtitle.fontSizePx}px`,
                      lineHeight: 1.15,
                      textShadow: textShadowEnabled ? '0 1px 12px rgba(0,0,0,0.85)' : undefined,
                    }}
                  >
                    {artist.name}
                  </button>
                </div>

                {/* Tinted Play Pill + 4 Circular Frosted-Glass Buttons */}
                {viewingProject.isPreAdd ? (() => {
                  const isPreAdded = preAddedIds.has(viewingProject.id);
                  const playablePreSingles = viewingProject.songs.filter((s) => s.status === 'Released');
                  return (
                    <div className="w-full flex items-center justify-center gap-2 mt-5">
                      {playablePreSingles.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handlePlayProject(viewingProject)}
                          className="h-[46px] px-6 rounded-full flex items-center justify-center gap-2 text-[15px] font-bold text-white border border-white/25 backdrop-blur-xl shadow-lg active:scale-95 transition-transform"
                          style={{ backgroundColor: activeTheme.accentSoft }}
                        >
                          <Play size={16} fill="currentColor" /> Play
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleTogglePreAdd(viewingProject)}
                        className="flex-1 max-w-[180px] h-[46px] rounded-full flex items-center justify-center gap-2 text-[14px] font-bold text-white border border-white/25 backdrop-blur-xl shadow-lg active:scale-95 transition-transform"
                        style={{
                          backgroundColor: isPreAdded ? 'rgba(255,255,255,0.14)' : activeTheme.accent,
                          color: isPreAdded ? '#ffffff' : '#121212',
                        }}
                      >
                        {isPreAdded ? (
                          <>
                            <Check size={16} strokeWidth={2.5} /> Pre-Added
                          </>
                        ) : (
                          <>
                            <Plus size={17} strokeWidth={2.5} /> Pre-Add
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePinProject(viewingProject)}
                        aria-label="Pin Release"
                        className="w-[46px] h-[46px] rounded-full flex items-center justify-center border border-white/20 backdrop-blur-xl bg-white/[0.1] active:scale-90 transition-transform shrink-0"
                        style={{ color: isPinned ? '#ffffff' : activeTheme.textMuted }}
                      >
                        <Pin size={18} fill={isPinned ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  );
                })() : (
                  <div className="w-full flex items-center justify-center gap-2.5 mt-5">
                    <button
                      type="button"
                      onClick={() => handlePlayProject(viewingProject)}
                      className="flex-1 max-w-[172px] h-[46px] rounded-full flex items-center justify-center gap-2 text-[15px] font-bold text-white border border-white/25 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_8px_22px_rgba(0,0,0,0.25)] active:scale-95 transition-transform"
                      style={{ backgroundColor: activeTheme.accentSoft }}
                    >
                      <Play size={16} fill="currentColor" /> Play
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsShuffle((prev) => !prev);
                        triggerToast(isShuffle ? 'Shuffle Off' : 'Shuffle On');
                      }}
                      aria-label="Shuffle"
                      className="w-[46px] h-[46px] rounded-full flex items-center justify-center border border-white/20 backdrop-blur-xl active:scale-90 transition-all shrink-0"
                      style={{
                        backgroundColor: isShuffle ? activeTheme.accentSoft : 'rgba(255,255,255,0.1)',
                        color: isShuffle ? '#ffffff' : activeTheme.textMuted,
                      }}
                    >
                      <Shuffle size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePinProject(viewingProject)}
                      aria-label={isPinned ? 'Unpin Release' : 'Pin Release'}
                      className="w-[46px] h-[46px] rounded-full flex items-center justify-center border border-white/20 backdrop-blur-xl active:scale-90 transition-all shrink-0"
                      style={{
                        backgroundColor: isPinned ? activeTheme.accentSoft : 'rgba(255,255,255,0.1)',
                        color: isPinned ? '#ffffff' : activeTheme.textMuted,
                      }}
                    >
                      <Pin size={18} fill={isPinned ? 'currentColor' : 'none'} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (otherVersions.length > 0 && otherVersionsRef.current) {
                          otherVersionsRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        } else {
                          triggerToast('No alternate editions yet');
                        }
                      }}
                      aria-label="Other Versions"
                      className="w-[46px] h-[46px] rounded-full flex items-center justify-center border border-white/20 backdrop-blur-xl bg-white/[0.1] active:scale-90 transition-transform shrink-0"
                      style={{ color: activeTheme.textMuted }}
                    >
                      <Layers size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingNotesText(getProjectEditorialBlurb(viewingProject));
                        setShowEditorNotesModal(true);
                      }}
                      aria-label="Release Notes"
                      className="w-[46px] h-[46px] rounded-full flex items-center justify-center border border-white/20 backdrop-blur-xl bg-white/[0.1] active:scale-90 transition-transform shrink-0"
                      style={{ color: activeTheme.textMuted }}
                    >
                      <BookOpen size={18} />
                    </button>
                  </div>
                )}

                {/* Centered Uppercase Metadata Line */}
                <p
                  className="mt-4 text-[11px] font-semibold uppercase tracking-[0.09em] tabular-nums"
                  style={{ color: `${activeTheme.textMuted}cc` }}
                >
                  {metaLine}
                </p>
              </div>
            </div>

            {/* Clean Color-Tinted Tracklist Rows */}
            <div className="px-5 pt-5 relative z-10">
              {viewingProject.songs.map((song, idx) => {
                const trackNum = song.trackNumber || idx + 1;
                const isCurrentlyPlaying = playingSong?.id === song.id && isPlaying;
                const isTrackUpcoming = Boolean(viewingProject.isPreAdd && song.status !== 'Released');
                const isSongLiked = likedSongIds.has(song.id);

                const ownNames = new Set(
                  [artist.name, ...(artist.groupMembers || []).map((m) => m.name)]
                    .filter(Boolean)
                    .map((n) => n.trim().toLowerCase())
                );
                const realFeatures = (song.featuredArtists || []).filter(
                  (f) => f && !ownNames.has(f.trim().toLowerCase())
                );
                const otherPrimary =
                  song.isPlayerFeature &&
                  song.primaryArtist &&
                  !ownNames.has(song.primaryArtist.trim().toLowerCase())
                    ? song.primaryArtist.trim()
                    : '';
                const subtitle =
                  realFeatures.length > 0
                    ? `feat. ${realFeatures.join(', ')}`
                    : otherPrimary || (!isSingleRelease ? '' : '');

                return (
                  <div
                    key={song.id}
                    onClick={() => {
                      if (isTrackUpcoming) {
                        triggerToast(`Available ${formatReleaseDateLong(song.releaseDate || viewingProject.releaseDate)}`);
                        return;
                      }
                      handleTogglePlaySong(song);
                    }}
                    className={`py-3 flex items-center justify-between gap-2 transition-colors ${
                      idx === 0 ? '' : 'border-t border-white/[0.06]'
                    } ${isTrackUpcoming ? 'opacity-45 cursor-default' : 'active:bg-white/[0.04] cursor-pointer'}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      {/* Track Number / Animated Equalizer Bars */}
                      <div className="w-6 flex items-center justify-center shrink-0">
                        {isCurrentlyPlaying ? (
                          <div className="flex items-end gap-[2px] h-3.5" aria-label="Playing">
                            <span className="w-[2.5px] h-2 rounded-full animate-pulse" style={{ backgroundColor: activeTheme.accent }} />
                            <span className="w-[2.5px] h-3.5 rounded-full animate-pulse" style={{ backgroundColor: activeTheme.accent, animationDelay: '120ms' }} />
                            <span className="w-[2.5px] h-2.5 rounded-full animate-pulse" style={{ backgroundColor: activeTheme.accent, animationDelay: '240ms' }} />
                            <span className="w-[2.5px] h-1.5 rounded-full animate-pulse" style={{ backgroundColor: activeTheme.accent, animationDelay: '80ms' }} />
                          </div>
                        ) : !isSingleRelease ? (
                          <span
                            className="text-[14px] font-medium tabular-nums"
                            style={{ color: `${activeTheme.textMuted}aa` }}
                          >
                            {trackNum}
                          </span>
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4
                          className="text-[15px] font-semibold truncate flex items-center gap-1.5 leading-snug"
                          style={{
                            color: isCurrentlyPlaying
                              ? '#ffffff'
                              : isTrackUpcoming
                              ? 'rgba(255,255,255,0.5)'
                              : activeTheme.textMuted,
                          }}
                        >
                          <span className="truncate">{song.title}</span>
                          {song.isExplicit && (
                            <Icons.Explicit size={12} className="opacity-65 shrink-0" />
                          )}
                        </h4>
                        {subtitle && (
                          <p
                            className="text-[12px] truncate leading-tight mt-0.5"
                            style={{ color: `${activeTheme.textMuted}99` }}
                          >
                            {subtitle}
                          </p>
                        )}
                      </div>
                    </div>

                    {!isTrackUpcoming && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleLikeSong(song);
                          }}
                          aria-label={isSongLiked ? 'Remove Favorite' : 'Favorite Song'}
                          className="p-1.5 active:scale-90 transition-transform"
                        >
                          <Heart
                            size={15}
                            fill={isSongLiked ? activeTheme.accent : 'none'}
                            style={{ color: isSongLiked ? activeTheme.accent : `${activeTheme.textMuted}99` }}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenReleaseEditor(viewingProject);
                          }}
                          aria-label="Track Options"
                          className="p-1.5 active:scale-90 transition-transform"
                          style={{ color: `${activeTheme.textMuted}cc` }}
                        >
                          <MoreHorizontal size={17} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Release Date & Label Footer */}
            <div className="px-5 pt-7 pb-3 space-y-1 relative z-10">
              <p
                className="text-[14px] font-bold"
                style={{ color: activeTheme.textMuted }}
              >
                {viewingProject.isPreAdd
                  ? `Expected ${formatReleaseDateLong(viewingProject.releaseDate)}`
                  : formatReleaseDateLong(viewingProject.releaseDate)}
              </p>
              <p
                className="text-[12px] leading-relaxed"
                style={{ color: `${activeTheme.textMuted}88` }}
              >
                ℗ {viewingProject.releaseDate?.year || artist.currentYear} {artist.recordLabel || `${artist.name}`}, under exclusive license to Apple Music.
              </p>
            </div>

            {/* Other Versions (Alternate Editions) */}
            {otherVersions.length > 0 && (
              <div ref={otherVersionsRef} className="px-5 pt-6 space-y-3 relative z-10">
                <h3 className="text-[17px] font-bold text-white tracking-tight">Other Versions</h3>
                <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                  {otherVersions.map((ver) => {
                    const verExplicit = ver.songs.some((s) => s.isExplicit);
                    const editionLabel = getEditionLabel(ver);
                    return (
                      <div
                        key={ver.id}
                        onClick={() => openProjectPage(ver)}
                        className="w-36 shrink-0 space-y-1.5 cursor-pointer group"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden bg-black/30 border border-white/10 group-active:scale-95 transition-transform">
                          <img
                            src={ver.coverArt || POP_BASE_AVATAR}
                            alt={ver.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="text-xs font-bold text-white truncate flex items-center gap-1">
                          <span className="truncate">{ver.title}</span>
                          {verExplicit && <Icons.Explicit size={9} className="opacity-65 shrink-0" />}
                        </p>
                        <p className="text-[11px] font-medium truncate" style={{ color: `${activeTheme.textMuted}aa` }}>
                          {editionLabel} · {ver.releaseDate?.year || artist.currentYear}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Music Videos inside Release */}
            {musicVideos.length > 0 && (
              <div className="px-5 pt-6 space-y-3 relative z-10">
                <h3 className="text-[17px] font-bold text-white tracking-tight">Music Videos</h3>
                <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                  {musicVideos.slice(0, 3).map((mv) => (
                    <div key={mv.id} className="w-56 shrink-0 space-y-1.5 cursor-pointer">
                      <div className="aspect-video rounded-xl overflow-hidden bg-black/30 border border-white/10 relative">
                        <img src={mv.thumbnail || POP_BASE_AVATAR} alt={mv.title} className="w-full h-full object-cover" />
                      </div>
                      <p className="text-xs font-bold text-white truncate">{mv.title}</p>
                      <p className="text-[11px]" style={{ color: `${activeTheme.textMuted}aa` }}>{artist.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* More By Artist */}
            {projects.length > 1 && (
              <div className="px-5 pt-6 pb-4 space-y-3 relative z-10">
                <h3 className="text-[17px] font-bold text-white tracking-tight">More By {artist.name}</h3>
                <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                  {projects.filter((p) => p.id !== viewingProject.id).slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => openProjectPage(item)}
                      className="w-36 shrink-0 space-y-1.5 cursor-pointer"
                    >
                      <div className="aspect-square rounded-xl overflow-hidden bg-black/30 border border-white/10">
                        <img src={item.coverArt || POP_BASE_AVATAR} alt={item.title} className="w-full h-full object-cover" />
                      </div>
                      <p className="text-xs font-bold text-white truncate">{item.title}</p>
                      <p className="text-[11px]" style={{ color: `${activeTheme.textMuted}aa` }}>{item.releaseDate?.year || artist.currentYear}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          );
        })() : activeTab === 'charts' ? (
          <div className="flex-1 overflow-hidden pb-16">
            <AppleMusicChartsApp artist={artist} onBack={() => setActiveTab('listenNow')} />
          </div>
        ) : (() => {
          /* ======================================================== */
          /* MAIN ARTIST PAGE (Exact Real iOS Apple Music Layout) */
          /* ======================================================== */
          const stickyOpacity = Math.min(1, Math.max(0, (artistScrollY - 310) / 80));
          const latestMonthAbbr = latestRelease?.releaseDate
            ? `${(MONTHS[latestRelease.releaseDate.month] || 'Jan').slice(0, 3)}. ${latestRelease.releaseDate.day}`
            : `Oct. ${artist.currentDay || 1}`;
          const secondProject = projects[1] || latestRelease;
          const secondMonthAbbr = secondProject?.releaseDate
            ? `${(MONTHS[secondProject.releaseDate.month] || 'Aug').slice(0, 3)}. ${secondProject.releaseDate.day}`
            : `Aug. 23`;

          return (
          <div className="flex-1 relative overflow-hidden flex flex-col bg-[#000000]">
            {/* Sticky Scrolling Artist Header with Liquid Glass Circles */}
            <div className="absolute top-0 left-0 right-0 z-30 h-[56px] px-4 flex items-center justify-between gap-2 pointer-events-none">
              {/* Blurred Dark Background Fades In on Scroll */}
              <div
                style={{ opacity: stickyOpacity }}
                className="absolute inset-0 bg-black/75 backdrop-blur-2xl border-b border-white/[0.08] transition-opacity duration-75"
              />

              {/* Left Liquid Glass Back Button */}
              <button
                onClick={onBack}
                aria-label="Back"
                className="relative z-10 w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-all pointer-events-auto bg-white/[0.12] backdrop-blur-2xl border border-white/[0.18] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_4px_16px_rgba(0,0,0,0.4)]"
              >
                <ChevronLeft size={22} className="-ml-0.5 stroke-[2.4]" />
              </button>

              {/* Center Fading Artist Name */}
              <div
                style={{
                  opacity: stickyOpacity,
                  transform: `translateY(${(1 - stickyOpacity) * 6}px)`,
                }}
                className="relative z-10 flex-1 min-w-0 text-center transition-opacity duration-75"
              >
                <span className="text-[15px] font-semibold text-white tracking-[-0.01em] truncate block">
                  {artist.name}
                </span>
              </div>

              {/* Right Controls: Play (on scroll), Favorite Star (on scroll), Liquid Glass More */}
              <div className="relative z-10 flex items-center gap-2 shrink-0 pointer-events-auto">
                <button
                  onClick={() => {
                    if (topSongs.length > 0) handleTogglePlaySong(topSongs[0]);
                    else triggerToast('No released tracks yet');
                  }}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  style={{
                    opacity: stickyOpacity,
                    pointerEvents: stickyOpacity > 0.35 ? 'auto' : 'none',
                    transform: `scale(${0.85 + stickyOpacity * 0.15})`,
                  }}
                  className="w-8 h-8 rounded-full bg-[#fa233b] hover:bg-[#ff334b] flex items-center justify-center text-white shadow active:scale-90 transition-all"
                >
                  {isPlaying ? (
                    <Pause size={13} fill="currentColor" />
                  ) : (
                    <Play size={13} fill="currentColor" className="ml-0.5" />
                  )}
                </button>

                <button
                  onClick={handleToggleFavorite}
                  aria-label={isFavorite ? 'Remove Favorite' : 'Favorite Artist'}
                  style={{
                    opacity: stickyOpacity,
                    pointerEvents: stickyOpacity > 0.35 ? 'auto' : 'none',
                    transform: `scale(${0.85 + stickyOpacity * 0.15})`,
                  }}
                  className="w-8 h-8 rounded-full bg-white/[0.12] backdrop-blur-2xl border border-white/[0.18] flex items-center justify-center active:scale-90 transition-all"
                >
                  <Star
                    size={15}
                    fill={isFavorite ? '#fa233b' : 'none'}
                    className={isFavorite ? 'text-[#fa233b]' : 'text-white'}
                  />
                </button>

                <button
                  onClick={() => setShowActionSheet(true)}
                  aria-label="More Options"
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white active:scale-90 transition-all bg-white/[0.12] backdrop-blur-2xl border border-white/[0.18] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),0_4px_16px_rgba(0,0,0,0.4)]"
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>
            </div>

            <div
              onScroll={(e) => setArtistScrollY(e.currentTarget.scrollTop)}
              className="flex-1 overflow-y-auto custom-scroll pb-36 relative bg-[#000000]"
            >
              {/* Full-Bleed Hero Banner (supports Live Motion slow-zoom & GIF/Video) */}
              <div className="relative w-full aspect-square overflow-hidden bg-[#000000]">
                {(() => {
                  const profileMotionUrl = artist.appleMusicProfileMotionUrl || null;
                  const profileMotionEnabled = Boolean(artist.appleMusicProfileMotionEnabled);
                  const profileMotionIsVideo = isVideoMotionMedia(
                    profileMotionUrl,
                    artist.appleMusicProfileMotionType
                  );
                  const parallaxStyle = {
                    transform: `translateY(${Math.min(artistScrollY * 0.32, 110)}px) scale(${1.02 + Math.max(0, 60 - artistScrollY) * 0.0004})`,
                  };
                  if (profileMotionIsVideo && profileMotionUrl) {
                    return (
                      <video
                        src={profileMotionUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        style={parallaxStyle}
                        className="w-full h-full object-cover object-top transition-transform duration-75"
                      />
                    );
                  }
                  return (
                    <img
                      src={profileMotionUrl || artist.profilePic || artist.headerPic || POP_BASE_AVATAR}
                      alt={artist.name}
                      referrerPolicy="no-referrer"
                      style={profileMotionEnabled ? undefined : parallaxStyle}
                      className={`w-full h-full object-cover object-top transition-transform duration-75 ${
                        profileMotionEnabled ? 'am-motion-zoom' : hasMotionHero ? 'animate-pulse-slow' : ''
                      }`}
                    />
                  );
                })()}

                {/* Smooth Bottom Scrim for Artist Name & Play Circle */}
                <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />

                {/* Bottom Left Artist Name + Bottom Right Pink-Red Circular Play Button */}
                <div className="absolute bottom-4 left-4 right-4 z-20 flex items-end justify-between gap-3">
                  <h1 className="text-[34px] font-black font-[family-name:-apple-system,BlinkMacSystemFont,'SF_Pro_Display',system-ui,sans-serif] [-webkit-text-stroke:0.35px_currentColor] text-white tracking-[-0.03em] leading-[1.05] drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)] truncate">
                    {artist.name}
                  </h1>

                  <button
                    onClick={() => {
                      if (topSongs.length > 0) handleTogglePlaySong(topSongs[0]);
                      else triggerToast('No released tracks yet');
                    }}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-11 h-11 rounded-full bg-[#fa233b] hover:bg-[#ff334b] flex items-center justify-center text-white shadow-lg shrink-0 active:scale-95 transition-transform"
                  >
                    {isPlaying ? (
                      <Pause size={18} fill="currentColor" />
                    ) : (
                      <Play size={18} fill="currentColor" className="ml-0.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Content Body Below Hero Banner */}
              <div className="px-4 pt-5 space-y-7 bg-[#000000]">

                {/* Pre-Add / Coming Soon Cards (Scheduled Albums, EPs & Singles) */}
                {scheduledProjects.length > 0 && (
                  <div className="space-y-3">
                    {scheduledProjects.map(pre => {
                      const isPreAdded = preAddedIds.has(pre.id);
                      const preExplicit = pre.songs.some(s => s.isExplicit);
                      const totalTracks = pre.songs.length;
                      const preSuffix =
                        pre.releaseType === ReleaseType.SINGLE
                          ? ' - Single'
                          : pre.releaseType === ReleaseType.EP
                          ? ' - EP'
                          : '';
                      const displayTitle =
                        preSuffix && !pre.title.endsWith(preSuffix)
                          ? `${pre.title}${preSuffix}`
                          : pre.title;
                      return (
                        <div
                          key={pre.id}
                          onClick={() => openProjectPage(pre)}
                          className="flex items-center gap-3.5 cursor-pointer active:opacity-85 transition-opacity"
                        >
                          <div className="w-[100px] h-[100px] rounded-[10px] overflow-hidden shrink-0 bg-zinc-900">
                            <img
                              src={pre.coverArt || POP_BASE_AVATAR}
                              alt={pre.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-[11px] font-semibold text-[#fa233b] uppercase tracking-[0.04em]">
                              Coming {formatReleaseDateShort(pre.releaseDate)}
                            </p>
                            <h3
                              className={`font-bold text-white leading-tight whitespace-nowrap truncate ${
                                displayTitle.length > 30
                                  ? 'text-[12px]'
                                  : displayTitle.length > 22
                                  ? 'text-[13.5px]'
                                  : 'text-[16px]'
                              }`}
                            >
                              {displayTitle}
                              {preExplicit && (
                                <Icons.Explicit size={12} className="inline-block ml-1.5 -mt-0.5 text-[#8e8e93] align-middle" />
                              )}
                            </h3>
                            <p className="text-[13px] font-normal text-[#8e8e93]">
                              {totalTracks} {totalTracks === 1 ? 'song' : 'songs'}
                            </p>
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTogglePreAdd(pre);
                                }}
                                className={`px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition-all ${
                                  isPreAdded
                                    ? 'bg-white/15 text-white'
                                    : 'bg-[#fa233b] hover:bg-[#ff334b] text-white'
                                }`}
                              >
                                {isPreAdded ? (
                                  <>
                                    <Check size={12} strokeWidth={2.5} /> Pre-Added
                                  </>
                                ) : (
                                  <>
                                    <Plus size={12} strokeWidth={2.5} /> Pre-Add
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Latest Release Row (Exact Screenshot Match: No Heading, No Chevron) */}
                {latestRelease && (() => {
                  const latestExplicit = latestRelease.songs.some(s => s.isExplicit);
                  const songCount = latestRelease.songs.length;
                  const latestSuffix =
                    latestRelease.releaseType === ReleaseType.SINGLE
                      ? ' - Single'
                      : latestRelease.releaseType === ReleaseType.EP
                      ? ' - EP'
                      : '';
                  const latestDisplayTitle =
                    latestSuffix && !latestRelease.title.endsWith(latestSuffix)
                      ? `${latestRelease.title}${latestSuffix}`
                      : latestRelease.title;
                  return (
                    <div
                      onClick={() => openProjectPage(latestRelease)}
                      className="flex items-center gap-3.5 cursor-pointer active:opacity-80 transition-opacity"
                    >
                      <div className="w-[100px] h-[100px] rounded-[10px] overflow-hidden shrink-0 bg-zinc-900">
                        <img
                          src={latestRelease.coverArt || POP_BASE_AVATAR}
                          alt={latestRelease.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[#8e8e93] uppercase tracking-[0.04em]">
                          {formatReleaseDateShort(latestRelease.releaseDate)}
                        </p>
                        <h3
                          className={`font-bold text-white leading-[1.2] tracking-[-0.015em] mt-0.5 whitespace-nowrap truncate ${
                            latestDisplayTitle.length > 30
                              ? 'text-[12px]'
                              : latestDisplayTitle.length > 22
                              ? 'text-[13.5px]'
                              : 'text-[16px]'
                          }`}
                        >
                          {latestDisplayTitle}
                          {latestExplicit && (
                            <Icons.Explicit size={12} className="inline-block ml-1.5 -mt-0.5 text-[#8e8e93] align-middle" />
                          )}
                        </h3>
                        <p className="text-[13px] font-normal text-[#8e8e93] mt-0.5">
                          {songCount} {songCount === 1 ? 'song' : 'songs'}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* 1. Top Songs > (4-track columns, indented dividers, ••• only) */}
                <div className="space-y-2">
                  <h2 className="text-[20px] font-bold text-white tracking-[-0.02em] flex items-center gap-0.5 cursor-pointer">
                    <span>Top Songs</span>
                    <ChevronRight size={19} className="text-[#8e8e93] stroke-[2.5] mt-0.5" />
                  </h2>

                  {topSongs.length === 0 ? (
                    <p className="text-xs text-[#8e8e93] py-2">No released songs yet.</p>
                  ) : (
                    <div className="flex gap-3.5 overflow-x-auto custom-scroll pb-1 -mx-4 px-4 snap-x snap-mandatory">
                      {topSongColumns.map((colSongs, colIdx) => (
                        <div
                          key={colIdx}
                          className="w-[87%] max-w-[355px] shrink-0 snap-start flex flex-col"
                        >
                          {colSongs.map((song, rowIdx) => {
                            const isCurrentlyPlaying = playingSong?.id === song.id && isPlaying;
                            const isSingle = song.releaseType === ReleaseType.SINGLE;
                            const isEP = song.releaseType === ReleaseType.EP;
                            const rawProject = (song.projectTitle || '').trim();
                            const projectSubtitle = rawProject && announcedProjectTitles.has(rawProject.toLowerCase())
                              ? rawProject
                              : (isSingle || song.wasSingle || song.releaseType === ReleaseType.ALBUM_SINGLE)
                              ? `${song.title} - Single`
                              : isEP
                              ? `${song.title} - EP`
                              : song.title;
                            const year = song.releaseDate?.year || artist.currentYear;
                            const isLastRow = rowIdx === colSongs.length - 1;

                            return (
                              <div
                                key={song.id}
                                onClick={() => handleTogglePlaySong(song)}
                                className="flex items-center gap-3 active:bg-white/5 transition-colors cursor-pointer"
                              >
                                <img
                                  src={song.coverArt || song.originalCoverArt || POP_BASE_AVATAR}
                                  alt={song.title}
                                  referrerPolicy="no-referrer"
                                  className="w-[48px] h-[48px] rounded-[7px] object-cover shrink-0 my-1.5"
                                />
                                <div className={`min-w-0 flex-1 flex items-center justify-between gap-2 py-2.5 ${isLastRow ? '' : 'border-b border-white/[0.1]'}`}>
                                  <div className="min-w-0 flex-1">
                                    <h4 className={`text-[15px] font-normal truncate flex items-center gap-1.5 leading-snug ${
                                      isCurrentlyPlaying ? 'text-[#fa233b]' : 'text-white'
                                    }`}>
                                      <span className="truncate">{song.title}</span>
                                      {song.isExplicit && <Icons.Explicit size={11} className="text-[#8e8e93] shrink-0" />}
                                    </h4>
                                    <p className="text-[13px] text-[#8e8e93] font-normal truncate leading-snug">
                                      {projectSubtitle} · {year}
                                    </p>
                                  </div>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setShowActionSheet(true);
                                    }}
                                    aria-label="More options"
                                    className="w-8 h-8 flex items-center justify-center text-white hover:opacity-75 active:scale-90 shrink-0"
                                  >
                                    <MoreHorizontal size={18} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Essential Albums (Large Hero Square Card, 1-line blurb, No Badge, No Chevron) */}
                {essentialAlbums.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em]">Essential Albums</h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4 snap-x snap-mandatory">
                      {essentialAlbums.map((album) => {
                        const isExp = album.songs.some(s => s.isExplicit);
                        const blurb = getProjectEditorialBlurb(album);
                        return (
                          <div
                            key={`ess-${album.id}`}
                            onClick={() => openProjectPage(album)}
                            className="w-[84%] max-w-[332px] shrink-0 snap-start space-y-2 cursor-pointer active:opacity-85 transition-opacity"
                          >
                            <div className="aspect-square rounded-[12px] overflow-hidden bg-zinc-900">
                              <img
                                src={album.coverArt || POP_BASE_AVATAR}
                                alt={album.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-[15px] font-semibold text-white truncate flex items-center gap-1.5">
                                <span className="truncate">{album.title}</span>
                                {isExp && <Icons.Explicit size={11} className="text-[#8e8e93] shrink-0" />}
                              </p>
                              <p className="text-[13.5px] font-normal text-[#8e8e93] truncate">
                                {blurb}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Albums > (2-up + peek, square art, Title + Year only) */}
                {albums.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em] flex items-center gap-0.5">
                      <span>Albums</span>
                      <ChevronRight size={19} className="text-[#8e8e93] stroke-[2.5] mt-0.5" />
                    </h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                      {albums.map((album) => {
                        const isExp = album.songs.some(s => s.isExplicit);
                        return (
                          <div
                            key={album.id}
                            onClick={() => openProjectPage(album)}
                            className="w-[43%] max-w-[172px] shrink-0 space-y-1.5 cursor-pointer active:opacity-80 transition-opacity"
                          >
                            <div className="aspect-square rounded-[10px] overflow-hidden bg-zinc-900">
                              <img
                                src={album.coverArt || POP_BASE_AVATAR}
                                alt={album.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="text-[13.5px] font-medium text-white truncate flex items-center gap-1">
                                <span className="truncate">{album.title}</span>
                                {isExp && <Icons.Explicit size={10} className="text-[#8e8e93] shrink-0" />}
                              </p>
                              <p className="text-[12.5px] font-normal text-[#8e8e93]">
                                {album.releaseDate?.year || artist.currentYear}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 4. Music Videos > (2-up + peek, 16:9 clean thumbnail NO overlay, Title + Year only) */}
                {musicVideos.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em] flex items-center gap-0.5">
                      <span>Music Videos</span>
                      <ChevronRight size={19} className="text-[#8e8e93] stroke-[2.5] mt-0.5" />
                    </h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                      {musicVideos.map((mv) => (
                        <div
                          key={mv.id}
                          onClick={() => {
                            const linkedSong = releasedSongs.find(s => s.title.toLowerCase() === mv.title.toLowerCase()) || topSongs[0];
                            if (linkedSong) handleTogglePlaySong(linkedSong);
                            triggerToast(`Playing Video: ${mv.title}`);
                          }}
                          className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-80 transition-opacity"
                        >
                          <div className="aspect-video rounded-[9px] overflow-hidden bg-zinc-900">
                            <img
                              src={mv.thumbnail || POP_BASE_AVATAR}
                              alt={mv.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="text-[13px] font-medium text-white truncate">{mv.title}</p>
                            <p className="text-[12px] font-normal text-[#8e8e93]">{artist.currentYear}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Artist Playlists > (Matte Warm Peach Editorial Cards matching real Apple Music) */}
                <div className="space-y-2.5">
                  <h2 className="text-[20px] font-bold text-white tracking-[-0.02em] flex items-center gap-0.5">
                    <span>Artist Playlists</span>
                    <ChevronRight size={19} className="text-[#8e8e93] stroke-[2.5] mt-0.5" />
                  </h2>
                  <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                    {/* Essentials Card */}
                    <div
                      onClick={() => setActivePlaylistModal({
                        id: 'essentials',
                        title: `${artist.name} Essentials`,
                        subtitle: `Apple Music ${artist.mainGenre}`,
                        description: `The defining hits, signature vocal moments, and chart-topping singles from ${artist.name}'s discography.`,
                        gradientClass: 'from-[#e5bfa6] to-[#cfa488]',
                        coverArt: artist.profilePic || POP_BASE_AVATAR,
                        songs: topSongs.slice(0, 12)
                      })}
                      className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-85 transition-opacity"
                    >
                      <div className="aspect-square rounded-[11px] overflow-hidden bg-[#e5bfa6] flex flex-col">
                        <div className="px-2.5 pt-2 pb-1.5 flex flex-col">
                          <span className="self-end text-[9px] font-bold text-black/90 tracking-tight leading-none">music</span>
                          <span className="text-[16px] font-bold text-black tracking-[-0.02em] leading-none mt-1">Essentials</span>
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <img
                            src={artist.profilePic || POP_BASE_AVATAR}
                            alt={`${artist.name} Essentials`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-white truncate">{artist.name} Essentials</p>
                        <p className="text-[12px] font-normal text-[#8e8e93] truncate">Apple Music {artist.mainGenre}</p>
                      </div>
                    </div>

                    {/* Video Essentials Card (Inset 16:9 thumbnail) */}
                    <div
                      onClick={() => setActivePlaylistModal({
                        id: 'video_essentials',
                        title: `${artist.name} Video Essentials`,
                        subtitle: `Apple Music ${artist.mainGenre}`,
                        description: `Signature music videos and visual moments defining ${artist.name}'s career.`,
                        gradientClass: 'from-[#e5bfa6] to-[#d6ab8f]',
                        coverArt: musicVideos[0]?.thumbnail || artist.profilePic || POP_BASE_AVATAR,
                        songs: topSongs.slice(0, 8)
                      })}
                      className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-85 transition-opacity"
                    >
                      <div className="aspect-square rounded-[11px] overflow-hidden bg-[#e5bfa6] p-2.5 flex flex-col justify-between">
                        <div className="flex flex-col">
                          <span className="self-end text-[9px] font-bold text-black/90 tracking-tight leading-none">music</span>
                          <span className="text-[15px] font-medium text-black tracking-[-0.02em] leading-tight mt-2 truncate">Video Essentials</span>
                        </div>
                        <div className="w-full aspect-video rounded-[7px] overflow-hidden bg-zinc-900">
                          <img
                            src={musicVideos[0]?.thumbnail || artist.profilePic || POP_BASE_AVATAR}
                            alt={`${artist.name} Video Essentials`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-white truncate">{artist.name} Video Essentials</p>
                        <p className="text-[12px] font-normal text-[#8e8e93] truncate">Apple Music {artist.mainGenre}</p>
                      </div>
                    </div>

                    {/* Set List Card */}
                    <div
                      onClick={() => {
                        const nextShow = activeTour?.shows?.find(sh => sh.status === 'Upcoming') || activeTour?.shows?.[0];
                        setActivePlaylistModal({
                          id: 'setlist',
                          title: `${artist.name} Set List`,
                          subtitle: activeTour ? `${activeTour.name}` : `Apple Music ${artist.mainGenre}`,
                          description: activeTour
                            ? `Catch every track from ${artist.name}'s ${activeTour.name}${nextShow ? `, including upcoming stops like ${nextShow.city}` : ''}.`
                            : `Live stage staples and arena fan favorites curated for ${artist.name}'s concert performances.`,
                          gradientClass: 'from-[#e5bfa6] to-[#c79d82]',
                          coverArt: artist.headerPic || artist.profilePic || POP_BASE_AVATAR,
                          songs: setListSongs,
                          tourInfo: nextShow ? `${nextShow.venueName} · ${nextShow.city}` : activeTour?.name
                        });
                      }}
                      className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-85 transition-opacity"
                    >
                      <div className="aspect-square rounded-[11px] overflow-hidden bg-[#d8b49d] flex flex-col">
                        <div className="px-2.5 pt-2 pb-1.5 flex flex-col">
                          <span className="self-end text-[9px] font-bold text-black/90 tracking-tight leading-none">music</span>
                          <span className="text-[16px] font-bold text-black tracking-[-0.02em] leading-none mt-1">Set List</span>
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <img
                            src={artist.headerPic || artist.profilePic || POP_BASE_AVATAR}
                            alt={`${artist.name} Set List`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-white truncate">{artist.name} Set List</p>
                        <p className="text-[12px] font-normal text-[#8e8e93] truncate">
                          {activeTour ? activeTour.name : `Apple Music ${artist.mainGenre}`}
                        </p>
                      </div>
                    </div>

                    {/* Deep Cuts Card */}
                    <div
                      onClick={() => setActivePlaylistModal({
                        id: 'deep_cuts',
                        title: `${artist.name}: Deep Cuts`,
                        subtitle: `Apple Music ${artist.mainGenre}`,
                        description: `Standout album tracks and fan-favorite deep cuts spanning ${artist.name}'s evolution.`,
                        gradientClass: 'from-[#d7c0b3] to-[#b59d90]',
                        coverArt: artist.profilePic || POP_BASE_AVATAR,
                        songs: [...releasedSongs].slice(0, 10)
                      })}
                      className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-85 transition-opacity"
                    >
                      <div className="aspect-square rounded-[11px] overflow-hidden bg-[#d5c1b5] flex flex-col">
                        <div className="px-2.5 pt-2 pb-1.5 flex flex-col">
                          <span className="self-end text-[9px] font-bold text-black/90 tracking-tight leading-none">music</span>
                          <span className="text-[16px] font-bold text-black tracking-[-0.02em] leading-none mt-1">Deep Cuts</span>
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <img
                            src={artist.profilePic || POP_BASE_AVATAR}
                            alt={`${artist.name}: Deep Cuts`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top grayscale contrast-125"
                          />
                        </div>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-white truncate">{artist.name}: Deep Cuts</p>
                        <p className="text-[12px] font-normal text-[#8e8e93] truncate">Apple Music {artist.mainGenre}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 6. Singles & EPs > */}
                {singlesAndEPs.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em] flex items-center gap-0.5">
                      <span>Singles & EPs</span>
                      <ChevronRight size={19} className="text-[#8e8e93] stroke-[2.5] mt-0.5" />
                    </h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                      {singlesAndEPs.map((single) => {
                        const isExp = single.songs.some(s => s.isExplicit);
                        const suffix = single.releaseType === ReleaseType.EP ? 'EP' : 'Single';
                        return (
                          <div
                            key={single.id}
                            onClick={() => openProjectPage(single)}
                            className="w-[43%] max-w-[172px] shrink-0 space-y-1.5 cursor-pointer active:opacity-80 transition-opacity"
                          >
                            <div className="aspect-square rounded-[10px] overflow-hidden bg-zinc-900">
                              <img
                                src={single.coverArt || POP_BASE_AVATAR}
                                alt={single.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="text-[13.5px] font-medium text-white truncate flex items-center gap-1">
                                <span className="truncate">{single.title} - {suffix}</span>
                                {isExp && <Icons.Explicit size={10} className="text-[#8e8e93] shrink-0" />}
                              </p>
                              <p className="text-[12.5px] font-normal text-[#8e8e93]">
                                {single.releaseDate?.year || artist.currentYear}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 7. Live Albums (No Chevron, Year only) */}
                {liveAlbums.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em]">Live Albums</h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                      {liveAlbums.map((live) => (
                        <div
                          key={live.id}
                          onClick={() => openProjectPage(live)}
                          className="w-[43%] max-w-[172px] shrink-0 space-y-1.5 cursor-pointer active:opacity-80 transition-opacity"
                        >
                          <div className="aspect-square rounded-[10px] overflow-hidden bg-zinc-900">
                            <img
                              src={live.coverArt || POP_BASE_AVATAR}
                              alt={live.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="text-[13.5px] font-medium text-white truncate">{live.title}</p>
                            <p className="text-[12.5px] font-normal text-[#8e8e93]">
                              {live.releaseDate?.year || artist.currentYear}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 8. Compilations (No Chevron, Year only) */}
                {compilations.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em]">Compilations</h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                      {compilations.map((comp) => (
                        <div
                          key={comp.id}
                          onClick={() => openProjectPage(comp)}
                          className="w-[43%] max-w-[172px] shrink-0 space-y-1.5 cursor-pointer active:opacity-80 transition-opacity"
                        >
                          <div className="aspect-square rounded-[10px] overflow-hidden bg-zinc-900">
                            <img
                              src={comp.coverArt || POP_BASE_AVATAR}
                              alt={comp.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="text-[13.5px] font-medium text-white truncate">{comp.title}</p>
                            <p className="text-[12.5px] font-normal text-[#8e8e93]">
                              {comp.releaseDate?.year || artist.currentYear}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 9. Appears On (No Chevron) */}
                {appearsOnSongs.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em]">Appears On</h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                      {appearsOnSongs.map((collab) => (
                        <div
                          key={collab.id}
                          onClick={() => handleTogglePlaySong(collab)}
                          className="w-[43%] max-w-[172px] shrink-0 space-y-1.5 cursor-pointer active:opacity-80 transition-opacity"
                        >
                          <div className="aspect-square rounded-[10px] overflow-hidden bg-zinc-900">
                            <img
                              src={collab.coverArt || collab.originalCoverArt || POP_BASE_AVATAR}
                              alt={collab.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="text-[13.5px] font-medium text-white truncate">{collab.title}</p>
                            <p className="text-[12.5px] font-normal text-[#8e8e93] truncate">
                              {(() => {
                                const ownName = (artist.name || '').trim().toLowerCase();
                                const feats = (collab.featuredArtists || []).filter(
                                  f => f && f.trim().toLowerCase() !== ownName
                                );
                                if (collab.primaryArtist && collab.primaryArtist.trim().toLowerCase() !== ownName) {
                                  return collab.primaryArtist;
                                }
                                if (feats.length > 0) return `feat. ${feats.join(', ')}`;
                                return 'Collaboration';
                              })()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 10. More To Hear > (Radio Show + Apple Music Today Cards) */}
                <div className="space-y-2.5">
                  <h2 className="text-[20px] font-bold text-white tracking-[-0.02em] flex items-center gap-0.5">
                    <span>More To Hear</span>
                    <ChevronRight size={19} className="text-[#8e8e93] stroke-[2.5] mt-0.5" />
                  </h2>
                  <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                    {/* Card 1: Radio Show Card */}
                    <div
                      onClick={() => {
                        if (topSongs.length > 0) handleTogglePlaySong(topSongs[0]);
                        triggerToast(`Streaming ${artist.name} on The Zane Lowe Show`);
                      }}
                      className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-85 transition-opacity"
                    >
                      <div className="aspect-square rounded-[11px] overflow-hidden relative bg-gradient-to-b from-[#9bb7f0] via-[#d7c2d8] to-[#f4c6a8]">
                        <img
                          src={artist.profilePic || POP_BASE_AVATAR}
                          alt={artist.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-[#8da9eb]/80 via-transparent to-black/15 pointer-events-none" />
                        <div className="absolute top-2 left-2.5 right-2.5 flex items-start justify-between">
                          <span className="text-[11px] font-black uppercase leading-[0.95] text-black tracking-tight max-w-[72px]">
                            Zane Lowe Show
                          </span>
                          <span className="text-[8.5px] font-bold text-black/90">music</span>
                        </div>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-white truncate">{artist.name} Spotlight</p>
                        <p className="text-[12px] font-normal text-[#8e8e93] truncate">The Zane Lowe Show</p>
                      </div>
                    </div>

                    {/* Card 2: Apple Music Today Lavender Card */}
                    <div
                      onClick={() => {
                        if (latestRelease) openProjectPage(latestRelease);
                        else triggerToast('Apple Music Today');
                      }}
                      className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-85 transition-opacity"
                    >
                      <div className="aspect-square rounded-[11px] overflow-hidden relative bg-[#b88fcc] p-2.5 flex flex-col justify-between">
                        <span className="self-end text-[9px] font-bold text-white/95 leading-none">Music</span>
                        <div className="w-[54%] aspect-square mx-auto rounded-[4px] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.3)] bg-zinc-900">
                          <img
                            src={latestRelease?.coverArt || artist.profilePic || POP_BASE_AVATAR}
                            alt={latestRelease?.title || artist.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-[16px] font-bold text-white tracking-[-0.02em] leading-none">{latestMonthAbbr}</span>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-white truncate">
                          {latestRelease ? `Spotlight: ${latestRelease.title}` : `Celebrating ${artist.name}`}
                        </p>
                        <p className="text-[12px] font-normal text-[#8e8e93] truncate">Apple Music Today</p>
                      </div>
                    </div>

                    {/* Card 3: Apple Music Today Teal Card */}
                    <div
                      onClick={() => {
                        if (secondProject) openProjectPage(secondProject);
                        else triggerToast('Apple Music Today');
                      }}
                      className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-85 transition-opacity"
                    >
                      <div className="aspect-square rounded-[11px] overflow-hidden relative bg-[#6b9ca3] p-2.5 flex flex-col justify-between">
                        <span className="self-end text-[9px] font-bold text-white/95 leading-none">Music</span>
                        <div className="w-[54%] aspect-square mx-auto rounded-[4px] overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.3)] bg-zinc-900">
                          <img
                            src={secondProject?.coverArt || artist.headerPic || POP_BASE_AVATAR}
                            alt={secondProject?.title || artist.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-[16px] font-bold text-white tracking-[-0.02em] leading-none">{secondMonthAbbr}</span>
                      </div>
                      <div>
                        <p className="text-[13px] font-medium text-white truncate">
                          {secondProject ? `“${secondProject.title}”` : `${artist.name} Essentials`}
                        </p>
                        <p className="text-[12px] font-normal text-[#8e8e93] truncate">Apple Music Today</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 11. More To See (No Chevron, 16:9 clean thumbnails + duration) */}
                {moreToSeeVideos.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-[20px] font-bold text-white tracking-[-0.02em]">More To See</h2>
                    <div className="flex gap-3 overflow-x-auto custom-scroll pb-1 -mx-4 px-4">
                      {moreToSeeVideos.map((vid) => (
                        <div
                          key={vid.id}
                          onClick={() => triggerToast(`Playing: ${vid.title}`)}
                          className="w-[44%] max-w-[178px] shrink-0 space-y-1.5 cursor-pointer active:opacity-80 transition-opacity"
                        >
                          <div className="aspect-video rounded-[9px] overflow-hidden bg-zinc-900">
                            <img
                              src={vid.thumbnail}
                              alt={vid.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="text-[13px] font-medium text-white truncate">{vid.title}</p>
                            <p className="text-[12px] font-normal text-[#8e8e93] tabular-nums">{vid.durationLabel}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 12. About [Artist Name] (Exact Match: 3-line white bio + inline MORE + Vertical 1-col From/Born/Genre) */}
                <div className="space-y-5 pt-2">
                  <h2 className="text-[21px] font-bold text-white tracking-[-0.02em]">About {artist.name}</h2>

                  <div className="relative">
                    <p className={`text-[15px] text-white font-normal leading-[1.35] ${isBioExpanded ? '' : 'line-clamp-3'}`}>
                      {artist.name} has emerged as one of the defining voices of modern {artist.mainGenre.toLowerCase()} music, blending infectious melodies, sharp songwriting, and world-class production. Born in {birthYear}, {artist.gender === Gender.FEMALE ? 'she' : 'he'} has captured over {formatNumber(artist.stats.appleMusicStreams || 0)} streams across Apple Music worldwide.
                    </p>
                    {!isBioExpanded ? (
                      <button
                        onClick={() => setIsBioExpanded(true)}
                        className="absolute bottom-0 right-0 pl-10 bg-gradient-to-l from-black via-black to-transparent text-[11px] font-bold uppercase tracking-[0.03em] text-white leading-[1.7]"
                      >
                        MORE
                      </button>
                    ) : (
                      <button
                        onClick={() => setIsBioExpanded(false)}
                        className="text-[11px] font-bold uppercase tracking-[0.03em] text-white mt-1.5"
                      >
                        LESS
                      </button>
                    )}
                  </div>

                  {/* Single-Column Metadata Stack: From, Born, Genre */}
                  <div className="space-y-5 pt-1">
                    <div>
                      <p className="text-[12px] text-[#8e8e93] font-normal">From</p>
                      <p className="text-[15px] font-semibold text-white mt-0.5">{artistLocation}</p>
                    </div>

                    <div>
                      <p className="text-[12px] text-[#8e8e93] font-normal">Born</p>
                      <p className="text-[15px] font-semibold text-white mt-0.5">{birthMonthName} {birthDayNumber}, {birthYear}</p>
                    </div>

                    <div>
                      <p className="text-[12px] text-[#8e8e93] font-normal">Genre</p>
                      <p className="text-[15px] font-semibold text-white mt-0.5">{artist.mainGenre}</p>
                    </div>
                  </div>
                </div>

                {/* 13. Similar Artists > (Large circular avatars, 2-line centered names) */}
                <div className="space-y-3 pt-1">
                  <h2 className="text-[20px] font-bold text-white tracking-[-0.02em] flex items-center gap-0.5">
                    <span>Similar Artists</span>
                    <ChevronRight size={19} className="text-[#8e8e93] stroke-[2.5] mt-0.5" />
                  </h2>
                  <div className="flex gap-4 overflow-x-auto custom-scroll pb-4 -mx-4 px-4">
                    {similarArtists.map((sim, i) => (
                      <div
                        key={i}
                        onClick={() => setSelectedSimilarArtist(sim)}
                        className="w-[96px] shrink-0 flex flex-col items-center space-y-2 cursor-pointer active:opacity-80 transition-opacity"
                      >
                        <div className="w-[96px] h-[96px] rounded-full overflow-hidden bg-zinc-900">
                          <img src={sim.photo} alt={sim.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        </div>
                        <p
                          className={`font-medium text-white text-center leading-tight whitespace-nowrap truncate w-full ${
                            sim.name.length > 18
                              ? 'text-[10px]'
                              : sim.name.length > 13
                              ? 'text-[11.5px]'
                              : 'text-[13px]'
                          }`}
                        >
                          {sim.name}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          </div>
          );
        })()}

        {/* Bottom Fade Scrim Behind Floating Frosted Pills */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent z-30" />

        {/* ======================================================== */}
        {/* FLOATING MINI-PLAYER (Paired above frosted nav pill) */}
        {/* ======================================================== */}
        {playingSong && (
          <div
            onClick={() => setShowNowPlaying(true)}
            className="absolute bottom-[74px] left-3 right-3 z-40 bg-white/[0.14] backdrop-blur-2xl border border-white/[0.2] rounded-full px-2.5 py-1.5 flex items-center justify-between shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_10px_30px_rgba(0,0,0,0.45)] cursor-pointer active:scale-[0.99] transition-transform animate-in slide-in-from-bottom-2 duration-300"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-2">
              <img 
                src={playingSong.coverArt || playingSong.originalCoverArt || POP_BASE_AVATAR} 
                alt={playingSong.title} 
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/20" 
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-white truncate">
                  {playingSong.title}{' '}
                  <span className="text-white/65 font-normal">· {artist.name}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button 
                onClick={() => setIsPlaying(!isPlaying)}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-90 transition-transform"
              >
                {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" className="ml-0.5" />}
              </button>
              <button 
                onClick={() => {
                  const pool = viewingProject?.songs.length ? viewingProject.songs : topSongs;
                  const idx = pool.findIndex(s => s.id === playingSong.id);
                  const next = pool[(idx + 1) % pool.length] || playingSong;
                  setPlayingSong(next);
                  setIsPlaying(true);
                }}
                aria-label="Next"
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/90 hover:text-white active:scale-90 transition-transform"
              >
                <SkipForward size={16} fill="currentColor" />
              </button>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* FLOATING FROSTED GLASS BOTTOM NAVIGATION PILL */}
        {/* ======================================================== */}
        <div className="absolute bottom-3 left-3 right-3 z-40 h-[54px] rounded-full bg-white/[0.13] backdrop-blur-2xl border border-white/[0.2] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_12px_36px_rgba(0,0,0,0.5)] px-1.5 flex items-center justify-between gap-0.5">
          {[
            {
              id: 'listenNow' as const,
              label: 'Home',
              icon: Home,
              onClick: () => {
                setViewingProject(null);
                setActiveTab('listenNow');
              },
            },
            {
              id: 'browse' as const,
              label: 'Browse',
              icon: Compass,
              onClick: () => {
                setViewingProject(null);
                setActiveTab('browse');
                triggerToast('Browse Top Playlists');
              },
            },
            {
              id: 'radio' as const,
              label: 'Radio',
              icon: Radio,
              onClick: () => {
                setViewingProject(null);
                setActiveTab('radio');
                triggerToast('Apple Music 1 Radio Live');
              },
            },
            {
              id: 'charts' as const,
              label: 'Charts',
              icon: BarChart2,
              onClick: () => {
                setViewingProject(null);
                setActiveTab('charts');
              },
            },
            {
              id: 'search' as const,
              label: 'Search',
              icon: Search,
              onClick: () => triggerToast('Search your catalog'),
            },
          ].map((tab) => {
            const isSelected = activeTab === tab.id && !(tab.id === 'listenNow' && viewingProject);
            const IconComp = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={tab.onClick}
                className={`flex-1 h-[42px] rounded-full flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                  isSelected
                    ? 'bg-white/[0.16] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <IconComp size={17} strokeWidth={isSelected ? 2.4 : 2} />
                <span className="text-[9.5px] font-semibold tracking-tight leading-none whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ======================================================== */}
      {/* iOS ACTION SHEET / OPTIONS BOTTOM SHEET */}
      {/* ======================================================== */}
      {showActionSheet && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-3 animate-in fade-in duration-200">
          <div className="w-full max-w-[410px] space-y-2 animate-in slide-in-from-bottom-5 duration-300">
            <div className="bg-[#1c1c1e] rounded-2xl overflow-hidden divide-y divide-white/10 text-center font-semibold text-sm">
              <button 
                onClick={() => {
                  handleToggleFavorite();
                  setShowActionSheet(false);
                }}
                className="w-full py-3.5 hover:bg-white/5 text-white flex items-center justify-center gap-2"
              >
                <Star size={16} fill={isFavorite ? 'currentColor' : 'none'} className="text-[#fa2d48]" /> {isFavorite ? 'Remove Favorite' : 'Favorite Artist'}
              </button>

              <button 
                onClick={() => {
                  setShowActionSheet(false);
                  setShowProfileMotionModal(true);
                }}
                className="w-full py-3.5 hover:bg-white/5 text-white flex items-center justify-center gap-2"
              >
                <Film size={16} className="text-[#fa2d48]" /> Live Motion Profile Cover
              </button>

              <button 
                onClick={() => {
                  setShowActionSheet(false);
                  setShowFidelityModal(true);
                }}
                className="w-full py-3.5 hover:bg-white/5 text-white flex items-center justify-center gap-2"
              >
                <Music size={16} className="text-[#fa2d48]" /> Audio Fidelity & Dolby Atmos
              </button>

              <button 
                onClick={() => {
                  setShowActionSheet(false);
                  if (viewingProject) {
                    setEditingNotesText(getProjectEditorialBlurb(viewingProject));
                    setShowEditorNotesModal(true);
                  } else if (latestRelease) {
                    setEditingNotesText(getProjectEditorialBlurb(latestRelease));
                    setShowEditorNotesModal(true);
                  }
                }}
                className="w-full py-3.5 hover:bg-white/5 text-white flex items-center justify-center gap-2"
              >
                <Sliders size={16} className="text-cyan-400" /> Edit Apple Music Editorial Notes
              </button>

              <button 
                onClick={() => {
                  setShowActionSheet(false);
                  setActiveTab('charts');
                }}
                className="w-full py-3.5 hover:bg-white/5 text-white flex items-center justify-center gap-2"
              >
                <BarChart2 size={16} className="text-amber-400" /> View Apple Music City Charts
              </button>

              <button 
                onClick={() => {
                  setShowActionSheet(false);
                  triggerToast("Link copied to clipboard!");
                }}
                className="w-full py-3.5 hover:bg-white/5 text-white flex items-center justify-center gap-2"
              >
                <Share2 size={16} /> Share Artist Page
              </button>
            </div>

            <button 
              onClick={() => setShowActionSheet(false)}
              className="w-full py-3.5 bg-[#1c1c1e] rounded-2xl font-bold text-sm text-[#fa2d48] active:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* AUDIO FIDELITY STANDARDS MODAL */}
      {/* ======================================================== */}
      {showFidelityModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div className="bg-[#181818] border border-white/15 rounded-3xl max-w-sm w-full p-6 space-y-5 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-[#fa2d48] flex items-center justify-center text-white text-sm font-serif font-black">
                  
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Apple Music Fidelity</h3>
                  <p className="text-[10px] text-zinc-400 font-bold">Studio Master & Spatial Audio</p>
                </div>
              </div>
              <button 
                onClick={() => setShowFidelityModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>

            {/* Tabs */}
            <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 text-[10px]">
              {(['all', 'adm', 'dolby', 'lossless'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setSelectedFidelityTab(tab)}
                  className={`flex-1 py-1 rounded-lg font-black uppercase tracking-wider transition-all ${
                    selectedFidelityTab === tab 
                      ? 'bg-[#fa2d48] text-white shadow-md' 
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 custom-scroll text-xs">
              {(selectedFidelityTab === 'all' || selectedFidelityTab === 'adm') && (
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-serif font-black text-white"></span>
                    <h4 className="font-bold text-white">Apple Digital Master</h4>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Rendered directly from 24-bit high-resolution digital studio masters with zero compression clipping.
                  </p>
                </div>
              )}

              {(selectedFidelityTab === 'all' || selectedFidelityTab === 'dolby') && (
                <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/30 space-y-1.5">
                  <h4 className="font-bold text-cyan-300">Spatial Audio with Dolby Atmos</h4>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Places vocal harmonies and instruments in a 360-degree acoustic sphere with dynamic head tracking.
                  </p>
                </div>
              )}

              {(selectedFidelityTab === 'all' || selectedFidelityTab === 'lossless') && (
                <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5">
                  <h4 className="font-bold text-emerald-400">Hi-Res Lossless (ALAC)</h4>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Preserves every bit of sound up to 24-bit/192kHz resolution without data reduction.
                  </p>
                </div>
              )}
            </div>

            <button 
              onClick={() => setShowFidelityModal(false)}
              className="w-full py-2.5 rounded-xl bg-white text-black font-black text-xs uppercase tracking-wider hover:bg-zinc-200"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* EDIT EDITORIAL NOTES MODAL */}
      {/* ======================================================== */}
      {showEditorNotesModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-300">
          <div className="bg-[#181818] border border-white/15 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-left">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">Edit Editorial Review</h3>
              <button 
                onClick={() => setShowEditorNotesModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>

            <textarea
              value={editingNotesText}
              onChange={(e) => setEditingNotesText(e.target.value)}
              rows={5}
              className="w-full p-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs leading-relaxed outline-none focus:border-[#fa2d48] resize-none"
              placeholder="Draft official Apple Music review for this release..."
            />

            <div className="flex items-center gap-2">
              <button 
                onClick={() => setShowEditorNotesModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold"
              >
                Cancel
              </button>
              <button 
                onClick={() => {
                  const targetTitle = viewingProject?.title || latestRelease?.title;
                  if (targetTitle) handleSaveEditorialNote(targetTitle, editingNotesText);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#fa2d48] hover:bg-[#ff3b52] text-white text-xs font-black"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* APPLE MUSIC PLAYLIST SHEET (Essentials / Set List / Deep Cuts) */}
      {/* ======================================================== */}
      {activePlaylistModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-[420px] max-h-[85vh] bg-[#161618] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl">
            <div className={`p-5 bg-gradient-to-br ${activePlaylistModal.gradientClass} text-black relative`}>
              <button
                onClick={() => setActivePlaylistModal(null)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/25 text-white flex items-center justify-center hover:bg-black/40"
              >
                <X size={16} />
              </button>
              <div className="flex items-end gap-4 pt-2">
                <div className="w-20 h-20 rounded-xl overflow-hidden shadow-lg shrink-0 bg-black/20">
                  <img src={activePlaylistModal.coverArt || POP_BASE_AVATAR} alt={activePlaylistModal.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black uppercase tracking-wider opacity-80">{activePlaylistModal.subtitle}</p>
                  <h3 className="text-lg font-black leading-tight truncate">{activePlaylistModal.title}</h3>
                  {activePlaylistModal.tourInfo && (
                    <p className="text-[11px] font-bold opacity-85 truncate flex items-center gap-1 mt-0.5">
                      <MapPin size={11} /> {activePlaylistModal.tourInfo}
                    </p>
                  )}
                </div>
              </div>
              <p className="text-xs font-semibold opacity-90 mt-3 leading-snug">{activePlaylistModal.description}</p>
              <div className="flex items-center gap-2 mt-3">
                <button
                  onClick={() => {
                    if (activePlaylistModal.songs.length > 0) {
                      setPlayingSong(activePlaylistModal.songs[0]);
                      setIsPlaying(true);
                    }
                  }}
                  className="px-4 py-1.5 rounded-full bg-black text-white text-xs font-black flex items-center gap-1.5 active:scale-95 transition-transform"
                >
                  <Play size={12} fill="currentColor" /> Play
                </button>
                <button
                  onClick={() => {
                    if (activePlaylistModal.songs.length > 0) {
                      const rand = activePlaylistModal.songs[Math.floor(Math.random() * activePlaylistModal.songs.length)];
                      setPlayingSong(rand);
                      setIsPlaying(true);
                    }
                  }}
                  className="px-4 py-1.5 rounded-full bg-black/20 text-black text-xs font-black flex items-center gap-1.5"
                >
                  <Shuffle size={12} /> Shuffle
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto custom-scroll divide-y divide-white/5 px-4 py-2">
              {activePlaylistModal.songs.length === 0 ? (
                <p className="text-xs text-zinc-400 py-8 text-center">No tracks available yet.</p>
              ) : (
                activePlaylistModal.songs.map((s, idx) => (
                  <div
                    key={`${activePlaylistModal.id}-${s.id}-${idx}`}
                    onClick={() => handleTogglePlaySong(s)}
                    className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-white/5 px-2 rounded-xl"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-xs font-bold text-zinc-500 w-5 text-center tabular-nums">{idx + 1}</span>
                      <img src={s.coverArt || s.originalCoverArt || POP_BASE_AVATAR} alt={s.title} referrerPolicy="no-referrer" className="w-10 h-10 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-bold truncate flex items-center gap-1 ${playingSong?.id === s.id && isPlaying ? 'text-[#fa2d48]' : 'text-white'}`}>
                          <span className="truncate">{s.title}</span>
                          {s.isExplicit && <Icons.Explicit size={10} className="text-zinc-500 shrink-0" />}
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate">{s.projectTitle || artist.name}</p>
                      </div>
                    </div>
                    <span className="text-[11px] text-zinc-500 font-mono">{s.duration || '3:15'}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SIMILAR ARTIST PREVIEW MODAL */}
      {/* ======================================================== */}
      {selectedSimilarArtist && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-5 animate-in fade-in duration-200">
          <div className="bg-[#18181a] border border-white/15 rounded-3xl max-w-xs w-full p-5 text-center space-y-4 shadow-2xl">
            <div className="w-24 h-24 rounded-full overflow-hidden mx-auto border-2 border-white/20 shadow-lg">
              <img src={selectedSimilarArtist.photo} alt={selectedSimilarArtist.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-[#fa2d48]">Similar Artist</p>
              <h3 className="text-xl font-black text-white mt-0.5">{selectedSimilarArtist.name}</h3>
              <p className="text-xs text-zinc-400 mt-1">{artist.mainGenre || 'Pop'} · Spatial Audio Catalog</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  triggerToast(`Opened ${selectedSimilarArtist.name} station on Apple Music`);
                  setSelectedSimilarArtist(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#fa2d48] text-white text-xs font-black"
              >
                Create Station
              </button>
              <button
                onClick={() => setSelectedSimilarArtist(null)}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CUSTOMIZE RELEASE EDITOR SHEET (Opened via ··· on Album/Single) */}
      {/* ======================================================== */}
      {showReleaseEditor && viewingProject && (
        <AppleMusicReleaseEditor
          releaseTitle={
            (viewingProject.releaseType === ReleaseType.SINGLE || viewingProject.songs.length === 1) &&
            !draftReleaseStyle.logoUrl &&
            !viewingProject.title.endsWith(' - Single')
              ? `${viewingProject.title} - Single`
              : viewingProject.title
          }
          artistName={artist.name}
          coverArt={viewingProject.coverArt}
          style={draftReleaseStyle}
          autoTheme={autoCoverTheme}
          onChangeStyle={setDraftReleaseStyle}
          onSave={(finalStyle) => handleSaveReleaseStyle(viewingProject, finalStyle)}
          onReset={() => handleResetReleaseStyle(viewingProject)}
          onClose={() => setShowReleaseEditor(false)}
          onEditNotes={() => {
            setEditingNotesText(getProjectEditorialBlurb(viewingProject));
            setShowEditorNotesModal(true);
          }}
          onShare={() => triggerToast(`Shared "${viewingProject.title}"`)}
          onPlay={() => handlePlayProject(viewingProject)}
          onShuffle={() => {
            setIsShuffle((prev) => !prev);
            triggerToast(isShuffle ? 'Shuffle Off' : 'Shuffle On');
          }}
        />
      )}

      {/* ======================================================== */}
      {/* PROFILE LIVE MOTION COVER MODAL */}
      {/* ======================================================== */}
      {showProfileMotionModal && (
        <div
          onClick={() => setShowProfileMotionModal(false)}
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-end justify-center p-0 sm:p-4 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] bg-[#161619]/95 backdrop-blur-2xl border border-white/15 rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-[16px] font-bold text-white">Profile Live Motion</h3>
                <p className="text-[11px] text-zinc-400">Animate your artist banner with slow-zoom or GIF/video</p>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileMotionModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="relative w-full h-44 rounded-2xl overflow-hidden bg-zinc-900 border border-white/10">
              {isVideoMotionMedia(artist.appleMusicProfileMotionUrl, artist.appleMusicProfileMotionType) && artist.appleMusicProfileMotionUrl ? (
                <video
                  src={artist.appleMusicProfileMotionUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <img
                  src={artist.appleMusicProfileMotionUrl || artist.profilePic || artist.headerPic || POP_BASE_AVATAR}
                  alt={artist.name}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover object-top ${artist.appleMusicProfileMotionEnabled ? 'am-motion-zoom' : ''}`}
                />
              )}
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
              <span className="absolute bottom-2.5 left-3 text-sm font-black text-white">{artist.name}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!onUpdateArtist) return;
                onUpdateArtist({
                  ...artist,
                  appleMusicProfileMotionEnabled: !artist.appleMusicProfileMotionEnabled,
                });
              }}
              className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white/[0.06] border border-white/10 text-sm font-semibold text-white"
            >
              <span className="flex items-center gap-2">
                <Film size={16} className="text-[#fa243c]" /> Slow-Zoom Motion
              </span>
              <span
                className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                  artist.appleMusicProfileMotionEnabled ? 'bg-[#fa243c] justify-end' : 'bg-white/15 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>

            <input
              ref={profileMotionInputRef}
              type="file"
              accept="image/gif,image/webp,image/*,video/mp4,video/webm,video/quicktime"
              onChange={handleUploadProfileMotion}
              className="hidden"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => profileMotionInputRef.current?.click()}
                className="flex-1 py-2.5 px-3 rounded-full bg-white/[0.1] hover:bg-white/[0.16] border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-2"
              >
                <Upload size={14} />
                <span>{artist.appleMusicProfileMotionUrl ? 'Replace GIF / Video' : 'Upload GIF / Video'}</span>
              </button>
              {artist.appleMusicProfileMotionUrl && (
                <button
                  type="button"
                  onClick={() => {
                    if (!onUpdateArtist) return;
                    onUpdateArtist({
                      ...artist,
                      appleMusicProfileMotionUrl: null,
                      appleMusicProfileMotionType: null,
                    });
                    triggerToast('Removed custom profile motion media');
                  }}
                  className="py-2.5 px-3.5 rounded-full bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 text-xs font-bold text-red-300 flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Remove</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowProfileMotionModal(false)}
              className="w-full py-2.5 rounded-full bg-[#fa243c] hover:bg-[#ff334b] text-xs font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* FULL-BLEED NOW PLAYING SCREEN */}
      {/* ======================================================== */}
      {showNowPlaying && playingSong && (() => {
        const songStyle = getSongReleaseStyle(playingSong);
        return (
          <AppleMusicNowPlaying
            song={playingSong}
            artistName={artist.name}
            isPlaying={isPlaying}
            isLiked={likedSongIds.has(playingSong.id)}
            isShuffle={isShuffle}
            motionEnabled={songStyle.motionEnabled}
            motionMediaUrl={songStyle.motionMediaUrl}
            motionMediaType={songStyle.motionMediaType}
            onTogglePlay={() => setIsPlaying((prev) => !prev)}
            onToggleLike={() => handleToggleLikeSong(playingSong)}
            onToggleShuffle={() => {
              setIsShuffle((prev) => !prev);
              triggerToast(isShuffle ? 'Shuffle Off' : 'Shuffle On');
            }}
            onPrev={() => {
              const pool = viewingProject?.songs.length ? viewingProject.songs : topSongs;
              if (pool.length === 0) return;
              const idx = pool.findIndex((s) => s.id === playingSong.id);
              const prevSong = pool[(idx - 1 + pool.length) % pool.length] || playingSong;
              setPlayingSong(prevSong);
              setIsPlaying(true);
            }}
            onNext={() => {
              const pool = viewingProject?.songs.length ? viewingProject.songs : topSongs;
              if (pool.length === 0) return;
              const idx = pool.findIndex((s) => s.id === playingSong.id);
              const nextSong = pool[(idx + 1) % pool.length] || playingSong;
              setPlayingSong(nextSong);
              setIsPlaying(true);
            }}
            onClose={() => setShowNowPlaying(false)}
            onOpenNotes={() => {
              if (viewingProject) {
                setEditingNotesText(getProjectEditorialBlurb(viewingProject));
                setShowEditorNotesModal(true);
              } else if (latestRelease) {
                setEditingNotesText(getProjectEditorialBlurb(latestRelease));
                setShowEditorNotesModal(true);
              }
            }}
            onOpenMore={() => {
              if (viewingProject) {
                handleOpenReleaseEditor(viewingProject);
              } else {
                setShowActionSheet(true);
              }
            }}
          />
        );
      })()}

    </div>
  );
};

export default AppleMusicApp;
