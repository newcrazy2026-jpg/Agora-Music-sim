import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArtistProfile,
  ConcertFilm,
  ConcertFilmDistributor,
  ConcertFilmMarketingTier,
  ConcertFilmProductionTier,
  ConcertFilmReleaseRoute,
  ConcertFilmStreamingOffer,
  Tour,
  TourType
} from '../../types';
import { Film } from 'lucide-react';
import { Icons } from '../../constants';
import {
  CONCERT_FILM_DISTRIBUTORS,
  CONCERT_FILM_MARKETING_TIERS,
  CONCERT_FILM_PRODUCTION_TIERS,
  buildConcertFilmAnnouncementTweet,
  buildConcertFilmStreamingTweet,
  estimateTheatricalBoxOffice,
  formatFilmMoney,
  generateStreamingOffers,
  getConcertFilmBudgets,
  getConcertFilmLinkedAlbums,
  getTourAttendanceTotal,
  getTourGrossTotal,
  isTourEligibleForFilm
} from './concertFilmUtils';
import ConcertFilmPitchModal from './ConcertFilmPitchModal';

interface ConcertFilmStudioAppProps {
  artist: ArtistProfile;
  preselectedTourId?: string | null;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onFilmCreated: (filmId: string) => void;
}

const ConcertFilmStudioApp: React.FC<ConcertFilmStudioAppProps> = ({
  artist,
  preselectedTourId,
  onUpdateArtist,
  onFilmCreated
}) => {
  const existingFilms = artist.concertFilms || [];
  const filmedTourIds = useMemo(() => new Set(existingFilms.map(f => f.tourId)), [existingFilms]);

  const eligibleTours = useMemo(
    () => (artist.tours || []).filter(t => isTourEligibleForFilm(t) && !filmedTourIds.has(t.id)),
    [artist.tours, filmedTourIds]
  );

  const [selectedTourId, setSelectedTourId] = useState<string>(() => {
    if (preselectedTourId && eligibleTours.some(t => t.id === preselectedTourId)) {
      return preselectedTourId;
    }
    return eligibleTours[0]?.id || '';
  });

  useEffect(() => {
    if (preselectedTourId && eligibleTours.some(t => t.id === preselectedTourId)) {
      setSelectedTourId(preselectedTourId);
    } else if (!eligibleTours.some(t => t.id === selectedTourId)) {
      setSelectedTourId(eligibleTours[0]?.id || '');
    }
  }, [preselectedTourId, eligibleTours, selectedTourId]);

  const selectedTour: Tour | undefined = useMemo(
    () => eligibleTours.find(t => t.id === selectedTourId),
    [eligibleTours, selectedTourId]
  );

  const [filmTitle, setFilmTitle] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('The Concert Film');
  const [runtimeMinutes, setRuntimeMinutes] = useState<number>(138);
  const [customPoster, setCustomPoster] = useState<string | null>(null);
  const [productionTier, setProductionTier] = useState<ConcertFilmProductionTier>('cinema_atmos');
  const [marketingTier, setMarketingTier] = useState<ConcertFilmMarketingTier>('national_cinema');
  const [releaseRoute, setReleaseRoute] = useState<ConcertFilmReleaseRoute>('Theatrical');
  const [distributor, setDistributor] = useState<ConcertFilmDistributor>('AMC / Direct Exhibitor');
  const [theatricalRunDays, setTheatricalRunDays] = useState<number>(35);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pendingPitchOffers, setPendingPitchOffers] = useState<ConcertFilmStreamingOffer[] | null>(null);

  const posterInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedTour) return;
    const cleanTourName = selectedTour.name.replace(/\s*\(Opening.*\)$/i, '').trim();
    setFilmTitle(`${artist.name}: ${cleanTourName}`);
    setCustomPoster(selectedTour.poster || null);
    setErrorMsg(null);
  }, [selectedTour?.id, artist.name]);

  const activePoster = customPoster ?? selectedTour?.poster ?? null;

  const budgets = useMemo(() => {
    if (!selectedTour) {
      return { productionBudget: 0, masteringBudget: 0, marketingBudget: 0, totalBudget: 0 };
    }
    return getConcertFilmBudgets({
      tour: selectedTour,
      productionTier,
      marketingTier,
      releaseRoute
    });
  }, [selectedTour, productionTier, marketingTier, releaseRoute]);

  const theatricalPreview = useMemo(() => {
    if (!selectedTour || releaseRoute !== 'Theatrical') return null;
    return estimateTheatricalBoxOffice({
      artist,
      tour: selectedTour,
      productionTier,
      marketingTier,
      distributor,
      theatricalRunDays
    });
  }, [artist, selectedTour, productionTier, marketingTier, distributor, theatricalRunDays, releaseRoute]);

  const handlePosterUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setCustomPoster(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const totalDaysElapsed = (artist.currentYear * 365) + (artist.currentMonth * 30) + artist.currentDay;

  const handleGreenlight = () => {
    if (!selectedTour) return;
    const cleanTitle = filmTitle.trim();
    if (!cleanTitle) {
      setErrorMsg('Enter a title for your concert film.');
      return;
    }
    if (artist.stats.money < budgets.totalBudget) {
      setErrorMsg(
        `Insufficient funds. Need ${formatFilmMoney(budgets.totalBudget)} to cover filming, mastering & rollout.`
      );
      return;
    }
    setErrorMsg(null);

    if (releaseRoute === 'Streaming') {
      const offers = generateStreamingOffers({
        artist,
        tour: selectedTour,
        productionTier,
        marketingTier,
        isPostTheatrical: false
      });
      setPendingPitchOffers(offers);
      return;
    }

    // Launch Theatrical Release immediately
    const distCfg =
      CONCERT_FILM_DISTRIBUTORS.find(d => d.id === distributor) || CONCERT_FILM_DISTRIBUTORS[0];
    const linkedAlbums = getConcertFilmLinkedAlbums(artist, selectedTour);
    const filmId = `concert-film-${Date.now()}`;

    const newFilm: ConcertFilm = {
      id: filmId,
      tourId: selectedTour.id,
      tourName: selectedTour.name,
      tourType: selectedTour.type,
      tourGross: getTourGrossTotal(selectedTour),
      tourAttendance: getTourAttendanceTotal(selectedTour),
      title: cleanTitle,
      subtitle: subtitle.trim() || undefined,
      directorCredit: `${artist.name} Productions`,
      runtimeMinutes,
      poster: activePoster,
      productionTier,
      marketingTier,
      productionBudget: budgets.productionBudget,
      masteringBudget: budgets.masteringBudget,
      marketingBudget: budgets.marketingBudget,
      totalBudgetPaid: budgets.totalBudget,
      distributorName: distributor,
      releaseRoute: 'Theatrical',
      phase: 'In Theaters',
      releaseDate: {
        day: artist.currentDay,
        month: artist.currentMonth,
        year: artist.currentYear
      },
      releaseTotalDay: totalDaysElapsed,
      theatricalRunDays,
      daysInTheatersElapsed: 0,
      exhibitorCutPct: distCfg.exhibitorCutPct,
      distributorFeePct: distCfg.distributorFeePct,
      openingWeekendDomestic: 0,
      openingWeekendInternational: 0,
      openingWeekendWorldwide: 0,
      openingWeekendPosted: false,
      domesticBoxOffice: 0,
      internationalBoxOffice: 0,
      worldwideBoxOffice: 0,
      exhibitorCutTotal: 0,
      distributorFeeTotal: 0,
      artistTheatricalNet: 0,
      streamingBoostDaysLeft: 0,
      catalogAlbumSalesBoosted: 0,
      catalogStreamsBoosted: 0,
      linkedAlbumTitles: linkedAlbums,
      setlistSongIds: selectedTour.setlist || [],
      milestonesTweeted: [],
      theatricalWrapTweetPosted: false,
      dailyBoxOfficeHistory: [],
      peakScreens: theatricalPreview?.peakScreens || 2200,
      estimatedTicketsSold: 0
    };

    const launchTweet = buildConcertFilmAnnouncementTweet({
      artist,
      film: newFilm,
      totalDaysElapsed
    });

    onUpdateArtist({
      ...artist,
      concertFilms: [newFilm, ...existingFilms],
      tweets: [launchTweet, ...(artist.tweets || [])],
      stats: {
        ...artist.stats,
        money: artist.stats.money - budgets.totalBudget,
        prestige: Math.min(100, (artist.stats.prestige || 20) + 3)
      }
    });
    onFilmCreated(filmId);
  };

  const handleSignDirectStreamer = (offer: ConcertFilmStreamingOffer) => {
    if (!selectedTour) return;
    if (artist.stats.money < budgets.totalBudget) {
      setErrorMsg(`Insufficient funds to cover production costs (${formatFilmMoney(budgets.totalBudget)}).`);
      setPendingPitchOffers(null);
      return;
    }

    const cleanTitle = filmTitle.trim() || `${artist.name}: ${selectedTour.name}`;
    const linkedAlbums = getConcertFilmLinkedAlbums(artist, selectedTour);
    const filmId = `concert-film-${Date.now()}`;
    const bonusEarned = Math.round(offer.performanceBonusCap * (0.45 + Math.random() * 0.45));
    const totalPayout = offer.upfrontLicenseFee + bonusEarned;

    const newFilm: ConcertFilm = {
      id: filmId,
      tourId: selectedTour.id,
      tourName: selectedTour.name,
      tourType: selectedTour.type,
      tourGross: getTourGrossTotal(selectedTour),
      tourAttendance: getTourAttendanceTotal(selectedTour),
      title: cleanTitle,
      subtitle: subtitle.trim() || undefined,
      directorCredit: `${artist.name} Productions`,
      runtimeMinutes,
      poster: activePoster,
      productionTier,
      marketingTier,
      productionBudget: budgets.productionBudget,
      masteringBudget: budgets.masteringBudget,
      marketingBudget: budgets.marketingBudget,
      totalBudgetPaid: budgets.totalBudget,
      distributorName: 'Direct-to-Streamer',
      releaseRoute: 'Streaming',
      phase: 'Streaming Exclusive',
      releaseDate: {
        day: artist.currentDay,
        month: artist.currentMonth,
        year: artist.currentYear
      },
      releaseTotalDay: totalDaysElapsed,
      theatricalRunDays: 0,
      daysInTheatersElapsed: 0,
      exhibitorCutPct: 0,
      distributorFeePct: 0,
      openingWeekendDomestic: 0,
      openingWeekendInternational: 0,
      openingWeekendWorldwide: 0,
      domesticBoxOffice: 0,
      internationalBoxOffice: 0,
      worldwideBoxOffice: 0,
      exhibitorCutTotal: 0,
      distributorFeeTotal: 0,
      artistTheatricalNet: 0,
      streamingDeal: {
        platform: offer.platform,
        dealType: 'Direct Exclusive',
        upfrontLicenseFee: offer.upfrontLicenseFee,
        performanceBonusEarned: bonusEarned,
        totalPayout,
        contractMonths: offer.contractMonths,
        projectedViews: offer.projectedViews,
        signedDate: {
          day: artist.currentDay,
          month: artist.currentMonth,
          year: artist.currentYear
        },
        signedTotalDay: totalDaysElapsed,
        negotiated: Boolean(offer.negotiated)
      },
      streamingBoostDaysLeft: 21,
      catalogAlbumSalesBoosted: 0,
      catalogStreamsBoosted: 0,
      linkedAlbumTitles: linkedAlbums,
      setlistSongIds: selectedTour.setlist || [],
      milestonesTweeted: [],
      dailyBoxOfficeHistory: [],
      peakScreens: 0,
      estimatedTicketsSold: 0
    };

    const dealTweet = buildConcertFilmStreamingTweet({
      artist,
      film: newFilm,
      platform: offer.platform,
      totalPayout,
      isPostTheatrical: false,
      totalDaysElapsed
    });

    setPendingPitchOffers(null);
    onUpdateArtist({
      ...artist,
      concertFilms: [newFilm, ...existingFilms],
      tweets: [dealTweet, ...(artist.tweets || [])],
      stats: {
        ...artist.stats,
        money: artist.stats.money - budgets.totalBudget + totalPayout,
        prestige: Math.min(100, (artist.stats.prestige || 20) + 4)
      }
    });
    onFilmCreated(filmId);
  };

  if (eligibleTours.length === 0) {
    const completedArenaOrStadiumCount = (artist.tours || []).filter(isTourEligibleForFilm).length;
    return (
      <div className="p-4 space-y-4">
        <div className="rounded-2xl bg-[#0d0d14] border border-white/10 p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-amber-400">
            <Film size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">
              {completedArenaOrStadiumCount > 0
                ? 'All Arena & Stadium Tours Filmed'
                : 'No Eligible Tours Ready Yet'}
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-[300px] mx-auto">
              {completedArenaOrStadiumCount > 0
                ? 'You have already turned every completed Arena and Stadium tour into a concert film. Wrap another Arena or Stadium run to start a new production.'
                : 'Complete an Arena Tour or Stadium Tour first. Once the final date wraps, you can finance and release a concert movie here.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-5 pb-10">
      {/* 1. Tour Selection */}
      <div className="space-y-2">
        <label className="block text-[10px] font-mono uppercase tracking-widest text-zinc-400">
          1. Completed Arena / Stadium Tour
        </label>
        <div className="space-y-2">
          {eligibleTours.map(tour => {
            const isSelected = tour.id === selectedTourId;
            return (
              <button
                key={tour.id}
                type="button"
                onClick={() => setSelectedTourId(tour.id)}
                className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center gap-3 ${
                  isSelected
                    ? 'bg-amber-500/10 border-amber-500/50'
                    : 'bg-[#0d0d14] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="w-11 h-14 rounded-lg overflow-hidden bg-zinc-900 border border-white/10 shrink-0">
                  {tour.poster ? (
                    <img
                      src={tour.poster}
                      alt={tour.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-600">
                      <Icons.Globe size={16} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-mono uppercase text-amber-400">{tour.type}</p>
                  <p className="text-sm font-bold text-white truncate">{tour.name}</p>
                  <p className="text-[11px] text-zinc-400 tabular-nums">
                    {formatFilmMoney(getTourGrossTotal(tour))} gross •{' '}
                    {getTourAttendanceTotal(tour).toLocaleString()} fans
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Title & Custom Poster */}
      {selectedTour && (
        <>
          <div className="rounded-2xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-3.5">
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              2. Film Identity &amp; Theatrical Poster
            </p>

            <div className="flex gap-3.5 items-start">
              <div className="space-y-2 shrink-0">
                <div className="w-24 aspect-[2/3] rounded-xl overflow-hidden bg-zinc-950 border border-white/15 relative">
                  {activePoster ? (
                    <img
                      src={activePoster}
                      alt="Concert film poster"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600 p-2 text-center">
                      <Icons.Image size={20} />
                      <span className="text-[9px] font-mono uppercase mt-1">No Poster</span>
                    </div>
                  )}
                </div>
                <input
                  ref={posterInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePosterUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => posterInputRef.current?.click()}
                  className="w-24 min-h-[36px] px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[10px] font-semibold text-zinc-200 whitespace-nowrap"
                >
                  Upload Poster
                </button>
                {selectedTour.poster && customPoster !== selectedTour.poster && (
                  <button
                    type="button"
                    onClick={() => setCustomPoster(selectedTour.poster || null)}
                    className="w-24 text-[10px] text-amber-400 hover:underline text-center block"
                  >
                    Use Tour Poster
                  </button>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
                    Film Title
                  </label>
                  <input
                    type="text"
                    value={filmTitle}
                    onChange={e => setFilmTitle(e.target.value)}
                    placeholder="Artist: World Tour Film"
                    className="w-full bg-zinc-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
                    Cut / Tagline
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={e => setSubtitle(e.target.value)}
                    placeholder="The Concert Film"
                    className="w-full bg-zinc-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
                    Runtime (min)
                  </label>
                  <div className="flex gap-1.5">
                    {[105, 138, 169].map(mins => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setRuntimeMinutes(mins)}
                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-mono border ${
                          runtimeMinutes === mins
                            ? 'bg-white/15 border-white/30 text-white font-bold'
                            : 'bg-zinc-950 border-white/10 text-zinc-400'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Production & Mastering Budget */}
          <div className="space-y-2">
            <label className="block text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              3. Production &amp; Camera Package
            </label>
            <div className="space-y-2">
              {CONCERT_FILM_PRODUCTION_TIERS.map(tier => {
                const isStadium = selectedTour.type === TourType.STADIUM_TOUR;
                const cost =
                  (isStadium ? tier.stadiumProductionCost : tier.arenaProductionCost) +
                  (isStadium ? tier.stadiumMasteringCost : tier.arenaMasteringCost);
                const selected = productionTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setProductionTier(tier.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      selected
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'bg-[#0d0d14] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{tier.name}</span>
                      <span className="text-xs font-black text-amber-400 tabular-nums shrink-0">
                        {formatFilmMoney(cost)}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      {tier.cameraSpec} • {tier.audioSpec}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Release Strategy */}
          <div className="space-y-3">
            <label className="block text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              4. Release Distribution Route
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReleaseRoute('Theatrical')}
                className={`min-h-[48px] p-3 rounded-xl border text-left transition-colors ${
                  releaseRoute === 'Theatrical'
                    ? 'bg-emerald-500/10 border-emerald-500/50'
                    : 'bg-[#0d0d14] border-white/10'
                }`}
              >
                <p className="text-xs font-bold text-white">Theaters First</p>
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  Box office run + streaming pitch later
                </p>
              </button>

              <button
                type="button"
                onClick={() => setReleaseRoute('Streaming')}
                className={`min-h-[48px] p-3 rounded-xl border text-left transition-colors ${
                  releaseRoute === 'Streaming'
                    ? 'bg-sky-500/10 border-sky-500/50'
                    : 'bg-[#0d0d14] border-white/10'
                }`}
              >
                <p className="text-xs font-bold text-white">Pitch to Streamers</p>
                <p className="text-[10px] text-zinc-400 mt-0.5">
                  Immediate Netflix / Disney+ deal
                </p>
              </button>
            </div>

            {releaseRoute === 'Theatrical' && (
              <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-3">
                <div className="space-y-1.5">
                  <p className="text-[10px] font-mono uppercase text-zinc-400">Theatrical Distributor</p>
                  {CONCERT_FILM_DISTRIBUTORS.map(dist => {
                    const active = distributor === dist.id;
                    return (
                      <button
                        key={dist.id}
                        type="button"
                        onClick={() => setDistributor(dist.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                          active
                            ? 'bg-white/10 border-white/30'
                            : 'bg-zinc-950/70 border-white/5 hover:border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{dist.id}</span>
                          <span className="text-[10px] font-mono text-zinc-400 tabular-nums shrink-0">
                            Fee {Math.round(dist.distributorFeePct * 100)}%
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5">{dist.notes}</p>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <p className="text-[10px] font-mono uppercase text-zinc-400 mb-1.5">
                    Theatrical Window Length
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { days: 28, label: '4 Weeks' },
                      { days: 35, label: '5 Weeks' },
                      { days: 42, label: '6 Weeks' }
                    ].map(opt => (
                      <button
                        key={opt.days}
                        type="button"
                        onClick={() => setTheatricalRunDays(opt.days)}
                        className={`min-h-[40px] rounded-lg border text-xs font-semibold ${
                          theatricalRunDays === opt.days
                            ? 'bg-white/15 border-white/30 text-white'
                            : 'bg-zinc-950 border-white/10 text-zinc-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Marketing Budget */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-mono uppercase text-zinc-400">
                {releaseRoute === 'Theatrical'
                  ? 'Prints & Advertising (P&A) Budget'
                  : 'Streaming Premiere Campaign'}
              </p>
              {CONCERT_FILM_MARKETING_TIERS.map(mkt => {
                const isStadium = selectedTour.type === TourType.STADIUM_TOUR;
                const mktCost =
                  releaseRoute === 'Theatrical'
                    ? isStadium
                      ? mkt.theatricalCostStadium
                      : mkt.theatricalCostArena
                    : isStadium
                    ? mkt.streamingCostStadium
                    : mkt.streamingCostArena;
                const active = marketingTier === mkt.id;
                return (
                  <button
                    key={mkt.id}
                    type="button"
                    onClick={() => setMarketingTier(mkt.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      active
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'bg-[#0d0d14] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{mkt.name}</span>
                      <span className="text-xs font-black text-amber-400 tabular-nums shrink-0">
                        {mktCost === 0 ? 'Included ($0)' : formatFilmMoney(mktCost)}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {releaseRoute === 'Theatrical' ? mkt.theatricalSummary : mkt.streamingSummary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Budget Summary & Action */}
          <div className="rounded-2xl bg-[#0d0d14] border border-white/10 p-4 space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Production Invoice &amp; Forecast
            </p>
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-zinc-400">Filming &amp; Post-Production</span>
                <span className="text-zinc-200">{formatFilmMoney(budgets.productionBudget)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Mastering &amp; Audio Finish</span>
                <span className="text-zinc-200">{formatFilmMoney(budgets.masteringBudget)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">P&amp;A / Marketing Spend</span>
                <span className="text-zinc-200">{formatFilmMoney(budgets.marketingBudget)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/10 font-bold">
                <span className="text-white">Total Upfront Budget</span>
                <span className="text-amber-400">{formatFilmMoney(budgets.totalBudget)}</span>
              </div>
            </div>

            {theatricalPreview && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px] tabular-nums">
                <div className="bg-black/40 rounded-lg p-2.5 border border-white/5">
                  <p className="text-[9px] font-mono uppercase text-zinc-500">Est. Opening Wknd</p>
                  <p className="font-bold text-white">
                    {formatFilmMoney(theatricalPreview.projectedOpeningWeekend)}
                  </p>
                </div>
                <div className="bg-black/40 rounded-lg p-2.5 border border-white/5">
                  <p className="text-[9px] font-mono uppercase text-zinc-500">Projected WW Total</p>
                  <p className="font-bold text-emerald-400">
                    {formatFilmMoney(theatricalPreview.projectedWorldwideLow)} –{' '}
                    {formatFilmMoney(theatricalPreview.projectedWorldwideHigh)}
                  </p>
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              onClick={handleGreenlight}
              className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black uppercase tracking-wider transition-colors"
            >
              {releaseRoute === 'Theatrical'
                ? `Greenlight Theatrical Release (${formatFilmMoney(budgets.totalBudget)})`
                : `Pay ${formatFilmMoney(budgets.totalBudget)} & Open Streaming Pitch`}
            </button>
          </div>
        </>
      )}

      {pendingPitchOffers && selectedTour && (
        <ConcertFilmPitchModal
          filmTitle={filmTitle.trim() || `${artist.name}: ${selectedTour.name}`}
          tourName={selectedTour.name}
          poster={activePoster}
          isPostTheatrical={false}
          initialOffers={pendingPitchOffers}
          onSignDeal={handleSignDirectStreamer}
          onClose={() => setPendingPitchOffers(null)}
        />
      )}
    </div>
  );
};

export default ConcertFilmStudioApp;
