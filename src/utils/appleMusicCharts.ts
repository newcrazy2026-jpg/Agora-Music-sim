import { ArtistProfile, Song, Genre, ReleaseType } from '../../types';
import { REAL_ARTISTS, APPLE_MUSIC_TWEET_LOGO, getAIChartCoverArt } from '../../constants';

export interface AppleMusicCity {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  flag: string;
  headline: string;
  primaryGenres: { genre: Genre | string; boost: number }[];
  radioStationId?: string;
  radioStationName?: string;
}

export const APPLE_MUSIC_CITIES: AppleMusicCity[] = [
  {
    id: 'atlanta',
    name: 'Atlanta',
    country: 'United States',
    countryCode: 'USA',
    flag: '🇺🇸',
    headline: 'Trap & Hip-Hop Capital',
    primaryGenres: [
      { genre: Genre.RAP, boost: 2.6 },
      { genre: Genre.RB, boost: 1.9 },
      { genre: Genre.POP, boost: 1.1 }
    ],
    radioStationId: 'st-33',
    radioStationName: 'Vibe 93.3 (Atlanta)'
  },
  {
    id: 'chicago',
    name: 'Chicago',
    country: 'United States',
    countryCode: 'USA',
    flag: '🇺🇸',
    headline: 'Midwest Drill & Rap Hub',
    primaryGenres: [
      { genre: Genre.RAP, boost: 2.4 },
      { genre: Genre.RB, boost: 1.5 },
      { genre: Genre.POP, boost: 1.1 }
    ],
    radioStationId: 'st-101',
    radioStationName: 'WGCI 107.5 (Chicago)'
  },
  {
    id: 'nashville',
    name: 'Nashville',
    country: 'United States',
    countryCode: 'USA',
    flag: '🇺🇸',
    headline: 'Country Music Heartland',
    primaryGenres: [
      { genre: Genre.COUNTRY, boost: 3.2 },
      { genre: Genre.ROCK, boost: 1.3 },
      { genre: Genre.POP, boost: 1.0 }
    ],
    radioStationId: 'st-98',
    radioStationName: 'The Big 98 WSIX Nashville'
  },
  {
    id: 'dallas',
    name: 'Dallas',
    country: 'United States',
    countryCode: 'USA',
    flag: '🇺🇸',
    headline: 'Texas Country & Southern Rap',
    primaryGenres: [
      { genre: Genre.COUNTRY, boost: 2.7 },
      { genre: Genre.RAP, boost: 1.5 },
      { genre: Genre.ROCK, boost: 1.2 }
    ],
    radioStationId: 'st-35',
    radioStationName: 'Lone Star FM (Dallas)'
  },
  {
    id: 'new_york',
    name: 'New York',
    country: 'United States',
    countryCode: 'USA',
    flag: '🇺🇸',
    headline: 'East Coast Pop & Hip-Hop',
    primaryGenres: [
      { genre: Genre.POP, boost: 1.8 },
      { genre: Genre.RAP, boost: 1.7 },
      { genre: Genre.RB, boost: 1.6 }
    ],
    radioStationId: 'st-08',
    radioStationName: 'Hot 97 (NYC) & Z100'
  },
  {
    id: 'los_angeles',
    name: 'Los Angeles',
    country: 'United States',
    countryCode: 'USA',
    flag: '🇺🇸',
    headline: 'West Coast Pop & Urban',
    primaryGenres: [
      { genre: Genre.POP, boost: 1.9 },
      { genre: Genre.RAP, boost: 1.7 },
      { genre: Genre.RB, boost: 1.7 }
    ],
    radioStationId: 'st-22',
    radioStationName: 'Power 106 & KIIS FM'
  },
  {
    id: 'london',
    name: 'London',
    country: 'United Kingdom',
    countryCode: 'UK',
    flag: '🇬🇧',
    headline: 'UK Drill & Afrobeats Hub',
    primaryGenres: [
      { genre: Genre.AFROBEATS, boost: 2.6 },
      { genre: Genre.POP, boost: 1.8 },
      { genre: Genre.RAP, boost: 1.5 }
    ],
    radioStationId: 'st-20',
    radioStationName: '95.8 Capital FM (London Local)'
  },
  {
    id: 'lagos',
    name: 'Lagos',
    country: 'Nigeria',
    countryCode: 'NGA',
    flag: '🇳🇬',
    headline: 'Afrobeats Global Epicenter',
    primaryGenres: [
      { genre: Genre.AFROBEATS, boost: 3.5 },
      { genre: Genre.RB, boost: 1.7 },
      { genre: Genre.POP, boost: 1.2 }
    ],
    radioStationId: 'st-102',
    radioStationName: 'The Beat 99.9 FM (Lagos)'
  },
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    countryCode: 'FRA',
    flag: '🇫🇷',
    headline: 'French Pop & Electro',
    primaryGenres: [
      { genre: Genre.POP, boost: 2.0 },
      { genre: Genre.ELECTRONIC, boost: 1.8 },
      { genre: Genre.RAP, boost: 1.5 }
    ],
    radioStationId: 'st-105',
    radioStationName: 'NRJ 100.3 FM (Paris Local)'
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    countryCode: 'JPN',
    flag: '🇯🇵',
    headline: 'J-Pop, Rock & Global Hits',
    primaryGenres: [
      { genre: Genre.POP, boost: 2.0 },
      { genre: Genre.ROCK, boost: 1.8 },
      { genre: Genre.KPOP, boost: 1.5 }
    ],
    radioStationId: 'st-103',
    radioStationName: 'J-WAVE 81.3 FM (Tokyo)'
  },
  {
    id: 'seoul',
    name: 'Seoul',
    country: 'South Korea',
    countryCode: 'KOR',
    flag: '🇰🇷',
    headline: 'K-Pop & R&B Powerhouse',
    primaryGenres: [
      { genre: Genre.KPOP, boost: 3.2 },
      { genre: Genre.POP, boost: 1.7 },
      { genre: Genre.RB, boost: 1.5 }
    ],
    radioStationId: 'st-104',
    radioStationName: 'KBS Cool FM (Seoul)'
  }
];

