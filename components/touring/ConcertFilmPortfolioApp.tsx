import React, { useMemo, useState } from 'react';
import { Film } from 'lucide-react';
import { ArtistProfile, ConcertFilm } from '../../types';
import { formatFilmDate, formatFilmMoney } from './concertFilmUtils';

interface ConcertFilmPortfolioAppProps {
  artist: ArtistProfile;
  mode: 'all' | 'breakdown';
  onSelectFilm: (film: ConcertFilm) => void;
  onPitchFilm: (film: ConcertFilm) => void;
  onGoToStudio: () => void;
}

const ConcertFilmPortfolioApp: React.FC<ConcertFilmPortfolioAppProps> = ({
  artist,
  mode,
  onSelectFilm,
  onPitchFilm,
  onGoToStudio
}) => {
  const films = artist.concertFilms || [];
  const [routeFilter, setRouteFilter] = useState<'all' | 'Theatrical' | 'Streaming'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'profit' | 'boxoffice'>('recent');

  const portfolioTotals = useMemo(() => {
    let totalBoxOffice = 0;
    let totalDomestic = 0;
    let totalInternational = 0;
    let totalTheatricalNet = 0;
    let totalStreaming = 0;
    let totalBudgets = 0;
    let totalCatalogSales = 0;
    let totalCatalogStreams = 0;
    let totalTickets = 0;

    films.forEach(f => {
      totalBoxOffice += f.worldwideBoxOffice || 0;
      totalDomestic += f.domesticBoxOffice || 0;
      totalInternational += f.internationalBoxOffice || 0;
      totalTheatricalNet += f.artistTheatricalNet || 0;
      totalStreaming += f.streamingDeal?.totalPayout || 0;
      totalBudgets += f.totalBudgetPaid || 0;
      totalCatalogSales += f.catalogAlbumSalesBoosted || 0;
      totalCatalogStreams += f.catalogStreamsBoosted || 0;
      totalTickets += f.estimatedTicketsSold || 0;
    });

    const totalArtistGross = totalTheatricalNet + totalStreaming;
    const netProfit = totalArtistGross - totalBudgets;
    const roiPct = totalBudgets > 0 ? Math.round((netProfit / totalBudgets) * 100) : 0;

    return {
      totalBoxOffice,
      totalDomestic,
      totalInternational,
      totalTheatricalNet,
      totalStreaming,
      totalBudgets,
      totalArtistGross,
      netProfit,
      roiPct,
      totalCatalogSales,
      totalCatalogStreams,
      totalTickets
    };
  }, [films]);

  const displayedFilms = useMemo(() => {
    const filtered = films.filter(f => {
      if (routeFilter === 'all') return true;
      return f.releaseRoute === routeFilter;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'profit') {
        const netA =
          (a.artistTheatricalNet || 0) + (a.streamingDeal?.totalPayout || 0) - (a.totalBudgetPaid || 0);
        const netB =
          (b.artistTheatricalNet || 0) + (b.streamingDeal?.totalPayout || 0) - (b.totalBudgetPaid || 0);
        return netB - netA;
      }
      if (sortBy === 'boxoffice') {
        return (b.worldwideBoxOffice || 0) - (a.worldwideBoxOffice || 0);
      }
      return (b.releaseTotalDay || 0) - (a.releaseTotalDay || 0);
    });
  }, [films, routeFilter, sortBy]);

  if (films.length === 0) {
    return (
      <div className="p-4">
        <div className="rounded-2xl bg-[#0d0d14] border border-white/10 p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-zinc-400">
            <Film size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">No Concert Films Released Yet</h3>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-[290px] mx-auto">
              Turn a completed Arena or Stadium tour into a theatrical movie or streaming special to track box office, deals, and catalog lifts here.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStudio}
            className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold whitespace-nowrap"
          >
            Open Film Studio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-5 pb-10">
      {/* Combined Lifetime Portfolio Summary ("showing all of them together") */}
      <div className="rounded-2xl bg-[#0d0d14] border border-white/10 p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Combined Concert Filmography ({films.length} {films.length === 1 ? 'Film' : 'Films'})
            </p>
            <p
              className={`text-2xl font-black tabular-nums mt-0.5 ${
                portfolioTotals.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {portfolioTotals.netProfit >= 0 ? '+' : ''}
              {formatFilmMoney(portfolioTotals.netProfit)} Net
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-mono uppercase text-zinc-500">Portfolio ROI</p>
            <p
              className={`text-sm font-bold tabular-nums ${
                portfolioTotals.roiPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {portfolioTotals.roiPct >= 0 ? '+' : ''}
              {portfolioTotals.roiPct}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10 text-xs tabular-nums">
          <div className="bg-black/35 rounded-xl p-2.5 border border-white/5">
            <p className="text-[9px] font-mono uppercase text-zinc-500">Combined Box Office</p>
            <p className="text-sm font-extrabold text-white mt-0.5">
              {formatFilmMoney(portfolioTotals.totalBoxOffice)}
            </p>
          </div>
          <div className="bg-black/35 rounded-xl p-2.5 border border-white/5">
            <p className="text-[9px] font-mono uppercase text-zinc-500">Streaming Deals Total</p>
            <p className="text-sm font-extrabold text-sky-400 mt-0.5">
              {formatFilmMoney(portfolioTotals.totalStreaming)}
            </p>
          </div>
          <div className="bg-black/35 rounded-xl p-2.5 border border-white/5">
            <p className="text-[9px] font-mono uppercase text-zinc-500">Catalog Albums Sold</p>
            <p className="text-sm font-extrabold text-emerald-400 mt-0.5">
              +{portfolioTotals.totalCatalogSales.toLocaleString()}
            </p>
          </div>
          <div className="bg-black/35 rounded-xl p-2.5 border border-white/5">
            <p className="text-[9px] font-mono uppercase text-zinc-500">Total Budgets Paid</p>
            <p className="text-sm font-extrabold text-zinc-300 mt-0.5">
              {formatFilmMoney(portfolioTotals.totalBudgets)}
            </p>
          </div>
        </div>
      </div>

      {/* Mode = 'breakdown' adds Side-by-Side Detailed Financials across all films */}
      {mode === 'breakdown' && (
        <div className="rounded-2xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono uppercase tracking-wider text-zinc-300">
              Consolidated Earnings Ledger
            </h3>
            <span className="text-[10px] font-mono text-zinc-500 tabular-nums">
              {portfolioTotals.totalTickets.toLocaleString()} tickets sold
            </span>
          </div>

          <div className="space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-zinc-400">Domestic Box Office</span>
              <span className="text-white">{formatFilmMoney(portfolioTotals.totalDomestic)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">International Box Office</span>
              <span className="text-white">{formatFilmMoney(portfolioTotals.totalInternational)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Artist Theatrical Net (After Cuts)</span>
              <span className="text-emerald-400 font-semibold">
                +{formatFilmMoney(portfolioTotals.totalTheatricalNet)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Streaming License Payouts</span>
              <span className="text-sky-400 font-semibold">
                +{formatFilmMoney(portfolioTotals.totalStreaming)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Catalog Streams Driven</span>
              <span className="text-zinc-200">
                +{portfolioTotals.totalCatalogStreams.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-white/10 font-bold">
              <span className="text-white">Combined Net Profit</span>
              <span className={portfolioTotals.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {portfolioTotals.netProfit >= 0 ? '+' : ''}
                {formatFilmMoney(portfolioTotals.netProfit)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Sort Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex bg-zinc-950 p-1 rounded-xl border border-white/10 gap-1">
          {(['all', 'Theatrical', 'Streaming'] as const).map(filterOpt => (
            <button
              key={filterOpt}
              type="button"
              onClick={() => setRouteFilter(filterOpt)}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap ${
                routeFilter === filterOpt ? 'bg-white/15 text-white' : 'text-zinc-400'
              }`}
            >
              {filterOpt === 'all' ? 'All' : filterOpt}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as any)}
          className="bg-zinc-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-[10px] font-semibold text-zinc-300 focus:outline-none"
        >
          <option value="recent">Newest First</option>
          <option value="profit">Highest Profit</option>
          <option value="boxoffice">Highest Box Office</option>
        </select>
      </div>

      {/* All Concert Films List / Poster Cards */}
      <div className="space-y-3">
        {displayedFilms.map(film => {
          const streamingPayout = film.streamingDeal?.totalPayout || 0;
          const totalArtistTake = (film.artistTheatricalNet || 0) + streamingPayout;
          const filmNet = totalArtistTake - (film.totalBudgetPaid || 0);
          const needsPostTheatricalDeal =
            film.releaseRoute === 'Theatrical' && film.phase === 'Theatrical Complete' && !film.streamingDeal;

          return (
            <div
              key={film.id}
              className="rounded-2xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-3"
            >
              <div className="flex gap-3 items-start">
                <button
                  type="button"
                  onClick={() => onSelectFilm(film)}
                  className="w-20 aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/10 shrink-0"
                >
                  {film.poster ? (
                    <img
                      src={film.poster}
                      alt={film.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-600">
                      <Film size={20} />
                    </div>
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono uppercase text-amber-400">
                        {film.streamingDeal
                          ? `${film.releaseRoute === 'Theatrical' ? 'Theaters + ' : ''}${film.streamingDeal.platform}`
                          : film.phase}
                      </p>
                      <h4 className="text-sm font-extrabold text-white truncate">{film.title}</h4>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {film.tourName} • {formatFilmDate(film.releaseDate)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] tabular-nums">
                    <div>
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Box Office</p>
                      <p className="font-bold text-white">
                        {film.worldwideBoxOffice > 0 ? formatFilmMoney(film.worldwideBoxOffice) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Streaming</p>
                      <p className="font-bold text-sky-400">
                        {streamingPayout > 0 ? formatFilmMoney(streamingPayout) : 'Pending'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Net Profit</p>
                      <p className={`font-bold ${filmNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {filmNet >= 0 ? '+' : ''}
                        {formatFilmMoney(filmNet)}
                      </p>
                    </div>
                  </div>

                  {film.phase === 'In Theaters' && (
                    <div className="pt-1 space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-400 tabular-nums">
                        <span>In Theaters</span>
                        <span>
                          Day {film.daysInTheatersElapsed}/{film.theatricalRunDays}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((film.daysInTheatersElapsed / Math.max(1, film.theatricalRunDays)) * 100)
                            )}%`
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-1 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => onSelectFilm(film)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white whitespace-nowrap"
                >
                  Detailed Breakdown
                </button>
                {needsPostTheatricalDeal && (
                  <button
                    type="button"
                    onClick={() => onPitchFilm(film)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    Pitch Streaming Deal
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ConcertFilmPortfolioApp;
