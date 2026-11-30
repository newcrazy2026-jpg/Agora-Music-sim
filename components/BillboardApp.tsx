import React, { useState } from 'react';
import { ArtistProfile, BillboardEntry, Genre } from '../types';
import { Icons, BILLBOARD_CHART_AI_COVER, UK_CHART_AI_COVER, getAIChartCoverArt } from '../constants';
import { BillboardBoxscoreApp } from './BillboardBoxscoreApp';
import { UKChartHistoryApp } from './UKChartHistoryApp';
import { ChartBreakdownDrawer } from './ChartBreakdownDrawer';
import ChartHistoryVideoModal from './ChartHistoryVideoModal';
import { BillboardMobileChartView } from './BillboardMobileChartView';

interface BillboardAppProps {
  artist: ArtistProfile;
  genreFilter?: Genre;
  onBack: () => void;
  defaultView?: 'hot100' | 'alt100' | 'rap100' | 'country100' | 'global200' | 'globalExclUs' | 'ukSingles' | 'ukAlbums' | 'ukChartHistory' | 'koreaSongs' | 'canadianHot100' | 'boxscore';
  onUpdateArtist?: (updated: ArtistProfile) => void;
}

const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const BillboardApp: React.FC<BillboardAppProps> = ({ artist, genreFilter, onBack, defaultView, onUpdateArtist }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedBreakdownEntry, setSelectedBreakdownEntry] = useState<BillboardEntry | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [view, setView] = useState<'hot100' | 'alt100' | 'rap100' | 'country100' | 'global200' | 'globalExclUs' | 'ukSingles' | 'ukAlbums' | 'ukChartHistory' | 'koreaSongs' | 'canadianHot100' | 'boxscore'>(
    defaultView || (genreFilter === Genre.RAP ? 'rap100' : genreFilter === Genre.COUNTRY ? 'country100' : 'hot100')
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number | null>(null);
  const [showVideoModal, setShowVideoModal] = useState<boolean>(false);

  if (view === 'boxscore') {
    return <BillboardBoxscoreApp artist={artist} onBack={() => setView('hot100')} />;
  }

  if (view === 'ukChartHistory') {
    return <UKChartHistoryApp artist={artist} onBack={onBack} />;
  }
  
  const billboardHistory = view === 'hot100' ? (artist.billboardHistory || []) : 
                           view === 'canadianHot100' ? (artist.canadianHot100History || []) :
                           view === 'rap100' ? (artist.billboardRapHistory || []) : 
                           view === 'country100' ? (artist.billboardCountryHistory || []) :
                           view === 'global200' ? (artist.billboardGlobalHistory || []) :
                           view === 'globalExclUs' ? (artist.billboardGlobalExclUsHistory || []) :
                           view === 'koreaSongs' ? (artist.billboardKoreaHistory || []) :
                           view === 'ukSingles' ? (artist.ukSinglesHistory || []) :
                           view === 'ukAlbums' ? (artist.ukAlbumsHistory || []) :
                           (artist.billboardAlternativeHistory || []);
  
  const effectiveIndex = (selectedWeekIndex !== null && selectedWeekIndex >= 0 && selectedWeekIndex < billboardHistory.length)
    ? selectedWeekIndex
    : (billboardHistory.length > 0 ? billboardHistory.length - 1 : 0);

  const currentChart = billboardHistory.length > 0 ? billboardHistory[effectiveIndex] : null;

  const getUkDateRange = (weekDateString: string | undefined): string => {
    if (!weekDateString) return 'TBD';
    const parsedDate = new Date(weekDateString);
    if (isNaN(parsedDate.getTime())) return weekDateString;
    
    const end = new Date(parsedDate);
    end.setDate(end.getDate() - 1); // 1 day before Friday publication date
    
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    
    const formatUkDate = (d: Date) => {
      const day = d.getDate();
      const month = MONTHS_FULL[d.getMonth()];
      const year = d.getFullYear();
      return `${day} ${month} ${year}`;
    };
    
    return `${formatUkDate(start)} - ${formatUkDate(end)}`;
  };

  const formatChartDate = (dateStr?: string): string => {
    if (!dateStr) return 'TBD';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };
  
  const formatRankChange = (entry: BillboardEntry) => {
    if (entry.lastWeek === null) {
      if (entry.weeksOnChart > 1) {
        return <span className="text-[10px] font-black text-blue-500 uppercase tracking-tighter">Re-Entry</span>;
      }
      return <span className="text-[10px] font-black text-[#00eb9c] uppercase tracking-tighter">New</span>;
    }
    
    if (entry.lastWeek === entry.rank) return <span className="text-zinc-400">–</span>;
    
    if (entry.lastWeek > entry.rank) {
      return (
        <div className="flex flex-col items-center gap-0.5 text-[#00eb9c]">
          <svg width="8" height="8" viewBox="0 0 10 10" fill="currentColor">
            <path d="M5 0L10 10H0L5 0Z" />
          </svg>
          <span className="text-[9px] font-bold">{entry.lastWeek - entry.rank}</span>
        </div>
      );
    }
    
    return (
      <div className="flex flex-col items-center gap-0.5 text-rose-500">
        <svg width="8" height="8" viewBox="0 0 10 10" fill="currentColor">
          <path d="M5 10L10 0H0L5 10Z" />
        </svg>
        <span className="text-[9px] font-bold">{entry.rank - entry.lastWeek}</span>
      </div>
    );
  };

  const formatUkRankChange = (entry: BillboardEntry) => {
    if (entry.lastWeek === null) {
      if (entry.weeksOnChart > 1) {
        return <span className="text-[9px] font-black text-[#e6007e] uppercase tracking-widest bg-[#e6007e]/10 px-1.5 py-0.5 rounded-sm">RE-ENTRY</span>;
      }
      return <span className="text-[9px] font-black text-[#e6007e] uppercase tracking-widest bg-[#e6007e]/10 px-1.5 py-0.5 rounded-sm">NEW</span>;
    }
    
    if (entry.lastWeek === entry.rank) {
      return <span className="text-zinc-400 font-bold text-sm">=</span>;
    }
    
    if (entry.lastWeek > entry.rank) {
      return (
        <div className="flex items-center gap-0.5 text-[#e6007e] font-black text-xs">
          <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="rotate-0">
            <path d="M5 1L9 9H1L5 1Z" />
          </svg>
          <span>{entry.lastWeek - entry.rank}</span>
        </div>
      );
    }
    
    return (
      <div className="flex items-center gap-0.5 text-sky-500 font-black text-xs">
        <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" className="rotate-180">
          <path d="M5 1L9 9H1L5 1Z" />
        </svg>
        <span>{entry.rank - entry.lastWeek}</span>
      </div>
    );
  };

  // RENDER CUSTOM UK SINGLES / ALBUMS CHART
  if (view === 'ukSingles' || view === 'ukAlbums') {
    const isUkAlbums = view === 'ukAlbums';
    const chartTitle = isUkAlbums ? "Official Albums Chart Top 100" : "Official Singles Chart Top 100";
    const chartDesc = isUkAlbums
      ? "The Official Albums Chart Top 100 reflects the UK’s biggest albums of the week, based on physical sales, digital downloads, and album streams. Created exclusively from official UK tracking data."
      : "The Official Singles Chart Top 100 reflects the UK’s biggest songs of the week, based on sales of downloads, CDs, vinyl, audio streams and video streams. Created exclusively from official UK tracking data.";
    const brandLabel = isUkAlbums ? "official albums chart" : "official singles chart";

    return (
      <div className="h-full w-full bg-zinc-200 flex justify-center overflow-hidden font-sans select-none animate-in fade-in duration-500">
        <div className="h-full w-full max-w-[430px] mx-auto bg-white text-black flex flex-col overflow-hidden border-x border-zinc-200 shadow-2xl">
          {/* UK Header Section */}
          <div className="px-4 py-4 bg-white shrink-0 border-b border-zinc-100">
            <div className="flex flex-col gap-3">
              {/* Back Nav */}
              <button onClick={onBack} className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#e6007e] hover:brightness-90 flex items-center gap-1.5 transition-all w-fit">
                <Icons.ArrowLeft className="w-3.5 h-3.5" /> BACK TO DASHBOARD
              </button>

              {/* Official Top Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button 
                  onClick={() => setView('ukSingles')} 
                  className={`px-3.5 py-1.5 rounded-full text-[10px] font-bold tracking-wider transition-all uppercase shrink-0 ${
                    view === 'ukSingles' ? 'bg-[#e6007e] text-white shadow-sm' : 'border border-[#e6007e] text-[#e6007e] hover:bg-[#e6007e]/5'
                  }`}
                >
                  SINGLES
                </button>
                <button 
                  onClick={() => setView('ukAlbums')} 
                  className={`px-3.5 py-1.5 rounded-full text-[10px] font-bold tracking-wider transition-all uppercase shrink-0 ${
                    view === 'ukAlbums' ? 'bg-[#e6007e] text-white shadow-sm' : 'border border-[#e6007e] text-[#e6007e] hover:bg-[#e6007e]/5'
                  }`}
                >
                  ALBUMS
                </button>
                <button 
                  onClick={() => setView('ukChartHistory')} 
                  className="bg-[#0b163a] text-white px-3.5 py-1.5 rounded-full text-[10px] font-bold tracking-wider hover:brightness-125 transition-all uppercase shrink-0"
                >
                  CHART HISTORY
                </button>
              </div>

              {/* Date controller with Calendars */}
              <div className="flex items-center justify-between gap-2 border border-zinc-200 rounded-lg px-2.5 py-1.5 bg-zinc-50 text-xs">
                <button className="px-2 font-black text-[#004b87] hover:opacity-70 transition-all">&lt;</button>
                <div className="flex items-center gap-1.5">
                  <Icons.Calendar className="w-3.5 h-3.5 text-[#004b87]" />
                  <span className="font-extrabold text-[#004b87] text-[11px]">{currentChart ? formatChartDate(currentChart.weekDate) : 'TBD'}</span>
                </div>
                <button className="px-2 font-black text-[#004b87] hover:opacity-70 transition-all">&gt;</button>
              </div>

              {/* Title Block */}
              <div className="space-y-1">
                <h1 className="text-xl font-[950] tracking-tight text-[#0f1b43] leading-tight">
                  {chartTitle}
                </h1>
                <p className="text-xs font-black text-[#e6007e] uppercase tracking-wider">
                  {getUkDateRange(currentChart?.weekDate)}
                </p>
                <p className="text-[11px] text-zinc-500 leading-snug">
                  {chartDesc}
                </p>
              </div>
            </div>
          </div>

          {/* Brand strip */}
          <div className="bg-[#0b163a] py-2.5 px-4 shrink-0 flex items-center justify-between text-white">
            <span className="font-[900] uppercase tracking-[0.2em] text-xs text-white/95 flex items-center gap-2">
              <span className="w-2 h-2 bg-[#e6007e] rounded-full animate-pulse" />
              {brandLabel}
            </span>
            <div className="w-5 h-5 bg-white relative flex items-center justify-center rounded-[2px] shadow-md shrink-0">
              <div className="w-3 h-3 bg-[#0b163a] absolute -top-1 -right-1 rotate-45" />
              <span className="text-[6px] font-black text-[#0b163a] mt-1 mr-1">UK</span>
            </div>
          </div>

          {/* Entries scroll */}
          <div className="flex-1 overflow-y-auto bg-white custom-scroll px-3.5 py-3">
            <div className="divide-y divide-zinc-100">
              {currentChart?.entries.slice(0, 100).map((entry: any, idx: number) => {
                const entryKey = entry.songId || entry.albumId || `entry-${idx}`;
                const isNo1 = entry.rank === 1;
                const isExpanded = expandedId === entryKey;

                return (
                  <div key={`${entryKey}-${entry.rank || idx}`} className={`flex flex-col py-3 ${isNo1 ? 'bg-[#e6007e]/[0.03] -mx-2 px-2 border-l-4 border-[#e6007e] rounded-r-lg' : ''}`}>
                    <div className="flex items-center gap-2.5">
                      {/* Rank Indicator */}
                      <div className="w-9 shrink-0 flex flex-col items-center justify-center text-center">
                        <span className={`font-[1000] tracking-tighter text-[#0b163a] leading-none ${isNo1 ? 'text-2xl' : 'text-lg'}`}>
                          {entry.rank}
                        </span>
                        <div className="mt-1">{formatUkRankChange(entry)}</div>
                      </div>

                      {/* Artwork with Rounded Corner */}
                      <div className={`relative group shrink-0 overflow-hidden rounded-md border border-zinc-200/60 shadow-sm ${isNo1 ? 'w-16 h-16' : 'w-12 h-12'}`}>
                        {(() => {
                          const resolvedCover = entry.isPlayer
                            ? entry.coverArt
                            : getAIChartCoverArt(entry.artistName, UK_CHART_AI_COVER, entry.title, isUkAlbums);
                          return resolvedCover ? (
                            <img src={resolvedCover} className="w-full h-full object-cover" alt={entry.title} referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-full h-full bg-zinc-100 flex items-center justify-center text-zinc-300">
                              <Icons.Music />
                            </div>
                          );
                        })()}
                      </div>

                      {/* Song & Artist details */}
                      <div className="flex-1 min-w-0 pr-1">
                        <h3 className={`font-[950] tracking-tight uppercase leading-tight text-[#0b163a] break-words line-clamp-2 hover:text-[#e6007e] transition-colors cursor-pointer ${
                          isNo1 ? 'text-sm' : 'text-xs'
                        }`}>
                          {entry.title}
                        </h3>
                        <p className="font-semibold tracking-wide text-zinc-500 uppercase truncate text-[10px] mt-0.5">
                          {entry.artistName}
                        </p>
                        <div className="flex items-center gap-2.5 text-[9px] font-extrabold uppercase tracking-wider text-zinc-400 mt-1">
                          <span>LW <strong className="text-[#0b163a]">{entry.lastWeek || 'NEW'}</strong></span>
                          <span>PK <strong className="text-[#e6007e]">#{entry.peak}</strong></span>
                          <span>WKS <strong className="text-[#0b163a]">{entry.weeksOnChart}</strong></span>
                        </div>
                      </div>

                      {/* Control buttons */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button 
                          onClick={() => setExpandedId(isExpanded ? null : entryKey)}
                          className={`w-7 h-7 rounded-full border border-zinc-200 flex items-center justify-center text-[11px] font-extrabold transition-all shadow-sm ${
                            isExpanded ? 'bg-[#e6007e] border-[#e6007e] text-white' : 'bg-white text-[#0b163a] hover:border-[#e6007e] hover:text-[#e6007e]'
                          }`}
                        >
                          i
                        </button>
                        <button className="w-7 h-7 rounded-full bg-[#004b87] text-white hover:brightness-110 flex items-center justify-center transition-all shadow-sm">
                          <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Expanded Detail box inside row */}
                    {isExpanded && (
                      <div className="bg-[#0b163a]/5 border-t border-[#0b163a]/10 p-3 mt-2.5 rounded-md flex items-center justify-around gap-2 text-[#0b163a] text-center animate-in slide-in-from-top-2">
                        <div>
                          <p className="text-[8px] font-extrabold uppercase tracking-widest text-zinc-400">Debut Spot</p>
                          <p className="text-lg font-black text-[#e6007e]">#{entry.debutPosition || entry.rank}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-extrabold uppercase tracking-widest text-zinc-400">Peak Spot</p>
                          <p className="text-lg font-black text-[#e6007e]">#{entry.peak}</p>
                          <p className="text-[8px] font-bold text-zinc-500">{entry.peakDate || 'TBD'}</p>
                        </div>
                        <div className="max-w-[110px]">
                          <p className="text-[8px] font-extrabold uppercase tracking-widest text-zinc-400">Item ID</p>
                          <p className="text-[10px] font-mono text-zinc-500 truncate select-all">{entryKey}</p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {!currentChart && (
                <div className="py-24 text-center text-zinc-400 italic text-xs font-medium px-4">
                  The {chartTitle} hasn't been compiled yet. Wait for the Friday tracking update!
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const chartTitle =
    view === 'hot100'
      ? 'Billboard Hot 100™'
      : view === 'canadianHot100'
      ? 'Billboard Canadian Hot 100'
      : view === 'rap100'
      ? 'Hot Rap Songs'
      : view === 'country100'
      ? 'Hot Country Songs'
      : view === 'global200'
      ? 'Billboard Global 200'
      : view === 'globalExclUs'
      ? 'Billboard Global Excl. U.S.'
      : view === 'koreaSongs'
      ? 'South Korea Songs'
      : 'Alternative Songs';

  // RENDER STANDARD BILLBOARD CHART (MOBILE DESIGN)
  return (
    <>
      <BillboardMobileChartView
        chartTitle={chartTitle}
        weekDate={currentChart?.weekDate}
        entries={(currentChart?.entries || []).map((entry, idx) => ({
          id: `${entry.songId || 'song'}-${entry.rank || idx}`,
          rank: entry.rank,
          lastWeek: entry.lastWeek,
          peak: entry.peak,
          weeksOnChart: entry.weeksOnChart,
          title: entry.title,
          artistName: entry.artistName,
          coverArt: entry.isPlayer ? entry.coverArt : getAIChartCoverArt(entry.artistName, BILLBOARD_CHART_AI_COVER, entry.title, false),
          isPlayer: entry.isPlayer,
          debutPosition: entry.debutPosition,
          peakDate: entry.peakDate,
          points: entry.points,
          rawEntry: entry,
        }))}
        chartOptions={[
          { key: 'hot100', label: 'Hot 100' },
          { key: 'canadianHot100', label: 'Canadian Hot 100', badge: 'CANADA' },
          { key: 'rap100', label: 'Hot Rap Songs', badge: 'RAP' },
          { key: 'global200', label: 'Billboard Global 200' },
          { key: 'globalExclUs', label: 'Billboard Global Excl. U.S.' },
          { key: 'koreaSongs', label: 'South Korea Songs', badge: 'KOREA' },
          { key: 'alt100', label: 'Alternative Songs' },
          { key: 'country100', label: 'Hot Country Songs' },
          { key: 'boxscore', label: 'Billboard Boxscore' },
        ]}
        currentView={view}
        onSelectView={(key) => {
          setView(key as any);
          setSelectedWeekIndex(null);
        }}
        onBack={onBack}
        onOpenBreakdown={(raw) => setSelectedBreakdownEntry(raw)}
        onOpenVideoModal={() => setShowVideoModal(true)}
        weekDates={billboardHistory.map((h) => h.weekDate)}
        selectedWeekIndex={effectiveIndex}
        onSelectWeekIndex={setSelectedWeekIndex}
        emptyMessage="The weekly Billboard chart hasn't been compiled yet. Keep releasing and promoting to appear on the next chart!"
      />

      {/* Chart Breakdown Drawer */}
      {selectedBreakdownEntry && (
        <ChartBreakdownDrawer
          entry={selectedBreakdownEntry}
          type="hot100"
          onClose={() => setSelectedBreakdownEntry(null)}
        />
      )}

      {/* Chart History Video Modal */}
      {showVideoModal && (
        <ChartHistoryVideoModal
          artist={artist}
          initialChartType={
            view === 'global200' ? 'global200' :
            view === 'globalExclUs' ? 'globalExclUs' :
            view === 'rap100' ? 'rap100' :
            view === 'country100' ? 'country100' :
            view === 'alt100' ? 'alt100' : 'hot100'
          }
          onClose={() => setShowVideoModal(false)}
          onUpdateArtist={onUpdateArtist}
        />
      )}
    </>
  );
};

export default BillboardApp;
