import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function spotifyAlbumPlugin() {
  return {
    name: 'spotify-album-proxy',
    configureServer(server: any) {
      server.middlewares.use('/api/spotify-album', async (req: any, res: any) => {
        try {
          const urlObj = new URL(req.url, 'http://localhost:3000');
          const rawUrl = urlObj.searchParams.get('url') || urlObj.searchParams.get('id') || '';
          const match = rawUrl.match(/(?:album[\/:])([a-zA-Z0-9]{22})/i) || rawUrl.match(/^([a-zA-Z0-9]{22})$/);
          const albumId = match ? match[1] : null;

          if (!albumId) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Valid Spotify Album ID or URL required' }));
            return;
          }

          const embedUrl = `https://open.spotify.com/embed/album/${albumId}`;
          const response = await fetch(embedUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
          });

          if (!response.ok) {
            res.statusCode = response.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Spotify embed returned status ${response.status}` }));
            return;
          }

          const html = await response.text();
          const scriptMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);

          if (!scriptMatch) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Failed to extract Spotify album data from embed' }));
            return;
          }

          const parsed = JSON.parse(scriptMatch[1]);
          const entity = parsed?.props?.pageProps?.state?.data?.entity;

          if (!entity) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Entity data not found in Spotify response' }));
            return;
          }

          const images = entity.visualIdentity?.image || [];
          const bestImage = images.length > 0 
            ? images.reduce((prev: any, curr: any) => ((curr.maxWidth || 0) > (prev.maxWidth || 0) ? curr : prev), images[0]).url 
            : null;

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            entity: {
              id: entity.id || albumId,
              title: entity.title || entity.name,
              artist: entity.subtitle,
              coverArt: bestImage,
              trackList: entity.trackList || []
            }
          }));
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Internal error' }));
        }
      });
    }
  };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      base: '/Agora-Music-sim/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), tailwindcss(), spotifyAlbumPlugin()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: {
        target: 'esnext',
        chunkSizeWarningLimit: 1200,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (id.includes('node_modules')) {
                if (id.includes('firebase')) return 'vendor-firebase';
                if (id.includes('lucide-react')) return 'vendor-icons';
                if (id.includes('react') || id.includes('scheduler')) return 'vendor-react';
                if (id.includes('canvas-confetti')) return 'vendor-confetti';
                return 'vendor-libs';
              }
            }
          }
        }
      }
    };
});
