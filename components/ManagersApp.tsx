import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Lock, ShieldCheck, X } from 'lucide-react';
import { ArtistProfile, ManagerCatalogEntry, ManagerLedgerEntry, ManagerTier } from '../types';
import {
  MANAGER_ROSTER,
  TIER_LABELS,
  addMonthsToMgmtDate,
  calculateBuyoutFee,
  calculateNegotiatedTerms,
  createManagerContract,
  formatMgmtDate,
  formatMoneyCompact,
  formatMoneyFull,
  generateManagerSuggestions,
  toMgmtDayTotal
} from '../src/utils/managementUtils';
import { InAppToast, useInAppToast } from './InAppToast';

interface ManagersAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
  onOpenManagement?: () => void;
}

type ManagersTab = 'roster' | 'deal' | 'ledger';

const TERM_OPTIONS = [6, 12, 18, 24] as const;

const TIER_ACCENT: Record<ManagerTier, { badge: string; avatar: string }> = {
  1: { badge: 'text-zinc-200 bg-white/10 border-white/15', avatar: 'from-zinc-500 to-zinc-700 text-white' },
  2: { badge: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30', avatar: 'from-emerald-400 to-teal-600 text-black' },
  3: { badge: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/30', avatar: 'from-indigo-400 to-violet-600 text-white' },
  4: { badge: 'text-amber-300 bg-amber-500/15 border-amber-500/30', avatar: 'from-amber-300 to-orange-500 text-black' }
};

export const ManagersApp: React.FC<ManagersAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
  onOpenManagement
}) => {
  const activeContract =
    artist.activeManagerContract && artist.activeManagerContract.status !== 'terminated'
      ? artist.activeManagerContract
      : null;

  const [tab, setTab] = useState<ManagersTab>(activeContract ? 'deal' : 'roster');
  const [tierFilter, setTierFilter] = useState<0 | ManagerTier>(0);
  const [selectedManager, setSelectedManager] = useState<ManagerCatalogEntry | null>(null);
  const [commissionOffset, setCommissionOffset] = useState<number>(0);
  const [termMonths, setTermMonths] = useState<number>(12);
  const [showBuyoutConfirm, setShowBuyoutConfirm] = useState<boolean>(false);
  const { toast, showToast, dismissToast } = useInAppToast();

  const today = useMemo(
    () => ({ day: artist.currentDay, month: artist.currentMonth, year: artist.currentYear }),
    [artist.currentDay, artist.currentMonth, artist.currentYear]
  );
  const currentDayTotal = useMemo(() => toMgmtDayTotal(today), [today]);

  const followers = artist.stats?.followers || 0;
  const cash = artist.stats?.money || 0;
  const ledger = artist.managerLedger || [];

  const filteredRoster = useMemo(() => {
    if (tierFilter === 0) return MANAGER_ROSTER;
    return MANAGER_ROSTER.filter(m => m.tier === tierFilter);
  }, [tierFilter]);

  const buyoutInfo = useMemo(() => {
    if (!activeContract) return { remainingMonths: 0, buyoutFee: 0 };
    return calculateBuyoutFee(activeContract, currentDayTotal);
  }, [activeContract, currentDayTotal]);

  const openDossier = (mgr: ManagerCatalogEntry) => {
    setSelectedManager(mgr);
    setCommissionOffset(0);
    setTermMonths(mgr.defaultTermMonths);
  };

  const negotiated = useMemo(() => {
    if (!selectedManager) return null;
    return calculateNegotiatedTerms(selectedManager, commissionOffset, termMonths);
  }, [selectedManager, commissionOffset, termMonths]);

  const handleSignContract = () => {
    if (!selectedManager || !negotiated) return;
    if (activeContract) {
      showToast(`End your deal with ${activeContract.managerName} before signing someone new.`, 'error');
      return;
    }
    if (followers < selectedManager.followerRequirement) {
      showToast(`Need ${selectedManager.followerRequirement.toLocaleString()} followers to unlock ${selectedManager.name}.`, 'error');
      return;
    }
    if (cash < negotiated.monthlyRetainer) {
      showToast(`Need ${formatMoneyFull(negotiated.monthlyRetainer)} for month 1.`, 'error');
      return;
    }

    const { contract, signingEntry } = createManagerContract(
      selectedManager,
      negotiated.commissionPct,
      negotiated.monthlyRetainer,
      termMonths,
      today
    );

    const initialSuggestions = generateManagerSuggestions(
      {
        ...artist,
        activeManagerContract: contract,
        managerSuggestions: []
      },
      currentDayTotal
    );

    onUpdateArtist({
      ...artist,
      activeManagerContract: contract,
      managerLedger: [signingEntry, ...(artist.managerLedger || [])].slice(0, 120),
      managerSuggestions: initialSuggestions,
      lastManagerSuggestionDay: currentDayTotal,
      stats: {
        ...artist.stats,
        money: Math.max(0, cash - negotiated.monthlyRetainer)
      }
    });

    setSelectedManager(null);
    setTab('deal');
    showToast(`Signed ${selectedManager.name}! Check Management for your first promo ideas.`, 'success');
  };

  const handleToggleAutoRenew = () => {
    if (!activeContract) return;
    const nextRenew = !activeContract.autoRenew;
    onUpdateArtist({
      ...artist,
      activeManagerContract: {
        ...activeContract,
        autoRenew: nextRenew
      }
    });
    showToast(nextRenew ? 'Auto-renew turned on.' : 'Auto-renew turned off.', 'info');
  };

  const handleRenewNow = () => {
    if (!activeContract) return;
    const nextEnd = addMonthsToMgmtDate(activeContract.endDate, activeContract.termMonths);
    onUpdateArtist({
      ...artist,
      activeManagerContract: {
        ...activeContract,
        endDate: nextEnd,
        endDayTotal: toMgmtDayTotal(nextEnd),
        status: 'active'
      }
    });
    showToast(`Deal extended through ${formatMgmtDate(nextEnd)}.`, 'success');
  };

  const handleConfirmTerminate = () => {
    if (!activeContract) return;
    const { buyoutFee } = buyoutInfo;
    if (cash < buyoutFee) {
      showToast(`Need ${formatMoneyFull(buyoutFee)} to cover the buyout fee.`, 'error');
      setShowBuyoutConfirm(false);
      return;
    }

    const buyoutEntry: ManagerLedgerEntry = {
      id: `mgr-buyout-${Date.now()}`,
      date: today,
      kind: 'buyout',
      amount: buyoutFee,
      description: `Early buyout — ${activeContract.managerName} (${buyoutInfo.remainingMonths} mo left)`
    };

    onUpdateArtist({
      ...artist,
      activeManagerContract: {
        ...activeContract,
        status: 'terminated'
      },
      managerLedger: [buyoutEntry, ...(artist.managerLedger || [])].slice(0, 120),
      managerSuggestions: (artist.managerSuggestions || []).map(s =>
        s.status === 'pending' ? { ...s, status: 'expired' as const } : s
      ),
      stats: {
        ...artist.stats,
        money: Math.max(0, cash - buyoutFee)
      }
    });

    setShowBuyoutConfirm(false);
    setTab('roster');
    showToast(`Contract ended. Paid ${formatMoneyFull(buyoutFee)} buyout.`, 'info');
  };

  const totals = useMemo(() => {
    const commission = activeContract?.totalCommissionPaid || ledger.filter(l => l.kind === 'commission').reduce((a, b) => a + b.amount, 0);
    const retainer = activeContract?.totalRetainerPaid || ledger.filter(l => l.kind === 'retainer').reduce((a, b) => a + b.amount, 0);
    const buyout = ledger.filter(l => l.kind === 'buyout').reduce((a, b) => a + b.amount, 0);
    const saved = activeContract?.totalDiscountSaved || ledger.filter(l => l.kind === 'discount_saved').reduce((a, b) => a + b.amount, 0);
    return { commission, retainer, buyout, saved, paid: commission + retainer + buyout };
  }, [activeContract, ledger]);

  const contractDaysLeft = activeContract ? Math.max(0, activeContract.endDayTotal - currentDayTotal) : 0;
  const contractProgress = activeContract
    ? Math.min(100, Math.max(0, ((currentDayTotal - activeContract.startDayTotal) / Math.max(1, activeContract.endDayTotal - activeContract.startDayTotal)) * 100))
    : 0;

  return (
    <div className="h-full w-full bg-[#070709] text-white flex flex-col overflow-hidden">
      <InAppToast toast={toast} onDismiss={dismissToast} />

      {/* Header */}
      <header className="shrink-0 bg-[#0b0b10]/95 backdrop-blur-md border-b border-white/10 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={selectedManager ? () => setSelectedManager(null) : onBack}
              className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-200 transition-colors cursor-pointer shrink-0"
              aria-label="Back"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-black tracking-tight truncate leading-tight">
                {selectedManager ? selectedManager.name : 'Managers'}
              </h1>
              <p className="text-[11px] text-zinc-400 truncate font-mono tabular-nums">
                Cash: {formatMoneyCompact(cash)} · {formatMoneyCompact(followers).replace('$', '')} followers
              </p>
            </div>
          </div>

          {onOpenManagement && (
            <button
              onClick={onOpenManagement}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ideas &amp; Calendar
            </button>
          )}
        </div>

        {!selectedManager && (
          <div className="max-w-3xl mx-auto mt-3 grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
            {(
              [
                { id: 'roster', label: 'Hire' },
                { id: 'deal', label: 'My Deal' },
                { id: 'ledger', label: 'Payouts' }
              ] as const
            ).map(item => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  tab === item.id ? 'bg-white text-black shadow-md' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      <main className="flex-1 overflow-y-auto custom-scroll px-4 py-5 pb-12">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* NEGOTIATION / CONTRACT VIEW */}
          {selectedManager && negotiated && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-5 space-y-4">
                <div className="flex items-start gap-4">
                  <div
                    className={`w-16 h-16 rounded-2xl bg-gradient-to-br flex items-center justify-center text-xl font-black shrink-0 ${TIER_ACCENT[selectedManager.tier].avatar}`}
                  >
                    {selectedManager.initials}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${TIER_ACCENT[selectedManager.tier].badge}`}>
                      Tier {selectedManager.tier} · {TIER_LABELS[selectedManager.tier]}
                    </span>
                    <h2 className="text-xl font-black leading-tight">{selectedManager.name}</h2>
                    <p className="text-xs text-zinc-400">
                      {selectedManager.agencyName} · {selectedManager.specialty} · {selectedManager.city}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-zinc-300 leading-relaxed">{selectedManager.bio}</p>
                <p className="text-xs text-emerald-300 font-medium">{selectedManager.trackRecord}</p>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-black/35 border border-white/5 p-3 text-center">
                    <p className="text-[10px] text-zinc-400">Promo Discount</p>
                    <p className="text-lg font-mono font-black tabular-nums text-emerald-400 mt-0.5">
                      -{selectedManager.promoDiscountPct}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/5 p-3 text-center">
                    <p className="text-[10px] text-zinc-400">Pitch Odds</p>
                    <p className="text-lg font-mono font-black tabular-nums text-indigo-300 mt-0.5">
                      +{selectedManager.pitchBonusPct}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/5 p-3 text-center">
                    <p className="text-[10px] text-zinc-400">Weekly Ideas</p>
                    <p className="text-lg font-mono font-black tabular-nums text-white mt-0.5">
                      {selectedManager.maxSuggestionsPerWeek}
                    </p>
                  </div>
                </div>
              </div>

              {/* Simple Negotiator */}
              <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-5 space-y-5">
                <div>
                  <h3 className="text-base font-black">Make Your Deal</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Slide left for a lower % cut (higher monthly fee), or right for a cheaper monthly fee.</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-semibold">Pay Split</span>
                    <span className="font-mono font-bold text-indigo-300">
                      {commissionOffset === 0
                        ? 'Standard'
                        : commissionOffset < 0
                        ? 'Lower % cut'
                        : 'Lower monthly fee'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-3}
                    max={3}
                    step={1}
                    value={commissionOffset}
                    onChange={e => setCommissionOffset(Number(e.target.value))}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-zinc-500">
                    <span>-3% cut</span>
                    <span>Base</span>
                    <span>+3% cut</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-zinc-300">Contract Length</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {TERM_OPTIONS.map(m => (
                      <button
                        key={m}
                        onClick={() => setTermMonths(m)}
                        className={`py-2.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                          termMonths === m
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/[0.08]'
                        }`}
                      >
                        {m} mo
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-black/40 border border-white/10 divide-y divide-white/10 text-sm">
                  <div className="px-4 py-3 flex items-center justify-between">
                    <span className="text-zinc-400">Cut of daily earnings</span>
                    <span className="font-mono font-black tabular-nums text-white">{negotiated.commissionPct}%</span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between">
                    <span className="text-zinc-400">Monthly retainer (due 1st)</span>
                    <span className="font-mono font-black tabular-nums text-white">
                      {formatMoneyFull(negotiated.monthlyRetainer)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between">
                    <span className="text-zinc-400">Ends on</span>
                    <span className="font-mono tabular-nums text-zinc-200">
                      {formatMgmtDate(addMonthsToMgmtDate(today, termMonths))}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleSignContract}
                  disabled={
                    Boolean(activeContract) ||
                    followers < selectedManager.followerRequirement ||
                    cash < negotiated.monthlyRetainer
                  }
                  className="w-full py-3.5 rounded-xl bg-white text-black hover:bg-zinc-200 disabled:opacity-35 disabled:cursor-not-allowed text-sm font-black transition-all cursor-pointer"
                >
                  {activeContract
                    ? 'End current deal first'
                    : followers < selectedManager.followerRequirement
                    ? `Need ${formatMoneyCompact(selectedManager.followerRequirement).replace('$', '')} followers`
                    : cash < negotiated.monthlyRetainer
                    ? `Need ${formatMoneyFull(negotiated.monthlyRetainer)} for month 1`
                    : `Sign Deal · Pay ${formatMoneyCompact(negotiated.monthlyRetainer)} Today`}
                </button>
              </div>
            </div>
          )}

          {/* HIRE / ROSTER TAB */}
          {!selectedManager && tab === 'roster' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {([0, 1, 2, 3, 4] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setTierFilter(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      tierFilter === t
                        ? 'bg-indigo-500 text-white border-indigo-400'
                        : 'bg-white/[0.04] text-zinc-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {t === 0 ? 'All Tiers' : `Tier ${t}`}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {filteredRoster.map(mgr => {
                  const isSigned = activeContract?.managerId === mgr.id;
                  const isUnlocked = followers >= mgr.followerRequirement;
                  const accent = TIER_ACCENT[mgr.tier];

                  return (
                    <button
                      key={mgr.id}
                      onClick={() => openDossier(mgr)}
                      className="w-full text-left rounded-2xl bg-zinc-900/80 hover:bg-zinc-900 border border-white/10 hover:border-white/25 p-4 transition-all cursor-pointer group"
                    >
                      <div className="flex items-start gap-3.5">
                        <div
                          className={`w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center text-sm font-black shrink-0 ${accent.avatar}`}
                        >
                          {mgr.initials}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm sm:text-base font-black text-white truncate">{mgr.name}</h3>
                            <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${accent.badge}`}>
                              Tier {mgr.tier}
                            </span>
                            {isSigned && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                                <ShieldCheck size={12} /> Signed
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-400 truncate">
                            {mgr.specialty} · {mgr.agencyName}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] font-mono tabular-nums text-zinc-300">
                            <span>{mgr.baseCommissionPct}% cut</span>
                            <span>{formatMoneyCompact(mgr.baseRetainer)}/mo</span>
                            <span className="text-emerald-400">-{mgr.promoDiscountPct}% promo</span>
                            <span className="text-indigo-300">+{mgr.pitchBonusPct}% odds</span>
                          </div>
                        </div>
                        <div className="shrink-0 self-center">
                          {isUnlocked ? (
                            <span className="w-8 h-8 rounded-lg bg-white/[0.06] group-hover:bg-white text-zinc-300 group-hover:text-black flex items-center justify-center transition-colors">
                              <ArrowRight size={15} />
                            </span>
                          ) : (
                            <div className="flex flex-col items-end text-[10px] text-amber-400 font-mono tabular-nums gap-0.5">
                              <Lock size={14} />
                              <span>{formatMoneyCompact(mgr.followerRequirement).replace('$', '')}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MY DEAL TAB */}
          {!selectedManager && tab === 'deal' && (
            <>
              {!activeContract ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center space-y-3">
                  <p className="text-base font-black text-white">No active manager contract</p>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                    You&apos;re independent right now. Hire a manager to get promo discounts, better booking odds, and weekly rollout ideas.
                  </p>
                  <button
                    onClick={() => setTab('roster')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-black text-xs font-black hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    Browse Managers
                    <ArrowRight size={14} />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-gradient-to-br from-zinc-900 to-[#0e1017] border border-white/10 p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-14 h-14 rounded-2xl bg-gradient-to-br flex items-center justify-center text-lg font-black shrink-0 ${TIER_ACCENT[activeContract.tier].avatar}`}
                        >
                          {activeContract.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] text-zinc-400">Tier {activeContract.tier} · {activeContract.tierLabel}</p>
                          <h2 className="text-xl font-black truncate">{activeContract.managerName}</h2>
                          <p className="text-xs text-zinc-400">{activeContract.agencyName} · {activeContract.specialty}</p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 ${
                          activeContract.status === 'grace' || activeContract.status === 'expiring'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {activeContract.status === 'grace' ? 'Past Due' : `${contractDaysLeft}d left`}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-zinc-400">
                        <span>{formatMgmtDate(activeContract.startDate)}</span>
                        <span>{formatMgmtDate(activeContract.endDate)}</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                          style={{ width: `${contractProgress}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="rounded-xl bg-black/35 border border-white/5 p-3">
                        <p className="text-[10px] text-zinc-400">Earnings Cut</p>
                        <p className="text-lg font-mono font-black tabular-nums mt-0.5">{activeContract.commissionPct}%</p>
                      </div>
                      <div className="rounded-xl bg-black/35 border border-white/5 p-3">
                        <p className="text-[10px] text-zinc-400">Monthly Fee</p>
                        <p className="text-lg font-mono font-black tabular-nums mt-0.5">{formatMoneyCompact(activeContract.monthlyRetainer)}</p>
                      </div>
                      <div className="rounded-xl bg-black/35 border border-white/5 p-3">
                        <p className="text-[10px] text-zinc-400">Paid Total</p>
                        <p className="text-lg font-mono font-black tabular-nums mt-0.5">{formatMoneyCompact(totals.paid)}</p>
                      </div>
                      <div className="rounded-xl bg-black/35 border border-white/5 p-3">
                        <p className="text-[10px] text-zinc-400">Saved</p>
                        <p className="text-lg font-mono font-black tabular-nums text-emerald-400 mt-0.5">{formatMoneyCompact(totals.saved)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-4 space-y-3">
                      <h3 className="text-sm font-black">Keep Your Manager</h3>
                      <label className="flex items-center justify-between gap-3 text-xs text-zinc-300 cursor-pointer">
                        <span>Auto-renew when deal ends</span>
                        <button
                          type="button"
                          onClick={handleToggleAutoRenew}
                          className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                            activeContract.autoRenew ? 'bg-emerald-500' : 'bg-white/15'
                          }`}
                          aria-pressed={activeContract.autoRenew}
                        >
                          <span
                            className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                              activeContract.autoRenew ? 'left-6' : 'left-1'
                            }`}
                          />
                        </button>
                      </label>
                      <button
                        onClick={handleRenewNow}
                        className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white transition-colors cursor-pointer"
                      >
                        Extend +{activeContract.termMonths} Months
                      </button>
                    </div>

                    <div className="rounded-2xl bg-zinc-900/80 border border-rose-500/20 p-4 space-y-3">
                      <h3 className="text-sm font-black text-rose-300">End Deal Early</h3>
                      <p className="text-xs text-zinc-400">
                        Buyout is 50% of remaining retainers ({buyoutInfo.remainingMonths} mo left):{' '}
                        <span className="font-mono font-bold text-rose-300">{formatMoneyFull(buyoutInfo.buyoutFee)}</span>
                      </p>
                      {!showBuyoutConfirm ? (
                        <button
                          onClick={() => setShowBuyoutConfirm(true)}
                          className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-bold text-rose-200 transition-colors cursor-pointer"
                        >
                          Terminate Contract
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={handleConfirmTerminate}
                            className="py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check size={13} /> Confirm
                          </button>
                          <button
                            onClick={() => setShowBuyoutConfirm(false)}
                            className="py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <X size={13} /> Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* PAYOUTS / LEDGER TAB */}
          {!selectedManager && tab === 'ledger' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 text-center">
                  <p className="text-[11px] text-zinc-400">Cuts</p>
                  <p className="text-lg font-mono font-black tabular-nums mt-0.5">{formatMoneyCompact(totals.commission)}</p>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 text-center">
                  <p className="text-[11px] text-zinc-400">Retainers</p>
                  <p className="text-lg font-mono font-black tabular-nums mt-0.5">{formatMoneyCompact(totals.retainer)}</p>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 text-center">
                  <p className="text-[11px] text-zinc-400">Buyouts</p>
                  <p className="text-lg font-mono font-black tabular-nums text-rose-300 mt-0.5">{formatMoneyCompact(totals.buyout)}</p>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 text-center">
                  <p className="text-[11px] text-zinc-400">Saved</p>
                  <p className="text-lg font-mono font-black tabular-nums text-emerald-400 mt-0.5">{formatMoneyCompact(totals.saved)}</p>
                </div>
              </div>

              {ledger.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-white">No payouts yet</p>
                  <p className="text-xs text-zinc-400">Daily cuts, retainers, and discounts show up here after you sign a manager.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {ledger.map(entry => {
                    const isCredit = entry.kind === 'discount_saved';
                    return (
                      <div
                        key={entry.id}
                        className="rounded-xl bg-zinc-900/75 border border-white/10 px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{entry.description}</p>
                          <p className="text-[11px] font-mono tabular-nums text-zinc-500 mt-0.5">
                            {formatMgmtDate(entry.date)} · {entry.kind.replace('_', ' ')}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-mono font-black tabular-nums shrink-0 ${
                            isCredit ? 'text-emerald-400' : 'text-zinc-200'
                          }`}
                        >
                          {isCredit ? `+${formatMoneyFull(entry.amount)}` : `-${formatMoneyFull(entry.amount)}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default ManagersApp;
