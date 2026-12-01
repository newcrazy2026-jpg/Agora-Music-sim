import {
  ArtistProfile,
  ConcertFilm,
  ConcertFilmDistributor,
  ConcertFilmMarketingTier,
  ConcertFilmProductionTier,
  ConcertFilmStreamer,
  ConcertFilmStreamingOffer,
  Tour,
  TourType,
  Tweet
} from '../../types';
import { CHART_DATA_AVATAR, MONTHS } from '../../constants';

export interface ProductionTierConfig {
  id: ConcertFilmProductionTier;
  name: string;
  cameraSpec: string;
  audioSpec: string;
  arenaProductionCost: number;
  stadiumProductionCost: number;
  arenaMasteringCost: number;
  stadiumMasteringCost: number;
  boxOfficeMultiplier: number;
  streamingValueMultiplier: number;
  catalogMultiplier: number;
}

export const CONCERT_FILM_PRODUCTION_TIERS: ProductionTierConfig[] = [
  {
    id: 'multi_cam',
    name: 'Multi-Cam Broadcast Cut',
    cameraSpec: '18-Camera 4K HDR Rig',
    audioSpec: '24-Bit Stereo + 5.1 Surround Mix',
    arenaProductionCost: 450000,
    stadiumProductionCost: 750000,
    arenaMasteringCost: 120000,
    stadiumMasteringCost: 180000,
    boxOfficeMultiplier: 0.92,
    streamingValueMultiplier: 1.0,
    catalogMultiplier: 1.0
  },
  {
    id: 'cinema_atmos',
    name: 'Theatrical Cinema Package',
    cameraSpec: '28-Camera ARRI Alexa + Steadicam',
    audioSpec: 'Dolby Atmos Theatrical Master',
    arenaProductionCost: 1850000,
    stadiumProductionCost: 3400000,
    arenaMasteringCost: 350000,
    stadiumMasteringCost: 550000,
    boxOfficeMultiplier: 1.24,
    streamingValueMultiplier: 1.28,
    catalogMultiplier: 1.25
  },
  {
    id: 'imax_event',
    name: 'IMAX Global Event Film',
    cameraSpec: '42-Camera IMAX Certified + Drone Unit',
    audioSpec: '12-Channel IMAX + Dolby Vision',
    arenaProductionCost: 5200000,
    stadiumProductionCost: 9800000,
    arenaMasteringCost: 950000,
    stadiumMasteringCost: 1700000,
    boxOfficeMultiplier: 1.62,
    streamingValueMultiplier: 1.55,
    catalogMultiplier: 1.5
  }
];

export interface MarketingTierConfig {
  id: ConcertFilmMarketingTier;
  name: string;
  theatricalSummary: string;
  streamingSummary: string;
  theatricalCostArena: number;
  theatricalCostStadium: number;
  streamingCostArena: number;
  streamingCostStadium: number;
  reachMultiplier: number;
}

export const CONCERT_FILM_MARKETING_TIERS: MarketingTierConfig[] = [
  {
    id: 'grassroots',
    name: 'Fandom & Social Rollout',
    theatricalSummary: 'Trailer drop, fan presale alerts & theater lobby standees',
    streamingSummary: 'Platform homepage feature & official trailer push',
    theatricalCostArena: 250000,
    theatricalCostStadium: 450000,
    streamingCostArena: 0,
    streamingCostStadium: 0,
    reachMultiplier: 0.95
  },
  {
    id: 'national_cinema',
    name: 'Cinema Trailer & Billboard Blitz',
    theatricalSummary: 'Pre-roll cinema trailers, Times Square/Sunset OOH & TV spots',
    streamingSummary: 'Co-branded OOH boards, YouTube pre-roll & premiere carpet',
    theatricalCostArena: 1650000,
    theatricalCostStadium: 2850000,
    streamingCostArena: 350000,
    streamingCostStadium: 650000,
    reachMultiplier: 1.28
  },
  {
    id: 'global_blitz',
    name: 'Global Event Premiere Blitz',
    theatricalSummary: 'Worldwide red-carpet premiere, IMAX takeovers & global TV campaign',
    streamingSummary: 'Global watch-party event, city takeovers & prime ad buy',
    theatricalCostArena: 4500000,
    theatricalCostStadium: 7800000,
    streamingCostArena: 950000,
    streamingCostStadium: 1650000,
    reachMultiplier: 1.6
  }
];

