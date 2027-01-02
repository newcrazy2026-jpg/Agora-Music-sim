import React, { useRef } from 'react';
import { X, Upload, Trash2, RotateCcw, Share2, FileText, Play, Shuffle, Film, Sparkles } from 'lucide-react';
import { loadSafeMediaFile } from '../src/utils/safeMediaUpload';
import {
  AppleMusicReleaseStyle,
  ARTIST_SUBTITLE_STYLES,
  BG_TINT_SWATCHES,
  RELEASE_FONT_PRESETS,
  TITLE_COLOR_SWATCHES,
  buildThemeFromHex,
  CoverTheme,
  isVideoMotionMedia,
} from './AppleMusicReleaseTheme';

interface AppleMusicReleaseEditorProps {
  releaseTitle: string;
  artistName: string;
  coverArt?: string;
  style: AppleMusicReleaseStyle;
  autoTheme: CoverTheme;
  onChangeStyle: (next: AppleMusicReleaseStyle) => void;
  onSave: (finalStyle: AppleMusicReleaseStyle) => void;
  onReset: () => void;
  onClose: () => void;
  onEditNotes: () => void;
  onShare: () => void;
  onPlay: () => void;
  onShuffle: () => void;
}

const AppleMusicReleaseEditor: React.FC<AppleMusicReleaseEditorProps> = ({
  releaseTitle,
  artistName,
  coverArt,
  style,
  autoTheme,
  onChangeStyle,
  onSave,
  onReset,
  onClose,
  onEditNotes,
  onShare,
  onPlay,
  onShuffle,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const motionInputRef = useRef<HTMLInputElement | null>(null);

  const activeFont =
    RELEASE_FONT_PRESETS.find((p) => p.id === (style.fontPreset || 'clean')) ||
    RELEASE_FONT_PRESETS[0];
  const activeSubtitle =
    ARTIST_SUBTITLE_STYLES.find((p) => p.id === (style.artistSubtitleStyle || 'clean')) ||
    ARTIST_SUBTITLE_STYLES[0];
  const previewTheme = style.bgTint ? buildThemeFromHex(style.bgTint) : autoTheme;
  const titleScale = style.titleScale ?? 1;
  const titleOffsetY = style.titleOffsetY ?? 0;
  const logoScale = style.logoScale ?? 1;
  const hasCustomLetterSpacing = typeof style.letterSpacing === 'number';
  const letterSpacingValue = hasCustomLetterSpacing ? style.letterSpacing! : 0;
  const textShadowEnabled = Boolean(style.textShadow);
  const motionEnabled = Boolean(style.motionEnabled);
  const motionIsVideo = isVideoMotionMedia(style.motionMediaUrl, style.motionMediaType);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const result = await loadSafeMediaFile(file, { allowVideo: false, maxDim: 800, quality: 0.85 });
      if (result) {
        onChangeStyle({ ...style, logoUrl: result.url });
      }
    } catch {
      // Ignore upload errors without crashing
    }
  };

  const handleUploadMotion = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const result = await loadSafeMediaFile(file, { allowVideo: true, maxDim: 1000, quality: 0.82 });
      if (result) {
        onChangeStyle({
          ...style,
          motionMediaUrl: result.url,
          motionMediaType: result.isVideo ? 'video' : 'image',
          motionEnabled: true,
        });
      }
    } catch {
      // Ignore upload errors without crashing
    }
  };

  const previewTitleShadow = textShadowEnabled
    ? '0 2px 16px rgba(0,0,0,0.88), 0 0 26px rgba(0,0,0,0.6), 0 0 10px rgba(255,255,255,0.22)'
    : undefined;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] max-h-[86vh] bg-[#161619]/95 backdrop-blur-2xl border border-white/15 rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col shadow-2xl animate-in slide-in-from-bottom-6 duration-250"
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-white/10 shrink-0">
          <div>
            <h3 className="text-[16px] font-bold text-white tracking-tight">Customize Release</h3>
            <p className="text-[11px] text-zinc-400 truncate max-w-[260px]">{releaseTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto custom-scroll px-5 py-4 space-y-5">
          {/* Quick Actions */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'Play', icon: Play, action: () => { onPlay(); onClose(); } },
              { label: 'Shuffle', icon: Shuffle, action: () => { onShuffle(); onClose(); } },
              { label: 'Notes', icon: FileText, action: () => { onClose(); onEditNotes(); } },
              { label: 'Share', icon: Share2, action: () => { onShare(); onClose(); } },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white active:scale-95 transition-all"
              >
                <item.icon size={16} />
                <span className="text-[10px] font-semibold text-zinc-200">{item.label}</span>
              </button>
            ))}
          </div>

          {/* Live Preview Banner */}
          <div
            className="relative rounded-2xl border border-white/15 px-4 py-6 flex flex-col items-center justify-center text-center min-h-[144px] overflow-hidden transition-colors duration-200"
            style={{
              background: `linear-gradient(180deg, ${previewTheme.bg} 0%, ${previewTheme.bgDeep} 100%)`,
            }}
          >
            {(style.motionMediaUrl || coverArt) && (
              <div className="absolute inset-0 pointer-events-none opacity-45">
                {motionIsVideo && style.motionMediaUrl ? (
                  <video
                    src={style.motionMediaUrl}
                    autoPlay
                    loop
                    muted
                    playsInline
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <img
                    src={style.motionMediaUrl || coverArt}
                    alt=""
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover object-top ${motionEnabled ? 'am-motion-zoom' : ''}`}
                  />
                )}
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(180deg, rgba(0,0,0,0.12) 0%, ${previewTheme.bg}bb 65%, ${previewTheme.bgDeep}f0 100%)`,
                  }}
                />
              </div>
            )}

            <div
              className="relative z-10 flex flex-col items-center transition-transform duration-150"
              style={{ transform: `translateY(${Math.round(titleOffsetY * 0.45)}px)` }}
            >
              {style.logoUrl ? (
                <img
                  src={style.logoUrl}
                  alt={releaseTitle}
                  className="max-w-[82%] object-contain"
                  style={{
                    maxHeight: `${Math.round(52 * logoScale)}px`,
                    filter: textShadowEnabled ? 'drop-shadow(0 4px 14px rgba(0,0,0,0.85))' : undefined,
                  }}
                />
              ) : (
                <span
                  className="block max-w-full break-words"
                  style={{
                    fontFamily: activeFont.fontFamily,
                    fontWeight: activeFont.fontWeight,
                    letterSpacing: hasCustomLetterSpacing ? `${letterSpacingValue}em` : activeFont.letterSpacing,
                    textTransform: activeFont.textTransform,
                    color: style.titleColor || '#ffffff',
                    fontSize: `${Math.round(activeFont.baseSizePx * 0.78 * titleScale)}px`,
                    lineHeight: activeFont.lineHeight,
                    textShadow: previewTitleShadow,
                  }}
                >
                  {releaseTitle}
                </span>
              )}
              <span
                className="mt-1.5 block opacity-90"
                style={{
                  fontFamily: activeSubtitle.fontFamily,
                  fontWeight: activeSubtitle.fontWeight,
                  letterSpacing: activeSubtitle.letterSpacing,
                  textTransform: activeSubtitle.textTransform,
                  fontStyle: activeSubtitle.fontStyle,
                  color: style.titleColor && style.titleColor !== '#ffffff' ? style.titleColor : previewTheme.textMuted,
                  fontSize: `${Math.max(10, Math.round(activeSubtitle.fontSizePx * 0.85))}px`,
                  textShadow: textShadowEnabled ? '0 1px 10px rgba(0,0,0,0.8)' : undefined,
                }}
              >
                {artistName}
              </span>
            </div>
          </div>

          {/* Title Font Picker */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Title Font</p>
            <div className="grid grid-cols-2 gap-2">
              {RELEASE_FONT_PRESETS.map((preset) => {
                const isActive = (style.fontPreset || 'clean') === preset.id && !style.logoUrl;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeStyle({ ...style, fontPreset: preset.id, logoUrl: null })}
                    className={`rounded-xl px-3 py-2.5 text-left border transition-all active:scale-[0.98] ${
                      isActive
                        ? 'bg-white text-black border-white'
                        : 'bg-white/[0.05] text-white border-white/10 hover:bg-white/[0.1]'
                    }`}
                  >
                    <span
                      className="block truncate leading-tight"
                      style={{
                        fontFamily: preset.fontFamily,
                        fontWeight: preset.fontWeight,
                        letterSpacing: preset.letterSpacing,
                        textTransform: preset.textTransform,
                        fontSize: preset.id === 'script' ? '22px' : '15px',
                      }}
                    >
                      {preset.sample}
                    </span>
                    <span className={`text-[10px] font-semibold mt-0.5 block ${isActive ? 'text-zinc-600' : 'text-zinc-400'}`}>
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Artist Subtitle Style */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Artist Name Style</p>
            <div className="grid grid-cols-4 gap-1.5">
              {ARTIST_SUBTITLE_STYLES.map((sub) => {
                const isActive = (style.artistSubtitleStyle || 'clean') === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onChangeStyle({ ...style, artistSubtitleStyle: sub.id })}
                    className={`py-2 px-1 rounded-xl text-[10px] font-bold border transition-all ${
                      isActive
                        ? 'bg-white text-black border-white'
                        : 'bg-white/[0.05] text-zinc-300 border-white/10 hover:bg-white/[0.1]'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sliders Group: Title Size, Position, Letter Spacing, Logo Size */}
          <div className="space-y-4 rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
            {/* Title Size Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Title Size</p>
                <span className="text-[11px] font-semibold text-zinc-300 tabular-nums">
                  {Math.round(titleScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.45}
                step={0.05}
                value={titleScale}
                onChange={(e) => onChangeStyle({ ...style, titleScale: parseFloat(e.target.value) })}
                className="w-full accent-[#fa243c] cursor-pointer"
              />
            </div>

            {/* Title Position (Up / Down) Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Title Position</p>
                <span className="text-[11px] font-semibold text-zinc-300 tabular-nums">
                  {titleOffsetY > 0 ? `+${titleOffsetY}` : titleOffsetY}px
                </span>
              </div>
              <input
                type="range"
                min={-48}
                max={32}
                step={2}
                value={titleOffsetY}
                onChange={(e) => onChangeStyle({ ...style, titleOffsetY: parseInt(e.target.value, 10) })}
                className="w-full accent-[#fa243c] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-zinc-500 font-medium">
                <span>Higher</span>
                <span>Lower</span>
              </div>
            </div>

            {/* Letter Spacing Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Letter Spacing</p>
                <div className="flex items-center gap-2">
                  {hasCustomLetterSpacing && (
                    <button
                      type="button"
                      onClick={() => onChangeStyle({ ...style, letterSpacing: undefined })}
                      className="text-[10px] font-semibold text-zinc-400 hover:text-white underline"
                    >
                      Auto
                    </button>
                  )}
                  <span className="text-[11px] font-semibold text-zinc-300 tabular-nums">
                    {hasCustomLetterSpacing ? `${letterSpacingValue.toFixed(2)}em` : 'Auto'}
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={-0.06}
                max={0.30}
                step={0.01}
                value={hasCustomLetterSpacing ? letterSpacingValue : 0}
                onChange={(e) => onChangeStyle({ ...style, letterSpacing: parseFloat(e.target.value) })}
                className="w-full accent-[#fa243c] cursor-pointer"
              />
            </div>

            {/* Logo Size Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Logo Size</p>
                <span className="text-[11px] font-semibold text-zinc-300 tabular-nums">
                  {Math.round(logoScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.7}
                step={0.05}
                value={logoScale}
                onChange={(e) => onChangeStyle({ ...style, logoScale: parseFloat(e.target.value) })}
                className="w-full accent-[#fa243c] cursor-pointer"
              />
            </div>

            {/* Text Shadow / Glow Toggle */}
            <button
              type="button"
              onClick={() => onChangeStyle({ ...style, textShadow: !textShadowEnabled })}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all ${
                textShadowEnabled
                  ? 'bg-white/[0.14] border-white/30 text-white'
                  : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.08]'
              }`}
            >
              <span className="flex items-center gap-2 text-xs font-semibold">
                <Sparkles size={14} className={textShadowEnabled ? 'text-[#fa243c]' : 'text-zinc-400'} />
                Text Shadow / Glow
              </span>
              <span
                className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                  textShadowEnabled ? 'bg-[#fa243c] justify-end' : 'bg-white/15 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>
          </div>

          {/* Live Motion / Animated Cover */}
          <div className="space-y-2.5 rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Film size={13} className="text-[#fa243c]" /> Live Motion Cover
              </p>
              <button
                type="button"
                onClick={() => onChangeStyle({ ...style, motionEnabled: !motionEnabled })}
                aria-label="Toggle slow-zoom motion"
                className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                  motionEnabled ? 'bg-[#fa243c] justify-end' : 'bg-white/15 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>
            <p className="text-[11px] text-zinc-400 leading-snug">
              Toggle subtle slow-zoom motion on the hero art &amp; Now Playing screen, or upload a looping GIF/video.
            </p>
            <input
              ref={motionInputRef}
              type="file"
              accept="image/gif,image/webp,image/*,video/mp4,video/webm,video/quicktime"
              onChange={handleUploadMotion}
              className="hidden"
            />
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => motionInputRef.current?.click()}
                className="flex-1 py-2.5 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2"
              >
                <Upload size={14} />
                <span>{style.motionMediaUrl ? 'Replace GIF / Video' : 'Upload GIF / Video'}</span>
              </button>
              {style.motionMediaUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeStyle({ ...style, motionMediaUrl: null, motionMediaType: null })
                  }
                  className="py-2.5 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 text-xs font-semibold text-red-300 flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>

          {/* Title Color Swatches */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Title Color</p>
            <div className="flex items-center gap-2.5 flex-wrap">
              {TITLE_COLOR_SWATCHES.map((swatch) => {
                const isActive = (style.titleColor || '#ffffff').toLowerCase() === swatch.value.toLowerCase();
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => onChangeStyle({ ...style, titleColor: swatch.value })}
                    title={swatch.label}
                    className={`w-8 h-8 rounded-full transition-transform active:scale-90 ${
                      isActive ? 'ring-2 ring-white ring-offset-2 ring-offset-[#161619] scale-105' : 'border border-white/20'
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  />
                );
              })}
            </div>
          </div>

          {/* Background Tint Swatches */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Backdrop Tint</p>
            <div className="flex items-center gap-2 flex-wrap">
              {BG_TINT_SWATCHES.map((swatch) => {
                const isActive = (style.bgTint || '') === swatch.value;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => onChangeStyle({ ...style, bgTint: swatch.value || undefined })}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border flex items-center gap-1.5 transition-all ${
                      isActive
                        ? 'bg-white text-black border-white'
                        : 'bg-white/[0.05] text-zinc-200 border-white/10 hover:bg-white/[0.1]'
                    }`}
                  >
                    {swatch.value && (
                      <span
                        className="w-3 h-3 rounded-full border border-white/30"
                        style={{ backgroundColor: swatch.value }}
                      />
                    )}
                    <span>{swatch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Custom Title Logo Upload */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Custom Title Logo (Optional)</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadLogo}
              className="hidden"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 py-2.5 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2"
              >
                <Upload size={14} />
                <span>{style.logoUrl ? 'Replace Logo Image' : 'Upload Logo Image'}</span>
              </button>
              {style.logoUrl && (
                <button
                  type="button"
                  onClick={() => onChangeStyle({ ...style, logoUrl: null })}
                  className="py-2.5 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 text-xs font-semibold text-red-300 flex items-center gap-1.5"
                >
                  <Trash2 size={14} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer Save & Reset */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#121214] flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-bold text-zinc-200 flex items-center gap-1.5"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => onSave(style)}
            className="flex-1 py-2.5 rounded-full bg-[#fa243c] hover:bg-[#ff334b] text-xs font-bold text-white shadow-lg active:scale-[0.98] transition-all"
          >
            Save Look
          </button>
        </div>
      </div>
    </div>
  );
};

export default AppleMusicReleaseEditor;
