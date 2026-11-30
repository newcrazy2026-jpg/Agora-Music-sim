import React, { useState, useMemo } from 'react';
import { ArtistProfile } from '../types';
import { Icons, REAL_ARTISTS, MONTHS, getAdjustedPlayerFactor, SPOTIFY_CHART_AI_COVER, getAIChartCoverArt } from '../constants';
import { ChevronDown, ChevronLeft, ArrowDown, ArrowUp, Check, Menu, X, ArrowLeft } from 'lucide-react';

interface ChartsAppProps {
  artist: ArtistProfile;
  onBack: () => void;
  onUpdateArtist?: (artist: ArtistProfile) => void;
}

interface ChartEntry {
  rank: number;
  lastRank: number | null;
  title: string;
  artistName: string;
  streams: number;
  unfilteredStreams?: number;
  filterRatePct?: number;
  coverArt: string | null;
  isPlayer: boolean;
  peak: number;
  streak: number;
  id: string;
  type?: 'song' | 'album' | 'artist';
}

const REGIONS = [
  'Global', 'USA', 'UK', 'Canada', 'Australia', 'Germany',
  'Japan', 'South Korea', 'Brazil', 'France', 'Mexico',
  'Philippines', 'Spain', 'Italy'
];

const QuestionCircle = () => (
  <span className="inline-flex items-center justify-center w-[12px] h-[12px] rounded-full border border-[#8f8f8f] text-[8.5px] font-bold text-[#757575] leading-none shrink-0">
    ?
  </span>
);