export interface DistributorConfig {
  id: ConcertFilmDistributor;
  subtitle: string;
  exhibitorCutPct: number;
  distributorFeePct: number;
  domesticReachMult: number;
  intlReachMult: number;
  baseScreensArena: number;
  baseScreensStadium: number;
  notes: string;
}

export const CONCERT_FILM_DISTRIBUTORS: DistributorConfig[] = [
  {
    id: 'AMC / Direct Exhibitor',
    subtitle: 'Artist-direct theatrical booking (higher artist keep)',
    exhibitorCutPct: 0.43,
    distributorFeePct: 0.06,
    domesticReachMult: 1.05,
    intlReachMult: 0.88,
    baseScreensArena: 1450,
    baseScreensStadium: 3400,
    notes: '43% theater split + 6% booking fee. Best net margin per dollar.'
  },
  {
    id: 'Trafalgar Event Cinema',
    subtitle: 'Global concert cinema specialist (100+ territories)',
    exhibitorCutPct: 0.44,
    distributorFeePct: 0.11,
    domesticReachMult: 0.96,
    intlReachMult: 1.32,
    baseScreensArena: 1850,
    baseScreensStadium: 4100,
    notes: '44% theater split + 11% fee. Expands overseas screen footprint.'
  },
  {
    id: 'Universal Pictures Content',
    subtitle: 'Full major studio theatrical rollout & wide IMAX holds',
    exhibitorCutPct: 0.45,
    distributorFeePct: 0.16,
    domesticReachMult: 1.24,
    intlReachMult: 1.26,
    baseScreensArena: 2300,
    baseScreensStadium: 4950,
    notes: '45% theater split + 16% studio fee. Maximum box office ceiling.'
  }
];

