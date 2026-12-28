import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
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
      showToast(`Terminate your agreement with ${activeContract.managerName} before signing new representation.`, 'error');
      return;
    }
    if (followers < selectedManager.followerRequirement) {
      showToast(`Requires ${selectedManager.followerRequirement.toLocaleString()} followers to sign ${selectedManager.name}.`, 'error');
      return;
    }
    if (cash < negotiated.monthlyRetainer) {
      showToast(`Need ${formatMoneyFull(negotiated.monthlyRetainer)} for the first month's retainer.`, 'error');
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
    showToast(`Signed ${selectedManager.name} · ${negotiated.commissionPct}% commission + ${formatMoneyFull(negotiated.monthlyRetainer)}/mo.`);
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
    showToast(nextRenew ? 'Auto-renew enabled for end of term.' : 'Auto-renew turned off.');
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
    showToast(`Extended agreement with ${activeContract.managerName} through ${formatMgmtDate(nextEnd)}.`);
  };

  const handleConfirmTerminate = () => {
    if (!activeContract) return;
    const { buyoutFee } = buyoutInfo;
    if (cash < buyoutFee) {
      showToast(`Need ${formatMoneyFull(buyoutFee)} to cover the early buyout fee.`, 'error');
      setShowBuyoutConfirm(false);
      return;
    }

    const buyoutEntry: ManagerLedgerEntry = {
      id: `mgr-buyout-${Date.now()}`,
      date: today,
      kind: 'buyout',
      amount: buyoutFee,
      description: `Early contract buyout — ${activeContract.managerName} (${buyoutInfo.remainingMonths} mo remaining)`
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
    showToast(`Agreement terminated. Buyout of ${formatMoneyFull(buyoutFee)} settled.`);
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
    <div className="min-h-screen w-full bg-[#FBF9F5] text-[#0A0A0A] flex flex-col font-sans overflow-y-auto custom-scroll">
      <InAppToast toast={toast} onDismiss={dismissToast} />

      {/* Top Bar Contract — 3 clean zones */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5E1D8] px-5 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          onClick={onBack}
          className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2 hover:opacity-70 transition-opacity cursor-pointer"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          Managers
        </button>

        <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-[#57534E]">
          {(
            [
              { id: 'roster', label: 'Roster' },
              { id: 'deal', label: 'Active Deal' },
              { id: 'ledger', label: 'Ledger' }
            ] as const
          ).map(item => (
            <button
              key={item.id}
              onClick={() => {
                setSelectedManager(null);
                setTab(item.id);
              }}
              className={`relative py-5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === item.id && !selectedManager
                  ? 'text-[#0A0A0A] font-semibold'
                  : 'text-[#78716C] hover:text-[#0A0A0A]'
              }`}
            >
              {item.label}
              {tab === item.id && !selectedManager && (
                <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0A0A0A]" />
              )}
            </button>
          ))}
        </nav>

        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A0A0A] border border-[#0A0A0A]/20 hover:border-[#0A0A0A] px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span className="hidden sm:inline">Apps</span>
        </button>
      </header>

      <main className="w-full max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-12 flex-1">
        {/* DOSSIER DETAIL VIEW */}
        {selectedManager && negotiated ? (
          <div className="space-y-10">
            <button
              onClick={() => setSelectedManager(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E] hover:text-[#0A0A0A] transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              Back to Roster
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Left Profile Column */}
              <div className="lg:col-span-7 space-y-8">
                <div className="flex items-start gap-5">
                  <div
                    className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 bg-[#0A0A0A] text-[#FBF9F5] flex items-center justify-center text-2xl sm:text-3xl font-bold tracking-tight"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {selectedManager.initials}
                  </div>
                  <div className="space-y-2 min-w-0">
                    <p className="text-xs text-[#78716C] tracking-wide">
                      Tier {selectedManager.tier} · {selectedManager.tierLabel} · {selectedManager.city}
                    </p>
                    <h1
                      className="text-3xl sm:text-4xl font-bold leading-tight text-[#0A0A0A]"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif", textWrap: 'balance' }}
                    >
                      {selectedManager.name}
                    </h1>
                    <p className="text-sm font-medium text-[#44403C]">
                      {selectedManager.agencyName} — {selectedManager.specialty}
                    </p>
                  </div>
                </div>

                <p className="text-[15px] leading-relaxed text-[#44403C] max-w-prose">
                  {selectedManager.bio}
                </p>

                <div className="border-t border-[#E5E1D8] pt-6 space-y-4">
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">Track Record</h2>
                  <p className="text-sm text-[#44403C] leading-relaxed">{selectedManager.trackRecord}</p>
                </div>

                <div className="border-t border-[#E5E1D8] pt-6 grid grid-cols-2 sm:grid-cols-3 gap-6">
                  <div>
                    <p className="text-xs text-[#78716C]">Campaign Discount</p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                      {selectedManager.promoDiscountPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Pitch Success Lift</p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#14532D]">
                      +{selectedManager.pitchBonusPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Weekly Proposals</p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                      {selectedManager.maxSuggestionsPerWeek}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#E5E1D8] pt-6">
                  <div className="flex items-center justify-between text-xs text-[#78716C]">
                    <span>Minimum Requirement</span>
                    <span className="font-mono tabular-nums text-[#0A0A0A] font-medium">
                      {selectedManager.followerRequirement === 0
                        ? 'Open to all artists'
                        : `${selectedManager.followerRequirement.toLocaleString()} followers`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#78716C] mt-3">
                    <span>Your Current Reach</span>
                    <span
                      className={`font-mono tabular-nums font-medium ${
                        followers >= selectedManager.followerRequirement ? 'text-[#14532D]' : 'text-[#9A3412]'
                      }`}
                    >
                      {followers.toLocaleString()} followers
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Contract Negotiation Sheet */}
              <div className="lg:col-span-5 bg-white border border-[#E5E1D8] p-6 sm:p-7 space-y-6">
                <div className="border-b border-[#E5E1D8] pb-4">
                  <p className="text-xs text-[#78716C]">Management Agreement</p>
                  <h2
                    className="text-xl font-bold text-[#0A0A0A] mt-1"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    Negotiate Terms
                  </h2>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#44403C] font-medium">Commission vs. Retainer</span>
                    <span className="font-mono tabular-nums text-[#78716C]">
                      {commissionOffset === 0
                        ? 'Standard'
                        : commissionOffset < 0
                        ? 'Lower cut / Higher fee'
                        : 'Higher cut / Lower fee'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-3}
                    max={3}
                    step={1}
                    value={commissionOffset}
                    onChange={e => setCommissionOffset(Number(e.target.value))}
                    className="w-full accent-[#0A0A0A] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#78716C]">
                    <span>-3% cut</span>
                    <span>Base</span>
                    <span>+3% cut</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#44403C]">Contract Length</p>
                  <div className="grid grid-cols-4 border border-[#E5E1D8] divide-x divide-[#E5E1D8]">
                    {TERM_OPTIONS.map(m => (
                      <button
                        key={m}
                        onClick={() => setTermMonths(m)}
                        className={`py-2.5 text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                          termMonths === m
                            ? 'bg-[#0A0A0A] text-[#FBF9F5] font-semibold'
                            : 'bg-white text-[#44403C] hover:bg-[#F5F2EC]'
                        }`}
                      >
                        {m} mo
                      </button>
                    ))}
                  </div>
                </div>

                <dl className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8] text-sm">
                  <div className="py-3 flex items-center justify-between">
                    <dt className="text-[#57534E]">Earnings Commission</dt>
                    <dd className="font-mono tabular-nums font-bold text-[#0A0A0A]">{negotiated.commissionPct}%</dd>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <dt className="text-[#57534E]">Monthly Retainer</dt>
                    <dd className="font-mono tabular-nums font-bold text-[#0A0A0A]">
                      {formatMoneyFull(negotiated.monthlyRetainer)}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <dt className="text-[#57534E]">Annual Retainer Total</dt>
                    <dd className="font-mono tabular-nums text-[#44403C]">
                      {formatMoneyFull(negotiated.estimatedAnnualRetainer)}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <dt className="text-[#57534E]">Contract Ends</dt>
                    <dd className="font-mono tabular-nums text-[#44403C]">
                      {formatMgmtDate(addMonthsToMgmtDate(today, termMonths))}
                    </dd>
                  </div>
                  <div className="py-3 flex items-center justify-between">
                    <dt className="text-[#57534E]">Early Buyout Clause</dt>
                    <dd className="text-xs text-[#78716C] text-right">50% of remaining retainers</dd>
                  </div>
                </dl>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#78716C]">
                    <span>Due at Signing (Month 1)</span>
                    <span className="font-mono tabular-nums font-semibold text-[#0A0A0A]">
                      {formatMoneyFull(negotiated.monthlyRetainer)}
                    </span>
                  </div>
                  <button
                    onClick={handleSignContract}
                    disabled={
                      Boolean(activeContract) ||
                      followers < selectedManager.followerRequirement ||
                      cash < negotiated.monthlyRetainer
                    }
                    className="w-full py-3.5 px-6 bg-[#0A0A0A] text-[#FBF9F5] text-sm font-semibold tracking-tight hover:bg-[#292524] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {activeContract
                      ? 'Already Represented'
                      : followers < selectedManager.followerRequirement
                      ? 'Reach Requirement Not Met'
                      : cash < negotiated.monthlyRetainer
                      ? 'Insufficient Cash for Retainer'
                      : 'Sign Agreement'}
                  </button>
                  <p className="text-xs text-[#78716C] leading-relaxed">
                    Your available cash: <span className="font-mono tabular-nums text-[#0A0A0A]">{formatMoneyFull(cash)}</span>.
                    Commission applies only to positive daily earnings.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ROSTER TAB */}
        {!selectedManager && tab === 'roster' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0A0A0A] pb-6">
              <div className="space-y-2 max-w-xl">
                <p className="text-xs text-[#78716C]">Representation Desk · {formatMgmtDate(today)}</p>
                <h1
                  className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#0A0A0A]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif", textWrap: 'balance' }}
                >
                  Choose the team behind your next era.
                </h1>
              </div>
              <div className="text-left sm:text-right shrink-0">
                <p className="text-xs text-[#78716C]">Available Balance</p>
                <p className="text-xl font-bold font-mono tabular-nums text-[#0A0A0A] mt-0.5">
                  {formatMoneyFull(cash)}
                </p>
              </div>
            </div>

            {/* Interactive Tier Filter Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {([0, 1, 2, 3, 4] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setTierFilter(t)}
                  className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === t
                      ? 'bg-[#0A0A0A] text-[#FBF9F5] border-[#0A0A0A]'
                      : 'bg-transparent text-[#44403C] border-[#D6D1C7] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                  }`}
                >
                  {t === 0 ? 'All Tiers' : `Tier ${t}`}
                </button>
              ))}
            </div>

            {/* Editorial Roster Rows */}
            <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
              {filteredRoster.map((mgr, idx) => {
                const isSigned = activeContract?.managerId === mgr.id;
                const isUnlocked = followers >= mgr.followerRequirement;
                return (
                  <div
                    key={mgr.id}
                    className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 group"
                  >
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <div
                        className={`w-12 h-12 shrink-0 flex items-center justify-center text-sm font-bold tracking-tight ${
                          isSigned ? 'bg-[#14532D] text-[#FBF9F5]' : 'bg-[#0A0A0A] text-[#FBF9F5]'
                        }`}
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        {mgr.initials}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <span className="text-xs font-mono tabular-nums text-[#78716C]">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <h3
                            className="text-xl font-bold text-[#0A0A0A]"
                            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                          >
                            {mgr.name}
                          </h3>
                          <span className="text-xs text-[#78716C]">
                            Tier {mgr.tier} · {TIER_LABELS[mgr.tier]}
                          </span>
                          {isSigned && (
                            <span className="text-xs font-semibold text-[#14532D]">· Current Representative</span>
                          )}
                        </div>
                        <p className="text-sm text-[#44403C]">
                          {mgr.agencyName} · {mgr.specialty} · {mgr.city}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-[#57534E] pt-0.5">
                          {mgr.baseCommissionPct}% commission · {formatMoneyCompact(mgr.baseRetainer)}/mo ·{' '}
                          {mgr.defaultTermMonths}-month term · {mgr.promoDiscountPct}% promo discount · +{mgr.pitchBonusPct}% pitch lift
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      {!isUnlocked && (
                        <span className="text-xs text-[#9A3412] font-mono tabular-nums">
                          Needs {formatMoneyCompact(mgr.followerRequirement).replace('$', '')} followers
                        </span>
                      )}
                      <button
                        onClick={() => openDossier(mgr)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A0A0A] border border-[#0A0A0A] px-4 py-2 hover:bg-[#0A0A0A] hover:text-[#FBF9F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isSigned ? 'View Terms' : 'Review Dossier'}
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ACTIVE DEAL TAB */}
        {!selectedManager && tab === 'deal' && (
          <div className="space-y-10">
            {!activeContract ? (
              <div className="py-16 border-y border-[#E5E1D8] text-center space-y-5 max-w-xl mx-auto">
                <p className="text-xs text-[#78716C]">Unsigned</p>
                <h1
                  className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif", textWrap: 'balance' }}
                >
                  You currently represent yourself.
                </h1>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  Sign a manager on a real commission and monthly retainer deal to unlock campaign discounts, stronger playlist and TV odds, and weekly rollout proposals.
                </p>
                <button
                  onClick={() => setTab('roster')}
                  className="inline-flex items-center gap-2 bg-[#0A0A0A] text-[#FBF9F5] px-6 py-3 text-sm font-semibold hover:bg-[#292524] transition-colors cursor-pointer"
                >
                  Browse Manager Roster
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[#0A0A0A] pb-6">
                  <div className="flex items-start gap-4">
                    <div
                      className="w-16 h-16 shrink-0 bg-[#0A0A0A] text-[#FBF9F5] flex items-center justify-center text-xl font-bold"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {activeContract.initials}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-[#78716C]">
                        Active Representation · Tier {activeContract.tier} · {activeContract.tierLabel}
                      </p>
                      <h1
                        className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        {activeContract.managerName}
                      </h1>
                      <p className="text-sm text-[#44403C]">
                        {activeContract.agencyName} — {activeContract.specialty}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1">
                    <span
                      className={`text-xs font-semibold ${
                        activeContract.status === 'grace'
                          ? 'text-[#9A3412]'
                          : activeContract.status === 'expiring'
                          ? 'text-[#9A3412]'
                          : 'text-[#14532D]'
                      }`}
                    >
                      {activeContract.status === 'grace'
                        ? 'Grace Period — Retainer Past Due'
                        : activeContract.status === 'expiring'
                        ? `Expiring Soon · ${contractDaysLeft} days left`
                        : `In Good Standing · ${contractDaysLeft} days left`}
                    </span>
                    {onOpenManagement && (
                      <button
                        onClick={onOpenManagement}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 text-[#0A0A0A] hover:opacity-70 transition-opacity cursor-pointer"
                      >
                        Open Management Desk
                        <ArrowRight size={12} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Key Contract Figures */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-8 border-b border-[#E5E1D8]">
                  <div>
                    <p className="text-xs text-[#78716C]">Commission Rate</p>
                    <p className="text-3xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                      {activeContract.commissionPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Monthly Retainer</p>
                    <p className="text-3xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                      {formatMoneyCompact(activeContract.monthlyRetainer)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Total Paid to Date</p>
                    <p className="text-3xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                      {formatMoneyCompact(totals.paid)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Discounts Saved</p>
                    <p className="text-3xl font-bold font-mono tabular-nums mt-1 text-[#14532D]">
                      {formatMoneyCompact(totals.saved)}
                    </p>
                  </div>
                </div>

                {/* Contract Timeline */}
                <div className="space-y-3 border-b border-[#E5E1D8] pb-8">
                  <div className="flex items-center justify-between text-xs text-[#57534E]">
                    <span>Term Start: <span className="font-mono tabular-nums text-[#0A0A0A]">{formatMgmtDate(activeContract.startDate)}</span></span>
                    <span>Term End: <span className="font-mono tabular-nums text-[#0A0A0A]">{formatMgmtDate(activeContract.endDate)}</span></span>
                  </div>
                  <div className="w-full h-1.5 bg-[#E5E1D8]">
                    <div
                      className="h-full bg-[#0A0A0A] transition-all duration-300"
                      style={{ width: `${contractProgress}%` }}
                    />
                  </div>
                  <p className="text-xs text-[#78716C]">
                    Next monthly retainer of <span className="font-mono tabular-nums text-[#0A0A0A]">{formatMoneyFull(activeContract.monthlyRetainer)}</span> bills automatically on the 1st of next month.
                  </p>
                </div>

                {/* Contract Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
                  <div className="bg-white border border-[#E5E1D8] p-6 space-y-4">
                    <h3 className="text-sm font-semibold text-[#0A0A0A]">Renewal & Continuity</h3>
                    <label className="flex items-center justify-between gap-4 cursor-pointer text-sm text-[#44403C]">
                      <span>Auto-renew for another {activeContract.termMonths} months</span>
                      <button
                        type="button"
                        onClick={handleToggleAutoRenew}
                        className={`w-11 h-6 transition-colors relative shrink-0 cursor-pointer ${
                          activeContract.autoRenew ? 'bg-[#0A0A0A]' : 'bg-[#D6D1C7]'
                        }`}
                        aria-pressed={activeContract.autoRenew}
                      >
                        <span
                          className={`absolute top-1 w-4 h-4 bg-[#FBF9F5] transition-transform ${
                            activeContract.autoRenew ? 'left-6' : 'left-1'
                          }`}
                        />
                      </button>
                    </label>
                    <button
                      onClick={handleRenewNow}
                      className="w-full py-2.5 px-4 border border-[#0A0A0A] text-[#0A0A0A] text-xs font-semibold hover:bg-[#0A0A0A] hover:text-[#FBF9F5] transition-colors cursor-pointer"
                    >
                      Extend Contract +{activeContract.termMonths} Months
                    </button>
                  </div>

                  <div className="bg-white border border-[#E5E1D8] p-6 space-y-4">
                    <h3 className="text-sm font-semibold text-[#0A0A0A]">Early Termination</h3>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      Breaking this deal early requires settling 50% of remaining retainers ({buyoutInfo.remainingMonths} months left).
                    </p>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#57534E]">Buyout Fee</span>
                      <span className="font-mono tabular-nums font-bold text-[#9A3412]">
                        {formatMoneyFull(buyoutInfo.buyoutFee)}
                      </span>
                    </div>
                    {!showBuyoutConfirm ? (
                      <button
                        onClick={() => setShowBuyoutConfirm(true)}
                        className="w-full py-2.5 px-4 border border-[#9A3412] text-[#9A3412] text-xs font-semibold hover:bg-[#9A3412] hover:text-white transition-colors cursor-pointer"
                      >
                        Terminate Representation
                      </button>
                    ) : (
                      <div className="border-t border-[#E5E1D8] pt-4 space-y-3">
                        <p className="text-xs font-medium text-[#9A3412]">
                          Confirm buyout of {formatMoneyFull(buyoutInfo.buyoutFee)}?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={handleConfirmTerminate}
                            className="py-2 bg-[#9A3412] text-white text-xs font-semibold hover:opacity-90 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check size={13} /> Confirm
                          </button>
                          <button
                            onClick={() => setShowBuyoutConfirm(false)}
                            className="py-2 border border-[#D6D1C7] text-[#44403C] text-xs font-semibold hover:border-[#0A0A0A] flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <X size={13} /> Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* LEDGER TAB */}
        {!selectedManager && tab === 'ledger' && (
          <div className="space-y-8">
            <div className="border-b border-[#0A0A0A] pb-6 space-y-2">
              <p className="text-xs text-[#78716C]">Financial Record</p>
              <h1
                className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Representation Ledger
              </h1>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-[#E5E1D8] pb-8">
              <div>
                <p className="text-xs text-[#78716C]">Commissions</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                  {formatMoneyCompact(totals.commission)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Retainers</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                  {formatMoneyCompact(totals.retainer)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Buyouts</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#9A3412]">
                  {formatMoneyCompact(totals.buyout)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#78716C]">Discounts Saved</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[#14532D]">
                  {formatMoneyCompact(totals.saved)}
                </p>
              </div>
            </div>

            {ledger.length === 0 ? (
              <div className="py-16 text-center space-y-3 border-b border-[#E5E1D8]">
                <p className="text-sm font-medium text-[#44403C]">No representation charges recorded yet.</p>
                <p className="text-xs text-[#78716C]">
                  Once you sign a manager, every daily commission, monthly retainer, and agency discount appears here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#0A0A0A] text-xs font-semibold text-[#57534E]">
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4">Description</th>
                      <th className="py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E1D8] text-sm">
                    {ledger.map(entry => {
                      const isCredit = entry.kind === 'discount_saved';
                      return (
                        <tr key={entry.id} className="hover:bg-white/70 transition-colors">
                          <td className="py-3.5 pr-4 font-mono tabular-nums text-xs text-[#57534E] whitespace-nowrap">
                            {formatMgmtDate(entry.date)}
                          </td>
                          <td className="py-3.5 pr-4 text-xs capitalize text-[#44403C] whitespace-nowrap">
                            {entry.kind.replace('_', ' ')}
                          </td>
                          <td className="py-3.5 pr-4 text-[#0A0A0A]">{entry.description}</td>
                          <td
                            className={`py-3.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                              isCredit ? 'text-[#14532D]' : 'text-[#0A0A0A]'
                            }`}
                          >
                            {isCredit ? `+${formatMoneyFull(entry.amount)}` : `-${formatMoneyFull(entry.amount)}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default ManagersApp;
