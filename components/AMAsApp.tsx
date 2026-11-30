import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArtistProfile, AmaNomination, AmaSubmission, ReleaseType, Genre, Song, Tweet } from '../types';
import { Icons, AMA_CATEGORIES, MONTHS, AMA_LOGO, POP_BASE_AVATAR } from '../constants';
import { AwardScheduleBanner } from './AwardScheduleBanner';
import { generateAwardNominationsTweets, generateAwardWinsTweets, AWARD_SHOW_CONFIGS } from '../src/utils/awardTweets';

interface AMAsAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

const AMAsApp: React.FC<AMAsAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [view, setView] = useState<'TrophyRoom' | 'Ceremony' | 'Categories' | 'Submissions' | 'CeremonySimulation'>('TrophyRoom');
  const [expandedYear, setExpandedYear] = useState<number | null>(null);
  const [selectedSubmissionWork, setSelectedSubmissionWork] = useState<{ id: string; title: string; cover: string | null; type: 'Song' | 'Album' | 'Video'; genre: string } | null>(null);
  
  // Ceremony Simulation states
  const [ceremonyIndex, setCeremonyIndex] = useState(0);
  const [ceremonyStage, setCeremonyStage] = useState<'intro' | 'nominees' | 'reveal' | 'finished'>('intro');
  const [ceremonyResults, setCeremonyResults] = useState<AmaNomination[]>([]);

  const winsCount = useMemo(() => artist.amaHistory?.filter(h => h.isWinner).length || 0, [artist.amaHistory]);
  const nominationsCount = useMemo(() => artist.amaHistory?.length || 0, [artist.amaHistory]);

  const historyByYear = useMemo(() => {
    const years: Record<number, AmaNomination[]> = {};
    (artist.amaHistory || []).forEach(nom => {
      if (!years[nom.year]) years[nom.year] = [];
      years[nom.year].push(nom);
    });
    return Object.entries(years).sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
  }, [artist.amaHistory]);

  // AMAs schedule: Submissions in September (Month 8), Noms in October (Month 9), Ceremony in November (Month 10, Day 20)
  const isSubmissionPeriod = artist.currentMonth === 8;
  const isNominationsPeriod = artist.currentMonth === 9;
  const isCeremonyPeriod = artist.currentMonth === 10 && artist.currentDay >= 20;
  const ceremonyFinished = artist.amaCeremonyCompletedYear === artist.currentYear;
  const activeAmaYear = artist.currentYear;

  const checkEligibility = (song: Song) => {
    if (!song.releaseDate || song.status !== 'Released') return false;
    const rel = song.releaseDate;
    const startVal = (artist.currentYear - 1) * 10000 + 10 * 100 + 1; // Oct 1st previous year
    const endVal = artist.currentYear * 10000 + 9 * 100 + 30;         // Sept 30th current year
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
    
    const existing = artist.amaSubmissions || [];
    const isAlreadySubmitted = existing.some(s => s.workId === selectedSubmissionWork.id && s.categoryId === categoryId && s.year === activeAmaYear);
    
    if (isAlreadySubmitted) {
      onUpdateArtist({
        ...artist,
        amaSubmissions: existing.filter(s => !(s.workId === selectedSubmissionWork.id && s.categoryId === categoryId && s.year === activeAmaYear))
      });
      return;
    }

    const cat = AMA_CATEGORIES.find(c => c.id === categoryId);
    if (!cat) return;

    if (cat.genre !== 'General' && cat.genre !== selectedSubmissionWork.genre) {
      alert(`This work does not match the required genre (${cat.genre}) for this category.`);
      return;
    }

    if (existing.some(s => s.categoryId === categoryId && s.year === activeAmaYear)) {
      alert("You can only submit 1 work per category each year.");
      return;
    }

    const newSub: AmaSubmission = {
      workId: selectedSubmissionWork.id,
      categoryId: categoryId,
      year: activeAmaYear
    };

    onUpdateArtist({
      ...artist,
      amaSubmissions: [...existing, newSub]
    });
  };

  const handleRevealNominations = () => {
    if (!isNominationsPeriod) return;
    
    if (artist.amaNominationsRevealedYear === activeAmaYear) {
      alert("The American Music Awards have already revealed nominations for this year.");
      return;
    }

    const submissions = (artist.amaSubmissions || []).filter(s => s.year === activeAmaYear);
    if (submissions.length === 0) {
      alert("No works were submitted for AMA consideration this cycle.");
      return;
    }

    const newNoms: AmaNomination[] = [];
    
    submissions.forEach(sub => {
      const cat = AMA_CATEGORIES.find(c => c.id === sub.categoryId);
      if (!cat) return;

      let workStreams = 0;
      let workCover: string | null = null;
      let workTitle = sub.workId;
      const song = (artist.songs || []).find(s => s.id === sub.workId);

      if (cat.type === 'Album') {
        const songs = (artist.songs || []).filter(s => s.projectTitle === sub.workId);
        workStreams = songs.reduce((acc, s) => acc + s.streams + (s.appleMusicStreams || 0) + (s.sales * 1500), 0);
        workCover = songs[0]?.coverArt;
      } else {
        workStreams = (song?.streams || 0) + (song?.appleMusicStreams || 0) + ((song?.sales || 0) * 1500);
        workCover = song?.coverArt || null;
        workTitle = song?.title || sub.workId;
      }

      // AMA metric: Commercial impact (Billboard/Luminate) + massive fan voting power
      const commercialFactor = Math.min(1.0, workStreams / cat.minStreams);
      const stanPower = ((artist.stats.loyalty || 60) / 100) * 0.5 + Math.min(1.0, artist.stats.followers / 5000000) * 0.5;
      const winChance = 0.15 + (commercialFactor * 0.45) + (stanPower * 0.35);

      if (workStreams >= (cat.minStreams * 0.5) && Math.random() < winChance) {
        newNoms.push({
          id: Math.random().toString(36).substring(2, 11) + Date.now().toString(36),
          year: activeAmaYear,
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
        config: AWARD_SHOW_CONFIGS.AMAs,
        year: activeAmaYear,
        newNoms,
        priorHistory: artist.amaHistory || []
      });

      onUpdateArtist({
        ...artist,
        amaHistory: [...(artist.amaHistory || []), ...newNoms],
        tweets: [...awardTweets, ...(artist.tweets || [])],
        amaNominationsRevealedYear: activeAmaYear
      });
      alert(`CONGRATULATIONS! You received ${newNoms.length} American Music Award nomination(s)!`);
    } else {
      onUpdateArtist({
        ...artist,
        amaNominationsRevealedYear: activeAmaYear
      });
      alert("The American Music Awards nominations have been revealed. Unfortunately, none of your submissions made the final list this year.");
    }
    setView('TrophyRoom');
  };

  const currentYearNoms = useMemo(() => {
    return (artist.amaHistory || []).filter(h => h.year === artist.currentYear && !h.isWinner);
  }, [artist.amaHistory, artist.currentYear]);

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

    // AMAs are 100% fan-voted; loyalty & fanbase size strongly dominate
    const loyalty = (artist.stats.loyalty || 60) / 100;
    const winProbability = 0.25 + (loyalty * 0.45);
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
    const updatedHistory = (artist.amaHistory || []).map(nom => {
      if (ceremonyResults.some(w => w.id === nom.id || (w.category === nom.category && w.year === nom.year && w.workTitle === nom.workTitle))) {
        return { ...nom, isWinner: true };
      }
      return nom;
    });

    const newTweets: Tweet[] = generateAwardWinsTweets({
      artist,
      config: AWARD_SHOW_CONFIGS.AMAs,
      year: activeAmaYear,
      wins: ceremonyResults,
      totalNomsThisYear: currentYearNoms.length,
      priorHistory: artist.amaHistory || []
    });

    onUpdateArtist({
      ...artist,
      amaHistory: updatedHistory,
      amaCeremonyCompletedYear: artist.currentYear,
      tweets: [...newTweets, ...(artist.tweets || [])],
      stats: {
        ...artist.stats,
        followers: artist.stats.followers + (ceremonyResults.length * 75000) + 25000,
        loyalty: Math.min(100, (artist.stats.loyalty || 60) + (ceremonyResults.length * 4))
      }
    });

    setView('TrophyRoom');
  };

  return (
    <div className="h-full w-full bg-[#0a0a0f] text-white flex flex-col overflow-hidden font-sans select-none relative animate-in fade-in duration-500">
      
      {/* Navigation Header Bar */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center bg-zinc-950/80 backdrop-blur-xl rounded-full p-1.5 z-50 border border-emerald-500/20 shadow-2xl">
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
              view === t.id ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-black shadow-lg shadow-emerald-900/40' : 'text-zinc-400 hover:text-white'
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
            <section className="relative w-full flex flex-col md:flex-row bg-gradient-to-b from-[#04241e] to-[#02110e] border-b border-emerald-900/30">
              <div className="relative w-full md:w-1/2 aspect-[4/3] md:aspect-auto min-h-[380px] overflow-hidden">
                {artist.profilePic ? (
                  <img src={artist.profilePic} className="w-full h-full object-cover opacity-80" alt="Artist Profile" />
                ) : (
                  <div className="w-full h-full bg-[#04241e] flex items-center justify-center">
                    <Icons.User size={120} className="text-emerald-900/40" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#02110e] via-transparent to-transparent md:hidden" />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#02110e] hidden md:block" />
              </div>
              
              <div className="flex-1 flex flex-col justify-center p-8 lg:p-16 space-y-8 relative z-10">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase tracking-[0.3em]">
                    🏆 American Music Awards • 100% Fan-Voted
                  </div>
                  <h2 className="text-5xl lg:text-7xl font-black tracking-tighter uppercase italic text-white leading-none">
                    {artist.name}
                  </h2>
                </div>

                <div className="flex items-center gap-12 sm:gap-16">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">AMA PYRAMIDS</p>
                    <p className="text-6xl lg:text-7xl font-black text-emerald-400 tracking-tighter">{winsCount}</p>
                  </div>
                  <div className="w-px h-16 bg-white/10" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">NOMINATIONS</p>
                    <p className="text-6xl lg:text-7xl font-black text-cyan-400 tracking-tighter">{nominationsCount}</p>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Current Season ({artist.currentYear})</p>
                    <p className="text-xs font-bold text-zinc-300 mt-0.5">
                      {isSubmissionPeriod ? '🔵 Submissions Open (September). Submit your singles & albums for consideration!' :
                       isCeremonyPeriod ? (ceremonyFinished ? '✅ Ceremony completed for this year.' : '🏆 The American Music Awards Live Broadcast is TONIGHT!') :
                       isNominationsPeriod ? '🗳️ AMAs Nominees announced! Global fan voting active on Twitter/Web.' : '⏳ Tracking commercial performance & fan voting power.'}
                    </p>
                  </div>
                  {isCeremonyPeriod && !ceremonyFinished && currentYearNoms.length > 0 && (
                    <button 
                      onClick={handleStartCeremony}
                      className="px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 font-black text-xs text-black uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-emerald-900/40"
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

            {/* AMAs Timeline Banner */}
            <div className="max-w-6xl w-full mx-auto px-8 pt-8">
              <AwardScheduleBanner 
                title="American Music Awards Season Schedule"
                themeColor="emerald"
                currentMonth={artist.currentMonth}
                currentDay={artist.currentDay}
                dark={true}
                steps={[
                  { label: 'Submissions', date: 'September (Sept 1 – 30)', active: isSubmissionPeriod, desc: 'Submit tracks & albums released from Oct 1 (previous year) to Sept 30 (current year).' },
                  { label: 'Nominations', date: 'October (Oct 1 – 31)', active: isNominationsPeriod, desc: 'Official nominations announced based on Billboard sales/streaming & global fan voting starts.' },
                  { label: 'Ceremony', date: 'November 20th', active: isCeremonyPeriod && !ceremonyFinished, desc: 'Live from the Microsoft Theater in Los Angeles. Winners unveiled on live TV.' }
                ]}
              />
            </div>

            {/* History Feed */}
            <div className="max-w-6xl w-full mx-auto p-8 space-y-6">
              <h3 className="text-xl font-black uppercase tracking-tighter italic text-emerald-400">American Music Awards History</h3>
              {historyByYear.length === 0 ? (
                <div className="p-12 rounded-3xl bg-white/[0.02] border border-white/5 text-center text-zinc-500 font-bold uppercase tracking-widest text-xs">
                  No nominations or wins recorded yet. Submit eligible releases during September!
                </div>
              ) : (
                historyByYear.map(([year, noms]) => (
                  <div key={year} className="p-6 rounded-3xl bg-white/[0.02] border border-emerald-900/20 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <span className="text-2xl font-black italic tracking-tighter text-emerald-400">{year} American Music Awards</span>
                      <span className="text-xs font-black uppercase text-zinc-500">{noms.filter(n => n.isWinner).length} Won • {noms.length} Nominated</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {noms.map(nom => (
                        <div key={nom.id} className={`p-4 rounded-2xl flex items-center gap-4 border ${nom.isWinner ? 'bg-gradient-to-r from-emerald-950/40 to-cyan-950/40 border-emerald-500/40 shadow-lg' : 'bg-black/40 border-white/5'}`}>
                          {nom.coverArt ? (
                            <img src={nom.coverArt} className="w-14 h-14 rounded-xl object-cover" />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-zinc-800 flex items-center justify-center font-black">AMA</div>
                          )}
                          <div className="flex-1 min-w-0">
                            <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider">{nom.category}</span>
                            <p className="text-sm font-black text-white truncate">{nom.workTitle}</p>
                          </div>
                          {nom.isWinner && (
                            <span className="px-3 py-1 rounded-full bg-emerald-500 text-black font-black text-[10px] uppercase tracking-widest shadow-md">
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
                <h2 className="text-3xl font-black uppercase italic tracking-tighter">AMAs Submission Portal</h2>
                <p className="text-xs text-zinc-400 font-bold uppercase tracking-widest mt-1">
                  Eligibility Window: Oct 1, {artist.currentYear - 1} – Sept 30, {artist.currentYear}
                </p>
              </div>
              {isNominationsPeriod && (
                <button 
                  onClick={handleRevealNominations}
                  className="px-6 py-3 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 font-black text-xs text-black uppercase tracking-widest hover:scale-105 transition-all shadow-lg"
                >
                  Reveal Fan-Voted Finalists
                </button>
              )}
            </div>

            {/* Work Selection */}
            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">1. Select Release to Submit</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {eligibleForSubmission.albums.map(alb => (
                  <button
                    key={alb.title}
                    onClick={() => setSelectedSubmissionWork({ id: alb.title, title: alb.title, cover: alb.cover, type: 'Album', genre: alb.genre })}
                    className={`p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                      selectedSubmissionWork?.id === alb.title ? 'bg-emerald-600/30 border-emerald-500 ring-2 ring-emerald-500' : 'bg-white/[0.02] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <img src={alb.cover || POP_BASE_AVATAR} className="w-full aspect-square rounded-xl object-cover" />
                    <div className="min-w-0">
                      <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest">Album</span>
                      <p className="text-xs font-bold truncate text-white">{alb.title}</p>
                    </div>
                  </button>
                ))}
                {eligibleForSubmission.tracks.map(trk => (
                  <button
                    key={trk.id}
                    onClick={() => setSelectedSubmissionWork({ id: trk.id, title: trk.title, cover: trk.coverArt, type: 'Song', genre: trk.genre })}
                    className={`p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                      selectedSubmissionWork?.id === trk.id ? 'bg-emerald-600/30 border-emerald-500 ring-2 ring-emerald-500' : 'bg-white/[0.02] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <img src={trk.coverArt || POP_BASE_AVATAR} className="w-full aspect-square rounded-xl object-cover" />
                    <div className="min-w-0">
                      <span className="text-[8px] font-black text-cyan-400 uppercase tracking-widest">Single / Track</span>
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
                  {AMA_CATEGORIES.filter(c => c.type === selectedSubmissionWork.type || c.genre === 'General' || c.genre === selectedSubmissionWork.genre).map(cat => {
                    const isSubmitted = (artist.amaSubmissions || []).some(s => s.workId === selectedSubmissionWork.id && s.categoryId === cat.id && s.year === activeAmaYear);
                    return (
                      <div key={cat.id} className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-black text-white">{cat.name}</p>
                          <p className="text-[9px] font-mono text-zinc-500 mt-0.5">Req: {(cat.minStreams / 1000000).toFixed(0)}M Streams • {cat.genre}</p>
                        </div>
                        <button
                          onClick={() => handleAddSubmission(cat.id)}
                          className={`px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shrink-0 ${
                            isSubmitted ? 'bg-emerald-500 text-black' : 'bg-white/10 text-zinc-300 hover:bg-white hover:text-black'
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
            <h2 className="text-3xl font-black uppercase italic tracking-tighter">Official American Music Award Categories</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {AMA_CATEGORIES.map(cat => (
                <div key={cat.id} className="p-5 rounded-3xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-black text-white">{cat.name}</h4>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase tracking-wider border border-emerald-500/30">
                      {cat.type}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 font-medium">
                    100% Fan-Voted across global social media and Billboard commercial data. Minimum requirement: <span className="text-white font-bold">{(cat.minStreams / 1000000).toFixed(0)}M equivalent streams</span>.
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CEREMONY HUB */}
        {view === 'Ceremony' && (
          <div className="max-w-4xl mx-auto p-8 text-center space-y-8">
            <img src={AMA_LOGO} className="w-48 mx-auto rounded-3xl bg-white/5 p-4 border border-emerald-500/30 shadow-2xl shadow-emerald-900/50" />
            <div className="space-y-3">
              <h2 className="text-4xl font-black uppercase italic tracking-tighter">The American Music Awards</h2>
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest max-w-xl mx-auto">
                Live from the Microsoft Theater in Los Angeles. The world's largest fan-voted awards show honoring the biggest icons in music today.
              </p>
            </div>

            <AwardScheduleBanner 
              title="AMAs Season Timeline & Milestones"
              themeColor="emerald"
              currentMonth={artist.currentMonth}
              currentDay={artist.currentDay}
              dark={true}
              steps={[
                { label: 'Submissions', date: 'September (Sept 1 – 30)', active: isSubmissionPeriod, desc: 'Submit tracks & albums released from Oct 1 to Sept 30.' },
                { label: 'Nominations', date: 'October (Oct 1 – 31)', active: isNominationsPeriod, desc: 'Nominations revealed and global fan voting goes live.' },
                { label: 'Ceremony', date: 'November 20th', active: isCeremonyPeriod && !ceremonyFinished, desc: 'Broadcast live from the Microsoft Theater in Los Angeles.' }
              ]}
            />

            {currentYearNoms.length > 0 ? (
              <div className="p-8 rounded-3xl bg-white/[0.02] border border-emerald-500/30 space-y-6">
                <p className="text-sm font-black text-emerald-300 uppercase tracking-widest">
                  You have {currentYearNoms.length} fan-voted nomination(s) in tonight's show!
                </p>
                <button 
                  onClick={handleStartCeremony}
                  className="px-10 py-4 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 font-black text-sm text-black uppercase tracking-widest hover:scale-105 transition-all shadow-2xl shadow-emerald-900/50"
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
                <img src={AMA_LOGO} className="w-56 mx-auto rounded-3xl bg-white/5 p-4 shadow-2xl border border-emerald-500/30" />
                <div className="space-y-3">
                  <h2 className="text-5xl font-black uppercase italic tracking-tighter">Live from Los Angeles</h2>
                  <p className="text-emerald-400 font-black uppercase tracking-[0.3em] text-xs">The American Music Awards</p>
                </div>
                <button
                  onClick={() => setCeremonyStage('nominees')}
                  className="px-10 py-4 bg-white text-black font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all"
                >
                  Begin Fan-Vote Reveals
                </button>
              </div>
            )}

            {(ceremonyStage === 'nominees' || ceremonyStage === 'reveal') && currentYearNoms[ceremonyIndex] && (
              <div className="w-full space-y-8 animate-in fade-in duration-500">
                <div className="space-y-2">
                  <span className="text-xs font-black uppercase tracking-[0.4em] text-emerald-400">Category {ceremonyIndex + 1} of {currentYearNoms.length}</span>
                  <h3 className="text-4xl md:text-5xl font-black uppercase italic tracking-tighter text-white">
                    {currentYearNoms[ceremonyIndex].category}
                  </h3>
                </div>

                <div className="p-8 rounded-3xl bg-zinc-950 border border-emerald-500/20 max-w-lg mx-auto flex items-center gap-6 text-left">
                  {currentYearNoms[ceremonyIndex].coverArt ? (
                    <img src={currentYearNoms[ceremonyIndex].coverArt!} className="w-24 h-24 rounded-2xl object-cover border border-white/10" />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-zinc-800 flex items-center justify-center font-black">AMA</div>
                  )}
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Your Nominated Work</span>
                    <h4 className="text-2xl font-black uppercase italic text-white leading-tight">{currentYearNoms[ceremonyIndex].workTitle}</h4>
                    <p className="text-xs font-bold text-emerald-400 uppercase tracking-wider">{artist.name}</p>
                  </div>
                </div>

                {ceremonyStage === 'nominees' ? (
                  <button
                    onClick={handleRevealCeremonyWinner}
                    className="px-10 py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 text-black font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all shadow-xl"
                  >
                    Open Envelope & Reveal Winner
                  </button>
                ) : (
                  <div className="space-y-6 animate-in zoom-in duration-500">
                    {ceremonyResults.some(r => r.id === currentYearNoms[ceremonyIndex].id) ? (
                      <div className="p-6 rounded-3xl bg-emerald-600/20 border border-emerald-500 text-center space-y-2">
                        <span className="text-4xl">🔺🏆</span>
                        <h4 className="text-3xl font-black uppercase italic text-white">AND THE AMA GOES TO... {artist.name.toUpperCase()}!</h4>
                        <p className="text-xs font-bold text-emerald-300 uppercase tracking-widest">Winning {currentYearNoms[ceremonyIndex].category}!</p>
                      </div>
                    ) : (
                      <div className="p-6 rounded-3xl bg-zinc-900 border border-white/10 text-center space-y-2">
                        <h4 className="text-2xl font-black uppercase italic text-zinc-300">Winner: Rival Fanbase Nominee</h4>
                        <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">Decided by millions of fan votes across the globe.</p>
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
                <h2 className="text-4xl font-black uppercase italic tracking-tighter">The AMAs Have Concluded</h2>
                <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest">
                  You took home <span className="text-white font-black">{ceremonyResults.length} American Music Award(s)</span>!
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

export default AMAsApp;
