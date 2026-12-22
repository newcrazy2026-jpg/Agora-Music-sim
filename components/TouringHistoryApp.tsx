import React, { useMemo, useState } from 'react';
import { ArtistProfile, Tour, TourShow } from '../types';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, MapPin, Ticket } from 'lucide-react';

interface TouringHistoryAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMoneyCompact(num: number): string {
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

function formatCountCompact(num: number): string {
  if (!num || num <= 0) return '-';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.round(num).toLocaleString();
}

function formatShortDate(d?: { day: number; month: number; year: number } | null): string {
  if (!d) return '';
  const m = SHORT_MONTHS[d.month] || 'Jan';
  return `${m} ${d.day}`;
}

function formatTourDateRange(tour: Tour): string {
  const shows = tour.shows || [];
  let start = tour.startDate;
  let end = tour.endDate;
  if ((!start || !end) && shows.length > 0) {
    const sorted = [...shows].sort((a, b) => {
      const av = a.date.year * 10000 + a.date.month * 100 + a.date.day;
      const bv = b.date.year * 10000 + b.date.month * 100 + b.date.day;
      return av - bv;
    });
    if (!start) start = sorted[0].date;
    if (!end) end = sorted[sorted.length - 1].date;
  }
  if (!start) return 'Dates TBA';
  if (!end) return `${formatShortDate(start)}, ${start.year}`;
  if (start.year === end.year) {
    if (start.month === end.month && start.day === end.day) {
      return `${formatShortDate(start)}, ${start.year}`;
    }
    return `${formatShortDate(start)} to ${formatShortDate(end)}, ${end.year}`;
  }
  return `${formatShortDate(start)}, ${start.year} to ${formatShortDate(end)}, ${end.year}`;
}

function computeTourMetrics(tour: Tour, artist: ArtistProfile) {
  const shows: TourShow[] = tour.shows || [];
  const totalDates = shows.length || tour.numShows || 0;
  const completedShows = shows.filter(s => s.status === 'Completed');
  const upcomingShows = shows.filter(s => s.status === 'Upcoming');
  const cancelledShows = shows.filter(s => s.status === 'Cancelled');

  const playedCount = completedShows.length;
  const upcomingCount = upcomingShows.length;
  const cancelledCount = cancelledShows.length;

  const totalAttendance = completedShows.reduce((sum, s) => sum + (s.attendance || s.ticketsSold || 0), 0);
  const totalCapacityPlayed = completedShows.reduce((sum, s) => sum + (s.capacity || 0), 0);
  const totalTicketsSoldAll = shows.reduce((sum, s) => sum + (s.ticketsSold || s.attendance || 0), 0);

  const avgFill =
    totalCapacityPlayed > 0
      ? Math.min(100, Math.round((totalAttendance / totalCapacityPlayed) * 100))
      : typeof tour.attendancePct === 'number'
      ? Math.min(100, Math.round(tour.attendancePct))
      : 0;

  const avgPerf =
    playedCount > 0
      ? completedShows.reduce((sum, s) => sum + (s.performanceRating ?? Math.max(60, avgFill)), 0) / playedCount
      : 0;

  const preSaleBoost = shows.length > 0 ? shows.filter(s => s.preSaleSoldOut).length / shows.length : 0;
  const followerBasedDemand = Math.min(95, Math.round(35 + Math.log10(Math.max(100, artist.stats?.followers || 100)) * 7.5));
  const avgDemand =
    playedCount > 0
      ? Math.min(100, Math.round(avgFill * 0.72 + avgPerf * 0.18 + preSaleBoost * 18))
      : Math.min(100, Math.round(followerBasedDemand + preSaleBoost * 15));

  const showRevenueSum = completedShows.reduce((sum, s) => sum + (s.revenue || 0), 0);
  const ticketGross = completedShows.reduce((sum, s) => sum + (s.ticketGross || s.revenue || 0), 0);
  const merchGross = completedShows.reduce((sum, s) => sum + (s.merchGross || 0), 0);
  const productionCosts = completedShows.reduce(
    (sum, s) => sum + (s.productionCosts || 0) + (s.promoterCut || 0) + (s.venueMerchCut || 0) + (s.taxDeductions || 0),
    0
  );

  const actualGross = typeof tour.actualRevenue === 'number' && tour.actualRevenue > 0 ? tour.actualRevenue : showRevenueSum;
  const actualNet = productionCosts > 0 ? ticketGross + merchGross - productionCosts : actualGross;
  const forecastNet = Math.max(0, tour.projectedRevenue || 0);

  // Audience Rating (1.0 - 5.0)
  const rawScore =
    playedCount > 0
      ? Math.min(
          5.0,
          Math.max(
            2.4,
            (avgFill / 100) * 2.15 +
              (avgPerf / 100) * 2.65 +
              0.35 -
              (cancelledCount / Math.max(1, totalDates)) * 1.15
          )
        )
      : 0;
  const rating = playedCount > 0 ? Number(rawScore.toFixed(1)) : 0;
  const reviewCount =
    totalAttendance > 0
      ? Math.max(12, Math.round(totalAttendance * (0.045 + (rating / 5) * 0.03)))
      : 0;

  let verdict = 'Shows awaiting kickoff';
  if (playedCount > 0) {
    if (rating >= 4.8) verdict = 'A defining live era';
    else if (rating >= 4.4) verdict = 'Acclaimed crowd favorite';
    else if (rating >= 3.9) verdict = 'Strong live momentum';
    else if (rating >= 3.3) verdict = 'Solid touring run';
    else verdict = 'Mixed audience reception';
  }

  // Derive era label if tour type matches or recent album exists before tour start
  const tourTypeLabel = (tour.type || 'Concert Tour').toUpperCase();
  const statusLabel = tour.status === 'Completed' ? 'DONE' : tour.status === 'Active' ? 'ACTIVE' : 'PLANNING';

  let eraLabel = tour.stageLayout ? tour.stageLayout.toUpperCase() : '';
  if (!eraLabel && artist.songs?.length) {
    const startVal = tour.startDate ? tour.startDate.year * 10000 + tour.startDate.month * 100 + tour.startDate.day : 99999999;
    const projectSet = artist.songs
      .filter(s => s.status === 'Released' && s.projectTitle && s.releaseDate)
      .sort((a, b) => {
        const av = (a.releaseDate?.year || 0) * 10000 + (a.releaseDate?.month || 0) * 100 + (a.releaseDate?.day || 0);
        const bv = (b.releaseDate?.year || 0) * 10000 + (b.releaseDate?.month || 0) * 100 + (b.releaseDate?.day || 0);
        return bv - av;
      });
    const matched = projectSet.find(s => {
      const sv = (s.releaseDate?.year || 0) * 10000 + (s.releaseDate?.month || 0) * 100 + (s.releaseDate?.day || 0);
      return sv <= startVal;
    });
    if (matched?.projectTitle) eraLabel = matched.projectTitle.toUpperCase();
  }

  return {
    totalDates,
    playedCount,
    upcomingCount,
    cancelledCount,
    totalAttendance,
    totalTicketsSoldAll,
    avgFill,
    avgDemand,
    forecastNet,
    actualNet,
    actualGross,
    ticketGross,
    merchGross,
    productionCosts,
    rating,
    reviewCount,
    verdict,
    tourTypeLabel,
    statusLabel,
    eraLabel,
  };
}

const TouringHistoryApp: React.FC<TouringHistoryAppProps> = ({ artist, onBack }) => {
  const tours = useMemo(() => {
    const list = [...(artist.tours || [])];
    return list.sort((a, b) => {
      const rank = (s: Tour['status']) => (s === 'Active' ? 0 : s === 'Planning' ? 1 : 2);
      const rDiff = rank(a.status) - rank(b.status);
      if (rDiff !== 0) return rDiff;
      const ad = a.startDate ? a.startDate.year * 10000 + a.startDate.month * 100 + a.startDate.day : 0;
      const bd = b.startDate ? b.startDate.year * 10000 + b.startDate.month * 100 + b.startDate.day : 0;
      return bd - ad;
    });
  }, [artist.tours]);

  const [selectedTourId, setSelectedTourId] = useState<string | null>(null);
  const [showAllDates, setShowAllDates] = useState(false);

  const selectedTour = useMemo(
    () => tours.find(t => t.id === selectedTourId) || null,
    [tours, selectedTourId]
  );

  const careerSummary = useMemo(() => {
    let totalNet = 0;
    let totalPlayed = 0;
    let totalAttendance = 0;
    let totalCap = 0;
    tours.forEach(t => {
      const m = computeTourMetrics(t, artist);
      totalNet += m.actualNet;
      totalPlayed += m.playedCount;
      totalAttendance += m.totalAttendance;
      const cap = (t.shows || []).filter(s => s.status === 'Completed').reduce((s, x) => s + (x.capacity || 0), 0);
      totalCap += cap;
    });
    const avgFill = totalCap > 0 ? Math.min(100, Math.round((totalAttendance / totalCap) * 100)) : 0;
    return { totalNet, totalPlayed, totalAttendance, avgFill, count: tours.length };
  }, [tours, artist]);

  // =================== DETAIL VIEW ===================
  if (selectedTour) {
    const m = computeTourMetrics(selectedTour, artist);
    const posterSrc = selectedTour.poster || artist.profilePic || '';
    const dateRange = formatTourDateRange(selectedTour);
    const showsSorted = [...(selectedTour.shows || [])].sort((a, b) => {
      const av = a.date.year * 10000 + a.date.month * 100 + a.date.day;
      const bv = b.date.year * 10000 + b.date.month * 100 + b.date.day;
      return av - bv;
    });
    const eyebrowText = m.eraLabel ? `${m.statusLabel} · ${m.eraLabel}` : m.statusLabel;

    return (
      <div className="h-full w-full bg-[#07090f] text-white flex flex-col overflow-hidden">
        {/* Top Navigation Bar */}
        <div className="shrink-0 px-4 pt-4 pb-3 flex items-center justify-between gap-3 bg-[#07090f]/95 backdrop-blur-md border-b border-white/[0.04]">
          <button
            type="button"
            onClick={() => {
              setSelectedTourId(null);
              setShowAllDates(false);
            }}
            className="w-10 h-10 rounded-full bg-[#0f1420] hover:bg-[#171e2f] border border-white/[0.1] flex items-center justify-center text-white transition active:scale-95 cursor-pointer shrink-0"
            aria-label="Back to tours"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <h1 className="text-[16px] font-bold tracking-tight text-white truncate">
              {selectedTour.name}
            </h1>
            <div className="flex items-center justify-center gap-1.5 mt-0.5 text-[11px] font-medium text-[#8b95a7]">
              <Calendar className="w-3 h-3 text-[#4da3ff] shrink-0" />
              <span className="truncate">{dateRange}</span>
            </div>
          </div>

          <div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-[#2b7fff] to-[#1a56db] border border-[#60a5fa]/40 shadow-[0_6px_18px_rgba(37,99,235,0.35)] flex items-center justify-center text-white shrink-0">
            <Ticket className="w-5 h-5" />
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-20 space-y-6">
          {/* Hero Poster Card */}
          <div className="relative w-full aspect-[1.06/1] max-h-[340px] rounded-[24px] overflow-hidden border border-white/[0.1] bg-[#0e131f] shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
            {posterSrc ? (
              <img
                src={posterSrc}
                alt={selectedTour.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#10203a] via-[#0c1220] to-[#07090f]" />
            )}

            {/* Smooth editorial dark scrim */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(7,9,15,0.04) 0%, rgba(7,9,15,0.18) 38%, rgba(7,9,15,0.82) 74%, rgba(7,9,15,0.96) 100%)',
              }}
            />

            {/* Poster Overlay Content */}
            <div className="absolute inset-x-0 bottom-0 p-5 space-y-3">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#60a5fa] drop-shadow-sm">
                  {eyebrowText}
                </p>
                <h2 className="text-[28px] leading-[1.05] font-extrabold tracking-[-0.025em] text-white drop-shadow-md">
                  {selectedTour.name}
                </h2>
                <p className="text-[11px] font-semibold uppercase tracking-[0.11em] text-white/80 pt-0.5">
                  {m.tourTypeLabel} · {m.totalDates} {m.totalDates === 1 ? 'DATE' : 'DATES'}
                </p>
              </div>

              <div className="flex items-end gap-6 pt-1">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/55">
                    {m.statusLabel === 'DONE' ? 'Net Total' : 'Net So Far'}
                  </p>
                  <p className="text-[18px] font-extrabold text-white tabular-nums leading-tight mt-0.5">
                    {formatMoneyCompact(m.actualNet)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/55">Sold</p>
                  <p className="text-[18px] font-extrabold text-white tabular-nums leading-tight mt-0.5">
                    {m.totalTicketsSoldAll > 0 ? formatCountCompact(m.totalTicketsSoldAll) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-white/55">Played</p>
                  <p className="text-[18px] font-extrabold text-white tabular-nums leading-tight mt-0.5">
                    {m.playedCount}/{m.totalDates}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* THE TOUR 2x3 Metric Grid */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7c879b] px-0.5">
              The Tour
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Forecast Net', value: formatMoneyCompact(m.forecastNet) },
                { label: 'Actual Net', value: formatMoneyCompact(m.actualNet) },
                { label: 'Upcoming', value: m.upcomingCount.toLocaleString() },
                { label: 'Played', value: m.playedCount.toLocaleString() },
                { label: 'Average Fill', value: m.playedCount > 0 ? `${m.avgFill}%` : '-' },
                { label: 'Average Demand', value: `${m.avgDemand}%` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[18px] bg-[#0c111b] border border-white/[0.08] px-4 py-3.5"
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.11em] text-[#7c879b]">
                    {stat.label}
                  </p>
                  <p className="text-[22px] font-extrabold tracking-[-0.02em] text-white tabular-nums mt-1.5 leading-none">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* AUDIENCE RATING */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7c879b] px-0.5">
              Audience Rating
            </h3>
            <div className="rounded-[20px] bg-[#0c111b] border border-white/[0.08] p-4 space-y-2.5">
              <div className="flex items-center gap-4">
                <span className="text-[36px] font-extrabold tracking-[-0.03em] text-[#4da3ff] tabular-nums leading-none shrink-0">
                  {m.playedCount > 0 ? m.rating.toFixed(1) : '—'}
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold text-white leading-tight">{m.verdict}</p>
                  <p className="text-[12px] font-medium text-[#7c879b] mt-0.5 tabular-nums">
                    {m.reviewCount > 0
                      ? `${m.reviewCount.toLocaleString()} audience reviews`
                      : 'Reviews open after first show'}
                  </p>
                </div>
              </div>
              <p className="text-[12px] text-[#8b95a7] leading-relaxed pt-1 border-t border-white/[0.06]">
                {m.playedCount > 0
                  ? `${m.avgFill}% average fill across ${m.playedCount} played ${m.playedCount === 1 ? 'show' : 'shows'}${
                      m.cancelledCount > 0 ? ` (${m.cancelledCount} cancelled)` : ''
                    }.`
                  : `${m.upcomingCount} scheduled ${m.upcomingCount === 1 ? 'date' : 'dates'} lined up across this run.`}
              </p>
            </div>
          </section>

          {/* Financial Breakdown (compact, optional detail) */}
          {(m.merchGross > 0 || m.productionCosts > 0) && (
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7c879b] px-0.5">
                Boxscore Ledger
              </h3>
              <div className="rounded-[18px] bg-[#0c111b] border border-white/[0.08] divide-y divide-white/[0.06]">
                <div className="px-4 py-3 flex items-center justify-between text-[13px]">
                  <span className="text-[#8b95a7] font-medium">Ticket Gross</span>
                  <span className="text-white font-bold tabular-nums">{formatMoneyCompact(m.ticketGross)}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-[13px]">
                  <span className="text-[#8b95a7] font-medium">Tour Merch Gross</span>
                  <span className="text-white font-bold tabular-nums">{formatMoneyCompact(m.merchGross)}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-[13px]">
                  <span className="text-[#8b95a7] font-medium">Production, Travel &amp; Cuts</span>
                  <span className="text-rose-400 font-bold tabular-nums">-{formatMoneyCompact(m.productionCosts)}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between text-[13px]">
                  <span className="text-white font-semibold">Net Profit</span>
                  <span className={`font-extrabold tabular-nums ${m.actualNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatMoneyCompact(m.actualNet)}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Expandable Show Dates */}
          {showsSorted.length > 0 && (
            <section className="space-y-2.5">
              <button
                type="button"
                onClick={() => setShowAllDates(prev => !prev)}
                className="w-full flex items-center justify-between px-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#7c879b] hover:text-white transition cursor-pointer"
              >
                <span>Show Dates ({showsSorted.length})</span>
                {showAllDates ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showAllDates && (
                <div className="rounded-[18px] bg-[#0c111b] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                  {showsSorted.map(show => {
                    const fill = show.capacity > 0 ? Math.min(100, Math.round(((show.attendance || show.ticketsSold || 0) / show.capacity) * 100)) : 0;
                    const isCancelled = show.status === 'Cancelled';
                    const isDone = show.status === 'Completed';
                    return (
                      <div key={show.id} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-[13px] font-bold text-white truncate">{show.venueName}</p>
                            {isCancelled && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[9px] font-bold uppercase shrink-0">
                                Cancelled
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#7c879b]">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {show.city}
                            </span>
                            <span>·</span>
                            <span className="shrink-0">{formatShortDate(show.date)}, {show.date.year}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          {isDone ? (
                            <>
                              <p className="text-[13px] font-bold text-white tabular-nums">{formatMoneyCompact(show.revenue || 0)}</p>
                              <p className="text-[10px] font-medium text-[#7c879b] tabular-nums">{fill}% fill</p>
                            </>
                          ) : (
                            <p className="text-[11px] font-semibold text-[#60a5fa] uppercase tracking-wider">
                              {isCancelled ? 'Refunded' : 'Upcoming'}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    );
  }

  // =================== ALL TOURS LIST VIEW ===================
  return (
    <div className="h-full w-full bg-[#07090f] text-white flex flex-col overflow-hidden">
      {/* Header */}
      <div className="shrink-0 px-4 pt-4 pb-3 flex items-center justify-between gap-3 bg-[#07090f]/95 backdrop-blur-md border-b border-white/[0.06]">
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-[#0f1420] hover:bg-[#171e2f] border border-white/[0.1] flex items-center justify-center text-white transition active:scale-95 cursor-pointer shrink-0"
          aria-label="Back"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0 flex-1">
          <h1 className="text-[17px] font-extrabold tracking-tight text-white truncate">
            Touring History
          </h1>
          <p className="text-[11px] font-medium text-[#7c879b] truncate">
            {artist.name} · Career Boxscore
          </p>
        </div>

        <div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-[#2b7fff] to-[#1a56db] border border-[#60a5fa]/40 shadow-[0_6px_18px_rgba(37,99,235,0.3)] flex items-center justify-center text-white shrink-0">
          <Ticket className="w-5 h-5" />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-20 space-y-5">
        {/* Career Totals Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-[16px] bg-[#0c111b] border border-white/[0.08] px-3 py-3">
            <p className="text-[9px] font-bold uppercase tracking-[0.11em] text-[#7c879b]">Career Net</p>
            <p className="text-[18px] font-extrabold text-white tabular-nums mt-1 leading-none">
              {formatMoneyCompact(careerSummary.totalNet)}
            </p>
          </div>
          <div className="rounded-[16px] bg-[#0c111b] border border-white/[0.08] px-3 py-3">
            <p className="text-[9px] font-bold uppercase tracking-[0.11em] text-[#7c879b]">Shows</p>
            <p className="text-[18px] font-extrabold text-white tabular-nums mt-1 leading-none">
              {careerSummary.totalPlayed.toLocaleString()}
            </p>
          </div>
          <div className="rounded-[16px] bg-[#0c111b] border border-white/[0.08] px-3 py-3">
            <p className="text-[9px] font-bold uppercase tracking-[0.11em] text-[#7c879b]">Avg Fill</p>
            <p className="text-[18px] font-extrabold text-[#4da3ff] tabular-nums mt-1 leading-none">
              {careerSummary.totalPlayed > 0 ? `${careerSummary.avgFill}%` : '-'}
            </p>
          </div>
        </div>

        {/* Tours List */}
        {tours.length === 0 ? (
          <div className="rounded-[22px] bg-[#0c111b] border border-white/[0.08] px-6 py-12 text-center space-y-2.5 mt-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#11192a] border border-white/[0.08] flex items-center justify-center text-[#60a5fa]">
              <Ticket className="w-6 h-6" />
            </div>
            <h2 className="text-[16px] font-bold text-white">No Tours Recorded Yet</h2>
            <p className="text-[12px] text-[#7c879b] max-w-[260px] mx-auto leading-relaxed">
              Once you book a tour in World Tour, every run, date, attendance stat, and audience rating will be archived here.
            </p>
          </div>
        ) : (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7c879b]">
                All Tours ({tours.length})
              </h2>
            </div>

            <div className="space-y-3">
              {tours.map((tour) => {
                const m = computeTourMetrics(tour, artist);
                const posterSrc = tour.poster || artist.profilePic || '';
                const dateRange = formatTourDateRange(tour);
                return (
                  <button
                    key={tour.id}
                    type="button"
                    onClick={() => {
                      setSelectedTourId(tour.id);
                      setShowAllDates(false);
                    }}
                    className="w-full text-left rounded-[22px] overflow-hidden bg-[#0c111b] border border-white/[0.08] hover:border-[#4da3ff]/40 transition active:scale-[0.99] cursor-pointer group"
                  >
                    <div className="flex items-stretch gap-3.5 p-3">
                      <div className="w-[88px] h-[106px] rounded-[14px] overflow-hidden bg-[#12192a] shrink-0 border border-white/[0.08]">
                        {posterSrc ? (
                          <img
                            src={posterSrc}
                            alt={tour.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#60a5fa]">
                            <Ticket className="w-6 h-6" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-[0.12em] ${
                                m.statusLabel === 'ACTIVE'
                                  ? 'text-emerald-400'
                                  : m.statusLabel === 'PLANNING'
                                  ? 'text-amber-400'
                                  : 'text-[#60a5fa]'
                              }`}
                            >
                              {m.statusLabel}
                              {m.eraLabel ? ` · ${m.eraLabel}` : ''}
                            </span>
                            <ChevronRight className="w-4 h-4 text-[#5b6577] group-hover:text-white shrink-0 transition" />
                          </div>
                          <h3 className="text-[17px] font-extrabold text-white tracking-[-0.015em] leading-snug truncate mt-0.5">
                            {tour.name}
                          </h3>
                          <p className="text-[11px] font-medium text-[#7c879b] truncate mt-0.5">
                            {dateRange} · {m.totalDates} {m.totalDates === 1 ? 'date' : 'dates'}
                          </p>
                        </div>

                        <div className="flex items-end gap-5 pt-2 border-t border-white/[0.06] mt-2">
                          <div>
                            <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#6d788b]">Net</p>
                            <p className="text-[14px] font-extrabold text-white tabular-nums leading-tight mt-0.5">
                              {formatMoneyCompact(m.actualNet)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#6d788b]">Played</p>
                            <p className="text-[14px] font-extrabold text-white tabular-nums leading-tight mt-0.5">
                              {m.playedCount}/{m.totalDates}
                            </p>
                          </div>
                          <div>
                            <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#6d788b]">Fill</p>
                            <p className="text-[14px] font-extrabold text-[#4da3ff] tabular-nums leading-tight mt-0.5">
                              {m.playedCount > 0 ? `${m.avgFill}%` : '-'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default TouringHistoryApp;
