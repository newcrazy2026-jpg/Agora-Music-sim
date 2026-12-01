import React, { useEffect, useMemo, useState } from 'react';
import { ArtistProfile, ConcertFilm, ConcertFilmStreamingOffer } from '../../types';
import {
  buildConcertFilmStreamingTweet,
  CONCERT_FILM_MARKETING_TIERS,
  CONCERT_FILM_PRODUCTION_TIERS,
  generateStreamingOffers
} from './concertFilmUtils';
import ConcertFilmStudioApp from './ConcertFilmStudioApp';
import ConcertFilmPortfolioApp from './ConcertFilmPortfolioApp';
import ConcertFilmBreakdownModal from './ConcertFilmBreakdownModal';
import ConcertFilmPitchModal from './ConcertFilmPitchModal';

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
  const [subApp, setSubApp] = useState<'all' | 'breakdown' | 'studio'>(() => {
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
      isPostTheatrical: true
    });
  }, [artist, pitchTargetFilm]);

  const pendingPostTheatricalCount = films.filter(
    f => f.releaseRoute === 'Theatrical' && f.phase === 'Theatrical Complete' && !f.streamingDeal
  ).length;

  const totalDaysElapsed = (artist.currentYear * 365) + (artist.currentMonth * 30) + artist.currentDay;

  const handleSignPostTheatricalDeal = (film: ConcertFilm, offer: ConcertFilmStreamingOffer) => {
    const bonusEarned = Math.round(offer.performanceBonusCap * (0.45 + Math.random() * 0.45));
    const totalPayout = offer.upfrontLicenseFee + bonusEarned;

    const updatedFilm: ConcertFilm = {
      ...film,
      phase: 'Theatrical + Streaming',
      streamingBoostDaysLeft: 21,
      streamingDeal: {
        platform: offer.platform,
        dealType: 'Post-Theatrical SVOD Window',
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

  return (
    <div className="flex-1 flex flex-col overflow-hidden z-10 w-full">
      {/* Internal Sub-App Switcher inside Touring Films */}
      <div className="px-4 pt-3 pb-2 border-b border-white/5 bg-[#07070c] shrink-0">
        <div className="flex bg-zinc-950 p-1 rounded-xl border border-white/10 gap-1">
          <button
            type="button"
            onClick={() => {
              setSubApp('all');
              onClearPreselection?.();
            }}
            className={`flex-1 py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
              subApp === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All Films ({films.length})
          </button>

          <button
            type="button"
            onClick={() => setSubApp('breakdown')}
            className={`flex-1 py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors flex items-center justify-center gap-1 ${
              subApp === 'breakdown'
                ? 'bg-white/15 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Breakdown</span>
            {pendingPostTheatricalCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-amber-500 text-black text-[9px] font-black">
                {pendingPostTheatricalCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubApp('studio')}
            className={`flex-1 py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors ${
              subApp === 'studio'
                ? 'bg-amber-500 text-black'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            + Film Studio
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
          onClose={() => setSelectedBreakdownFilmId(null)}
          onOpenStreamingPitch={film => {
            setSelectedBreakdownFilmId(null);
            setPitchTargetFilmId(film.id);
          }}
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
          initialOffers={postTheatricalOffers}
          onSignDeal={offer => handleSignPostTheatricalDeal(pitchTargetFilm, offer)}
          onClose={() => setPitchTargetFilmId(null)}
        />
      )}
    </div>
  );
};

export default ConcertFilmHub;