export interface AppleMusicChartEntry {
  rank: number;
  lastRank: number | null;
  title: string;
  artistName: string;
  streams: number; // 100% paid subscribers
  coverArt: string | null;
  isPlayer: boolean;
  peak: number;
  id: string;
  genre?: string;
  cityBreakout?: string;
  billboardSePoints?: number;
  type: 'song' | 'album';
  releaseDateStr?: string;
}

export function getAppleMusicGenreMultiplier(genre: Genre | string, region = 'Global'): number {
  const g = String(genre).toLowerCase();
  const isUs = region === 'USA' || region === 'US';
  if (g.includes('rap') || g.includes('hip-hop')) return 1.45;
  if (g.includes('r&b') || g.includes('rb')) return 1.42;
  if (g.includes('country')) return isUs ? 1.65 : 0.95; // Country performs immensely on Apple Music US!
  if (g.includes('pop')) return 1.30;
  if (g.includes('afrobeats')) return 1.35;
  if (g.includes('k-pop') || g.includes('kpop')) return 1.15;
  return 1.0;
}

export function getAppleMusicCityMultiplier(cityId: string, genre: Genre | string): number {
  const city = APPLE_MUSIC_CITIES.find(c => c.id === cityId || c.name.toLowerCase() === cityId.toLowerCase());
  if (!city) return 1.0;
  const match = city.primaryGenres.find(p => p.genre === genre || String(p.genre).toLowerCase() === String(genre).toLowerCase());
  return match ? match.boost : 0.75;
}

export interface AppleMusicChartParams {
  artist: ArtistProfile;
  chartType: 'songs' | 'albums' | 'city' | 'genre';
  region?: string; // 'Global', 'USA', 'UK', 'Canada'
  cityId?: string; // e.g. 'atlanta', 'nashville'
  genre?: 'Rap' | 'Pop' | 'Country' | 'R&B';
  seedDay?: number;
}

export function generateAppleMusicChartData(params: AppleMusicChartParams): AppleMusicChartEntry[] {
  const { artist, chartType, region = 'Global', cityId = 'atlanta', genre, seedDay } = params;

  const currentTotalDays = seedDay !== undefined 
    ? seedDay 
    : ((artist.currentYear * 365) + (artist.currentMonth * 30) + artist.currentDay);

  const entries: AppleMusicChartEntry[] = [];
  const selectedCity = APPLE_MUSIC_CITIES.find(c => c.id === cityId || c.name.toLowerCase() === cityId.toLowerCase()) || APPLE_MUSIC_CITIES[0];

  // Base scale for Apple Music (paid streaming only)
  let maxStreams = 4500000;
  let minStreams = 180000;
  let regionFactor = 1.0;

  if (region === 'USA') {
    maxStreams = 2800000;
    minStreams = 120000;
    regionFactor = 0.55;
  } else if (region === 'UK') {
    maxStreams = 750000;
    minStreams = 45000;
    regionFactor = 0.16;
  } else if (region === 'Canada') {
    maxStreams = 550000;
    minStreams = 35000;
    regionFactor = 0.12;
  }

  if (chartType === 'city') {
    maxStreams = Math.floor(maxStreams * 0.18);
    minStreams = Math.floor(minStreams * 0.12);
  }

  // 1. Prepare Player Entries
  if (chartType === 'albums') {
    // Collect released album projects
    const albumMap = new Map<string, { title: string; cover: string | null; songs: Song[]; streams: number }>();
    (artist.songs || []).filter(s => s.status === 'Released' && s.projectTitle).forEach(s => {
      const pTitle = s.projectTitle!;
      if (!albumMap.has(pTitle)) {
        albumMap.set(pTitle, {
          title: pTitle,
          cover: s.coverArt || artist.profilePic,
          songs: [],
          streams: 0
        });
      }
      const data = albumMap.get(pTitle)!;
      data.songs.push(s);
      const appleGains = s.dailyAppleMusicStreamGains || [];
      const latestAmGain = appleGains.length > 0 ? appleGains[appleGains.length - 1] : Math.floor((s.dailyStreamGains?.[s.dailyStreamGains.length - 1] || 1000) * 0.55);
      data.streams += latestAmGain;
    });

    albumMap.forEach((albumData, title) => {
      // Check genre filter if applicable
      const leadSong = albumData.songs[0];
      const leadGenre = leadSong?.genre;
      if (genre && leadGenre !== genre && String(leadGenre).toLowerCase() !== genre.toLowerCase()) {
        return;
      }

      let amStreams = albumData.streams;
      if (region === 'USA') amStreams = Math.floor(amStreams * 0.65);
      else if (region === 'UK') amStreams = Math.floor(amStreams * 0.15);

      entries.push({
        rank: 0,
        lastRank: null,
        title: title,
        artistName: artist.name,
        streams: Math.max(1, amStreams),
        coverArt: albumData.cover,
        isPlayer: true,
        peak: 1,
        id: `player-am-album-${title}`,
        type: 'album',
        genre: String(leadGenre || 'Pop'),
        billboardSePoints: Math.round(amStreams / 1250)
      });
    });
  } else {
    // Songs / City / Genre
    (artist.songs || [])
      .filter(s => s.status === 'Released')
      .forEach(s => {
        // Genre check
        if (chartType === 'genre' && genre) {
          const sGenre = String(s.genre).toLowerCase();
          const target = genre.toLowerCase();
          if (!sGenre.includes(target) && (target === 'rap' ? !sGenre.includes('hip-hop') : true)) {
            return;
          }
        }

        const appleGains = s.dailyAppleMusicStreamGains || [];
        const baseAmGain = appleGains.length > 0 
          ? appleGains[appleGains.length - 1] 
          : Math.floor((s.dailyStreamGains?.[s.dailyStreamGains.length - 1] || (s.streams / 30)) * 0.55);

        let finalAmStreams = baseAmGain;

        if (chartType === 'city') {
          const cityMult = getAppleMusicCityMultiplier(selectedCity.id, s.genre);
          finalAmStreams = Math.floor(baseAmGain * 0.12 * cityMult);
        } else if (region === 'USA') {
          finalAmStreams = Math.floor(baseAmGain * 0.62 * getAppleMusicGenreMultiplier(s.genre, 'USA'));
        } else if (region === 'UK') {
          finalAmStreams = Math.floor(baseAmGain * 0.15 * getAppleMusicGenreMultiplier(s.genre, 'UK'));
        } else if (region === 'Canada') {
          finalAmStreams = Math.floor(baseAmGain * 0.12 * getAppleMusicGenreMultiplier(s.genre, 'Canada'));
        } else {
          finalAmStreams = Math.floor(baseAmGain * getAppleMusicGenreMultiplier(s.genre, 'Global'));
        }

        const prevRank = chartType === 'city' 
          ? (s.appleMusicCityPeaks?.[selectedCity.name] || null) 
          : (s.peakGlobalAppleMusicRank || null);

        entries.push({
          rank: 0,
          lastRank: prevRank ? Math.min(100, prevRank + (Math.floor(currentTotalDays % 4) - 2)) : null,
          title: s.title,
          artistName: s.artistName || artist.name,
          streams: Math.max(1, finalAmStreams),
          coverArt: s.coverArt || s.originalCoverArt || artist.profilePic,
          isPlayer: true,
          peak: prevRank || 1,
          id: `player-am-song-${s.id}`,
          type: 'song',
          genre: String(s.genre),
          cityBreakout: chartType === 'city' ? selectedCity.name : undefined,
          billboardSePoints: Math.round(finalAmStreams / 1250) // Apple Music 100% paid streams!
        });
      });
  }

  // 2. Generate AI Competitor Entries using authentic songs and albums
  const aiPoolSize = 130;
  const albumsCapableArtists = REAL_ARTISTS.filter(a => Array.isArray(a.albums) && a.albums.length > 0);
  const songsCapableArtists = REAL_ARTISTS.filter(a => Array.isArray(a.songs) && a.songs.length > 0);
  const usedItemsPerArtist = new Map<string, Set<string>>();

  for (let i = 0; i < aiPoolSize; i++) {
    const seed = (currentTotalDays * 13 + i * 17) % 1000;
    const sourceList = chartType === 'albums' ? albumsCapableArtists : songsCapableArtists;
    const artistIndex = (i * 7 + Math.floor(currentTotalDays / 2)) % sourceList.length;
    let aiArtist = sourceList[artistIndex];

    if (!usedItemsPerArtist.has(aiArtist.name)) {
      usedItemsPerArtist.set(aiArtist.name, new Set());
    }
    let used = usedItemsPerArtist.get(aiArtist.name)!;

    let title = '';
    if (chartType === 'albums') {
      let unusedAlbums = (aiArtist.albums || []).filter(a => !used.has(a));
      if (unusedAlbums.length === 0) {
        const backup = albumsCapableArtists.find(ra => {
          const raUsed = usedItemsPerArtist.get(ra.name);
          return (ra.albums || []).some(a => !raUsed?.has(a));
        });
        if (backup) {
          aiArtist = backup;
          if (!usedItemsPerArtist.has(aiArtist.name)) usedItemsPerArtist.set(aiArtist.name, new Set());
          used = usedItemsPerArtist.get(aiArtist.name)!;
          unusedAlbums = (aiArtist.albums || []).filter(a => !used.has(a));
        }
      }
      const pool = unusedAlbums.length > 0 ? unusedAlbums : (aiArtist.albums || []);
      title = pool[(i + Math.floor(currentTotalDays / 3)) % pool.length];
      used.add(title);
    } else {
      let unusedSongs = (aiArtist.songs || []).filter(s => !used.has(s));
      if (unusedSongs.length === 0) {
        const backup = songsCapableArtists.find(ra => {
          const raUsed = usedItemsPerArtist.get(ra.name);
          return (ra.songs || []).some(s => !raUsed?.has(s));
        });
        if (backup) {
          aiArtist = backup;
          if (!usedItemsPerArtist.has(aiArtist.name)) usedItemsPerArtist.set(aiArtist.name, new Set());
          used = usedItemsPerArtist.get(aiArtist.name)!;
          unusedSongs = (aiArtist.songs || []).filter(s => !used.has(s));
        }
      }
      const pool = unusedSongs.length > 0 ? unusedSongs : (aiArtist.songs || []);
      title = pool[(i + Math.floor(currentTotalDays / 3)) % pool.length];
      used.add(title);
    }

    // Determine genre for AI entry
    let aiGenre: Genre = Genre.POP;
    if (i % 5 === 0) aiGenre = Genre.RAP;
    else if (i % 5 === 1) aiGenre = Genre.COUNTRY;
    else if (i % 5 === 2) aiGenre = Genre.RB;
    else if (i % 5 === 3) aiGenre = Genre.POP;
    else aiGenre = Genre.AFROBEATS;

    // Filter AI if genre chart
    if (chartType === 'genre' && genre) {
      aiGenre = genre === 'Rap' ? Genre.RAP : genre === 'Country' ? Genre.COUNTRY : genre === 'R&B' ? Genre.RB : Genre.POP;
    }

    // Curve calculation
    const rankFraction = 1 - (i / aiPoolSize);
    let base = minStreams + Math.pow(rankFraction, 4.2) * (maxStreams - minStreams);

    // Apply city / genre weight to AI
    if (chartType === 'city') {
      base *= getAppleMusicCityMultiplier(selectedCity.id, aiGenre);
    } else {
      base *= getAppleMusicGenreMultiplier(aiGenre, region);
    }

    const jitter = 0.94 + ((seed % 12) / 100);
    const aiStreams = Math.floor(base * jitter);
    const estimatedLastRank = Math.max(1, Math.min(100, (i + 1) + ((seed % 7) - 3)));

    entries.push({
      rank: 0,
      lastRank: estimatedLastRank,
      title,
      artistName: aiArtist.name,
      streams: aiStreams,
      coverArt: getAIChartCoverArt(aiArtist.name, APPLE_MUSIC_TWEET_LOGO, title, chartType === 'albums'),
      isPlayer: false,
      peak: Math.min(estimatedLastRank, i + 1),
      id: `ai-am-${chartType}-${i}`,
      type: chartType === 'albums' ? 'album' : 'song',
      genre: String(aiGenre),
      billboardSePoints: Math.round(aiStreams / 1250)
    });
  }

  // 3. Sort by Streams descending
  entries.sort((a, b) => b.streams - a.streams);

  // 4. Assign Ranks (Top 100)
  entries.forEach((entry, idx) => {
    entry.rank = idx + 1;
    if (entry.lastRank === null && entry.rank > 100) {
      entry.lastRank = null;
    }
  });

  return entries.slice(0, 100);
}
