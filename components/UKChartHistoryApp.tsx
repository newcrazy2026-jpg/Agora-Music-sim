import React, { useState, useMemo } from 'react';
import { ArtistProfile } from '../types';
import { Icons } from '../constants';
import { motion, AnimatePresence } from 'motion/react';
import { 
  getPlayerReleasedSongs, 
  getArtistNamesList, 
  getPlayerReleasedAlbums, 
  matchPlayerSongEntry, 
  matchPlayerAlbumEntry, 
  cleanTitleForMatching 
} from '../src/utils/chartFilterUtils';

interface UKChartHistoryAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

interface ItemSummary {
  id: string;
  title: string;
  cover: string | null;
  debutDate: string;
  peak: number;
  peakDate: string;
  weeks: number;
  top10Weeks: number;
  number1Weeks: number;
  trajectory: { week: number; date: string; rank: number }[];
}

export const UKChartHistoryApp: React.FC<UKChartHistoryAppProps> = ({ artist, onBack }) => {
  const [tab, setTab] = useState<'singles' | 'albums'>('singles');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Strictly identify player's RELEASED songs & albums
  const releasedSongs = useMemo(() => getPlayerReleasedSongs(artist), [artist.songs]);
  const artistNamesList = useMemo(() => getArtistNamesList(artist), [artist.name, artist.members, artist.groupMembers]);
  const releasedAlbums = useMemo(() => getPlayerReleasedAlbums(artist), [artist.songs, artist.albums]);

  // Aggregated data for UK Singles Chart
  const ukSinglesData = useMemo(() => {
    const map = new Map<string, ItemSummary>();

    (artist.ukSinglesHistory || []).forEach(chart => {
      if (!chart || !Array.isArray(chart.entries) || !chart.weekDate) return;
      chart.entries.forEach(e => {
        if (!e) return;
        const matchedSong = matchPlayerSongEntry(e, releasedSongs, artistNamesList);
        if (!matchedSong) return;

        const key = matchedSong.id;
        const rank = Number(e.rank) || 100;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, {
            id: key,
            title: matchedSong.title,
            cover: matchedSong.originalCoverArt || matchedSong.coverArt || e.coverArt || null,
            debutDate: chart.weekDate || 'Week 1',
            peak: rank,
            peakDate: chart.weekDate || 'Week 1',
            weeks: 1,
            top10Weeks: rank <= 10 ? 1 : 0,
            number1Weeks: rank === 1 ? 1 : 0,
            trajectory: [{ week: 1, date: chart.weekDate, rank }]
          });
        } else {
          existing.weeks += 1;
          existing.trajectory.push({ week: existing.weeks, date: chart.weekDate, rank });
          if (rank <= 10) existing.top10Weeks += 1;
          if (rank === 1) existing.number1Weeks += 1;
          if (rank < existing.peak) {
            existing.peak = rank;
            existing.peakDate = chart.weekDate;
          }
        }
      });
    });

    // Auto-heal UK singles ONLY from official Chart Data tweets with explicit peak for released songs
    (artist.tweets || []).forEach(t => {
      if (!t || !t.content) return;
      const isUkTweet = (t.id && (t.id.includes('uk') || t.id.startsWith('cd-uk-'))) || (t.authorHandle === 'chartdata' && t.content.includes('Official Singles Chart'));
      if (!isUkTweet) return;

      const titleMatch = t.content.match(/["“]([^"”]+)["”]/);
      if (titleMatch) {
        const songTitle = titleMatch[1].trim();
        const matchedSong = releasedSongs.find(s => s.title.toLowerCase().trim() === songTitle.toLowerCase().trim());
        if (matchedSong && !map.has(matchedSong.id)) {
          const peakMatch = t.content.match(/Peak:\s*#(\d+)/i) || t.content.match(/#(\d+)\s+on/i) || t.content.match(/debuts at\s*#(\d+)/i) || (t.content.includes('#1') ? ['#1', '1'] : null);
          const weeksMatch = t.content.match(/Weeks:\s*(\d+)/i);
          if (peakMatch) {
            const peakRank = parseInt(peakMatch[1], 10);
            const weeksCount = weeksMatch ? parseInt(weeksMatch[1], 10) : 1;
            if (peakRank >= 1 && peakRank <= 100) {
              map.set(matchedSong.id, {
                id: matchedSong.id,
                title: matchedSong.title,
                cover: matchedSong.originalCoverArt || matchedSong.coverArt || null,
                debutDate: t.timestamp || 'Debut',
                peak: peakRank,
                peakDate: t.timestamp || 'Peak',
                weeks: weeksCount,
                top10Weeks: peakRank <= 10 ? weeksCount : 0,
                number1Weeks: peakRank === 1 ? weeksCount : 0,
                trajectory: [{ week: 1, date: t.timestamp || 'Debut', rank: peakRank }]
              });
            }
          }
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => a.peak - b.peak || b.weeks - a.weeks);
  }, [artist.ukSinglesHistory, releasedSongs, artistNamesList, artist.tweets]);

  // Aggregated data for UK Albums Chart
  const ukAlbumsData = useMemo(() => {
    const map = new Map<string, ItemSummary>();

    (artist.ukAlbumsHistory || []).forEach(chart => {
      if (!chart || !Array.isArray(chart.entries) || !chart.weekDate) return;
      chart.entries.forEach(e => {
        if (!e) return;
        const matchedAlbum = matchPlayerAlbumEntry(e, releasedAlbums, artistNamesList);
        if (!matchedAlbum) return;

        const key = matchedAlbum.cleanTitle;
        const rank = Number(e.rank) || 100;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, {
            id: key,
            title: matchedAlbum.title,
            cover: matchedAlbum.coverArt || e.coverArt || null,
            debutDate: chart.weekDate || 'Week 1',
            peak: rank,
            peakDate: chart.weekDate || 'Week 1',
            weeks: 1,
            top10Weeks: rank <= 10 ? 1 : 0,
            number1Weeks: rank === 1 ? 1 : 0,
            trajectory: [{ week: 1, date: chart.weekDate, rank }]
          });
        } else {
          existing.weeks += 1;
          existing.trajectory.push({ week: existing.weeks, date: chart.weekDate, rank });
          if (rank <= 10) existing.top10Weeks += 1;
          if (rank === 1) existing.number1Weeks += 1;
          if (rank < existing.peak) {
            existing.peak = rank;
            existing.peakDate = chart.weekDate;
          }
        }
      });
    });

    // Auto-heal UK albums from official tweets with explicit peak
    (artist.tweets || []).forEach(t => {
      if (!t || !t.content) return;
      const isUkAlbumTweet = (t.id && (t.id.includes('uk-album') || t.id.startsWith('cd-uk-album-'))) || (t.authorHandle === 'chartdata' && t.content.includes('Official Albums Chart'));
      if (!isUkAlbumTweet) return;

      const titleMatch = t.content.match(/['"“]([^'"”]+)['"”]/);
      if (titleMatch) {
        const albumClean = cleanTitleForMatching(titleMatch[1]);
        const matchedAlbum = releasedAlbums.find(a => a.cleanTitle === albumClean);
        if (matchedAlbum && !map.has(matchedAlbum.cleanTitle)) {
          const peakMatch = t.content.match(/Peak:\s*#(\d+)/i) || t.content.match(/#(\d+)\s+on/i) || t.content.match(/debuts at\s*#(\d+)/i) || (t.content.includes('#1') ? ['#1', '1'] : null);
          const weeksMatch = t.content.match(/Weeks:\s*(\d+)/i);
          if (peakMatch) {
            const peakRank = parseInt(peakMatch[1], 10);
            const weeksCount = weeksMatch ? parseInt(weeksMatch[1], 10) : 1;
            if (peakRank >= 1 && peakRank <= 100) {
              map.set(matchedAlbum.cleanTitle, {
                id: matchedAlbum.cleanTitle,
                title: matchedAlbum.title,
                cover: matchedAlbum.coverArt,
                debutDate: t.timestamp || 'Debut',
                peak: peakRank,
                peakDate: t.timestamp || 'Peak',
                weeks: weeksCount,
                top10Weeks: peakRank <= 10 ? weeksCount : 0,
                number1Weeks: peakRank === 1 ? weeksCount : 0,
                trajectory: [{ week: 1, date: t.timestamp || 'Debut', rank: peakRank }]
              });
            }
          }
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => a.peak - b.peak || b.weeks - a.weeks);
  }, [artist.ukAlbumsHistory, releasedAlbums, artistNamesList, artist.tweets]);

  const rawList = tab === 'singles' ? ukSinglesData : ukAlbumsData;

  const currentList = useMemo(() => {
    if (!searchQuery.trim()) return rawList;
    return rawList.filter(item => item.title.toLowerCase().includes(searchQuery.toLowerCase().trim()));
  }, [rawList, searchQuery]);

  // Career Summary Stats
  const totalNumber1s = useMemo(() => {
    return [...ukSinglesData, ...ukAlbumsData].filter(i => i.peak === 1).length;
  }, [ukSinglesData, ukAlbumsData]);

  const totalTop10s = useMemo(() => {
    return [...ukSinglesData, ...ukAlbumsData].filter(i => i.peak <= 10).length;
  }, [ukSinglesData, ukAlbumsData]);

  const totalTop40s = useMemo(() => {
    return [...ukSinglesData, ...ukAlbumsData].filter(i => i.peak <= 40).length;
  }, [ukSinglesData, ukAlbumsData]);

  const totalWeeks = useMemo(() => {
    return [...ukSinglesData, ...ukAlbumsData].reduce((acc, curr) => acc + curr.weeks, 0);
  }, [ukSinglesData, ukAlbumsData]);

  return (
    <div className="h-full w-full bg-zinc-950 text-white flex justify-center overflow-hidden font-sans select-none animate-in fade-in duration-300">
      <div className="h-full w-full max-w-[430px] mx-auto bg-zinc-900 border-x border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Official UK Charts Header Section */}
        <div className="relative bg-gradient-to-br from-[#070e28] via-[#0d1b47] to-[#070e28] border-b border-white/10 shrink-0 shadow-xl overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-[#e6007e]/10 rounded-full blur-3xl pointer-events-none -mr-10 -mt-10" />

          <div className="px-4 py-4 relative z-10 flex flex-col gap-3.5">
            {/* Top Bar Navigation */}
            <div className="flex items-center justify-between gap-2">
              <button 
                onClick={onBack} 
                className="text-[10px] font-black uppercase tracking-[0.15em] text-[#e6007e] hover:text-white bg-white/5 hover:bg-[#e6007e] px-3 py-1.5 rounded-full border border-white/10 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Icons.ArrowLeft className="w-3 h-3" /> BACK
              </button>

              <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10">
                <span className="w-1.5 h-1.5 rounded-full bg-[#e6007e] animate-pulse" />
                <span className="text-[9px] font-black uppercase tracking-wider text-zinc-300">
                  OFFICIAL CHARTS UK
                </span>
              </div>
            </div>

            {/* Title & Official Badge */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#e6007e] shadow-lg shrink-0 bg-zinc-800">
                  <img src={artist.profilePic} alt={artist.name} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg font-[1000] tracking-tight uppercase text-white leading-none truncate">
                    {artist.name}
                  </h1>
                  <span className="text-[#e6007e] text-[10px] font-black uppercase tracking-[0.18em] block mt-0.5">
                    UK CHART HISTORY
                  </span>
                </div>
              </div>

              <div className="w-8 h-8 bg-white relative flex items-center justify-center rounded-lg shadow-lg shrink-0 overflow-hidden">
                <div className="w-4 h-4 bg-[#0b163a] absolute -top-1 -right-1 rotate-45" />
                <span className="text-[9px] font-[1000] text-[#0b163a] mt-1 mr-1">UK</span>
              </div>
            </div>

            {/* Career Summary Metric Tiles */}
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-gradient-to-br from-[#e6007e]/20 via-[#0b163a]/60 to-black/60 border border-[#e6007e]/30 rounded-xl p-2.5 flex items-center justify-between">
                <div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-pink-300 block">OFFICIAL #1s</span>
                  <span className="text-xl font-[1000] text-white tracking-tight">{totalNumber1s}</span>
                </div>
                <div className="w-8 h-8 rounded-lg bg-[#e6007e] text-white flex items-center justify-center font-black text-[10px]">
                  #1
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 flex items-center justify-between">
                <div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-zinc-400 block">TOP 10 HITS</span>
                  <span className="text-xl font-[1000] text-white tracking-tight">{totalTop10s}</span>
                </div>
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-black text-[10px]">
                  T10
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 flex items-center justify-between">
                <div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-zinc-400 block">TOP 40 HITS</span>
                  <span className="text-xl font-[1000] text-white tracking-tight">{totalTop40s}</span>
                </div>
                <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center font-black text-[10px]">
                  T40
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 flex items-center justify-between">
                <div>
                  <span className="text-[8px] font-black uppercase tracking-widest text-zinc-400 block">CHART WEEKS</span>
                  <span className="text-xl font-[1000] text-amber-400 tracking-tight">{totalWeeks}</span>
                </div>
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-black text-[10px]">
                  WK
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filter / Sub-Nav Bar */}
        <div className="bg-zinc-950 border-b border-zinc-800 px-4 py-3 shrink-0 space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
            <button
              onClick={() => setTab('singles')}
              className={`py-2 rounded-lg text-[10px] font-black tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 ${
                tab === 'singles' 
                  ? 'bg-[#e6007e] text-white shadow-lg' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icons.Music className="w-3 h-3" />
              SINGLES ({ukSinglesData.length})
            </button>
            <button
              onClick={() => setTab('albums')}
              className={`py-2 rounded-lg text-[10px] font-black tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 ${
                tab === 'albums' 
                  ? 'bg-[#e6007e] text-white shadow-lg' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icons.Disc className="w-3 h-3" />
              ALBUMS ({ukAlbumsData.length})
            </button>
          </div>

          <div className="relative">
            <Icons.Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input 
              type="text"
              placeholder={`Search UK ${tab}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-white placeholder-zinc-500 pl-9 pr-3 py-2 rounded-xl text-xs font-bold focus:outline-none focus:border-[#e6007e] transition-all"
            />
          </div>
        </div>

        {/* Main List */}
        <div className="flex-1 overflow-y-auto custom-scroll px-3.5 py-4 bg-zinc-950/80">
          <div className="space-y-3">
            {currentList.length === 0 ? (
              <div className="bg-zinc-900/60 rounded-2xl p-8 text-center border border-zinc-800 shadow-xl space-y-2.5">
                <div className="w-12 h-12 bg-[#e6007e]/10 text-[#e6007e] rounded-xl flex items-center justify-center mx-auto border border-[#e6007e]/20">
                  <Icons.BarChart className="w-6 h-6" />
                </div>
                <h3 className="text-base font-[950] text-white uppercase tracking-wide">
                  {searchQuery ? 'No Results Found' : 'No UK Chart History Yet'}
                </h3>
                <p className="text-xs text-zinc-400">
                  {searchQuery 
                    ? `No ${tab} matching "${searchQuery}" in your Official UK Chart records.`
                    : `No ${tab} have entered the Official UK Top 100 Chart yet. Release new music and grow your UK audience!`}
                </p>
              </div>
            ) : (
              currentList.map((item) => {
                const isNo1 = item.peak === 1;
                const isTop10 = item.peak <= 10;
                const isTop40 = item.peak <= 40;
                const isExpanded = expandedItemId === item.id;

                return (
                  <div 
                    key={item.id} 
                    className={`bg-zinc-900/90 rounded-2xl border transition-all overflow-hidden ${
                      isNo1 
                        ? 'border-[#e6007e] shadow-[0_6px_20px_rgba(230,0,126,0.18)]' 
                        : isTop10 
                          ? 'border-indigo-500/40 shadow-lg' 
                          : 'border-zinc-800 shadow-md'
                    }`}
                  >
                    <div className="p-3.5 space-y-3">
                      {/* Peak Shield & Artwork & Title */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex flex-col items-center justify-center shrink-0">
                          <span className={`text-[8px] font-black uppercase tracking-widest mb-0.5 ${
                            isNo1 ? 'text-[#e6007e]' : isTop10 ? 'text-indigo-400' : 'text-zinc-500'
                          }`}>
                            PEAK
                          </span>
                          <div className={`w-11 h-11 rounded-xl flex items-center justify-center font-[1000] text-base shadow-md border ${
                            isNo1 
                              ? 'bg-gradient-to-br from-[#e6007e] to-pink-700 text-white border-pink-400/30' 
                              : isTop10 
                                ? 'bg-gradient-to-br from-indigo-600 to-indigo-900 text-white border-indigo-400/30' 
                                : isTop40
                                  ? 'bg-zinc-800 text-sky-400 border-zinc-700'
                                  : 'bg-zinc-800/80 text-zinc-300 border-zinc-700'
                          }`}>
                            #{item.peak}
                          </div>
                        </div>

                        <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/10 shadow shrink-0 bg-zinc-800">
                          {item.cover ? (
                            <img src={item.cover} className="w-full h-full object-cover" alt={item.title} referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600">
                              <Icons.Music className="w-5 h-5" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="font-[950] text-xs uppercase tracking-tight text-white truncate">
                              {item.title}
                            </h3>
                            {isNo1 && (
                              <span className="bg-[#e6007e] text-white text-[7px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full">
                                UK #1
                              </span>
                            )}
                            {isTop10 && !isNo1 && (
                              <span className="bg-indigo-600/80 text-white text-[7px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full">
                                TOP 10
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider truncate">
                            {artist.name}
                          </p>
                          <div className="flex items-center gap-2 text-[9px] text-zinc-500 font-semibold truncate">
                            <span>Debut: <strong className="text-zinc-300">{item.debutDate}</strong></span>
                            <span>•</span>
                            <span>Peak: <strong className="text-zinc-300">{item.peakDate}</strong></span>
                          </div>
                        </div>
                      </div>

                      {/* Stats Pill Row & Expand Toggle */}
                      <div className="flex items-center gap-1.5 border-t pt-2.5 border-zinc-800/80">
                        <div className="bg-zinc-800/50 border border-zinc-800 px-2 py-1.5 rounded-lg text-center flex-1">
                          <span className="text-[7px] font-black text-zinc-500 uppercase tracking-wider block">WEEKS</span>
                          <span className="text-xs font-[950] text-white">{item.weeks}</span>
                        </div>

                        <div className="bg-zinc-800/50 border border-zinc-800 px-2 py-1.5 rounded-lg text-center flex-1">
                          <span className="text-[7px] font-black text-zinc-500 uppercase tracking-wider block">TOP 10</span>
                          <span className="text-xs font-[950] text-[#e6007e]">{item.top10Weeks}</span>
                        </div>

                        <div className="bg-zinc-800/50 border border-zinc-800 px-2 py-1.5 rounded-lg text-center flex-1">
                          <span className="text-[7px] font-black text-zinc-500 uppercase tracking-wider block">#1 WKS</span>
                          <span className="text-xs font-[950] text-amber-400">{item.number1Weeks}</span>
                        </div>

                        <button
                          onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                          className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-[#e6007e] text-white text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer border border-zinc-700 shrink-0"
                        >
                          {isExpanded ? 'Hide' : 'History'}
                          <Icons.ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    </div>

                    {/* Weekly Trajectory Panel */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="bg-black/60 p-3.5 border-t border-zinc-800"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[9px] font-black tracking-wider text-[#e6007e] uppercase flex items-center gap-1.5">
                                <Icons.BarChart2 className="w-3 h-3" />
                                WEEK-BY-WEEK RUN
                              </span>
                              <span className="text-[9px] font-bold text-zinc-500 uppercase">
                                {item.trajectory.length} Weeks
                              </span>
                            </div>

                            <div className="grid grid-cols-4 gap-1.5">
                              {item.trajectory.map((point, idx) => (
                                <div 
                                  key={idx}
                                  className={`p-2 rounded-lg text-xs font-black flex flex-col items-center justify-between border transition-all ${
                                    point.rank === 1
                                      ? 'bg-gradient-to-br from-[#e6007e] to-pink-700 text-white border-pink-400/50 shadow-md'
                                      : point.rank <= 10
                                        ? 'bg-indigo-950/80 text-sky-300 border-indigo-700/60'
                                        : point.rank <= 40
                                          ? 'bg-zinc-800/90 text-zinc-200 border-zinc-700'
                                          : 'bg-zinc-900/80 text-zinc-400 border-zinc-800'
                                  }`}
                                >
                                  <span className="text-[7px] font-bold text-zinc-400 uppercase tracking-wider truncate w-full text-center">
                                    WK {point.week}
                                  </span>
                                  <span className="text-sm font-[1000] tracking-tight">#{point.rank}</span>
                                  <span className="text-[7px] font-semibold text-zinc-400/80 truncate w-full text-center">
                                    {point.date}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UKChartHistoryApp;

