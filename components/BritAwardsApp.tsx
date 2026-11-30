import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArtistProfile, BritNomination, BritSubmission, ReleaseType, Genre, Song, Tweet } from '../types';
import { Icons, BRIT_CATEGORIES, MONTHS, BRIT_LOGO, POP_BASE_AVATAR } from '../constants';
import { AwardScheduleBanner } from './AwardScheduleBanner';
import { generateAwardNominationsTweets, generateAwardWinsTweets, AWARD_SHOW_CONFIGS } from '../src/utils/awardTweets';

interface BritAwardsAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

const BritAwardsApp: React.FC<BritAwardsAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [view, setView] = useState<'TrophyRoom' | 'Ceremony' | 'Categories' | 'Submissions' | 'CeremonySimulation'>('TrophyRoom');
  const [expandedYear, setExpandedYear] = useState<number | null>(null);
  const [selectedSubmissionWork, setSelectedSubmissionWork] = useState<{ id: string; title: string; cover: string | null; type: 'Song' | 'Album' | 'Video'; genre: string } | null>(null);
  
  // Ceremony Simulation states
  const [ceremonyIndex, setCeremonyIndex] = useState(0);
  const [ceremonyStage, setCeremonyStage] = useState<'intro' | 'nominees' | 'reveal' | 'finished'>('intro');
  const [ceremonyResults, setCeremonyResults] = useState<BritNomination[]>([]);

  const winsCount = useMemo(() => artist.britHistory?.filter(h => h.isWinner).length || 0, [artist.britHistory]);
  const nominationsCount = useMemo(() => artist.britHistory?.length || 0, [artist.britHistory]);

  const historyByYear = useMemo(() => {
    const years: Record<number, BritNomination[]> = {};
    (artist.britHistory || []).forEach(nom => {
      if (!years[nom.year]) years[nom.year] = [];
      years[nom.year].push(nom);
    });
    return Object.entries(years).sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
  }, [artist.britHistory]);

  // BRITs schedule: Submissions in January (Month 0), Noms revealed in Jan/Feb (Month 0 or 1), Ceremony in February (Month 1, Day 18)
  const isSubmissionPeriod = artist.currentMonth === 0;
  const isNominationsPeriod = artist.currentMonth === 0 || artist.currentMonth === 1;
  const isCeremonyPeriod = artist.currentMonth === 1 && artist.currentDay >= 18;
  const ceremonyFinished = artist.britCeremonyCompletedYear === artist.currentYear;
  const activeBritYear = artist.currentYear;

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

    const ineligibleTracksList = (artist.songs || []).filter(s => s.status === 'Released' && !checkEligibility(s));
    const ineligibleAlbumsList: Record<string, { title: string; cover: string | null; genre: Genre; songs: Song[]; releaseDate: string }> = {};

    ineligibleTracksList.forEach(s => {
      const relStr = s.releaseDate ? `${MONTHS[s.releaseDate.month]} ${s.releaseDate.day}, ${s.releaseDate.year}` : 'N/A';
      if ((s.releaseType === ReleaseType.ALBUM || s.releaseType === ReleaseType.EP || s.releaseType === ReleaseType.DELUXE) && s.projectTitle) {
        if (!ineligibleAlbumsList[s.projectTitle]) {
          ineligibleAlbumsList[s.projectTitle] = { title: s.projectTitle, cover: s.coverArt, genre: s.genre, songs: [], releaseDate: relStr };
        }
        ineligibleAlbumsList[s.projectTitle].songs.push(s);
      }
    });

    return { 
      albums: Object.values(albums), 
      tracks, 
      videos, 
      ineligibleAlbums: Object.values(ineligibleAlbumsList), 
      ineligibleTracks: ineligibleTracksList 
    };
  }, [artist.songs, artist.youtubeVideos, artist.currentYear]);

  const handleAddSubmission = (categoryId: string) => {
    if (!selectedSubmissionWork) return;
    
    const existing = artist.britSubmissions || [];
    const isAlreadySubmitted = existing.some(s => s.workId === selectedSubmissionWork.id && s.categoryId === categoryId && s.year === activeBritYear);
    
    if (isAlreadySubmitted) {
      onUpdateArtist({
        ...artist,
        britSubmissions: existing.filter(s => !(s.workId === selectedSubmissionWork.id && s.categoryId === categoryId && s.year === activeBritYear))
      });
      return;
    }

    const cat = BRIT_CATEGORIES.find(c => c.id === categoryId);
    if (!cat) return;

    if (cat.genre !== 'General' && cat.genre !== selectedSubmissionWork.genre) {
      alert(`This work does not match the required genre (${cat.genre}) for this category.`);
      return;
    }

    if (existing.some(s => s.categoryId === categoryId && s.year === activeBritYear)) {
      alert("You can only submit 1 work per category each year.");
      return;
    }

    if (categoryId === 'brit_bna') {
      if (existing.some(s => s.categoryId === 'brit_bna')) {
        alert("You can only submit for Best New Artist once in your career.");
        return;
      }
      if (artist.currentYear - (artist.startYear || 2024) > 3) {
        alert("You are only eligible for Best New Artist in your first 3 years.");
        return;
      }
    }

    const newSub: BritSubmission = {
      workId: selectedSubmissionWork.id,
      categoryId: categoryId,
      year: activeBritYear
    };

    onUpdateArtist({
      ...artist,
      britSubmissions: [...existing, newSub]
    });
  };

  const handleRevealNominations = () => {
    if (!isNominationsPeriod) return;
    
    if (artist.britNominationsRevealedYear === activeBritYear) {
      alert("The BRIT Voting Academy has already revealed the nominations for this year.");
      return;
    }

    const submissions = (artist.britSubmissions || []).filter(s => s.year === activeBritYear);
    if (submissions.length === 0) {
      alert("No works were submitted for BRIT consideration this cycle.");
      return;
    }

    const newNoms: BritNomination[] = [];
    
    submissions.forEach(sub => {
      const cat = BRIT_CATEGORIES.find(c => c.id === sub.categoryId);
      if (!cat) return;

      let workStreams = 0;
      let workCover: string | null = null;
      let workTitle = sub.workId;
      const song = (artist.songs || []).find(s => s.id === sub.workId);

      if (cat.type === 'Album') {
        const songs = (artist.songs || []).filter(s => s.projectTitle === sub.workId);
        workStreams = songs.reduce((acc, s) => acc + s.streams + (s.appleMusicStreams || 0), 0);
        workCover = songs[0]?.coverArt;
      } else {
        workStreams = (song?.streams || 0) + (song?.appleMusicStreams || 0);
        workCover = song?.coverArt || null;
        workTitle = song?.title || sub.workId;
      }

      // UK Voting Academy criteria: streams + UK relevance + critical buzz
      const streamFactor = Math.min(1.0, workStreams / cat.minStreams);
      const ukPopularity = ((artist.countryPopularity?.['UK'] || artist.countryPopularity?.['United Kingdom'])?.popularity || 40) / 100;
      const winChance = 0.15 + (streamFactor * 0.4) + (ukPopularity * 0.35);

      if (workStreams >= (cat.minStreams * 0.6) && Math.random() < winChance) {
        newNoms.push({
          id: Math.random().toString(36).substring(2, 11) + Date.now().toString(36),
          year: activeBritYear,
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
        config: AWARD_SHOW_CONFIGS.BRITs,
        year: activeBritYear,
        newNoms,
        priorHistory: artist.britHistory || []
      });

      onUpdateArtist({
        ...artist,
        britHistory: [...(artist.britHistory || []), ...newNoms],
        tweets: [...awardTweets, ...(artist.tweets || [])],
        britNominationsRevealedYear: activeBritYear
      });
      alert(`CONGRATULATIONS! You received ${newNoms.length} BRIT Award nomination(s)!`);
    } else {
      onUpdateArtist({
        ...artist,
        britNominationsRevealedYear: activeBritYear
      });
      alert("The BRIT Awards nominations have been revealed. Unfortunately, none of your submissions made the final shortlist this year.");
    }
    setView('TrophyRoom');
  };

  const currentYearNoms = useMemo(() => {
    return (artist.britHistory || []).filter(h => h.year === artist.currentYear && !h.isWinner);
  }, [artist.britHistory, artist.currentYear]);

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

    const ukPopularity = ((artist.countryPopularity?.['UK'] || artist.countryPopularity?.['United Kingdom'])?.popularity || 40) / 100;
    const winProbability = 0.35 + (ukPopularity * 0.35);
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
    const updatedHistory = (artist.britHistory || []).map(nom => {
      if (ceremonyResults.some(w => w.id === nom.id || (w.category === nom.category && w.year === nom.year && w.workTitle === nom.workTitle))) {
        return { ...nom, isWinner: true };
      }
      return nom;
    });

    const newTweets: Tweet[] = generateAwardWinsTweets({
      artist,
      config: AWARD_SHOW_CONFIGS.BRITs,
      year: activeBritYear,
      wins: ceremonyResults,
      totalNomsThisYear: currentYearNoms.length,
      priorHistory: artist.britHistory || []
    });

    // Boost UK popularity and stats
    const existingUKObj = artist.countryPopularity?.['UK'] || { country: 'United Kingdom', code: 'UK', flag: '🇬🇧', popularity: 48, fans: 850000 };
    const currentUKPop = existingUKObj.popularity || 48;
    const newUKPop = Math.min(100, currentUKPop + (ceremonyResults.length > 0 ? 15 : 4));

    onUpdateArtist({
      ...artist,
      britHistory: updatedHistory,
      britCeremonyCompletedYear: artist.currentYear,
      tweets: [...newTweets, ...(artist.tweets || [])],
      countryPopularity: {
        ...(artist.countryPopularity || {}),
        UK: {
          ...existingUKObj,
          popularity: newUKPop,
          fans: existingUKObj.fans + (ceremonyResults.length * 35000) + 10000
        }
      },
      stats: {
        ...artist.stats,
        followers: artist.stats.followers + (ceremonyResults.length * 45000) + 15000
      }
    });

    setView('TrophyRoom');
  };

  return (
    <div className="h-full w-full bg-[#0d0714] text-white flex flex-col overflow-hidden font-sans select-none relative animate-in fade-in duration-500">
      
      {/* Navigation Header Bar */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center bg-zinc-950/80 backdrop-blur-xl rounded-full p-1.5 z-50 border border-purple-500/20 shadow-2xl">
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
              view === t.id ? 'bg-gradient-to-r from-red-600 to-purple-600 text-white shadow-lg shadow-purple-900/40' : 'text-zinc-400 hover:text-white'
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
            <section className="relative w-full flex flex-col md:flex-row bg-gradient-to-b from-[#180a29] to-[#0a0512] border-b border-purple-900/30">
              <div className="relative w-full md:w-1/2 aspect-[4/3] md:aspect-auto min-h-[380px] overflow-hidden">
                {artist.profilePic ? (
                  <img src={artist.profilePic} className="w-full h-full object-cover opacity-80" alt="Artist Profile" />
                ) : (
                  <div className="w-full h-full bg-[#180a29] flex items-center justify-center">
                    <Icons.User size={120} className="text-purple-900/40" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0512] via-transparent to-transparent md:hidden" />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#0a0512] hidden md:block" />
              </div>
              
              <div className="flex-1 flex flex-col justify-center p-8 lg:p-16 space-y-8 relative z-10">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/30 text-red-400 text-[10px] font-black uppercase tracking-[0.3em]">
                    🇬🇧 The BRIT Awards • The O2, London
                  </div>
                  <h2 className="text-5xl lg:text-7xl font-black tracking-tighter uppercase italic text-white leading-none">
                    {artist.name}
                  </h2>
                </div>

                <div className="flex items-center gap-12 sm:gap-16">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">BRIT WINS</p>
                    <p className="text-6xl lg:text-7xl font-black text-red-500 tracking-tighter">{winsCount}</p>
                  </div>
                  <div className="w-px h-16 bg-white/10" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">NOMINATIONS</p>
                    <p className="text-6xl lg:text-7xl font-black text-purple-400 tracking-tighter">{nominationsCount}</p>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black text-purple-400 uppercase tracking-widest">Current Season ({artist.currentYear})</p>
                    <p className="text-xs font-bold text-zinc-300 mt-0.5">
                      {isSubmissionPeriod ? '🔵 Submissions Open (January). Submit eligible singles & albums!' :
                       isCeremonyPeriod ? (ceremonyFinished ? '✅ Ceremony completed for this year.' : '🏆 The BRIT Awards Live Gala is TONIGHT at The O2!') :
                       isNominationsPeriod ? '🗳️ BRIT Nominations announced! UK Voting Academy ballots open.' : '⏳ Tracking UK chart metrics and radio airplay.'}
                    </p>
                  </div>
                  {isCeremonyPeriod && !ceremonyFinished && currentYearNoms.length > 0 && (
                    <button 
                      onClick={handleStartCeremony}
                      className="px-6 py-2.5 rounded-full bg-gradient-to-r from-red-600 to-purple-600 font-black text-xs text-white uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-purple-900/40"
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

            {/* BRITs Timeline Banner */}
            <div className="max-w-6xl w-full mx-auto px-8 pt-8">
              <AwardScheduleBanner 
                title="The BRIT Awards Season Schedule"
                themeColor="purple"
                currentMonth={artist.currentMonth}
                currentDay={artist.currentDay}
                dark={true}
                steps={[
                  { label: 'Submissions', date: 'January (Jan 1 – 31)', active: isSubmissionPeriod, desc: 'Submit tracks & albums released in the previous calendar year (Jan 1 – Dec 31).' },
                  { label: 'Nominations', date: 'Jan / Feb (Revealed Jan 25)', active: isNominationsPeriod, desc: 'BRIT Trust Voting Academy reveals the official shortlist across all categories.' },
                  { label: 'Ceremony', date: 'February 18th', active: isCeremonyPeriod && !ceremonyFinished, desc: 'Live telecast from The O2 Arena, London honoring UK and global music royalty.' }
                ]}
              />
            </div>

            {/* History Feed */}
            <div className="max-w-6xl w-full mx-auto p-8 space-y-6">
              <h3 className="text-xl font-black uppercase tracking-tighter italic text-purple-300">BRIT Awards History</h3>
              {historyByYear.length === 0 ? (
                <div className="p-12 rounded-3xl bg-white/[0.02] border border-white/5 text-center text-zinc-500 font-bold uppercase tracking-widest text-xs">
                  No nominations or wins recorded yet. Submit eligible releases during January!
                </div>
              ) : (
                historyByYear.map(([year, noms]) => (
                  <div key={year} className="p-6 rounded-3xl bg-white/[0.02] border border-purple-900/20 space-y-4">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <span className="text-2xl font-black italic tracking-tighter text-purple-400">{year} BRIT Awards</span>
                      <span className="text-xs font-black uppercase text-zinc-500">{noms.filter(n => n.isWinner).length} Won • {noms.length} Nominated</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {noms.map(nom => (
                        <div key={nom.id} className={`p-4 rounded-2xl flex items-center gap-4 border ${nom.isWinner ? 'bg-gradient-to-r from-red-900/20 to-purple-900/20 border-red-500/40 shadow-lg' : 'bg-black/40 border-white/5'}`}>
                          {nom.coverArt ? (
                            <img src={nom.coverArt} className="w-14 h-14 rounded-xl object-cover" />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-zinc-800 flex items-center justify-center font-black">BRIT</div>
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
                <h2 className="text-3xl font-black uppercase italic tracking-tighter">BRITs Submission Portal</h2>
                <p className="text-xs text-zinc-400 font-bold uppercase tracking-widest mt-1">
                  Eligibility Window: Jan 1, {artist.currentYear - 1} – Dec 31, {artist.currentYear - 1}
                </p>
              </div>
              {isNominationsPeriod && (
                <button 
                  onClick={handleRevealNominations}
                  className="px-6 py-3 rounded-full bg-gradient-to-r from-red-600 to-purple-600 font-black text-xs uppercase tracking-widest hover:scale-105 transition-all shadow-lg"
                >
                  Reveal Academy Shortlist
                </button>
              )}
            </div>

            {/* Work Selection Stage */}
            <div className="space-y-4">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">1. Select Work to Submit</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                {eligibleForSubmission.albums.map(alb => (
                  <button
                    key={alb.title}
                    onClick={() => setSelectedSubmissionWork({ id: alb.title, title: alb.title, cover: alb.cover, type: 'Album', genre: alb.genre })}
                    className={`p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                      selectedSubmissionWork?.id === alb.title ? 'bg-purple-600/30 border-purple-500 ring-2 ring-purple-500' : 'bg-white/[0.02] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <img src={alb.cover || POP_BASE_AVATAR} className="w-full aspect-square rounded-xl object-cover" />
                    <div className="min-w-0">
                      <span className="text-[8px] font-black text-purple-400 uppercase tracking-widest">Album</span>
                      <p className="text-xs font-bold truncate text-white">{alb.title}</p>
                    </div>
                  </button>
                ))}
                {eligibleForSubmission.tracks.map(trk => (
                  <button
                    key={trk.id}
                    onClick={() => setSelectedSubmissionWork({ id: trk.id, title: trk.title, cover: trk.coverArt, type: 'Song', genre: trk.genre })}
                    className={`p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all ${
                      selectedSubmissionWork?.id === trk.id ? 'bg-purple-600/30 border-purple-500 ring-2 ring-purple-500' : 'bg-white/[0.02] border-white/5 hover:border-white/20'
                    }`}
                  >
                    <img src={trk.coverArt || POP_BASE_AVATAR} className="w-full aspect-square rounded-xl object-cover" />
                    <div className="min-w-0">
                      <span className="text-[8px] font-black text-red-400 uppercase tracking-widest">Track</span>
                      <p className="text-xs font-bold truncate text-white">{trk.title}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Categories to Apply */}
            {selectedSubmissionWork && (
              <div className="space-y-4 pt-6 border-t border-white/10">
                <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400">
                  2. Choose Category for "{selectedSubmissionWork.title}" ({selectedSubmissionWork.genre})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {BRIT_CATEGORIES.filter(c => c.type === selectedSubmissionWork.type || c.genre === 'General' || c.genre === selectedSubmissionWork.genre).map(cat => {
                    const isSubmitted = (artist.britSubmissions || []).some(s => s.workId === selectedSubmissionWork.id && s.categoryId === cat.id && s.year === activeBritYear);
                    return (
                      <div key={cat.id} className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-black text-white">{cat.name}</p>
                          <p className="text-[9px] font-mono text-zinc-500 mt-0.5">Req: {(cat.minStreams / 1000000).toFixed(0)}M Streams • {cat.genre}</p>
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

        {/* CATEGORIES REFERENCE */}
        {view === 'Categories' && (
          <div className="max-w-6xl mx-auto p-8 space-y-6">
            <h2 className="text-3xl font-black uppercase italic tracking-tighter">Official BRIT Award Categories</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BRIT_CATEGORIES.map(cat => (
                <div key={cat.id} className="p-5 rounded-3xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-black text-white">{cat.name}</h4>
                    <span className="px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 text-[9px] font-black uppercase tracking-wider border border-purple-500/30">
                      {cat.type}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 font-medium">
                    Awarded by the BRIT Trust Voting Academy. Minimum streaming threshold: <span className="text-white font-bold">{(cat.minStreams / 1000000).toFixed(0)}M total global & UK streams</span>.
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* THE CEREMONY HUB */}
        {view === 'Ceremony' && (
          <div className="max-w-4xl mx-auto p-8 text-center space-y-8">
            <img src={BRIT_LOGO} className="w-48 mx-auto rounded-3xl border border-purple-500/30 shadow-2xl shadow-purple-900/50" />
            <div className="space-y-3">
              <h2 className="text-4xl font-black uppercase italic tracking-tighter">The BRIT Awards with Mastercard</h2>
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest max-w-xl mx-auto">
                Live from The O2 Arena, London. Celebrating the biggest music achievements across the United Kingdom and internationally.
              </p>
            </div>

            <AwardScheduleBanner 
              title="BRITs Season Timeline & Milestones"
              themeColor="purple"
              currentMonth={artist.currentMonth}
              currentDay={artist.currentDay}
              dark={true}
              steps={[
                { label: 'Submissions', date: 'January (Jan 1 – 31)', active: isSubmissionPeriod, desc: 'Submit tracks and albums from the prior calendar year.' },
                { label: 'Nominations', date: 'Jan / Feb (Revealed Jan 25)', active: isNominationsPeriod, desc: 'BRIT Trust reveals the official nominations.' },
                { label: 'Ceremony', date: 'February 18th', active: isCeremonyPeriod && !ceremonyFinished, desc: 'Winners announced live at The O2 in London.' }
              ]}
            />

            {currentYearNoms.length > 0 ? (
              <div className="p-8 rounded-3xl bg-white/[0.02] border border-purple-500/30 space-y-6">
                <p className="text-sm font-black text-purple-300 uppercase tracking-widest">
                  You have {currentYearNoms.length} nominations up for decision tonight!
                </p>
                <button 
                  onClick={handleStartCeremony}
                  className="px-10 py-4 rounded-full bg-gradient-to-r from-red-600 to-purple-600 font-black text-sm uppercase tracking-widest hover:scale-105 transition-all shadow-2xl shadow-red-900/50"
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
                <img src={BRIT_LOGO} className="w-56 mx-auto rounded-3xl shadow-2xl border border-red-500/30" />
                <div className="space-y-3">
                  <h2 className="text-5xl font-black uppercase italic tracking-tighter">Live from The O2</h2>
                  <p className="text-purple-400 font-black uppercase tracking-[0.3em] text-xs">The BRIT Awards Ceremony</p>
                </div>
                <button
                  onClick={() => setCeremonyStage('nominees')}
                  className="px-10 py-4 bg-white text-black font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all"
                >
                  Begin Nominations Showcase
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

                <div className="p-8 rounded-3xl bg-zinc-950 border border-purple-500/20 max-w-lg mx-auto flex items-center gap-6 text-left">
                  {currentYearNoms[ceremonyIndex].coverArt ? (
                    <img src={currentYearNoms[ceremonyIndex].coverArt!} className="w-24 h-24 rounded-2xl object-cover border border-white/10" />
                  ) : (
                    <div className="w-24 h-24 rounded-2xl bg-zinc-800 flex items-center justify-center font-black">BRIT</div>
                  )}
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Your Nominated Entry</span>
                    <h4 className="text-2xl font-black uppercase italic text-white leading-tight">{currentYearNoms[ceremonyIndex].workTitle}</h4>
                    <p className="text-xs font-bold text-purple-400 uppercase tracking-wider">{artist.name}</p>
                  </div>
                </div>

                {ceremonyStage === 'nominees' ? (
                  <button
                    onClick={handleRevealCeremonyWinner}
                    className="px-10 py-4 bg-gradient-to-r from-red-600 to-purple-600 font-black uppercase tracking-widest rounded-full hover:scale-105 transition-all shadow-xl"
                  >
                    Open Envelope & Announce Winner
                  </button>
                ) : (
                  <div className="space-y-6 animate-in zoom-in duration-500">
                    {ceremonyResults.some(r => r.id === currentYearNoms[ceremonyIndex].id) ? (
                      <div className="p-6 rounded-3xl bg-red-600/20 border border-red-500 text-center space-y-2">
                        <span className="text-4xl">🏆</span>
                        <h4 className="text-3xl font-black uppercase italic text-white">AND THE BRIT GOES TO... YOU!</h4>
                        <p className="text-xs font-bold text-red-300 uppercase tracking-widest">{artist.name} wins {currentYearNoms[ceremonyIndex].category}!</p>
                      </div>
                    ) : (
                      <div className="p-6 rounded-3xl bg-zinc-900 border border-white/10 text-center space-y-2">
                        <h4 className="text-2xl font-black uppercase italic text-zinc-300">Winner: Competitor Artist</h4>
                        <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">A hard-fought category decided by the Voting Academy.</p>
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
                <h2 className="text-4xl font-black uppercase italic tracking-tighter">The Ceremony Has Concluded</h2>
                <p className="text-sm font-bold text-zinc-400 uppercase tracking-widest">
                  You took home <span className="text-white font-black">{ceremonyResults.length} BRIT Award(s)</span> tonight!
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

export default BritAwardsApp;
