import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArtistProfile, IHeartNomination, IHeartSubmission, ReleaseType, Genre, Song, Tweet } from '../types';
import { Icons, IHEART_CATEGORIES, MONTHS, IHEART_LOGO, POP_BASE_AVATAR } from '../constants';
import { AwardScheduleBanner } from './AwardScheduleBanner';
import { generateAwardNominationsTweets, generateAwardWinsTweets, AWARD_SHOW_CONFIGS } from '../src/utils/awardTweets';

interface IHeartAwardsAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

const IHeartAwardsApp: React.FC<IHeartAwardsAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [view, setView] = useState<'TrophyRoom' | 'Ceremony' | 'Categories' | 'Submissions' | 'CeremonySimulation'>('TrophyRoom');
  const [expandedYear, setExpandedYear] = useState<number | null>(null);
  const [selectedSubmissionWork, setSelectedSubmissionWork] = useState<{ id: string; title: string; cover: string | null; type: 'Song' | 'Album' | 'Video'; genre: string } | null>(null);
  
  // Ceremony Simulation states
  const [ceremonyIndex, setCeremonyIndex] = useState(0);
  const [ceremonyStage, setCeremonyStage] = useState<'intro' | 'nominees' | 'reveal' | 'finished'>('intro');
  const [ceremonyResults, setCeremonyResults] = useState<IHeartNomination[]>([]);

  const winsCount = useMemo(() => artist.iheartHistory?.filter(h => h.isWinner).length || 0, [artist.iheartHistory]);
  const nominationsCount = useMemo(() => artist.iheartHistory?.length || 0, [artist.iheartHistory]);

  const historyByYear = useMemo(() => {
    const years: Record<number, IHeartNomination[]> = {};
    (artist.iheartHistory || []).forEach(nom => {
      if (!years[nom.year]) years[nom.year] = [];
      years[nom.year].push(nom);
    });
    return Object.entries(years).sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
  }, [artist.iheartHistory]);

  // iHeart schedule: Submissions in February (Month 1), Noms revealed in March (Month 2), Ceremony in April (Month 3, Day 1)
  const isSubmissionPeriod = artist.currentMonth === 1;
  const isNominationsPeriod = artist.currentMonth === 2;
  const isCeremonyPeriod = artist.currentMonth === 3 && artist.currentDay >= 1;
  const ceremonyFinished = artist.iheartCeremonyCompletedYear === artist.currentYear;
  const activeIheartYear = artist.currentYear;

  const checkEligibility = (song: Song) => {
    if (!song.releaseDate || song.status !== 'Released') return false;
    const rel = song.releaseDate;
    const startVal = (artist.currentYear - 1) * 10000 + 1 * 100 + 1; // Jan 1st previous year
    const endVal = (artist.currentYear - 1) * 10000 + 12 * 100 + 31; // Dec 31st previous year
    const relVal = rel.year * 10000 + rel.month * 100 + rel.day;
    return relVal >= startVal && relVal <= endVal;
  };

  const eligibleForSubmission = useMemo(() => {
    const released = (artist.songs || []).filter(s => s.status === 'Released' && checkEligibility(s));
    const albums: Record<string, { title: string; cover: string | null; genre: Genre; songs: Song[] }> = {};
    const tracks: Song[] = [];
    const videos: { id: string; title: string; cover: string | null; songId: string; genre: Genre }[] = [];

    released.forEach(s => {
      tracks.push(s);
      if ((s.releaseType === ReleaseType.ALBUM || s.releaseType === ReleaseType.EP || s.releaseType === ReleaseType.DELUXE) && s.projectTitle) {
        if (!albums[s.projectTitle]) {
          albums[s.projectTitle] = { title: s.projectTitle, cover: s.coverArt, genre: s.genre, songs: [] };
        }
        albums[s.projectTitle].songs.push(s);
      }
      
      const mv = (artist.youtubeVideos || []).find(v => v.songId === s.id && v.type === 'Official Music Video');
      if (mv) {
        videos.push({ id: mv.id, title: mv.title, cover: mv.thumbnail || s.coverArt, songId: s.id, genre: s.genre });
      }
    });

    return { albums: Object.values(albums), tracks, videos };
  }, [artist.songs, artist.youtubeVideos, artist.currentYear]);

  const handleAddSubmission = (categoryId: string) => {
    if (!selectedSubmissionWork) return;
    
    const existing = artist.iheartSubmissions || [];
    const isAlreadySubmitted = existing.some(s => s.workId === selectedSubmissionWork.id && s.categoryId === categoryId && s.year === activeIheartYear);
    
    if (isAlreadySubmitted) {
      onUpdateArtist({
        ...artist,
        iheartSubmissions: existing.filter(s => !(s.workId === selectedSubmissionWork.id && s.categoryId === categoryId && s.year === activeIheartYear))
      });
      return;
    }

    const cat = IHEART_CATEGORIES.find(c => c.id === categoryId);
    if (!cat) return;

    if (cat.genre !== 'General' && cat.genre !== selectedSubmissionWork.genre) {
      alert(`This work does not match the required genre (${cat.genre}) for this category.`);
      return;
    }

    if (existing.some(s => s.categoryId === categoryId && s.year === activeIheartYear)) {
      alert("You can only submit 1 work per category each year.");
      return;
    }

    const newSub: IHeartSubmission = {
      workId: selectedSubmissionWork.id,
      categoryId: categoryId,
      year: activeIheartYear
    };

    onUpdateArtist({
      ...artist,
      iheartSubmissions: [...existing, newSub]
    });
  };

  const handleRevealNominations = () => {
    if (!isNominationsPeriod) return;
    
    if (artist.iheartNominationsRevealedYear === activeIheartYear) {
      alert("iHeartRadio has already revealed the nominations for this year.");
      return;
    }

    const submissions = (artist.iheartSubmissions || []).filter(s => s.year === activeIheartYear);
    if (submissions.length === 0) {
      alert("No works were submitted for iHeartRadio consideration this cycle.");
      return;
    }

    const newNoms: IHeartNomination[] = [];
    
    submissions.forEach(sub => {
      const cat = IHEART_CATEGORIES.find(c => c.id === sub.categoryId);
      if (!cat) return;

      let workRadioSpins = 0;
      let workCover: string | null = null;
      let workTitle = sub.workId;
      const song = (artist.songs || []).find(s => s.id === sub.workId);

      if (cat.type === 'Album') {
        const songs = (artist.songs || []).filter(s => s.projectTitle === sub.workId);
        workRadioSpins = songs.reduce((acc, s) => acc + (s.radioSpins || 0) + (s.streams / 2000), 0);
        workCover = songs[0]?.coverArt;
      } else {
        workRadioSpins = (song?.radioSpins || 0) + ((song?.streams || 0) / 2000);
        workCover = song?.coverArt || null;
        workTitle = song?.title || sub.workId;
      }

      // Mediabase Radio metric + fan voting strength
      const radioFactor = Math.min(1.0, (workRadioSpins * 2000) / cat.minStreams);
      const fanFactor = Math.min(1.0, artist.stats.followers / 3000000);
      const winChance = 0.2 + (radioFactor * 0.45) + (fanFactor * 0.25);

      if ((workRadioSpins * 2000) >= (cat.minStreams * 0.5) && Math.random() < winChance) {
        newNoms.push({
          id: Math.random().toString(36).substring(2, 11) + Date.now().toString(36),
          year: activeIheartYear,
          category: cat.name,
          workTitle: workTitle,
          isWinner: false,
          coverArt: workCover
        });
      }
    });

    if (newNoms.length > 0) {
      const awardTweets = generateAwardNominationsTweets({
        artist,
        config: AWARD_SHOW_CONFIGS.iHeartAwards,
        year: activeIheartYear,
        newNoms,
        priorHistory: artist.iheartHistory || []
      });

      onUpdateArtist({
        ...artist,
        iheartHistory: [...(artist.iheartHistory || []), ...newNoms],
        tweets: [...awardTweets, ...(artist.tweets || [])],
        iheartNominationsRevealedYear: activeIheartYear
      });
      alert(`CONGRATULATIONS! You received ${newNoms.length} iHeartRadio Music Awards nomination(s)!`);
    } else {
      onUpdateArtist({
        ...artist,
        iheartNominationsRevealedYear: activeIheartYear
      });
      alert("iHeartRadio has revealed the nominations. Unfortunately, none of your submissions made the final list this year.");
    }
    setView('TrophyRoom');
  };

  const currentYearNoms = useMemo(() => {
    return (artist.iheartHistory || []).filter(h => h.year === artist.currentYear && !h.isWinner);
  }, [artist.iheartHistory, artist.currentYear]);

  const handleStartCeremony = () => {
    setCeremonyIndex(0);
    setCeremonyStage('intro');
    setCeremonyResults([]);
    setView('CeremonySimulation');
  };

  const handleRevealCeremonyWinner = () => {
    if (ceremonyStage === 'reveal') return;
    const activeNom = currentYearNoms[ceremonyIndex];
    if (!activeNom) return;

    // Airplay & Fan Social vote blend
    const winProbability = 0.45;
    const isWinner = Math.random() < winProbability;

    if (isWinner) {
      setCeremonyResults(prev => [...prev, { ...activeNom, isWinner: true }]);
    }
    setCeremonyStage('reveal');
  };

  const handleNextCeremonyCategory = () => {
    if (ceremonyIndex < currentYearNoms.length - 1) {
      setCeremonyIndex(prev => prev + 1);
      setCeremonyStage('nominees');
    } else {
      setCeremonyStage('finished');
    }
  };

  const handleFinishCeremony = () => {
    const updatedHistory = (artist.iheartHistory || []).map(nom => {
      if (ceremonyResults.some(w => w.id === nom.id || (w.category === nom.category && w.year === nom.year && w.workTitle === nom.workTitle))) {
        return { ...nom, isWinner: true };
      }
      return nom;
    });

    const newTweets: Tweet[] = generateAwardWinsTweets({
      artist,
      config: AWARD_SHOW_CONFIGS.iHeartAwards,
      year: activeIheartYear,
      wins: ceremonyResults,
      totalNomsThisYear: currentYearNoms.length,
      priorHistory: artist.iheartHistory || []
    });

    onUpdateArtist({
      ...artist,
      iheartHistory: updatedHistory,
      iheartCeremonyCompletedYear: artist.currentYear,
      tweets: [...newTweets, ...(artist.tweets || [])],
      stats: {
        ...artist.stats,
        followers: artist.stats.followers + (ceremonyResults.length * 50000) + 20000,
        loyalty: Math.min(100, (artist.stats.loyalty || 60) + (ceremonyResults.length * 3))
      }
    });

    setView('TrophyRoom');
  };

  return (
    <div className="h-full w-full bg-[#140608] text-white flex flex-col overflow-hidden font-sans select-none relative animate-in fade-in duration-500">
      
      {/* Navigation Header Bar */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center bg-zinc-950/80 backdrop-blur-xl rounded-full p-1.5 z-50 border border-red-500/20 shadow-2xl">
        {[
          { id: 'TrophyRoom', label: 'Trophy Room' },
          { id: 'Ceremony', label: 'The Ceremony' },
          { id: 'Submissions', label: 'Submissions' },
          { id: 'Categories', label: 'Categories' }
        ].map(t => (
          <button 
            key={t.id}
            onClick={() => setView(t.id as any)}
            className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
              view === t.id ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-lg shadow-red-900/40' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll">
        
        {/* TROPHY ROOM */}
        {view === 'TrophyRoom' && (
          <div className="flex flex-col">
            <section className="relative w-full flex flex-col md:flex-row bg-gradient-to-b from-[#2a0505] to-[#0d0202] border-b border-red-900/30">
              <div className="relative w-full md:w-1/2 aspect-[4/3] md:aspect-auto min-h-[380px] overflow-hidden">
                {artist.profilePic ? (
                  <img src={artist.profilePic} className="w-full h-full object-cover opacity-80" alt="Artist Profile" />
                ) : (
                  <div className="w-full h-full bg-[#2a0505] flex items-center justify-center">
                    <Icons.User size={120} className="text-red-900/40" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d0202] via-transparent to-transparent md:hidden" />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#0d0202] hidden md:block" />
              </div>
              
              <div className="flex-1 flex flex-col justify-center p-8 lg:p-16 space-y-8 relative z-10">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/30 text-red-400 text-[10px] font-black uppercase tracking-[0.3em]">
                    📻 iHeartRadio Music Awards • Dolby Theatre, LA
                  </div>
                  <h2 className="text-5xl lg:text-7xl font-black tracking-tighter uppercase italic text-white leading-none">
                    {artist.name}
                  </h2>
                </div>

                <div className="flex items-center gap-12 sm:gap-16">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">iHEART WINS</p>
                    <p className="text-6xl lg:text-7xl font-black text-rose-500 tracking-tighter">{winsCount}</p>
                  </div>
                  <div className="w-px h-16 bg-white/10" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">NOMINATIONS</p>
                    <p className="text-6xl lg:text-7xl font-black text-red-400 tracking-tighter">{nominationsCount}</p>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black text-red-400 uppercase tracking-widest">Current Season ({artist.currentYear})</p>
                    <p className="text-xs font-bold text-zinc-300 mt-0.5">
                      {isSubmissionPeriod ? '🔵 Submissions Open (February). Submit your radio singles!' :
                       isCeremonyPeriod ? (ceremonyFinished ? '✅ Ceremony completed for this year.' : '📻 The iHeartRadio Music Awards Live Telecast is TONIGHT!') :
                       isNominationsPeriod ? '🗳️ iHeartRadio Nominations announced! Fan voting live.' : '⏳ Airplay tracking active across all Mediabase radio formats.'}
                    </p>
                  </div>
                  {isCeremonyPeriod && !ceremonyFinished && currentYearNoms.length > 0 && (
                    <button 
                      onClick={handleStartCeremony}
                      className="px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-rose-600 font-black text-xs text-white uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-red-900/40"
                    >
                      Enter Telecast
                    </button>
                  )}
                </div>
              </div>

              <button onClick={onBack} className="absolute top-6 right-6 p-3 bg-black/40 hover:bg-white/10 rounded-full transition-all text-white border border-white/10 z-20">
                <Icons.Exit />
              </button>
            </section>

            {/* iHeart Timeline Banner */}
            <div className="max-w-6xl w-full mx-auto px-8 pt-8">
              <AwardScheduleBanner 
                title="iHeartRadio Music Awards Schedule"
                themeColor="red"
                currentMonth={artist.currentMonth}
                currentDay={artist.currentDay}
                dark={true}
                steps={[
                  { label: 'Submissions', date: 'February (Feb 1 – 28/29)', active: isSubmissionPeriod, desc: 'Submit airplay radio hits & songs released during the eligibility year (Jan 1 – Dec 31).' },
                  { label: 'Nominations', date: 'March (March 1 – 31)', active: isNominationsPeriod, desc: 'Official nominees announced based on Mediabase airplay data and fan voting opens.' },
                  { label: 'Ceremony', date: 'April 1st', active: isCeremonyPeriod && !ceremonyFinished, desc: 'Live from the Dolby Theatre in Los Angeles. Winners unveiled on live broadcast.' }
                ]}
              />
            </div>

            {/* History Feed */}
            <div className="max-w-6xl w-full mx-auto p-8 space-y-6">
              <h3 className="text-xl font-black uppercase tracking-tighter italic text-red-400">iHeartRadio Awards History</h3>
              {historyByYear.length === 0 ? (
                <div className="p-12 rounded-3xl bg-white/[0.02] border border-white/5 text-center text-zinc-500 font-bold uppercase tracking-widest text-xs">
                  No nominations or wins recorded yet. Submit eligible airplay singles during February!
                </div>
              ) : (
                historyByYear.map(([year, noms]) => (
                  <div key={year} className="p-6 rounded-3xl bg-white/[0.02] border border-red-900/20 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <span className="text-2xl font-black italic tracking-tighter text-red-400">{year} iHeartRadio Awards</span>
                      <span className="text-xs font-black uppercase text-zinc-500">{noms.filter(n => n.isWinner).length} Won • {noms.length} Nominated</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {noms.map(nom => (
                        <div key={nom.id} className={`p-4 rounded-2xl flex items-center gap-4 border ${nom.isWinner ? 'bg-gradient-to-r from-red-900/20 to-rose-900/20 border-red-500/40 shadow-lg' : 'bg-black/40 border-white/5'}`}>
                          {nom.coverArt ? (
                            <img src={nom.coverArt} className="w-14 h-14 rounded-xl object-cover" />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-zinc-800 flex items-center justify-center font-black">iHeart</div>
                          )}
                          <div className="flex-1 min-w-0">
                            <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">{nom.category}</span>
                            <p className="text-sm font-black text-white truncate">{nom.workTitle}</p>
                          </div>
                          {nom.isWinner && (
                            <span className="px-3 py-1 rounded-full bg-red-600 text-white font-black text-[10px] uppercase tracking-widest shadow-md">
                              WINNER
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SUBMISSIONS PORTAL */}
        {view === 'Submissions' && (
          <div className="max-w-6xl mx-auto p-8 space-y-8">
            <div className="border-b border-white/10 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-black uppercase italic tracking-tighter">iHeartRadio Submission Portal</h2>
                <p className="text-xs text-zinc-400 font-bold uppercase tracking-widest mt-1">
                  Eligibility: US Radio Airplay & Streaming metrics from Jan 1, {artist.currentYear - 1} – Dec 31, {artist.currentYear - 1}
                </p>
              </div>
              {isNominationsPeriod && (
                <button 
                  onClick={handleRevealNominations}
                  className="px-6 py-3 rounded-full bg-gradient-to-r from-red-600 to-rose-600 font-black text-xs uppercase tracking-widest hover:scale-105 transition-all shadow-lg"
                >
                  Reveal Nominee Roster
                </button>
              )}
            </div>

            {/* Work Selection */}
            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">1. Select Track / Project</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {eligibleForSubmission.albums.map(alb => (
                  <button
                    key={alb.title}
                    onClick={() => setSelectedSubmissionWork({ id: alb.title, title: alb.title, cover: alb.cover, type: 'Album', genre: alb.genre })}
                    className={`p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                      selectedSubmissionWork?.id === alb.title ? 'bg-red-600/30 border-red-500 ring-2 ring-red-500' : 'bg-white/[0.02] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <img src={alb.cover || POP_BASE_AVATAR} className="w-full aspect-square rounded-xl object-cover" />
                    <div className="min-w-0">
                      <span className="text-[8px] font-black text-red-400 uppercase tracking-widest">Album</span>
                      <p className="text-xs font-bold truncate text-white">{alb.title}</p>
                    </div>
                  </button>
                ))}
                {eligibleForSubmission.tracks.map(trk => (
                  <button
                    key={trk.id}
                    onClick={() => setSelectedSubmissionWork({ id: trk.id, title: trk.title, cover: trk.coverArt, type: 'Song', genre: trk.genre })}
                    className={`p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                      selectedSubmissionWork?.id === trk.id ? 'bg-red-600/30 border-red-500 ring-2 ring-red-500' : 'bg-white/[0.02] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <img src={trk.coverArt || POP_BASE_AVATAR} className="w-full aspect-square rounded-xl object-cover" />
                    <div className="min-w-0">
                      <span className="text-[8px] font-black text-rose-400 uppercase tracking-widest">Radio Track</span>
                      <p className="text-xs font-bold truncate text-white">{trk.title}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Categories */}
            {selectedSubmissionWork && (
              <div className="space-y-4 pt-6 border-t border-white/10">
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">
                  2. Choose Category for "{selectedSubmissionWork.title}" ({selectedSubmissionWork.genre})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {IHEART_CATEGORIES.filter(c => c.type === selectedSubmissionWork.type || c.genre === 'General' || c.genre === selectedSubmissionWork.genre).map(cat => {
                    const isSubmitted = (artist.iheartSubmissions || []).some(s => s.workId === selectedSubmissionWork.id && s.categoryId === cat.id && s.year === activeIheartYear);
                    return (
                      <div key={cat.id} className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-black text-white">{cat.name}</p>
                          <p className="text-[9px] font-mono text-zinc-500 mt-0.5">Airplay/Streams Req: {(cat.minStreams / 1000000).toFixed(0)}M • {cat.genre}</p>
                        </div>
                        <button
                          onClick={() => handleAddSubmission(cat.id)}
                          className={`px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shrink-0 ${
                            isSubmitted ? 'bg-red-600 text-white' : 'bg-white/10 text-zinc-300 hover:bg-white hover:text-black'
                          }`}
                        >
                          {isSubmitted ? 'Submitted' : 'Submit'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* CATEGORIES */}
        {view === 'Categories' && (
          <div className="max-w-6xl mx-auto p-8 space-y-6">
            <h2 className="text-3xl font-black uppercase italic tracking-tighter">Official iHeartRadio Award Categories</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {IHEART_CATEGORIES.map(cat => (
                <div key={cat.id} className="p-5 rounded-3xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-black text-white">{cat.name}</h4>
                    <span className="px-2.5 py-1 rounded-full bg-red-500/20 text-red-300 text-[9px] font-black uppercase tracking-wider border border-red-500/30">
                      {cat.type}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 font-medium">
                    Powered by Mediabase radio spins and listeners nationwide. Minimum metric requirement: <span className="text-white font-bold">{(cat.minStreams / 1000000).toFixed(0)}M streams & airplay points</span>.
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CEREMONY HUB */}
        {view === 'Ceremony' && (
          <div className="max-w-4xl mx-auto p-8 text-center space-y-8">
            <img src={IHEART_LOGO} className="w-48 mx-auto rounded-3xl bg-white/5 p-4 border border-red-500/30 shadow-2xl shadow-red-900/50" />
            <div className="space-y-3">
              <h2 className="text-4xl font-black uppercase italic tracking-tighter">The iHeartRadio Music Awards</h2>
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest max-w-xl mx-auto">
                Live from the Dolby Theatre in Los Angeles. Celebrating the most-played artists, songs, and fan favorites on iHeartRadio stations nationwide.
              </p>
            </div>

            <AwardScheduleBanner 
              title="iHeartRadio Awards Season Timeline & Milestones"
              themeColor="red"
              currentMonth={artist.currentMonth}
              currentDay={artist.currentDay}
              dark={true}
              steps={[
                { label: 'Submissions', date: 'February (Feb 1 – 28/29)', active: isSubmissionPeriod, desc: 'Submit airplay radio hits & songs released during the eligibility year.' },
                { label: 'Nominations', date: 'March (March 1 – 31)', active: isNominationsPeriod, desc: 'Nominees unveiled and fan voting goes live on iHeart stations.' },
                { label: 'Ceremony', date: 'April 1st', active: isCeremonyPeriod && !ceremonyFinished, desc: 'Broadcast live from the Dolby Theatre in Los Angeles.' }
              ]}
            />

            {currentYearNoms.length > 0 ? (
              <div className="p-8 rounded-3xl bg-white/[0.02] border border-red-500/30 space-y-6">
                <p className="text-sm font-black text-red-300 uppercase tracking-widest">
                  You are a finalist in {currentYearNoms.length} category/categories tonight!
                </p>
                <button 
                  onClick={handleStartCeremony}
                  className="px-10 py-4 rounded-full bg-gradient-to-r from-red-600 to-rose-600 font-black text-sm uppercase tracking-widest hover:scale-105 transition-all shadow-2xl shadow-red-900/50"
                >
                  Watch Live Telecast & Reveal Winners
                </button>
              </div>
            ) : (
              <div className="p-8 rounded-3xl bg-white/[0.02] border border-white/5 text-zinc-500 font-bold uppercase tracking-widest text-xs">
                No active finalists for this year's ceremony.
              </div>
            )}
          </div>
        )}

        {/* LIVE CEREMONY SIMULATION */}
        {view === 'CeremonySimulation' && (
          <div className="max-w-4xl mx-auto p-8 flex flex-col items-center justify-center min-h-[500px] text-center space-y-10">
            {ceremonyStage === 'intro' && (
              <div className="space-y-8 animate-in zoom-in duration-500">
                <img src={IHEART_LOGO} className="w-56 mx-auto rounded-3xl bg-white/5 p-4 shadow-2xl border border-red-500/30" />
                <div className="space-y-3">
                  <h2 className="text-5xl font-black uppercase italic tracking-tighter">Live from the Dolby Theatre</h2>
                  <p className="text-red-400 font-black uppercase tracking-[0.3em] text-xs">The iHeartRadio Music Awards</p>
                </div>
                <button
                  onClick={() => setCeremonyStage('nominees')}
                  className="px-10 py-4 bg-white text-black font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all"
                >
                  Begin Winner Unveiling
                </button>
              </div>
            )}

            {(ceremonyStage === 'nominees' || ceremonyStage === 'reveal') && currentYearNoms[ceremonyIndex] && (
              <div className="w-full space-y-8 animate-in fade-in duration-500">
                <div className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-[0.4em] text-red-400">Category {ceremonyIndex + 1} of {currentYearNoms.length}</span>
                  <h3 className="text-4xl md:text-5xl font-black uppercase italic tracking-tighter text-white">
                    {currentYearNoms[ceremonyIndex].category}
                  </h3>
                </div>

                <div className="p-8 rounded-3xl bg-zinc-950 border border-red-500/20 max-w-lg mx-auto flex items-center gap-6 text-left">
                  {currentYearNoms[ceremonyIndex].coverArt ? (
                    <img src={currentYearNoms[ceremonyIndex].coverArt!} className="w-24 h-24 rounded-2xl object-cover border border-white/10" />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-zinc-800 flex items-center justify-center font-black">iHeart</div>
                  )}
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Finalist Entry</span>
                    <h4 className="text-2xl font-black uppercase italic text-white leading-tight">{currentYearNoms[ceremonyIndex].workTitle}</h4>
                    <p className="text-xs font-bold text-red-400 uppercase tracking-wider">{artist.name}</p>
                  </div>
                </div>

                {ceremonyStage === 'nominees' ? (
                  <button
                    onClick={handleRevealCeremonyWinner}
                    className="px-10 py-4 bg-gradient-to-r from-red-600 to-rose-600 font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all shadow-xl"
                  >
                    Reveal iHeart Award Winner
                  </button>
                ) : (
                  <div className="space-y-6 animate-in zoom-in duration-500">
                    {ceremonyResults.some(r => r.id === currentYearNoms[ceremonyIndex].id) ? (
                      <div className="p-6 rounded-3xl bg-red-600/20 border border-red-500 text-center space-y-2">
                        <span className="text-4xl">📻🏆</span>
                        <h4 className="text-3xl font-black uppercase italic text-white">THE WINNER IS {artist.name.toUpperCase()}!</h4>
                        <p className="text-xs font-bold text-red-300 uppercase tracking-widest">Winning {currentYearNoms[ceremonyIndex].category}!</p>
                      </div>
                    ) : (
                      <div className="p-6 rounded-3xl bg-zinc-900 border border-white/10 text-center space-y-2">
                        <h4 className="text-2xl font-black uppercase italic text-zinc-300">Winner: Rival Radio Hit</h4>
                        <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">Decided by nationwide Mediabase airplay and fan voting.</p>
                      </div>
                    )}
                    <button
                      onClick={handleNextCeremonyCategory}
                      className="px-8 py-3 bg-white text-black font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all"
                    >
                      Next Category →
                    </button>
                  </div>
                )}
              </div>
            )}

            {ceremonyStage === 'finished' && (
              <div className="space-y-8 animate-in fade-in duration-500">
                <h2 className="text-4xl font-black uppercase italic tracking-tighter">Ceremony Complete!</h2>
                <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest">
                  You took home <span className="text-white font-black">{ceremonyResults.length} iHeartRadio Trophy/Trophies</span>!
                </p>
                <button
                  onClick={handleFinishCeremony}
                  className="px-10 py-4 bg-white text-black font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all"
                >
                  Save Results & Return to Trophy Room
                </button>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default IHeartAwardsApp;
