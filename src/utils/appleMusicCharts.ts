import { ArtistProfile, Song, Genre } from '../../types';
import { APPLE_MUSIC_TWEET_LOGO, getAIChartCoverArt } from '../../constants';
import { getDeduplicatedRealSongs, getDeduplicatedRealAlbums, rankCatalogForWeek, normalizeSlug } from './aiChartEngine';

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
      else if (region === 'Canada') amStreams = Math.floor(amStreams * 0.12);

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

  // 2. Generate AI Competitor Entries using deduplicated authentic songs and albums
  const aiPoolSize = 130;
  const weekNumber = Math.floor(currentTotalDays / 7);
  const prevWeekNumber = Math.floor(Math.max(0, currentTotalDays - 1) / 7);
  const amChartKey = `am-${chartType}-${region.toLowerCase()}-${cityId || ''}-${genre || ''}`;
  const amGenreFilter =
    chartType === 'genre' && genre
      ? (genre === 'Rap' ? Genre.RAP : genre === 'Country' ? Genre.COUNTRY : undefined)
      : undefined;

  const amPool = chartType === 'albums' ? getDeduplicatedRealAlbums() : getDeduplicatedRealSongs();
  const prevRankedAm = rankCatalogForWeek(amPool, {
    chartKey: amChartKey,
    weekNumber: prevWeekNumber,
    limit: aiPoolSize,
    genreFilter: amGenreFilter,
    isUk: region === 'UK',
    isCanada: region === 'Canada',
    isGlobal: region === 'Global',
  });
  const prevAmRankMap = new Map<string, number>();
  prevRankedAm.forEach((c, idx) => {
    prevAmRankMap.set(`${c.item.artistName.toLowerCase()}::${c.item.title.toLowerCase()}`, idx + 1);
  });

  const rankedAm = rankCatalogForWeek(amPool, {
    chartKey: amChartKey,
    weekNumber,
    limit: aiPoolSize,
    genreFilter: amGenreFilter,
    isUk: region === 'UK',
    isCanada: region === 'Canada',
    isGlobal: region === 'Global',
  });

  rankedAm.forEach((candidate, i) => {
    const { item, isNewReleaseThisWeek } = candidate;
    const seed = (currentTotalDays * 13 + i * 17) % 1000;
    const tagLower = item.genreTag.toLowerCase();

    let aiGenre: Genre = Genre.POP;
    if (tagLower.includes('rap') || tagLower.includes('hip')) aiGenre = Genre.RAP;
    else if (tagLower.includes('country') || tagLower.includes('folk')) aiGenre = Genre.COUNTRY;
    else if (tagLower.includes('r&b')) aiGenre = Genre.RB;
    else if (tagLower.includes('afrobeats')) aiGenre = Genre.AFROBEATS;
    else if (tagLower.includes('k-pop')) aiGenre = Genre.KPOP;

    if (chartType === 'genre' && genre) {
      aiGenre = genre === 'Rap' ? Genre.RAP : genre === 'Country' ? Genre.COUNTRY : genre === 'R&B' ? Genre.RB : Genre.POP;
    }

    const rankFraction = 1 - (i / Math.max(1, rankedAm.length));
    let base = minStreams + Math.pow(rankFraction, 4.2) * (maxStreams - minStreams);

    if (chartType === 'city') {
      base *= getAppleMusicCityMultiplier(selectedCity.id, aiGenre);
    } else {
      base *= getAppleMusicGenreMultiplier(aiGenre, region);
    }

    const jitter = 0.94 + ((seed % 12) / 100);
    const aiStreams = Math.floor(base * jitter * (isNewReleaseThisWeek ? 1.06 : 1));
    const itemKey = `${item.artistName.toLowerCase()}::${item.title.toLowerCase()}`;
    const prevR = prevAmRankMap.get(itemKey);
    const estimatedLastRank = (prevR && prevR <= 100 && !isNewReleaseThisWeek) ? prevR : null;

    entries.push({
      rank: 0,
      lastRank: estimatedLastRank,
      title: item.title,
      artistName: item.artistName,
      streams: aiStreams,
      coverArt: getAIChartCoverArt(item.artistName, APPLE_MUSIC_TWEET_LOGO, item.title, chartType === 'albums'),
      isPlayer: false,
      peak: estimatedLastRank ? Math.min(estimatedLastRank, i + 1) : (i + 1),
      id: `ai-am-${chartType}-${normalizeSlug(item.artistName)}-${normalizeSlug(item.title)}`,
      type: chartType === 'albums' ? 'album' : 'song',
      genre: String(aiGenre),
      billboardSePoints: Math.round(aiStreams / 1250)
    });
  });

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
