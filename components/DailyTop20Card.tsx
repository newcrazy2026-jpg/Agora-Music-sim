import React, { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Download, Check, Sparkles, X, Share2 } from 'lucide-react';
import { ArtistProfile, Song } from '../types';
import { MONTHS } from '../constants';

interface DailyTop20CardProps {
  artist: ArtistProfile;
}

interface Top20Row {
  id: string;
  title: string;
  dailyStreams: number;
  change: number;
  pctChange: number;
  totalStreams: number;
}

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

function loadImageForCanvas(src?: string | null, timeoutMs = 3500): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (img: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);

    const img = new Image();
    const isRemoteHttp = /^https?:\/\//i.test(src) && !src.startsWith(window.location.origin);
    if (isRemoteHttp) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => finish(img);
    img.onerror = async () => {
      if (isRemoteHttp) {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const fetchTimer = controller ? window.setTimeout(() => controller.abort(), Math.min(2500, timeoutMs)) : null;
        try {
          const resp = await fetch(src, { mode: 'cors', signal: controller?.signal });
          if (fetchTimer) window.clearTimeout(fetchTimer);
          if (resp.ok) {
            const blob = await resp.blob();
            const objUrl = URL.createObjectURL(blob);
            const fallbackImg = new Image();
            fallbackImg.onload = () => {
              URL.revokeObjectURL(objUrl);
              finish(fallbackImg);
            };
            fallbackImg.onerror = () => {
              URL.revokeObjectURL(objUrl);
              finish(null);
            };
            fallbackImg.src = objUrl;
            return;
          }
        } catch {
          if (fetchTimer) window.clearTimeout(fetchTimer);
          // Ignore CORS fetch failure or abort
        }
      }
      finish(null);
    };
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusTop = false
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = focusTop ? 0 : (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function getSongDailyStats(song: Song): { daily: number; prev: number; change: number; pct: number; total: number } {
  const gains = Array.isArray(song.dailyStreamGains) ? song.dailyStreamGains : [];
  const total = Math.max(0, Math.round(song.streams || 0));
  if (gains.length === 0) {
    return { daily: 0, prev: 0, change: 0, pct: 0, total };
  }
  const latestRaw = gains[gains.length - 1];
  const daily = Math.max(0, Math.round(typeof latestRaw === 'number' && Number.isFinite(latestRaw) ? latestRaw : 0));
  const prevRaw = gains.length >= 2 ? gains[gains.length - 2] : 0;
  const prev = Math.max(0, Math.round(typeof prevRaw === 'number' && Number.isFinite(prevRaw) ? prevRaw : 0));
  const change = daily - prev;
  const pct = prev > 0 ? (change / prev) * 100 : daily > 0 ? 100 : 0;
  return { daily, prev, change, pct, total };
}

function formatSigned(num: number): string {
  const rounded = Math.round(num);
  if (rounded > 0) return `+${rounded.toLocaleString('en-US')}`;
  if (rounded < 0) return `-${Math.abs(rounded).toLocaleString('en-US')}`;
  return '0';
}

function formatPctLabel(pct: number): string {
  const abs = Math.abs(pct).toFixed(2);
  if (pct > 0) return `↑${abs}%`;
  if (pct < 0) return `↓${abs}%`;
  return `0.00%`;
}

export const DailyTop20Card: React.FC<DailyTop20CardProps> = ({ artist }) => {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>('top-20.png');
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const downloadBlobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (downloadBlobUrlRef.current) {
        URL.revokeObjectURL(downloadBlobUrlRef.current);
        downloadBlobUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!previewDataUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewDataUrl(null);
        setModalNotice(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewDataUrl]);

  const handleSlug = useMemo(() => {
    const cleaned = (artist.name || 'artist').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `@${cleaned || 'artist'}`;
  }, [artist.name]);

  const dateInfo = useMemo(() => {
    const monthIdx = Math.min(11, Math.max(0, artist.currentMonth || 0));
    const day = Math.max(1, artist.currentDay || 1);
    const year = artist.currentYear || 2026;
    const monthName = (MONTHS[monthIdx] || 'JANUARY').toUpperCase();
    const d = new Date(year, monthIdx, day);
    const weekday = WEEKDAYS[d.getDay()] || 'SUNDAY';
    return `${monthName} ${day}, ${year} • ${weekday}`;
  }, [artist.currentDay, artist.currentMonth, artist.currentYear]);

  const { rows, catalogDaily, catalogPrev, catalogChange, catalogPct, catalogTotal, portraitUrl, squareCoverUrl } = useMemo(() => {
    const released = (artist.songs || []).filter((s) => s.status === 'Released');
    const enriched = released.map((song) => {
      const stats = getSongDailyStats(song);
      return {
        song,
        ...stats,
      };
    });

    const totalDaily = enriched.reduce((sum, x) => sum + x.daily, 0);
    const totalPrev = enriched.reduce((sum, x) => sum + x.prev, 0);
    const totalChange = totalDaily - totalPrev;
    const totalPct = totalPrev > 0 ? (totalChange / totalPrev) * 100 : totalDaily > 0 ? 100 : 0;
    const totalStreamsAll = enriched.reduce((sum, x) => sum + x.total, 0);

    const sortedTop20: Top20Row[] = enriched
      .sort((a, b) => {
        if (b.daily !== a.daily) return b.daily - a.daily;
        return b.total - a.total;
      })
      .slice(0, 20)
      .map((item) => ({
        id: item.song.id,
        title: item.song.title,
        dailyStreams: item.daily,
        change: item.change,
        pctChange: item.pct,
        totalStreams: item.total,
      }));

    const topSongCover = sortedTop20.length > 0
      ? released.find((s) => s.id === sortedTop20[0].id)?.coverArt
      : null;

    return {
      rows: sortedTop20,
      catalogDaily: totalDaily,
      catalogPrev: totalPrev,
      catalogChange: totalChange,
      catalogPct: totalPct,
      catalogTotal: totalStreamsAll,
      portraitUrl: artist.profilePic || artist.headerPic || topSongCover || null,
      squareCoverUrl: artist.headerPic || topSongCover || artist.profilePic || null,
    };
  }, [artist.songs, artist.profilePic, artist.headerPic]);

  const maxAbsPct = useMemo(() => {
    return Math.max(10, ...rows.map((r) => Math.abs(r.pctChange)));
  }, [rows]);

  const handleDownload = async () => {
    if (downloading || rows.length === 0) return;
    setDownloading(true);
    try {
      const W = 1080;
      const rowH = 54;
      const headerH = 385;
      const tableHeaderH = 44;
      const footerRowH = 58;
      const bottomBarH = 60;
      const H = headerH + tableHeaderH + rows.length * rowH + footerRowH + bottomBarH + 24;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background subtle blush/mint gradient
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#FFFFFF');
      bgGrad.addColorStop(0.5, '#FEFAFC');
      bgGrad.addColorStop(1, '#F7FCF9');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Soft pink radial wash top-left
      const pinkGlow = ctx.createRadialGradient(140, 120, 20, 140, 120, 360);
      pinkGlow.addColorStop(0, 'rgba(255, 196, 224, 0.35)');
      pinkGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = pinkGlow;
      ctx.fillRect(0, 0, 560, 420);

      // Soft mint radial wash top-right
      const mintGlow = ctx.createRadialGradient(930, 140, 20, 930, 140, 340);
      mintGlow.addColorStop(0, 'rgba(180, 245, 220, 0.30)');
      mintGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = mintGlow;
      ctx.fillRect(540, 0, 540, 420);

      // Load images safely (skip any remote image that could taint the canvas)
      const [rawPortraitImg, rawSquareImg] = await Promise.all([
        loadImageForCanvas(portraitUrl),
        loadImageForCanvas(squareCoverUrl),
      ]);
      const testCanvasSafe = (img: HTMLImageElement | null): HTMLImageElement | null => {
        if (!img) return null;
        try {
          const probe = document.createElement('canvas');
          probe.width = 2;
          probe.height = 2;
          const pCtx = probe.getContext('2d');
          if (!pCtx) return null;
          pCtx.drawImage(img, 0, 0, 2, 2);
          probe.toDataURL('image/png');
          return img;
        } catch {
          return null;
        }
      };
      const portraitImg = testCanvasSafe(rawPortraitImg);
      const squareImg = testCanvasSafe(rawSquareImg);

      // Portrait card left
      const pX = 36;
      const pY = 34;
      const pW = 248;
      const pH = 318;
      ctx.save();
      drawRoundedRectPath(ctx, pX, pY, pW, pH, 24);
      ctx.clip();
      ctx.fillStyle = '#E8DCE6';
      ctx.fillRect(pX, pY, pW, pH);
      if (portraitImg) {
        drawCoverImage(ctx, portraitImg, pX, pY, pW, pH, true);
      } else {
        ctx.fillStyle = '#9D4B7A';
        ctx.font = '800 84px Inter, system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((artist.name || 'A')[0].toUpperCase(), pX + pW / 2, pY + pH / 2 - 14);
        ctx.textAlign = 'left';
      }
      const pGrad = ctx.createLinearGradient(0, pY + pH - 110, 0, pY + pH);
      pGrad.addColorStop(0, 'rgba(0,0,0,0)');
      pGrad.addColorStop(1, 'rgba(15,8,20,0.82)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(pX, pY + pH - 110, pW, 110);
      ctx.fillStyle = '#FFFFFF';
      const upperArtist = (artist.name || 'ARTIST').toUpperCase();
      let portraitFontSize = 24;
      ctx.font = `800 ${portraitFontSize}px Inter, system-ui, -apple-system, sans-serif`;
      while (portraitFontSize > 13 && ctx.measureText(upperArtist).width > pW - 36) {
        portraitFontSize -= 1;
        ctx.font = `800 ${portraitFontSize}px Inter, system-ui, -apple-system, sans-serif`;
      }
      ctx.textBaseline = 'bottom';
      ctx.fillText(upperArtist, pX + 18, pY + pH - 16, pW - 36);
      ctx.restore();

      // Right header area
      const rX = 316;
      const rW = W - rX - 36;

      // Title line
      const topTitleText = `${upperArtist} / TOP 20`;
      ctx.fillStyle = '#2B1430';
      let headerFontSize = 44;
      ctx.font = `800 ${headerFontSize}px Inter, system-ui, -apple-system, sans-serif`;
      while (headerFontSize > 22 && ctx.measureText(topTitleText).width > rW - 58) {
        headerFontSize -= 2;
        ctx.font = `800 ${headerFontSize}px Inter, system-ui, -apple-system, sans-serif`;
      }
      ctx.textBaseline = 'top';
      ctx.fillText(topTitleText, rX, 42 + Math.round((44 - headerFontSize) * 0.35), rW - 58);

      // Spotify badge top right
      const spX = W - 62;
      const spY = 62;
      ctx.save();
      ctx.fillStyle = '#111111';
      ctx.beginPath();
      ctx.arc(spX, spY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (const [dy, rx, ry] of [[-5, 11, 4], [1.5, 9.5, 3.2], [7.5, 7.8, 2.5]] as const) {
        ctx.beginPath();
        ctx.moveTo(spX - rx, spY + dy + 1);
        ctx.quadraticCurveTo(spX, spY + dy - ry, spX + rx, spY + dy + 2);
        ctx.stroke();
      }
      ctx.restore();

      // Date line
      ctx.fillStyle = '#B84A8B';
      ctx.font = '700 20px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(dateInfo, rX, 102, rW);

      // KPI boxes
      const kpiY = 142;
      const kpiH = 112;
      const kpiGap = 16;
      const kpi1W = Math.round(rW * 0.61);
      const kpi2W = rW - kpi1W - kpiGap;

      // Left blush KPI box
      ctx.save();
      drawRoundedRectPath(ctx, rX, kpiY, kpi1W, kpiH, 20);
      ctx.fillStyle = '#FDF0F6';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#F5D6E6';
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#9D4B7A';
      ctx.font = '700 15px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText('CATALOG / DAILY STREAMS', rX + 24, kpiY + 20);
      ctx.fillStyle = '#2B1430';
      ctx.font = '800 50px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(catalogDaily.toLocaleString('en-US'), rX + 24, kpiY + 46, kpi1W - 44);

      // Right change KPI box
      const isUp = catalogPct >= 0;
      const kpi2X = rX + kpi1W + kpiGap;
      ctx.save();
      drawRoundedRectPath(ctx, kpi2X, kpiY, kpi2W, kpiH, 20);
      ctx.fillStyle = isUp ? '#009C62' : '#D92B5A';
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 15px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText('CHANGE', kpi2X + 22, kpiY + 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 42px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(`${isUp ? '↑' : '↓'} ${Math.abs(catalogPct).toFixed(2)}%`, kpi2X + 22, kpiY + 49, kpi2W - 36);

      // Catalog total row
      const ctY = 274;
      ctx.save();
      drawRoundedRectPath(ctx, rX, ctY, 76, 76, 14);
      ctx.clip();
      ctx.fillStyle = '#E8DCE6';
      ctx.fillRect(rX, ctY, 76, 76);
      if (squareImg) {
        drawCoverImage(ctx, squareImg, rX, ctY, 76, 76, false);
      }
      ctx.restore();

      ctx.fillStyle = '#8F6A88';
      ctx.font = '700 15px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText('CATALOG TOTAL', rX + 94, ctY + 8);
      ctx.fillStyle = '#2B1430';
      ctx.font = '800 46px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(catalogTotal.toLocaleString('en-US'), rX + 94, ctY + 26, rW - 104);

      // Table column headers
      const tTop = headerH;
      const colRankX = 40;
      const colTrackX = 96;
      const colDailyX = 568;
      const colChangeX = 720;
      const colPctX = 858;
      const colTotalX = W - 40;

      ctx.fillStyle = '#9D7B96';
      ctx.font = '700 14px Inter, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('#', colRankX, tTop + 14);
      ctx.fillText('TRACK', colTrackX, tTop + 14);
      ctx.textAlign = 'right';
      ctx.fillText('DAILY STREAMS', colDailyX, tTop + 14);
      ctx.fillText('CHANGE', colChangeX, tTop + 14);
      ctx.textAlign = 'center';
      ctx.fillText('% CHANGE', colPctX - 42, tTop + 14);
      ctx.textAlign = 'right';
      ctx.fillText('TOTAL', colTotalX, tTop + 14);

      ctx.strokeStyle = '#F2DCE8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(36, tTop + tableHeaderH);
      ctx.lineTo(W - 36, tTop + tableHeaderH);
      ctx.stroke();

      // Rows
      let curY = tTop + tableHeaderH;
      rows.forEach((row, idx) => {
        if (idx % 2 === 1) {
          ctx.fillStyle = 'rgba(253, 244, 249, 0.55)';
          ctx.fillRect(36, curY, W - 72, rowH);
        }
        const midY = curY + 17;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#C969A4';
        ctx.font = '700 19px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(`${String(idx + 1).padStart(2, '0')}/`, colRankX, midY);

        ctx.fillStyle = '#2B1430';
        let trackFontSize = 20;
        ctx.font = `italic 700 ${trackFontSize}px Inter, system-ui, -apple-system, sans-serif`;
        while (trackFontSize > 13 && ctx.measureText(row.title).width > 348) {
          trackFontSize -= 1;
          ctx.font = `italic 700 ${trackFontSize}px Inter, system-ui, -apple-system, sans-serif`;
        }
        ctx.fillText(row.title, colTrackX, midY + Math.round((20 - trackFontSize) * 0.35), 348);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#2B1430';
        ctx.font = '700 20px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(row.dailyStreams.toLocaleString('en-US'), colDailyX, midY);

        ctx.fillStyle = row.change > 0 ? '#008F57' : row.change < 0 ? '#D92B5A' : '#8F6A88';
        ctx.font = '700 19px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(formatSigned(row.change), colChangeX, midY);

        ctx.textAlign = 'center';
        ctx.fillStyle = row.pctChange > 0 ? '#008F57' : row.pctChange < 0 ? '#D92B5A' : '#8F6A88';
        ctx.font = '700 18px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(formatPctLabel(row.pctChange), colPctX - 42, midY - 4);

        // Mini bar underline under % change
        const barW = 86;
        const barX = colPctX - 42 - barW / 2;
        const barY = curY + rowH - 12;
        ctx.fillStyle = '#EDE2EC';
        ctx.fillRect(barX, barY, barW, 4);
        const fillW = Math.min(barW, Math.max(4, (Math.abs(row.pctChange) / maxAbsPct) * barW));
        ctx.fillStyle = row.pctChange >= 0 ? '#009C62' : '#D92B5A';
        ctx.fillRect(barX, barY, fillW, 4);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#2B1430';
        ctx.font = '700 20px Inter, system-ui, -apple-system, sans-serif';
        ctx.fillText(row.totalStreams.toLocaleString('en-US'), colTotalX, midY);

        ctx.strokeStyle = '#F5E8EF';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(36, curY + rowH);
        ctx.lineTo(W - 36, curY + rowH);
        ctx.stroke();

        curY += rowH;
      });

      // Pink Catalog Total summary row
      ctx.save();
      drawRoundedRectPath(ctx, 36, curY + 6, W - 72, footerRowH - 6, 12);
      ctx.fillStyle = '#FCE1EE';
      ctx.fill();
      ctx.restore();

      const fMidY = curY + 21;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2B1430';
      ctx.font = '800 19px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText('CATALOG TOTAL', colTrackX, fMidY);

      ctx.textAlign = 'right';
      ctx.fillText(catalogDaily.toLocaleString('en-US'), colDailyX, fMidY);
      ctx.fillStyle = catalogChange >= 0 ? '#008F57' : '#D92B5A';
      ctx.fillText(formatSigned(catalogChange), colChangeX, fMidY);
      ctx.textAlign = 'center';
      ctx.fillText(formatPctLabel(catalogPct), colPctX - 42, fMidY);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#2B1430';
      ctx.fillText(catalogTotal.toLocaleString('en-US'), colTotalX, fMidY);

      curY += footerRowH + 14;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#4A2B4F';
      ctx.font = '700 19px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText(`✦ ${handleSlug}`, 40, curY + 12);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8F6A88';
      ctx.font = '600 17px Inter, system-ui, -apple-system, sans-serif';
      ctx.fillText('Source: Kworb + Spotify', W - 40, curY + 12);

      const fileName = `${(artist.name || 'artist').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-top-20.png`;
      setPreviewFileName(fileName);
      setSaveError(null);
      setModalNotice(null);

      // Build both a Blob (reliable download/share) and a base64 data URL (reliable iOS long-press Save to Photos inside iframes)
      let blob: Blob | null = await new Promise((resolve) => {
        try {
          canvas.toBlob((b) => resolve(b), 'image/png', 1.0);
        } catch {
          resolve(null);
        }
      });

      let dataUrl: string | null = null;
      try {
        dataUrl = canvas.toDataURL('image/png');
      } catch {
        dataUrl = null;
      }

      if (!dataUrl && blob) {
        dataUrl = await blobToDataUrl(blob);
      }
      if (!blob && dataUrl) {
        try {
          const resp = await fetch(dataUrl);
          blob = await resp.blob();
        } catch {
          blob = null;
        }
      }

      if (!dataUrl && !blob) {
        setSaveError('Could not generate the image. Please try again.');
        return;
      }

      setPreviewBlob(blob);
      const preparedFile =
        blob && typeof File !== 'undefined'
          ? new File([blob], fileName, { type: 'image/png' })
          : null;
      setPreviewFile(preparedFile);

      if (downloadBlobUrlRef.current) {
        URL.revokeObjectURL(downloadBlobUrlRef.current);
        downloadBlobUrlRef.current = null;
      }
      if (blob) {
        downloadBlobUrlRef.current = URL.createObjectURL(blob);
      }

      setPreviewDataUrl(dataUrl || downloadBlobUrlRef.current);

      // Trigger direct PNG download immediately; keep modal open so mobile users can also tap Save to Photos or press & hold the image
      const href = downloadBlobUrlRef.current || dataUrl;
      if (href) {
        try {
          const link = document.createElement('a');
          link.download = fileName;
          link.href = href;
          link.rel = 'noopener';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch {
          // Modal still lets user save manually
        }
      }
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2200);
    } catch {
      setSaveError('Could not save the Top 20 card. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const triggerPngDownload = () => {
    const href = downloadBlobUrlRef.current || previewDataUrl;
    if (!href) return false;
    try {
      const link = document.createElement('a');
      link.download = previewFileName;
      link.href = href;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    } catch {
      return false;
    }
  };

  const handleModalDownload = () => {
    const ok = triggerPngDownload();
    if (ok) {
      setDownloaded(true);
      setModalNotice('Download started — check your Downloads/Files app, or hold the image above to save to Camera Roll.');
      setTimeout(() => setDownloaded(false), 2200);
    } else {
      setModalNotice('Hold the image above and choose "Save to Photos" / "Add to Photos".');
    }
  };

  const handleModalShare = () => {
    // Keep navigator.share 100% synchronous inside the click handler (required by iOS Safari user gesture rules)
    const fileToShare =
      previewFile ||
      (previewBlob && typeof File !== 'undefined'
        ? new File([previewBlob], previewFileName, { type: 'image/png' })
        : null);

    if (!fileToShare || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      triggerPngDownload();
      setModalNotice('Hold the image above and tap "Save to Photos", or use Download PNG.');
      return;
    }

    let canShareFiles = true;
    try {
      if (typeof navigator.canShare === 'function') {
        canShareFiles = navigator.canShare({ files: [fileToShare] });
      }
    } catch {
      canShareFiles = false;
    }

    if (!canShareFiles) {
      triggerPngDownload();
      setModalNotice('Share sheet isn\'t available here — hold the image above and tap "Save to Photos".');
      return;
    }

    try {
      const sharePromise = navigator.share({
        files: [fileToShare],
        title: `${artist.name} Top 20`,
      });
      if (sharePromise && typeof sharePromise.then === 'function') {
        sharePromise
          .then(() => {
            setDownloaded(true);
            setModalNotice('Saved via share sheet.');
            setTimeout(() => setDownloaded(false), 2200);
          })
          .catch((err: any) => {
            if (err?.name === 'AbortError') return;
            triggerPngDownload();
            setModalNotice('Save to Photos was blocked in this browser view — press & hold the image above and tap "Save to Photos".');
          });
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      triggerPngDownload();
      setModalNotice('Save to Photos was blocked in this browser view — press & hold the image above and tap "Save to Photos".');
    }
  };

  if (rows.length === 0) {
    return (
      <div className="bg-zinc-950 border border-white/10 rounded-3xl p-10 text-center space-y-2">
        <p className="text-sm font-bold text-white">No released songs yet</p>
        <p className="text-xs text-zinc-500">Release music to unlock your daily Top 20 Spotify streaming chart.</p>
      </div>
    );
  }

  const isCatalogUp = catalogPct >= 0;

  return (
    <div className="space-y-3 pb-10">
      {/* Subtle Save Card Action */}
      <div className="space-y-1.5 px-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
            Updates every day
          </span>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 [touch-action:manipulation]"
          >
            {downloaded ? <Check size={12} className="text-emerald-400" /> : <Download size={12} />}
            {downloaded ? 'Saved' : downloading ? 'Saving...' : 'Save Image'}
          </button>
        </div>
        {saveError && (
          <p className="text-[11px] text-rose-400 text-right">{saveError}</p>
        )}
      </div>

      {/* Exact visual card matching the reference screenshot */}
      <div
        className="rounded-[20px] overflow-hidden shadow-2xl border border-[#f0dce7] text-[#2B1430] relative"
        style={{
          background:
            'radial-gradient(circle at 12% 8%, rgba(255, 200, 228, 0.42), transparent 42%), radial-gradient(circle at 92% 10%, rgba(185, 245, 220, 0.35), transparent 40%), #FFFFFF',
        }}
      >
        {/* Top Hero Section */}
        <div className="p-3 pb-2.5 flex gap-2.5 items-stretch">
          {/* Tall left artist portrait */}
          <div className="w-[88px] shrink-0 rounded-[12px] overflow-hidden relative bg-[#e9d9e6] shadow-sm min-h-[116px]">
            {portraitUrl ? (
              <img
                src={portraitUrl}
                alt={artist.name}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#9d4b7a] font-black text-xl">
                {(artist.name || 'A')[0].toUpperCase()}
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
            <span
              className={`absolute bottom-1.5 left-1.5 right-1.5 font-extrabold uppercase tracking-tight text-white leading-tight whitespace-nowrap truncate ${
                (artist.name || '').length > 18
                  ? 'text-[6px]'
                  : (artist.name || '').length > 12
                  ? 'text-[7px]'
                  : 'text-[8px]'
              }`}
            >
              {artist.name}
            </span>
          </div>

          {/* Right metrics area */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
            {/* Title + Spotify icon */}
            <div className="flex items-start justify-between gap-1.5">
              <div className="min-w-0">
                <h2
                  className={`font-black uppercase tracking-tight text-[#2B1430] leading-none whitespace-nowrap truncate ${
                    (artist.name || '').length > 22
                      ? 'text-[9.5px]'
                      : (artist.name || '').length > 16
                      ? 'text-[11px]'
                      : (artist.name || '').length > 11
                      ? 'text-[12.5px]'
                      : 'text-[14px]'
                  }`}
                >
                  {artist.name} / TOP 20
                </h2>
                <div className="flex items-center gap-1 mt-1 text-[#b84a8b]">
                  <Calendar size={9} strokeWidth={2.5} className="shrink-0" />
                  <span className="text-[7.5px] font-bold uppercase tracking-[0.04em] truncate">
                    {dateInfo}
                  </span>
                </div>
              </div>

              {/* Black Spotify mark */}
              <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] shrink-0 text-[#111111]" fill="currentColor" aria-hidden="true">
                <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12S6.2 22.5 12 22.5 22.5 17.8 22.5 12 17.8 1.5 12 1.5zm4.8 15.1c-.2.3-.6.4-.9.2-2.5-1.5-5.6-1.8-9.2-1-.4.1-.7-.2-.8-.5-.1-.4.2-.7.5-.8 4-.9 7.4-.5 10.2 1.2.3.2.4.6.2.9zm1.3-2.9c-.2.4-.7.5-1.1.2-2.8-1.7-7.1-2.2-10.4-1.2-.4.1-.9-.1-1-.5-.1-.4.1-.9.5-1 3.8-1.2 8.5-.6 11.7 1.4.4.2.5.7.3 1.1zm.1-3c-3.4-2-9-2.2-12.2-1.2-.5.2-1.1-.1-1.2-.6-.2-.5.1-1.1.6-1.2 3.7-1.1 9.9-.9 13.8 1.4.5.3.6.9.4 1.4-.3.4-.9.6-1.4.2z" />
              </svg>
            </div>

            {/* Dual KPI boxes */}
            <div className="grid grid-cols-[1.55fr_1fr] gap-1.5">
              <div className="bg-[#FDF0F6] border border-[#F5D6E6] rounded-[10px] px-2 py-1.5 min-w-0">
                <p className="text-[6px] font-extrabold uppercase tracking-[0.06em] text-[#A25380] truncate">
                  Catalog / Daily Streams
                </p>
                <p className="text-[15px] font-black text-[#2B1430] leading-tight tabular-nums tracking-tight truncate">
                  {catalogDaily.toLocaleString('en-US')}
                </p>
              </div>
              <div
                className={`rounded-[10px] px-2 py-1.5 min-w-0 text-white ${
                  isCatalogUp ? 'bg-[#009C62]' : 'bg-[#D92B5A]'
                }`}
              >
                <p className="text-[6px] font-extrabold uppercase tracking-[0.06em] text-white/85">
                  Change
                </p>
                <p className="text-[12.5px] font-black leading-tight tabular-nums tracking-tight truncate">
                  {isCatalogUp ? '↑' : '↓'} {Math.abs(catalogPct).toFixed(2)}%
                </p>
              </div>
            </div>

            {/* Catalog Total bar */}
            <div className="flex items-center gap-2 pt-0.5">
              <div className="w-[30px] h-[30px] rounded-[7px] overflow-hidden shrink-0 bg-[#e9d9e6] border border-[#f0dce7]">
                {squareCoverUrl ? (
                  <img
                    src={squareCoverUrl}
                    alt={`${artist.name} catalog`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#e9d9e6]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[6px] font-extrabold uppercase tracking-[0.08em] text-[#8F6A88]">
                  Catalog Total
                </p>
                <p className="text-[15px] font-black text-[#2B1430] leading-none tabular-nums tracking-tight truncate">
                  {catalogTotal.toLocaleString('en-US')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Table Header */}
        <div className="px-2.5 pt-1">
          <div className="grid grid-cols-[20px_minmax(0,1.4fr)_56px_48px_46px_66px] gap-1 items-center py-1.5 border-b border-[#F2DCE8] text-[6.5px] font-extrabold uppercase tracking-[0.04em] text-[#9D7B96]">
            <span>#</span>
            <span>Track</span>
            <span className="text-right leading-tight">Daily Streams</span>
            <span className="text-right">Change</span>
            <span className="text-center leading-tight">% Change</span>
            <span className="text-right">Total</span>
          </div>

          {/* Track Rows (Top 20) */}
          <div className="divide-y divide-[#F6E9F0]">
            {rows.map((row, idx) => {
              const isPos = row.change > 0;
              const isNeg = row.change < 0;
              const isPctPos = row.pctChange > 0;
              const isPctNeg = row.pctChange < 0;
              const barPct = Math.min(100, Math.max(8, (Math.abs(row.pctChange) / maxAbsPct) * 100));

              return (
                <div
                  key={row.id}
                  className={`grid grid-cols-[20px_minmax(0,1.4fr)_56px_48px_46px_66px] gap-1 items-center py-[6px] px-0.5 ${
                    idx % 2 === 1 ? 'bg-[#FDF6FA]/80' : ''
                  }`}
                >
                  <span className="text-[8px] font-bold text-[#C969A4] tabular-nums">
                    {String(idx + 1).padStart(2, '0')}/
                  </span>
                  <span
                    className={`font-bold italic text-[#2B1430] whitespace-nowrap truncate pr-1 ${
                      row.title.length > 32
                        ? 'text-[6.5px]'
                        : row.title.length > 22
                        ? 'text-[7.5px]'
                        : 'text-[8.5px]'
                    }`}
                  >
                    {row.title}
                  </span>
                  <span className="text-[8.5px] font-bold text-[#2B1430] text-right tabular-nums">
                    {row.dailyStreams.toLocaleString('en-US')}
                  </span>
                  <span
                    className={`text-[8px] font-bold text-right tabular-nums ${
                      isPos ? 'text-[#008F57]' : isNeg ? 'text-[#D92B5A]' : 'text-[#8F6A88]'
                    }`}
                  >
                    {formatSigned(row.change)}
                  </span>
                  <div className="flex flex-col items-center justify-center gap-[2px]">
                    <span
                      className={`text-[7.5px] font-bold tabular-nums leading-none whitespace-nowrap ${
                        isPctPos ? 'text-[#008F57]' : isPctNeg ? 'text-[#D92B5A]' : 'text-[#8F6A88]'
                      }`}
                    >
                      {formatPctLabel(row.pctChange)}
                    </span>
                    <div className="w-[34px] h-[2px] rounded-full bg-[#EDE1EA] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isPctNeg ? 'bg-[#D92B5A]' : isPctPos ? 'bg-[#009C62]' : 'bg-[#C9B3C4]'}`}
                        style={{ width: `${row.pctChange === 0 ? 0 : barPct}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-[8px] font-bold text-[#2B1430] text-right tabular-nums">
                    {row.totalStreams.toLocaleString('en-US')}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Pink Catalog Total Footer Row */}
          <div className="mt-1 mb-2 rounded-[8px] bg-[#FCE1EE] px-1.5 py-2 grid grid-cols-[20px_minmax(0,1.4fr)_56px_48px_46px_66px] gap-1 items-center">
            <span />
            <span className="text-[8px] font-black uppercase tracking-tight text-[#2B1430]">
              Catalog Total
            </span>
            <span className="text-[8.5px] font-black text-[#2B1430] text-right tabular-nums">
              {catalogDaily.toLocaleString('en-US')}
            </span>
            <span
              className={`text-[8px] font-black text-right tabular-nums ${
                catalogChange >= 0 ? 'text-[#008F57]' : 'text-[#D92B5A]'
              }`}
            >
              {formatSigned(catalogChange)}
            </span>
            <span
              className={`text-[7.5px] font-black text-center tabular-nums whitespace-nowrap ${
                catalogPct >= 0 ? 'text-[#008F57]' : 'text-[#D92B5A]'
              }`}
            >
              {formatPctLabel(catalogPct)}
            </span>
            <span className="text-[8px] font-black text-[#2B1430] text-right tabular-nums">
              {catalogTotal.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        {/* Bottom Attribution Strip */}
        <div className="px-3 pb-2.5 pt-0.5 flex items-center justify-between text-[8px]">
          <div className="flex items-center gap-1 font-bold text-[#4A2B4F]">
            <Sparkles size={10} className="text-[#E068A8] fill-[#E068A8]" />
            <span>{handleSlug}</span>
          </div>
          <span className="text-[#8F6A88] font-semibold">
            Source: Kworb + Spotify
          </span>
        </div>
      </div>

      {/* Save / Camera Roll Preview Modal (rendered in a portal so parent overflow/animations never block taps or long-press Save to Photos) */}
      {previewDataUrl && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={() => {
            setPreviewDataUrl(null);
            setModalNotice(null);
          }}
        >
          <div
            className="w-full max-w-[390px] bg-zinc-950 border border-white/15 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="pr-2">
                <h3 className="text-sm font-bold text-white">Save Top 20 Card</h3>
                <p className="text-[11px] text-zinc-400">Hold the image to save to Camera Roll, or use the buttons below.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewDataUrl(null);
                  setModalNotice(null);
                }}
                aria-label="Close preview"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer [touch-action:manipulation]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-3 overflow-y-auto flex-1 bg-black/60">
              <img
                src={previewDataUrl}
                alt={`${artist.name} Top 20`}
                draggable={true}
                className="w-full h-auto rounded-2xl shadow-lg select-auto pointer-events-auto [-webkit-touch-callout:default] [-webkit-user-drag:element]"
              />
            </div>
            {modalNotice && (
              <div className="px-4 py-2 bg-white/5 border-t border-white/10 text-[11px] text-amber-200 text-center shrink-0">
                {modalNotice}
              </div>
            )}
            <div className="px-4 py-3 border-t border-white/10 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleModalShare}
                className="flex-1 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer [touch-action:manipulation]"
              >
                <Share2 size={14} />
                Save to Photos
              </button>
              <button
                type="button"
                onClick={handleModalDownload}
                className="flex-1 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-black text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer [touch-action:manipulation]"
              >
                <Download size={14} />
                Download PNG
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
