import React, { useState, useMemo } from 'react';
import { ArtistProfile } from '../types';
import { Icons } from '../constants';
import { APPLE_MUSIC_CITIES, generateAppleMusicChartData } from '../src/utils/appleMusicCharts';
import { ChevronLeft, ChevronDown, ChevronUp, ArrowUp, ArrowDown, Check } from 'lucide-react';

interface AppleMusicChartsAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

const REGIONS = ['Global', 'USA', 'UK', 'Canada'] as const;
const GENRES = ['Rap', 'Pop', 'Country', 'R&B'] as const;

const AppleMusicChartsApp: React.FC<AppleMusicChartsAppProps> = ({ artist, onBack }) => {
  const [appleMusicTab, setAppleMusicTab] = useState<'songs' | 'albums' | 'city' | 'genre'>('songs');
  const [appleMusicRegion, setAppleMusicRegion] = useState<string>('Global');
  const [selectedCityId, setSelectedCityId] = useState<string>('atlanta');
  const [selectedGenre, setSelectedGenre] = useState<'Rap' | 'Pop' | 'Country' | 'R&B'>('Rap');
  const [expandedAppleTrackId, setExpandedAppleTrackId] = useState<string | null>(null);
  const [regionPickerOpen, setRegionPickerOpen] = useState(false);

  const appleMusicChartData = useMemo(() => {
    return generateAppleMusicChartData({
      artist,
      chartType: appleMusicTab,
      region: appleMusicRegion,
      cityId: selectedCityId,
      genre: selectedGenre
    });
  }, [artist, appleMusicTab, appleMusicRegion, selectedCityId, selectedGenre]);

  const activeCityObj = useMemo(() => {
    return APPLE_MUSIC_CITIES.find(c => c.id === selectedCityId) || APPLE_MUSIC_CITIES[0];
  }, [selectedCityId]);

  const isCityNo1Unlocked = useMemo(() => {
    return (artist.unlockedAppleMusicCities || []).includes(activeCityObj.name) ||
           (artist.unlockedAppleMusicCities || []).includes(activeCityObj.id);
  }, [artist.unlockedAppleMusicCities, activeCityObj]);

  const appleFeatured = useMemo(() => {
    const topEntry = appleMusicChartData[0];
    const playerEntry = appleMusicChartData.find(e => e.isPlayer);
    return { topEntry, playerEntry };
  }, [appleMusicChartData]);

  const chartHeaderTitle = useMemo(() => {
    if (appleMusicTab === 'city') return `Top 25: ${activeCityObj.name}`;
    if (appleMusicTab === 'genre') return `Top 100: ${selectedGenre}`;
    if (appleMusicTab === 'albums') return `Top Albums: ${appleMusicRegion}`;
    return `Top 100: ${appleMusicRegion}`;
  }, [appleMusicTab, activeCityObj.name, selectedGenre, appleMusicRegion]);

  const chartContextLabel = useMemo(() => {
    if (appleMusicTab === 'city') return `${activeCityObj.flag} ${activeCityObj.name} · ${activeCityObj.headline}`;
    if (appleMusicTab === 'genre') return `${appleMusicRegion} · ${selectedGenre} Paid Streams`;
    if (appleMusicTab === 'albums') return `${appleMusicRegion} · Album Chart`;
    return `${appleMusicRegion} · Updated Daily`;
  }, [appleMusicTab, activeCityObj, appleMusicRegion, selectedGenre]);

  const formatCompactStreams = (num: number) => {
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
    return num.toLocaleString();
  };

  return (
    <div className="h-full w-full bg-[#e4e4e7] text-[#1d1d1f] flex flex-col overflow-hidden font-sans select-none animate-in fade-in duration-300">
      {/* Real Mobile Apple Music Charts Viewport */}
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-white flex flex-col relative overflow-hidden shadow-2xl border-x border-zinc-200">
        {/* Sticky iOS Apple Music Top Navigation Bar */}
        <header className="h-[52px] bg-white/95 backdrop-blur-xl border-b border-[#e5e5ea] px-3 flex items-center justify-between shrink-0 z-40">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-1 flex items-center gap-0.5 text-[#fa243c] hover:opacity-75 transition-opacity cursor-pointer shrink-0"
            aria-label="Back to Dashboard"
          >
            <ChevronLeft className="w-5 h-5 stroke-[2.4]" />
            <span className="text-[15px] font-medium tracking-tight">Back</span>
          </button>

          <div className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <span className="w-5 h-5 rounded-[5px] bg-gradient-to-b from-[#fc5c65] to-[#fa243c] text-white flex items-center justify-center shadow-xs">
              <Icons.AppleNote size={12} />
            </span>
            <span className="text-[15px] font-bold tracking-tight text-[#1d1d1f]">
              Apple Music Charts
            </span>
          </div>

          <div className="relative flex items-center justify-end shrink-0">
            {appleMusicTab !== 'city' ? (
              <button
                type="button"
                onClick={() => setRegionPickerOpen(prev => !prev)}
                className="min-h-[36px] px-2.5 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] text-[#fa243c] text-[12px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{appleMusicRegion}</span>
                <ChevronDown className="w-3.5 h-3.5 stroke-[2.2]" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-full overflow-hidden bg-[#f2f2f7] border border-black/10 flex items-center justify-center text-[11px] font-bold text-[#1d1d1f] shrink-0">
                {artist.profilePic ? (
                  <img src={artist.profilePic} alt={artist.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  artist.name[0]
                )}
              </div>
            )}

            {regionPickerOpen && appleMusicTab !== 'city' && (
              <div className="absolute right-0 top-full mt-1.5 w-36 bg-white border border-[#e5e5ea] rounded-2xl shadow-xl py-1.5 z-50">
                {REGIONS.map((region) => (
                  <button
                    key={region}
                    type="button"
                    onClick={() => {
                      setAppleMusicRegion(region);
                      setRegionPickerOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] font-semibold flex items-center justify-between hover:bg-[#f2f2f7] text-[#1d1d1f] cursor-pointer"
                  >
                    <span>{region}</span>
                    {appleMusicRegion === region && <Check className="w-4 h-4 text-[#fa243c]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Body */}
        <div
          className="flex-1 overflow-y-auto custom-scroll bg-white"
          onClick={() => {
            if (regionPickerOpen) setRegionPickerOpen(false);
          }}
        >
          {/* Large iOS Title + Segmented Chart Switcher */}
          <div className="px-4 pt-4 pb-3 space-y-3">
            <div>
              <h1 className="text-[28px] font-extrabold tracking-tight text-[#1d1d1f] leading-tight">
                Charts
              </h1>
              <p className="text-[12px] text-[#86868b] font-medium mt-0.5">
                {chartContextLabel}
              </p>
            </div>

            {/* iOS Segmented Control */}
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#f2f2f7] rounded-[10px]">
              {([
                { id: 'songs', label: 'Songs' },
                { id: 'albums', label: 'Albums' },
                { id: 'city', label: 'Cities' },
                { id: 'genre', label: 'Genres' }
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAppleMusicTab(tab.id);
                    setExpandedAppleTrackId(null);
                  }}
                  className={`py-1.5 rounded-[8px] text-[12px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    appleMusicTab === tab.id
                      ? 'bg-white text-[#1d1d1f] shadow-xs'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Genre Filter Strip (when Genres tab active) */}
            {appleMusicTab === 'genre' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                {GENRES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setSelectedGenre(g)}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedGenre === g
                        ? 'bg-[#fa243c] text-white'
                        : 'bg-[#f2f2f7] text-[#1d1d1f] hover:bg-[#e5e5ea]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}

            {/* City Selector Strip (when Cities tab active) */}
            {appleMusicTab === 'city' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                {APPLE_MUSIC_CITIES.map((c) => {
                  const isSelected = selectedCityId === c.id;
                  const hasNo1 = (artist.unlockedAppleMusicCities || []).includes(c.name) ||
                                 (artist.unlockedAppleMusicCities || []).includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCityId(c.id)}
                      className={`px-3 py-1.5 rounded-full text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#fa243c] text-white'
                          : 'bg-[#f2f2f7] text-[#1d1d1f] hover:bg-[#e5e5ea]'
                      }`}
                    >
                      <span>{c.flag}</span>
                      <span>{c.name}</span>
                      {hasNo1 && (
                        <span className={`text-[10px] font-bold ${isSelected ? 'text-yellow-200' : 'text-[#fa243c]'}`}>
                          #1
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Apple Music Top Chart Editorial Playlist Card */}
          <div className="px-4 pb-3">
            <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-[#f5f5f7] border border-black/[0.04]">
              {/* Authentic Apple Music Top 100 Square Artwork Tile */}
              <div className="w-[88px] h-[88px] rounded-xl overflow-hidden shrink-0 relative bg-gradient-to-br from-[#ff5e62] via-[#fa243c] to-[#b8112b] shadow-sm flex flex-col justify-between p-2.5 text-white">
                {appleFeatured.playerEntry?.coverArt || appleFeatured.topEntry?.coverArt ? (
                  <>
                    <img
                      src={appleFeatured.playerEntry?.coverArt || appleFeatured.topEntry?.coverArt || ''}
                      alt={chartHeaderTitle}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/15" />
                  </>
                ) : null}
                <div className="relative z-10 flex items-center gap-1 text-[9px] font-bold tracking-wide uppercase">
                  <Icons.AppleNote size={10} />
                  <span>Music</span>
                </div>
                <div className="relative z-10">
                  <p className="text-[11px] font-extrabold leading-tight">
                    {appleMusicTab === 'city' ? activeCityObj.name : appleMusicTab === 'genre' ? selectedGenre : appleMusicRegion}
                  </p>
                  <p className="text-[9px] font-semibold text-white/85">
                    {appleMusicTab === 'albums' ? 'Top Albums' : 'Top 100'}
                  </p>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <p className={`${
                  chartHeaderTitle.length > 26 ? 'text-[13px]' : chartHeaderTitle.length > 20 ? 'text-[14.5px]' : 'text-[16px]'
                } font-bold text-[#1d1d1f] tracking-tight leading-tight break-words line-clamp-2`}>
                  {chartHeaderTitle}
                </p>
                {(() => {
                  const featuredLine = appleFeatured.playerEntry
                    ? `Your Peak: #${appleFeatured.playerEntry.rank} · ${appleFeatured.playerEntry.title}`
                    : `#1: ${appleFeatured.topEntry?.title || 'Chart Update'} — ${appleFeatured.topEntry?.artistName || ''}`;
                  return (
                    <p className={`${
                      featuredLine.length > 34 ? 'text-[10.5px]' : 'text-[12px]'
                    } font-semibold text-[#fa243c] leading-tight break-words line-clamp-2`}>
                      {featuredLine}
                    </p>
                  );
                })()}
                <p className="text-[11px] text-[#6e6e73] leading-snug">
                  100% paid streams · Billboard SEA 1,250:1
                </p>
              </div>
            </div>

            {/* City #1 Perk Callout when viewing Cities */}
            {appleMusicTab === 'city' && (
              <div className={`mt-2.5 px-3.5 py-2.5 rounded-xl border text-[12px] ${
                isCityNo1Unlocked
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-[#f5f5f7] border-black/[0.06] text-[#3a3a3c]'
              }`}>
                <p className="font-bold">
                  {isCityNo1Unlocked
                    ? `${activeCityObj.name} #1 Perks Active`
                    : `Reach #1 in ${activeCityObj.name}`}
                </p>
                <p className="text-[11px] opacity-80 mt-0.5 leading-snug">
                  {isCityNo1Unlocked
                    ? `+30% airplay on ${activeCityObj.radioStationName || 'local stations'} · +25% tour ticket demand.`
                    : `Unlocks local ${activeCityObj.radioStationName || 'radio'} rotation & tour ticket demand boost.`}
                </p>
              </div>
            )}
          </div>

          {/* Section Title Row */}
          <div className="px-4 py-2 border-y border-[#e5e5ea] bg-[#fafafa] flex items-center justify-between text-[11px] font-semibold text-[#6e6e73]">
            <span>{appleMusicTab === 'albums' ? 'Top Albums' : 'Top Songs'}</span>
            <span>24h Paid Plays · Peak</span>
          </div>

          {/* Real iOS Apple Music Chart Rows */}
          <div className="divide-y divide-[#e5e5ea] pb-6">
            {appleMusicChartData.map((entry) => {
              const isExpanded = expandedAppleTrackId === entry.id;
              const isNew = entry.lastRank === null;
              const rankDiff = entry.lastRank !== null ? entry.lastRank - entry.rank : 0;
              const artistSubline = `${entry.artistName} · ${entry.genre || 'Pop'}`;
              const titleSizeClass =
                entry.title.length > 34
                  ? 'text-[10.5px]'
                  : entry.title.length > 24
                  ? 'text-[11.5px]'
                  : entry.title.length > 16
                  ? 'text-[12.5px]'
                  : 'text-[14px]';
              const artistSizeClass =
                artistSubline.length > 36
                  ? 'text-[9.5px]'
                  : artistSubline.length > 26
                  ? 'text-[10.5px]'
                  : artistSubline.length > 18
                  ? 'text-[11px]'
                  : 'text-[12px]';

              return (
                <div key={entry.id} className={entry.isPlayer ? 'bg-[#fa243c]/[0.05]' : 'bg-white'}>
                  <button
                    type="button"
                    onClick={() => setExpandedAppleTrackId(isExpanded ? null : entry.id)}
                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left hover:bg-[#f5f5f7]/80 transition-colors cursor-pointer"
                  >
                    {/* Cover Art */}
                    <div className="w-[46px] h-[46px] rounded-[8px] bg-[#f2f2f7] border border-black/[0.08] overflow-hidden shrink-0">
                      {entry.coverArt ? (
                        <img
                          src={entry.coverArt}
                          alt={entry.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#86868b]">
                          <Icons.AppleNote size={18} />
                        </div>
                      )}
                    </div>

                    {/* Rank + Movement Indicator */}
                    <div className="w-[24px] shrink-0 flex flex-col items-center justify-center">
                      <span className={`text-[13.5px] font-bold tabular-nums leading-none ${
                        entry.rank <= 3 || entry.isPlayer ? 'text-[#fa243c]' : 'text-[#1d1d1f]'
                      }`}>
                        {entry.rank}
                      </span>
                      <div className="mt-1 flex items-center justify-center text-[9.5px] font-bold leading-none tabular-nums">
                        {isNew ? (
                          <span className="text-[#fa243c] uppercase tracking-tight">NEW</span>
                        ) : rankDiff === 0 ? (
                          <span className="text-[#aeaeb2]">•</span>
                        ) : rankDiff > 0 ? (
                          <span className="text-[#248a3d] flex items-center">
                            <ArrowUp className="w-2.5 h-2.5 stroke-[2.5]" />
                            {rankDiff}
                          </span>
                        ) : (
                          <span className="text-[#d70015] flex items-center">
                            <ArrowDown className="w-2.5 h-2.5 stroke-[2.5]" />
                            {Math.abs(rankDiff)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Title & Artist */}
                    <div className="min-w-0 flex-1">
                      <p className={`${titleSizeClass} font-semibold leading-[1.2] break-words line-clamp-2 ${
                        entry.isPlayer ? 'text-[#fa243c]' : 'text-[#1d1d1f]'
                      }`}>
                        {entry.title}
                      </p>
                      <p className={`${artistSizeClass} text-[#6e6e73] leading-[1.2] break-words line-clamp-2 mt-0.5`}>
                        {artistSubline}
                      </p>
                    </div>

                    {/* Right Streams & Peak */}
                    <div className="shrink-0 flex items-center gap-2">
                      <div className="text-right">
                        <p className="text-[12.5px] font-semibold text-[#1d1d1f] tabular-nums leading-snug">
                          {formatCompactStreams(entry.streams)}
                        </p>
                        <p className="text-[10.5px] text-[#86868b] tabular-nums leading-snug">
                          Peak #{entry.peak}
                        </p>
                      </div>
                      <span className="text-[#aeaeb2]">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 py-3 bg-[#f5f5f7] border-t border-[#e5e5ea] text-[12px] space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[#6e6e73]">24h Paid Plays</span>
                        <span className="font-semibold text-[#1d1d1f] tabular-nums">
                          {entry.streams.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6e6e73]">Billboard SEA Units (1,250:1)</span>
                        <span className="font-semibold text-[#fa243c] tabular-nums">
                          {(entry.billboardSePoints || Math.floor(entry.streams / 1250)).toLocaleString()} units
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6e6e73]">Previous / Peak</span>
                        <span className="font-semibold text-[#1d1d1f] tabular-nums">
                          {entry.lastRank ? `#${entry.lastRank}` : 'Debut'} · Peak #{entry.peak}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6e6e73]">Audio Tier</span>
                        <span className="font-semibold text-[#1d1d1f]">
                          100% Paid · Lossless / Apple Digital Master
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppleMusicChartsApp;
