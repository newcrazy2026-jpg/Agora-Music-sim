import {
  ActiveManagerContract,
  ArtistProfile,
  Email,
  ManagerCampaignRecord,
  ManagerCatalogEntry,
  ManagerDate,
  ManagerLedgerEntry,
  ManagerSuggestion,
  ManagerTier,
  MediaAppearanceRecord,
  PlaylistPlacement,
  Song,
  Tweet,
  YouTubeVideo
} from '../../types';
import { MONTHS, POP_BASE_AVATAR } from '../../constants';

export const TIER_LABELS: Record<ManagerTier, string> = {
  1: 'Indie · Street Team',
  2: 'Boutique Agency',
  3: 'Major Management',
  4: 'Global Powerhouse'
};

export const MANAGER_ROSTER: ManagerCatalogEntry[] = [
  // TIER I — Indie / Street Team
  {
    id: 'jordan_hale',
    name: 'Jordan Hale',
    agencyName: 'Hale Collective',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    specialty: 'Street Team & Buzz',
    city: 'Brooklyn, NY',
    initials: 'JH',
    bio: 'Former indie promoter who turns local club sets and short-form clips into first-wave momentum.',
    trackRecord: 'Helped 9 unsigned acts break their first 1M monthly listeners.',
    baseCommissionPct: 8,
    baseRetainer: 2500,
    defaultTermMonths: 6,
    followerRequirement: 0,
    promoDiscountPct: 5,
    pitchBonusPct: 4,
    maxSuggestionsPerWeek: 2
  },
  {
    id: 'maya_cho',
    name: 'Maya Cho',
    agencyName: 'First Press Management',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    specialty: 'Editorial & Press',
    city: 'Los Angeles, CA',
    initials: 'MC',
    bio: 'Sharp publicist-turned-manager focused on tastemaker blogs, reaction channels, and early radio spins.',
    trackRecord: 'Secured 40+ debut coverage placements across digital music press.',
    baseCommissionPct: 9,
    baseRetainer: 4000,
    defaultTermMonths: 6,
    followerRequirement: 0,
    promoDiscountPct: 6,
    pitchBonusPct: 5,
    maxSuggestionsPerWeek: 2
  },
  {
    id: 'darius_cole',
    name: 'Darius Cole',
    agencyName: 'Northside Desk',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    specialty: 'Streaming & Charts',
    city: 'Atlanta, GA',
    initials: 'DC',
    bio: 'Data-minded emerging manager built around playlist timing, remix drops, and repeat listens.',
    trackRecord: 'Guided 6 independent singles into regional viral charts.',
    baseCommissionPct: 8,
    baseRetainer: 5500,
    defaultTermMonths: 6,
    followerRequirement: 25000,
    promoDiscountPct: 7,
    pitchBonusPct: 6,
    maxSuggestionsPerWeek: 2
  },

  // TIER II — Boutique Agency
  {
    id: 'camille_laurent',
    name: 'Camille Laurent',
    agencyName: 'Atelier Talent',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    specialty: 'Editorial & Press',
    city: 'London, UK',
    initials: 'CL',
    bio: 'Boutique strategist known for late-night television debuts, visual rollouts, and crisp album narratives.',
    trackRecord: 'Coordinated 18 Top 40 debut weeks across the US and UK.',
    baseCommissionPct: 12,
    baseRetainer: 16000,
    defaultTermMonths: 12,
    followerRequirement: 100000,
    promoDiscountPct: 10,
    pitchBonusPct: 10,
    maxSuggestionsPerWeek: 3
  },
  {
    id: 'devon_brooks',
    name: 'Devon Brooks',
    agencyName: 'Mercer & Co.',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    specialty: 'Streaming & Charts',
    city: 'Nashville, TN',
    initials: 'DB',
    bio: 'Playlist-first architect who pairs pre-save pacing with aggressive release-Friday editorial pitching.',
    trackRecord: 'Over 2.4B cumulative first-year streams managed across boutique clients.',
    baseCommissionPct: 11,
    baseRetainer: 22000,
    defaultTermMonths: 12,
    followerRequirement: 150000,
    promoDiscountPct: 10,
    pitchBonusPct: 12,
    maxSuggestionsPerWeek: 3
  },
  {
    id: 'sofia_mendes',
    name: 'Sofia Mendes',
    agencyName: 'Paloma Artists',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    specialty: 'Global & Crossover',
    city: 'Miami, FL',
    initials: 'SM',
    bio: 'Bilingual market builder linking North American press with European and Latin streaming hubs.',
    trackRecord: 'Expanded 11 regional acts into multi-continent festival bills.',
    baseCommissionPct: 13,
    baseRetainer: 28000,
    defaultTermMonths: 12,
    followerRequirement: 250000,
    promoDiscountPct: 12,
    pitchBonusPct: 11,
    maxSuggestionsPerWeek: 3
  },

  // TIER III — Major Management
  {
    id: 'marcus_vance',
    name: 'Marcus Vance',
    agencyName: 'Vance Entertainment',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    specialty: 'Streaming & Charts',
    city: 'Beverly Hills, CA',
    initials: 'MV',
    bio: 'Veteran Billboard strategist famous for precision #1 single pushes and tightly paced television runs.',
    trackRecord: '14 Billboard Hot 100 #1 entries across pop, rap, and R&B.',
    baseCommissionPct: 15,
    baseRetainer: 55000,
    defaultTermMonths: 18,
    followerRequirement: 750000,
    promoDiscountPct: 15,
    pitchBonusPct: 18,
    maxSuggestionsPerWeek: 3
  },
  {
    id: 'naomi_takahashi',
    name: 'Naomi Takahashi',
    agencyName: 'Harborhouse Global',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    specialty: 'Global & Crossover',
    city: 'Seoul & Tokyo',
    initials: 'NT',
    bio: 'Cross-border executive uniting US late-night bookings, Asian music broadcasts, and physical release drops.',
    trackRecord: 'Built 5 simultaneous US, UK, and Japan album chart launches.',
    baseCommissionPct: 15,
    baseRetainer: 70000,
    defaultTermMonths: 18,
    followerRequirement: 1000000,
    promoDiscountPct: 16,
    pitchBonusPct: 17,
    maxSuggestionsPerWeek: 4
  },
  {
    id: 'oliver_grant',
    name: 'Oliver Grant',
    agencyName: 'Mayfair Artist Group',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    specialty: 'Live & Touring',
    city: 'London, UK',
    initials: 'OG',
    bio: 'Arena-level planner connecting listening events, showcase performances, and high-conversion debut weeks.',
    trackRecord: 'Sold out 190+ arena dates and 22 flagship album listening events.',
    baseCommissionPct: 16,
    baseRetainer: 85000,
    defaultTermMonths: 18,
    followerRequirement: 1500000,
    promoDiscountPct: 15,
    pitchBonusPct: 16,
    maxSuggestionsPerWeek: 3
  },

  // TIER IV — Global Powerhouse
  {
    id: 'elena_rostova',
    name: 'Elena Rostova',
    agencyName: 'Rostova & Partners',
    tier: 4,
    tierLabel: TIER_LABELS[4],
    specialty: 'Award Campaigns',
    city: 'New York, NY',
    initials: 'ER',
    bio: 'Prestige campaign architect trusted by multi-platinum icons during Grammy, BRIT, and stadium eras.',
    trackRecord: '31 major award wins and 9 consecutive #1 album cycles.',
    baseCommissionPct: 18,
    baseRetainer: 150000,
    defaultTermMonths: 24,
    followerRequirement: 4000000,
    promoDiscountPct: 20,
    pitchBonusPct: 24,
    maxSuggestionsPerWeek: 4
  },
  {
    id: 'sovereign_talent',
    name: 'Sovereign Talent Group',
    agencyName: 'STG Worldwide',
    tier: 4,
    tierLabel: TIER_LABELS[4],
    specialty: 'Global & Crossover',
    city: 'Los Angeles · London · Seoul',
    initials: 'ST',
    bio: 'Full-service executive house engineering global album launches, broadcast takeovers, and chart longevity.',
    trackRecord: 'Represented 6 of the top 20 global touring acts of the decade.',
    baseCommissionPct: 20,
    baseRetainer: 195000,
    defaultTermMonths: 24,
    followerRequirement: 7500000,
    promoDiscountPct: 22,
    pitchBonusPct: 26,
    maxSuggestionsPerWeek: 4
  },
  {
    id: 'julian_mercer',
    name: 'Julian Mercer',
    agencyName: 'Crownline Executive',
    tier: 4,
    tierLabel: TIER_LABELS[4],
    specialty: 'Streaming & Charts',
    city: 'New York, NY',
    initials: 'JM',
    bio: 'Elite closer known for massive editorial reach, deep partner discounts, and era-defining rollout discipline.',
    trackRecord: 'Over 45B streams generated under active Crownline representation.',
    baseCommissionPct: 21,
    baseRetainer: 235000,
    defaultTermMonths: 24,
    followerRequirement: 10000000,
    promoDiscountPct: 25,
    pitchBonusPct: 28,
    maxSuggestionsPerWeek: 4
  }
];

