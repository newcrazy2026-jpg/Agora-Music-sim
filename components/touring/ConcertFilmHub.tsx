import React, { useEffect, useMemo, useState } from 'react';
import {
  ArtistProfile,
  ConcertFilm,
  ConcertFilmAwardBody,
  ConcertFilmAwardEntry,
  ConcertFilmPremiereCity,
  ConcertFilmStreamingOffer
} from '../../types';
import {
  CONCERT_FILM_MARKETING_TIERS,
  CONCERT_FILM_PRODUCTION_TIERS,
  buildConcertFilmStreamingTweet,
  buildFilmPvodLaunchTweet,
  buildPremierePhotoTweet,
  createCinemaMerchItems,
  createLiveAlbumTracksFromFilm,
  generateStreamingOffers
} from './concertFilmUtils';
import ConcertFilmStudioApp from './ConcertFilmStudioApp';
import ConcertFilmPortfolioApp from './ConcertFilmPortfolioApp';
import ConcertFilmBreakdownModal from './ConcertFilmBreakdownModal';
import ConcertFilmPitchModal from './ConcertFilmPitchModal';
import ConcertFilmAwardsView from './ConcertFilmAwardsView';

interface ConcertFilmHubProps {
  artist: ArtistProfile;
  preselectedTourId?: string | null;
  initialFilmId?: string | null;
  onClearPreselection?: () => void;
  onUpdateArtist: (updated: ArtistProfile) => void;
}

