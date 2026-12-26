import { Genre } from '../../types';

export interface SpotifyImportedTrack {
  id: string;
  trackNumber: number;
  title: string;
  duration: string; // e.g. "3:24"
  durationMs: number;
  genre: Genre;
  featuredArtists: string[];
  isExplicit: boolean;
  previewUrl?: string | null;
  selected: boolean;
  originalTitle?: string;
  originalFeaturedArtists?: string[];
}

export interface SpotifyImportedAlbum {
  id: string;
  title: string;
  artistName: string;
  originalArtistName?: string;
  coverArt: string | null;
  genre: Genre;
  detectedGenre: string;
  tracks: SpotifyImportedTrack[];
  totalDurationFormatted: string;
  source: 'spotify' | 'itunes' | 'gemini' | 'preset';
}

export interface PresetAlbumOption {
  title: string;
  artist: string;
  spotifyUrl: string;
  genre: Genre;
  coverArt: string;
  description: string;
}

export const PRESET_SPOTIFY_ALBUMS: PresetAlbumOption[] = [
  {
    title: 'Midnights',
    artist: 'Taylor Swift',
    spotifyUrl: 'https://open.spotify.com/album/151w1FgRZfnKZA9FEcg9Z3',
    genre: Genre.POP,
    coverArt: 'https://image-cdn-ak.spotifycdn.com/image/ab67616d0000b273bb54dde68cd23e2a268ae0f5',
    description: '13 Tracks • Pop / Synth-Pop'
  },
  {
    title: 'Starboy',
    artist: 'The Weeknd',
    spotifyUrl: 'https://open.spotify.com/album/2ODvWsOgouMbaA5xf0RkJe',
    genre: Genre.RB,
    coverArt: 'https://image-cdn-ak.spotifycdn.com/image/ab67616d0000b2734718e2b124f79258be7bc452',
    description: '18 Tracks • R&B / Pop'
  },
  {
    title: 'IGOR',
    artist: 'Tyler, The Creator',
    spotifyUrl: 'https://open.spotify.com/album/5zi7WsKlIiUXv09tbGLKsE',
    genre: Genre.RAP,
    coverArt: 'https://image-cdn-fa.spotifycdn.com/image/ab67616d0000b27330a635de2bb0caa4e26f6abb',
    description: '12 Tracks • Rap / Hip-Hop'
  },
  {
    title: 'Un Verano Sin Ti',
    artist: 'Bad Bunny',
    spotifyUrl: 'https://open.spotify.com/album/3RQQmkQEvNCY4prGKE6oc5',
    genre: Genre.LATIN,
    coverArt: 'https://image-cdn-ak.spotifycdn.com/image/ab67616d0000b27349d694203245f241a1bcaa72',
    description: '23 Tracks • Latin / Reggaeton'
  },
  {
    title: 'Global Warming',
    artist: 'Pitbull',
    spotifyUrl: 'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
    genre: Genre.POP,
    coverArt: 'https://image-cdn-fa.spotifycdn.com/image/ab67616d0000b2732c5b24ecfa39523a75c993c4',
    description: '18 Tracks • Pop / Dance'
  }
];

export interface ParsedSpotifyInput {
  type: 'album' | 'track' | 'unknown';
  id: string | null;
  isShortLink: boolean;
}

export function parseSpotifyInput(input: string): ParsedSpotifyInput {
  const clean = input.trim();
  const albumMatch = clean.match(/(?:album[\/:])([a-zA-Z0-9]{22})/i);
  if (albumMatch) return { type: 'album', id: albumMatch[1], isShortLink: false };

  const trackMatch = clean.match(/(?:track[\/:])([a-zA-Z0-9]{22})/i);
  if (trackMatch) return { type: 'track', id: trackMatch[1], isShortLink: false };

  const bareId = clean.match(/^([a-zA-Z0-9]{22})$/);
  if (bareId) return { type: 'unknown', id: bareId[1], isShortLink: false };

  const isShortLink = /(?:https?:\/\/)?(?:www\.)?(?:spotify\.link|spoti\.fi)\/[a-zA-Z0-9]+/i.test(clean);
  return { type: 'unknown', id: null, isShortLink };
}

export function extractSpotifyAlbumId(input: string): string | null {
  return parseSpotifyInput(input).id;
}