interface PromoShowRef {
  id: string;
  name: string;
  country: string;
  countryCode?: string;
  baseViews: number;
  prestige: number;
  requirement: number;
  onlyPerformance?: boolean;
}

export const MGMT_PROMO_SHOWS: PromoShowRef[] = [
  { id: 'capital_buzz', name: 'Capital Buzz', country: 'United Kingdom', countryCode: 'UK', baseViews: 26000, prestige: 52, requirement: 0 },
  { id: 'hits_radio', name: 'Hits Radio', country: 'United Kingdom', countryCode: 'UK', baseViews: 48000, prestige: 62, requirement: 50000 },
  { id: 'colors_studio', name: 'COLORS', country: 'Global', baseViews: 290000, prestige: 82, requirement: 250000, onlyPerformance: true },
  { id: 'zane', name: 'The Zane Lowe Show', country: 'Global', baseViews: 190000, prestige: 84, requirement: 300000 },
  { id: 'chicken_shop', name: 'Chicken Shop Date', country: 'United Kingdom', countryCode: 'UK', baseViews: 580000, prestige: 88, requirement: 500000 },
  { id: 'kimmel', name: 'Jimmy Kimmel Live!', country: 'United States', countryCode: 'US', baseViews: 480000, prestige: 90, requirement: 600000 },
  { id: 'fallon', name: 'The Tonight Show Starring Jimmy Fallon', country: 'United States', countryCode: 'US', baseViews: 640000, prestige: 94, requirement: 800000 },
  { id: 'gma', name: 'Good Morning America TV', country: 'United States', countryCode: 'US', baseViews: 520000, prestige: 89, requirement: 700000 },
  { id: 'snl', name: 'Saturday Night Live', country: 'United States', countryCode: 'US', baseViews: 950000, prestige: 97, requirement: 1500000 },
  { id: 'music_bank', name: 'Music Bank', country: 'South Korea', countryCode: 'KR', baseViews: 340000, prestige: 84, requirement: 300000, onlyPerformance: true }
];

interface PromoPlaylistRef {
  id: string;
  name: string;
  cost: number;
  baseOdds: number;
  boostMult: number;
  daysLeft: number;
}