const ConcertFilmHub: React.FC<ConcertFilmHubProps> = ({
  artist,
  preselectedTourId,
  initialFilmId,
  onClearPreselection,
  onUpdateArtist
}) => {
  const films = artist.concertFilms || [];
  const [subApp, setSubApp] = useState<'all' | 'breakdown' | 'awards' | 'studio'>(() => {
    if (preselectedTourId) return 'studio';
    return films.length > 0 ? 'all' : 'studio';
  });

  const [selectedBreakdownFilmId, setSelectedBreakdownFilmId] = useState<string | null>(
    initialFilmId || null
  );
  const [pitchTargetFilmId, setPitchTargetFilmId] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedTourId) {
      setSubApp('studio');
    }
  }, [preselectedTourId]);

  useEffect(() => {
    if (initialFilmId) {
      setSelectedBreakdownFilmId(initialFilmId);
    }
  }, [initialFilmId]);

  const selectedBreakdownFilm = useMemo(
    () => films.find(f => f.id === selectedBreakdownFilmId) || null,
    [films, selectedBreakdownFilmId]
  );

  const pitchTargetFilm = useMemo(
    () => films.find(f => f.id === pitchTargetFilmId) || null,
    [films, pitchTargetFilmId]
  );

  const postTheatricalOffers = useMemo(() => {
    if (!pitchTargetFilm) return [];
    const matchedTour = (artist.tours || []).find(t => t.id === pitchTargetFilm.tourId) || {
      id: pitchTargetFilm.tourId,
      name: pitchTargetFilm.tourName,
      type: pitchTargetFilm.tourType,
      venues: [],
      shows: [],
      nightsPerShow: 1,
      numShows: 10,
      status: 'Completed' as const,
      totalCost: 0,
      projectedRevenue: pitchTargetFilm.tourGross,
      actualRevenue: pitchTargetFilm.tourGross
    };
    return generateStreamingOffers({
      artist,
      tour: matchedTour,
      productionTier: pitchTargetFilm.productionTier || CONCERT_FILM_PRODUCTION_TIERS[0].id,
      marketingTier: pitchTargetFilm.marketingTier || CONCERT_FILM_MARKETING_TIERS[0].id,
      theatricalWorldwideBoxOffice: pitchTargetFilm.worldwideBoxOffice,
      isPostTheatrical: true,
      filmStyle: pitchTargetFilm.filmStyle,
      directorTier: pitchTargetFilm.directorTier,
      cinemaScore: pitchTargetFilm.cinemaScore,
      rtCriticScore: pitchTargetFilm.rtCriticScore
    });
  }, [artist, pitchTargetFilm]);

  const pendingPostTheatricalCount = films.filter(
    f =>
      f.releaseRoute === 'Theatrical' &&
      (f.phase === 'Theatrical Complete' || f.phase === 'PVOD Window') &&
      !f.streamingDeal
  ).length;

  const totalDaysElapsed = artist.currentYear * 365 + artist.currentMonth * 30 + artist.currentDay;

  const updateSingleFilm = (filmId: string, updater: (f: ConcertFilm) => ConcertFilm) => {
    return films.map(f => (f.id === filmId ? updater(f) : f));
  };

  const handleSignPostTheatricalDeal = (film: ConcertFilm, offer: ConcertFilmStreamingOffer) => {
    const isMgBonus = offer.dealStructure === 'mg_plus_bonus';
    const initialBonus = isMgBonus
      ? 0
      : Math.round(offer.performanceBonusCap * (0.45 + Math.random() * 0.45));
    const totalPayout = offer.upfrontLicenseFee + initialBonus;

    const updatedFilm: ConcertFilm = {
      ...film,
      phase: 'Theatrical + Streaming',
      streamingBoostDaysLeft: 21,
      pvodWindow: film.pvodWindow ? { ...film.pvodWindow, active: false, wrapped: true } : undefined,
      streamingDeal: {
        platform: offer.platform,
        dealType: 'Post-Theatrical SVOD Window',
        dealStructure: offer.dealStructure || 'flat_upfront',
        upfrontLicenseFee: offer.upfrontLicenseFee,
        performanceBonusEarned: initialBonus,
        totalPayout,
        contractMonths: offer.contractMonths,
        projectedViews: offer.projectedViews,
        signedDate: {
          day: artist.currentDay,
          month: artist.currentMonth,
          year: artist.currentYear
        },
        signedTotalDay: totalDaysElapsed,
        negotiated: Boolean(offer.negotiated),
        weeklyRankings: [],
        totalHoursWatched: 0
      }
    };

    const tweet = buildConcertFilmStreamingTweet({
      artist,
      film: updatedFilm,
      platform: offer.platform,
      totalPayout,
      isPostTheatrical: true,
      totalDaysElapsed
    });

    onUpdateArtist({
      ...artist,
      concertFilms: films.map(f => (f.id === film.id ? updatedFilm : f)),
      tweets: [tweet, ...(artist.tweets || [])],
      stats: {
        ...artist.stats,
        money: artist.stats.money + totalPayout,
        prestige: Math.min(100, (artist.stats.prestige || 20) + 2)
      }
    });
    setPitchTargetFilmId(null);
    setSelectedBreakdownFilmId(film.id);
  };

  const handleLaunchPvod = (film: ConcertFilm) => {
    const updatedFilm: ConcertFilm = {
      ...film,
      phase: 'PVOD Window',
      pvodWindow: {
        active: true,
        daysTotal: 30,
        daysElapsed: 0,
        buyPrice: 19.99,
        rentPrice: 5.99,
        revenue: 0,
        artistNet: 0,
        purchases: 0,
        rentals: 0,
        wrapped: false,
        startedDay: totalDaysElapsed
      }
    };
    const pvodTweet = buildFilmPvodLaunchTweet({ artist, film: updatedFilm, totalDaysElapsed });
    onUpdateArtist({
      ...artist,
      concertFilms: updateSingleFilm(film.id, () => updatedFilm),
      tweets: [pvodTweet, ...(artist.tweets || [])]
    });
  };

  const handleBookEncoreWeekend = (film: ConcertFilm) => {
    const encoreCost = film.tourType === 'Stadium Tour' ? 650000 : 350000;
    if (artist.stats.money < encoreCost || film.encoreWeekendBooked) return;
    onUpdateArtist({
      ...artist,
      concertFilms: updateSingleFilm(film.id, f => ({
        ...f,
        encoreWeekendBooked: true,
        encoreWeekendDay: (f.daysInTheatersElapsed || 0) + 1,
        marketingBudget: f.marketingBudget + encoreCost,
        totalBudgetPaid: f.totalBudgetPaid + encoreCost
      })),
      stats: {
        ...artist.stats,
        money: artist.stats.money - encoreCost
      }
    });
  };

  const handleUploadPremierePhoto = (
    film: ConcertFilm,
    photoDataUrl: string,
    city: ConcertFilmPremiereCity
  ) => {
    onUpdateArtist({
      ...artist,
      concertFilms: updateSingleFilm(film.id, f => ({
        ...f,
        premierePhoto: photoDataUrl,
        premiereCity: city,
        premiereTweetPosted: false
      }))
    });
  };

  const handlePostPremiereTweet = (film: ConcertFilm) => {
    if (!film.premierePhoto || film.premiereTweetPosted) return;
    const tweet = buildPremierePhotoTweet({ artist, film, totalDaysElapsed });
    onUpdateArtist({
      ...artist,
      concertFilms: updateSingleFilm(film.id, f => ({
        ...f,
        premiereTweetPosted: true
      })),
      tweets: [tweet, ...(artist.tweets || [])]
    });
  };

  const handleReleaseLiveAlbum = (film: ConcertFilm) => {
    if (film.liveAlbumReleased) return;
    const matchedTour = (artist.tours || []).find(t => t.id === film.tourId) || {
      id: film.tourId,
      name: film.tourName,
      type: film.tourType,
      venues: [],
      shows: [],
      nightsPerShow: 1,
      numShows: 10,
      status: 'Completed' as const,
      totalCost: 0,
      projectedRevenue: film.tourGross,
      actualRevenue: film.tourGross,
      setlist: film.setlistSongIds
    };
    const { liveAlbumTitle, newTracks } = createLiveAlbumTracksFromFilm({
      artist,
      tour: matchedTour,
      film
    });
    if (newTracks.length === 0) {
      onUpdateArtist({
        ...artist,
        concertFilms: updateSingleFilm(film.id, f => ({
          ...f,
          liveAlbumReleased: true,
          liveAlbumTitle
        }))
      });
      return;
    }
    onUpdateArtist({
      ...artist,
      songs: [...(artist.songs || []), ...newTracks],
      concertFilms: updateSingleFilm(film.id, f => ({
        ...f,
        liveAlbumReleased: true,
        liveAlbumTitle
      }))
    });
  };

  const handleLaunchCinemaMerch = (film: ConcertFilm) => {
    if (film.cinemaMerchLaunched) return;
    const newItems = createCinemaMerchItems({ artist, film });
    onUpdateArtist({
      ...artist,
      merch: [...newItems, ...(artist.merch || [])],
      concertFilms: updateSingleFilm(film.id, f => ({
        ...f,
        cinemaMerchLaunched: true,
        cinemaMerchRevenue: 0,
        cinemaMerchUnitsSold: 0
      }))
    });
  };

  const handleSubmitAward = (filmId: string, body: ConcertFilmAwardBody) => {
    const fee = 35000;
    if (artist.stats.money < fee) return;
    const category =
      body === 'Grammy' ? 'Best Music Film' : 'Outstanding Variety Special (Pre-Recorded)';
    const entry: ConcertFilmAwardEntry = {
      body,
      category,
      submittedDay: totalDaysElapsed,
      submittedYear: artist.currentYear,
      status: 'Submitted',
      nominationRevealDay: totalDaysElapsed + 7,
      ceremonyDay: totalDaysElapsed + 14
    };
    onUpdateArtist({
      ...artist,
      concertFilms: updateSingleFilm(filmId, f => ({
        ...f,
        awards: [...(f.awards || []), entry]
      })),
      stats: {
        ...artist.stats,
        money: artist.stats.money - fee
      }
    });
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden z-10 w-full bg-[#050608]">
      {/* Internal Sub-App Switcher inside Concert Films */}
      <div className="px-4 pt-3 pb-2.5 border-b border-white/[0.08] bg-[#08090d] shrink-0">
        <div className="flex bg-black p-1 rounded-xl border border-white/10 gap-1">
          <button
            type="button"
            onClick={() => {
              setSubApp('all');
              onClearPreselection?.();
            }}
            className={`flex-1 min-h-[38px] px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
              subApp === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Films ({films.length})
          </button>

          <button
            type="button"
            onClick={() => setSubApp('breakdown')}
            className={`flex-1 min-h-[38px] px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors flex items-center justify-center gap-1 ${
              subApp === 'breakdown'
                ? 'bg-white/15 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Ledger</span>
            {pendingPostTheatricalCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-[#D4A853] text-black text-[9px] font-black">
                {pendingPostTheatricalCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubApp('awards')}
            className={`flex-1 min-h-[38px] px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
              subApp === 'awards' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Awards
          </button>

          <button
            type="button"
            onClick={() => setSubApp('studio')}
            className={`flex-1 min-h-[38px] px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
              subApp === 'studio'
                ? 'bg-[#D4A853] text-black'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            + Studio
          </button>
        </div>
      </div>

      {/* Active Sub-App Body */}
      <div className="flex-1 overflow-y-auto custom-scroll">
        {subApp === 'studio' ? (
          <ConcertFilmStudioApp
            artist={artist}
            preselectedTourId={preselectedTourId}
            onUpdateArtist={onUpdateArtist}
            onFilmCreated={filmId => {
              onClearPreselection?.();
              setSubApp('all');
              setSelectedBreakdownFilmId(filmId);
            }}
          />
        ) : subApp === 'awards' ? (
          <ConcertFilmAwardsView
            artist={artist}
            onSelectFilm={film => setSelectedBreakdownFilmId(film.id)}
            onSubmitAward={handleSubmitAward}
            onGoToStudio={() => setSubApp('studio')}
          />
        ) : (
          <ConcertFilmPortfolioApp
            artist={artist}
            mode={subApp}
            onSelectFilm={film => setSelectedBreakdownFilmId(film.id)}
            onPitchFilm={film => setPitchTargetFilmId(film.id)}
            onGoToStudio={() => setSubApp('studio')}
          />
        )}
      </div>

      {/* Per-Film Detailed Breakdown Modal */}
      {selectedBreakdownFilm && (
        <ConcertFilmBreakdownModal
          film={selectedBreakdownFilm}
          artistCash={artist.stats.money}
          onClose={() => setSelectedBreakdownFilmId(null)}
          onOpenStreamingPitch={film => {
            setSelectedBreakdownFilmId(null);
            setPitchTargetFilmId(film.id);
          }}
          onLaunchPvod={handleLaunchPvod}
          onBookEncoreWeekend={handleBookEncoreWeekend}
          onUploadPremierePhoto={handleUploadPremierePhoto}
          onPostPremiereTweet={handlePostPremiereTweet}
          onReleaseLiveAlbum={handleReleaseLiveAlbum}
          onLaunchCinemaMerch={handleLaunchCinemaMerch}
        />
      )}

      {/* Post-Theatrical Streaming Deal Pitch Modal */}
      {pitchTargetFilm && (
        <ConcertFilmPitchModal
          filmTitle={pitchTargetFilm.title}
          tourName={pitchTargetFilm.tourName}
          poster={pitchTargetFilm.poster}
          isPostTheatrical={true}
          worldwideBoxOffice={pitchTargetFilm.worldwideBoxOffice}
          cinemaScore={pitchTargetFilm.cinemaScore}
          rtCriticScore={pitchTargetFilm.rtCriticScore}
          initialOffers={postTheatricalOffers}
          onSignDeal={offer => handleSignPostTheatricalDeal(pitchTargetFilm, offer)}
          onClose={() => setPitchTargetFilmId(null)}
        />
      )}
    </div>
  );
};

export default ConcertFilmHub;
