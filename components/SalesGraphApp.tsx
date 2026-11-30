
import React, { useMemo, useState, useEffect } from 'react';
import { ArtistProfile, ReleaseType } from '../types';
import { Icons } from '../constants';

interface SalesGraphAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

interface ProjectData {
  id: string;
  title: string;
  cover: string | null;
  totalSales: number;
  firstWeekSales: number;
  globalTotalSales: number;
}

const SalesGraphApp: React.FC<SalesGraphAppProps> = ({ artist, onBack }) => {
  const [metric, setMetric] = useState<'Total' | 'FirstWeek' | 'GlobalTotal'>('Total');
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    setAnimate(false);
    const timer = setTimeout(() => setAnimate(true), 100);
    return () => clearTimeout(timer);
  }, [metric]);

  const projects = useMemo((): ProjectData[] => {
    const data: Record<string, { id: string; title: string; cover: string | undefined; streams: number; apple: number; amazon: number; youtube: number; soundcloud: number; sales: number; itunes: number; usaSales: number; firstWeekUsaUnits: number }> = {};
    
    artist.songs.forEach(song => {
      const isAlbumProject = song.releaseType === ReleaseType.EP || song.releaseType === ReleaseType.ALBUM || song.releaseType === ReleaseType.DELUXE || song.releaseType === ReleaseType.COLLAB_ALBUM;
      if (song.status === 'Released' && isAlbumProject) {
        const key = song.projectTitle || "Untitled Project";
        if (!data[key]) {
          data[key] = {
            id: song.id,
            title: key,
            cover: song.coverArt,
            streams: 0,
            apple: 0,
            amazon: 0,
            youtube: 0,
            soundcloud: 0,
            sales: 0,
            itunes: 0,
            usaSales: 0,
            firstWeekUsaUnits: 0
          };
        }
        
        // Sum up raw global metrics for the project
        data[key].streams += song.streams || 0;
        data[key].apple += song.appleMusicStreams || 0;
        data[key].amazon += song.amazonMusicStreams || 0;
        data[key].youtube += song.youtubeMusicStreams || 0;
        data[key].soundcloud += (song.soundCloudStreams || 0) * 0.8;
        data[key].sales += song.sales || 0;
        data[key].itunes += song.itunesSales || 0;
        
        // Use the explicit USA field we added in the simulation logic
        // This includes USA-specific merch and digital sales
        data[key].usaSales += song.usaSales || ((song.sales + (song.itunesSales || 0)) * 0.27);

        // Calculate First Week Units (USA) for each project
        const firstNonZeroIdx = song.dailyStreamGains?.findIndex(g => g > 0) ?? -1;
        if (firstNonZeroIdx !== -1) {
          const getSliceSum = (arr: number[] | undefined, start: number, end: number) => (arr || []).slice(start, end).reduce((a, b) => a + b, 0);
          
          const fwGlobalStreams = getSliceSum(song.dailyStreamGains, firstNonZeroIdx, firstNonZeroIdx + 7) +
                                getSliceSum(song.dailyAppleMusicStreamGains, firstNonZeroIdx, firstNonZeroIdx + 7) +
                                getSliceSum(song.dailyAmazonMusicStreamGains, firstNonZeroIdx, firstNonZeroIdx + 7) +
                                getSliceSum(song.dailyYoutubeMusicStreamGains, firstNonZeroIdx, firstNonZeroIdx + 7) +
                                (getSliceSum(song.dailySoundCloudStreamGains, firstNonZeroIdx, firstNonZeroIdx + 7) * 0.8);
          
          let fwUsaSales = 0;
          if (song.dailyUsaSalesGains) {
             fwUsaSales = getSliceSum(song.dailyUsaSalesGains, 0, firstNonZeroIdx + 7);
          } else {
             // Fallback for older projects that didn't have the explicit tracking
             const fwGlobalSales = getSliceSum(song.dailySalesGains, 0, firstNonZeroIdx + 7) +
                                  getSliceSum(song.dailyItunesSalesGains, 0, firstNonZeroIdx + 7);
             fwUsaSales = fwGlobalSales * 0.27;
          }
          
          const fwUsaUnits = ((fwGlobalStreams * 0.27) / 3000) + fwUsaSales;
          data[key].firstWeekUsaUnits += fwUsaUnits;
        }
      }
    });

    return Object.values(data).map(proj => {
      const canonicalTitle = proj.title.replace(' (Deluxe)', '').trim();
      const albumId = `player-proj-${canonicalTitle.replace(/\s+/g, '-').toLowerCase()}`;
      let officialDebutUnits = 0;
      
      // Scan the Billboard 200 histories for the earliest week it entered
      const historiesToSearch = [
        artist.billboard200History || [],
        artist.billboardAlternative200History || [],
        artist.billboardRap200History || []
      ];
      
      for (const history of historiesToSearch) {
        const albumEntries = history
          .flatMap(h => h.entries)
          .filter(e => e.albumId === albumId);
        
        if (albumEntries.length > 0) {
          const debutEntry = albumEntries.find(e => e.weeksOnChart === 1) || albumEntries[0];
          if (debutEntry) {
            officialDebutUnits = debutEntry.activity;
            break;
          }
        }
      }

      const firstWeekSales = officialDebutUnits > 0 ? officialDebutUnits : Math.floor(proj.firstWeekUsaUnits);

      return {
        id: proj.id,
        title: proj.title,
        cover: proj.cover || null,
        // Cumulative Units (USA Billboard Standard): SEA/3000 (US share) + USA sales
        totalSales: Math.floor(((proj.streams + proj.apple + proj.amazon + proj.youtube + proj.soundcloud) * 0.27 / 3000) + proj.usaSales),
        firstWeekSales,
        // Global Album Sales (Pure sales + SEA units global)
        globalTotalSales: Math.floor(((proj.streams + proj.apple + proj.amazon + proj.youtube + proj.soundcloud) / 3000) + proj.sales + proj.itunes)
      };
    }).sort((a, b) => a.id.localeCompare(b.id));
  }, [artist.songs, artist.billboard200History, artist.billboardAlternative200History, artist.billboardRap200History]);

  const maxVal = useMemo(() => {
    const vals = projects.map(p => {
      if (metric === 'Total') return p.totalSales;
      if (metric === 'FirstWeek') return p.firstWeekSales;
      return p.globalTotalSales;
    });
    return Math.max(...vals, 1);
  }, [projects, metric]);

  const formatSales = (num: number) => {
    if (num === undefined || num === null) return '0';
    if (num >= 1000000000) return (num / 1000000000).toFixed(2).replace(/\.00$/, '') + 'B';
    if (num >= 1000000) return (num / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return num.toString();
  };

  return (
    <div className="h-full w-full bg-zinc-950 flex flex-col overflow-hidden select-none">
      <div className="flex-1 w-full max-w-[430px] mx-auto bg-[#E5E7EB] text-black flex flex-col font-sans animate-in fade-in duration-500 relative overflow-hidden border-x border-black/10 shadow-2xl">
        {/* Paper-like texture overlay */}
        <div className="absolute inset-0 opacity-[0.4] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')]" />

        {/* Navigation & Toggle Header */}
        <header className="px-4 pt-4 pb-3 flex flex-col gap-3 z-30 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={onBack}
                className="w-10 h-10 bg-white/85 hover:bg-white rounded-full transition-all shadow-md border border-black/5 flex items-center justify-center shrink-0 active:scale-95"
              >
                <Icons.ArrowLeft />
              </button>
              <div className="min-w-0">
                <h1 className="text-xl font-black italic tracking-tighter uppercase leading-none truncate">
                  CAREER <span className="text-zinc-500">SECTIONS</span>
                </h1>
                <p className="text-[9px] font-black uppercase tracking-[0.28em] text-zinc-500 mt-0.5 truncate">
                  Performance Visualization
                </p>
              </div>
            </div>

            {/* Artist Profile Circle */}
            <div className="w-12 h-12 rounded-full border-[3px] border-white shadow-lg overflow-hidden shrink-0">
              {artist.profilePic ? (
                <img src={artist.profilePic} className="w-full h-full object-cover" alt="Profile" />
              ) : (
                <div className="w-full h-full bg-zinc-300 flex items-center justify-center"><Icons.User /></div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 bg-black/10 p-1 rounded-xl border border-white/20 backdrop-blur-sm shadow-md gap-1">
            {['Total', 'FirstWeek', 'GlobalTotal'].map(m => (
              <button
                key={m}
                onClick={() => setMetric(m as any)}
                className={`px-2 py-2.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all truncate ${
                  metric === m ? 'bg-white text-black shadow' : 'text-zinc-600 hover:text-black'
                }`}
              >
                {m === 'Total' ? 'Cumulative US' : m === 'FirstWeek' ? 'Debut US' : 'Global Sales'}
              </button>
            ))}
          </div>
        </header>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col relative px-4 pb-12 overflow-hidden">
          {/* Grid Lines for Graph */}
          <div className="absolute inset-0 pl-10 pr-4 pt-12 pb-16 pointer-events-none">
            <div className="h-full w-full border-b-2 border-black/10 flex flex-col justify-between">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="w-full border-t border-black/5 flex items-center relative">
                  <span className="absolute -left-9 text-[9px] font-black text-zinc-400 tabular-nums">
                    {formatSales(maxVal * (1 - i / 4))}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Graph Bars Container */}
          <div className="flex-1 flex items-end overflow-x-auto no-scrollbar pl-9 pr-2 pt-12 pb-4 relative z-10">
            {projects.length > 0 ? (
              <div className="flex items-end justify-center gap-4 min-w-full h-full">
                {projects.map((project, idx) => {
                  const currentVal = metric === 'Total' ? project.totalSales : metric === 'FirstWeek' ? project.firstWeekSales : project.globalTotalSales;
                  const heightPct = (currentVal / maxVal) * 72;

                  return (
                    <div key={project.id} className="flex flex-col items-center justify-end group relative w-16 shrink-0 h-full">
                      {/* Data Label ABOVE the artwork bar */}
                      <div
                        className={`mb-2 text-center transition-all duration-700 ${animate ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                        style={{ transitionDelay: `${idx * 100}ms` }}
                      >
                        <p className="text-sm font-black tracking-tighter leading-none tabular-nums">
                          {formatSales(currentVal)}
                        </p>
                        {metric === 'FirstWeek' && (
                          <p className="text-[7px] font-black text-zinc-400 uppercase tracking-wider text-center mt-0.5">Debut</p>
                        )}
                        {metric === 'GlobalTotal' && (
                          <p className="text-[7px] font-black text-zinc-400 uppercase tracking-wider text-center mt-0.5">Global</p>
                        )}
                      </div>

                      {/* Artwork Column (Vertical Bar) */}
                      <div
                        className="w-full relative shadow-xl overflow-hidden transition-all duration-[1200ms] cubic-bezier(0.19, 1, 0.22, 1) border-x border-t border-white/20 group-hover:shadow-[#00eb9c]/20 group-hover:border-[#00eb9c]/30"
                        style={{
                          height: animate ? `${Math.max(5, heightPct)}%` : '0%',
                          minHeight: animate ? '32px' : '0px',
                          transitionDelay: `${idx * 100}ms`
                        }}
                      >
                        {project.cover ? (
                          <img
                            referrerPolicy="no-referrer"
                            src={project.cover}
                            className="absolute inset-0 w-full h-full object-cover"
                            alt={project.title}
                            style={{ objectPosition: 'center top' }}
                          />
                        ) : (
                          <div className="absolute inset-0 bg-zinc-300 border-x border-white/20" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none" />
                      </div>

                      {/* Project Title Label BELOW the artwork bar */}
                      <div className="mt-2 text-center w-full">
                        <h4 className="text-[10px] font-bold tracking-tight text-zinc-800 uppercase truncate">
                          {project.title}
                        </h4>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center space-y-4 opacity-25 pb-16">
                <div className="w-16 h-16 bg-black/5 rounded-full flex items-center justify-center">
                  <Icons.BarChart2 />
                </div>
                <p className="text-base font-black uppercase italic tracking-tighter">No project data available</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer Branding */}
        <footer className="absolute bottom-3 left-0 right-0 flex flex-col items-center z-30 pointer-events-none">
          <div className="w-7 h-7 bg-black rounded-full flex items-center justify-center text-white scale-90 shadow-lg">
            <Icons.Twitter />
          </div>
        </footer>
      </div>
    </div>
  );
};

export default SalesGraphApp;
