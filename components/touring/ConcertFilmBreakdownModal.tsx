import React, { useState } from 'react';
import { Film } from 'lucide-react';
import { ConcertFilm } from '../../types';
import { Icons } from '../../constants';
import { formatFilmDate, formatFilmMoney } from './concertFilmUtils';

interface ConcertFilmBreakdownModalProps {
  film: ConcertFilm;
  onClose: () => void;
  onOpenStreamingPitch?: (film: ConcertFilm) => void;
}

const ConcertFilmBreakdownModal: React.FC<ConcertFilmBreakdownModalProps> = ({
  film,
  onClose,
  onOpenStreamingPitch
}) => {
  const [ledgerTab, setLedgerTab] = useState<'waterfall' | 'daily'>('waterfall');

  const streamingTotal = film.streamingDeal?.totalPayout || 0;
  const totalGrossToArtist = (film.artistTheatricalNet || 0) + streamingTotal;
  const totalBudgetsPaid = film.totalBudgetPaid || 0;
  const netProfit = totalGrossToArtist - totalBudgetsPaid;
  const roiPct = totalBudgetsPaid > 0 ? Math.round((netProfit / totalBudgetsPaid) * 100) : 0;

  const domSharePct =
    film.worldwideBoxOffice > 0
      ? Math.round((film.domesticBoxOffice / film.worldwideBoxOffice) * 100)
      : 0;
  const intlSharePct = film.worldwideBoxOffice > 0 ? 100 - domSharePct : 0;

  const canSignPostTheatrical =
    film.releaseRoute === 'Theatrical' && film.phase === 'Theatrical Complete' && !film.streamingDeal;

  return (
    <div className="fixed inset-0 z-[160] bg-black/90 backdrop-blur-md flex items-center justify-center p-3">
      <div className="w-full max-w-[410px] max-h-[90vh] bg-[#0a0a0f] border border-white/10 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        {/* Top Bar */}
        <div className="px-4 py-3 border-b border-white/10 bg-[#0d0d14] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Financial &amp; Box Office Ledger
            </p>
            <h3 className="text-sm font-bold text-white truncate">{film.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-300 shrink-0"
            aria-label="Close breakdown"
          >
            <Icons.X size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-5">
          {/* Header Hero Card */}
          <div className="flex gap-3.5 items-start">
            <div className="w-24 aspect-[2/3] rounded-xl overflow-hidden bg-zinc-900 border border-white/10 shrink-0 shadow-lg">
              {film.poster ? (
                <img
                  src={film.poster}
                  alt={film.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-zinc-600 p-2 text-center bg-gradient-to-b from-zinc-900 to-black">
                  <Film size={22} />
                  <span className="text-[9px] font-mono uppercase mt-1 text-zinc-500">Poster</span>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div className="space-y-0.5">
                <p className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
                  {film.phase}
                </p>
                <h2 className="text-lg font-extrabold text-white leading-tight">{film.title}</h2>
                <p className="text-xs text-zinc-400 truncate">From: {film.tourName}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <div className="bg-white/[0.03] border border-white/5 rounded-lg px-2.5 py-1.5">
                  <p className="text-[9px] text-zinc-500 uppercase font-mono">Opened</p>
                  <p className="font-semibold text-zinc-200 truncate">{formatFilmDate(film.releaseDate)}</p>
                </div>
                <div className="bg-white/[0.03] border border-white/5 rounded-lg px-2.5 py-1.5">
                  <p className="text-[9px] text-zinc-500 uppercase font-mono">Runtime</p>
                  <p className="font-semibold text-zinc-200 tabular-nums">{film.runtimeMinutes} min</p>
                </div>
              </div>
            </div>
          </div>

          {/* Net Profit Headline Banner */}
          <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                  Final Artist Net Profit
                </p>
                <p
                  className={`text-2xl font-black tabular-nums tracking-tight ${
                    netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {netProfit >= 0 ? '+' : ''}
                  {formatFilmMoney(netProfit)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">ROI</p>
                <p
                  className={`text-base font-bold tabular-nums ${
                    roiPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {roiPct >= 0 ? '+' : ''}
                  {roiPct}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs">
              <div>
                <p className="text-[9px] text-zinc-500 uppercase font-mono">Box Office</p>
                <p className="font-bold text-white tabular-nums">
                  {film.worldwideBoxOffice > 0 ? formatFilmMoney(film.worldwideBoxOffice) : '—'}
                </p>
              </div>
              <div>
                <p className="text-[9px] text-zinc-500 uppercase font-mono">Streaming</p>
                <p className="font-bold text-sky-400 tabular-nums">
                  {streamingTotal > 0 ? formatFilmMoney(streamingTotal) : 'Pending'}
                </p>
              </div>
              <div>
                <p className="text-[9px] text-zinc-500 uppercase font-mono">Budget Paid</p>
                <p className="font-bold text-zinc-300 tabular-nums">-{formatFilmMoney(totalBudgetsPaid)}</p>
              </div>
            </div>
          </div>

          {/* Post-Theatrical Pitch CTA when theatrical wraps */}
          {canSignPostTheatrical && onOpenStreamingPitch && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-amber-300">Theatrical Window Complete</p>
                <p className="text-[11px] text-zinc-300">
                  Streamers are bidding on SVOD rights based on your {formatFilmMoney(film.worldwideBoxOffice)} gross.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenStreamingPitch(film)}
                className="px-3.5 py-2.5 min-h-[44px] bg-amber-500 hover:bg-amber-400 text-black rounded-lg text-xs font-bold whitespace-nowrap shrink-0"
              >
                Pitch Deal
              </button>
            </div>
          )}

          {/* Sub-Ledger Tabs */}
          <div className="flex bg-zinc-950 p-1 rounded-xl border border-white/10 gap-1">
            <button
              type="button"
              onClick={() => setLedgerTab('waterfall')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                ledgerTab === 'waterfall' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Earnings Breakdown
            </button>
            <button
              type="button"
              onClick={() => setLedgerTab('daily')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                ledgerTab === 'daily' ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Daily Gross ({film.dailyBoxOfficeHistory.length}d)
            </button>
          </div>

          {ledgerTab === 'waterfall' ? (
            <div className="space-y-4">
              {/* Theatrical Revenue Section */}
              {film.releaseRoute === 'Theatrical' && (
                <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                      Theatrical Box Office Waterfall
                    </h4>
                    <span className="text-[11px] text-zinc-400 tabular-nums">
                      Day {film.daysInTheatersElapsed}/{film.theatricalRunDays}
                    </span>
                  </div>

                  {/* Dom/Intl Split Bar */}
                  {film.worldwideBoxOffice > 0 && (
                    <div className="space-y-1">
                      <div className="h-2 w-full rounded-full overflow-hidden bg-zinc-900 flex">
                        <div className="bg-emerald-500 h-full" style={{ width: `${domSharePct}%` }} />
                        <div className="bg-sky-500 h-full" style={{ width: `${intlSharePct}%` }} />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono text-zinc-400 tabular-nums">
                        <span>Domestic {domSharePct}%</span>
                        <span>International {intlSharePct}%</span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 text-xs pt-1">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Domestic Gross</span>
                      <span className="font-semibold text-white tabular-nums">
                        {formatFilmMoney(film.domesticBoxOffice)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">International Gross</span>
                      <span className="font-semibold text-white tabular-nums">
                        {formatFilmMoney(film.internationalBoxOffice)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-white/5">
                      <span className="text-zinc-200 font-semibold">Total Worldwide Box Office</span>
                      <span className="font-bold text-white tabular-nums">
                        {formatFilmMoney(film.worldwideBoxOffice)}
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Opening Weekend (3-Day)</span>
                      <span className="tabular-nums">{formatFilmMoney(film.openingWeekendWorldwide)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Peak Screens / Est. Tickets</span>
                      <span className="tabular-nums">
                        {film.peakScreens.toLocaleString()} / {film.estimatedTicketsSold.toLocaleString()}
                      </span>
                    </div>

                    <div className="border-t border-white/10 my-1.5" />

                    <div className="flex justify-between">
                      <span className="text-zinc-400">
                        Theater Exhibitor Cut ({Math.round(film.exhibitorCutPct * 100)}%)
                      </span>
                      <span className="text-rose-400 tabular-nums">
                        -{formatFilmMoney(film.exhibitorCutTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">
                        {film.distributorName} Fee ({Math.round(film.distributorFeePct * 100)}%)
                      </span>
                      <span className="text-rose-400 tabular-nums">
                        -{formatFilmMoney(film.distributorFeeTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-white/10">
                      <span className="font-bold text-emerald-400">Artist Theatrical Net</span>
                      <span className="font-bold text-emerald-400 tabular-nums">
                        +{formatFilmMoney(film.artistTheatricalNet)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Streaming Deal Section */}
              <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-2">
                <h4 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Streaming Distribution Deal
                </h4>
                {film.streamingDeal ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Platform</span>
                      <span className="font-bold text-white">{film.streamingDeal.platform}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Window Type</span>
                      <span className="text-zinc-200">{film.streamingDeal.dealType}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">License Term</span>
                      <span className="text-zinc-200 tabular-nums">
                        {film.streamingDeal.contractMonths} Months
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Projected Global Views</span>
                      <span className="text-zinc-200 tabular-nums">
                        {film.streamingDeal.projectedViews.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Upfront License Fee</span>
                      <span className="text-sky-400 tabular-nums">
                        +{formatFilmMoney(film.streamingDeal.upfrontLicenseFee)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Viewership Bonus</span>
                      <span className="text-sky-400 tabular-nums">
                        +{formatFilmMoney(film.streamingDeal.performanceBonusEarned)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-white/10">
                      <span className="font-bold text-sky-400">Total Streaming Deal Payout</span>
                      <span className="font-bold text-sky-400 tabular-nums">
                        +{formatFilmMoney(film.streamingDeal.totalPayout)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-400">
                    {film.phase === 'In Theaters'
                      ? 'Streaming offers unlock once the theatrical run concludes.'
                      : 'No streaming deal signed yet.'}
                  </p>
                )}
              </div>

              {/* Production & Marketing Expenses Paid */}
              <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-2">
                <h4 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Production &amp; Release Costs Paid
                </h4>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Filming Crew, Cameras &amp; Edit</span>
                    <span className="text-zinc-200 tabular-nums">-{formatFilmMoney(film.productionBudget)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">4K/IMAX &amp; Atmos Mastering</span>
                    <span className="text-zinc-200 tabular-nums">-{formatFilmMoney(film.masteringBudget)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">P&amp;A / Launch Marketing</span>
                    <span className="text-zinc-200 tabular-nums">-{formatFilmMoney(film.marketingBudget)}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-white/10">
                    <span className="font-bold text-white">Total Budgets Invested</span>
                    <span className="font-bold text-rose-400 tabular-nums">
                      -{formatFilmMoney(totalBudgetsPaid)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Back-Catalog Album Sales Impact */}
              <div className="rounded-xl bg-[#0d0d14] border border-white/10 p-3.5 space-y-2.5">
                <h4 className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                  Back-Catalog Album Sales &amp; Streams Impact
                </h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <p className="text-[9px] font-mono uppercase text-zinc-500">Catalog Album Sales</p>
                    <p className="text-base font-black text-emerald-400 tabular-nums">
                      +{(film.catalogAlbumSalesBoosted || 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <p className="text-[9px] font-mono uppercase text-zinc-500">Catalog Streams</p>
                    <p className="text-base font-black text-sky-400 tabular-nums">
                      +{(film.catalogStreamsBoosted || 0).toLocaleString()}
                    </p>
                  </div>
                </div>
                {film.linkedAlbumTitles.length > 0 && (
                  <p className="text-[11px] text-zinc-400">
                    Boosted albums: <span className="text-zinc-200">{film.linkedAlbumTitles.join(', ')}</span>
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#0d0d14] border border-white/10 overflow-hidden">
              {film.dailyBoxOfficeHistory.length === 0 ? (
                <p className="p-4 text-xs text-zinc-400 text-center">
                  Advance a day to begin logging daily box office and catalog activity.
                </p>
              ) : (
                <div className="divide-y divide-white/5 max-h-[340px] overflow-y-auto custom-scroll">
                  <div className="grid grid-cols-4 px-3 py-2 text-[10px] font-mono uppercase text-zinc-500 bg-black/40">
                    <span>Day</span>
                    <span className="text-right">Box Office</span>
                    <span className="text-right">Artist Net</span>
                    <span className="text-right">Albums</span>
                  </div>
                  {[...film.dailyBoxOfficeHistory].reverse().map(entry => (
                    <div
                      key={entry.dayNumber}
                      className="grid grid-cols-4 px-3 py-2 text-[11px] items-center tabular-nums"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-white">D{entry.dayNumber}</span>
                        <p className="text-[9px] text-zinc-500 truncate">{entry.dateStr}</p>
                      </div>
                      <span className="text-right text-zinc-200">
                        {entry.total > 0 ? formatFilmMoney(entry.total) : '—'}
                      </span>
                      <span className="text-right text-emerald-400 font-semibold">
                        {entry.artistNet > 0 ? `+${formatFilmMoney(entry.artistNet)}` : '—'}
                      </span>
                      <span className="text-right text-sky-400">
                        +{entry.catalogSalesGain.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConcertFilmBreakdownModal;
