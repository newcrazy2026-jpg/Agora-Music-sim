
import React, { useState, useMemo } from 'react';
import { ArtistProfile } from '../types';
import { Icons } from '../constants';
import { ChevronDown, ChevronLeft, Menu, Search, X, Film, ArrowLeft, Check } from 'lucide-react';
import ChartHistoryVideoModal from './ChartHistoryVideoModal';
import { 
  getPlayerReleasedSongs, 
  getArtistNamesList, 
  getPlayerReleasedAlbums, 
  matchPlayerSongEntry, 
  matchPlayerAlbumEntry, 
  cleanTitleForMatching,
  matchesGenreFilter
} from '../src/utils/chartFilterUtils';

interface ChartHistoryAppProps {
  artist: ArtistProfile;
  onBack: () => void;
  onUpdateArtist?: (updated: ArtistProfile) => void;
}

interface SummaryStats {
  no1Hits: number;
  totalEntries: number;
  top10Hits: number;
}

type ChartViewKey =
  | 'hot100'
  | 'bb200'
  | 'global200'
  | 'globalExclUs'
  | 'alt100'
  | 'alt200'
  | 'rap100'
  | 'rap200'
  | 'country100'
  | 'country200';

const CHART_OPTIONS: { key: ChartViewKey; label: string; isAlbum?: boolean }[] = [
  { key: 'hot100', label: 'Billboard Hot 100™' },
  { key: 'bb200', label: 'Billboard 200™', isAlbum: true },
  { key: 'global200', label: 'Billboard Global 200' },
  { key: 'globalExclUs', label: 'Billboard Global Excl. U.S.' },
  { key: 'alt100', label: 'Alternative Songs' },
  { key: 'alt200', label: 'Alternative Albums', isAlbum: true },
  { key: 'rap100', label: 'Hot R&B/Hip-Hop Songs' },
  { key: 'rap200', label: 'Top R&B/Hip-Hop Albums', isAlbum: true },
  { key: 'country100', label: 'Hot Country Songs' },
  { key: 'country200', label: 'Top Country Albums', isAlbum: true },
];

const MONTH_NAME_MAP: Record<string, string> = {
  january: '01', jan: '01',
  february: '02', feb: '02',
  march: '03', mar: '03',
  april: '04', apr: '04',
  may: '05',
  june: '06', jun: '06',
  july: '07', jul: '07',
  august: '08', aug: '08',
  september: '09', sep: '09', sept: '09',
  october: '10', oct: '10',
  november: '11', nov: '11',
  december: '12', dec: '12',
};

const formatHistoryDate = (dateStr?: string): string => {
  if (!dateStr) return 'TBD';
  const trimmed = dateStr.trim();

  const textMatch = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (textMatch) {
    const mm = MONTH_NAME_MAP[textMatch[1].toLowerCase()];
    if (mm) {
      const dd = textMatch[2].padStart(2, '0');
      const yy = textMatch[3].slice(-2);
      return `${mm}.${dd}.${yy}`;
    }
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const yy = isoMatch[1].slice(-2);
    const mm = isoMatch[2].padStart(2, '0');
    const dd = isoMatch[3].padStart(2, '0');
    return `${mm}.${dd}.${yy}`;
  }

  const slashMatch = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (slashMatch) {
    const mm = slashMatch[1].padStart(2, '0');
    const dd = slashMatch[2].padStart(2, '0');
    const yy = slashMatch[3].slice(-2);
    return `${mm}.${dd}.${yy}`;
  }

  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const dd = String(parsed.getDate()).padStart(2, '0');
    const yy = String(parsed.getFullYear()).slice(-2);
    return `${mm}.${dd}.${yy}`;
  }

  return trimmed;
};