export const MGMT_PROMO_PLAYLISTS: PromoPlaylistRef[] = [
  { id: 'boti', name: 'Big on the internet', cost: 50000, baseOdds: 0.18, boostMult: 1.07, daysLeft: 10 },
  { id: 'pr', name: 'Pop Rising', cost: 90000, baseOdds: 0.14, boostMult: 1.09, daysLeft: 14 },
  { id: 'nmf', name: 'New Music Friday', cost: 110000, baseOdds: 0.12, boostMult: 1.11, daysLeft: 7 },
  { id: 'hhuk', name: 'Hot Hits UK', cost: 190000, baseOdds: 0.10, boostMult: 1.13, daysLeft: 14 },
  { id: 'hhusa', name: 'Hot Hits USA', cost: 220000, baseOdds: 0.09, boostMult: 1.15, daysLeft: 14 },
  { id: 'rc', name: 'RapCaviar', cost: 370000, baseOdds: 0.08, boostMult: 1.18, daysLeft: 14 },
  { id: 'tth', name: "Today's Top Hits", cost: 500000, baseOdds: 0.06, boostMult: 1.24, daysLeft: 21 }
];

const PLAYLIST_COVERS: Record<string, string> = {
  boti: 'https://i.scdn.co/image/ab67706f000000021c9bfca9b2fd2f546a30f751',
  pr: 'https://i.scdn.co/image/ab67706f000000025cfb28ba7f905e10cc542637',
  nmf: 'https://mixxed.com/blog/wp-content/uploads/2022/03/aeba782bd844898f5493ce13d87a1fe8.jpg',
  hhuk: 'https://i.scdn.co/image/ab67706f00000002912fc9f115f0a53d5120422b',
  hhusa: 'https://i.scdn.co/image/ab67706f000000020dc95380f6115ae36609a414',
  rc: 'https://image-cdn-fa.spotifycdn.com/image/ab67706c0000da84c7022122eb897a7f47e1738d',
  tth: 'https://i.pinimg.com/1200x/35/a8/30/35a8306d9a1c91fb3efbc0db934708c4.jpg'
};

interface PromoVenueRef {
  id: string;
  name: string;
  city: string;
  cost: number;
  requirement: number;
  salesMult: number;
}

export const MGMT_PROMO_VENUES: PromoVenueRef[] = [
  { id: 'warehouse', name: 'The Warehouse Project', city: 'Manchester, UK', cost: 25000, requirement: 150000, salesMult: 1.08 },
  { id: 'forum', name: 'Kia Forum', city: 'Los Angeles, CA', cost: 50000, requirement: 500000, salesMult: 1.12 },
  { id: 'o2', name: 'The O2 Arena', city: 'London, UK', cost: 65000, requirement: 800000, salesMult: 1.14 },
  { id: 'msg', name: 'Madison Square Garden', city: 'New York, NY', cost: 75000, requirement: 1000000, salesMult: 1.16 }
];

export const getManagerById = (id: string | undefined | null): ManagerCatalogEntry | undefined =>
  MANAGER_ROSTER.find(m => m.id === id);

export const toMgmtDayTotal = (d: ManagerDate): number => {
  const dt = new Date(d.year, d.month, d.day);
  return Math.floor(dt.getTime() / (1000 * 60 * 60 * 24));
};

export const addMonthsToMgmtDate = (start: ManagerDate, monthsToAdd: number): ManagerDate => {
  const dt = new Date(start.year, start.month + monthsToAdd, start.day);
  return { day: dt.getDate(), month: dt.getMonth(), year: dt.getFullYear() };
};

export const formatMgmtDate = (d: ManagerDate): string => {
  const m = MONTHS[d.month] || 'Jan';
  return `${m.slice(0, 3)} ${d.day}, ${d.year}`;
};

export const getMonthKey = (d: ManagerDate): string => `${d.year}-${String(d.month + 1).padStart(2, '0')}`;

export const formatMoneyCompact = (amount: number): string => {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
};

export const formatMoneyFull = (amount: number): string => {
  const sign = amount < 0 ? '-' : '';
  return `${sign}$${Math.round(Math.abs(amount)).toLocaleString()}`;
};

/**
 * Counts how many times a specific song has already been performed on a given show.
 * Strict industry rule: 1x performance per song per show.
 */
export const getMediaSongPerformanceCount = (
  artist: ArtistProfile,
  showId: string,
  showName: string,
  songId: string,
  songTitle?: string
): number => {
  const records = artist.mediaAppearances || [];
  const trackedVideoIds = new Set(records.map(r => r.videoId).filter(Boolean) as string[]);

  let count = records.filter(
    rec => rec.showId === showId && rec.segmentType === 'Performance' && (rec.songIds || []).includes(songId)
  ).length;

  const legacyVideos = (artist.youtubeVideos || []).filter(v => !trackedVideoIds.has(v.id));
  legacyVideos.forEach(v => {
    if (v.type === 'Live Performance' && v.title.includes(`(Live on ${showName})`)) {
      if (v.songId === songId || (songTitle && v.title.includes(`"${songTitle}"`))) {
        count += 1;
      }
    }
  });

  return count;
};

/**
 * Negotiate trade-off: offsetPct in [-3, +3] lowers commission at the cost of higher retainer (or vice versa).
 */
export const calculateNegotiatedTerms = (
  manager: ManagerCatalogEntry,
  commissionOffset: number,
  termMonths: number
): { commissionPct: number; monthlyRetainer: number; estimatedAnnualRetainer: number } => {
  const clampedOffset = Math.max(-3, Math.min(3, commissionOffset));
  const commissionPct = Math.max(4, Math.min(30, manager.baseCommissionPct + clampedOffset));
  // Lowering commission by 1% raises retainer by ~18%; raising commission lowers retainer by ~12%
  const retainerFactor = clampedOffset < 0 ? 1 + Math.abs(clampedOffset) * 0.18 : 1 - clampedOffset * 0.12;
  const termDiscount = termMonths >= 24 ? 0.92 : termMonths >= 18 ? 0.95 : termMonths <= 6 ? 1.05 : 1.0;
  const monthlyRetainer = Math.max(1000, Math.round((manager.baseRetainer * retainerFactor * termDiscount) / 100) * 100);
  return {
    commissionPct,
    monthlyRetainer,
    estimatedAnnualRetainer: monthlyRetainer * 12
  };
};