export function formatMsToDuration(ms: number): string {
  if (!ms || isNaN(ms) || ms <= 0) return '3:00';
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

export function mapToGameGenre(genreStr?: string, fallback: Genre = Genre.POP): Genre {
  if (!genreStr) return fallback;
  const g = genreStr.toLowerCase();
  if (g.includes('hip-hop') || g.includes('hip hop') || g.includes('rap') || g.includes('trap')) return Genre.RAP;
  if (g.includes('r&b') || g.includes('r and b') || g.includes('soul') || g.includes('funk') || g.includes('rnb')) return Genre.RB;
  if (g.includes('k-pop') || g.includes('kpop') || g.includes('korean')) return Genre.KPOP;
  if (g.includes('latin') || g.includes('reggaeton') || g.includes('bachata') || g.includes('salsa') || g.includes('urbano')) return Genre.LATIN;
  if (g.includes('afro') || g.includes('amapiano') || g.includes('afrobeats') || g.includes('afropop') || g.includes('nigerian')) return Genre.AFROBEATS;
  if (g.includes('country') || g.includes('americana') || g.includes('bluegrass')) return Genre.COUNTRY;
  if (g.includes('electronic') || g.includes('dance') || g.includes('edm') || g.includes('house') || g.includes('techno') || g.includes('synth')) return Genre.ELECTRONIC;
  if (g.includes('metal') || g.includes('hard rock') || g.includes('punk') || g.includes('rock') || g.includes('grunge')) return Genre.ROCK;
  if (g.includes('indie') || g.includes('folk')) return Genre.INDIE;
  if (g.includes('alternative') || g.includes('alt-rock') || g.includes('alt pop') || g.includes('grunge')) return Genre.ALTERNATIVE;
  if (g.includes('pop')) return Genre.POP;
  return fallback;
}

function normalizeForMatch(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function stripEditionSuffix(title: string): string {
  return String(title || '')
    .replace(/\s*-\s*(?:single|ep)\s*$/i, '')
    .replace(/\s*[\(\[](?:deluxe|expanded|extended|bonus|anniversary|collector'?s?|special|standard|complete|explicit|clean|remastered|taylor'?s version|from the vault)[^\)\]]*[\)\]]\s*/gi, ' ')
    .trim();
}

function isLikelyImpostorAlbum(candidateName: string, searchTitle: string): boolean {
  const c = candidateName.toLowerCase();
  const s = searchTitle.toLowerCase();
  const impostorKeywords = [
    'karaoke',
    'piano cover',
    'piano version',
    'piano instrumental',
    'instrumental',
    'tribute to',
    'originally performed by',
    'lullaby',
    'music box',
    '8d audio',
    'soundtrack from the',
    'broadway cast',
    'violin cover',
    'acoustic cover',
    'made famous by',
  ];
  return impostorKeywords.some((kw) => c.includes(kw) && !s.includes(kw));
}

function splitArtistCredits(creditStr: string, knownArtistNames: string[] = []): string[] {
  let remaining = String(creditStr || '').trim();
  if (!remaining) return [];
  const extracted: string[] = [];

  // Preserve known multi-word/comma artist names (e.g. "Tyler, The Creator", "Hall & Oates") before splitting
  const sortedKnown = [...knownArtistNames]
    .filter((n) => n && n.trim().length > 0)
    .sort((a, b) => b.length - a.length);

  for (const name of sortedKnown) {
    const idx = remaining.toLowerCase().indexOf(name.toLowerCase());
    if (idx !== -1) {
      extracted.push(name.trim());
      remaining = `${remaining.slice(0, idx)}, ${remaining.slice(idx + name.length)}`;
    }
  }

  const pieces = remaining
    .split(/[,;&]|\band\b|\bx\b/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return [...extracted, ...pieces];
}

export function extractFeaturedArtists(
  trackTitle: string,
  subtitle?: string,
  albumArtist?: string,
  explicitFeatures?: string[]
): { cleanTitle: string; featuredArtists: string[] } {
  const featMatch = trackTitle.match(/[\(\[](?:feat\.|ft\.|featuring)\s+([^\)\]]+)[\)\]]/i);
  let cleanTitle = trackTitle;
  const featured = new Set<string>();
  const mainArtistNorm = normalizeForMatch(albumArtist || '');
  const mainParts = albumArtist
    ? albumArtist
        .split(/\s*,\s*|\s*&\s*|\s+\band\b\s+/i)
        .map((n) => normalizeForMatch(n))
        .filter(Boolean)
    : [];
  const mainSet = new Set([mainArtistNorm, ...mainParts].filter(Boolean));

  const isMainArtist = (name: string): boolean => {
    const norm = normalizeForMatch(name);
    if (!norm) return true;
    return mainSet.has(norm);
  };

  if (featMatch) {
    cleanTitle = trackTitle.replace(/[\(\[](?:feat\.|ft\.|featuring)\s+[^\)\]]+[\)\]]/i, '').trim();
    const names = featMatch[1].split(/[,&]|\band\b/i).map((n) => n.trim()).filter(Boolean);
    names.forEach((n) => {
      if (!isMainArtist(n)) featured.add(n);
    });
  }

  if (Array.isArray(explicitFeatures)) {
    explicitFeatures.forEach((n) => {
      const trimmed = String(n || '').trim();
      if (trimmed && !isMainArtist(trimmed)) featured.add(trimmed);
    });
  }

  if (subtitle && albumArtist) {
    const subTrimmed = subtitle.trim();
    if (normalizeForMatch(subTrimmed) !== mainArtistNorm) {
      // Remove the exact albumArtist string first so names like "Tyler, The Creator" never split into fake features
      const knownList = [albumArtist, ...Array.from(featured)];
      const credits = splitArtistCredits(subTrimmed, knownList);
      credits.forEach((a) => {
        if (a.length > 1 && !isMainArtist(a)) {
          featured.add(a);
        }
      });
    }
  }

  return { cleanTitle, featuredArtists: Array.from(featured) };
}

function artistsRoughlyMatch(candidateArtist: string, targetArtist: string): boolean {
  const cNorm = normalizeForMatch(candidateArtist);
  const tNorm = normalizeForMatch(targetArtist);
  if (!cNorm || !tNorm) return false;
  if (cNorm === tNorm || cNorm.includes(tNorm) || tNorm.includes(cNorm)) return true;

  const targetTokens = targetArtist
    .split(/[,&]|\band\b/i)
    .map((p) => normalizeForMatch(p))
    .filter((p) => p.length >= 2);
  return targetTokens.some((tok) => cNorm.includes(tok));
}

const EDITION_KEYWORDS = [
  'deluxe',
  'super deluxe',
  'expanded',
  'extended',
  'anniversary',
  'collector',
  'platinum',
  'complete',
  'ultimate',
  'bonus',
  'special edition',
  '3am edition',
  'til dawn',
  'late night',
  'anthology',
  'acoustic',
  'live',
  'remix',
  'remixes',
  'sped up',
  'slowed',
  'reverb',
  'commentary',
  'track by track',
  'radio edit',
  'clean',
  'taylor\'s version',
  'from the vault',
  're-recorded',
  'reissue',
];

function scoreItunesAlbumCandidate(
  match: any,
  albumTitle: string,
  artistName?: string,
  expectedTrackCount?: number
): number {
  const rawName = String(match?.collectionName || '');
  const rawArtist = String(match?.artistName || '');
  const trackCount = Number(match?.trackCount || 0);
  const explicitness = String(match?.collectionExplicitness || '').toLowerCase();

  if (!rawName || trackCount <= 0) return -9999;

  const normQuery = normalizeForMatch(albumTitle);
  const normBaseQuery = normalizeForMatch(stripEditionSuffix(albumTitle));
  const normCand = normalizeForMatch(rawName);
  const normBaseCand = normalizeForMatch(stripEditionSuffix(rawName));

  let score = 0;

  if (normCand === normQuery) score += 160;
  else if (normBaseCand === normBaseQuery && normBaseQuery.length > 0) score += 60;
  else if (normQuery && normCand.includes(normQuery)) score += 30;
  else if (normBaseQuery && normBaseCand.includes(normBaseQuery)) score += 20;
  else score -= 60;

  const lowerCand = rawName.toLowerCase();
  const lowerQuery = albumTitle.toLowerCase();
  for (const kw of EDITION_KEYWORDS) {
    const inCand = lowerCand.includes(kw);
    const inQuery = lowerQuery.includes(kw);
    if (inCand && inQuery) {
      score += 45;
    } else if (inCand !== inQuery) {
      // Strongly penalize picking a different edition (e.g. Deluxe vs Standard, Acoustic, Live, Commentary)
      score -= 85;
    }
  }

  // When two otherwise-identical albums exist (Explicit vs Clean), prefer the Explicit release
  if (explicitness === 'explicit') score += 8;
  else if (explicitness === 'cleaned') score -= 12;

  if (artistName && artistName.trim() && artistName !== 'Artist' && artistName !== 'Unknown Artist') {
    if (normalizeForMatch(rawArtist) === normalizeForMatch(artistName)) {
      score += 150;
    } else if (artistsRoughlyMatch(rawArtist, artistName)) {
      score += 95;
    } else {
      score -= 220;
    }
  }

  if (isLikelyImpostorAlbum(rawName, albumTitle)) {
    score -= 260;
  }

  const isSingleEntry = /\s*-\s*single$/i.test(rawName);
  if (expectedTrackCount && expectedTrackCount > 0) {
    if (trackCount === expectedTrackCount) {
      score += 120;
    } else {
      const diff = Math.abs(trackCount - expectedTrackCount);
      score -= Math.min(140, 20 + diff * 6);
    }
    if (expectedTrackCount > 3 && isSingleEntry) score -= 120;
  } else {
    // When track count is unknown, prefer full albums over 1-track pre-release singles or samplers
    if (isSingleEntry) score -= 85;
    if (/\bsampler\b/i.test(rawName) && !/\bsampler\b/i.test(albumTitle)) score -= 80;
    if (trackCount >= 8) score += 30;
    else if (trackCount >= 4) score += 12;
    else if (trackCount === 1) score -= 60;
  }

  return score;
}