export function formatFilmMoney(val: number): string {
  const abs = Math.abs(val || 0);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}K`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

export function isTourEligibleForFilm(tour: Tour): boolean {
  if (!tour || tour.status !== 'Completed') return false;
  return tour.type === TourType.ARENA_TOUR || tour.type === TourType.STADIUM_TOUR;
}

export function getTourAttendanceTotal(tour: Tour): number {
  const showTotal = (tour.shows || []).reduce((acc, s) => acc + (s.attendance || 0), 0);
  if (showTotal > 0) return showTotal;
  const approxPerShow = tour.type === TourType.STADIUM_TOUR ? 52000 : 14500;
  return Math.max(12000, (tour.numShows || tour.shows?.length || 10) * approxPerShow);
}

export function getTourGrossTotal(tour: Tour): number {
  if ((tour.actualRevenue || 0) > 0) return tour.actualRevenue || 0;
  if ((tour.projectedRevenue || 0) > 0) return tour.projectedRevenue || 0;
  return (tour.shows || []).reduce((acc, s) => acc + (s.revenue || 0), 0);
}

export function getConcertFilmBudgets(params: {
  tour: Tour;
  productionTier: ConcertFilmProductionTier;
  marketingTier: ConcertFilmMarketingTier;
  releaseRoute: 'Theatrical' | 'Streaming';
}): {
  productionBudget: number;
  masteringBudget: number;
  marketingBudget: number;
  totalBudget: number;
} {
  const isStadium = params.tour.type === TourType.STADIUM_TOUR;
  const prod = CONCERT_FILM_PRODUCTION_TIERS.find(p => p.id === params.productionTier) || CONCERT_FILM_PRODUCTION_TIERS[0];
  const mkt = CONCERT_FILM_MARKETING_TIERS.find(m => m.id === params.marketingTier) || CONCERT_FILM_MARKETING_TIERS[0];

  const productionBudget = isStadium ? prod.stadiumProductionCost : prod.arenaProductionCost;
  const masteringBudget = isStadium ? prod.stadiumMasteringCost : prod.arenaMasteringCost;
  const marketingBudget =
    params.releaseRoute === 'Theatrical'
      ? isStadium
        ? mkt.theatricalCostStadium
        : mkt.theatricalCostArena
      : isStadium
      ? mkt.streamingCostStadium
      : mkt.streamingCostArena;

  return {
    productionBudget,
    masteringBudget,
    marketingBudget,
    totalBudget: productionBudget + masteringBudget + marketingBudget
  };
}

export function estimateTheatricalBoxOffice(params: {
  artist: ArtistProfile;
  tour: Tour;
  productionTier: ConcertFilmProductionTier;
  marketingTier: ConcertFilmMarketingTier;
  distributor: ConcertFilmDistributor;
  theatricalRunDays: number;
}): {
  projectedOpeningWeekend: number;
  projectedWorldwideLow: number;
  projectedWorldwideHigh: number;
  peakScreens: number;
} {
  const { artist, tour, productionTier, marketingTier, distributor, theatricalRunDays } = params;
  const tourGross = Math.max(2_500_000, getTourGrossTotal(tour));
  const tourAttendance = getTourAttendanceTotal(tour);
  const followers = artist.stats.followers || 100000;
  const monthlyListeners = artist.stats.monthlyListeners || followers;
  const prestige = artist.stats.prestige || 25;

  const prodCfg = CONCERT_FILM_PRODUCTION_TIERS.find(p => p.id === productionTier) || CONCERT_FILM_PRODUCTION_TIERS[0];
  const mktCfg = CONCERT_FILM_MARKETING_TIERS.find(m => m.id === marketingTier) || CONCERT_FILM_MARKETING_TIERS[0];
  const distCfg = CONCERT_FILM_DISTRIBUTORS.find(d => d.id === distributor) || CONCERT_FILM_DISTRIBUTORS[0];

  // Realistic anchor: top stadium tours convert ~40%-72% of tour gross into global concert film gross;
  // huge fanbase multiplier raises cinema conversion beyond ticketed attendees.
  const fanbaseScale = Math.min(2.35, 0.55 + Math.pow(Math.max(100000, followers + monthlyListeners * 0.4) / 25_000_000, 0.42));
  const attendancePower = Math.min(1.6, 0.72 + tourAttendance / 1_650_000);
  const prestigeBonus = 0.92 + Math.min(0.28, prestige / 320);
  const runLengthFactor = theatricalRunDays >= 42 ? 1.12 : theatricalRunDays >= 35 ? 1.05 : 0.96;

  const avgDistReach = (distCfg.domesticReachMult + distCfg.intlReachMult) / 2;
  const baseConversion = tour.type === TourType.STADIUM_TOUR ? 0.48 : 0.36;

  const projectedMidWorldwide = Math.round(
    tourGross *
      baseConversion *
      fanbaseScale *
      attendancePower *
      prestigeBonus *
      prodCfg.boxOfficeMultiplier *
      mktCfg.reachMultiplier *
      avgDistReach *
      runLengthFactor
  );

  const clampedMid = Math.max(2_800_000, Math.min(340_000_000, projectedMidWorldwide));
  const projectedOpeningWeekend = Math.round(clampedMid * 0.43);

  const baseScreens = tour.type === TourType.STADIUM_TOUR ? distCfg.baseScreensStadium : distCfg.baseScreensArena;
  const peakScreens = Math.round(
    Math.min(6800, Math.max(450, baseScreens * Math.min(1.3, 0.75 + followers / 45_000_000) * (productionTier === 'imax_event' ? 1.15 : 1.0)))
  );

  return {
    projectedOpeningWeekend,
    projectedWorldwideLow: Math.round(clampedMid * 0.82),
    projectedWorldwideHigh: Math.round(clampedMid * 1.18),
    peakScreens
  };
}

export function computeDailyFilmBoxOffice(params: {
  film: ConcertFilm;
  artist: ArtistProfile;
  nextDay: number;
  nextMonth: number;
  nextYear: number;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
}): {
  domestic: number;
  international: number;
  total: number;
  exhibitorCut: number;
  distributorFee: number;
  artistNet: number;
  ticketsSold: number;
} {
  const { film, artist, dayOfWeek } = params;
  const dayNum = (film.daysInTheatersElapsed || 0) + 1;

  const prodCfg = CONCERT_FILM_PRODUCTION_TIERS.find(p => p.id === film.productionTier) || CONCERT_FILM_PRODUCTION_TIERS[0];
  const mktCfg = CONCERT_FILM_MARKETING_TIERS.find(m => m.id === film.marketingTier) || CONCERT_FILM_MARKETING_TIERS[0];
  const distCfg = CONCERT_FILM_DISTRIBUTORS.find(d => d.id === film.distributorName) || CONCERT_FILM_DISTRIBUTORS[0];

  const tourGross = Math.max(2_500_000, film.tourGross || 10_000_000);
  const followers = artist.stats.followers || 100000;
  const monthlyListeners = artist.stats.monthlyListeners || followers;
  const prestige = artist.stats.prestige || 25;

  const fanbaseScale = Math.min(2.35, 0.55 + Math.pow(Math.max(100000, followers + monthlyListeners * 0.4) / 25_000_000, 0.42));
  const attendancePower = Math.min(1.6, 0.72 + (film.tourAttendance || 100000) / 1_650_000);
  const prestigeBonus = 0.92 + Math.min(0.28, prestige / 320);
  const baseConversion = film.tourType === TourType.STADIUM_TOUR ? 0.48 : 0.36;

  // Target total box office budget for the whole run
  const targetMidTotal = Math.max(
    2_800_000,
    Math.min(
      340_000_000,
      tourGross *
        baseConversion *
        fanbaseScale *
        attendancePower *
        prestigeBonus *
        prodCfg.boxOfficeMultiplier *
        mktCfg.reachMultiplier *
        ((distCfg.domesticReachMult + distCfg.intlReachMult) / 2)
    )
  );

  // Day-by-day theatrical decay curve normalized across a 28-42 day run
  // Concert films are frontloaded in Weekend 1 (~42-46% of total gross), then settle into weekend-heavy legs.
  let dayWeight = 0.012;
  if (dayNum === 1) dayWeight = 0.195;
  else if (dayNum === 2) dayWeight = 0.145;
  else if (dayNum === 3) dayWeight = 0.105;
  else if (dayNum <= 7) dayWeight = 0.028;
  else if (dayNum <= 14) {
    dayWeight = dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0 ? 0.044 : 0.013;
  } else if (dayNum <= 21) {
    dayWeight = dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0 ? 0.024 : 0.007;
  } else if (dayNum <= 28) {
    dayWeight = dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0 ? 0.014 : 0.004;
  } else {
    dayWeight = dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0 ? 0.008 : 0.0025;
  }

  const variance = 0.92 + Math.random() * 0.16;
  const rawTotal = Math.max(25000, Math.round(targetMidTotal * dayWeight * variance));

  // Domestic vs International split (Domestic ~52-60% for US/Western stars, slightly more Intl if Trafalgar)
  const domShareBase = 0.56 * (distCfg.domesticReachMult / (distCfg.domesticReachMult + distCfg.intlReachMult)) * 2;
  const clampedDomShare = Math.max(0.38, Math.min(0.68, domShareBase));
  const domestic = Math.round(rawTotal * clampedDomShare);
  const international = Math.max(0, rawTotal - domestic);
  const total = domestic + international;

  const exhibitorCut = Math.round(total * (film.exhibitorCutPct || 0.44));
  const distributorFee = Math.round(total * (film.distributorFeePct || 0.10));
  const artistNet = Math.max(0, total - exhibitorCut - distributorFee);

  // Average concert-film ticket price (~$16.50 standard / ~$21.50 IMAX)
  const avgTicketPrice = film.productionTier === 'imax_event' ? 21.0 : 16.5;
  const ticketsSold = Math.max(100, Math.round(total / avgTicketPrice));

  return {
    domestic,
    international,
    total,
    exhibitorCut,
    distributorFee,
    artistNet,
    ticketsSold
  };
}

export function generateStreamingOffers(params: {
  artist: ArtistProfile;
  tour: Tour;
  productionTier: ConcertFilmProductionTier;
  marketingTier: ConcertFilmMarketingTier;
  theatricalWorldwideBoxOffice?: number;
  isPostTheatrical: boolean;
}): ConcertFilmStreamingOffer[] {
  const { artist, tour, productionTier, marketingTier, theatricalWorldwideBoxOffice = 0, isPostTheatrical } = params;
  const prodCfg = CONCERT_FILM_PRODUCTION_TIERS.find(p => p.id === productionTier) || CONCERT_FILM_PRODUCTION_TIERS[0];
  const mktCfg = CONCERT_FILM_MARKETING_TIERS.find(m => m.id === marketingTier) || CONCERT_FILM_MARKETING_TIERS[0];

  const tourGross = Math.max(2_500_000, getTourGrossTotal(tour));
  const followers = artist.stats.followers || 100000;
  const monthlyListeners = artist.stats.monthlyListeners || followers;
  const reachFactor = Math.min(2.4, 0.65 + Math.pow(Math.max(100000, followers + monthlyListeners * 0.4) / 22_000_000, 0.42));

  // Baseline value scales off tour scale if direct, OR scales sharply off proved box office if Post-Theatrical!
  const directBase =
    tourGross *
    (tour.type === TourType.STADIUM_TOUR ? 0.19 : 0.15) *
    reachFactor *
    prodCfg.streamingValueMultiplier *
    (0.85 + mktCfg.reachMultiplier * 0.15);

  const postTheatricalBase =
    Math.max(directBase * 1.15, theatricalWorldwideBoxOffice * 0.31) *
    prodCfg.streamingValueMultiplier;

  const anchorValue = Math.max(
    850_000,
    Math.min(110_000_000, Math.round(isPostTheatrical ? postTheatricalBase : directBase))
  );

  const dealType = isPostTheatrical ? 'Post-Theatrical SVOD Window' : 'Direct Exclusive';
  const estViewsBase = Math.max(650_000, Math.round((anchorValue / 1.45) * 0.85));

  return [
    {
      platform: 'Disney+',
      dealType,
      upfrontLicenseFee: Math.round(anchorValue * (tour.type === TourType.STADIUM_TOUR ? 1.14 : 1.02)),
      performanceBonusCap: Math.round(anchorValue * 0.22),
      contractMonths: 36,
      projectedViews: Math.round(estViewsBase * 1.12),
      catalogBoostMultiplier: 1.55,
      territoryScope: 'Global (150+ Countries)',
      dealNote: isPostTheatrical
        ? 'Event-special SVOD anchor package with homepage takeover & bonus tracks window.'
        : 'Global exclusive premiere with family/stadium-scale spotlight placement.'
    },
    {
      platform: 'Netflix',
      dealType,
      upfrontLicenseFee: Math.round(anchorValue * 1.06),
      performanceBonusCap: Math.round(anchorValue * 0.28),
      contractMonths: 24,
      projectedViews: Math.round(estViewsBase * 1.35),
      catalogBoostMultiplier: 1.7,
      territoryScope: 'Global (190+ Countries)',
      dealNote: 'Highest projected global viewer reach and strongest back-catalog streaming spike.'
    },
    {
      platform: 'Apple TV+',
      dealType,
      upfrontLicenseFee: Math.round(anchorValue * 0.94),
      performanceBonusCap: Math.round(anchorValue * 0.24),
      contractMonths: 30,
      projectedViews: Math.round(estViewsBase * 0.78),
      catalogBoostMultiplier: 1.65,
      territoryScope: 'Global + Apple Music Audio Tie-In',
      dealNote: 'Cross-promotes Spatial Audio live tracks & boosts Apple Music / iTunes album sales.'
    },
    {
      platform: 'Prime Video',
      dealType,
      upfrontLicenseFee: Math.round(anchorValue * 0.97),
      performanceBonusCap: Math.round(anchorValue * 0.26),
      contractMonths: 24,
      projectedViews: Math.round(estViewsBase * 1.04),
      catalogBoostMultiplier: 1.48,
      territoryScope: 'Global + Amazon Music Merch Hub',
      dealNote: 'Includes Amazon storefront vinyl & tour merch banner alongside film premiere.'
    }
  ];
}

export function getConcertFilmLinkedAlbums(artist: ArtistProfile, tour: Tour): string[] {
  const releasedSongs = (artist.songs || []).filter(s => s.status === 'Released');
  const setlistSet = new Set(tour.setlist || []);
  const setlistAlbums = new Set<string>();
  const allAlbums = new Set<string>();

  releasedSongs.forEach(s => {
    if (s.projectTitle) {
      allAlbums.add(s.projectTitle);
      if (setlistSet.has(s.id)) {
        setlistAlbums.add(s.projectTitle);
      }
    }
  });

  if (setlistAlbums.size > 0) return Array.from(setlistAlbums);
  return Array.from(allAlbums).slice(0, 4);
}

export function buildConcertFilmAnnouncementTweet(params: {
  artist: ArtistProfile;
  film: ConcertFilm;
  totalDaysElapsed: number;
}): Tweet {
  const { artist, film, totalDaysElapsed } = params;
  const artistHandle = (artist.name || '').replace(/\s+/g, '');
  const likes = Math.floor(Math.max(18000, (artist.stats.followers || 500000) / 38 + (film.tourGross || 0) / 1400));

  const content =
    film.releaseRoute === 'Theatrical'
      ? `.@${artistHandle}'s concert film '${film.title}' officially opens in ${film.peakScreens.toLocaleString()} theaters worldwide.\n\nDistributed via ${film.distributorName}.`
      : `.@${artistHandle}'s concert film '${film.title}' is now streaming on ${film.streamingDeal?.platform || 'streaming'}.`;

  return {
    id: `chartdata-film-launch-${film.id}-${totalDaysElapsed}`,
    authorHandle: 'chartdata',
    authorName: 'chart data',
    authorAvatar: CHART_DATA_AVATAR,
    content,
    timestamp: 'Just now',
    likes,
    retweets: Math.floor(likes / 6),
    replies: Math.floor(likes / 22),
    views: likes * 24,
    isVerified: true,
    media: film.poster || null,
    postedDay: totalDaysElapsed
  };
}