export const calculateBuyoutFee = (
  contract: ActiveManagerContract,
  currentDayTotal: number
): { remainingMonths: number; buyoutFee: number } => {
  const remainingDays = Math.max(0, contract.endDayTotal - currentDayTotal);
  const remainingMonths = Math.max(1, Math.ceil(remainingDays / 30));
  const buyoutFee = Math.round(remainingMonths * contract.monthlyRetainer * 0.5);
  return { remainingMonths, buyoutFee };
};

export const getManagerDiscountMultiplier = (artist: ArtistProfile): number => {
  const contract = artist.activeManagerContract;
  if (!contract || contract.status === 'terminated' || contract.status === 'grace') return 1;
  return Math.max(0.7, 1 - (contract.promoDiscountPct || 0) / 100);
};

export const getManagerPitchBonusPct = (artist: ArtistProfile): number => {
  const contract = artist.activeManagerContract;
  if (!contract || contract.status === 'terminated' || contract.status === 'grace') return 0;
  return contract.pitchBonusPct || 0;
};

export const createManagerContract = (
  manager: ManagerCatalogEntry,
  commissionPct: number,
  monthlyRetainer: number,
  termMonths: number,
  currentDate: ManagerDate
): { contract: ActiveManagerContract; signingEntry: ManagerLedgerEntry } => {
  const endDate = addMonthsToMgmtDate(currentDate, termMonths);
  const startDayTotal = toMgmtDayTotal(currentDate);
  const endDayTotal = toMgmtDayTotal(endDate);
  const contract: ActiveManagerContract = {
    managerId: manager.id,
    managerName: manager.name,
    agencyName: manager.agencyName,
    tier: manager.tier,
    tierLabel: manager.tierLabel,
    specialty: manager.specialty,
    initials: manager.initials,
    commissionPct,
    monthlyRetainer,
    termMonths,
    startDate: currentDate,
    endDate,
    startDayTotal,
    endDayTotal,
    lastBillingMonthKey: getMonthKey(currentDate),
    totalCommissionPaid: 0,
    totalRetainerPaid: monthlyRetainer,
    totalDiscountSaved: 0,
    promoDiscountPct: manager.promoDiscountPct,
    pitchBonusPct: manager.pitchBonusPct,
    maxSuggestionsPerWeek: manager.maxSuggestionsPerWeek,
    autoRenew: false,
    status: 'active',
    graceStrikes: 0
  };
  const signingEntry: ManagerLedgerEntry = {
    id: `mgr-sign-${Date.now()}`,
    date: currentDate,
    kind: 'retainer',
    amount: monthlyRetainer,
    description: `First month retainer — ${manager.name} (${termMonths}-mo deal, ${commissionPct}% commission)`
  };
  return { contract, signingEntry };
};

const getDiscountedCost = (originalCost: number, discountPct: number) => {
  const discountedCost = Math.round((originalCost * (1 - discountPct / 100)) / 50) * 50;
  return { discountedCost, discountSaved: Math.max(0, originalCost - discountedCost) };
};

/**
 * Generates smart, deterministic suggestions referencing the artist's real songs & eligibility.
 */
