import React, { useState } from 'react';
import { Film } from 'lucide-react';
import { ConcertFilmStreamer, ConcertFilmStreamingOffer } from '../../types';
import { Icons } from '../../constants';
import { formatFilmMoney } from './concertFilmUtils';

interface ConcertFilmPitchModalProps {
  filmTitle: string;
  tourName: string;
  poster: string | null;
  isPostTheatrical: boolean;
  worldwideBoxOffice?: number;
  initialOffers: ConcertFilmStreamingOffer[];
  onSignDeal: (offer: ConcertFilmStreamingOffer) => void;
  onClose: () => void;
}

const PLATFORM_STYLES: Record<ConcertFilmStreamer, { accent: string; bg: string; tag: string }> = {
  Netflix: { accent: 'text-red-400', bg: 'bg-red-500/10 border-red-500/25', tag: 'SVOD Giant' },
  'Disney+': { accent: 'text-sky-400', bg: 'bg-sky-500/10 border-sky-500/25', tag: 'Event Specials' },
  'Apple TV+': { accent: 'text-zinc-200', bg: 'bg-white/10 border-white/20', tag: 'Atmos Cinema' },
  'Prime Video': { accent: 'text-cyan-400', bg: 'bg-cyan-500/10 border-cyan-500/25', tag: 'Global Store' }
};

const ConcertFilmPitchModal: React.FC<ConcertFilmPitchModalProps> = ({
  filmTitle,
  tourName,
  poster,
  isPostTheatrical,
  worldwideBoxOffice = 0,
  initialOffers,
  onSignDeal,
  onClose
}) => {
  const [offers, setOffers] = useState<ConcertFilmStreamingOffer[]>(initialOffers);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCounterOffer = (platform: ConcertFilmStreamer) => {
    setOffers(prev =>
      prev.map(o => {
        if (o.platform !== platform || o.negotiated || o.walkedAway) return o;
        const roll = Math.random();
        if (roll < 0.14) {
          setStatusMessage(`${platform} declined your counter-offer and pulled their bid off the table.`);
          return { ...o, negotiated: true, walkedAway: true };
        }
        const bump = 1.12 + Math.random() * 0.14;
        const nextFee = Math.round(o.upfrontLicenseFee * bump);
        setStatusMessage(
          `${platform} raised their upfront license fee to ${formatFilmMoney(nextFee)}.`
        );
        return {
          ...o,
          upfrontLicenseFee: nextFee,
          negotiated: true
        };
      })
    );
  };

  return (
    <div className="fixed inset-0 z-[170] bg-black/90 backdrop-blur-md flex items-center justify-center p-3">
      <div className="w-full max-w-[410px] max-h-[90vh] bg-[#0a0a0f] border border-white/10 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        {/* Top Bar */}
        <div className="px-4 py-3 border-b border-white/10 bg-[#0d0d14] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              {isPostTheatrical ? 'Window 2 • Post-Theatrical Pitch' : 'Direct-to-Streamer Acquisition'}
            </p>
            <h3 className="text-sm font-bold text-white truncate">Streaming Licensing Room</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-300 shrink-0"
            aria-label="Close pitch room"
          >
            <Icons.X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
          {/* Pitch Brief Header */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#0d0d14] border border-white/10">
            <div className="w-14 aspect-[2/3] rounded-lg overflow-hidden bg-zinc-900 border border-white/10 shrink-0">
              {poster ? (
                <img
                  src={poster}
                  alt={filmTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-zinc-600">
                  <Film size={18} />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h4 className="text-sm font-extrabold text-white truncate">{filmTitle}</h4>
              <p className="text-[11px] text-zinc-400 truncate">{tourName}</p>
              {isPostTheatrical && worldwideBoxOffice > 0 ? (
                <p className="text-[11px] font-semibold text-emerald-400 tabular-nums">
                  Box Office Proven: {formatFilmMoney(worldwideBoxOffice)} WW
                </p>
              ) : (
                <p className="text-[11px] text-zinc-400">
                  Compare upfront licensing fees &amp; back-catalog reach across buyers.
                </p>
              )}
            </div>
          </div>

          {statusMessage && (
            <div className="px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
              {statusMessage}
            </div>
          )}

          {/* Buyer Offers */}
          <div className="space-y-3">
            {offers.map(offer => {
              const style = PLATFORM_STYLES[offer.platform];
              const totalPotential = offer.upfrontLicenseFee + offer.performanceBonusCap;

              return (
                <div
                  key={offer.platform}
                  className={`rounded-xl border p-3.5 space-y-3 transition-opacity ${
                    offer.walkedAway
                      ? 'bg-zinc-950/60 border-white/5 opacity-55'
                      : 'bg-[#0d0d14] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-base font-black ${style.accent}`}>{offer.platform}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${style.bg} ${style.accent}`}>
                          {style.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{offer.territoryScope}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Upfront License</p>
                      <p className="text-base font-black text-emerald-400 tabular-nums">
                        {formatFilmMoney(offer.upfrontLicenseFee)}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed">{offer.dealNote}</p>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 text-[11px] tabular-nums">
                    <div>
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Max w/ Bonus</p>
                      <p className="font-semibold text-white">{formatFilmMoney(totalPotential)}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Catalog Boost</p>
                      <p className="font-semibold text-sky-400">{offer.catalogBoostMultiplier.toFixed(2)}x</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-mono uppercase text-zinc-500">Term</p>
                      <p className="font-semibold text-zinc-200">{offer.contractMonths} mo</p>
                    </div>
                  </div>

                  {offer.walkedAway ? (
                    <div className="text-center py-2 text-[11px] font-semibold text-rose-400 bg-rose-500/10 rounded-lg border border-rose-500/20">
                      Offer Withdrawn
                    </div>
                  ) : (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        disabled={offer.negotiated}
                        onClick={() => handleCounterOffer(offer.platform)}
                        className={`flex-1 min-h-[44px] px-3 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors ${
                          offer.negotiated
                            ? 'bg-zinc-900/60 border-white/5 text-zinc-500 cursor-not-allowed'
                            : 'bg-white/5 hover:bg-white/10 border-white/15 text-zinc-200'
                        }`}
                      >
                        {offer.negotiated ? 'Final Offer' : 'Counter-Offer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSignDeal(offer)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-black whitespace-nowrap transition-colors"
                      >
                        Sign Deal
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConcertFilmPitchModal;
