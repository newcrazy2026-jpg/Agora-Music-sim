import { ArtistProfile, Song } from '../../types';

export interface AwardNominationMetrics {
  workStreams: number;
  workSales: number;
  peakRank: number; // 1..200 (201 = never charted)
  acclaimScore: number; // 0..100
  radioSpins: number;
  promoStrength: number; // 0..1
  hasMajorLabel: boolean;
  isFlop: boolean;
}

export type AwardShowProfile = 'grammy' | 'ama' | 'vma' | 'brit';

/**
 * Computes realistic award show metrics combining streams, pure sales, critical reception,
 * promo/radio campaign strength, label clout, and real peak chart rank inside the cycle.
 */
export function computeAwardMetrics(params: {
  artist: ArtistProfile;
  songs: Song[];
  workStreams: number;
  workTitle: string;
  baseAcclaim?: number;
  isVideoCategory?: boolean;
  minStreams: number;
  videoViews?: number;
  isAListDirector?: boolean;
}): AwardNominationMetrics {
  const {
    artist,
    songs,
    workStreams,
    workTitle,
    baseAcclaim,
    isVideoCategory,
    minStreams,
    videoViews = 0,
    isAListDirector = false,
  } = params;

  const workSales = songs.reduce(
    (sum, s) => sum + (Number(s.sales) || 0) + (Number(s.itunesSales) || 0),
    0
  );

  // Best peak chart rank across Billboard Hot 100 / Billboard 200 / Global / UK
  let peakRank = 201;
  for (const s of songs) {
    const candidates = [
      s.peakUsSpotifyRank,
      s.peakGlobalSpotifyRank,
      s.peakUkSpotifyRank,
      s.peakUsAppleMusicRank,
      s.peakGlobalAppleMusicRank,
    ];
    for (const r of candidates) {
      if (typeof r === 'number' && r > 0 && r < peakRank) {
        peakRank = r;
      }
    }
  }
  // Also check Billboard Hot 100 history entries matching submitted songs
  const titleSet = new Set(songs.map((s) => (s.title || '').toLowerCase().trim()));
  if (titleSet.size > 0 && Array.isArray(artist.billboardHistory)) {
    for (const wk of artist.billboardHistory) {
      for (const entry of wk?.entries || []) {
        if (entry?.title && titleSet.has(entry.title.toLowerCase().trim())) {
          if (entry.rank > 0 && entry.rank < peakRank) {
            peakRank = entry.rank;
          }
        }
      }
    }
  }

  // Critical acclaim: combine song quality, editorial/Pitchfork reviews if present, and deterministic baseline
  const avgQuality =
    songs.length > 0
      ? songs.reduce((acc, s) => acc + (Number(s.quality) || 55), 0) / songs.length
      : 55;
  const seedVal = (workTitle || 'work').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const seedBaseline = baseAcclaim ?? Math.floor((4.4 + (seedVal % 52) / 10) * 10);
  const acclaimScore = Math.max(
    30,
    Math.min(99, Math.round(seedBaseline * 0.45 + avgQuality * 0.55))
  );

  const radioSpins = songs.reduce((sum, s) => sum + (Number(s.radioSpins) || 0), 0);
  const hasMajorLabel = Boolean(
    artist.contract &&
      artist.contract.labelName &&
      artist.contract.labelName !== 'Independent'
  );

  // Promo strength from radio presence, active promotions/press, video traction, and label push
  const radioFactor = Math.min(1, radioSpins / 8000);
  const promoHistoryList = (artist as { promoHistory?: unknown[] }).promoHistory;
  const activePromosList = (artist as { activePromotions?: unknown[] }).activePromotions;
  const pressCount =
    (Array.isArray(promoHistoryList) ? promoHistoryList.length : 0) +
    (Array.isArray(activePromosList) ? activePromosList.length : 0);
  const pressFactor = Math.min(1, pressCount / 6);
  const labelBoost = hasMajorLabel ? 0.22 : 0.0;
  const directorBoost = isAListDirector ? 0.28 : 0.0;
  const videoFactor = isVideoCategory ? Math.min(1, videoViews / Math.max(500_000, minStreams)) : 0;
  const promoStrength = Math.min(
    1,
    radioFactor * 0.42 + pressFactor * 0.22 + labelBoost + directorBoost + videoFactor * 0.35
  );

  // Hard flop protection: songs/albums with weak streams AND weak sales AND no chart peak can't sneak in
  const effectiveFloor = Math.max(150_000, minStreams * 0.65);
  const isFlop =
    workStreams < effectiveFloor &&
    workSales < (songs.length > 1 ? 15_000 : 5_000) &&
    peakRank > 100;

  return {
    workStreams,
    workSales,
    peakRank,
    acclaimScore,
    radioSpins,
    promoStrength,
    hasMajorLabel,
    isFlop,
  };
}

