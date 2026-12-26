import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ALLOWED_SPOTIFY_HOSTS = new Set([
  'open.spotify.com',
  'play.spotify.com',
  'spotify.link',
  'spoti.fi',
]);

function parseSpotifyTarget(raw: string, explicitType?: string | null): { type: 'album' | 'track' | null; id: string | null } {
  const clean = (raw || '').trim();
  const albumMatch = clean.match(/(?:album[\/:])([a-zA-Z0-9]{22})/i);
  if (albumMatch) return { type: 'album', id: albumMatch[1] };

  const trackMatch = clean.match(/(?:track[\/:])([a-zA-Z0-9]{22})/i);
  if (trackMatch) return { type: 'track', id: trackMatch[1] };

  const bareId = clean.match(/^([a-zA-Z0-9]{22})$/);
  if (bareId) {
    const t = explicitType === 'track' ? 'track' : explicitType === 'album' ? 'album' : null;
    return { type: t, id: bareId[1] };
  }
  return { type: null, id: null };
}

async function resolveSpotifyShortUrl(rawUrl: string): Promise<string> {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return rawUrl;
    if (!ALLOWED_SPOTIFY_HOSTS.has(parsed.hostname.toLowerCase())) return rawUrl;
    if (parsed.hostname.toLowerCase() === 'spotify.link' || parsed.hostname.toLowerCase() === 'spoti.fi') {
      const resp = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      return resp.url || rawUrl;
    }
  } catch {}
  return rawUrl;
}

async function fetchSpotifyEmbedEntity(type: 'album' | 'track', id: string): Promise<any | null> {
  const embedUrl = `https://open.spotify.com/embed/${type}/${id}`;
  const response = await fetch(embedUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
  });
  if (!response.ok) return null;
  const html = await response.text();
  const scriptMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!scriptMatch) return null;
  const parsed = JSON.parse(scriptMatch[1]);
  const entity = parsed?.props?.pageProps?.state?.data?.entity;
  return entity || null;
}

interface SpotifyPageTrackItem {
  uid: string;
  uri: string;
  title: string;
  subtitle: string;
  duration: number;
  isExplicit: boolean;
  discNumber: number;
  trackNumber: number;
  audioPreview: { url: string } | null;
}

interface SpotifyAlbumPageMeta {
  expectedTrackCount?: number;
  pageArtist?: string;
  pageTitle?: string;
  pageCoverArt?: string;
  tracks: SpotifyPageTrackItem[];
  musicSongCount?: number;
}

function extractTrackIdFromUri(raw?: string | null): string | null {
  const s = String(raw || '');
  const m = s.match(/(?:track[\/:])([a-zA-Z0-9]{22})/i);
  return m ? m[1] : null;
}

