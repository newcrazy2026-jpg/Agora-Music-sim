
import React, { useState, useRef, useMemo } from 'react';
import { ArtistProfile, TikTokVideo, Song, ActiveBoost } from '../types';
import { Icons, MONTHS } from '../constants';

interface TikTokAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
}

const formatNumber = (num: number) => {
  if (num === undefined || num === null) return '0';
  if (num >= 1000000000) return (num / 1000000000).toFixed(1).replace(/\.0$/, '') + 'B';
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return num.toLocaleString();
};

const isVideoMedia = (src: string | null | undefined): boolean => {
  if (!src || typeof src !== 'string') return false;
  const s = src.toLowerCase().trim();
  if (s.startsWith('data:video/')) return true;
  if (s.startsWith('blob:') && (s.includes('video') || !s.includes('image'))) return true;
  if (s.startsWith('video:')) return true;
  const clean = s.split('?')[0].split('#')[0];
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.ogg') || clean.endsWith('.m4v');
};

const TikTokApp: React.FC<TikTokAppProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [activeTab, setActiveTab] = useState<'Home' | 'Sounds' | 'Upload' | 'Analytics'>('Home');
  const [caption, setCaption] = useState('');
  const [selectedSongId, setSelectedSongId] = useState('');
  const [thumbnail, setThumbnail] = useState<string | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  const handleThumbnailUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setThumbnail(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePostVideo = () => {
    if (!selectedSongId || !thumbnail) return;

    const newVideo: TikTokVideo = {
      id: Math.random().toString(36).substring(2, 11) + Date.now().toString(36),
      songId: selectedSongId,
      memberId: artist.activeMemberPerspectiveId || undefined,
      caption: caption || 'Check out my new music! 🎵 #artist #newmusic',
      thumbnail: thumbnail,
      views: Math.floor(artist.stats.tiktokFollowers * 0.5 + Math.random() * 500),
      likes: Math.floor(artist.stats.tiktokFollowers * 0.1 + Math.random() * 100),
      uploadDate: {
        day: artist.currentDay,
        month: artist.currentMonth,
        year: artist.currentYear
      }
    };

    const gainedTtFollowers = Math.floor(Math.random() * 250 + 150);
    const gainedTotalFollowers = Math.floor(Math.random() * 200 + 100);

    onUpdateArtist({
      ...artist,
      tiktokVideos: [newVideo, ...artist.tiktokVideos],
      stats: {
        ...artist.stats,
        tiktokLikes: artist.stats.tiktokLikes + newVideo.likes,
        tiktokFollowers: (artist.stats.tiktokFollowers || 0) + gainedTtFollowers,
        followers: (artist.stats.followers || 0) + gainedTotalFollowers,
      }
    });

    setCaption('');
    setSelectedSongId('');
    setThumbnail(null);
    setActiveTab('Home');
  };

  const displayedVideos = useMemo(() => {
    const videos = artist.tiktokVideos || [];
    if (artist.activeMemberPerspectiveId) {
      return videos.filter(v => v.memberId === artist.activeMemberPerspectiveId);
    }
    return videos;
  }, [artist.tiktokVideos, artist.activeMemberPerspectiveId]);

  const releasedSongs = (artist.songs || []).filter(s => s.status === 'Released');
  const allRecordedSongs = artist.songs || [];

  return (
    <div className="h-full w-full bg-zinc-950 text-white flex justify-center overflow-hidden animate-in fade-in duration-300 select-none font-sans">
      <div className="flex flex-col h-full w-full max-w-[430px] mx-auto bg-[#000000] border-x border-white/10 shadow-2xl overflow-hidden">
        {/* Mobile Top Bar */}
        <header className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0 bg-[#000000]">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:bg-zinc-200 transition-colors"
            aria-label="Back"
          >
            <Icons.ArrowLeft />
          </button>
          <span className="text-lg font-black tracking-tighter">TikTok</span>
          <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">{activeTab === 'Home' ? 'Profile' : activeTab}</span>
        </header>

        <main className="flex-1 overflow-y-auto custom-scroll bg-[#000000]">
          {activeTab === 'Home' && (
            <div className="p-4 space-y-5">
              <div className="flex flex-col items-center text-center space-y-3 pt-1">
                <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-white/15 shrink-0">
                  {artist.profilePic ? <img src={artist.profilePic} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-zinc-800" />}
                </div>
                <div className="space-y-1">
                  <h1 className="text-lg font-black">@{artist.name.replace(/\s+/g, '').toLowerCase()}</h1>
                  <p className="text-zinc-400 text-xs font-medium italic">Official {artist.name} TikTok Account</p>
                </div>
                <div className="flex gap-8 text-sm">
                  <div className="flex flex-col items-center">
                    <span className="font-bold text-base">{formatNumber(artist.stats.tiktokFollowers)}</span>
                    <span className="text-zinc-400 text-[11px]">Followers</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="font-bold text-base">{formatNumber(artist.stats.tiktokLikes)}</span>
                    <span className="text-zinc-400 text-[11px]">Likes</span>
                  </div>
                </div>
                <button onClick={() => setActiveTab('Upload')} className="bg-[#FE2C55] hover:bg-[#ef294e] text-white px-7 py-2 rounded-md text-xs font-bold transition-colors shadow-lg">
                  Upload Video
                </button>
              </div>

              <div className="border-t border-white/10 pt-3">
                <div className="flex justify-around border-b border-white/10 mb-3">
                  <button className="pb-2.5 border-b-2 border-white text-xs font-bold tracking-tight flex-1 text-center">Videos</button>
                  <button className="pb-2.5 text-zinc-500 text-xs font-bold hover:text-white transition-colors flex-1 text-center">Liked</button>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {displayedVideos.map(video => (
                    <div key={video.id} className="aspect-[9/16] bg-zinc-900 rounded overflow-hidden relative group cursor-pointer border border-white/5">
                      {isVideoMedia(video.thumbnail) ? (
                        <video src={video.thumbnail} className="w-full h-full object-cover" autoPlay loop muted playsInline />
                      ) : (
                        <img src={video.thumbnail || ''} className="w-full h-full object-cover" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                      <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[10px] font-bold">
                        <Icons.Play /> {formatNumber(video.views)}
                      </div>
                    </div>
                  ))}
                  {displayedVideos.length === 0 && (
                    <div className="col-span-full py-12 text-center text-zinc-500 italic text-xs px-4">
                      No videos posted yet. Use the upload tab to share your music.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Upload' && (
            <div className="min-h-full p-4 bg-[#F8F8F8] text-black">
              <div className="bg-white w-full rounded-xl shadow-md flex flex-col overflow-hidden border border-zinc-200">
                <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold">Upload video</h2>
                    <p className="text-zinc-400 text-xs">Post a video to your TikTok profile</p>
                  </div>
                  <Icons.Upload />
                </div>

                <div className="p-4 space-y-5">
                  <div className="flex flex-col items-center justify-center bg-[#F8F8F8] p-4 rounded-xl border border-zinc-100">
                    <div 
                      onClick={() => thumbnailInputRef.current?.click()}
                      className="w-full max-w-[180px] aspect-[9/16] bg-white border-2 border-dashed border-zinc-300 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-[#FE2C55] transition-all overflow-hidden shadow-inner group"
                    >
                      {thumbnail ? (
                        isVideoMedia(thumbnail) ? (
                          <video src={thumbnail} className="w-full h-full object-cover animate-in fade-in" autoPlay loop muted playsInline />
                        ) : (
                          <img src={thumbnail} className="w-full h-full object-cover animate-in fade-in" />
                        )
                      ) : (
                        <div className="flex flex-col items-center text-zinc-400 p-4 text-center">
                          <Icons.Upload />
                          <p className="mt-2 font-bold text-xs text-black">Select video file</p>
                          <p className="text-[10px] mt-1 leading-snug">MP4 or WebM<br/>720x1280+</p>
                          <span className="mt-3 bg-[#FE2C55] text-white px-4 py-1.5 rounded-sm text-xs font-bold shadow">Select file</span>
                        </div>
                      )}
                    </div>
                    <input type="file" ref={thumbnailInputRef} className="hidden" accept="image/*,video/*,video/mp4,video/webm" onChange={handleThumbnailUpload} />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold">Caption</label>
                      <span className="text-[10px] text-zinc-400">{caption.length} / 4000</span>
                    </div>
                    <textarea 
                      value={caption}
                      onChange={e => setCaption(e.target.value)}
                      placeholder="Describe your video #hashtags @mentions"
                      className="w-full h-24 p-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs outline-none focus:border-zinc-400 transition-colors resize-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold">Music (Select Your Sound)</label>
                    <div className="relative">
                      <select 
                        value={selectedSongId}
                        onChange={e => setSelectedSongId(e.target.value)}
                        className="w-full h-11 px-3.5 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-medium outline-none appearance-none focus:border-zinc-400"
                      >
                        <option value="">Search for your track...</option>
                        {allRecordedSongs.map(s => (
                          <option key={s.id} value={s.id}>{s.title} ({s.status})</option>
                        ))}
                      </select>
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none scale-75">
                        <Icons.Music />
                      </div>
                    </div>
                    <p className="text-[10px] text-zinc-400 italic font-medium">Select a sound track for your video post.</p>
                  </div>

                  <div className="pt-2 flex gap-3">
                    <button onClick={() => setActiveTab('Home')} className="flex-1 h-11 border border-zinc-300 rounded-lg font-bold text-xs hover:bg-zinc-50 transition-colors">Discard</button>
                    <button 
                      onClick={handlePostVideo}
                      disabled={!selectedSongId || !thumbnail}
                      className="flex-1 h-11 bg-[#FE2C55] text-white rounded-lg font-bold text-xs hover:bg-[#ef294e] disabled:opacity-30 transition-all shadow-lg"
                    >
                      Post
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Sounds' && (
            <div className="p-4 space-y-4">
              <h2 className="text-xl font-black">Official Sounds</h2>
              <div className="grid grid-cols-1 gap-3">
                {releasedSongs.length > 0 ? releasedSongs.map(song => (
                  <div key={song.id} className="bg-zinc-900 border border-white/5 p-3.5 rounded-xl flex items-center justify-between gap-3 group hover:border-[#FE2C55]/50 transition-all cursor-pointer shadow-lg">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-lg overflow-hidden relative shrink-0 shadow">
                        <img src={song.coverArt || ''} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Icons.Play />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate group-hover:text-[#FE2C55] transition-colors">{song.title}</p>
                        <p className="text-xs text-zinc-500 font-medium truncate">{artist.name}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-black tracking-tight">{formatNumber(Math.floor(song.streams / 450))} uses</p>
                    </div>
                  </div>
                )) : (
                  <div className="py-16 text-center text-zinc-500 italic text-xs">No official sounds available. Release music to see it here!</div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'Analytics' && (
            <div className="p-4 space-y-5 animate-in fade-in slide-in-from-bottom-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-black tracking-tighter">Creator Insights</h2>
                <div className="flex bg-white/5 p-0.5 rounded-lg border border-white/10">
                  {['7d', '28d'].map(period => (
                    <button key={period} className={`px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${period === '7d' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-white'}`}>{period}</button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Followers', val: formatNumber(artist.stats.tiktokFollowers), change: '↑ 12%', color: 'text-emerald-400' },
                  { label: 'Video Views', val: formatNumber(artist.stats.tiktokFollowers * 5.8), change: '↑ 24%', color: 'text-emerald-400' },
                  { label: 'Profile Views', val: formatNumber(artist.stats.followers * 3.1), change: '↓ 4%', color: 'text-rose-400' },
                  { label: 'Total Likes', val: formatNumber(artist.stats.tiktokLikes), change: '↑ 31%', color: 'text-emerald-400' }
                ].map((stat, i) => (
                  <div key={i} className="bg-zinc-900/50 p-4 rounded-2xl border border-white/10 space-y-1.5 shadow-xl">
                    <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">{stat.label}</p>
                    <div className="flex items-end gap-2">
                      <p className="text-2xl font-black tracking-tighter">{stat.val}</p>
                      <span className={`${stat.color} text-[10px] font-black mb-1`}>{stat.change}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <div className="bg-zinc-900/50 p-4 rounded-2xl border border-white/10 space-y-4 shadow-xl">
                  <h3 className="text-sm font-black italic tracking-tighter">GROWTH CURVE</h3>
                  <div className="h-36 flex items-end justify-between gap-1.5 px-1">
                    {Array.from({ length: 14 }).map((_, i) => (
                      <div 
                        key={i} 
                        className="w-full bg-[#FE2C55]/25 hover:bg-[#FE2C55] rounded-t transition-all relative group cursor-pointer"
                        style={{ height: `${25 + Math.random() * 75}%` }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between text-[9px] font-black text-zinc-500 uppercase tracking-[0.15em]">
                    <span>14 Days Ago</span>
                    <span>Live Stats</span>
                  </div>
                </div>

                <div className="bg-zinc-900/50 p-4 rounded-2xl border border-white/10 space-y-5 shadow-xl">
                  <h3 className="text-sm font-black italic tracking-tighter">AUDIENCE</h3>
                  <div className="space-y-4">
                    {[
                      { label: '18-24 yrs', pct: 76, color: 'bg-[#FE2C55]' },
                      { label: '25-34 yrs', pct: 14, color: 'bg-[#25F4EE]' },
                      { label: '35+ yrs', pct: 10, color: 'bg-zinc-500' }
                    ].map((age, i) => (
                      <div key={i} className="space-y-1.5">
                        <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-zinc-400">
                          <span>{age.label}</span>
                          <span className="text-white">{age.pct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full transition-all duration-1000" style={{ width: `${age.pct}%`, backgroundColor: age.color.replace('bg-', '') }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-white/5">
                    <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-3">Top Territories</h4>
                    <div className="space-y-2.5">
                      {[
                        { country: 'USA', pct: '61.4%', flag: '🇺🇸' },
                        { country: 'UK', pct: '14.8%', flag: '🇬🇧' },
                        { country: 'Canada', pct: '9.2%', flag: '🇨🇦' }
                      ].map((c, i) => (
                        <div key={i} className="flex justify-between items-center">
                          <span className="text-xs font-bold flex items-center gap-2">
                            <span className="text-base">{c.flag}</span> {c.country}
                          </span>
                          <span className="text-xs font-black text-zinc-400">{c.pct}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Bottom Mobile Tab Bar */}
        <nav className="border-t border-white/10 bg-[#000000] grid grid-cols-4 px-2 py-2 shrink-0">
          {[
            { id: 'Home', label: 'For You', icon: Icons.Home },
            { id: 'Sounds', label: 'Sounds', icon: Icons.Music },
            { id: 'Upload', label: 'Upload', icon: Icons.Upload },
            { id: 'Analytics', label: 'Analytics', icon: Icons.Headphones },
          ].map(item => (
            <button 
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`flex flex-col items-center justify-center gap-1 py-1 rounded-lg transition-all ${
                activeTab === item.id ? 'text-[#FE2C55]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <div className="scale-90"><item.icon /></div>
              <span className="font-bold text-[10px] leading-none">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
};

export default TikTokApp;