/**
 * Returns a realistic nomination probability (0..0.92) for a specific award show.
 * Flops always return 0 so underperforming releases never receive unearned nominations.
 */
export function computeAwardNominationChance(
  show: AwardShowProfile,
  metrics: AwardNominationMetrics,
  options: {
    minStreams: number;
    artistFollowers: number;
    artistLoyalty: number;
    ukPopularity?: number;
  }
): number {
  if (metrics.isFlop) return 0;

  const { minStreams, artistFollowers, artistLoyalty, ukPopularity = 30 } = options;
  const streamFactor = Math.min(1, metrics.workStreams / Math.max(1, minStreams * 3.5));
  const salesFactor = Math.min(1, metrics.workSales / 150_000);
  const acclaimFactor = Math.max(0, Math.min(1, (metrics.acclaimScore - 42) / 56));
  const chartFactor =
    metrics.peakRank <= 1
      ? 1.0
      : metrics.peakRank <= 5
      ? 0.88
      : metrics.peakRank <= 10
      ? 0.78
      : metrics.peakRank <= 25
      ? 0.58
      : metrics.peakRank <= 50
      ? 0.38
      : metrics.peakRank <= 100
      ? 0.2
      : 0.04;
  const stanFactor =
    Math.min(1, artistFollowers / 6_000_000) * 0.45 +
    Math.min(1, artistLoyalty / 100) * 0.55;
  const ukFactor = Math.max(0, Math.min(1, ukPopularity / 100));

  let score = 0;
  if (show === 'grammy') {
    // Academy politics: acclaim + chart peak + promo/label + strong streaming baseline + sales
    score =
      acclaimFactor * 0.30 +
      streamFactor * 0.22 +
      chartFactor * 0.20 +
      metrics.promoStrength * 0.16 +
      salesFactor * 0.12;
    // Critically panned works rarely break through Grammys unless commercial juggernauts
    if (metrics.acclaimScore < 58 && chartFactor < 0.75) {
      score *= 0.45;
    }
  } else if (show === 'ama') {
    // Commercial + fan voting power + chart peak + sales/streams
    score =
      streamFactor * 0.30 +
      chartFactor * 0.26 +
      salesFactor * 0.16 +
      stanFactor * 0.18 +
      metrics.promoStrength * 0.10;
  } else if (show === 'vma') {
    // Cultural impact + promo/music video clout + chart peak + streams + fans
    score =
      metrics.promoStrength * 0.28 +
      streamFactor * 0.24 +
      chartFactor * 0.20 +
      stanFactor * 0.16 +
      acclaimFactor * 0.12;
  } else {
    // BRIT Awards: UK presence + chart peak + streams + acclaim + sales
    score =
      ukFactor * 0.28 +
      streamFactor * 0.24 +
      chartFactor * 0.20 +
      acclaimFactor * 0.16 +
      salesFactor * 0.12;
  }

  // Soft floor check so weak releases stay unlikely even above the flop cutoff
  if (metrics.workStreams < minStreams) {
    score *= Math.max(0.25, metrics.workStreams / Math.max(1, minStreams));
  }

  return Math.max(0, Math.min(0.92, score));
}