export function buildConcertFilmOpeningTweet(params: {
  artist: ArtistProfile;
  film: ConcertFilm;
  totalDaysElapsed: number;
}): Tweet {
  const { artist, film, totalDaysElapsed } = params;
  const artistHandle = (artist.name || '').replace(/\s+/g, '');
  const owM = (film.openingWeekendWorldwide / 1_000_000).toFixed(1);
  const domM = (film.openingWeekendDomestic / 1_000_000).toFixed(1);
  const intlM = (film.openingWeekendInternational / 1_000_000).toFixed(1);
  const likes = Math.floor(Math.max(24000, film.openingWeekendWorldwide / 1200 + (artist.stats.followers || 500000) / 35));

  return {
    id: `chartdata-film-ow-${film.id}-${totalDaysElapsed}`,
    authorHandle: 'chartdata',
    authorName: 'chart data',
    authorAvatar: CHART_DATA_AVATAR,
    content: `.@${artistHandle}'s '${film.title}' earns $${owM} million at the global box office in its opening weekend ($${domM}M domestic, $${intlM}M international).`,
    timestamp: 'Just now',
    likes,
    retweets: Math.floor(likes / 5.5),
    replies: Math.floor(likes / 20),
    views: likes * 28,
    isVerified: true,
    media: film.poster || null,
    postedDay: totalDaysElapsed
  };
}