/**
 * Queries iTunes Search API (has open CORS) to look up accurate album metadata, genre, and collectionId.
 * Uses multi-candidate scoring to avoid matching tributes, samplers, singles, or wrong artists.
 */
export async function fetchGenreFromItunes(
  albumTitle: string,
  artistName?: string,
  expectedTrackCount?: number
): Promise<{ genre: string; collectionId?: number; artwork?: string; artistName?: string; collectionName?: string; trackCount?: number } | null> {
  try {
    const cleanArtist = artistName && artistName !== 'Artist' && artistName !== 'Unknown Artist' ? artistName.trim() : '';
    const term = `${albumTitle} ${cleanArtist}`.trim();
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=album&limit=25`);
    if (!res.ok) return null;
    const json = await res.json();
    const results: any[] = Array.isArray(json.results) ? json.results : [];
    if (results.length === 0) return null;

    let bestMatch: any = null;
    let bestScore = -Infinity;

    for (const candidate of results) {
      const s = scoreItunesAlbumCandidate(candidate, albumTitle, cleanArtist || undefined, expectedTrackCount);
      if (s > bestScore) {
        bestScore = s;
        bestMatch = candidate;
      }
    }

    // If artist was known and every result strongly mismatched the artist, reject wrong-album matches
    if (!bestMatch || (cleanArtist && bestScore < 0)) {
      return null;
    }

    return {
      genre: bestMatch.primaryGenreName || 'Pop',
      collectionId: bestMatch.collectionId,
      artwork: bestMatch.artworkUrl100 ? bestMatch.artworkUrl100.replace('100x100bb', '640x640bb') : undefined,
      artistName: bestMatch.artistName,
      collectionName: bestMatch.collectionName,
      trackCount: bestMatch.trackCount
    };
  } catch {
    return null;
  }
}

/**
 * Fetches full sorted album tracklist from iTunes Lookup API (limit=200 so long/deluxe albums are never truncated).
 */
export async function fetchTracksFromItunes(collectionId: number, defaultGenre: Genre, albumArtist?: string): Promise<SpotifyImportedTrack[]> {
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${collectionId}&entity=song&limit=200`);
    if (!res.ok) return [];
    const json = await res.json();
    const rawTracks = (json.results || []).filter(
      (r: any) => r && r.wrapperType === 'track' && (!r.kind || r.kind === 'song')
    );

    // Sort reliably by disc number then track number so multi-disc/deluxe albums keep exact order
    rawTracks.sort((a: any, b: any) => {
      const discDiff = (Number(a.discNumber) || 1) - (Number(b.discNumber) || 1);
      if (discDiff !== 0) return discDiff;
      return (Number(a.trackNumber) || 0) - (Number(b.trackNumber) || 0);
    });

    const seenKeys = new Set<string>();
    const uniqueTracks = rawTracks.filter((t: any) => {
      const key = `${t.discNumber || 1}:${t.trackNumber || t.trackId || t.trackName}`;
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    });

    return uniqueTracks.map((t: any, index: number) => {
      const durationMs = t.trackTimeMillis || 180000;
      const { cleanTitle, featuredArtists } = extractFeaturedArtists(
        t.trackName || `Track ${index + 1}`,
        undefined,
        albumArtist || t.artistName
      );
      const trackGenre = mapToGameGenre(t.primaryGenreName, defaultGenre);
      return {
        id: `trk_${t.trackId || index}_${Date.now()}`,
        trackNumber: index + 1,
        title: cleanTitle,
        duration: formatMsToDuration(durationMs),
        durationMs,
        genre: trackGenre,
        featuredArtists,
        isExplicit: t.trackExplicitness === 'explicit',
        previewUrl: t.previewUrl || null,
        selected: true
      };
    });
  } catch {
    return [];
  }
}