export const generateManagerSuggestions = (
  artist: ArtistProfile,
  totalDaysElapsed: number
): ManagerSuggestion[] => {
  const contract = artist.activeManagerContract;
  if (!contract || contract.status === 'terminated') return [];

  const today: ManagerDate = {
    day: artist.currentDay,
    month: artist.currentMonth,
    year: artist.currentYear
  };
  const expiresDayTotal = totalDaysElapsed + 14;
  const discountPct = contract.status === 'grace' ? 0 : contract.promoDiscountPct;
  const pitchBonus = contract.status === 'grace' ? 0 : contract.pitchBonusPct;
  const limit = contract.maxSuggestionsPerWeek || 3;

  const songs = artist.songs || [];
  const releasedSongs = [...songs]
    .filter(s => s.status === 'Released')
    .sort((a, b) => {
      const aGain = a.dailyStreamGains?.[a.dailyStreamGains.length - 1] || 0;
      const bGain = b.dailyStreamGains?.[b.dailyStreamGains.length - 1] || 0;
      return bGain - aGain || (b.streams || 0) - (a.streams || 0);
    });

  const scheduledSongs = [...songs].filter(s => s.status === 'Scheduled');
  const focusSong: Song | undefined = releasedSongs[0] || scheduledSongs[0];
  if (!focusSong) return [];

  const secondarySong: Song | undefined = releasedSongs[1] && releasedSongs[1].id !== focusSong.id ? releasedSongs[1] : undefined;
  const existingKeys = new Set(
    (artist.managerSuggestions || [])
      .filter(s => s.status === 'pending' || (s.status === 'passed' && s.expiresDayTotal > totalDaysElapsed))
      .map(s => `${s.type}:${s.showId || s.playlistId || s.venueId || ''}:${(s.targetSongIds || []).join(',')}`)
  );

  const candidates: ManagerSuggestion[] = [];
  const followers = artist.stats?.followers || 0;

  // 1. Live TV / Media performance (strict 1x per song per show!)
  if (releasedSongs.length > 0) {
    const eligibleShows = MGMT_PROMO_SHOWS
      .filter(sh => followers >= sh.requirement)
      .sort((a, b) => b.prestige - a.prestige);

    for (const show of eligibleShows) {
      const alreadyDone = getMediaSongPerformanceCount(artist, show.id, show.name, focusSong.id, focusSong.title) >= 1;
      if (alreadyDone) continue;
      const key = `talk_show:${show.id}:${focusSong.id}`;
      if (existingKeys.has(key)) continue;
      const odds = Math.min(95, Math.round((((followers / Math.max(1, show.requirement || 50000)) * 0.45 + 0.35) * 100) + pitchBonus));
      candidates.push({
        id: `sug-tv-${show.id}-${focusSong.id}-${totalDaysElapsed}`,
        createdDate: today,
        expiresDayTotal,
        type: 'talk_show',
        title: `Book "${focusSong.title}" live on ${show.name}`,
        rationale: `${contract.managerName.split(' ')[0]} recommends a 1-song television set (${show.country}) — currently 0/1 performed there.`,
        estimatedLift: `~${formatMoneyCompact(show.baseViews).replace('$', '')} live views · +7–30 day stream boost`,
        targetSongIds: [focusSong.id],
        showId: show.id,
        showName: show.name,
        segmentType: 'Performance',
        originalCost: 0,
        discountedCost: 0,
        discountSaved: 0,
        successOddsPct: odds,
        status: 'pending'
      });
      break;
    }
  }

  // 2. Editorial Playlist Pitch
  if (releasedSongs.length > 0) {
    const bestPlaylist = MGMT_PROMO_PLAYLISTS
      .filter(p => (artist.stats?.money || 0) >= p.cost * 0.65 || p.cost <= 90000)
      .sort((a, b) => b.cost - a.cost)[0] || MGMT_PROMO_PLAYLISTS[0];

    const key = `playlist_pitch:${bestPlaylist.id}:${focusSong.id}`;
    if (!existingKeys.has(key)) {
      const { discountedCost, discountSaved } = getDiscountedCost(bestPlaylist.cost, discountPct);
      const odds = Math.min(88, Math.round(bestPlaylist.baseOdds * 100 + pitchBonus + (followers >= 1_000_000 ? 12 : 4)));
      candidates.push({
        id: `sug-pl-${bestPlaylist.id}-${focusSong.id}-${totalDaysElapsed}`,
        createdDate: today,
        expiresDayTotal,
        type: 'playlist_pitch',
        title: `Pitch "${focusSong.title}" to ${bestPlaylist.name}`,
        rationale: `High-reach editorial slot tailored for your current momentum${discountPct > 0 ? ` with ${discountPct}% agency fee reduction` : ''}.`,
        estimatedLift: `+${Math.round((bestPlaylist.boostMult - 1) * 100)}% daily streams for ${bestPlaylist.daysLeft} days`,
        targetSongIds: [focusSong.id],
        playlistId: bestPlaylist.id,
        playlistName: bestPlaylist.name,
        originalCost: bestPlaylist.cost,
        discountedCost,
        discountSaved,
        successOddsPct: odds,
        status: 'pending'
      });
    }
  }

  // 3. Targeted Single / Release Campaign (works for both Scheduled & Released songs!)
  const promoTarget = scheduledSongs[0] || secondarySong || focusSong;
  const promoBaseCost = promoTarget.status === 'Scheduled' ? 35000 : 25000;
  const promoKey = `single_promo::${promoTarget.id}`;
  if (!existingKeys.has(promoKey)) {
    const { discountedCost, discountSaved } = getDiscountedCost(promoBaseCost, discountPct);
    const isPre = promoTarget.status === 'Scheduled';
    candidates.push({
      id: `sug-sp-${promoTarget.id}-${totalDaysElapsed}`,
      createdDate: today,
      expiresDayTotal,
      type: 'single_promo',
      title: isPre
        ? `Pre-release hype push for "${promoTarget.title}"`
        : `Creator & short-form push for "${promoTarget.title}"`,
      rationale: isPre
        ? 'Drive pre-saves and debut-day buzz ahead of release Friday.'
        : 'Keep daily streaming velocity high with coordinated edit seeding.',
      estimatedLift: isPre
        ? `+${Math.round(8000 + followers * 0.008).toLocaleString()} pre-saves · +10% debut boost`
        : `+11% stream velocity for 14 days`,
      targetSongIds: [promoTarget.id],
      originalCost: promoBaseCost,
      discountedCost,
      discountSaved,
      successOddsPct: 95,
      status: 'pending'
    });
  }

  // 4. Venue Listening Party (for established acts)
  if (releasedSongs.length > 0 && followers >= 150000) {
    const venue = MGMT_PROMO_VENUES
      .filter(v => followers >= v.requirement)
      .sort((a, b) => b.cost - a.cost)[0];
    if (venue) {
      const targetAlbum = focusSong.projectTitle && focusSong.projectTitle !== focusSong.title
        ? focusSong.projectTitle
        : undefined;
      const key = `listening_party:${venue.id}:${focusSong.id}`;
      if (!existingKeys.has(key)) {
        const { discountedCost, discountSaved } = getDiscountedCost(venue.cost, discountPct);
        candidates.push({
          id: `sug-lp-${venue.id}-${focusSong.id}-${totalDaysElapsed}`,
          createdDate: today,
          expiresDayTotal,
          type: 'listening_party',
          title: `Host listening event at ${venue.name}`,
          rationale: `Intimate press & superfan event in ${venue.city} to lift pure sales and word-of-mouth.`,
          estimatedLift: `+${Math.round((venue.salesMult - 1) * 100)}% sales & streams for 10 days`,
          targetSongIds: [focusSong.id],
          targetAlbumTitle: targetAlbum,
          venueId: venue.id,
          venueName: venue.name,
          originalCost: venue.cost,
          discountedCost,
          discountSaved,
          successOddsPct: 96,
          status: 'pending'
        });
      }
    }
  }

  return candidates.slice(0, limit);
};

/**
 * Executes a real promo move when the player clicks Approve in ManagementApp.
 */
