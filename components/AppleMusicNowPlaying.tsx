import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  BookOpen,
  Heart,
  Shuffle,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Repeat,
  Volume1,
  Volume2,
  ListMusic,
  MoreHorizontal,
  Cast,
} from 'lucide-react';
import { Song } from '../types';
import { POP_BASE_AVATAR } from '../constants';
import {
  CoverTheme,
  extractCoverTheme,
  formatClock,
  getFallbackTheme,
  isVideoMotionMedia,
  parseDurationSeconds,
} from './AppleMusicReleaseTheme';

interface AppleMusicNowPlayingProps {
  song: Song;
  artistName: string;
  isPlaying: boolean;
  isLiked: boolean;
  isShuffle: boolean;
  onTogglePlay: () => void;
  onToggleLike: () => void;
  onToggleShuffle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onOpenNotes: () => void;
  onOpenMore: () => void;
  motionEnabled?: boolean;
  motionMediaUrl?: string | null;
  motionMediaType?: 'image' | 'video' | null;
}

const AppleMusicNowPlaying: React.FC<AppleMusicNowPlayingProps> = ({
  song,
  artistName,
  isPlaying,
  isLiked,
  isShuffle,
  onTogglePlay,
  onToggleLike,
  onToggleShuffle,
  onPrev,
  onNext,
  onClose,
  onOpenNotes,
  onOpenMore,
  motionEnabled,
  motionMediaUrl,
  motionMediaType,
}) => {
  const totalSeconds = parseDurationSeconds(song.duration);
  const [elapsed, setElapsed] = useState<number>(Math.floor(totalSeconds * 0.32));
  const [volume, setVolume] = useState<number>(72);
  const [isRepeat, setIsRepeat] = useState<boolean>(false);
  const [theme, setTheme] = useState<CoverTheme>(() => getFallbackTheme(song.title));

  useEffect(() => {
    setElapsed(0);
    let active = true;
    const cover = song.coverArt || song.originalCoverArt;
    extractCoverTheme(cover, song.title).then((t) => {
      if (active) setTheme(t);
    });
    return () => {
      active = false;
    };
  }, [song.id, song.coverArt, song.originalCoverArt, song.title]);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= totalSeconds) {
          return isRepeat ? 0 : totalSeconds;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, totalSeconds, isRepeat]);

  const progressPct = totalSeconds > 0 ? Math.min(100, (elapsed / totalSeconds) * 100) : 0;
  const coverUrl = motionMediaUrl || song.coverArt || song.originalCoverArt || POP_BASE_AVATAR;
  const isVideo = isVideoMotionMedia(motionMediaUrl, motionMediaType);

  return (
    <div
      className="fixed inset-0 z-[65] flex justify-center animate-in slide-in-from-bottom-8 fade-in duration-300"
      style={{
        background: `linear-gradient(180deg, ${theme.bg} 0%, ${theme.bg} 55%, ${theme.bgDeep} 100%)`,
      }}
    >
      <div className="relative w-full max-w-[430px] h-full flex flex-col justify-between overflow-hidden shadow-2xl">
        {/* Full-Bleed Top Artwork Bleeding into Gradient */}
        <div className="absolute inset-x-0 top-0 h-[62%] pointer-events-none overflow-hidden">
          {isVideo && motionMediaUrl ? (
            <video
              src={motionMediaUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <img
              src={coverUrl}
              alt={song.title}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover object-top ${motionEnabled ? 'am-motion-zoom' : ''}`}
            />
          )}
          {/* Smooth Multi-Stop Fade into Dominant Color */}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 52%, ${theme.bg}d9 84%, ${theme.bg} 100%)`,
            }}
          />
        </div>

        {/* Top Dismiss Handle */}
        <div className="relative z-10 pt-3 px-4 flex items-center justify-center">
          <button
            type="button"
            onClick={onClose}
            aria-label="Minimize Player"
            className="w-10 h-6 flex items-center justify-center text-white/80 hover:text-white active:scale-90 transition-transform"
          >
            <ChevronDown size={22} className="drop-shadow" />
          </button>
        </div>

        {/* Bottom Controls Stack */}
        <div className="relative z-10 mt-auto px-6 pb-8 pt-6 space-y-6">
          {/* Song Title, Artist, Book & Heart */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[22px] font-bold text-white tracking-[-0.02em] leading-tight truncate drop-shadow-sm">
                {song.title}
              </h2>
              <p className="text-[15px] font-medium text-white/75 truncate mt-0.5">
                {artistName}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenNotes}
                aria-label="Release Notes"
                className="p-1.5 text-white/85 hover:text-white active:scale-90 transition-transform"
              >
                <BookOpen size={21} strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={onToggleLike}
                aria-label={isLiked ? 'Unlike' : 'Like'}
                className="p-1.5 active:scale-90 transition-transform"
              >
                <Heart
                  size={22}
                  strokeWidth={2}
                  fill={isLiked ? '#ffffff' : 'none'}
                  className={isLiked ? 'text-white' : 'text-white/85 hover:text-white'}
                />
              </button>
            </div>
          </div>

          {/* Scrub Bar */}
          <div className="space-y-1.5">
            <div className="relative h-5 flex items-center">
              <div className="w-full h-[3px] rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-white rounded-full transition-all duration-150"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={totalSeconds}
                value={elapsed}
                onChange={(e) => setElapsed(Number(e.target.value))}
                aria-label="Seek"
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
              />
              <div
                className="absolute w-3 h-3 rounded-full bg-white shadow pointer-events-none -ml-1.5"
                style={{ left: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[12px] font-medium text-white/70 tabular-nums">
              <span>{formatClock(elapsed)}</span>
              <span>-{formatClock(Math.max(0, totalSeconds - elapsed))}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Shuffle"
              className={`p-2 transition-colors active:scale-90 ${
                isShuffle ? 'text-white' : 'text-white/55 hover:text-white'
              }`}
            >
              <Shuffle size={20} strokeWidth={2.2} />
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous"
              className="p-2 text-white active:scale-90 transition-transform"
            >
              <SkipBack size={26} fill="currentColor" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-[74px] h-[74px] rounded-full flex items-center justify-center text-white active:scale-92 transition-transform backdrop-blur-xl border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.3),0_10px_28px_rgba(0,0,0,0.3)]"
              style={{ backgroundColor: theme.accentSoft }}
            >
              {isPlaying ? (
                <Pause size={28} fill="currentColor" />
              ) : (
                <Play size={28} fill="currentColor" className="ml-1" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next"
              className="p-2 text-white active:scale-90 transition-transform"
            >
              <SkipForward size={26} fill="currentColor" />
            </button>

            <button
              type="button"
              onClick={() => setIsRepeat((r) => !r)}
              aria-label="Repeat"
              className={`p-2 transition-colors active:scale-90 ${
                isRepeat ? 'text-white' : 'text-white/55 hover:text-white'
              }`}
            >
              <Repeat size={20} strokeWidth={2.2} />
            </button>
          </div>

          {/* Bottom Volume & Utility Bar */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="Output"
              className="text-white/70 hover:text-white p-1 shrink-0"
            >
              <Cast size={18} />
            </button>

            <div className="flex-1 flex items-center gap-2">
              <Volume1 size={15} className="text-white/75 shrink-0" />
              <div className="relative flex-1 h-4 flex items-center">
                <div className="w-full h-[3px] rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full bg-white/90 rounded-full"
                    style={{ width: `${volume}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="absolute inset-0 w-full opacity-0 cursor-pointer"
                />
              </div>
              <Volume2 size={15} className="text-white/75 shrink-0" />
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Queue"
              className="text-white/75 hover:text-white p-1 shrink-0"
            >
              <ListMusic size={19} />
            </button>
            <button
              type="button"
              onClick={onOpenMore}
              aria-label="More Options"
              className="text-white/75 hover:text-white p-1 shrink-0"
            >
              <MoreHorizontal size={19} />
            </button>
          </div>

          {/* Bottom Indicator Line */}
          <div className="flex justify-center pt-1">
            <div className="w-32 h-1 bg-white/30 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppleMusicNowPlaying;