async function fetchSingleTrackFromItunes(
  songTitle: string,
  artistHint?: string,
  fallbackGenre: Genre = Genre.POP
): Promise<{
  title: string;
  artistName: string;
  genre: string;
  durationMs: number;
  isExplicit: boolean;
  previewUrl: string | null;
  artwork?: string;
} | null> {
  try {
    const cleanArtist = artistHint && artistHint !== 'Artist' && artistHint !== 'Unknown Artist' ? artistHint.trim() : '';
    const query = `${songTitle} ${cleanArtist}`.trim();
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=15`);
    if (!res.ok) return null;
    const json = await res.json();
    const results: any[] = Array.isArray(json.results) ? json.results : [];
    if (results.length === 0) return null;

    const normTarget = normalizeForMatch(songTitle);
    const normBaseTarget = normalizeForMatch(stripEditionSuffix(songTitle));

    let best: any = null;
    let bestScore = -Infinity;

    for (const r of results) {
      if (r.wrapperType !== 'track' || (r.kind && r.kind !== 'song')) continue;
      const name = String(r.trackName || '');
      const artist = String(r.artistName || '');
      const normName = normalizeForMatch(name);
      const normBaseName = normalizeForMatch(stripEditionSuffix(name));

      let score = 0;
      if (normName === normTarget) score += 120;
      else if (normBaseName === normBaseTarget && normBaseTarget.length > 0) score += 90;
      else if (normTarget && normName.includes(normTarget)) score += 30;
      else score -= 60;

      if (cleanArtist) {
        if (normalizeForMatch(artist) === normalizeForMatch(cleanArtist)) score += 140;
        else if (artistsRoughlyMatch(artist, cleanArtist)) score += 95;
        else score -= 180;
      }

      if (isLikelyImpostorAlbum(name, songTitle)) score -= 220;

      if (score > bestScore) {
        bestScore = score;
        best = r;
      }
    }

    if (!best || (cleanArtist && bestScore < 0)) return null;

    return {
      title: best.trackName || songTitle,
      artistName: best.artistName || cleanArtist || 'Artist',
      genre: best.primaryGenreName || fallbackGenre,
      durationMs: best.trackTimeMillis || 180000,
      isExplicit: best.trackExplicitness === 'explicit',
      previewUrl: best.previewUrl || null,
      artwork: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb', '640x640bb') : undefined
    };
  } catch {
    return null;
  }
}

/**
 * Primary function to fetch and construct Spotify album or single track data
 */
export async function fetchSpotifyAlbum(input: string, fallbackGenre: Genre = Genre.POP): Promise<SpotifyImportedAlbum> {
  const parsed = parseSpotifyInput(input);
  const albumId = parsed.id;

  if (!albumId && !parsed.isShortLink) {
    // If not a standard URL, maybe it's a search term or album name
    const itunesInfo = await fetchGenreFromItunes(input.trim());
    if (itunesInfo && itunesInfo.collectionId) {
      const gameGenre = mapToGameGenre(itunesInfo.genre, fallbackGenre);
      const tracks = await fetchTracksFromItunes(itunesInfo.collectionId, gameGenre, itunesInfo.artistName);
      if (tracks.length > 0) {
        const totalMs = tracks.reduce((acc, t) => acc + t.durationMs, 0);
        return {
          id: `custom_${Date.now()}`,
          title: itunesInfo.collectionName || input.trim(),
          artistName: itunesInfo.artistName || 'Imported Artist',
          originalArtistName: itunesInfo.artistName || 'Imported Artist',
          coverArt: itunesInfo.artwork || null,
          genre: gameGenre,
          detectedGenre: itunesInfo.genre,
          tracks,
          totalDurationFormatted: formatMsToDuration(totalMs),
          source: 'itunes'
        };
      }
    }
    throw new Error('Please enter a valid Spotify album or track link (e.g., https://open.spotify.com/album/...)');
  }

  // Check preset matches
  const preset = albumId ? PRESET_SPOTIFY_ALBUMS.find((p) => p.spotifyUrl.includes(albumId)) : undefined;

  // 1. Try local proxy endpoint (supports both /album/ and /track/ links plus spotify.link short links)
  try {
    const params = new URLSearchParams();
    if (albumId) params.set('id', albumId);
    if (parsed.type !== 'unknown') params.set('type', parsed.type);
    params.set('url', input.trim());

    const proxyRes = await fetch(`/api/spotify-album?${params.toString()}`);
    const contentType = proxyRes.headers.get('content-type') || '';
    if (proxyRes.ok && contentType.includes('json')) {
      const data = await proxyRes.json();
      if (data.success && data.entity) {
        const entity = data.entity;
        const resolvedId = entity.id || albumId || `sp_${Date.now()}`;
        const isTrack = entity.type === 'track' || parsed.type === 'track';
        const albumTitle = entity.title || (isTrack ? 'Untitled Track' : 'Untitled Album');
        const artistName = entity.artist || (preset ? preset.artist : 'Unknown Artist');
        const coverArt = entity.coverArt || (preset ? preset.coverArt : null);
        const rawList: any[] = Array.isArray(entity.trackList) ? entity.trackList : [];
        const expectedTrackCount: number | undefined =
          typeof entity.expectedTrackCount === 'number' && entity.expectedTrackCount > 0
            ? entity.expectedTrackCount
            : undefined;

        if (isTrack) {
          const rawTrack = rawList[0] || entity;
          const explicitFeatures: string[] = Array.isArray(entity.featuredArtists) ? entity.featuredArtists : [];
          const { cleanTitle, featuredArtists } = extractFeaturedArtists(
            rawTrack.title || albumTitle,
            rawTrack.subtitle,
            artistName,
            explicitFeatures
          );

          const itunesSong = await fetchSingleTrackFromItunes(cleanTitle, artistName, fallbackGenre);
          const detectedGenreStr = itunesSong?.genre || (preset ? preset.genre : fallbackGenre);
          const trackGenre = mapToGameGenre(detectedGenreStr, fallbackGenre);
          const durationMs = rawTrack.duration || entity.duration || itunesSong?.durationMs || 180000;
          const previewUrl = rawTrack.audioPreview?.url || entity.audioPreview?.url || itunesSong?.previewUrl || null;

          const singleTrack: SpotifyImportedTrack = {
            id: `sp_trk_${resolvedId}_${Date.now()}`,
            trackNumber: 1,
            title: cleanTitle,
            duration: formatMsToDuration(durationMs),
            durationMs,
            genre: trackGenre,
            featuredArtists,
            isExplicit: Boolean(rawTrack.isExplicit ?? entity.isExplicit ?? itunesSong?.isExplicit),
            previewUrl,
            selected: true
          };

          return {
            id: resolvedId,
            title: cleanTitle,
            artistName,
            originalArtistName: artistName,
            coverArt: coverArt || itunesSong?.artwork || null,
            genre: trackGenre,
            detectedGenre: detectedGenreStr,
            tracks: [singleTrack],
            totalDurationFormatted: formatMsToDuration(durationMs),
            source: 'spotify'
          };
        }

        // Fetch genre + verified matching album from iTunes
        const itunesInfo = await fetchGenreFromItunes(albumTitle, artistName, expectedTrackCount || rawList.length || undefined);
        const detectedGenreStr = itunesInfo?.genre || (preset ? preset.genre : 'Pop');
        const albumGenre = mapToGameGenre(detectedGenreStr, fallbackGenre);

        const tracks: SpotifyImportedTrack[] = rawList.map((t: any, index: number) => {
          const durationMs = t.duration || 180000;
          const rawTitle = t.title || `Track ${index + 1}`;
          const { cleanTitle, featuredArtists } = extractFeaturedArtists(rawTitle, t.subtitle, artistName);
          return {
            id: `sp_${t.uid || index}_${index}_${Date.now()}`,
            trackNumber: index + 1,
            title: cleanTitle,
            duration: formatMsToDuration(durationMs),
            durationMs,
            genre: albumGenre,
            featuredArtists,
            isExplicit: Boolean(t.isExplicit),
            previewUrl: t.audioPreview?.url || null,
            selected: true
          };
        });

        // Use strictly-matched iTunes album to fill missing audio previews,
        // and ONLY when Spotify genuinely returned fewer tracks than expectedTrackCount (e.g. >100 track cap or 0 tracks),
        // fill missing tracks from an exact-edition, exact-count iTunes match so we never inject random versions.
        if (itunesInfo?.collectionId) {
          try {
            const itunesTracks = await fetchTracksFromItunes(itunesInfo.collectionId, albumGenre, artistName);
            if (itunesTracks.length > 0) {
              const isExactEditionMatch =
                normalizeForMatch(itunesInfo.collectionName || '') === normalizeForMatch(albumTitle) &&
                (!expectedTrackCount || itunesTracks.length === expectedTrackCount);
              const isArtistMatch =
                !artistName ||
                artistName === 'Unknown Artist' ||
                artistsRoughlyMatch(itunesInfo.artistName || '', artistName);

              if (tracks.length === 0 && isArtistMatch) {
                if (!expectedTrackCount || itunesTracks.length === expectedTrackCount || isExactEditionMatch) {
                  tracks.push(...itunesTracks);
                }
              } else if (tracks.length > 0) {
                const existingNorms = new Set(tracks.map((tr) => normalizeForMatch(tr.title)));
                tracks.forEach((track) => {
                  if (!track.previewUrl) {
                    const normT = normalizeForMatch(track.title);
                    const match = itunesTracks.find((it) => normalizeForMatch(it.title) === normT);
                    if (match?.previewUrl) {
                      track.previewUrl = match.previewUrl;
                    }
                  }
                });

                const spotifyIsTruncated = Boolean(expectedTrackCount && tracks.length < expectedTrackCount);
                if (spotifyIsTruncated && isArtistMatch && itunesTracks.length === expectedTrackCount) {
                  // Merge missing tracks at their exact album positions while preserving all Spotify-provided tracks
                  const merged: SpotifyImportedTrack[] = [];
                  const usedSpotifyIndices = new Set<number>();
                  for (let i = 0; i < itunesTracks.length; i++) {
                    const it = itunesTracks[i];
                    const normI = normalizeForMatch(it.title);
                    const existingIdx = tracks.findIndex(
                      (sp, spIdx) => !usedSpotifyIndices.has(spIdx) && normalizeForMatch(sp.title) === normI
                    );
                    if (existingIdx !== -1) {
                      usedSpotifyIndices.add(existingIdx);
                      merged.push({ ...tracks[existingIdx], trackNumber: merged.length + 1 });
                    } else if (normI && !existingNorms.has(normI)) {
                      existingNorms.add(normI);
                      merged.push({ ...it, trackNumber: merged.length + 1 });
                    }
                  }
                  tracks.forEach((sp, spIdx) => {
                    if (!usedSpotifyIndices.has(spIdx)) {
                      merged.push({ ...sp, trackNumber: merged.length + 1 });
                    }
                  });
                  tracks.length = 0;
                  tracks.push(...merged);
                } else if (
                  spotifyIsTruncated &&
                  isArtistMatch &&
                  isExactEditionMatch &&
                  itunesTracks.length > tracks.length
                ) {
                  for (const it of itunesTracks) {
                    const normI = normalizeForMatch(it.title);
                    if (normI && !existingNorms.has(normI)) {
                      existingNorms.add(normI);
                      tracks.push({
                        ...it,
                        trackNumber: tracks.length + 1
                      });
                    }
                  }
                }
              }
            }
          } catch {}
        }

        const totalMs = tracks.reduce((acc, t) => acc + t.durationMs, 0);

        return {
          id: resolvedId,
          title: albumTitle,
          artistName,
          originalArtistName: artistName,
          coverArt: coverArt || itunesInfo?.artwork || null,
          genre: albumGenre,
          detectedGenre: detectedGenreStr,
          tracks,
          totalDurationFormatted: formatMsToDuration(totalMs),
          source: 'spotify'
        };
      }
    }
  } catch (err) {
    // If local proxy failed (e.g. static hosting), continue to public fallbacks
    console.warn('Local spotify proxy failed, falling back to public APIs:', err);
  }

  // 2. Fallback: Spotify oEmbed (open CORS) + strictly-scored iTunes lookup
  if (albumId) {
    try {
      const isSingleTrack = parsed.type === 'track';
      const oembedEndpoint = isSingleTrack
        ? `https://open.spotify.com/oembed?url=https://open.spotify.com/track/${albumId}`
        : `https://open.spotify.com/oembed?url=https://open.spotify.com/album/${albumId}`;
      const oembedRes = await fetch(oembedEndpoint);
      if (oembedRes.ok) {
        const oembedData = await oembedRes.json();
        const oembedTitle = oembedData.title || (preset ? preset.title : (isSingleTrack ? 'Single' : 'Album'));
        const coverArt = oembedData.thumbnail_url || (preset ? preset.coverArt : null);
        const artistHint = oembedData.author_name || (preset ? preset.artist : undefined);

        if (isSingleTrack) {
          const { cleanTitle, featuredArtists } = extractFeaturedArtists(oembedTitle, undefined, artistHint);
          const itunesSong = await fetchSingleTrackFromItunes(cleanTitle, artistHint, fallbackGenre);
          const detectedGenre = itunesSong?.genre || (preset ? preset.genre : fallbackGenre);
          const trackGenre = mapToGameGenre(detectedGenre, fallbackGenre);
          const durationMs = itunesSong?.durationMs || 180000;
          const singleArtist = artistHint || itunesSong?.artistName || 'Artist';

          const singleTrack: SpotifyImportedTrack = {
            id: `sp_trk_${albumId}_${Date.now()}`,
            trackNumber: 1,
            title: cleanTitle,
            duration: formatMsToDuration(durationMs),
            durationMs,
            genre: trackGenre,
            featuredArtists,
            isExplicit: Boolean(itunesSong?.isExplicit),
            previewUrl: itunesSong?.previewUrl || null,
            selected: true
          };

          return {
            id: albumId,
            title: cleanTitle,
            artistName: singleArtist,
            originalArtistName: singleArtist,
            coverArt: coverArt || itunesSong?.artwork || null,
            genre: trackGenre,
            detectedGenre,
            tracks: [singleTrack],
            totalDurationFormatted: formatMsToDuration(durationMs),
            source: 'spotify'
          };
        }

        const itunesInfo = await fetchGenreFromItunes(oembedTitle, artistHint);
        const detectedGenre = itunesInfo?.genre || (preset ? preset.genre : 'Pop');
        const albumGenre = mapToGameGenre(detectedGenre, fallbackGenre);
        const detectedArtist = artistHint || itunesInfo?.artistName || 'Artist';

        if (itunesInfo && itunesInfo.collectionId) {
          const tracks = await fetchTracksFromItunes(itunesInfo.collectionId, albumGenre, detectedArtist);
          if (tracks.length > 0) {
            const totalMs = tracks.reduce((acc, t) => acc + t.durationMs, 0);
            return {
              id: albumId,
              title: oembedTitle,
              artistName: detectedArtist,
              originalArtistName: detectedArtist,
              coverArt: coverArt || itunesInfo.artwork || null,
              genre: albumGenre,
              detectedGenre,
              tracks,
              totalDurationFormatted: formatMsToDuration(totalMs),
              source: 'itunes'
            };
          }
        }
      }
    } catch (err) {
      console.warn('oEmbed + iTunes fallback failed:', err);
    }
  }

  // 3. Fallback: If it's a known preset
  if (preset && albumId) {
    const itunesInfo = await fetchGenreFromItunes(preset.title, preset.artist);
    if (itunesInfo && itunesInfo.collectionId) {
      const tracks = await fetchTracksFromItunes(itunesInfo.collectionId, preset.genre, preset.artist);
      if (tracks.length > 0) {
        const totalMs = tracks.reduce((acc, t) => acc + t.durationMs, 0);
        return {
          id: albumId,
          title: preset.title,
          artistName: preset.artist,
          originalArtistName: preset.artist,
          coverArt: preset.coverArt,
          genre: preset.genre,
          detectedGenre: itunesInfo.genre,
          tracks,
          totalDurationFormatted: formatMsToDuration(totalMs),
          source: 'preset'
        };
      }
    }
  }

  throw new Error('Unable to retrieve details from this Spotify link. Please ensure the link is a valid public Spotify album or track.');
}