async function fetchSpotifyAlbumPageMeta(albumId: string): Promise<SpotifyAlbumPageMeta> {
  try {
    const response = await fetch(`https://open.spotify.com/album/${albumId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });
    if (!response.ok) return { tracks: [] };
    const html = await response.text();
    const ogDesc = html.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i)?.[1] || '';
    const countMatch = ogDesc.match(/(\d+)\s+songs?\b/i);
    let expectedTrackCount = countMatch ? parseInt(countMatch[1], 10) : undefined;
    const parts = ogDesc.split(/\s*·\s*/);
    let pageArtist = parts.length >= 2 && parts[0].trim() ? parts[0].trim() : undefined;
    let pageTitle: string | undefined;
    let pageCoverArt: string | undefined;
    const tracks: SpotifyPageTrackItem[] = [];

    const musicSongMatches = html.match(/<meta\s+name="music:song"\s+content="[^"]+"/gi) || [];
    const musicSongCount = musicSongMatches.length || undefined;

    const initMatch = html.match(/<script id="initialState"[^>]*>([\s\S]*?)<\/script>/);
    if (initMatch && initMatch[1]) {
      try {
        const decoded = Buffer.from(initMatch[1].trim(), 'base64').toString('utf8');
        const stateJson = JSON.parse(decoded);
        const items = stateJson?.entities?.items || {};
        const albumKey =
          Object.keys(items).find((k) => k === `spotify:album:${albumId}`) ||
          Object.keys(items).find((k) => k.includes(':album:'));
        const albumEntity = albumKey ? items[albumKey] : null;
        if (albumEntity) {
          if (albumEntity.name && String(albumEntity.name).trim()) {
            pageTitle = String(albumEntity.name).trim();
          }
          const artistItems = albumEntity.artists?.items;
          if (Array.isArray(artistItems) && artistItems.length > 0) {
            const names = artistItems
              .map((a: any) => String(a?.profile?.name || a?.name || '').trim())
              .filter(Boolean);
            if (names.length > 0) pageArtist = names.join(', ');
          }
          const sources = albumEntity.coverArt?.sources;
          if (Array.isArray(sources) && sources.length > 0) {
            const best = sources.reduce(
              (prev: any, curr: any) => ((curr?.width || 0) > (prev?.width || 0) ? curr : prev),
              sources[0]
            );
            if (best?.url) pageCoverArt = best.url;
          }
          const tracksObj = albumEntity.tracksV2 || albumEntity.tracks;
          if (typeof tracksObj?.totalCount === 'number' && tracksObj.totalCount > 0) {
            expectedTrackCount = tracksObj.totalCount;
          }
          if (Array.isArray(tracksObj?.items)) {
            tracksObj.items.forEach((entry: any, idx: number) => {
              const t = entry?.track || entry;
              if (!t || (!t.name && !t.title)) return;
              const tId = t.id || extractTrackIdFromUri(t.uri) || `init_${idx}`;
              const tArtists: string[] = Array.isArray(t.artists?.items)
                ? t.artists.items
                    .map((a: any) => String(a?.profile?.name || a?.name || '').trim())
                    .filter(Boolean)
                : [];
              const previewUrl = t.previews?.audioPreviews?.items?.[0]?.url || null;
              const ratingLabel = String(
                t.contentRatingV2?.label || t.contentRating?.label || ''
              ).toUpperCase();
              tracks.push({
                uid: tId,
                uri: t.uri || `spotify:track:${tId}`,
                title: String(t.name || t.title).trim(),
                subtitle: tArtists.join(', ') || pageArtist || '',
                duration: Number(t.duration?.totalMilliseconds || t.duration_ms || 180000),
                isExplicit: ratingLabel === 'EXPLICIT',
                discNumber: Number(t.discNumber || 1),
                trackNumber: Number(t.trackNumber || idx + 1),
                audioPreview: previewUrl ? { url: previewUrl } : null,
              });
            });
          }
        }
      } catch {
        // Ignore initialState decode failure and rely on og:description + embed
      }
    }

    return { expectedTrackCount, pageArtist, pageTitle, pageCoverArt, tracks, musicSongCount };
  } catch {
    return { tracks: [] };
  }
}

function mergeSpotifyAlbumTracks(embedTracks: any[], pageTracks: SpotifyPageTrackItem[]): any[] {
  if (embedTracks.length === 0) {
    return [...pageTracks].sort((a, b) => {
      if (a.discNumber !== b.discNumber) return a.discNumber - b.discNumber;
      return a.trackNumber - b.trackNumber;
    });
  }
  if (pageTracks.length === 0) {
    return embedTracks;
  }

  const embedIdSet = new Set<string>();
  const embedTitleSet = new Set<string>();
  embedTracks.forEach((t) => {
    const tid = extractTrackIdFromUri(t?.uri) || String(t?.uid || '').trim();
    if (tid) embedIdSet.add(tid);
    const normTitle = String(t?.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (normTitle) embedTitleSet.add(normTitle);
  });

  // Enrich embed tracks with explicitness/preview from initialState when matched by track id
  const pageById = new Map<string, SpotifyPageTrackItem>();
  pageTracks.forEach((pt) => {
    const tid = extractTrackIdFromUri(pt.uri) || pt.uid;
    if (tid) pageById.set(tid, pt);
  });

  const enrichedEmbed = embedTracks.map((t, idx) => {
    const tid = extractTrackIdFromUri(t?.uri) || String(t?.uid || '').trim();
    const matched = tid ? pageById.get(tid) : undefined;
    return {
      ...t,
      uid: t?.uid || tid || `emb_${idx}`,
      duration: t?.duration || matched?.duration || 180000,
      isExplicit: typeof t?.isExplicit === 'boolean' ? t.isExplicit : Boolean(matched?.isExplicit),
      audioPreview: t?.audioPreview?.url ? t.audioPreview : matched?.audioPreview || null,
      discNumber: matched?.discNumber,
      trackNumber: matched?.trackNumber,
    };
  });

  // Add any tracks present in initialState that embed omitted (e.g. regional/unplayable tracks)
  const missing = pageTracks.filter((pt) => {
    const tid = extractTrackIdFromUri(pt.uri) || pt.uid;
    if (tid && embedIdSet.has(tid)) return false;
    const normTitle = pt.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (normTitle && embedTitleSet.has(normTitle) && embedTracks.length >= pageTracks.length) return false;
    return true;
  });

  if (missing.length === 0) {
    return enrichedEmbed;
  }

  const combined = [...enrichedEmbed];
  missing
    .sort((a, b) => (a.discNumber !== b.discNumber ? a.discNumber - b.discNumber : a.trackNumber - b.trackNumber))
    .forEach((pt) => {
      const insertIdx = Math.max(0, Math.min(combined.length, pt.trackNumber - 1));
      if (pt.discNumber === 1 && pt.trackNumber >= 1 && pt.trackNumber <= combined.length + 1) {
        combined.splice(insertIdx, 0, pt);
      } else {
        combined.push(pt);
      }
    });

  return combined;
}

function spotifyAlbumMiddleware() {
  return async (req: any, res: any) => {
    const sendJson = (status: number, body: any) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    };

    try {
      const urlObj = new URL(req.url, 'http://localhost:3000');
      const rawUrl = urlObj.searchParams.get('url') || '';
      const rawId = urlObj.searchParams.get('id') || '';
      const rawType = urlObj.searchParams.get('type') || '';

      let target = parseSpotifyTarget(rawUrl || rawId, rawType);
      if (!target.id && rawUrl) {
        const resolved = await resolveSpotifyShortUrl(rawUrl);
        target = parseSpotifyTarget(resolved, rawType);
      }

      if (!target.id) {
        sendJson(400, { error: 'Valid Spotify album or track URL/ID required' });
        return;
      }

      const tryTypes: Array<'album' | 'track'> = target.type === 'track'
        ? ['track', 'album']
        : ['album', 'track'];

      // Fetch embed entity and (for likely albums) full album page metadata in parallel
      const [firstEmbed, albumMeta] = await Promise.all([
        fetchSpotifyEmbedEntity(tryTypes[0], target.id),
        tryTypes[0] === 'album' ? fetchSpotifyAlbumPageMeta(target.id) : Promise.resolve({ tracks: [] } as SpotifyAlbumPageMeta),
      ]);

      let entity: any = firstEmbed && (firstEmbed.title || firstEmbed.name) ? firstEmbed : null;
      let resolvedType: 'album' | 'track' = tryTypes[0];

      if (!entity) {
        const secondEmbed = await fetchSpotifyEmbedEntity(tryTypes[1], target.id);
        if (secondEmbed && (secondEmbed.title || secondEmbed.name)) {
          entity = secondEmbed;
          resolvedType = tryTypes[1];
        }
      }

      if (!entity && albumMeta.pageTitle && albumMeta.tracks.length > 0) {
        entity = {
          type: 'album',
          id: target.id,
          title: albumMeta.pageTitle,
          subtitle: albumMeta.pageArtist || 'Unknown Artist',
          trackList: albumMeta.tracks,
        };
        resolvedType = 'album';
      }

      if (!entity) {
        sendJson(502, { error: 'Failed to extract Spotify data from link' });
        return;
      }

      const images = entity.visualIdentity?.image || [];
      const bestImage = images.length > 0
        ? images.reduce((prev: any, curr: any) => ((curr.maxWidth || 0) > (prev.maxWidth || 0) ? curr : prev), images[0]).url
        : albumMeta.pageCoverArt || null;

      if (resolvedType === 'track' || entity.type === 'track') {
        const artistList: string[] = Array.isArray(entity.artists)
          ? entity.artists.map((a: any) => String(a?.name || '').trim()).filter(Boolean)
          : [];
        const primaryArtist = artistList[0] || entity.subtitle || 'Unknown Artist';
        const featuredArtists = artistList.slice(1);
        const title = entity.title || entity.name || 'Untitled Track';

        sendJson(200, {
          success: true,
          entity: {
            type: 'track',
            id: entity.id || target.id,
            title,
            artist: primaryArtist,
            artists: artistList,
            featuredArtists,
            coverArt: bestImage,
            duration: entity.duration || 180000,
            isExplicit: Boolean(entity.isExplicit),
            audioPreview: entity.audioPreview || null,
            trackList: [
              {
                uid: entity.id || target.id,
                uri: entity.uri,
                title,
                subtitle: artistList.join(', ') || primaryArtist,
                duration: entity.duration || 180000,
                isExplicit: Boolean(entity.isExplicit),
                audioPreview: entity.audioPreview || null,
              }
            ]
          }
        });
        return;
      }

      const resolvedAlbumId = entity.id || target.id;
      const finalMeta =
        albumMeta.expectedTrackCount || albumMeta.tracks.length > 0 || albumMeta.pageArtist
          ? albumMeta
          : await fetchSpotifyAlbumPageMeta(resolvedAlbumId);

      const embedTrackList = Array.isArray(entity.trackList) ? entity.trackList : [];
      const mergedTrackList = mergeSpotifyAlbumTracks(embedTrackList, finalMeta.tracks);

      sendJson(200, {
        success: true,
        entity: {
          type: 'album',
          id: resolvedAlbumId,
          title: finalMeta.pageTitle || entity.title || entity.name || 'Untitled Album',
          artist: entity.subtitle || finalMeta.pageArtist || 'Unknown Artist',
          coverArt: bestImage || finalMeta.pageCoverArt || null,
          expectedTrackCount: finalMeta.expectedTrackCount,
          trackList: mergedTrackList
        }
      });
    } catch (err: any) {
      sendJson(500, { error: err?.message || 'Internal error' });
    }
  };
}

function spotifyAlbumPlugin() {
  const middleware = spotifyAlbumMiddleware();
  return {
    name: 'spotify-album-proxy',
    configureServer(server: any) {
      server.middlewares.use('/api/spotify-album', middleware);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use('/api/spotify-album', middleware);
    }
  };
}

export default defineConfig(({ command, mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      base: command === 'build' ? './' : '/',
      worker: {
        format: 'es',
      },
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), tailwindcss(), spotifyAlbumPlugin()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY || ''),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY || '')
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        target: 'es2020',
        chunkSizeWarningLimit: 1500,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (!id.includes('node_modules')) return undefined;
              if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
                return 'vendor-react';
              }
              if (id.includes('/firebase/') || id.includes('/@firebase/')) {
                return 'vendor-firebase';
              }
              if (id.includes('/@google/genai/')) {
                return 'vendor-genai';
              }
              if (id.includes('/motion/') || id.includes('/framer-motion/')) {
                return 'vendor-motion';
              }
              if (id.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              return undefined;
            }
          }
        }
      }
    };
});
