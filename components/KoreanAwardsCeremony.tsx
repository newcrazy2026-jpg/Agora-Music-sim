import React, { useState, useMemo, useEffect } from 'react';
import { ArtistProfile, KoreanAwardNomination, Tweet } from '../types';
import { Icons, POP_BASE_AVATAR, MAMA_LOGO, GOLDEN_DISC_LOGO, getSongCoverArt } from '../constants';

interface KoreanAwardsCeremonyProps {
  artist: ArtistProfile;
  awardShow: 'MAMA' | 'Golden Disc';
  onFinish: (winners: KoreanAwardNomination[]) => void;
  onUpdateArtist: (updated: ArtistProfile) => void;
}

const KOREAN_TOP_COMPETITORS = [
  { name: 'BLACKPINK', label: 'YG / THEBLACKLABEL', songs: ['Shut Down', 'Pink Venom', 'How You Like That'] },
  { name: 'BTS', label: 'BIGHIT MUSIC', songs: ['Dynamite', 'Butter', 'Spring Day'] },
  { name: 'NewJeans', label: 'ADOR', songs: ['Ditto', 'Hype Boy', 'Super Shy'] },
  { name: 'IVE', label: 'Starship', songs: ['Love Dive', 'I AM', 'Baddie'] },
  { name: 'aespa', label: 'SM Entertainment', songs: ['Supernova', 'Next Level', 'Drama'] },
  { name: 'SEVENTEEN', label: 'PLEDIS Entertainment', songs: ['Super', 'God of Music', 'HOT'] },
  { name: 'Stray Kids', label: 'JYP Entertainment', songs: ['God\'s Menu', 'MANIAC', 'S-Class'] },
  { name: 'LE SSERAFIM', label: 'SOURCE MUSIC', songs: ['ANTIFRAGILE', 'Perfect Night', 'EASY'] },
  { name: 'IU', label: 'EDAM Entertainment', songs: ['Celebrity', 'Love wins all', 'eight'] },
];