export const executeApprovedSuggestion = (
  artist: ArtistProfile,
  suggestion: ManagerSuggestion
): { updatedArtist: ArtistProfile; ok: boolean; message: string } => {
  if (suggestion.status !== 'pending') {
    return { updatedArtist: artist, ok: false, message: 'This proposal is no longer active.' };
  }
  const cost = Math.max(0, suggestion.discountedCost || 0);
  if ((artist.stats?.money || 0) < cost) {
    return {
      updatedArtist: artist,
      ok: false,
      message: `Insufficient funds. Need ${formatMoneyFull(cost)} to approve this move.`
    };
  }

  const today: ManagerDate = {
    day: artist.currentDay,
    month: artist.currentMonth,
    year: artist.currentYear
  };
  const targetSong = (artist.songs || []).find(s => (suggestion.targetSongIds || []).includes(s.id));
  if (!targetSong) {
    return { updatedArtist: artist, ok: false, message: 'Target song could not be found.' };
  }

  let nextArtist: ArtistProfile = { ...artist };
  let outcome: 'success' | 'declined' = 'success';
  let resultSummary = '';

  const roll = Math.random() * 100;
  const succeeded = roll < suggestion.successOddsPct;

  if (suggestion.type === 'talk_show') {
    const show = MGMT_PROMO_SHOWS.find(sh => sh.id === suggestion.showId);
    if (!show) return { updatedArtist: artist, ok: false, message: 'Show not found.' };
    if (getMediaSongPerformanceCount(artist, show.id, show.name, targetSong.id, targetSong.title) >= 1) {
      return {
        updatedArtist: artist,
        ok: false,
        message: `"${targetSong.title}" has already been performed on ${show.name} (1/1 limit).`
      };
    }

    if (succeeded) {
      const followerViews = Math.min(650000, Math.floor((artist.stats.followers || 0) * 0.0035));
      const finalViews = Math.max(3000, Math.floor(show.baseViews * (0.75 + Math.random() * 0.45) + followerViews));
      const videoId = `mgmt-tv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const video: YouTubeVideo = {
        id: videoId,
        songId: targetSong.id,
        title: `${artist.name}: "${targetSong.title}" (Live on ${show.name})`,
        type: 'Live Performance',
        views: finalViews,
        initialViews: finalViews,
        likes: Math.floor(finalViews * 0.048),
        dislikes: Math.floor(finalViews * 0.001),
        commentsCount: Math.floor(finalViews * 0.004),
        thumbnail: targetSong.coverArt || artist.profilePic,
        uploadDate: today
      };
      const record: MediaAppearanceRecord = {
        id: `ma-mgmt-${Date.now()}`,
        showId: show.id,
        showName: show.name,
        segmentType: 'Performance',
        songIds: [targetSong.id],
        videoId,
        date: today
      };
      const mult = show.prestige >= 95 ? 1.12 : show.prestige >= 90 ? 1.08 : 1.06;
      const daysLeft = show.prestige >= 95 ? 30 : show.prestige >= 90 ? 21 : 14;
      const boost = {
        id: `mgmt-tv-boost-${targetSong.id}-${Date.now()}`,
        multiplier: mult,
        daysLeft,
        songId: targetSong.id,
        type: 'Stream' as const,
        source: show.name,
        targetCountry: show.country !== 'Global' ? show.country : undefined,
        country: show.countryCode
      };
      const popTweet: Tweet = {
        id: `pop-base-mgmt-booking-${Date.now()}`,
        authorHandle: 'popbase',
        authorName: 'Pop Base',
        authorAvatar: POP_BASE_AVATAR,
        content: `${artist.name} is set to perform "${targetSong.title}" on ${show.name} on ${MONTHS[today.month]} ${today.day}.`,
        timestamp: 'Just now',
        likes: Math.floor((artist.stats.followers || 0) / 20 + 25000),
        retweets: Math.floor((artist.stats.followers || 0) / 100 + 5000),
        replies: 1100,
        views: (artist.stats.followers || 10000) * 3,
        isVerified: true,
        media: artist.profilePic,
        headerMedia: targetSong.coverArt || artist.profilePic
      };
      nextArtist = {
        ...nextArtist,
        youtubeVideos: [video, ...(nextArtist.youtubeVideos || [])],
        mediaAppearances: [record, ...(nextArtist.mediaAppearances || [])],
        activeBoosts: [...(nextArtist.activeBoosts || []), boost],
        tweets: [popTweet, ...(nextArtist.tweets || [])],
        stats: {
          ...nextArtist.stats,
          followers: (nextArtist.stats.followers || 0) + Math.floor(finalViews * 0.0028)
        }
      };
      resultSummary = `Booked on ${show.name}. ${finalViews.toLocaleString()} live views & +${Math.round((mult - 1) * 100)}% boost (${daysLeft}d).`;
    } else {
      outcome = 'declined';
      resultSummary = `${show.name} producers passed on this slot for now. You can retry later or pick another show.`;
    }
  } else if (suggestion.type === 'playlist_pitch') {
    const playlist = MGMT_PROMO_PLAYLISTS.find(p => p.id === suggestion.playlistId);
    if (!playlist) return { updatedArtist: artist, ok: false, message: 'Playlist not found.' };

    if (succeeded) {
      const placement: PlaylistPlacement = {
        playlistName: playlist.name,
        playlistCover: PLAYLIST_COVERS[playlist.id] || targetSong.coverArt || '',
        songId: targetSong.id,
        position: Math.max(1, Math.floor(5 + Math.random() * 25)),
        addedDay: toMgmtDayTotal(today)
      };
      const boost = {
        id: `mgmt-pl-boost-${targetSong.id}-${Date.now()}`,
        multiplier: playlist.boostMult,
        daysLeft: playlist.daysLeft,
        songId: targetSong.id,
        type: 'Stream' as const,
        source: playlist.name
      };
      nextArtist = {
        ...nextArtist,
        playlistPlacements: [...(nextArtist.playlistPlacements || []), placement],
        activeBoosts: [...(nextArtist.activeBoosts || []), boost],
        stats: {
          ...nextArtist.stats,
          followers: (nextArtist.stats.followers || 0) + Math.floor(1500 + (artist.stats.followers || 0) * 0.002)
        }
      };
      resultSummary = `Accepted onto ${playlist.name} at #${placement.position}. +${Math.round((playlist.boostMult - 1) * 100)}% streams for ${playlist.daysLeft} days.`;
    } else {
      outcome = 'declined';
      resultSummary = `${playlist.name} editors passed on this cycle. Pitch fee (${formatMoneyFull(cost)}) was spent.`;
    }
  } else if (suggestion.type === 'single_promo') {
    const isPre = targetSong.status === 'Scheduled';
    const preSaveGain = isPre ? Math.round(8000 + (artist.stats.followers || 0) * 0.008) : 0;
    const boost = {
      id: `mgmt-promo-boost-${targetSong.id}-${Date.now()}`,
      multiplier: isPre ? 1.1 : 1.11,
      daysLeft: 14,
      songId: targetSong.id,
      type: 'Stream' as const,
      source: `Management Campaign`
    };
    const updatedSongs = isPre
      ? (nextArtist.songs || []).map(s => (s.id === targetSong.id ? { ...s, preSaves: (s.preSaves || 0) + preSaveGain } : s))
      : nextArtist.songs;
    nextArtist = {
      ...nextArtist,
      songs: updatedSongs,
      activeBoosts: [...(nextArtist.activeBoosts || []), boost],
      stats: {
        ...nextArtist.stats,
        followers: (nextArtist.stats.followers || 0) + Math.floor(2000 + (artist.stats.followers || 0) * 0.003)
      }
    };
    resultSummary = isPre
      ? `Pre-release push live: +${preSaveGain.toLocaleString()} pre-saves & 14-day debut lift.`
      : `Campaign live: +11% daily stream velocity for 14 days.`;
  } else if (suggestion.type === 'listening_party') {
    const venue = MGMT_PROMO_VENUES.find(v => v.id === suggestion.venueId);
    const mult = venue ? venue.salesMult : 1.1;
    const boost = {
      id: `mgmt-lp-boost-${targetSong.id}-${Date.now()}`,
      multiplier: mult,
      daysLeft: 10,
      songId: targetSong.id,
      albumTitle: suggestion.targetAlbumTitle || undefined,
      type: 'Stream' as const,
      source: venue ? `${venue.name} Listening Party` : 'Listening Party'
    };
    nextArtist = {
      ...nextArtist,
      activeBoosts: [...(nextArtist.activeBoosts || []), boost],
      stats: {
        ...nextArtist.stats,
        followers: (nextArtist.stats.followers || 0) + Math.floor(4500 + (artist.stats.followers || 0) * 0.005)
      }
    };
    resultSummary = `Event hosted at ${venue?.name || 'venue'}: +${Math.round((mult - 1) * 100)}% sales & streams for 10 days.`;
  }

  // Deduct cost + update contract savings + ledger + history
  const nextMoney = Math.max(0, (nextArtist.stats?.money || 0) - cost);
  const newContract = nextArtist.activeManagerContract
    ? {
        ...nextArtist.activeManagerContract,
        totalDiscountSaved:
          (nextArtist.activeManagerContract.totalDiscountSaved || 0) + (suggestion.discountSaved || 0)
      }
    : nextArtist.activeManagerContract;

  const extraLedger: ManagerLedgerEntry[] =
    suggestion.discountSaved > 0
      ? [
          {
            id: `mgr-disc-${Date.now()}`,
            date: today,
            kind: 'discount_saved',
            amount: suggestion.discountSaved,
            description: `Agency discount saved on "${suggestion.title}"`
          }
        ]
      : [];

  const campaign: ManagerCampaignRecord = {
    id: `camp-${Date.now()}`,
    suggestionId: suggestion.id,
    date: today,
    type: suggestion.type,
    title: suggestion.title,
    costPaid: cost,
    discountSaved: suggestion.discountSaved || 0,
    outcome,
    resultSummary
  };

  nextArtist = {
    ...nextArtist,
    activeManagerContract: newContract,
    managerLedger: [...extraLedger, ...(nextArtist.managerLedger || [])].slice(0, 120),
    managerSuggestions: (nextArtist.managerSuggestions || []).map(s =>
      s.id === suggestion.id ? { ...s, status: 'approved' } : s
    ),
    managerCampaignHistory: [campaign, ...(nextArtist.managerCampaignHistory || [])].slice(0, 80),
    stats: {
      ...nextArtist.stats,
      money: nextMoney
    }
  };

  return {
    updatedArtist: nextArtist,
    ok: outcome === 'success',
    message: resultSummary
  };
};