export function buildConcertFilmMilestoneTweet(params: {
  artist: ArtistProfile;
  film: ConcertFilm;
  milestoneM: number;
  totalDaysElapsed: number;
}): Tweet {
  const { artist, film, milestoneM, totalDaysElapsed } = params;
  const artistHandle = (artist.name || '').replace(/\s+/g, '');
  const likes = Math.floor(Math.max(30000, milestoneM * 650 + (artist.stats.followers || 500000) / 30));

  return {
    id: `chartdata-film-ms-${film.id}-${milestoneM}-${totalDaysElapsed}`,
    authorHandle: 'chartdata',
    authorName: 'chart data',
    authorAvatar: CHART_DATA_AVATAR,
    content: `.@${artistHandle}'s '${film.title}' has officially surpassed $${milestoneM} million at the worldwide box office.`,
    timestamp: 'Just now',
    likes,
    retweets: Math.floor(likes / 5),
    replies: Math.floor(likes / 18),
    views: likes * 30,
    isVerified: true,
    media: film.poster || null,
    postedDay: totalDaysElapsed
  };
}

export function buildConcertFilmTheatricalWrapTweet(params: {
  artist: ArtistProfile;
  film: ConcertFilm;
  totalDaysElapsed: number;
}): Tweet {
  const { artist, film, totalDaysElapsed } = params;
  const artistHandle = (artist.name || '').replace(/\s+/g, '');
  const totalM = (film.worldwideBoxOffice / 1_000_000).toFixed(1);
  const likes = Math.floor(Math.max(25000, film.worldwideBoxOffice / 1500 + 12000));

  return {
    id: `chartdata-film-wrap-${film.id}-${totalDaysElapsed}`,
    authorHandle: 'chartdata',
    authorName: 'chart data',
    authorAvatar: CHART_DATA_AVATAR,
    content: `.@${artistHandle}'s '${film.title}' wraps its ${film.theatricalRunDays}-day theatrical run with $${totalM} million at the worldwide box office.`,
    timestamp: 'Just now',
    likes,
    retweets: Math.floor(likes / 6),
    replies: Math.floor(likes / 22),
    views: likes * 26,
    isVerified: true,
    media: film.poster || null,
    postedDay: totalDaysElapsed
  };
}