export const KoreanAwardsCeremony: React.FC<KoreanAwardsCeremonyProps> = ({ artist, awardShow, onFinish, onUpdateArtist }) => {
  const [currentCategoryIndex, setCurrentCategoryIndex] = useState(0);
  const [stage, setStage] = useState<'intro' | 'nominees' | 'reveal' | 'finished'>('intro');
  const [isEnvelopeOpen, setIsEnvelopeOpen] = useState(false);
  const [ceremonyResults, setCeremonyResults] = useState<KoreanAwardNomination[]>([]);

  const awardHistory = awardShow === 'MAMA' ? (artist.mamaHistory || []) : (artist.goldenDiscHistory || []);

  const currentYearNoms = useMemo(() => {
    const seen = new Set<string>();
    return awardHistory.filter(h => {
      if (h.year !== artist.currentYear || h.isWinner) return false;
      const key = `${h.year}-${h.category}-${h.workTitle}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [awardHistory, artist.currentYear]);

  const activeNom = currentYearNoms[currentCategoryIndex];

  const categoriesNominees = useMemo(() => {
    return currentYearNoms.map((nom, idx) => {
      const nomineesList = [{ title: nom.workTitle, artist: artist.name, isPlayer: true, cover: nom.coverArt }];
      
      for (let i = 0; i < 4; i++) {
        const comp = KOREAN_TOP_COMPETITORS[(idx * 2 + i) % KOREAN_TOP_COMPETITORS.length];
        const songTitle = comp.songs[i % comp.songs.length];
        nomineesList.push({
          title: songTitle,
          artist: comp.name,
          isPlayer: false,
          cover: null
        });
      }
      return { category: nom.category, nominees: nomineesList };
    });
  }, [currentYearNoms, artist.name]);

  const currentCategoryData = categoriesNominees[currentCategoryIndex];

  // Calculate winner deterministically based on player's streams and popularity
  const determineWinner = () => {
    if (!activeNom) return false;
    const song = (artist.songs || []).find(s => s.title.toLowerCase() === activeNom.workTitle.toLowerCase());
    const streams = song?.streams || 50000000;
    const followers = artist.stats.followers || 100000;
    
    // Higher win probability if player had huge hits
    const baseChance = streams > 100000000 ? 0.65 : streams > 50000000 ? 0.45 : 0.25;
    const popularityBonus = Math.min(0.2, followers / 10000000);
    const winProbability = Math.min(0.85, baseChance + popularityBonus);

    return Math.random() < winProbability;
  };

  const handleNext = () => {
    if (stage === 'intro') {
      setStage('nominees');
    } else if (stage === 'nominees') {
      setIsEnvelopeOpen(false);
      setStage('reveal');
    } else if (stage === 'reveal') {
      const isWin = determineWinner();
      const updatedNom: KoreanAwardNomination = {
        ...activeNom,
        isWinner: isWin
      };

      const nextResults = [...ceremonyResults, updatedNom];
      setCeremonyResults(nextResults);

      if (currentCategoryIndex < currentYearNoms.length - 1) {
        setCurrentCategoryIndex(prev => prev + 1);
        setStage('nominees');
      } else {
        setStage('finished');
      }
    }
  };

  const awardLogo = awardShow === 'MAMA' ? MAMA_LOGO : GOLDEN_DISC_LOGO;
  const showName = awardShow === 'MAMA' ? 'Mnet Asian Music Awards (MAMA)' : 'Golden Disc Awards (골든디스크어워즈)';

  return (
    <div className="min-h-screen bg-[#070709] text-white flex flex-col items-center justify-center p-6 select-none relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute inset-0 bg-radial from-red-900/15 via-black/90 to-black pointer-events-none" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-red-600/10 blur-[130px] pointer-events-none rounded-full" />

      {/* Main Broadcast Container */}
      <div className="relative z-10 max-w-2xl w-full bg-zinc-950/80 backdrop-blur-2xl border border-red-500/20 rounded-3xl p-8 shadow-2xl text-center space-y-6">
        {/* Header Branding */}
        <div className="flex items-center justify-center gap-3">
          <img 
            src={awardLogo} 
            alt={awardShow} 
            className="h-14 max-w-[200px] object-contain rounded-lg shadow-md border border-white/10"
            referrerPolicy="no-referrer"
          />
        </div>
        <p className="text-xs font-mono font-bold tracking-[0.2em] text-red-400 uppercase">
          Live Telecast • Seoul / Asia World-Expo
        </p>
        <h1 className="text-2xl font-black tracking-tight">{showName}</h1>

        {stage === 'intro' && (
          <div className="py-8 space-y-6">
            <div className="w-24 h-24 mx-auto rounded-full bg-red-950/50 border border-red-500/30 flex items-center justify-center shadow-inner">
              <span className="text-4xl">🏆</span>
            </div>
            <div className="space-y-2">
              <p className="text-lg font-bold text-zinc-200">
                You have received <span className="text-red-400 font-black">{currentYearNoms.length}</span> nominations tonight!
              </p>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">
                Take your seat in the artist section as the grand broadcast begins and the Daesang trophies are presented!
              </p>
            </div>
            <button
              onClick={handleNext}
              className="px-8 py-3.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-sm uppercase tracking-wider rounded-xl shadow-lg shadow-red-600/30 transition-all transform active:scale-95"
            >
              Enter Ceremony Hall
            </button>
          </div>
        )}

        {stage === 'nominees' && currentCategoryData && (
          <div className="py-6 space-y-6">
            <div className="space-y-1">
              <span className="text-[10px] font-mono font-black text-red-400 uppercase tracking-widest bg-red-500/10 px-3 py-1 rounded-full border border-red-500/20">
                Category {currentCategoryIndex + 1} of {currentYearNoms.length}
              </span>
              <h2 className="text-xl font-black text-white mt-2">{currentCategoryData.category}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {currentCategoryData.nominees.map((nom, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl border flex items-center gap-3 ${
                    nom.isPlayer
                      ? 'bg-red-950/30 border-red-500/50 shadow-lg shadow-red-500/10'
                      : 'bg-white/[0.02] border-white/5'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center font-black text-sm text-zinc-400 shrink-0 overflow-hidden">
                    {nom.cover ? (
                      <img src={nom.cover} alt={nom.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span>🎵</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-bold truncate ${nom.isPlayer ? 'text-red-300 font-black' : 'text-zinc-200'}`}>
                      {nom.title}
                    </p>
                    <p className="text-[10px] text-zinc-400 truncate uppercase tracking-wider">{nom.artist}</p>
                  </div>
                  {nom.isPlayer && (
                    <span className="text-[9px] font-black uppercase tracking-wider bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full border border-red-500/30">
                      YOU
                    </span>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={handleNext}
              className="px-8 py-3 bg-white text-black hover:bg-zinc-200 font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md transform active:scale-95"
            >
              Open the Golden Envelope
            </button>
          </div>
        )}

        {stage === 'reveal' && (
          <div className="py-6 space-y-6">
            <span className="text-[10px] font-mono font-black text-red-400 uppercase tracking-widest">
              Presenting Award: {activeNom.category}
            </span>
            
            <div className="p-8 rounded-3xl bg-black/60 border border-red-500/30 space-y-4">
              <div className="text-5xl animate-bounce">✉️</div>
              <p className="text-xs text-zinc-400 font-mono tracking-widest uppercase">
                "And the winner is..."
              </p>
              <button
                onClick={handleNext}
                className="px-8 py-3.5 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-black text-sm uppercase tracking-wider rounded-xl shadow-xl transition-all transform active:scale-95"
              >
                Reveal Winner
              </button>
            </div>
          </div>
        )}

        {stage === 'finished' && (
          <div className="py-6 space-y-6">
            <div className="w-20 h-20 mx-auto rounded-full bg-red-950/60 border border-red-500/40 flex items-center justify-center text-3xl">
              🎉
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black text-white">Ceremony Concluded!</h2>
              <p className="text-sm text-zinc-300">
                You won <span className="text-red-400 font-black text-base">{ceremonyResults.filter(r => r.isWinner).length}</span> out of {currentYearNoms.length} awards!
              </p>
            </div>

            <div className="space-y-2 text-left max-h-60 overflow-y-auto p-2">
              {ceremonyResults.map((res, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/5 text-xs">
                  <div>
                    <p className="font-bold text-white">{res.category}</p>
                    <p className="text-[10px] text-zinc-400">"{res.workTitle}"</p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full font-black uppercase text-[9px] ${
                    res.isWinner ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-zinc-800 text-zinc-500'
                  }`}>
                    {res.isWinner ? '🏆 Winner' : 'Nominee'}
                  </span>
                </div>
              ))}
            </div>

            <button
              onClick={() => onFinish(ceremonyResults)}
              className="px-8 py-3.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all"
            >
              Return to Trophy Room
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