/**
 * Runs inside the daily simulation tick to apply commission, monthly retainer,
 * contract expiration/renewal, and weekly suggestion refreshes.
 */
export const applyDailyManagerTick = (
  artist: ArtistProfile,
  grossEarnedToday: number,
  nextYear: number,
  nextMonth: number,
  nextDay: number,
  totalDaysElapsed: number
): {
  moneyDelta: number;
  activeManagerContract: ActiveManagerContract | null | undefined;
  managerLedger: ManagerLedgerEntry[];
  managerSuggestions: ManagerSuggestion[];
  lastManagerSuggestionDay: number | undefined;
  newEmails: Email[];
} => {
  const prevContract = artist.activeManagerContract;
  const prevLedger = artist.managerLedger || [];
  const prevSuggestions = artist.managerSuggestions || [];
  if (!prevContract || prevContract.status === 'terminated') {
    return {
      moneyDelta: 0,
      activeManagerContract: prevContract,
      managerLedger: prevLedger,
      managerSuggestions: prevSuggestions,
      lastManagerSuggestionDay: artist.lastManagerSuggestionDay,
      newEmails: []
    };
  }

  let contract: ActiveManagerContract = { ...prevContract };
  let ledger = [...prevLedger];
  let moneyDelta = 0;
  const newEmails: Email[] = [];
  const today: ManagerDate = { day: nextDay, month: nextMonth, year: nextYear };
  const monthKey = getMonthKey(today);

  // 1. Daily commission on positive net earnings
  if (contract.status !== 'grace' && grossEarnedToday > 0) {
    const commission = Math.round(grossEarnedToday * (contract.commissionPct / 100));
    if (commission >= 5) {
      moneyDelta -= commission;
      contract.totalCommissionPaid = (contract.totalCommissionPaid || 0) + commission;
      ledger.unshift({
        id: `mgr-comm-${totalDaysElapsed}`,
        date: today,
        kind: 'commission',
        amount: commission,
        description: `${contract.commissionPct}% commission on daily earnings (${formatMoneyFull(grossEarnedToday)})`
      });
    }
  }

  // 2. Monthly retainer on the 1st of each new month
  if (nextDay === 1 && contract.lastBillingMonthKey !== monthKey) {
    contract.lastBillingMonthKey = monthKey;
    const projectedBalance = (artist.stats?.money || 0) + grossEarnedToday + moneyDelta;
    if (projectedBalance >= contract.monthlyRetainer) {
      moneyDelta -= contract.monthlyRetainer;
      contract.totalRetainerPaid = (contract.totalRetainerPaid || 0) + contract.monthlyRetainer;
      contract.graceStrikes = 0;
      if (contract.status === 'grace') contract.status = 'active';
      ledger.unshift({
        id: `mgr-ret-${monthKey}`,
        date: today,
        kind: 'retainer',
        amount: contract.monthlyRetainer,
        description: `Monthly retainer — ${contract.managerName} (${MONTHS[nextMonth]} ${nextYear})`
      });
    } else {
      contract.graceStrikes = (contract.graceStrikes || 0) + 1;
      if (contract.graceStrikes >= 2) {
        contract.status = 'terminated';
        newEmails.push({
          id: `email-mgr-walk-${totalDaysElapsed}`,
          sender: contract.managerName,
          senderAvatar: '',
          subject: 'Representation Terminated — Unpaid Retainer',
          content: `Hi ${artist.name},\n\nAfter two missed monthly retainers, ${contract.agencyName} is formally stepping back from representation effective ${formatMgmtDate(today)}. You are free to sign new management when ready.`,
          dateStr: formatMgmtDate(today),
          timestamp: totalDaysElapsed,
          isRead: false,
          type: 'general'
        });
      } else {
        contract.status = 'grace';
        newEmails.push({
          id: `email-mgr-grace-${totalDaysElapsed}`,
          sender: contract.managerName,
          senderAvatar: '',
          subject: 'Action Required: Monthly Retainer Past Due',
          content: `Hi ${artist.name},\n\nYour balance was short for this month's ${formatMoneyFull(contract.monthlyRetainer)} retainer. Perks and new suggestions are paused during a 1-month grace period.`,
          dateStr: formatMgmtDate(today),
          timestamp: totalDaysElapsed,
          isRead: false,
          type: 'general'
        });
      }
    }
  }

  // 3. Contract expiry / auto-renew
  if (contract.status !== 'terminated') {
    const daysLeft = contract.endDayTotal - totalDaysElapsed;
    if (daysLeft <= 0) {
      if (contract.autoRenew) {
        const nextEnd = addMonthsToMgmtDate(today, contract.termMonths);
        contract.startDate = today;
        contract.endDate = nextEnd;
        contract.startDayTotal = totalDaysElapsed;
        contract.endDayTotal = toMgmtDayTotal(nextEnd);
        contract.status = 'active';
        newEmails.push({
          id: `email-mgr-renew-${totalDaysElapsed}`,
          sender: contract.managerName,
          senderAvatar: '',
          subject: `Management Agreement Renewed (${contract.termMonths} Months)`,
          content: `Excited to keep building together, ${artist.name}. Your agreement with ${contract.agencyName} has automatically renewed through ${formatMgmtDate(nextEnd)}.`,
          dateStr: formatMgmtDate(today),
          timestamp: totalDaysElapsed,
          isRead: false,
          type: 'general'
        });
      } else {
        contract.status = 'terminated';
        newEmails.push({
          id: `email-mgr-end-${totalDaysElapsed}`,
          sender: contract.managerName,
          senderAvatar: '',
          subject: 'Management Contract Completed',
          content: `Your ${contract.termMonths}-month agreement with ${contract.agencyName} has ended on ${formatMgmtDate(today)}. Visit the Managers app to re-sign or explore new representation.`,
          dateStr: formatMgmtDate(today),
          timestamp: totalDaysElapsed,
          isRead: false,
          type: 'general'
        });
      }
    } else if (daysLeft <= 30 && contract.status === 'active') {
      contract.status = 'expiring';
    }
  }

  // 4. Expire old suggestions & generate weekly fresh proposals
  let suggestions = prevSuggestions.map(s =>
    s.status === 'pending' && s.expiresDayTotal <= totalDaysElapsed
      ? { ...s, status: 'expired' as const }
      : s
  );
  let lastSuggestionDay = artist.lastManagerSuggestionDay;
  const pendingCount = suggestions.filter(s => s.status === 'pending').length;
  const daysSinceRefresh = lastSuggestionDay === undefined ? 999 : totalDaysElapsed - lastSuggestionDay;

  if (contract.status !== 'terminated' && contract.status !== 'grace' && (daysSinceRefresh >= 7 || pendingCount === 0)) {
    const fresh = generateManagerSuggestions(
      {
        ...artist,
        currentDay: nextDay,
        currentMonth: nextMonth,
        currentYear: nextYear,
        activeManagerContract: contract,
        managerSuggestions: suggestions
      },
      totalDaysElapsed
    );
    if (fresh.length > 0) {
      suggestions = [...fresh, ...suggestions].slice(0, 40);
      lastSuggestionDay = totalDaysElapsed;
    }
  }

  return {
    moneyDelta,
    activeManagerContract: contract,
    managerLedger: ledger.slice(0, 120),
    managerSuggestions: suggestions,
    lastManagerSuggestionDay: lastSuggestionDay,
    newEmails
  };
};