const ChartsApp: React.FC<ChartsAppProps> = ({ artist, onBack }) => {
  const [activeChart, setActiveChart] = useState<string>('Global');
  const [chartCategory, setChartCategory] = useState<'songs' | 'albums' | 'artists'>('songs');
  const [chartFrequency, setChartFrequency] = useState<'daily' | 'weekly'>('daily');
  const [chartLimit, setChartLimit] = useState<50 | 200>(50);
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [freqDropdownOpen, setFreqDropdownOpen] = useState(false);
  const [chartPickerOpen, setChartPickerOpen] = useState(false);
  const [metricTooltip, setMetricTooltip] = useState<string | null>(null);

  const isWeekly = chartFrequency === 'weekly';
  const currentTotalDays = (artist.currentYear * 365) + (artist.currentMonth * 30) + artist.currentDay;
  const lastFridayTotalDays = artist.lastBillboardUpdateDay || currentTotalDays;
  const rem = lastFridayTotalDays % 365;
  const lastFridayMonth = Math.min(11, Math.floor(rem / 30));
  const lastFridayDay = Math.max(1, rem % 30 || 30);

  const datePillLabel = isWeekly
    ? `${MONTHS[lastFridayMonth]} ${lastFridayDay}`
    : `${MONTHS[artist.currentMonth]} ${artist.currentDay}`;

  const chartTitle = `${isWeekly ? 'Weekly' : 'Daily'} Top ${
    chartCategory === 'songs' ? 'Songs' : chartCategory === 'albums' ? 'Albums' : 'Artists'
  } ${activeChart}`;

  const chartSubtitle = `Your ${isWeekly ? 'weekly' : 'daily'} update of the most played ${
    chartCategory === 'songs' ? 'tracks' : chartCategory === 'albums' ? 'albums' : 'artists'
  } right now.`;

  const spotifyChartData = useMemo(() => {
    const region = activeChart;
    const scales: Record<string, { max: number; min: number; playerFactor: number; regionKey: number }> = {
      'Global': { max: 10800000, min: 1150000, playerFactor: 1.0, regionKey: 1000 },
      'USA': { max: 2750000, min: 280000, playerFactor: 0.27, regionKey: 2000 },
      'UK': { max: 620000, min: 55000, playerFactor: 0.12, regionKey: 3000 },
      'Canada': { max: 780000, min: 65000, playerFactor: 0.15, regionKey: 4000 },
      'Australia': { max: 520000, min: 42000, playerFactor: 0.10, regionKey: 5000 },
      'Germany': { max: 940000, min: 82000, playerFactor: 0.18, regionKey: 6000 },
      'Japan': { max: 1250000, min: 95000, playerFactor: 0.22, regionKey: 7000 },
      'South Korea': { max: 1380000, min: 110000, playerFactor: 0.20, regionKey: 7500 },
      'Brazil': { max: 1750000, min: 140000, playerFactor: 0.25, regionKey: 8000 },
      'France': { max: 710000, min: 58000, playerFactor: 0.14, regionKey: 9000 },
      'Mexico': { max: 2100000, min: 180000, playerFactor: 0.28, regionKey: 9500 },
      'Philippines': { max: 1100000, min: 85000, playerFactor: 0.16, regionKey: 9800 },
      'Spain': { max: 850000, min: 72000, playerFactor: 0.17, regionKey: 9900 },
      'Italy': { max: 780000, min: 68000, playerFactor: 0.15, regionKey: 9950 }
    };

    const config = scales[region] || scales['Global'];
    const regionKey = config.regionKey;
    const daysSinceFriday = Math.max(0, currentTotalDays - lastFridayTotalDays);
    const dateSeed = isWeekly
      ? lastFridayTotalDays
      : artist.currentDay + artist.currentMonth * 31 + artist.currentYear * 365;
    const timeFactor = isWeekly ? 6.8 : 1.0;

    let playerEntries: ChartEntry[] = [];

    if (chartCategory === 'songs') {
      playerEntries = (artist.songs || [])
        .filter(s => s.status === 'Released')
        .map(s => {
          let streams = 0;
          let rawStreams = 0;
          const isGlobal = region === 'Global' || region.toLowerCase() === 'global';
          const adjustedFactor = isGlobal ? 1.0 : getAdjustedPlayerFactor(s, region, config.playerFactor, artist);
          const rawGains = s.dailyStreamGains || [];
          const filteredGains = (s.dailyFilteredStreamGains && s.dailyFilteredStreamGains.length > 0)
            ? s.dailyFilteredStreamGains
            : rawGains.map(g => Math.floor(g * 0.92));

          if (isWeekly) {
            const endOffset = rawGains.length - 1 - daysSinceFriday;
            const startOffset = Math.max(0, endOffset - 7);
            let weeklyFiltered = endOffset > startOffset
              ? filteredGains.slice(startOffset, endOffset).reduce((a, b) => a + b, 0)
              : 0;
            let weeklyRaw = endOffset > startOffset
              ? rawGains.slice(startOffset, endOffset).reduce((a, b) => a + b, 0)
              : 0;
            if (weeklyFiltered === 0 && filteredGains.length > 0) {
              weeklyFiltered = filteredGains.slice(-7).reduce((a, b) => a + b, 0);
              weeklyRaw = rawGains.slice(-7).reduce((a, b) => a + b, 0);
            }
            streams = Math.floor(weeklyFiltered * adjustedFactor);
            rawStreams = Math.floor(weeklyRaw * adjustedFactor);
          } else {
            const latestRaw = rawGains.length > 0 ? (rawGains[rawGains.length - 1] || 0) : (s.streams || 0);
            const latestFiltered = (filteredGains.length > 0 && filteredGains[filteredGains.length - 1] > 0)
              ? filteredGains[filteredGains.length - 1]
              : (s.filteredStreams || Math.floor(latestRaw * 0.92));
            streams = Math.floor(latestFiltered * adjustedFactor);
            rawStreams = Math.floor(latestRaw * adjustedFactor);
          }

          const filterRatePct = rawStreams > 0 ? Math.round(((rawStreams - streams) / rawStreams) * 1000) / 10 : 8.0;
          const streak = Math.max(1, Math.ceil((s.dailyStreamGains || []).length / (isWeekly ? 7 : 1)));
          const peak = 1;
          const credit = s.featuredArtists && s.featuredArtists.length > 0
            ? `${s.artistName || artist.name}, ${s.featuredArtists.join(', ')}`
            : (s.artistName || artist.name);

          return {
            rank: 0,
            lastRank: 0,
            title: s.title,
            artistName: credit,
            coverArt: s.coverArt || s.originalCoverArt || artist.profilePic,
            isPlayer: true,
            peak,
            streak,
            id: s.id,
            streams,
            unfilteredStreams: rawStreams,
            filterRatePct,
            type: 'song'
          };
        });
    } else if (chartCategory === 'albums') {
      const albumMap = new Map<string, { streams: number; raw: number; count: number; coverArt: string | null }>();
      (artist.songs || []).filter(s => s.status === 'Released' && s.projectTitle).forEach(s => {
        const isGlobal = region === 'Global' || region.toLowerCase() === 'global';
        const adjustedFactor = isGlobal ? 1.0 : getAdjustedPlayerFactor(s, region, config.playerFactor, artist);
        const rawGains = s.dailyStreamGains || [];
        const filteredGains = (s.dailyFilteredStreamGains && s.dailyFilteredStreamGains.length > 0)
          ? s.dailyFilteredStreamGains
          : rawGains.map(g => Math.floor(g * 0.92));

        let sFiltered = 0;
        let sRaw = 0;
        if (isWeekly) {
          const endOffset = rawGains.length - 1 - daysSinceFriday;
          const startOffset = Math.max(0, endOffset - 7);
          sFiltered = endOffset > startOffset ? filteredGains.slice(startOffset, endOffset).reduce((a, b) => a + b, 0) : 0;
          sRaw = endOffset > startOffset ? rawGains.slice(startOffset, endOffset).reduce((a, b) => a + b, 0) : 0;
        } else {
          sRaw = rawGains.length > 0 ? (rawGains[rawGains.length - 1] || 0) : (s.streams || 0);
          sFiltered = (filteredGains.length > 0 && filteredGains[filteredGains.length - 1] > 0)
            ? filteredGains[filteredGains.length - 1]
            : (s.filteredStreams || Math.floor(sRaw * 0.92));
        }

        const proj = s.projectTitle!;
        if (!albumMap.has(proj)) {
          albumMap.set(proj, { streams: 0, raw: 0, count: 0, coverArt: s.coverArt || artist.profilePic });
        }
        const data = albumMap.get(proj)!;
        data.streams += Math.floor(sFiltered * adjustedFactor);
        data.raw += Math.floor(sRaw * adjustedFactor);
        data.count++;
      });

      playerEntries = Array.from(albumMap.entries()).map(([title, data], idx) => ({
        rank: 0,
        lastRank: 0,
        title,
        artistName: artist.name,
        coverArt: data.coverArt,
        isPlayer: true,
        peak: 1,
        streak: 1,
        id: `player-album-${idx}`,
        streams: data.streams,
        unfilteredStreams: data.raw,
        filterRatePct: data.raw > 0 ? Math.round(((data.raw - data.streams) / data.raw) * 1000) / 10 : 8.0,
        type: 'album'
      }));
    } else {
      let totalFiltered = 0;
      let totalRaw = 0;
      (artist.songs || []).filter(s => s.status === 'Released').forEach(s => {
        const isGlobal = region === 'Global' || region.toLowerCase() === 'global';
        const adjustedFactor = isGlobal ? 1.0 : getAdjustedPlayerFactor(s, region, config.playerFactor, artist);
        const rawGains = s.dailyStreamGains || [];
        const filteredGains = (s.dailyFilteredStreamGains && s.dailyFilteredStreamGains.length > 0)
          ? s.dailyFilteredStreamGains
          : rawGains.map(g => Math.floor(g * 0.92));

        let sFiltered = 0;
        let sRaw = 0;
        if (isWeekly) {
          const endOffset = rawGains.length - 1 - daysSinceFriday;
          const startOffset = Math.max(0, endOffset - 7);
          sFiltered = endOffset > startOffset ? filteredGains.slice(startOffset, endOffset).reduce((a, b) => a + b, 0) : 0;
          sRaw = endOffset > startOffset ? rawGains.slice(startOffset, endOffset).reduce((a, b) => a + b, 0) : 0;
        } else {
          sRaw = rawGains.length > 0 ? (rawGains[rawGains.length - 1] || 0) : (s.streams || 0);
          sFiltered = (filteredGains.length > 0 && filteredGains[filteredGains.length - 1] > 0)
            ? filteredGains[filteredGains.length - 1]
            : (s.filteredStreams || Math.floor(sRaw * 0.92));
        }
        totalFiltered += Math.floor(sFiltered * adjustedFactor);
        totalRaw += Math.floor(sRaw * adjustedFactor);
      });

      playerEntries = [{
        rank: 0,
        lastRank: 0,
        title: artist.name,
        artistName: `${(artist.stats.monthlyListeners || 0).toLocaleString()} Monthly Listeners`,
        coverArt: artist.profilePic,
        isPlayer: true,
        peak: 1,
        streak: 1,
        id: `player-artist-entry`,
        streams: totalFiltered,
        unfilteredStreams: totalRaw,
        filterRatePct: totalRaw > 0 ? Math.round(((totalRaw - totalFiltered) / totalRaw) * 1000) / 10 : 8.0,
        type: 'artist'
      }];
    }

    const aiEntries: ChartEntry[] = [];
    const poolSize = 250;
    const usedItemsPerArtist = new Map<string, Set<string>>();
    const seenArtistKeys = new Set<string>();
    const albumsCapableArtists = REAL_ARTISTS.filter(a => Array.isArray(a.albums) && a.albums.length > 0);
    const songsCapableArtists = REAL_ARTISTS.filter(a => Array.isArray(a.songs) && a.songs.length > 0);

    for (let i = 0; i < poolSize; i++) {
      const songSeed = (dateSeed + i + regionKey) % 1000;
      const sourceList = chartCategory === 'albums' ? albumsCapableArtists : songsCapableArtists;
      const artistIndex = (i * 17 + Math.floor(dateSeed / 1) + regionKey) % sourceList.length;
      let artistObj = sourceList[artistIndex];
      const rank = i + 1;

      if (!usedItemsPerArtist.has(artistObj.name)) {
        usedItemsPerArtist.set(artistObj.name, new Set());
      }
      let used = usedItemsPerArtist.get(artistObj.name)!;

      let title = '';

      if (chartCategory === 'artists') {
        if (seenArtistKeys.has(artistObj.name.toLowerCase())) {
          const nextUnseen = REAL_ARTISTS.find(ra => !seenArtistKeys.has(ra.name.toLowerCase()));
          if (!nextUnseen) continue;
          artistObj = nextUnseen;
        }
        seenArtistKeys.add(artistObj.name.toLowerCase());
        title = artistObj.name;
      } else if (chartCategory === 'albums') {
        const artistAlbums = artistObj.albums || [];
        let unusedAlbums = artistAlbums.filter(a => !used.has(a));
        if (unusedAlbums.length === 0) {
          const backupArtist = albumsCapableArtists.find(ra => {
            const raUsed = usedItemsPerArtist.get(ra.name);
            return (ra.albums || []).some(a => !raUsed?.has(a));
          });
          if (backupArtist) {
            artistObj = backupArtist;
            if (!usedItemsPerArtist.has(artistObj.name)) {
              usedItemsPerArtist.set(artistObj.name, new Set());
            }
            used = usedItemsPerArtist.get(artistObj.name)!;
            unusedAlbums = (artistObj.albums || []).filter(a => !used.has(a));
          }
        }
        const pool = unusedAlbums.length > 0 ? unusedAlbums : artistAlbums;
        const albIdx = (Math.floor(dateSeed / 3) + i + regionKey) % pool.length;
        title = pool[albIdx];
        used.add(title);
      } else {
        const artistSongs = artistObj.songs || [];
        let unusedSongs = artistSongs.filter(s => !used.has(s));
        if (unusedSongs.length === 0) {
          const backupArtist = songsCapableArtists.find(ra => {
            const raUsed = usedItemsPerArtist.get(ra.name);
            return (ra.songs || []).some(s => !raUsed?.has(s));
          });
          if (backupArtist) {
            artistObj = backupArtist;
            if (!usedItemsPerArtist.has(artistObj.name)) {
              usedItemsPerArtist.set(artistObj.name, new Set());
            }
            used = usedItemsPerArtist.get(artistObj.name)!;
            unusedSongs = (artistObj.songs || []).filter(s => !used.has(s));
          }
        }
        const pool = unusedSongs.length > 0 ? unusedSongs : artistSongs;
        const realSongIdx = (Math.floor(dateSeed / 3) + i + regionKey) % pool.length;
        title = pool[realSongIdx];
        used.add(title);
      }

      let baseStreams = 0;
      if (region === 'Global') {
        if (rank <= 2) baseStreams = 7900000 + (songSeed % 21) * 100000;
        else if (rank <= 4) baseStreams = 7100000 + (songSeed % 8) * 100000;
        else if (rank <= 9) baseStreams = 6100000 + (songSeed % 10) * 100000;
        else if (rank <= 14) baseStreams = 5100000 + (songSeed % 10) * 100000;
        else if (rank <= 19) baseStreams = 4600000 + (songSeed % 5) * 100000;
        else if (rank <= 29) baseStreams = 4100000 + (songSeed % 5) * 100000;
        else if (rank <= 49) baseStreams = 3600000 + (songSeed % 5) * 100000;
        else if (rank <= 84) baseStreams = 2600000 + (songSeed % 10) * 100000;
        else if (rank <= 99) baseStreams = 2100000 + (songSeed % 5) * 100000;
        else if (rank <= 149) baseStreams = 1600000 + (songSeed % 5) * 100000;
        else baseStreams = 1200000 + (songSeed % 4) * 100000;
      } else {
        const rankFactor = 1 - (i / poolSize);
        baseStreams = config.min + Math.pow(rankFactor, 7.0) * (config.max - config.min);
      }

      baseStreams *= timeFactor;
      const jitter = 0.95 + ((songSeed % 10) / 100);
      const filteredStreams = Math.floor(baseStreams * jitter);
      const rawStreams = Math.floor(filteredStreams * 1.085);
      const filterRatePct = Math.round(((rawStreams - filteredStreams) / rawStreams) * 1000) / 10;
      const streak = Math.max(1, (songSeed % (isWeekly ? 24 : 90)) + 1);
      const peak = Math.max(1, Math.min(rank, (songSeed % 50) + 1));

      aiEntries.push({
        rank: 0,
        lastRank: 0,
        title,
        artistName: chartCategory === 'artists' ? `${(Math.floor(filteredStreams * 1.8)).toLocaleString()} Monthly Listeners` : artistObj.name,
        coverArt: getAIChartCoverArt(artistObj.name, SPOTIFY_CHART_AI_COVER, title, chartCategory === 'albums'),
        isPlayer: false,
        peak,
        streak,
        id: `ai-${i}-${artistObj.name}-${title}`,
        streams: filteredStreams,
        unfilteredStreams: rawStreams,
        filterRatePct,
        type: chartCategory === 'artists' ? 'artist' : chartCategory === 'albums' ? 'album' : 'song'
      });
    }

    const allEntries = [...playerEntries, ...aiEntries];
    allEntries.sort((a, b) => b.streams - a.streams);

    return allEntries.slice(0, chartLimit).map((entry, index) => {
      const rank = index + 1;
      let lastRank: number | null = rank;
      const isNew = ((dateSeed + index * 13) % 17) === 0;
      if (isNew && rank > 3) lastRank = null;
      if (lastRank !== null) {
        const prevSeed = (dateSeed - (isWeekly ? 7 : 1) + index + regionKey) % 1000;
        const drift = (prevSeed % 7) - 3;
        lastRank = Math.max(1, rank + drift);
      }
      return { ...entry, rank, lastRank };
    });
  }, [artist, activeChart, chartCategory, chartFrequency, chartLimit, currentTotalDays, lastFridayTotalDays, isWeekly]);

  const renderMovementBadge = (entry: ChartEntry) => {
    if (entry.lastRank === null) {
      return (
        <span className="inline-flex items-center justify-center rounded-full bg-[#dbeafe] text-[#1d4ed8] px-1.5 h-[18px] text-[8.5px] font-bold leading-none">
          New
        </span>
      );
    }
    if (entry.lastRank === entry.rank) {
      return (
        <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full bg-[#f2f2f2] text-[#777777] text-[10px] font-bold leading-none">
          –
        </span>
      );
    }
    if (entry.lastRank > entry.rank) {
      return (
        <span className="inline-flex items-center justify-center gap-0.5 rounded-full bg-[#e2f6ea] text-[#178a44] px-1.5 h-[18px] text-[9px] font-bold leading-none tabular-nums">
          <ArrowUp className="w-2.5 h-2.5 stroke-[2.5]" />
          <span>{entry.lastRank - entry.rank}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center gap-0.5 rounded-full bg-[#fdeaea] text-[#d92d20] px-1.5 h-[18px] text-[9px] font-bold leading-none tabular-nums">
        <ArrowDown className="w-2.5 h-2.5 stroke-[2.5]" />
        <span>{entry.rank - entry.lastRank}</span>
      </span>
    );
  };

  return (
    <div className="h-full w-full bg-[#e4e4e7] text-[#111111] flex flex-col overflow-hidden font-sans select-none animate-in fade-in duration-300">
      {/* Mobile Viewport Frame */}
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-white flex flex-col relative overflow-hidden shadow-2xl border-x border-zinc-200">
        {/* Real-Life Spotify Charts Mobile Top Bar */}
        <nav className="h-[54px] bg-black text-white px-3.5 flex items-center justify-between shrink-0 relative z-40">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
              className="w-7 h-8 -ml-1 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setFreqDropdownOpen(false);
                setChartPickerOpen(false);
              }}
              className="flex items-center gap-2 cursor-pointer"
            >
              <span className="text-[#1ed760] flex items-center justify-center">
                <Icons.Spotify className="w-6 h-6" />
              </span>
              <span className="text-[17px] font-extrabold tracking-tight text-white leading-none">
                Charts
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full overflow-hidden bg-zinc-800 border border-white/20 flex items-center justify-center text-[11px] font-bold text-white shrink-0">
              {artist.profilePic ? (
                <img src={artist.profilePic} alt={artist.name} className="w-full h-full object-cover" />
              ) : (
                artist.name[0]
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setFreqDropdownOpen(false);
                setChartPickerOpen(false);
              }}
              title="Open Charts Menu"
              aria-label="Open Charts Menu"
              className="w-8 h-8 flex items-center justify-center text-white hover:opacity-75 transition-opacity cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>

        {/* Hamburger Slide-Down Menu */}
        {menuOpen && (
          <div
            className="absolute top-[54px] inset-x-0 bottom-0 bg-black/50 z-50 flex flex-col animate-in fade-in duration-150"
            onClick={() => setMenuOpen(false)}
          >
            <div
              className="bg-[#121212] text-white border-b border-white/10 shadow-2xl max-h-[82%] overflow-y-auto custom-scroll p-4 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onBack();
                }}
                className="w-full py-2.5 px-3 rounded-full bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Dashboard
              </button>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-2">
                  Chart Category
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { key: 'songs', label: 'Top Songs' },
                    { key: 'albums', label: 'Top Albums' },
                    { key: 'artists', label: 'Top Artists' }
                  ] as const).map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => {
                        setChartCategory(cat.key);
                        setMenuOpen(false);
                      }}
                      className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        chartCategory === cat.key
                          ? 'bg-[#1ed760] text-black'
                          : 'bg-white/10 text-white hover:bg-white/15'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-2">
                    Frequency
                  </p>
                  <div className="flex gap-1.5">
                    {(['daily', 'weekly'] as const).map((freq) => (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => {
                          setChartFrequency(freq);
                          setMenuOpen(false);
                        }}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                          chartFrequency === freq
                            ? 'bg-[#1ed760] text-black'
                            : 'bg-white/10 text-white hover:bg-white/15'
                        }`}
                      >
                        {freq}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-2">
                    Chart Size
                  </p>
                  <div className="flex gap-1.5">
                    {([50, 200] as const).map((limit) => (
                      <button
                        key={limit}
                        type="button"
                        onClick={() => {
                          setChartLimit(limit);
                          setMenuOpen(false);
                        }}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          chartLimit === limit
                            ? 'bg-[#1ed760] text-black'
                            : 'bg-white/10 text-white hover:bg-white/15'
                        }`}
                      >
                        Top {limit}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-2">
                  Territory
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {REGIONS.map((region) => (
                    <button
                      key={region}
                      type="button"
                      onClick={() => {
                        setActiveChart(region);
                        setMenuOpen(false);
                      }}
                      className={`px-3 py-2 rounded-lg text-left text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                        activeChart === region
                          ? 'bg-[#1ed760] text-black'
                          : 'bg-white/5 text-white hover:bg-white/10'
                      }`}
                    >
                      <span>{region}</span>
                      {activeChart === region && <Check className="w-3.5 h-3.5" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Exact Spotify Charts Header */}
        <header className="bg-white px-4 pt-4 pb-3 shrink-0 relative z-30">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setChartPickerOpen((prev) => !prev);
                setFreqDropdownOpen(false);
              }}
              className={`${
                chartTitle.length > 26 ? 'text-[16px]' : chartTitle.length > 20 ? 'text-[18.5px]' : 'text-[22px]'
              } font-extrabold tracking-[-0.03em] text-[#111111] leading-tight text-left hover:opacity-75 transition-opacity cursor-pointer break-words min-w-0`}
            >
              {chartTitle}
            </button>

            <button
              type="button"
              onClick={() => {
                setChartPickerOpen((prev) => !prev);
                setFreqDropdownOpen(false);
              }}
              title="Chart Options & Territories"
              aria-label="Chart Options & Territories"
              className="w-[26px] h-[26px] rounded-full border-[1.5px] border-[#333333] flex items-center justify-center text-[#333333] hover:bg-zinc-100 transition-colors shrink-0 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5 stroke-[2]" />
            </button>
          </div>

          <p className="text-[11.5px] font-normal text-[#5e5e5e] leading-snug mt-1">
            {chartSubtitle}
          </p>

          {/* Two Outlined Rounded Pills */}
          <div className="flex items-center gap-2 mt-3 relative">
            {/* Pill 1: Daily / Weekly */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setFreqDropdownOpen((prev) => !prev);
                  setChartPickerOpen(false);
                }}
                className="h-[34px] px-4 rounded-full border border-[#d4d4d4] bg-white hover:border-[#999999] flex items-center gap-2 text-[12px] font-bold text-[#111111] transition-colors cursor-pointer"
              >
                <span>{isWeekly ? 'Weekly' : 'Daily'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#111111] stroke-[2]" />
              </button>

              {freqDropdownOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-44 bg-white border border-zinc-200 rounded-2xl shadow-xl z-50 py-1.5 overflow-hidden">
                  <p className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Frequency
                  </p>
                  {(['daily', 'weekly'] as const).map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => {
                        setChartFrequency(freq);
                        setFreqDropdownOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-zinc-50 text-[#111111] cursor-pointer"
                    >
                      <span className="capitalize">{freq}</span>
                      {chartFrequency === freq && <Check className="w-3.5 h-3.5 text-[#1db954]" />}
                    </button>
                  ))}
                  <div className="my-1 border-t border-zinc-100" />
                  <p className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Chart Size
                  </p>
                  {([50, 200] as const).map((limit) => (
                    <button
                      key={limit}
                      type="button"
                      onClick={() => {
                        setChartLimit(limit);
                        setFreqDropdownOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-zinc-50 text-[#111111] cursor-pointer"
                    >
                      <span>Top {limit}</span>
                      {chartLimit === limit && <Check className="w-3.5 h-3.5 text-[#1db954]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Pill 2: Date / Region & Category Selector */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setChartPickerOpen((prev) => !prev);
                  setFreqDropdownOpen(false);
                }}
                className="h-[34px] px-4 rounded-full border border-[#d4d4d4] bg-white hover:border-[#999999] flex items-center gap-2 text-[12px] font-bold text-[#111111] transition-colors cursor-pointer"
              >
                <span>{datePillLabel}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#111111] stroke-[2]" />
              </button>

              {chartPickerOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-60 bg-white border border-zinc-200 rounded-2xl shadow-2xl z-50 py-2 max-h-80 overflow-y-auto custom-scroll">
                  <p className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Chart Type
                  </p>
                  <div className="px-2 pb-2 flex gap-1">
                    {([
                      { key: 'songs', label: 'Songs' },
                      { key: 'albums', label: 'Albums' },
                      { key: 'artists', label: 'Artists' }
                    ] as const).map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setChartCategory(cat.key)}
                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          chartCategory === cat.key
                            ? 'bg-[#111111] text-white'
                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-zinc-100 my-1" />
                  <p className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Territory
                  </p>
                  {REGIONS.map((region) => (
                    <button
                      key={region}
                      type="button"
                      onClick={() => {
                        setActiveChart(region);
                        setChartPickerOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-zinc-50 text-[#111111] cursor-pointer"
                    >
                      <span>{region}</span>
                      {activeChart === region && <Check className="w-3.5 h-3.5 text-[#1db954]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Optional Metric Info Strip */}
        {metricTooltip && (
          <div className="mx-4 mb-1 px-3 py-1.5 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-between text-[10.5px] text-zinc-700 shrink-0">
            <span>{metricTooltip}</span>
            <button
              type="button"
              onClick={() => setMetricTooltip(null)}
              className="ml-2 font-bold text-zinc-500 hover:text-black cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Column Header Bar */}
        <div className="px-2.5 py-2 bg-white border-b border-[#e5e5e5] flex items-center text-[10px] font-medium text-[#666666] shrink-0 select-none">
          <div className="w-[46px] shrink-0 pl-1">#</div>
          <div className="flex-1 min-w-0 uppercase tracking-wide text-[9.5px]">
            {chartCategory === 'songs' ? 'TRACK' : chartCategory === 'albums' ? 'ALBUM' : 'ARTIST'}
          </div>
          <button
            type="button"
            onClick={() => setMetricTooltip('Peak: Highest rank reached on this chart.')}
            className="w-[34px] shrink-0 flex items-center justify-center gap-0.5 hover:text-black cursor-pointer"
          >
            <QuestionCircle />
            <span>Peak</span>
          </button>
          <div className="w-[24px] shrink-0 text-center">Prev</div>
          <button
            type="button"
            onClick={() => setMetricTooltip(`Streak: Consecutive ${isWeekly ? 'weeks' : 'days'} on the chart.`)}
            className="w-[40px] shrink-0 flex items-center justify-center gap-0.5 hover:text-black cursor-pointer"
          >
            <QuestionCircle />
            <span>Streak</span>
          </button>
          <button
            type="button"
            onClick={() => setMetricTooltip('Streams: Official Spotify filtered streams (10-stream cap).')}
            className="w-[60px] shrink-0 flex items-center justify-end gap-0.5 hover:text-black cursor-pointer"
          >
            <QuestionCircle />
            <span>Streams</span>
          </button>
        </div>

        {/* Scrollable Chart Entries */}
        <div
          className="flex-1 overflow-y-auto bg-white divide-y divide-[#ebebeb] custom-scroll"
          onClick={() => {
            if (freqDropdownOpen) setFreqDropdownOpen(false);
            if (chartPickerOpen) setChartPickerOpen(false);
          }}
        >
          {spotifyChartData.map((entry) => {
            const isExpanded = expandedTrackId === entry.id;
            const titleSizeClass =
              entry.title.length > 30
                ? 'text-[9px]'
                : entry.title.length > 22
                ? 'text-[9.5px]'
                : entry.title.length > 14
                ? 'text-[10.5px]'
                : 'text-[11.5px]';
            const artistSizeClass =
              entry.artistName.length > 30
                ? 'text-[8px]'
                : entry.artistName.length > 20
                ? 'text-[8.5px]'
                : entry.artistName.length > 14
                ? 'text-[9.5px]'
                : 'text-[10.5px]';

            return (
              <div key={entry.id} className="flex flex-col bg-white">
                <div
                  onClick={() => setExpandedTrackId(isExpanded ? null : entry.id)}
                  className="px-2.5 py-2.5 flex items-center cursor-pointer transition-colors hover:bg-zinc-50/70"
                >
                  {/* Rank & Movement Pill */}
                  <div className="w-[46px] shrink-0 flex items-center gap-1">
                    <span className="w-4 text-right text-[11px] font-bold text-[#111111] tabular-nums">
                      {entry.rank}
                    </span>
                    {renderMovementBadge(entry)}
                  </div>

                  {/* Cover Art + Title & Artist */}
                  <div className="flex-1 min-w-0 flex items-center gap-2 pr-1">
                    <div className="w-[44px] h-[44px] bg-zinc-100 shrink-0 overflow-hidden">
                      {entry.coverArt ? (
                        <img
                          src={entry.coverArt}
                          alt={entry.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover block"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-400">
                          <Icons.Music className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className={`${titleSizeClass} font-bold text-[#111111] leading-[1.18] break-words line-clamp-2`}>
                        {entry.title}
                      </p>
                      <p className={`${artistSizeClass} font-normal text-[#666666] leading-[1.18] break-words line-clamp-2 mt-0.5`}>
                        {entry.artistName}
                      </p>
                    </div>
                  </div>

                  {/* Peak */}
                  <div className="w-[34px] shrink-0 text-center text-[10.5px] font-normal text-[#404040] tabular-nums">
                    {entry.peak}
                  </div>

                  {/* Prev */}
                  <div className="w-[24px] shrink-0 text-center text-[10.5px] font-normal text-[#404040] tabular-nums">
                    {entry.lastRank ?? '—'}
                  </div>

                  {/* Streak */}
                  <div className="w-[40px] shrink-0 text-center text-[10.5px] font-normal text-[#404040] tabular-nums">
                    {entry.streak}
                  </div>

                  {/* Streams */}
                  <div className="w-[60px] shrink-0 text-right text-[10.5px] font-normal text-[#111111] tabular-nums">
                    {entry.streams.toLocaleString()}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 py-2.5 bg-[#f8f8f8] border-t border-[#efefef] flex items-center justify-between text-[11px] text-zinc-600">
                    <div>
                      <span className="font-semibold text-zinc-800">Unfiltered: </span>
                      <span className="tabular-nums">{(entry.unfilteredStreams || entry.streams).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-800">Filtered Rate: </span>
                      <span className="tabular-nums">{entry.filterRatePct ?? 8.0}%</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ChartsApp;
