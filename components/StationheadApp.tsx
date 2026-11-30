
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ArtistProfile, Song, ActiveBoost, Tweet } from '../types';
import { Icons } from '../constants';

interface StationheadAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

const FAN_NAMES = ["StarGazer", "MusicLover99", "AgoraFanatic", "PopQueen", "ChartWatcher", "VinylCollector", "BeatDrop", "SoundCloudKing", "MelodyMaker", "HypeBeast_2025"];
const FAN_MESSAGES = [
  "THIS SONG IS LITERALLY ON REPEAT! 🔥",
  "We are going to #1 for sure!!",
  "I'm streaming from 3 different devices right now!",
  "THE BRIDGE GOES SO HARD",
  "Agora Records never misses with this artist.",
  "Can we talk about the production on this??",
  "LOVE FROM LONDON! 🇬🇧",
  "Everyone keep the station open, we need that platinum cert!",
  "Is there a music video coming??",
  "I've been a fan since day one, seeing this growth is insane.",
  "STREAM STREAM STREAM! 💿💿💿",
  "This is the song of the summer clearly.",
  "The vocals... I'm ascending.",
  "YESSSS GO OFF!",
  "Reporting for duty! Stationhead army rise up!"
];

const StationheadApp: React.FC<StationheadAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [isLive, setIsLive] = useState(false);
  const [selectedSongId, setSelectedSongId] = useState('');
  const [listeners, setListeners] = useState(0);
  const [peakListeners, setPeakListeners] = useState(0);
  const [chat, setChat] = useState<{id: number, user: string, msg: string}[]>([]);
  const [hype, setHype] = useState(50);
  const [sessionDuration, setSessionDuration] = useState(0);
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  // Fixed: Change type to any to avoid NodeJS namespace error in browser
  const timerRef = useRef<any>(null);

  const releasedSongs = (artist.songs || []).filter(s => s.status === 'Released');

  // Logic to determine potential listeners based on popularity
  const maxPotentialListeners = useMemo(() => {
    return Math.floor((artist.stats.followers * 0.02) + (artist.stats.monthlyListeners * 0.005));
  }, [artist.stats]);

  const handleGoLive = () => {
    if (!selectedSongId) return;
    setIsLive(true);
    setListeners(Math.floor(maxPotentialListeners * 0.1));
    setChat([{ id: Date.now(), user: 'Stationhead', msg: 'BROADCAST STARTED. CONNECTING TO GLOBAL FANBASE...' }]);
  };

  const handleEndStream = () => {
    setIsLive(false);
    
    // Apply a persistent boost based on the success of the stream
    const boostPower = 1 + (listeners / 100000); // e.g., 10k listeners = 1.1x boost
    const newBoost: ActiveBoost = {
      id: `stationhead-boost-${Date.now()}`,
      multiplier: Math.min(1.25, boostPower),
      daysLeft: 2,
      songId: selectedSongId
    };

    onUpdateArtist({
      ...artist,
      activeBoosts: [...(artist.activeBoosts || []), newBoost],
      stats: {
        ...artist.stats,
        followers: artist.stats.followers + Math.floor(peakListeners * 0.05)
      }
    });

    if (timerRef.current) clearInterval(timerRef.current);
    onBack();
  };

  useEffect(() => {
    if (isLive) {
      timerRef.current = setInterval(() => {
        setSessionDuration(prev => prev + 1);
        
        // Listener fluctuation
        setListeners(prev => {
          const target = maxPotentialListeners * (hype / 100);
          const diff = target - prev;
          const newVal = prev + (diff * 0.1) + (Math.random() * 20 - 10);
          const final = Math.max(10, Math.floor(newVal));
          if (final > peakListeners) setPeakListeners(final);
          return final;
        });

        // Chat simulation
        if (Math.random() > 0.4) {
          const newMsg = {
            id: Date.now(),
            user: FAN_NAMES[Math.floor(Math.random() * FAN_NAMES.length)],
            msg: FAN_MESSAGES[Math.floor(Math.random() * FAN_MESSAGES.length)]
          };
          setChat(prev => [...prev.slice(-20), newMsg]);
        }

        // Hype decay
        setHype(prev => Math.max(10, prev - 0.5));
      }, 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isLive, maxPotentialListeners, hype, peakListeners]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  if (!isLive) {
    return (
      <div className="h-full w-full bg-[#080111] text-white flex justify-center overflow-hidden animate-in fade-in duration-500">
        <div className="h-full w-full max-w-[430px] mx-auto bg-[#080111] border-x border-white/10 shadow-2xl flex flex-col justify-center p-5 overflow-y-auto custom-scroll">
          <div className="w-full glass-card rounded-3xl p-6 space-y-6 border-indigo-500/20 shadow-[0_30px_70px_rgba(49,10,100,0.45)]">
            <div className="text-center space-y-2.5">
              <div className="w-16 h-16 bg-gradient-to-tr from-indigo-600 to-pink-500 rounded-2xl mx-auto flex items-center justify-center shadow-xl rotate-3">
                <Icons.Headphones />
              </div>
              <h1 className="text-4xl font-black italic tracking-tighter uppercase">Station<span className="text-indigo-400">Head</span></h1>
              <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.28em]">Live Stream • Global Listening Party</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Select a single to spin</label>
                <select 
                  value={selectedSongId} 
                  onChange={e => setSelectedSongId(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 font-black text-sm appearance-none cursor-pointer outline-none focus:border-indigo-500 transition-all"
                >
                  <option value="" disabled className="bg-black text-white">CHOOSE YOUR WORK...</option>
                  {releasedSongs.map(s => (
                    <option key={s.id} value={s.id} className="bg-black text-white">{s.title.toUpperCase()}</option>
                  ))}
                </select>
              </div>

              <div className="bg-indigo-500/5 border border-indigo-500/20 p-4 rounded-2xl space-y-2">
                <div className="flex justify-between items-center text-[10px] font-black text-indigo-400 uppercase tracking-widest">
                  <span>Potential Army</span>
                  <span>{maxPotentialListeners.toLocaleString()} Members</span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed italic">"Hosting a live session increases your daily stream multiplier and attracts new followers through the community discovery feed."</p>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button onClick={onBack} className="flex-1 h-12 rounded-xl border border-white/10 font-black uppercase text-[11px] tracking-widest hover:bg-white/5 transition-all">Cancel</button>
                <button 
                  onClick={handleGoLive} 
                  disabled={!selectedSongId}
                  className="flex-[2] h-12 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-20 text-white rounded-xl font-black uppercase text-[11px] tracking-[0.2em] shadow-xl transition-all active:scale-95"
                >
                  START BROADCAST
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeSong = releasedSongs.find(s => s.id === selectedSongId);

  return (
    <div className="h-full w-full bg-[#05000a] text-white flex justify-center overflow-hidden font-sans select-none animate-in zoom-in-95 duration-500">
      <div className="h-full w-full max-w-[430px] mx-auto bg-[#05000a] border-x border-white/10 shadow-2xl flex flex-col relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(79,70,229,0.12),transparent)] pointer-events-none" />

        {/* Compact Mobile Top Data Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 z-10 shrink-0 bg-black/50 backdrop-blur-md">
          <div className="flex items-center gap-5">
            <div>
              <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Listeners</p>
              <p className="text-xl font-black italic tracking-tighter tabular-nums text-white leading-tight">
                {listeners.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Peak</p>
              <p className="text-xl font-black italic tracking-tighter tabular-nums text-zinc-500 leading-tight">
                {peakListeners.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-2.5 py-1 rounded-full border border-white/10 bg-white/5 flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,1)]" />
              <span className="text-[9px] font-black uppercase tracking-wider">Live</span>
            </div>
            <button 
              onClick={handleEndStream}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 rounded-xl font-black uppercase tracking-wider text-[10px] shadow-lg active:scale-95 transition-all"
            >
              End
            </button>
          </div>
        </div>

        {/* Compact Mobile Hype Visualizer + Song Info */}
        <div className="flex flex-col items-center justify-center py-4 px-4 relative z-10 shrink-0">
          <div className="relative group">
            <svg className="w-44 h-44 -rotate-90" viewBox="0 0 200 200">
              <circle 
                cx="100" cy="100" r="88" 
                fill="transparent" 
                stroke="rgba(255,255,255,0.06)" 
                strokeWidth="4" 
              />
              <circle 
                cx="100" cy="100" r="88" 
                fill="transparent" 
                stroke="url(#hypeGradient)" 
                strokeWidth="7" 
                strokeDasharray={552.9} 
                strokeDashoffset={552.9 * (1 - hype / 100)} 
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
              <defs>
                <linearGradient id="hypeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
              </defs>
            </svg>

            {/* Vinyl Core */}
            <div className="absolute inset-0 flex items-center justify-center p-7">
              <div className={`w-full h-full rounded-full border-4 border-zinc-900 shadow-[0_0_40px_rgba(79,70,229,0.3)] overflow-hidden relative ${isLive ? 'animate-[spin_4s_linear_infinite]' : ''}`}>
                {activeSong?.coverArt ? (
                  <img src={activeSong.coverArt} className="w-full h-full object-cover grayscale opacity-60" />
                ) : (
                  <div className="w-full h-full bg-zinc-800" />
                )}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-black border-2 border-zinc-800 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                  </div>
                </div>
              </div>
            </div>

            {/* Hype Tag */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-indigo-400">Hype</p>
              <p className="text-3xl font-black italic tracking-tighter text-white drop-shadow-2xl">{Math.floor(hype)}%</p>
            </div>
          </div>

          <div className="mt-2.5 text-center space-y-0.5 max-w-full">
            <h3 className="text-lg font-black uppercase italic tracking-tight truncate px-2">{activeSong?.title}</h3>
            <p className="text-zinc-500 font-bold uppercase tracking-[0.2em] text-[10px] truncate">Now Spinning • {artist.name}</p>
          </div>

          {/* Compact Progress Bar */}
          <div className="w-full mt-3 space-y-1">
            <div className="flex justify-between items-center text-[9px] font-black text-zinc-500 uppercase tracking-widest">
              <span>Session Runtime</span>
              <span className="text-white tabular-nums">{Math.floor(sessionDuration / 60)}m {sessionDuration % 60}s</span>
            </div>
            <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-600 animate-pulse" style={{ width: `${Math.min(100, (sessionDuration / 300) * 100)}%` }} />
            </div>
          </div>
        </div>

        {/* Live Community Chat */}
        <div className="flex-1 min-h-0 border-t border-white/10 flex flex-col bg-black/50 backdrop-blur-xl z-10">
          <div className="px-4 py-2.5 border-b border-white/5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse shadow-[0_0_8px_rgba(220,38,38,1)]" />
              <h2 className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-400">Live Community</h2>
            </div>
            <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">{chat.length} MESSAGES</span>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 custom-scroll">
            {chat.map((m) => (
              <div key={m.id} className="animate-in slide-in-from-left-2 duration-300">
                <span className="font-black text-indigo-400 text-[11px] uppercase mr-1.5">{m.user}:</span>
                <span className="text-xs font-medium text-zinc-300 leading-snug">{m.msg}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <div className="p-3 border-t border-white/10 bg-black/40 shrink-0">
            <div className="flex gap-2">
              <button onClick={() => setHype(prev => Math.min(100, prev + 15))} className="flex-1 py-3 bg-indigo-600 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-lg active:scale-95">INTERACT</button>
              <button onClick={() => setHype(prev => Math.min(100, prev + 30))} className="flex-1 py-3 bg-pink-600 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-pink-500 transition-all shadow-lg active:scale-95">GIVEAWAY</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StationheadApp;