export function buildConcertFilmStreamingTweet(params: {
  artist: ArtistProfile;
  film: ConcertFilm;
  platform: ConcertFilmStreamer;
  totalPayout: number;
  isPostTheatrical: boolean;
  totalDaysElapsed: number;
}): Tweet {
  const { artist, film, platform, totalPayout, isPostTheatrical, totalDaysElapsed } = params;
  const artistHandle = (artist.name || '').replace(/\s+/g, '');
  const dealM = (totalPayout / 1_000_000).toFixed(1);
  const likes = Math.floor(Math.max(26000, totalPayout / 900 + (artist.stats.followers || 500000) / 32));

  const content = isPostTheatrical
    ? `${platform} officially acquires global streaming rights to @${artistHandle}'s '${film.title}' in a deal worth $${dealM} million following its theatrical run.`
    : `.@${artistHandle} signs an exclusive global streaming deal with ${platform} worth $${dealM} million for the concert film '${film.title}'.`;

  return {
    id: `chartdata-film-stream-${film.id}-${platform.replace(/\W+/g, '').toLowerCase()}-${totalDaysElapsed}`,
    authorHandle: 'chartdata',
    authorName: 'chart data',
    authorAvatar: CHART_DATA_AVATAR,
    content,
    timestamp: 'Just now',
    likes,
    retweets: Math.floor(likes / 5.5),
    replies: Math.floor(likes / 19),
    views: likes * 28,
    isVerified: true,
    media: film.poster || null,
    postedDay: totalDaysElapsed
  };
}

export function formatFilmDate(d?: { day: number; month: number; year: number }): string {
  if (!d) return 'TBD';
  const mName = MONTHS[d.month] || 'Jan';
  return `${mName.slice(0, 3)} ${d.day}, ${d.year}`;
}
