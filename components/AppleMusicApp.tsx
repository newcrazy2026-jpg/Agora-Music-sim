import React, { useMemo, useState } from 'react';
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
  Volume2
} from 'lucide-react';
import { ArtistProfile, ReleaseType, Song, Genre, Gender } from '../types';
import { Icons, MONTHS, REAL_ARTISTS, POP_BASE_AVATAR, getSongCoverArt, APPLE_MUSIC_TWEET_LOGO, getAIChartCoverArt } from '../constants';
import { APPLE_MUSIC_CITIES, generateAppleMusicChartData } from '../src/utils/appleMusicCharts';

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
  const [isBioExpanded, setIsBioExpanded] = useState<boolean>(false);
  const [isAlbumBlurbExpanded, setIsAlbumBlurbExpanded] = useState<boolean>(false);
  const [showActionSheet, setShowActionSheet] = useState<boolean>(false);
  const [showFidelityModal, setShowFidelityModal] = useState<boolean>(false);
  const [selectedFidelityTab, setSelectedFidelityTab] = useState<'all' | 'adm' | 'dolby' | 'lossless'>('all');
  const [showEditorNotesModal, setShowEditorNotesModal] = useState<boolean>(false);
  const [editingNotesText, setEditingNotesText] = useState<string>('');
  const [selectedCityId, setSelectedCityId] = useState<string>('atlanta');
  const [chartCategory, setChartCategory] = useState<'songs' | 'albums' | 'city' | 'genre'>('songs');
  const [chartRegion, setChartRegion] = useState<string>('Global');
  const [chartGenre, setChartGenre] = useState<'Rap' | 'Pop' | 'Country' | 'R&B'>('Rap');
  const [showToast, setShowToast] = useState<string | null>(null);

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

  // Projects grouped by projectTitle or single title
  const projects = useMemo(() => {
    const groups: Record<string, Song[]> = {};
    releasedSongs.forEach(s => {
      const key = s.projectTitle || s.title;
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    });

    return Object.entries(groups).map(([title, songs]) => ({
      id: songs[0].id,
      title,
      songs: songs.sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0)),
      coverArt: songs[0].coverArt || songs[0].originalCoverArt || getSongCoverArt(songs[0].title, undefined, artist.name),
      releaseDate: songs[0].releaseDate,
      releaseType: songs[0].releaseType
    })).sort((a, b) => {
      const dateA = a.releaseDate ? a.releaseDate.year * 10000 + a.releaseDate.month * 100 + a.releaseDate.day : 0;
      const dateB = b.releaseDate ? b.releaseDate.year * 10000 + b.releaseDate.month * 100 + b.releaseDate.day : 0;
      return dateB - dateA;
    });
  }, [releasedSongs, artist.name]);

  const albums = useMemo(() => {
    return projects.filter(p => 
      p.releaseType === ReleaseType.ALBUM || 
      p.releaseType === ReleaseType.EP || 
      p.releaseType === ReleaseType.DELUXE ||
      p.songs.length > 2
    );
  }, [projects]);

  const singlesAndEPs = useMemo(() => {
    const list = [...projects.filter(p => 
      p.releaseType === ReleaseType.SINGLE || 
      p.releaseType === ReleaseType.EP ||
      p.songs.length <= 2
    )];

    releasedSongs.forEach(s => {
      if ((s.wasSingle || s.releaseType === ReleaseType.ALBUM_SINGLE) && s.projectTitle && !list.some(p => p.id === s.id || (p.songs.length === 1 && p.songs[0].id === s.id))) {
        list.push({
          id: s.id,
          title: s.title,
          songs: [s],
          coverArt: s.coverArt || s.originalCoverArt || getSongCoverArt(s.title, undefined, artist.name),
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
  }, [projects, releasedSongs, artist.name]);

  // Latest release item
  const latestRelease = useMemo(() => {
    return projects[0] || null;
  }, [projects]);

  // Similar artists pool
  const similarArtists = useMemo(() => {
    return [...REAL_ARTISTS]
      .filter(a => a.name.toLowerCase() !== artist.name.toLowerCase())
      .slice(0, 8);
  }, [artist.name]);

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

  // Videos list
  const musicVideos = useMemo(() => {
    if (artist.youtubeVideos && artist.youtubeVideos.length > 0) {
      return artist.youtubeVideos;
    }
    // Fallback generated video items from top singles
    return releasedSongs.slice(0, 4).map((s, idx) => ({
      id: `mv-${s.id}-${idx}`,
      title: s.title,
      thumbnail: s.coverArt || s.originalCoverArt || artist.profilePic || artist.headerPic,
      views: (s.appleMusicStreams || 10000) * 2,
      releaseDay: s.releaseDate?.day || 1,
      type: 'Official Music Video' as const
    }));
  }, [artist.youtubeVideos, releasedSongs, artist.profilePic, artist.headerPic]);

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
    if (project.songs.length > 0) {
      const first = isShuffle ? project.songs[Math.floor(Math.random() * project.songs.length)] : project.songs[0];
      setPlayingSong(first);
      setIsPlaying(true);
    }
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

  // Apple Music Charts data
  const currentTotalDays = (artist.currentYear * 365) + (artist.currentMonth * 30) + artist.currentDay;
  const activeCity = APPLE_MUSIC_CITIES.find(c => c.id === selectedCityId) || APPLE_MUSIC_CITIES[0];
  const isCityNo1Unlocked = (artist.unlockedAppleMusicCities || []).includes(activeCity.name);

  const currentChartData = useMemo(() => {
    return generateAppleMusicChartData({
      artist,
      chartType: chartCategory,
      region: chartRegion,
      cityId: activeCity.id,
      genre: chartGenre,
      seedDay: currentTotalDays
    }).slice(0, 50);
  }, [artist, chartCategory, chartRegion, activeCity.id, chartGenre, currentTotalDays]);

  const featuredChartEntry = useMemo(() => {
    return currentChartData[0] || null;
  }, [currentChartData]);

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
        {viewingProject ? (
          <div className="flex-1 overflow-y-auto relative custom-scroll pb-28">
            {/* Ambient Blurred Background (Matches Artwork) */}
            <div 
              className="absolute inset-0 h-[560px] bg-cover bg-center opacity-40 blur-[90px] scale-125 pointer-events-none"
              style={{ backgroundImage: `url(${viewingProject.coverArt || POP_BASE_AVATAR})` }}
            />
            <div className="absolute inset-0 h-[560px] bg-gradient-to-b from-black/20 via-black/60 to-[#000000] pointer-events-none" />

            {/* Top Navigation */}
            <div className="sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 backdrop-blur-md bg-black/20">
              <button 
                onClick={() => setViewingProject(null)}
                className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 transition-transform"
              >
                <ChevronLeft size={22} className="-ml-0.5" />
              </button>

              <div className="flex items-center gap-2">
                <button 
                  onClick={() => triggerToast("Shared to Messages!")}
                  className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <Share2 size={16} />
                </button>
                <button 
                  onClick={() => setShowActionSheet(true)}
                  className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
            </div>

            {/* Project Header Info */}
            <div className="px-6 pt-2 pb-6 flex flex-col items-center text-center relative z-10 space-y-4">
              {/* Large Cover Art with Rounded Corners */}
              <div className="w-56 h-56 sm:w-60 sm:h-60 rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.9)] border border-white/10 bg-zinc-900 shrink-0">
                <img 
                  src={viewingProject.coverArt || POP_BASE_AVATAR} 
                  alt={viewingProject.title} 
                  className="w-full h-full object-cover" 
                />
              </div>

              {/* Title, Artist & Audio Fidelity Badges */}
              <div className="space-y-1">
                <h1 className="text-2xl font-black text-white tracking-tight flex items-center justify-center gap-1.5">
                  {viewingProject.title} <Icons.Explicit size={14} className="text-zinc-400 shrink-0" />
                </h1>
                <p 
                  onClick={() => setViewingProject(null)}
                  className="text-base font-bold text-[#fa2d48] active:opacity-70 cursor-pointer"
                >
                  {artist.name}
                </p>
                <p className="text-[11px] font-semibold text-zinc-400 tracking-wide flex items-center justify-center gap-1.5 flex-wrap pt-0.5">
                  <span>{viewingProject.songs[0]?.genre || artist.mainGenre}</span>
                  <span>·</span>
                  <span>{viewingProject.releaseDate?.year || artist.currentYear}</span>
                  <span>·</span>
                  <span className="flex items-center gap-1">🎧 Dolby Atmos</span>
                  <span>·</span>
                  <span className="flex items-center gap-0.5 font-serif font-black"> Lossless</span>
                </p>
              </div>

              {/* Action Buttons Row (Shuffle, Play, Plus) */}
              <div className="flex items-center justify-center gap-3 w-full pt-1">
                <button 
                  onClick={() => {
                    setIsShuffle(!isShuffle);
                    triggerToast(isShuffle ? "Shuffle Off" : "Shuffle On");
                  }}
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                    isShuffle ? 'bg-[#fa2d48] text-white' : 'bg-white/15 text-white active:bg-white/25'
                  }`}
                >
                  <Shuffle size={18} />
                </button>

                <button 
                  onClick={() => handlePlayProject(viewingProject)}
                  className="flex-1 max-w-[200px] h-11 bg-white text-black font-black text-sm rounded-full flex items-center justify-center gap-2 shadow-xl hover:bg-zinc-200 active:scale-95 transition-transform"
                >
                  <Play size={16} fill="currentColor" /> Play
                </button>

                <button 
                  onClick={() => triggerToast("Added to Apple Music Library")}
                  className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center text-white active:bg-white/25 transition-all"
                >
                  <Plus size={20} />
                </button>
              </div>

              {/* Editorial Notes / Review */}
              <div className="text-left w-full pt-2">
                <p className={`text-xs text-zinc-300 leading-relaxed font-medium ${isAlbumBlurbExpanded ? '' : 'line-clamp-2'}`}>
                  {getProjectEditorialBlurb(viewingProject)}
                </p>
                <button 
                  onClick={() => setIsAlbumBlurbExpanded(!isAlbumBlurbExpanded)}
                  className="text-[10px] font-black uppercase text-zinc-400 mt-1 hover:text-white"
                >
                  {isAlbumBlurbExpanded ? 'LESS' : 'MORE'}
                </button>
              </div>
            </div>

            {/* Tracklist Rows */}
            <div className="px-4 divide-y divide-white/5 relative z-10">
              {viewingProject.songs.map((song, idx) => {
                const trackNum = song.trackNumber || (idx + 1);
                const isCurrentlyPlaying = playingSong?.id === song.id && isPlaying;
                const isSingleRelease = viewingProject.releaseType === ReleaseType.SINGLE || 
                                        viewingProject.songs.length === 1 ||
                                        song.releaseType === ReleaseType.SINGLE;

                return (
                  <div 
                    key={song.id}
                    onClick={() => handleTogglePlaySong(song)}
                    className="py-3 flex items-center justify-between group active:bg-white/5 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1 pr-2">
                      {/* Track number with active indicator dot (omitted for single releases) */}
                      {!isSingleRelease ? (
                        <div className="w-5 flex items-center justify-center shrink-0">
                          {isCurrentlyPlaying ? (
                            <span className="w-2 h-2 rounded-full bg-[#fa2d48] animate-pulse" />
                          ) : (
                            <span className="text-sm font-semibold text-zinc-400">{trackNum}</span>
                          )}
                        </div>
                      ) : isCurrentlyPlaying ? (
                        <div className="w-3 flex items-center justify-center shrink-0">
                          <span className="w-2 h-2 rounded-full bg-[#fa2d48] animate-pulse" />
                        </div>
                      ) : null}

                      <div className="min-w-0 flex-1">
                        <h4 className={`text-sm font-bold truncate flex items-center gap-1.5 ${
                          isCurrentlyPlaying ? 'text-[#fa2d48]' : 'text-white'
                        }`}>
                          {song.title} <Icons.Explicit size={11} className="text-zinc-500 shrink-0" />
                        </h4>
                        {(song.featuredArtists?.length || song.primaryArtist) && (
                          <p className="text-[11px] text-zinc-500 truncate font-medium">
                            feat. {song.featuredArtists?.length ? song.featuredArtists.join(', ') : song.primaryArtist}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-zinc-500 font-mono">
                        {song.duration || '3:20'}
                      </span>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowActionSheet(true);
                        }}
                        className="p-1 text-zinc-400 hover:text-white active:scale-90"
                      >
                        <MoreHorizontal size={18} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Album Bottom Metadata */}
            <div className="px-6 pt-8 pb-4 space-y-2 text-xs text-zinc-500 font-medium relative z-10 border-t border-white/5 mt-6">
              <p className="text-zinc-400 font-semibold">{formatReleaseDateLong(viewingProject.releaseDate)}</p>
              <p>{viewingProject.songs.length} {viewingProject.songs.length === 1 ? 'song' : 'songs'}, ~{Math.floor(viewingProject.songs.length * 3.4)} minutes</p>
              <p className="text-[11px] leading-relaxed text-zinc-500">
                ℗ {viewingProject.releaseDate?.year || artist.currentYear} {artist.recordLabel || 'Independent'}, under exclusive license to Apple Music
              </p>
              <div className="pt-2">
                <button 
                  onClick={() => triggerToast("Opening in iTunes Store...")}
                  className="text-xs font-bold text-white hover:underline flex items-center gap-1"
                >
                  Buy on iTunes Store ›
                </button>
              </div>
            </div>

            {/* Music Videos inside Album */}
            {musicVideos.length > 0 && (
              <div className="px-6 pt-6 space-y-3 relative z-10">
                <h3 className="text-lg font-black text-white tracking-tight">Music Videos</h3>
                <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-6 px-6">
                  {musicVideos.slice(0, 3).map(mv => (
                    <div key={mv.id} className="w-56 shrink-0 space-y-1.5 cursor-pointer">
                      <div className="aspect-video rounded-xl overflow-hidden bg-zinc-900 border border-white/10 relative">
                        <img src={mv.thumbnail || POP_BASE_AVATAR} alt={mv.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                            <Play size={14} fill="currentColor" />
                          </div>
                        </div>
                      </div>
                      <p className="text-xs font-bold text-white truncate">{mv.title}</p>
                      <p className="text-[11px] text-zinc-500">{artist.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* More By Artist */}
            {projects.length > 1 && (
              <div className="px-6 pt-6 space-y-3 relative z-10">
                <h3 className="text-lg font-black text-white tracking-tight">More By {artist.name}</h3>
                <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-6 px-6">
                  {projects.filter(p => p.id !== viewingProject.id).slice(0, 4).map(item => (
                    <div 
                      key={item.id} 
                      onClick={() => setViewingProject(item)}
                      className="w-36 shrink-0 space-y-1.5 cursor-pointer"
                    >
                      <div className="aspect-square rounded-xl overflow-hidden bg-zinc-900 border border-white/10">
                        <img src={item.coverArt || POP_BASE_AVATAR} alt={item.title} className="w-full h-full object-cover" />
                      </div>
                      <p className="text-xs font-bold text-white truncate">{item.title}</p>
                      <p className="text-[11px] text-zinc-500">{item.releaseDate?.year || artist.currentYear}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : activeTab === 'charts' ? (
          /* ======================================================== */
          /* CHARTS TAB: Apple Music Liquid Glass Mobile UI */
          /* ======================================================== */
          <div className="flex-1 overflow-y-auto custom-scroll pb-28 relative">
            {/* Ambient Glass Aura Blobs (Blurred dynamic Apple Music background) */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
              <div className="absolute -top-10 -left-14 w-72 h-72 rounded-full bg-[#fa2d48]/25 blur-[80px]" />
              <div className="absolute top-1/3 -right-16 w-80 h-80 rounded-full bg-purple-600/15 blur-[90px]" />
              <div className="absolute bottom-20 left-6 w-64 h-64 rounded-full bg-indigo-600/15 blur-[80px]" />
            </div>

            {/* Sticky Frosted Glass Top Header */}
            <div className="sticky top-0 z-30 backdrop-blur-2xl bg-black/60 border-b border-white/10 px-4 pt-3 pb-3 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#fa2d48] to-[#ff5b79] flex items-center justify-center text-white shadow-md shadow-[#fa2d48]/30">
                    <Music size={15} />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white tracking-tight leading-none flex items-center gap-1.5">
                      <span>Charts</span>
                      <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-white/10 text-white/80 border border-white/10">
                        Live
                      </span>
                    </h2>
                  </div>
                </div>

                <button 
                  onClick={() => setActiveTab('listenNow')}
                  className="text-xs font-bold text-white px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 backdrop-blur-md transition-all active:scale-95"
                >
                  Artist Page
                </button>
              </div>

              {/* Segmented Glass Pill Bar (Songs, Albums, City Charts, Genres) */}
              <div className="p-1 rounded-2xl bg-white/[0.08] backdrop-blur-xl border border-white/10 flex items-center justify-between gap-1 shadow-inner">
                <button
                  onClick={() => setChartCategory('songs')}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-extrabold tracking-tight transition-all ${
                    chartCategory === 'songs'
                      ? 'bg-white text-black shadow-[0_2px_10px_rgba(0,0,0,0.5)] scale-[1.02]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Top 100
                </button>
                <button
                  onClick={() => setChartCategory('albums')}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-extrabold tracking-tight transition-all ${
                    chartCategory === 'albums'
                      ? 'bg-white text-black shadow-[0_2px_10px_rgba(0,0,0,0.5)] scale-[1.02]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Albums
                </button>
                <button
                  onClick={() => setChartCategory('city')}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-extrabold tracking-tight transition-all flex items-center justify-center gap-1 ${
                    chartCategory === 'city'
                      ? 'bg-white text-black shadow-[0_2px_10px_rgba(0,0,0,0.5)] scale-[1.02]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <span>Cities</span>
                  <span className={`text-[9px] px-1 py-0.2 rounded-full font-black ${chartCategory === 'city' ? 'bg-[#fa2d48] text-white' : 'bg-white/15 text-zinc-300'}`}>
                    11
                  </span>
                </button>
                <button
                  onClick={() => setChartCategory('genre')}
                  className={`flex-1 py-1.5 rounded-xl text-[11px] font-extrabold tracking-tight transition-all ${
                    chartCategory === 'genre'
                      ? 'bg-white text-black shadow-[0_2px_10px_rgba(0,0,0,0.5)] scale-[1.02]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Genres
                </button>
              </div>

              {/* Sub-Filters: Regions (for Top 100 / Albums) OR Genres */}
              {(chartCategory === 'songs' || chartCategory === 'albums') && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {(['Global', 'USA', 'UK', 'Canada'] as const).map(r => (
                    <button
                      key={r}
                      onClick={() => setChartRegion(r)}
                      className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition-all ${
                        chartRegion === r
                          ? 'bg-[#fa2d48] text-white shadow-[0_2px_12px_rgba(250,45,72,0.5)] border border-[#fa2d48]'
                          : 'bg-white/[0.06] backdrop-blur-md text-zinc-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {r === 'Global' ? '🌐 Global' : r === 'USA' ? '🇺🇸 United States' : r === 'UK' ? '🇬🇧 United Kingdom' : '🇨🇦 Canada'}
                    </button>
                  ))}
                </div>
              )}

              {chartCategory === 'genre' && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {(['Rap', 'Pop', 'Country', 'R&B'] as const).map(g => (
                    <button
                      key={g}
                      onClick={() => setChartGenre(g)}
                      className={`px-3.5 py-1 rounded-full text-xs font-bold shrink-0 transition-all ${
                        chartGenre === g
                          ? 'bg-[#fa2d48] text-white shadow-[0_2px_12px_rgba(250,45,72,0.5)] border border-[#fa2d48]'
                          : 'bg-white/[0.06] backdrop-blur-md text-zinc-400 hover:text-white border border-white/10'
                      }`}
                    >
                      {g === 'Rap' ? '🎤 Hip-Hop / Rap' : g === 'Pop' ? '✨ Pop' : g === 'Country' ? '🤠 Country' : '💜 R&B / Soul'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Main Content Area with Glass Layers */}
            <div className="px-4 pt-4 space-y-5 relative z-10">

              {/* City Selector Glass Carousel (When on City Charts) */}
              {chartCategory === 'city' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-zinc-400 px-1">
                    <span className="uppercase tracking-wider text-[10px] font-black text-zinc-400">Metro Hubs</span>
                    <span className="text-[10px] text-zinc-500 font-medium">11 City Charts</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                    {APPLE_MUSIC_CITIES.map(city => {
                      const isSelected = selectedCityId === city.id;
                      const hasNo1 = (artist.unlockedAppleMusicCities || []).includes(city.name);
                      return (
                        <button
                          key={city.id}
                          onClick={() => setSelectedCityId(city.id)}
                          className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 transition-all backdrop-blur-xl border ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#fa2d48]/90 to-[#ff385c]/90 text-white border-white/30 shadow-[0_8px_20px_rgba(250,45,72,0.4)] scale-[1.02]'
                              : 'bg-white/[0.06] text-zinc-300 hover:text-white border-white/10 hover:bg-white/[0.10]'
                          }`}
                        >
                          <span className="text-sm">{city.flag}</span>
                          <span className="font-extrabold">{city.name}</span>
                          {hasNo1 && <span className="text-[10px] text-amber-300">🏆</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* City #1 Unlock Perks Glass Banner */}
              {chartCategory === 'city' && (
                <div className={`p-4 rounded-3xl backdrop-blur-2xl border transition-all ${
                  isCityNo1Unlocked 
                    ? 'bg-gradient-to-br from-emerald-950/60 via-emerald-900/30 to-black/60 border-emerald-400/40 text-emerald-100 shadow-[0_10px_30px_rgba(16,185,129,0.2)]' 
                    : 'bg-white/[0.04] border-white/10 text-zinc-300'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-xl backdrop-blur-md border ${
                      isCityNo1Unlocked ? 'bg-emerald-500/20 border-emerald-400/30' : 'bg-white/10 border-white/10'
                    }`}>
                      {isCityNo1Unlocked ? '🏆' : '📍'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider text-white">
                          {isCityNo1Unlocked ? `${activeCity.name} #1 Unlocked!` : `Target #1 in ${activeCity.name}`}
                        </p>
                        {isCityNo1Unlocked && (
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-400 text-black">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">
                        {isCityNo1Unlocked 
                          ? `+30% radio rotation on ${activeCity.radioStationName || 'local radio'} & +25% tour demand!` 
                          : `${activeCity.headline}. Reach #1 to unlock local radio rotation & ticket surge.`}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Hero Spotlight Glass Card */}
              {featuredChartEntry && (
                <div className="relative rounded-3xl overflow-hidden backdrop-blur-3xl bg-gradient-to-br from-white/[0.12] via-white/[0.05] to-black/60 border border-white/20 p-5 shadow-[0_16px_40px_rgba(0,0,0,0.6)]">
                  {/* Subtle glass gloss highlight reflection */}
                  <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/[0.12] to-transparent pointer-events-none" />

                  <div className="relative z-10 flex items-center gap-4">
                    <div className="w-24 h-24 rounded-2xl overflow-hidden shrink-0 shadow-2xl border border-white/20 bg-zinc-900 relative group">
                      <img 
                        src={featuredChartEntry.isPlayer ? (featuredChartEntry.coverArt || POP_BASE_AVATAR) : getAIChartCoverArt(featuredChartEntry.artistName, APPLE_MUSIC_TWEET_LOGO, featuredChartEntry.title, chartCategory === 'albums')} 
                        alt={featuredChartEntry.title} 
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[9px] font-black text-[#fa2d48] border border-white/10">
                        #1
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-[9px] font-bold text-zinc-300 uppercase tracking-wider">
                        <span>Apple Music</span>
                        <span>•</span>
                        <span className="text-[#fa2d48]">{chartCategory === 'city' ? activeCity.name : chartCategory === 'albums' ? 'Albums' : chartCategory === 'genre' ? chartGenre : chartRegion}</span>
                      </div>

                      <h3 className="text-lg font-black text-white tracking-tight leading-snug truncate">
                        {featuredChartEntry.title}
                      </h3>
                      <p className="text-xs text-zinc-400 font-medium truncate">
                        {featuredChartEntry.artistName}
                      </p>

                      <div className="pt-1 flex items-center gap-2">
                        <button
                          onClick={() => {
                            const songMatch = releasedSongs.find(s => s.title.toLowerCase() === featuredChartEntry.title.toLowerCase());
                            if (songMatch) handleTogglePlaySong(songMatch);
                            else triggerToast(`Now playing preview: ${featuredChartEntry.title}`);
                          }}
                          className="px-4 py-1.5 rounded-full bg-white hover:bg-zinc-200 text-black text-xs font-black flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                        >
                          <Play size={12} fill="currentColor" />
                          <span>Play</span>
                        </button>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {formatNumber(featuredChartEntry.streams)} plays
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Chart List Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-400 px-1">
                  <span className="uppercase tracking-wider text-[10px] font-black">
                    {chartCategory === 'city' 
                      ? `${activeCity.name} Daily 100` 
                      : chartCategory === 'albums' 
                      ? `Top 100 Albums (${chartRegion})` 
                      : chartCategory === 'genre'
                      ? `Top 100 ${chartGenre} (${chartRegion})`
                      : `Top 100 Songs (${chartRegion})`}
                  </span>
                  <span className="text-[10px] text-zinc-500 font-medium">100% Paid Subscribers</span>
                </div>

                {/* Translucent Glass Card List */}
                <div className="rounded-3xl backdrop-blur-2xl bg-white/[0.04] border border-white/10 p-2 shadow-2xl divide-y divide-white/5 space-y-1">
                  {currentChartData.map((entry) => {
                    const isPlayer = entry.isPlayer || entry.artistName.toLowerCase() === artist.name.toLowerCase();
                    const isPlayingThis = playingSong?.title.toLowerCase() === entry.title.toLowerCase() && isPlaying;
                    const isTop3 = entry.rank <= 3;

                    return (
                      <div
                        key={`${entry.id}-${entry.rank}`}
                        onClick={() => {
                          const songMatch = releasedSongs.find(s => s.title.toLowerCase() === entry.title.toLowerCase());
                          if (songMatch) {
                            handleTogglePlaySong(songMatch);
                          } else {
                            triggerToast(`Previewing "${entry.title}" • ${entry.artistName}`);
                          }
                        }}
                        className={`p-2.5 rounded-2xl flex items-center justify-between transition-all cursor-pointer group ${
                          isPlayer 
                            ? 'bg-gradient-to-r from-[#fa2d48]/20 via-white/[0.05] to-transparent border border-[#fa2d48]/40 shadow-[0_0_20px_rgba(250,45,72,0.15)]' 
                            : 'hover:bg-white/[0.08]'
                        }`}
                      >
                        {/* Left: Rank, Cover, Info */}
                        <div className="flex items-center gap-3 min-w-0 flex-1 pr-3">
                          {/* Rank & Trend Delta */}
                          <div className="w-8 flex flex-col items-center justify-center shrink-0">
                            <span className={`text-base font-black leading-none ${
                              isTop3
                                ? 'text-transparent bg-clip-text bg-gradient-to-br from-[#fa2d48] to-[#ff6b8b]'
                                : 'text-white/80'
                            }`}>
                              {entry.rank}
                            </span>
                            <div className="mt-1">
                              {entry.lastRank === null ? (
                                <span className="text-[8px] font-black uppercase text-[#fa2d48] bg-[#fa2d48]/20 px-1 py-0.2 rounded">NEW</span>
                              ) : entry.lastRank > entry.rank ? (
                                <span className="text-[9px] font-black text-emerald-400 flex items-center">▲{entry.lastRank - entry.rank}</span>
                              ) : entry.lastRank < entry.rank ? (
                                <span className="text-[9px] font-black text-rose-400 flex items-center">▼{entry.rank - entry.lastRank}</span>
                              ) : (
                                <span className="text-[10px] text-zinc-600 font-bold">—</span>
                              )}
                            </div>
                          </div>

                          {/* Artwork with Glass Shine */}
                          <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-zinc-900 border border-white/10 relative shadow-md group-hover:scale-105 transition-transform">
                            <img 
                              src={isPlayer ? (entry.coverArt || POP_BASE_AVATAR) : getAIChartCoverArt(entry.artistName, APPLE_MUSIC_TWEET_LOGO, entry.title, chartCategory === 'albums')} 
                              alt={entry.title} 
                              className="w-full h-full object-cover" 
                            />
                            {isPlayingThis && (
                              <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center">
                                <div className="w-3 h-3 rounded-full bg-[#fa2d48] animate-ping" />
                              </div>
                            )}
                          </div>

                          {/* Title & Artist */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h4 className={`text-xs font-black truncate ${isPlayer ? 'text-[#fa2d48]' : 'text-white'} group-hover:text-white transition-colors`}>
                                {entry.title}
                              </h4>
                              {isPlayer && (
                                <span className="px-1.5 py-0.2 rounded-full bg-[#fa2d48] text-white text-[8px] font-black tracking-wider uppercase shrink-0 shadow-xs">
                                  YOU
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] text-zinc-400 truncate mt-0.5 font-medium">
                              {entry.artistName}
                            </p>

                            {/* Apple Audio Badges */}
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-[8px] font-bold px-1.5 py-0.2 rounded bg-white/10 text-zinc-400 border border-white/5 uppercase">
                                Lossless
                              </span>
                              {entry.genre && (
                                <span className="text-[8px] font-bold text-zinc-500">
                                  {entry.genre}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right: Plays count & Action */}
                        <div className="text-right shrink-0 flex items-center gap-2.5">
                          <div className="flex flex-col items-end">
                            <span className="text-xs font-mono font-bold text-white tabular-nums">
                              {formatNumber(entry.streams)}
                            </span>
                            <span className="text-[9px] text-zinc-500 font-semibold">
                              plays
                            </span>
                          </div>

                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerToast(`Apple Music Chart Options: ${entry.title}`);
                            }}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-white/10 active:scale-90 transition-all"
                          >
                            <MoreHorizontal size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* MAIN ARTIST PAGE (Images 2, 3, 4, 5, 6, 7, 8, 14, 15, 17) */
          /* ======================================================== */
          <div className="flex-1 overflow-y-auto custom-scroll pb-28 relative">
            
            {/* Edge-to-Edge Hero Image Banner (Using Artist Profile Pic) */}
            <div className="relative w-full h-[360px] overflow-hidden bg-zinc-950">
              <img 
                src={artist.profilePic || artist.headerPic || POP_BASE_AVATAR} 
                alt={artist.name} 
                className="w-full h-full object-cover object-center"
              />

              {/* Gradient Vignettes: subtle top fade for buttons, bottom fade for name */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-black/25 to-black/30 pointer-events-none" />

              {/* Top Floating Action Bar */}
              <div className="absolute top-3 left-4 right-4 z-20 flex items-center justify-between">
                <button 
                  onClick={onBack}
                  className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <ChevronLeft size={22} className="-ml-0.5" />
                </button>

                <button 
                  onClick={() => setShowActionSheet(true)}
                  className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>

              {/* Bottom Artist Name & Iconic Apple Music Red Play Button */}
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between z-20">
                <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight drop-shadow-xl truncate pr-3">
                  {artist.name}
                </h1>

                {/* Apple Music Floating Play Button */}
                <button 
                  onClick={() => {
                    if (topSongs.length > 0) handleTogglePlaySong(topSongs[0]);
                  }}
                  className="w-14 h-14 rounded-full bg-[#fa2d48] hover:bg-[#ff3b52] flex items-center justify-center text-white shadow-[0_8px_25px_rgba(250,45,72,0.5)] active:scale-90 transition-transform shrink-0"
                >
                  {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
                </button>
              </div>
            </div>

            {/* Content Body Below Hero Banner */}
            <div className="px-5 pt-3 space-y-7">
              
              {/* Latest Release / Pre-Release Feature Card (Images 4, 5, 6, 7) */}
              {latestRelease && (
                <div 
                  onClick={() => setViewingProject(latestRelease)}
                  className="rounded-2xl bg-zinc-950/80 border border-white/10 p-3.5 flex items-center gap-4 cursor-pointer hover:bg-zinc-900 transition-colors shadow-lg active:scale-[0.99]"
                >
                  <img 
                    src={latestRelease.coverArt || POP_BASE_AVATAR} 
                    alt={latestRelease.title} 
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover shadow-md shrink-0 border border-white/10" 
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                      {formatReleaseDateShort(latestRelease.releaseDate)}
                    </p>
                    <h3 className="text-base sm:text-lg font-black text-white truncate flex items-center gap-1.5">
                      {latestRelease.title} <Icons.Explicit size={12} className="text-zinc-500 shrink-0" />
                    </h3>
                    <p className="text-xs text-zinc-400 font-medium">
                      {latestRelease.songs.length} {latestRelease.songs.length === 1 ? 'song' : 'songs'}
                    </p>
                  </div>
                </div>
              )}

              {/* Top Songs Section (Apple Music Mobile Horizontal Carousel of 4 Songs per Column) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-1.5 cursor-pointer">
                    <span>Top Songs</span>
                    <ChevronRight size={18} className="text-zinc-500 stroke-[2.5]" />
                  </h2>
                </div>

                {topSongs.length === 0 ? (
                  <p className="text-xs text-zinc-500 italic py-2">No released songs yet.</p>
                ) : (
                  <div className="flex gap-4 overflow-x-auto custom-scroll pb-2 -mx-5 px-5 snap-x snap-mandatory">
                    {topSongColumns.map((colSongs, colIdx) => (
                      <div 
                        key={colIdx} 
                        className="w-[88%] max-w-[360px] shrink-0 snap-start flex flex-col divide-y divide-white/5"
                      >
                        {colSongs.map((song) => {
                          const isCurrentlyPlaying = playingSong?.id === song.id && isPlaying;
                          const isSingle = song.releaseType === ReleaseType.SINGLE;
                          const isEP = song.releaseType === ReleaseType.EP;
                          const projectSubtitle = song.projectTitle 
                            ? song.projectTitle 
                            : isSingle 
                              ? `${song.title} - Single` 
                              : isEP 
                                ? `${song.title} - EP` 
                                : song.title;
                          const year = song.releaseDate?.year || artist.currentYear;

                          return (
                            <div 
                              key={song.id}
                              onClick={() => handleTogglePlaySong(song)}
                              className="py-2.5 flex items-center justify-between group active:bg-white/5 px-1 rounded-xl transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                                <img 
                                  src={song.coverArt || song.originalCoverArt || POP_BASE_AVATAR} 
                                  alt={song.title} 
                                  className="w-12 h-12 rounded-lg object-cover shadow-sm shrink-0 border border-white/5" 
                                />
                                <div className="min-w-0 flex-1">
                                  <h4 className={`text-sm font-semibold truncate flex items-center gap-1.5 ${
                                    isCurrentlyPlaying ? 'text-[#fa2d48]' : 'text-white'
                                  }`}>
                                    <span className="truncate">{song.title}</span>
                                    <Icons.Explicit size={10} className="text-zinc-500 shrink-0" />
                                  </h4>
                                  <p className="text-xs text-zinc-400 font-normal truncate mt-0.5">
                                    {projectSubtitle} · {year}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShowActionSheet(true);
                                  }}
                                  className="p-1.5 text-zinc-400 hover:text-white active:scale-90"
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

              {/* Albums Section (Images 3, 4, 5, 14) */}
              {albums.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-black text-white tracking-tight">Albums</h2>
                  <div className="flex gap-4 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                    {albums.map((album) => (
                      <div 
                        key={album.id}
                        onClick={() => setViewingProject(album)}
                        className="w-48 sm:w-52 shrink-0 space-y-2 cursor-pointer group"
                      >
                        <div className="aspect-square rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 shadow-lg group-active:scale-95 transition-transform">
                          <img 
                            src={album.coverArt || POP_BASE_AVATAR} 
                            alt={album.title} 
                            className="w-full h-full object-cover" 
                          />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white truncate flex items-center gap-1">
                            {album.title} <Icons.Explicit size={10} className="text-zinc-500 shrink-0" />
                          </p>
                          <p className="text-[11px] font-semibold text-zinc-500">
                            {album.releaseDate?.year || artist.currentYear}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Music Videos Section (Images 3, 8, 11, 12, 13, 14) */}
              {musicVideos.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-black text-white tracking-tight">Music Videos</h2>
                  <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                    {musicVideos.map((mv) => (
                      <div key={mv.id} className="w-56 shrink-0 space-y-1.5 cursor-pointer">
                        <div className="aspect-video rounded-xl overflow-hidden bg-zinc-900 border border-white/10 relative shadow-md">
                          <img src={mv.thumbnail || POP_BASE_AVATAR} alt={mv.title} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                            <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                              <Play size={14} fill="currentColor" />
                            </div>
                          </div>
                        </div>
                        <p className="text-xs font-bold text-white truncate">{mv.title}</p>
                        <p className="text-[11px] font-semibold text-zinc-500">{artist.currentYear}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Artist Playlists Section (Images 8, 14, 15, 17, 18) */}
              <div className="space-y-3">
                <h2 className="text-lg font-black text-white tracking-tight">Artist Playlists</h2>
                <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                  {/* Playlist 1: Essentials */}
                  <div 
                    onClick={() => triggerToast(`Opening ${artist.name} Essentials`)}
                    className="w-40 shrink-0 space-y-1.5 cursor-pointer"
                  >
                    <div className="aspect-square rounded-2xl overflow-hidden bg-gradient-to-b from-[#fcd34d] to-[#f59e0b] border border-white/10 relative shadow-md flex flex-col justify-between p-2.5">
                      <div className="flex items-center justify-between text-black text-[9px] font-black uppercase tracking-wider">
                        <span>Essentials</span>
                        <span>Music</span>
                      </div>
                      <div className="w-full h-24 rounded-lg overflow-hidden mt-auto">
                        <img src={artist.profilePic || POP_BASE_AVATAR} alt="Essentials" className="w-full h-full object-cover" />
                      </div>
                    </div>
                    <p className="text-xs font-bold text-white truncate">{artist.name} Essentials</p>
                    <p className="text-[11px] text-zinc-500">Apple Music</p>
                  </div>

                  {/* Playlist 2: Summertime Sounds */}
                  <div 
                    onClick={() => triggerToast(`Opening ${artist.name}'s Summertime Sounds`)}
                    className="w-40 shrink-0 space-y-1.5 cursor-pointer"
                  >
                    <div className="aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-pink-300 via-purple-300 to-indigo-300 border border-white/10 relative shadow-md flex flex-col justify-between p-2.5">
                      <div className="flex items-center justify-between text-purple-900 text-[8px] font-black uppercase tracking-wider">
                        <span>Summertime Sounds</span>
                        <span>Music</span>
                      </div>
                      <div className="w-full h-24 rounded-lg overflow-hidden mt-auto grayscale contrast-125">
                        <img src={artist.profilePic || POP_BASE_AVATAR} alt="Summer" className="w-full h-full object-cover" />
                      </div>
                    </div>
                    <p className="text-xs font-bold text-white truncate">{artist.name}'s Summertime Sounds</p>
                    <p className="text-[11px] text-zinc-500">Apple Music Summertime Sounds</p>
                  </div>

                  {/* Playlist 3: Set List */}
                  <div 
                    onClick={() => triggerToast(`Opening ${artist.name}'s Set List`)}
                    className="w-40 shrink-0 space-y-1.5 cursor-pointer"
                  >
                    <div className="aspect-square rounded-2xl overflow-hidden bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 border border-white/10 relative shadow-md flex flex-col justify-between p-2.5">
                      <div className="flex items-center justify-between text-amber-950 text-[9px] font-black uppercase tracking-wider">
                        <span>Set List</span>
                        <span>Music</span>
                      </div>
                      <div className="w-full h-24 rounded-lg overflow-hidden mt-auto">
                        <img src={artist.profilePic || artist.headerPic || POP_BASE_AVATAR} alt="Set List" className="w-full h-full object-cover" />
                      </div>
                    </div>
                    <p className="text-xs font-bold text-white truncate">{artist.name}'s Tour Set List</p>
                    <p className="text-[11px] text-zinc-500">Apple Music Pop</p>
                  </div>
                </div>
              </div>

              {/* Singles & EPs Section (Images 15, 17, 18) */}
              {singlesAndEPs.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-black text-white tracking-tight">Singles & EPs</h2>
                  <div className="flex gap-4 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                    {singlesAndEPs.map((single) => (
                      <div 
                        key={single.id}
                        onClick={() => setViewingProject(single)}
                        className="w-40 shrink-0 space-y-2 cursor-pointer group"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden bg-zinc-900 border border-white/10 shadow-md group-active:scale-95 transition-transform">
                          <img 
                            src={single.coverArt || POP_BASE_AVATAR} 
                            alt={single.title} 
                            className="w-full h-full object-cover" 
                          />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white truncate">
                            {single.title} - Single
                          </p>
                          <p className="text-[11px] font-semibold text-zinc-500">
                            {single.releaseDate?.year || artist.currentYear}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Appears On Section (Images 15, 18) */}
              {appearsOnSongs.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-lg font-black text-white tracking-tight">Appears On</h2>
                  <div className="flex gap-4 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                    {appearsOnSongs.map((collab) => (
                      <div 
                        key={collab.id}
                        onClick={() => handleTogglePlaySong(collab)}
                        className="w-40 shrink-0 space-y-2 cursor-pointer group"
                      >
                        <div className="aspect-square rounded-xl overflow-hidden bg-zinc-900 border border-white/10 shadow-md group-active:scale-95 transition-transform">
                          <img 
                            src={collab.coverArt || collab.originalCoverArt || POP_BASE_AVATAR} 
                            alt={collab.title} 
                            className="w-full h-full object-cover" 
                          />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white truncate">{collab.title}</p>
                          <p className="text-[11px] font-semibold text-zinc-500 truncate">
                            {collab.featuredArtists?.length ? `feat. ${collab.featuredArtists.join(', ')}` : (collab.primaryArtist || 'Collaboration')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* More to Hear Section (Images 12, 16) */}
              <div className="space-y-3">
                <h2 className="text-lg font-black text-white tracking-tight">More to Hear</h2>
                <div className="flex gap-3 overflow-x-auto custom-scroll pb-2 -mx-5 px-5">
                  <div 
                    onClick={() => triggerToast(`Streaming ${artist.name} on The Zane Lowe Show`)}
                    className="w-48 shrink-0 space-y-1.5 cursor-pointer"
                  >
                    <div className="aspect-square rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 relative shadow-md">
                      <img src={artist.profilePic || POP_BASE_AVATAR} alt="Zane Lowe" className="w-full h-full object-cover" />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/60 text-[9px] font-black uppercase text-white backdrop-blur-md">
                        Music
                      </div>
                      <div className="absolute bottom-2 left-2 right-2 text-white text-xs font-black drop-shadow">
                        {artist.name} & Zane Lowe
                      </div>
                    </div>
                    <p className="text-xs font-bold text-white truncate">{artist.name}: The Zane Lowe Show</p>
                    <p className="text-[11px] text-zinc-500">The Zane Lowe Show</p>
                  </div>
                </div>
              </div>

              {/* About [Artist Name] Section (Image 2) */}
              <div className="space-y-4 pt-4 border-t border-white/5">
                <h2 className="text-xl font-black text-white tracking-tight">About {artist.name}</h2>
                
                {/* Artist Bio Quote with MORE expander */}
                <div className="space-y-1">
                  <p className={`text-sm text-zinc-300 font-medium leading-relaxed italic ${isBioExpanded ? '' : 'line-clamp-3'}`}>
                    "{artist.name} has emerged as one of the defining voices of modern {artist.mainGenre.toLowerCase()} music, blending infectious melodies, unapologetic songwriting, and world-class production. Born in {birthYear}, {artist.gender === Gender.FEMALE ? 'she' : 'he'} has captured over {formatNumber(artist.stats.appleMusicStreams || 0)} streams across Apple Music worldwide."
                  </p>
                  <button 
                    onClick={() => setIsBioExpanded(!isBioExpanded)}
                    className="text-[11px] font-black uppercase text-zinc-400 hover:text-white"
                  >
                    {isBioExpanded ? 'LESS' : 'MORE'}
                  </button>
                </div>

                {/* Metadata List: From, Born, Genre */}
                <div className="space-y-4 pt-2">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">From</p>
                    <p className="text-sm font-bold text-white">{artistLocation}</p>
                  </div>

                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Born</p>
                    <p className="text-sm font-bold text-white">{birthMonthName} {birthDayNumber}, {birthYear}</p>
                  </div>

                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Genre</p>
                    <p className="text-sm font-bold text-white">{artist.mainGenre}</p>
                  </div>
                </div>
              </div>

              {/* Similar Artists > Section (Image 2) */}
              <div className="space-y-3 pt-2">
                <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-1">
                  Similar Artists <ChevronRight size={18} className="text-zinc-500" />
                </h2>
                <div className="flex gap-4 overflow-x-auto custom-scroll pb-4 -mx-5 px-5">
                  {similarArtists.map((sim, i) => (
                    <div key={i} className="w-20 shrink-0 flex flex-col items-center space-y-1.5 cursor-pointer">
                      <div className="w-20 h-20 rounded-full overflow-hidden bg-zinc-900 border border-white/10 shadow-md">
                        <img src={sim.photo} alt={sim.name} className="w-full h-full object-cover" />
                      </div>
                      <p className="text-xs font-semibold text-white text-center truncate w-full">
                        {sim.name}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* FLOATING MINI-PLAYER (Plays simulated audio track) */}
        {/* ======================================================== */}
        {playingSong && (
          <div className="absolute bottom-[60px] left-3 right-3 z-40 bg-[#1c1c1e]/95 backdrop-blur-xl border border-white/10 rounded-2xl p-2 flex items-center justify-between shadow-2xl animate-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
              <img 
                src={playingSong.coverArt || playingSong.originalCoverArt || POP_BASE_AVATAR} 
                alt={playingSong.title} 
                className="w-10 h-10 rounded-lg object-cover shadow-md shrink-0 border border-white/10" 
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-white truncate flex items-center gap-1">
                  {playingSong.title} <Icons.Explicit size={9} className="text-zinc-500 shrink-0" />
                </h4>
                <p className="text-[11px] text-zinc-400 font-medium truncate">{artist.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button 
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center active:scale-90 transition-transform"
              >
                {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
              </button>
              <button 
                onClick={() => {
                  const idx = topSongs.findIndex(s => s.id === playingSong.id);
                  const next = topSongs[(idx + 1) % topSongs.length] || playingSong;
                  setPlayingSong(next);
                  setIsPlaying(true);
                }}
                className="p-1.5 text-zinc-300 hover:text-white"
              >
                <SkipForward size={18} />
              </button>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* BOTTOM iOS APPLE MUSIC TAB BAR */}
        {/* ======================================================== */}
        <div className="h-[60px] w-full bg-[#121212]/95 backdrop-blur-xl border-t border-white/10 flex items-center justify-around px-2 shrink-0 z-40">
          <button 
            onClick={() => {
              setViewingProject(null);
              setActiveTab('listenNow');
            }}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeTab === 'listenNow' ? 'text-[#fa2d48]' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Home size={19} />
            <span className="text-[9px] font-bold">Listen Now</span>
          </button>

          <button 
            onClick={() => {
              setViewingProject(null);
              setActiveTab('browse');
              triggerToast("Browse Top Playlists");
            }}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeTab === 'browse' ? 'text-[#fa2d48]' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Compass size={19} />
            <span className="text-[9px] font-bold">Browse</span>
          </button>

          <button 
            onClick={() => {
              setViewingProject(null);
              setActiveTab('radio');
              triggerToast("Apple Music 1 Radio Live");
            }}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeTab === 'radio' ? 'text-[#fa2d48]' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Radio size={19} />
            <span className="text-[9px] font-bold">Radio</span>
          </button>

          <button 
            onClick={() => {
              setViewingProject(null);
              setActiveTab('charts');
            }}
            className={`flex flex-col items-center gap-1 transition-colors ${
              activeTab === 'charts' ? 'text-[#fa2d48]' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <BarChart2 size={19} />
            <span className="text-[9px] font-bold">Charts</span>
          </button>

          <button 
            onClick={() => triggerToast("Search your catalog")}
            className="flex flex-col items-center gap-1 text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <Search size={19} />
            <span className="text-[9px] font-bold">Search</span>
          </button>
        </div>

        {/* Bottom Home Indicator Bar */}
        <div className="h-4 w-full bg-[#121212] flex items-center justify-center shrink-0">
          <div className="w-32 h-1 bg-white/30 rounded-full" />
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

    </div>
  );
};

export default AppleMusicApp;
