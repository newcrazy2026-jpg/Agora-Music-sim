import React, { useState, useMemo } from 'react';
import { ArtistProfile, KoreanAwardNomination, KoreanAwardSubmission, ReleaseType, Genre, Song, Tweet } from '../types';
import { Icons, GOLDEN_DISC_LOGO, GOLDEN_DISC_CATEGORIES, MONTHS, POP_BASE_AVATAR } from '../constants';
import { KoreanAwardsCeremony } from './KoreanAwardsCeremony';
import { AwardScheduleBanner } from './AwardScheduleBanner';
import { generateAwardNominationsTweets, generateAwardWinsTweets, AWARD_SHOW_CONFIGS } from '../src/utils/awardTweets';

interface GoldenDiscAwardsAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

export const GoldenDiscAwardsApp: React.FC<GoldenDiscAwardsAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [view, setView] = useState<'TrophyRoom' | 'Ceremony' | 'Categories' | 'Submissions' | 'CeremonySimulation'>('TrophyRoom');
  const [selectedSubmissionWork, setSelectedSubmissionWork] = useState<{ id: string; title: string; cover: string | null; type: 'Song' | 'Album'; genre: string } | null>(null);

  const awardHistory = artist.goldenDiscHistory || [];
  const submissions = artist.goldenDiscSubmissions || [];

  // Golden Disc Schedule: Submissions in Nov (Month 10), Noms announced in Dec (Month 11, Day 5), Ceremony in Jan (Month 0, Day 6)
  const isSubmissionPeriod = artist.currentMonth === 10;
  const isNominationsPeriod = (artist.currentMonth === 11 && artist.currentDay >= 5) || (artist.currentMonth === 0 && artist.currentDay <= 5);
  const isCeremonyPeriod = artist.currentMonth === 0 && artist.currentDay >= 6;
  const ceremonyFinished = artist.goldenDiscCeremonyCompletedYear === artist.currentYear;
  const nomsRevealed = artist.goldenDiscNominationsRevealedYear === artist.currentYear;

  const winsCount = useMemo(() => awardHistory.filter(h => h.isWinner).length, [awardHistory]);
  const nominationsCount = useMemo(() => awardHistory.length, [awardHistory]);

  const historyByYear = useMemo(() => {
    const years: Record<number, KoreanAwardNomination[]> = {};
    awardHistory.forEach(nom => {
      if (!years[nom.year]) years[nom.year] = [];
      years[nom.year].push(nom);
    });
    return Object.entries(years).sort((a, b) => parseInt(b[0]) - parseInt(a[0]));
  }, [awardHistory]);

  const currentYearNoms = useMemo(() => {
    return awardHistory.filter(h => h.year === artist.currentYear && !h.isWinner);
  }, [awardHistory, artist.currentYear]);

  const eligibleReleases = useMemo(() => {
    const released = (artist.songs || []).filter(s => s.status === 'Released');
    const albums: Record<string, { id: string; title: string; cover: string | null; type: 'Album'; genre: string }> = {};
    const tracks: { id: string; title: string; cover: string | null; type: 'Song'; genre: string }[] = [];

    released.forEach(s => {
      tracks.push({ id: s.id, title: s.title, cover: s.coverArt, type: 'Song', genre: s.genre });
      if ((s.releaseType === ReleaseType.ALBUM || s.releaseType === ReleaseType.EP || s.releaseType === ReleaseType.DELUXE) && s.projectTitle) {
        if (!albums[s.projectTitle]) {
          albums[s.projectTitle] = { id: s.projectTitle, title: s.projectTitle, cover: s.coverArt, type: 'Album', genre: s.genre };
        }
      }
    });

    return { tracks, albums: Object.values(albums) };
  }, [artist.songs]);

  const handleAddSubmission = (catId: string) => {
    if (!selectedSubmissionWork) return;
    const cat = GOLDEN_DISC_CATEGORIES.find(c => c.id === catId);
    if (!cat) return;

    const existingSubs = artist.goldenDiscSubmissions || [];
    if (existingSubs.some(s => s.category === cat.name && s.year === artist.currentYear)) {
      alert(`Already submitted for ${cat.name} this year!`);
      return;
    }

    const newSub: KoreanAwardSubmission = {
      id: `gda-sub-${Date.now()}`,
      awardShow: 'Golden Disc',
      category: cat.name,
      workTitle: selectedSubmissionWork.title,
      year: artist.currentYear
    };

    onUpdateArtist({
      ...artist,
      goldenDiscSubmissions: [...existingSubs, newSub]
    });
    alert(`Successfully submitted "${selectedSubmissionWork.title}" for ${cat.name} at the Golden Disc Awards!`);
  };

  const handleRevealNominations = () => {
    const subs = artist.goldenDiscSubmissions || [];
    const releasedSongs = (artist.songs || []).filter(s => s.status === 'Released');
    const newNoms: KoreanAwardNomination[] = [];

    subs.filter(s => s.year === artist.currentYear).forEach(sub => {
      const targetSong = releasedSongs.find(s => s.title.toLowerCase() === sub.workTitle.toLowerCase());
      const cat = GOLDEN_DISC_CATEGORIES.find(c => c.name === sub.category);
      const streams = targetSong?.streams || 50000000;
      const threshold = cat?.minStreams || 60000000;

      if (streams >= threshold * 0.6 || Math.random() < 0.65) {
        newNoms.push({
          id: `gda-nom-${Date.now()}-${Math.random()}`,
          awardShow: 'Golden Disc',
          category: sub.category,
          workTitle: sub.workTitle,
          year: artist.currentYear,
          isWinner: false,
          coverArt: targetSong?.coverArt || null
        });
      }
    });

    if (subs.length > 0 && newNoms.length === 0) {
      const firstSub = subs[0];
      const targetSong = releasedSongs.find(s => s.title.toLowerCase() === firstSub.workTitle.toLowerCase());
      newNoms.push({
        id: `gda-nom-auto-${Date.now()}`,
        awardShow: 'Golden Disc',
        category: firstSub.category,
        workTitle: firstSub.workTitle,
        year: artist.currentYear,
        isWinner: false,
        coverArt: targetSong?.coverArt || null
      });
    }

    let awardTweets: Tweet[] = [];
    if (newNoms.length > 0) {
      awardTweets = generateAwardNominationsTweets({
        artist,
        config: AWARD_SHOW_CONFIGS.GoldenDiscAwards,
        year: artist.currentYear,
        newNoms,
        priorHistory: artist.goldenDiscHistory || []
      });
    }

    onUpdateArtist({
      ...artist,
      goldenDiscHistory: [...(artist.goldenDiscHistory || []), ...newNoms],
      goldenDiscNominationsRevealedYear: artist.currentYear,
      tweets: [...awardTweets, ...(artist.tweets || [])]
    });

    alert(newNoms.length > 0 ? `Congratulations! You received ${newNoms.length} Golden Disc Awards nomination(s)!` : "Golden Disc nominations announced. None of your submissions made the shortlist this year.");
    setView('TrophyRoom');
  };

  const handleFinishCeremony = (winners: KoreanAwardNomination[]) => {
    const updatedHistory = (artist.goldenDiscHistory || []).map(nom => {
      if (winners.some(w => w.category === nom.category && w.year === nom.year && w.workTitle === nom.workTitle)) {
        return { ...nom, isWinner: true };
      }
      return nom;
    });

    const newTweets: Tweet[] = generateAwardWinsTweets({
      artist,
      config: AWARD_SHOW_CONFIGS.GoldenDiscAwards,
      year: artist.currentYear,
      wins: winners,
      totalNomsThisYear: currentYearNoms.length,
      priorHistory: artist.goldenDiscHistory || []
    });

    onUpdateArtist({
      ...artist,
      goldenDiscHistory: updatedHistory,
      goldenDiscCeremonyCompletedYear: artist.currentYear,
      tweets: [...newTweets, ...(artist.tweets || [])]
    });

    setView('TrophyRoom');
  };

  if (view === 'CeremonySimulation') {
    return (
      <KoreanAwardsCeremony 
        artist={artist}
        awardShow="Golden Disc"
        onFinish={handleFinishCeremony}
        onUpdateArtist={onUpdateArtist}
      />
    );
  }

  return (
    <div className="h-full w-full bg-[#080602] text-white flex flex-col overflow-hidden font-sans select-none animate-in fade-in duration-500">
      {/* Top Navigation Bar */}
      <div className="h-16 border-b border-amber-900/30 bg-[#140f04]/90 backdrop-blur-md px-6 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack}
            className="flex items-center gap-2 text-zinc-400 hover:text-white text-xs font-black uppercase tracking-widest transition-all"
          >
            <Icons.ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back</span>
          </button>
          <div className="h-6 w-px bg-amber-900/40" />
          <div className="flex items-center gap-3">
            <img src={GOLDEN_DISC_LOGO} alt="Golden Disc Awards" className="h-8 rounded object-contain border border-amber-500/30" />
            <div className="hidden md:block">
              <span className="text-xs font-black tracking-widest text-amber-400 uppercase">GOLDEN DISC AWARDS</span>
              <p className="text-[10px] text-zinc-400 font-semibold tracking-wider uppercase">골든디스크어워즈 • Certified by Circle Chart</p>
            </div>
          </div>
        </div>

        {/* View Switcher */}
        <div className="flex items-center bg-black/40 p-1 rounded-full border border-amber-900/40">
          {[
            { id: 'TrophyRoom', label: 'Trophy Room' },
            { id: 'Submissions', label: 'Submissions' },
            { id: 'Categories', label: 'Categories' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setView(tab.id as any)}
              className={`px-5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                view === tab.id 
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-black shadow-lg shadow-amber-900/50' 
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button 
          onClick={onBack}
          className="p-2 text-zinc-400 hover:text-white transition-all rounded-full hover:bg-white/5"
        >
          <Icons.Exit className="w-5 h-5" />
        </button>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto custom-scroll">
        {view === 'TrophyRoom' && (
          <div className="flex flex-col">
            {/* Hero Cover Card */}
            <section className="relative w-full flex flex-col md:flex-row bg-gradient-to-b from-[#1f1704] via-[#140e02] to-[#080602] border-b border-amber-900/30">
              <div className="relative w-full md:w-1/2 aspect-[4/3] md:aspect-auto min-h-[360px] overflow-hidden">
                {artist.profilePic ? (
                  <img src={artist.profilePic} className="w-full h-full object-cover opacity-85" alt={artist.name} />
                ) : (
                  <div className="w-full h-full bg-[#1f1704] flex items-center justify-center">
                    <Icons.Award size={120} className="text-amber-900/40" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#080602] via-transparent to-transparent md:hidden" />
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#080602] hidden md:block" />
              </div>

              <div className="flex-1 flex flex-col justify-center p-8 lg:p-14 space-y-7 relative z-10">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-600/20 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-[0.3em]">
                    📀 41st Golden Disc Awards • Gocheok Sky Dome / Jakarta
                  </div>
                  <h2 className="text-5xl lg:text-7xl font-black tracking-tighter uppercase italic text-white leading-none">
                    {artist.name}
                  </h2>
                </div>

                <div className="flex items-center gap-12 sm:gap-16">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">GDA WINS</p>
                    <p className="text-6xl lg:text-7xl font-black text-amber-400 tracking-tighter">{winsCount}</p>
                  </div>
                  <div className="w-px h-16 bg-white/10" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">NOMINATIONS</p>
                    <p className="text-6xl lg:text-7xl font-black text-amber-200 tracking-tighter">{nominationsCount}</p>
                  </div>
                </div>

                <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Current Season ({artist.currentYear})</p>
                    <p className="text-xs font-bold text-zinc-300 mt-0.5">
                      {isSubmissionPeriod ? '🔵 Submissions Open (November). Submit based on Circle Chart performance!' :
                       isCeremonyPeriod ? (ceremonyFinished ? '✅ Ceremony completed for this year.' : '🏆 The 41st Golden Disc Awards Live Gala is TONIGHT!') :
                       isNominationsPeriod ? '🗳️ Official GDA Bonsang & Daesang nominees announced!' : '⏳ Tracking Circle physical album shipments and digital streaming.'}
                    </p>
                  </div>
                  {isCeremonyPeriod && !ceremonyFinished && currentYearNoms.length > 0 && (
                    <button 
                      onClick={() => setView('CeremonySimulation')}
                      className="px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-black text-xs uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-amber-900/50"
                    >
                      Enter Telecast
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Timeline Banner */}
            <div className="max-w-6xl w-full mx-auto px-8 pt-8">
              <AwardScheduleBanner 
                title="Golden Disc Awards Schedule"
                themeColor="amber"
                currentMonth={artist.currentMonth}
                currentDay={artist.currentDay}
                dark={true}
                steps={[
                  { label: 'Candidate Submissions', date: 'November (Nov 1 – 30)', active: isSubmissionPeriod, desc: 'Evaluations based strictly on Circle Chart verified sales.' },
                  { label: 'Nominees Shortlist', date: 'December (Dec 5)', active: isNominationsPeriod, desc: 'Digital Song Bonsang & Album Bonsang candidates revealed.' },
                  { label: 'Grand Live Gala', date: 'January 6', active: isCeremonyPeriod && !ceremonyFinished, desc: 'Annual awards ceremony crowning Digital & Disc Daesangs.' }
                ]}
              />
            </div>

            {/* Trophies & History Feed */}
            <div className="max-w-6xl w-full mx-auto p-8 space-y-6">
              <h3 className="text-xl font-black uppercase tracking-tighter italic text-amber-400">Golden Disc Awards History</h3>
              {historyByYear.length === 0 ? (
                <div className="p-12 rounded-3xl bg-white/[0.02] border border-amber-900/20 text-center text-zinc-500 font-bold uppercase tracking-widest text-xs">
                  No nominations or wins on record yet. Maintain strong Circle Chart numbers and enter the Submissions portal in November!
                </div>
              ) : (
                historyByYear.map(([year, noms]) => (
                  <div key={year} className="p-6 rounded-3xl bg-[#140e02]/40 border border-amber-900/30 space-y-4">
                    <div className="flex items-center justify-between border-b border-amber-900/30 pb-3">
                      <span className="text-2xl font-black italic tracking-tighter text-amber-300">{year} Golden Disc Awards</span>
                      <span className="text-xs font-black uppercase text-zinc-400">{noms.filter(n => n.isWinner).length} Won • {noms.length} Nominated</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {noms.map(nom => (
                        <div key={nom.id} className={`p-4 rounded-2xl flex items-center gap-4 border ${nom.isWinner ? 'bg-gradient-to-r from-amber-950/40 to-yellow-900/20 border-amber-500/50 shadow-lg shadow-amber-900/20' : 'bg-black/40 border-white/5'}`}>
                          {nom.coverArt ? (
                            <img src={nom.coverArt} className="w-14 h-14 rounded-xl object-cover" />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-amber-950 flex items-center justify-center font-black text-amber-400">GDA</div>
                          )}
                          <div className="flex-1 min-w-0">
                            <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider">{nom.category}</span>
                            <p className="text-sm font-black text-white truncate">{nom.workTitle}</p>
                          </div>
                          {nom.isWinner && (
                            <span className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-black text-[10px] uppercase tracking-widest shadow-md">
                              BONSANG / DAESANG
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

        {/* Submissions Portal */}
        {view === 'Submissions' && (
          <div className="max-w-6xl mx-auto p-8 space-y-8">
            <div className="border-b border-amber-900/30 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-black uppercase italic tracking-tighter text-white">Golden Disc Awards Submissions</h2>
                <p className="text-xs text-amber-400 font-bold uppercase tracking-widest mt-1">
                  Circle Chart Certified Entry Window • 41st Golden Disc Awards Committee
                </p>
              </div>
              {isNominationsPeriod && !nomsRevealed && (
                <button 
                  onClick={handleRevealNominations}
                  className="px-6 py-3 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-black text-xs uppercase tracking-widest hover:scale-105 transition-all shadow-lg"
                >
                  Reveal Nominations
                </button>
              )}
            </div>

            {/* Select Work */}
            <div className="space-y-4">
              <h3 className="text-sm font-black uppercase tracking-wider text-zinc-400">1. Select Eligible Song or Album to Submit</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[...eligibleReleases.tracks, ...eligibleReleases.albums].map(work => {
                  const isSelected = selectedSubmissionWork?.id === work.id;
                  return (
                    <div 
                      key={work.id}
                      onClick={() => setSelectedSubmissionWork(work)}
                      className={`p-4 rounded-2xl border flex items-center gap-4 cursor-pointer transition-all ${
                        isSelected 
                          ? 'bg-amber-900/40 border-amber-400 shadow-lg shadow-amber-900/40' 
                          : 'bg-black/30 border-white/10 hover:border-amber-500/30'
                      }`}
                    >
                      {work.cover ? (
                        <img src={work.cover} className="w-12 h-12 rounded-xl object-cover" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-amber-950 flex items-center justify-center font-bold text-xs">{work.type}</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-black uppercase text-amber-400">{work.type}</span>
                        <p className="font-black text-sm text-white truncate">{work.title}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Select Category */}
            {selectedSubmissionWork && (
              <div className="space-y-4 pt-4 border-t border-amber-900/30">
                <h3 className="text-sm font-black uppercase tracking-wider text-zinc-400">
                  2. Submit "{selectedSubmissionWork.title}" into Golden Disc Division
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {GOLDEN_DISC_CATEGORIES.map(cat => {
                    const isSubmitted = submissions.some(s => s.category === cat.name && s.year === artist.currentYear);
                    return (
                      <div key={cat.id} className="p-4 rounded-2xl bg-black/40 border border-amber-900/30 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-black text-sm text-white">{cat.name}</p>
                          <p className="text-[10px] text-zinc-400 uppercase tracking-widest mt-0.5">Division: {cat.type} • Target: {(cat.minStreams / 1000000).toFixed(0)}M Streams/Sales Points</p>
                        </div>
                        <button
                          disabled={isSubmitted}
                          onClick={() => handleAddSubmission(cat.id)}
                          className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${
                            isSubmitted 
                              ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' 
                              : 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black hover:scale-105'
                          }`}
                        >
                          {isSubmitted ? 'Submitted' : 'Submit Work'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Categories Tab */}
        {view === 'Categories' && (
          <div className="max-w-6xl mx-auto p-8 space-y-6">
            <div>
              <h2 className="text-3xl font-black uppercase italic tracking-tighter text-white">Golden Disc Official Divisions</h2>
              <p className="text-xs text-amber-400 font-bold uppercase tracking-widest mt-1">
                South Korea's Most Prestigious Record of the Year Ceremony
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {GOLDEN_DISC_CATEGORIES.map(cat => (
                <div key={cat.id} className="p-5 rounded-2xl bg-[#140e02]/40 border border-amber-900/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-base text-white">{cat.name}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase tracking-wider">{cat.type}</span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Calculated with strict weighting: 60% Circle Chart verified sales and streaming metrics + 40% expert evaluation committee score.
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
