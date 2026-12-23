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

async function fetchSpotifyAlbumPageMeta(albumId: string): Promise<{ expectedTrackCount?: number; pageArtist?: string }> {
  try {
    const response = await fetch(`https://open.spotify.com/album/${albumId}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    if (!response.ok) return {};
    const html = await response.text();
    const ogDesc = html.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i)?.[1] || '';
    const countMatch = ogDesc.match(/(\d+)\s+songs?\b/i);
    const expectedTrackCount = countMatch ? parseInt(countMatch[1], 10) : undefined;
    const parts = ogDesc.split(/\s*·\s*/);
    const pageArtist = parts.length >= 2 && parts[0].trim() ? parts[0].trim() : undefined;
    return { expectedTrackCount, pageArtist };
  } catch {
    return {};
  }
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

      let entity: any = null;
      let resolvedType: 'album' | 'track' = tryTypes[0];

      for (const kind of tryTypes) {
        const found = await fetchSpotifyEmbedEntity(kind, target.id);
        if (found && (found.title || found.name)) {
          entity = found;
          resolvedType = kind;
          break;
        }
      }

      if (!entity) {
        sendJson(502, { error: 'Failed to extract Spotify data from link' });
        return;
      }

      const images = entity.visualIdentity?.image || [];
      const bestImage = images.length > 0
        ? images.reduce((prev: any, curr: any) => ((curr.maxWidth || 0) > (prev.maxWidth || 0) ? curr : prev), images[0]).url
        : null;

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

      const rawTrackList = Array.isArray(entity.trackList) ? entity.trackList : [];
      let expectedTrackCount: number | undefined;
      let pageArtist: string | undefined;

      // Verify full count if Spotify returned >= 100 tracks, no tracks, or no artist subtitle
      if (rawTrackList.length === 0 || rawTrackList.length >= 100 || !entity.subtitle) {
        const meta = await fetchSpotifyAlbumPageMeta(entity.id || target.id);
        expectedTrackCount = meta.expectedTrackCount;
        pageArtist = meta.pageArtist;
      }

      sendJson(200, {
        success: true,
        entity: {
          type: 'album',
          id: entity.id || target.id,
          title: entity.title || entity.name || 'Untitled Album',
          artist: entity.subtitle || pageArtist || 'Unknown Artist',
          coverArt: bestImage,
          expectedTrackCount,
          trackList: rawTrackList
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