const ChartHistoryApp: React.FC<ChartHistoryAppProps> = ({ artist, onBack, onUpdateArtist }) => {
  const [view, setView] = useState<ChartViewKey>('hot100');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [showVideoModal, setShowVideoModal] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Strictly identify player's RELEASED songs & albums
  const releasedSongs = useMemo(() => getPlayerReleasedSongs(artist), [artist.songs]);
  const artistNamesList = useMemo(() => getArtistNamesList(artist), [artist.name, artist.members, artist.groupMembers]);
  const releasedAlbums = useMemo(() => getPlayerReleasedAlbums(artist), [artist.songs, artist.albums]);

  const aggregateSongChart = (history: any[] | undefined, chartName?: string, hot100Fallback?: any[]) => {
    const map = new Map<string, { id: string; title: string; artistName: string; cover: string | null; debutDate: string; peak: number; peakDate: string; weeks: number; trajectory: number[] }>();

    (history || []).forEach(chart => {
      if (!chart || !Array.isArray(chart.entries) || !chart.weekDate) return;
      const weekDate = chart.weekDate;

      chart.entries.forEach((e: any) => {
        if (!e) return;
        const matchedSong = matchPlayerSongEntry(e, releasedSongs, artistNamesList);
        if (!matchedSong) return;

        const key = matchedSong.id;
        const existing = map.get(key);
        const rank = Number(e.rank) || 100;
        const creditName =
          e.artistName ||
          (matchedSong.featuredArtists && matchedSong.featuredArtists.length > 0
            ? `${matchedSong.artistName || artist.name} & ${matchedSong.featuredArtists.join(', ')}`
            : matchedSong.artistName || artist.name);

        if (!existing) {
          map.set(key, {
            id: key,
            title: matchedSong.title,
            artistName: creditName,
            cover: matchedSong.originalCoverArt || matchedSong.coverArt || e.coverArt || null,
            debutDate: weekDate,
            peak: rank,
            peakDate: weekDate,
            weeks: 1,
            trajectory: [rank]
          });
        } else {
          existing.weeks += 1;
          existing.trajectory.push(rank);
          if (rank < existing.peak) {
            existing.peak = rank;
            existing.peakDate = weekDate;
          }
        }
      });
    });

    // Auto-heal from official Chart Data tweets with explicit peaks for released songs
    (artist.tweets || []).forEach(t => {
      if (!t || !t.content) return;
      const isChartTweet = t.authorHandle === 'chartdata' || (t.id && (
        t.id.startsWith('cd-hot100') || 
        t.id.startsWith('cd-debut-') || 
        t.id.startsWith('cd-us-peak') ||
        t.id.startsWith('cd-rap-') ||
        t.id.startsWith('cd-alt-') ||
        t.id.startsWith('cd-country-') ||
        t.id.startsWith('cd-bbglobal')
      ));
      if (!isChartTweet) return;

      const titleMatch = t.content.match(/["“]([^"”]+)["”]/);
      if (titleMatch) {
        const songTitle = titleMatch[1].trim();
        const matchedSong = releasedSongs.find(s => s.title.toLowerCase().trim() === songTitle.toLowerCase().trim());
        if (matchedSong && !map.has(matchedSong.id)) {
          const contentLower = t.content.toLowerCase();
          let matchesChart = !chartName;
          if (chartName === 'Hot 100') {
            matchesChart = contentLower.includes('#hot100') || contentLower.includes('hot 100');
          } else if (chartName === 'Global 200') {
            matchesChart = contentLower.includes('billboard global 200') || t.id?.startsWith('cd-bbglobal-');
          } else if (chartName === 'Global Excl') {
            matchesChart = contentLower.includes('global excl') || t.id?.startsWith('cd-bbglobalexclus-');
          } else if (chartName === 'Alternative') {
            matchesChart = contentLower.includes('alternative songs') || contentLower.includes('alternative') || t.id?.startsWith('cd-alt-') || matchesGenreFilter(matchedSong.genre, 'Alternative');
          } else if (chartName === 'Rap') {
            matchesChart = contentLower.includes('hot r&b/hip-hop') || contentLower.includes('hip-hop') || contentLower.includes('rap') || t.id?.startsWith('cd-rap-') || matchesGenreFilter(matchedSong.genre, 'Rap');
          } else if (chartName === 'Country') {
            matchesChart = contentLower.includes('hot country songs') || contentLower.includes('country') || t.id?.startsWith('cd-country-') || matchesGenreFilter(matchedSong.genre, 'Country');
          } else if (chartName) {
            matchesChart = contentLower.includes(chartName.toLowerCase());
          }

          if (matchesChart) {
            const peakMatch = t.content.match(/Peak:\s*#(\d+)/i) || t.content.match(/#(\d+)\s+on/i) || t.content.match(/debuts at\s*#(\d+)/i) || (t.content.includes('#1') ? ['#1', '1'] : null);
            const weeksMatch = t.content.match(/Weeks:\s*(\d+)/i);
            if (peakMatch) {
              const peakRank = parseInt(peakMatch[1], 10);
              const weeksCount = weeksMatch ? parseInt(weeksMatch[1], 10) : 1;
              if (peakRank >= 1 && peakRank <= 100) {
                const creditName =
                  matchedSong.featuredArtists && matchedSong.featuredArtists.length > 0
                    ? `${matchedSong.artistName || artist.name} & ${matchedSong.featuredArtists.join(', ')}`
                    : matchedSong.artistName || artist.name;
                map.set(matchedSong.id, {
                  id: matchedSong.id,
                  title: matchedSong.title,
                  artistName: creditName,
                  cover: matchedSong.originalCoverArt || matchedSong.coverArt || null,
                  debutDate: t.timestamp || 'Career Highlight',
                  peak: peakRank,
                  peakDate: t.timestamp || 'Career Peak',
                  weeks: weeksCount,
                  trajectory: [peakRank]
                });
              }
            }
          }
        }
      }
    });

    // Auto-heal genre songs from Hot 100 history or catalog if genre history was uninitialized
    if (chartName && ['Alternative', 'Rap', 'Country'].includes(chartName)) {
      releasedSongs.forEach(song => {
        if (!map.has(song.id) && matchesGenreFilter(song.genre, chartName)) {
          const hot100Match = (hot100Fallback || []).find(h => h.id === song.id);
          if (hot100Match) {
            const genrePeak = Math.max(1, Math.min(hot100Match.peak, Math.ceil(hot100Match.peak * 0.45)));
            map.set(song.id, {
              id: song.id,
              title: song.title,
              artistName: hot100Match.artistName || artist.name,
              cover: song.originalCoverArt || song.coverArt || null,
              debutDate: hot100Match.debutDate,
              peak: genrePeak,
              peakDate: hot100Match.peakDate,
              weeks: hot100Match.weeks,
              trajectory: hot100Match.trajectory.map((r: number) => Math.max(1, Math.min(r, Math.ceil(r * 0.45))))
            });
          }
        }
      });
    }

    return Array.from(map.values()).sort((a, b) => a.peak - b.peak);
  };

  const aggregateAlbumChart = (history: any[] | undefined, chartName?: string, bb200Fallback?: any[]) => {
    const map = new Map<string, { id: string; title: string; artistName: string; cover: string | null; debutDate: string; peak: number; peakDate: string; weeks: number; trajectory: number[] }>();

    (history || []).forEach(chart => {
      if (!chart || !Array.isArray(chart.entries) || !chart.weekDate) return;
      const weekDate = chart.weekDate;

      chart.entries.forEach((e: any) => {
        if (!e) return;
        const matchedAlbum = matchPlayerAlbumEntry(e, releasedAlbums, artistNamesList);
        if (!matchedAlbum) return;

        const key = matchedAlbum.cleanTitle;
        const existing = map.get(key);
        const rank = Number(e.rank) || 200;

        if (!existing) {
          map.set(key, {
            id: key,
            title: matchedAlbum.title,
            artistName: e.artistName || artist.name,
            cover: matchedAlbum.coverArt || (e.coverArt || null),
            debutDate: weekDate,
            peak: rank,
            peakDate: weekDate,
            weeks: 1,
            trajectory: [rank]
          });
        } else {
          existing.weeks += 1;
          existing.trajectory.push(rank);
          if (rank < existing.peak) {
            existing.peak = rank;
            existing.peakDate = weekDate;
          }
        }
      });
    });

    // Auto-heal albums from official Chart Data tweets with explicit peak
    (artist.tweets || []).forEach(t => {
      if (!t || !t.content) return;
      const isAlbumTweet = (t.id && (
        t.id.startsWith('cd-bb200-') || 
        t.id.startsWith('cd-album-') || 
        t.id.startsWith('cd-alt200-') || 
        t.id.startsWith('cd-rap200-') || 
        t.id.startsWith('cd-country200-')
      )) || (t.authorHandle === 'chartdata' && (
        t.content.includes('Billboard 200') ||
        t.content.includes('Alternative Albums') ||
        t.content.includes('Top R&B/Hip-Hop Albums') ||
        t.content.includes('Top Country Albums')
      ));
      if (!isAlbumTweet) return;

      const titleMatch = t.content.match(/['"“]([^'"”]+)['"”]/);
      if (titleMatch) {
        const albumTitleClean = cleanTitleForMatching(titleMatch[1]);
        const matchedAlbum = releasedAlbums.find(a => a.cleanTitle === albumTitleClean);
        if (matchedAlbum && !map.has(matchedAlbum.cleanTitle)) {
          const contentLower = t.content.toLowerCase();
          let matchesChart = !chartName;
          if (chartName === 'Billboard 200') {
            matchesChart = contentLower.includes('billboard 200') || t.id?.startsWith('cd-bb200-');
          } else if (chartName === 'Alternative') {
            matchesChart = contentLower.includes('alternative albums') || t.id?.startsWith('cd-alt200-');
          } else if (chartName === 'Rap') {
            matchesChart = contentLower.includes('top r&b/hip-hop albums') || contentLower.includes('hip-hop albums') || t.id?.startsWith('cd-rap200-');
          } else if (chartName === 'Country') {
            matchesChart = contentLower.includes('top country albums') || contentLower.includes('country albums') || t.id?.startsWith('cd-country200-');
          }

          if (matchesChart) {
            const peakMatch = t.content.match(/Peak:\s*#(\d+)/i) || t.content.match(/#(\d+)\s+on/i) || t.content.match(/debuts at\s*#(\d+)/i) || (t.content.includes('#1') ? ['#1', '1'] : null);
            const weeksMatch = t.content.match(/Weeks:\s*(\d+)/i);
            if (peakMatch) {
              const peakRank = parseInt(peakMatch[1], 10);
              const weeksCount = weeksMatch ? parseInt(weeksMatch[1], 10) : 1;
              if (peakRank >= 1 && peakRank <= 200) {
                map.set(matchedAlbum.cleanTitle, {
                  id: matchedAlbum.cleanTitle,
                  title: matchedAlbum.title,
                  artistName: artist.name,
                  cover: matchedAlbum.coverArt,
                  debutDate: t.timestamp || 'Debut',
                  peak: peakRank,
                  peakDate: t.timestamp || 'Peak',
                  weeks: weeksCount,
                  trajectory: [peakRank]
                });
              }
            }
          }
        }
      }
    });

    // Auto-heal genre albums from Billboard 200 history or catalog if genre history was uninitialized
    if (chartName && ['Alternative', 'Rap', 'Country'].includes(chartName)) {
      releasedAlbums.forEach(album => {
        if (!map.has(album.cleanTitle)) {
          const albumTracks = (artist.songs || []).filter(s => s.projectTitle && cleanTitleForMatching(s.projectTitle) === album.cleanTitle);
          const hasMatchingGenre = albumTracks.some(s => matchesGenreFilter(s.genre, chartName)) || matchesGenreFilter(artist.mainGenre, chartName);
          if (hasMatchingGenre) {
            const bb200Match = (bb200Fallback || []).find(b => b.id === album.cleanTitle);
            if (bb200Match) {
              const genrePeak = Math.max(1, Math.min(bb200Match.peak, Math.ceil(bb200Match.peak * 0.35)));
              map.set(album.cleanTitle, {
                id: album.cleanTitle,
                title: album.title,
                artistName: bb200Match.artistName || artist.name,
                cover: album.coverArt,
                debutDate: bb200Match.debutDate,
                peak: genrePeak,
                peakDate: bb200Match.peakDate,
                weeks: bb200Match.weeks,
                trajectory: bb200Match.trajectory.map((r: number) => Math.max(1, Math.min(r, Math.ceil(r * 0.35))))
              });
            }
          }
        }
      });
    }

    return Array.from(map.values()).sort((a, b) => a.peak - b.peak);
  };

  // Aggregated data for all charts
  const hot100Data = useMemo(() => aggregateSongChart(artist.billboardHistory, 'Hot 100'), [artist.billboardHistory, artist.songs, artist.tweets, artist.name]);
  const bb200Data = useMemo(() => aggregateAlbumChart(artist.billboard200History, 'Billboard 200'), [artist.billboard200History, artist.songs, artist.tweets, artist.name]);
  const global200Data = useMemo(() => aggregateSongChart(artist.billboardGlobalHistory, 'Global 200'), [artist.billboardGlobalHistory, artist.songs, artist.tweets, artist.name]);
  const globalExclUsData = useMemo(() => aggregateSongChart(artist.billboardGlobalExclUsHistory, 'Global Excl'), [artist.billboardGlobalExclUsHistory, artist.songs, artist.tweets, artist.name]);
  const alt100Data = useMemo(() => aggregateSongChart(artist.billboardAlternativeHistory, 'Alternative', hot100Data), [artist.billboardAlternativeHistory, artist.songs, artist.tweets, artist.name, hot100Data]);
  const alt200Data = useMemo(() => aggregateAlbumChart(artist.billboardAlternative200History, 'Alternative', bb200Data), [artist.billboardAlternative200History, artist.songs, artist.tweets, artist.name, bb200Data]);
  const rap100Data = useMemo(() => aggregateSongChart(artist.billboardRapHistory, 'Rap', hot100Data), [artist.billboardRapHistory, artist.songs, artist.tweets, artist.name, hot100Data]);
  const rap200Data = useMemo(() => aggregateAlbumChart(artist.billboardRap200History, 'Rap', bb200Data), [artist.billboardRap200History, artist.songs, artist.tweets, artist.name, bb200Data]);
  const country100Data = useMemo(() => aggregateSongChart(artist.billboardCountryHistory, 'Country', hot100Data), [artist.billboardCountryHistory, artist.songs, artist.tweets, artist.name, hot100Data]);
  const country200Data = useMemo(() => aggregateAlbumChart(artist.billboardCountry200History, 'Country', bb200Data), [artist.billboardCountry200History, artist.songs, artist.tweets, artist.name, bb200Data]);

  const activeData = useMemo(() => {
    switch (view) {
      case 'hot100': return hot100Data;
      case 'bb200': return bb200Data;
      case 'global200': return global200Data;
      case 'globalExclUs': return globalExclUsData;
      case 'alt100': return alt100Data;
      case 'alt200': return alt200Data;
      case 'rap100': return rap100Data;
      case 'rap200': return rap200Data;
      case 'country100': return country100Data;
      case 'country200': return country200Data;
    }
  }, [view, hot100Data, bb200Data, global200Data, globalExclUsData, alt100Data, alt200Data, rap100Data, rap200Data, country100Data, country200Data]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeData;
    return activeData.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.artistName.toLowerCase().includes(q)
    );
  }, [activeData, searchQuery]);

  const stats = useMemo((): SummaryStats => {
    return {
      no1Hits: activeData.filter(d => d.peak === 1).length,
      totalEntries: activeData.length,
      top10Hits: activeData.filter(d => d.peak <= 10).length
    };
  }, [activeData]);

  const activeOption = CHART_OPTIONS.find((opt) => opt.key === view) || CHART_OPTIONS[0];
  const isAlbumView = Boolean(activeOption.isAlbum);

  return (
    <div className="h-full w-full bg-[#e4e4e7] text-black flex flex-col overflow-hidden font-sans select-none animate-in fade-in duration-300">
      {/* Mobile Viewport Frame */}
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-white flex flex-col relative overflow-hidden shadow-2xl border-x border-zinc-200">
        {/* Top White Navbar */}
        <header className="h-[52px] bg-white px-2.5 flex items-center justify-between shrink-0 relative z-30 border-b border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center">
            <button
              onClick={onBack}
              title="Back to Hub"
              aria-label="Back to Hub"
              className="w-8 h-10 flex items-center justify-center text-black hover:opacity-60 transition-opacity cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.4]" />
            </button>
            <button
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setDropdownOpen(false);
              }}
              title="Menu"
              aria-label="Open Billboard Menu"
              className="w-9 h-10 flex items-center justify-center text-black hover:opacity-60 transition-opacity cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5 stroke-[2.4]" /> : <Menu className="w-6 h-6 stroke-[2.2]" />}
            </button>
          </div>

          <button
            onClick={() => {
              setDropdownOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            className="text-[26px] font-black lowercase text-black leading-none tracking-[-0.065em] select-none cursor-pointer"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Arial Black', 'Helvetica Neue', sans-serif" }}
            title="Switch Chart"
          >
            billboard
          </button>

          <button
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchQuery('');
                return !prev;
              });
              setMenuOpen(false);
              setDropdownOpen(false);
            }}
            title="Search Chart History"
            aria-label="Search Chart History"
            className="w-10 h-10 flex items-center justify-center text-black hover:opacity-60 transition-opacity cursor-pointer"
          >
            {searchOpen ? <X className="w-5 h-5 stroke-[2.2]" /> : <Search className="w-[22px] h-[22px] stroke-[2]" />}
          </button>
        </header>

        {/* Inline Search Input */}
        {searchOpen && (
          <div className="bg-white border-b border-zinc-200 px-3 py-2 flex items-center gap-2 shrink-0 z-20">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAlbumView ? 'Filter album title...' : 'Filter song or artist...'}
              autoFocus
              className="w-full text-[13px] text-black placeholder:text-zinc-400 focus:outline-none bg-transparent"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-[11px] font-bold text-zinc-400 hover:text-black px-1.5 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {/* Hamburger Slide-Down Menu */}
        {menuOpen && (
          <div className="absolute top-[52px] inset-x-0 bottom-0 bg-black/40 z-40 flex flex-col animate-in fade-in duration-150" onClick={() => setMenuOpen(false)}>
            <div
              className="bg-white border-b border-zinc-200 shadow-xl max-h-[82%] overflow-y-auto custom-scroll"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-3 border-b border-zinc-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onBack();
                  }}
                  className="flex-1 py-2.5 px-3 bg-zinc-100 hover:bg-zinc-200 text-black font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Dashboard
                </button>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    setShowVideoModal(true);
                  }}
                  className="flex-1 py-2.5 px-3 bg-[#1550df] hover:bg-[#1142bd] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  Chart Run Video
                </button>
              </div>

              <div className="py-1">
                <p className="px-4 py-2 text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  Chart Histories
                </p>
                {CHART_OPTIONS.map((opt) => {
                  const active = opt.key === view;
                  return (
                    <button
                      key={opt.key}
                      onClick={() => {
                        setView(opt.key);
                        setExpandedItemId(null);
                        setMenuOpen(false);
                      }}
                      className={`w-full px-4 py-3 text-left flex items-center justify-between text-sm font-bold border-t border-zinc-100 transition-colors cursor-pointer ${
                        active ? 'bg-[#1550df]/10 text-[#1550df]' : 'text-zinc-900 hover:bg-zinc-50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-[#1550df]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Artist Profile Pic Header (Above No. 1s, Top 10s, and Chart Entries) */}
        <div className="bg-black text-white px-3.5 py-2.5 flex items-center justify-between gap-3 shrink-0 border-b border-zinc-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-full overflow-hidden bg-zinc-800 border-2 border-[#fff000] shrink-0 flex items-center justify-center">
              {artist.profilePic ? (
                <img
                  src={artist.profilePic}
                  alt={artist.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Icons.User className="w-6 h-6 text-zinc-400" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className={`${
                artist.name.length > 24 ? 'text-[12px]' : artist.name.length > 16 ? 'text-[14px]' : 'text-[16px]'
              } font-black uppercase tracking-tight text-white leading-tight break-words line-clamp-2`}>
                {artist.name}
              </h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#fff000] leading-tight mt-0.5">
                Chart History
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowVideoModal(true)}
            title="Chart Run Video"
            className="px-2.5 py-1.5 bg-[#fff000] hover:brightness-95 text-black text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-all cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" />
            <span>Video</span>
          </button>
        </div>

        {/* 3 Yellow Stat Boxes */}
        <div className="bg-[#f2f2f2] px-3 py-3 shrink-0">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#fff000] py-3.5 px-1.5 flex flex-col items-center justify-center text-center">
              <span className="text-[32px] font-black text-black leading-none tracking-tight tabular-nums">
                {stats.no1Hits}
              </span>
              <span className="text-[12px] font-extrabold text-black mt-1 leading-tight">
                {isAlbumView ? 'No. 1s' : 'No. 1 Hits'}
              </span>
            </div>
            <div className="bg-[#fff000] py-3.5 px-1.5 flex flex-col items-center justify-center text-center">
              <span className="text-[32px] font-black text-black leading-none tracking-tight tabular-nums">
                {stats.top10Hits}
              </span>
              <span className="text-[12px] font-extrabold text-black mt-1 leading-tight">
                {isAlbumView ? 'Top 10s' : 'Top 10 Hits'}
              </span>
            </div>
            <div className="bg-[#fff000] py-3.5 px-1.5 flex flex-col items-center justify-center text-center">
              <span className="text-[32px] font-black text-black leading-none tracking-tight tabular-nums">
                {stats.totalEntries}
              </span>
              <span className="text-[12px] font-extrabold text-black mt-1 leading-tight">
                {isAlbumView ? 'Albums' : 'Songs'}
              </span>
            </div>
          </div>
        </div>

        {/* Black Chart Title Banner */}
        <div className="bg-black text-white px-4 py-2.5 flex items-center justify-center shrink-0 relative z-20">
          <button
            type="button"
            onClick={() => {
              setDropdownOpen((prev) => !prev);
              setMenuOpen(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 ${
              activeOption.label.length > 24 ? 'text-[13.5px]' : 'text-[16px]'
            } font-black tracking-[0.02em] uppercase text-white leading-tight hover:opacity-85 transition-opacity cursor-pointer max-w-full`}
          >
            <span className="break-words">{activeOption.label}</span>
            <ChevronDown className={`w-4 h-4 shrink-0 text-zinc-300 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {dropdownOpen && (
            <div className="absolute left-1/2 -translate-x-1/2 top-full w-72 bg-white border border-zinc-300 shadow-2xl z-50 text-left divide-y divide-zinc-100 max-h-80 overflow-y-auto custom-scroll">
              {CHART_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => {
                    setView(opt.key);
                    setExpandedItemId(null);
                    setDropdownOpen(false);
                  }}
                  className={`w-full px-4 py-3 text-xs font-extrabold uppercase tracking-wider flex items-center justify-between transition-colors cursor-pointer ${
                    opt.key === view ? 'bg-[#1550df] text-white' : 'text-black hover:bg-zinc-100'
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.key === view && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Royal Blue Column Header Bar */}
        <div className="bg-[#0d47c8] text-white flex items-stretch shrink-0 select-none">
          <div className="w-[92px] shrink-0" />
          <div className="flex-1 grid grid-cols-4 items-center text-center py-2 text-[9.5px] font-extrabold leading-[1.15] tracking-[0.03em] uppercase">
            <span>
              DEBUT
              <br />
              DATE
            </span>
            <span>
              PEAK
              <br />
              POS.
            </span>
            <span>
              PEAK
              <br />
              DATE
            </span>
            <span>
              WKS ON
              <br />
              CHART
            </span>
          </div>
        </div>

        {/* Scrollable Entries List */}
        <div className="flex-1 overflow-y-auto bg-white custom-scroll">
          {filteredData.map((item) => {
            const isExpanded = expandedItemId === item.id;

            return (
              <div key={item.id} className="flex flex-col border-b border-zinc-200 bg-white">
                {/* Song / Album Title Row with Cover Art on the Left */}
                <div
                  onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                  className="flex items-center gap-3 px-3 py-2.5 bg-white cursor-pointer hover:bg-zinc-50/80 transition-colors"
                >
                  <div className="w-[52px] h-[52px] shrink-0 bg-zinc-200 overflow-hidden border border-zinc-200">
                    {item.cover ? (
                      <img
                        src={item.cover}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover block"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-400 bg-zinc-200">
                        <Icons.Music className="w-5 h-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className={`${
                      item.title.length > 34
                        ? 'text-[10.5px]'
                        : item.title.length > 24
                        ? 'text-[12px]'
                        : item.title.length > 16
                        ? 'text-[13.5px]'
                        : 'text-[15px]'
                    } font-extrabold text-black leading-[1.18] break-words line-clamp-2`}>
                      {item.title}
                    </h3>
                    <p className={`${
                      item.artistName.length > 34
                        ? 'text-[9.5px]'
                        : item.artistName.length > 24
                        ? 'text-[10.5px]'
                        : item.artistName.length > 16
                        ? 'text-[11.5px]'
                        : 'text-[13px]'
                    } font-normal text-[#262626] leading-[1.18] break-words line-clamp-2 mt-0.5`}>
                      {item.artistName}
                    </p>
                  </div>
                </div>

                {/* Grey 4-Column Stats Bar */}
                <div
                  onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                  className="h-[36px] bg-[#f2f2f4] border-t border-zinc-100 flex items-stretch cursor-pointer"
                >
                  <div className="w-[92px] shrink-0" />
                  <div className="flex-1 grid grid-cols-4 items-center text-center">
                    <span className="text-[12px] font-medium text-[#1550df] underline underline-offset-2 tabular-nums">
                      {formatHistoryDate(item.debutDate)}
                    </span>
                    <span className="text-[15px] font-black text-black tabular-nums">
                      {item.peak}
                    </span>
                    <span className="text-[12px] font-medium text-[#1550df] underline underline-offset-2 tabular-nums">
                      {formatHistoryDate(item.peakDate)}
                    </span>
                    <span className="text-[14px] font-medium text-zinc-900 tabular-nums">
                      {item.weeks}
                    </span>
                  </div>
                </div>

                {/* Expandable Weekly Trajectory Drawer */}
                {isExpanded && (
                  <div className="bg-[#16171e] text-white px-4 py-3.5 border-t border-zinc-800 space-y-3 animate-in slide-in-from-top-1 duration-150">
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="bg-white/5 p-2 rounded">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Debut Date</p>
                        <p className="text-xs font-bold text-white mt-0.5">{item.debutDate}</p>
                      </div>
                      <div className="bg-white/5 p-2 rounded">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">Peak Date</p>
                        <p className="text-xs font-bold text-[#fff000] mt-0.5">{item.peakDate}</p>
                      </div>
                    </div>

                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                        Weekly Chart Run
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {item.trajectory.map((pos, i) => (
                          <div
                            key={i}
                            className={`w-8 h-8 rounded flex items-center justify-center text-[11px] font-black border tabular-nums ${
                              pos === 1
                                ? 'bg-[#fff000] text-black border-[#fff000]'
                                : pos <= 10
                                ? 'bg-white/15 text-white border-white/25'
                                : 'bg-transparent text-zinc-400 border-white/10'
                            }`}
                          >
                            {pos}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {filteredData.length === 0 && (
            <div className="py-24 px-6 text-center space-y-3">
              <div className="w-12 h-12 bg-zinc-100 rounded-full flex items-center justify-center mx-auto text-zinc-400">
                <Icons.Music className="w-5 h-5" />
              </div>
              <p className="text-zinc-500 text-xs font-medium italic">
                {searchQuery.trim()
                  ? `No entries matching "${searchQuery}"`
                  : `No ${isAlbumView ? 'album' : 'song'} entries recorded on ${activeOption.label} yet.`}
              </p>
            </div>
          )}
        </div>
      </div>

      {showVideoModal && (
        <ChartHistoryVideoModal
          artist={artist}
          initialChartType={view}
          onClose={() => setShowVideoModal(false)}
          onUpdateArtist={onUpdateArtist}
        />
      )}
    </div>
  );
};

export default ChartHistoryApp;
