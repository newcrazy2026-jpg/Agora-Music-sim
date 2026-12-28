import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { ArtistProfile, ManagerSuggestion } from '../types';
import { MONTHS } from '../constants';
import {
  executeApprovedSuggestion,
  formatMgmtDate,
  formatMoneyCompact,
  formatMoneyFull,
  generateManagerSuggestions,
  toMgmtDayTotal
} from '../src/utils/managementUtils';
import { InAppToast, useInAppToast } from './InAppToast';

interface ManagementAppProps {
  artist: ArtistProfile;
  onUpdateArtist: (updated: ArtistProfile) => void;
  onBack: () => void;
  onOpenManagers?: () => void;
}

type ManagementTab = 'desk' | 'calendar' | 'campaigns';

interface CalendarEvent {
  id: string;
  day: number;
  month: number;
  year: number;
  kind: 'Release' | 'Media' | 'Tour' | 'Festival' | 'Billing' | 'Contract' | 'Suggestion';
  title: string;
  detail: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const ManagementApp: React.FC<ManagementAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
  onOpenManagers
}) => {
  const [tab, setTab] = useState<ManagementTab>('desk');
  const [calYear, setCalYear] = useState<number>(artist.currentYear);
  const [calMonth, setCalMonth] = useState<number>(artist.currentMonth);
  const [selectedDay, setSelectedDay] = useState<number>(artist.currentDay);
  const { toast, showToast, dismissToast } = useInAppToast();

  const activeContract =
    artist.activeManagerContract && artist.activeManagerContract.status !== 'terminated'
      ? artist.activeManagerContract
      : null;

  const today = useMemo(
    () => ({ day: artist.currentDay, month: artist.currentMonth, year: artist.currentYear }),
    [artist.currentDay, artist.currentMonth, artist.currentYear]
  );
  const todayTotal = useMemo(() => toMgmtDayTotal(today), [today]);

  const pendingSuggestions = useMemo(
    () => (artist.managerSuggestions || []).filter(s => s.status === 'pending'),
    [artist.managerSuggestions]
  );

  const campaigns = artist.managerCampaignHistory || [];

  // Aggregate real upcoming releases across Scheduled songs & projects
  const upcomingReleases = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      day: number;
      month: number;
      year: number;
      daysAway: number;
    }> = [];
    const seenProjects = new Set<string>();

    (artist.songs || []).forEach(song => {
      if (song.status !== 'Scheduled' || !song.releaseDate) return;
      const rd = song.releaseDate;
      const dTotal = toMgmtDayTotal(rd);
      const isAlbumTrack = Boolean(song.projectTitle && song.projectTitle !== song.title && !song.wasSingle);
      if (isAlbumTrack && song.projectTitle) {
        const key = song.projectTitle.trim().toLowerCase();
        if (seenProjects.has(key)) return;
        seenProjects.add(key);
        items.push({
          id: `rel-proj-${song.id}`,
          title: song.projectTitle,
          subtitle: `${song.releaseType || 'Album'} Release`,
          day: rd.day,
          month: rd.month,
          year: rd.year,
          daysAway: dTotal - todayTotal
        });
      } else {
        items.push({
          id: `rel-song-${song.id}`,
          title: song.title,
          subtitle: 'Single Release',
          day: rd.day,
          month: rd.month,
          year: rd.year,
          daysAway: dTotal - todayTotal
        });
      }
    });

    return items.sort((a, b) => a.daysAway - b.daysAway);
  }, [artist.songs, todayTotal]);

  const nextRelease = upcomingReleases[0] || null;
  const suggestedBudget = useMemo(
    () => pendingSuggestions.reduce((sum, s) => sum + (s.discountedCost || 0), 0),
    [pendingSuggestions]
  );

  // Build synchronized calendar events from actual career data
  const calendarEvents = useMemo<CalendarEvent[]>(() => {
    const events: CalendarEvent[] = [];

    // Scheduled & Released songs/albums
    const seenProj = new Set<string>();
    (artist.songs || []).forEach(s => {
      if (!s.releaseDate) return;
      const isProj = Boolean(s.projectTitle && s.projectTitle !== s.title && !s.wasSingle);
      if (isProj && s.projectTitle) {
        const key = `${s.projectTitle.trim().toLowerCase()}-${s.releaseDate.year}-${s.releaseDate.month}-${s.releaseDate.day}`;
        if (seenProj.has(key)) return;
        seenProj.add(key);
        events.push({
          id: `cal-p-${s.id}`,
          day: s.releaseDate.day,
          month: s.releaseDate.month,
          year: s.releaseDate.year,
          kind: 'Release',
          title: s.projectTitle,
          detail: `${s.status} ${s.releaseType || 'Album'}`
        });
      } else if (s.status === 'Scheduled' || (s.releaseDate.year === calYear && s.releaseDate.month === calMonth)) {
        events.push({
          id: `cal-s-${s.id}`,
          day: s.releaseDate.day,
          month: s.releaseDate.month,
          year: s.releaseDate.year,
          kind: 'Release',
          title: `"${s.title}"`,
          detail: `${s.status} Single`
        });
      }
    });

    // Media & TV appearances
    (artist.mediaAppearances || []).forEach(m => {
      if (!m.date) return;
      events.push({
        id: `cal-ma-${m.id}`,
        day: m.date.day,
        month: m.date.month,
        year: m.date.year,
        kind: 'Media',
        title: m.showName,
        detail: `${m.segmentType}${m.albumTitle ? ` · ${m.albumTitle}` : ''}`
      });
    });

    // Booked festivals
    (artist.bookedFestivals || []).forEach(f => {
      if (typeof f.day !== 'number' || typeof f.month !== 'number' || typeof f.year !== 'number') return;
      events.push({
        id: `cal-fest-${f.id}`,
        day: f.day,
        month: f.month,
        year: f.year,
        kind: 'Festival',
        title: f.name || 'Festival Appearance',
        detail: f.location || 'Confirmed festival slot'
      });
    });

    // Active tours (show start dates)
    (artist.tours || []).forEach(t => {
      const start = (t as any).startDate || (t as any).dates?.[0]?.date;
      if (start && typeof start.day === 'number' && typeof start.month === 'number' && typeof start.year === 'number') {
        events.push({
          id: `cal-tour-${t.id}`,
          day: start.day,
          month: start.month,
          year: start.year,
          kind: 'Tour',
          title: t.name || 'Tour Date',
          detail: (t as any).status || 'Live Tour'
        });
      }
    });

    // Manager retainer due on the 1st of viewed month + contract end date
    if (activeContract) {
      events.push({
        id: `cal-bill-${calYear}-${calMonth}`,
        day: 1,
        month: calMonth,
        year: calYear,
        kind: 'Billing',
        title: 'Manager Retainer Due',
        detail: `${formatMoneyFull(activeContract.monthlyRetainer)} · ${activeContract.managerName}`
      });
      events.push({
        id: `cal-contract-end`,
        day: activeContract.endDate.day,
        month: activeContract.endDate.month,
        year: activeContract.endDate.year,
        kind: 'Contract',
        title: 'Contract Term Ends',
        detail: `${activeContract.managerName} · ${activeContract.autoRenew ? 'Auto-renew on' : 'Manual renewal'}`
      });
    }

    return events;
  }, [artist.songs, artist.mediaAppearances, artist.bookedFestivals, artist.tours, activeContract, calYear, calMonth]);

  const monthEvents = useMemo(
    () => calendarEvents.filter(e => e.year === calYear && e.month === calMonth),
    [calendarEvents, calYear, calMonth]
  );

  const selectedDayEvents = useMemo(
    () => monthEvents.filter(e => e.day === selectedDay),
    [monthEvents, selectedDay]
  );

  const daysInCalMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOffset = new Date(calYear, calMonth, 1).getDay();

  const shiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
    setSelectedDay(1);
  };

  const handleRefreshSuggestions = () => {
    if (!activeContract) return;
    if (activeContract.status === 'grace') {
      showToast('Suggestions are paused until your monthly retainer is current.', 'error');
      return;
    }
    const fresh = generateManagerSuggestions(artist, todayTotal);
    if (fresh.length === 0) {
      showToast('All current recommendations are already in your queue.');
      return;
    }
    onUpdateArtist({
      ...artist,
      managerSuggestions: [...fresh, ...(artist.managerSuggestions || [])].slice(0, 40),
      lastManagerSuggestionDay: todayTotal
    });
    showToast(`${fresh.length} new proposal${fresh.length === 1 ? '' : 's'} added by ${activeContract.managerName.split(' ')[0]}.`);
  };

  const handleApprove = (suggestion: ManagerSuggestion) => {
    const { updatedArtist, ok, message } = executeApprovedSuggestion(artist, suggestion);
    if (updatedArtist !== artist) {
      onUpdateArtist(updatedArtist);
    }
    showToast(message, ok ? 'success' : 'error');
  };

  const handlePass = (suggestion: ManagerSuggestion) => {
    onUpdateArtist({
      ...artist,
      managerSuggestions: (artist.managerSuggestions || []).map(s =>
        s.id === suggestion.id ? { ...s, status: 'passed' as const } : s
      ),
      managerCampaignHistory: [
        {
          id: `camp-pass-${Date.now()}`,
          suggestionId: suggestion.id,
          date: today,
          type: suggestion.type,
          title: suggestion.title,
          costPaid: 0,
          discountSaved: 0,
          outcome: 'passed' as const,
          resultSummary: 'Passed on proposal.'
        },
        ...(artist.managerCampaignHistory || [])
      ].slice(0, 80)
    });
    showToast(`Passed on "${suggestion.title}".`);
  };

  const kindColorClass = (kind: CalendarEvent['kind']) => {
    switch (kind) {
      case 'Release':
        return 'text-[#0A0A0A] font-semibold';
      case 'Media':
        return 'text-[#14532D]';
      case 'Billing':
      case 'Contract':
        return 'text-[#9A3412]';
      default:
        return 'text-[#44403C]';
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#FBF9F5] text-[#0A0A0A] flex flex-col font-sans overflow-y-auto custom-scroll">
      <InAppToast toast={toast} onDismiss={dismissToast} />

      {/* Top Bar Contract — 3 clean zones */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E5E1D8] px-5 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          onClick={onBack}
          className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0 hover:opacity-70 transition-opacity cursor-pointer"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          Management
        </button>

        <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-[#57534E]">
          {(
            [
              { id: 'desk', label: 'Desk' },
              { id: 'calendar', label: 'Calendar' },
              { id: 'campaigns', label: 'Campaigns' }
            ] as const
          ).map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`relative py-5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === item.id ? 'text-[#0A0A0A] font-semibold' : 'text-[#78716C] hover:text-[#0A0A0A]'
              }`}
            >
              {item.label}
              {tab === item.id && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0A0A0A]" />}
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
        {/* DESK TAB */}
        {tab === 'desk' && (
          <div className="space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[#0A0A0A] pb-6">
              <div className="space-y-2">
                <p className="text-xs text-[#78716C]">{formatMgmtDate(today)}</p>
                <h1
                  className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#0A0A0A]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif", textWrap: 'balance' }}
                >
                  Executive Desk
                </h1>
              </div>

              {activeContract ? (
                <div className="sm:text-right space-y-0.5 shrink-0">
                  <p className="text-xs text-[#78716C]">Represented by</p>
                  <p className="text-sm font-bold text-[#0A0A0A]">
                    {activeContract.managerName} · Tier {activeContract.tier}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#57534E]">
                    {activeContract.promoDiscountPct}% off promo · +{activeContract.pitchBonusPct}% pitch lift
                  </p>
                </div>
              ) : (
                <div className="sm:text-right">
                  <p className="text-xs text-[#9A3412] font-medium">No active manager signed</p>
                </div>
              )}
            </div>

            {/* Unsigned Empty State */}
            {!activeContract ? (
              <div className="py-12 border-b border-[#E5E1D8] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-2 max-w-lg">
                  <h2
                    className="text-2xl font-bold text-[#0A0A0A]"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    Sign a manager to unlock weekly rollout suggestions.
                  </h2>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    Your release calendar is live below, and once you sign representation in the Managers app you will receive one-tap promotional recommendations tailored to your catalog.
                  </p>
                </div>
                {onOpenManagers && (
                  <button
                    onClick={onOpenManagers}
                    className="inline-flex items-center gap-2 bg-[#0A0A0A] text-[#FBF9F5] px-6 py-3 text-sm font-semibold hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Browse Managers
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            ) : (
              /* Summary Row */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-b border-[#E5E1D8] pb-8">
                <div className="space-y-1.5">
                  <p className="text-xs text-[#78716C]">Next Upcoming Release</p>
                  {nextRelease ? (
                    <>
                      <p
                        className="text-2xl font-bold text-[#0A0A0A]"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        {nextRelease.title}
                      </p>
                      <p className="text-sm font-mono tabular-nums text-[#44403C]">
                        {nextRelease.subtitle} ·{' '}
                        {nextRelease.daysAway > 0
                          ? `Drops in ${nextRelease.daysAway} day${nextRelease.daysAway === 1 ? '' : 's'}`
                          : nextRelease.daysAway === 0
                          ? 'Drops today'
                          : formatMgmtDate(nextRelease)}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-lg font-semibold text-[#44403C]">No releases scheduled yet</p>
                      <p className="text-xs text-[#78716C]">Schedule a single or album to align your rollout calendar.</p>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <p className="text-xs text-[#78716C]">Open Proposals</p>
                    <p className="text-3xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                      {pendingSuggestions.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#78716C]">Est. Queue Budget</p>
                    <p className="text-3xl font-bold font-mono tabular-nums mt-1 text-[#0A0A0A]">
                      {formatMoneyCompact(suggestedBudget)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Manager Suggestions Queue */}
            {activeContract && (
              <section className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">Manager Suggestions</h2>
                  <button
                    onClick={handleRefreshSuggestions}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw size={13} />
                    Check for Proposals
                  </button>
                </div>

                {activeContract.status === 'grace' && (
                  <div className="bg-white border border-[#9A3412]/40 p-4 text-sm text-[#9A3412]">
                    Proposals and agency discounts are paused while your monthly retainer is past due. Ensure funds are ready before the 1st of next month.
                  </div>
                )}

                {pendingSuggestions.length === 0 ? (
                  <div className="py-12 border-y border-[#E5E1D8] text-center space-y-2">
                    <p className="text-sm font-medium text-[#44403C]">All caught up for now.</p>
                    <p className="text-xs text-[#78716C]">
                      {activeContract.managerName} prepares new proposals weekly as your songs release and chart.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
                    {pendingSuggestions.map(sug => {
                      const canAfford = (artist.stats?.money || 0) >= sug.discountedCost;
                      return (
                        <div
                          key={sug.id}
                          className="py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                        >
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#78716C]">
                              <span className="font-medium text-[#44403C] capitalize">
                                {sug.type.replace('_', ' ')}
                              </span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">{sug.successOddsPct}% est. odds</span>
                              {sug.discountSaved > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#14532D] font-mono tabular-nums">
                                    Save {formatMoneyFull(sug.discountSaved)}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3
                              className="text-xl font-bold text-[#0A0A0A]"
                              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                            >
                              {sug.title}
                            </h3>
                            <p className="text-sm text-[#44403C] leading-relaxed max-w-2xl">{sug.rationale}</p>
                            <p className="text-xs font-mono tabular-nums text-[#57534E] pt-0.5">
                              {sug.estimatedLift} ·{' '}
                              {sug.discountedCost === 0 ? 'No booking fee' : formatMoneyFull(sug.discountedCost)}
                              {sug.originalCost > sug.discountedCost && (
                                <span className="line-through text-[#A8A29E] ml-2">
                                  {formatMoneyFull(sug.originalCost)}
                                </span>
                              )}
                            </p>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              onClick={() => handleApprove(sug)}
                              disabled={!canAfford}
                              className="px-5 py-2.5 bg-[#0A0A0A] text-[#FBF9F5] text-xs font-semibold hover:bg-[#292524] disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {canAfford ? 'Approve' : 'Short on Cash'}
                            </button>
                            <button
                              onClick={() => handlePass(sug)}
                              className="px-4 py-2.5 border border-[#D6D1C7] text-[#44403C] text-xs font-semibold hover:border-[#0A0A0A] hover:text-[#0A0A0A] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Pass
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Upcoming Releases Quick Preview */}
            {upcomingReleases.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#0A0A0A]">Upcoming Release Slate</h2>
                  <button
                    onClick={() => setTab('calendar')}
                    className="text-xs font-medium text-[#57534E] underline underline-offset-4 hover:text-[#0A0A0A] cursor-pointer"
                  >
                    Full Calendar
                  </button>
                </div>
                <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
                  {upcomingReleases.slice(0, 5).map(rel => (
                    <div key={rel.id} className="py-3.5 flex items-center justify-between gap-4 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0A0A0A] truncate">{rel.title}</p>
                        <p className="text-xs text-[#78716C]">{rel.subtitle}</p>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <p className="text-xs text-[#0A0A0A]">{formatMgmtDate(rel)}</p>
                        <p className="text-xs text-[#78716C]">
                          {rel.daysAway > 0 ? `in ${rel.daysAway}d` : rel.daysAway === 0 ? 'today' : ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* CALENDAR TAB */}
        {tab === 'calendar' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0A0A0A] pb-6">
              <div className="space-y-1">
                <p className="text-xs text-[#78716C]">Rollout & Representation Schedule</p>
                <h1
                  className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {MONTHS[calMonth]} {calYear}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => shiftMonth(-1)}
                  className="p-2 border border-[#D6D1C7] hover:border-[#0A0A0A] transition-colors cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={() => {
                    setCalYear(artist.currentYear);
                    setCalMonth(artist.currentMonth);
                    setSelectedDay(artist.currentDay);
                  }}
                  className="px-3.5 py-2 border border-[#D6D1C7] hover:border-[#0A0A0A] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Today
                </button>
                <button
                  onClick={() => shiftMonth(1)}
                  className="p-2 border border-[#D6D1C7] hover:border-[#0A0A0A] transition-colors cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Monthly Broadsheet Grid */}
              <div className="lg:col-span-8 border border-[#E5E1D8] bg-white">
                <div className="grid grid-cols-7 border-b border-[#E5E1D8] text-[11px] font-semibold text-[#78716C]">
                  {WEEKDAYS.map(d => (
                    <div key={d} className="py-2.5 px-2 text-center">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {Array.from({ length: firstDayOffset }).map((_, i) => (
                    <div key={`pad-${i}`} className="min-h-[68px] sm:min-h-[82px] border-r border-b border-[#F1EDE5] bg-[#FBF9F5]/60" />
                  ))}
                  {Array.from({ length: daysInCalMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const dayEvents = monthEvents.filter(e => e.day === dayNum);
                    const isToday =
                      calYear === artist.currentYear &&
                      calMonth === artist.currentMonth &&
                      dayNum === artist.currentDay;
                    const isSelected = dayNum === selectedDay;

                    return (
                      <button
                        key={dayNum}
                        onClick={() => setSelectedDay(dayNum)}
                        className={`min-h-[68px] sm:min-h-[82px] p-1.5 sm:p-2 border-r border-b border-[#F1EDE5] text-left flex flex-col justify-between transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#0A0A0A] text-[#FBF9F5]' : 'hover:bg-[#F5F2EC]'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`text-xs font-mono tabular-nums ${
                              isSelected
                                ? 'text-[#FBF9F5] font-bold'
                                : isToday
                                ? 'text-[#0A0A0A] font-bold underline underline-offset-2'
                                : 'text-[#57534E]'
                            }`}
                          >
                            {dayNum}
                          </span>
                          {dayEvents.length > 0 && (
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                isSelected ? 'text-[#D6D1C7]' : 'text-[#78716C]'
                              }`}
                            >
                              {dayEvents.length}
                            </span>
                          )}
                        </div>
                        <div className="space-y-0.5 w-full overflow-hidden">
                          {dayEvents.slice(0, 2).map(ev => (
                            <p
                              key={ev.id}
                              className={`text-[10px] truncate leading-tight ${
                                isSelected ? 'text-[#FBF9F5]/90' : kindColorClass(ev.kind)
                              }`}
                            >
                              {ev.title}
                            </p>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Day Agenda */}
              <div className="lg:col-span-4 space-y-4">
                <div className="border-b border-[#0A0A0A] pb-3">
                  <p className="text-xs text-[#78716C]">Selected Date</p>
                  <h2
                    className="text-2xl font-bold text-[#0A0A0A] mt-0.5"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {MONTHS[calMonth]} {selectedDay}
                  </h2>
                </div>

                {selectedDayEvents.length === 0 ? (
                  <p className="text-sm text-[#78716C] py-6 border-b border-[#E5E1D8]">
                    No scheduled releases, appearances, or billing dates on this day.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5E1D8] border-b border-[#E5E1D8]">
                    {selectedDayEvents.map(ev => (
                      <div key={ev.id} className="py-4 space-y-1">
                        <p className={`text-xs font-medium ${kindColorClass(ev.kind)}`}>{ev.kind}</p>
                        <p className="text-sm font-bold text-[#0A0A0A]">{ev.title}</p>
                        <p className="text-xs text-[#57534E]">{ev.detail}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-[#57534E]">Month Highlights ({monthEvents.length})</p>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto custom-scroll">
                    {monthEvents
                      .slice()
                      .sort((a, b) => a.day - b.day)
                      .map(ev => (
                        <button
                          key={`list-${ev.id}`}
                          onClick={() => setSelectedDay(ev.day)}
                          className="w-full text-left flex items-baseline justify-between gap-3 py-1.5 text-xs hover:text-[#0A0A0A] text-[#44403C] cursor-pointer"
                        >
                          <span className="truncate">
                            <span className="font-mono tabular-nums text-[#78716C] mr-2">
                              {String(ev.day).padStart(2, '0')}
                            </span>
                            {ev.title}
                          </span>
                          <span className="text-[#78716C] shrink-0">{ev.kind}</span>
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CAMPAIGNS TAB */}
        {tab === 'campaigns' && (
          <div className="space-y-8">
            <div className="border-b border-[#0A0A0A] pb-6 space-y-2">
              <p className="text-xs text-[#78716C]">Action History</p>
              <h1
                className="text-3xl sm:text-4xl font-bold text-[#0A0A0A]"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Campaigns & Decisions
              </h1>
            </div>

            {campaigns.length === 0 ? (
              <div className="py-16 text-center space-y-2 border-b border-[#E5E1D8]">
                <p className="text-sm font-medium text-[#44403C]">No campaign decisions logged yet.</p>
                <p className="text-xs text-[#78716C]">
                  Approve or pass proposals on the Executive Desk to track outcomes and agency savings here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
                {campaigns.map(c => (
                  <div key={c.id} className="py-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#78716C]">
                        <span className="font-mono tabular-nums">{formatMgmtDate(c.date)}</span>
                        <span>·</span>
                        <span className="capitalize">{c.type.replace('_', ' ')}</span>
                        <span>·</span>
                        <span
                          className={`font-semibold capitalize ${
                            c.outcome === 'success'
                              ? 'text-[#14532D]'
                              : c.outcome === 'declined'
                              ? 'text-[#9A3412]'
                              : 'text-[#57534E]'
                          }`}
                        >
                          {c.outcome}
                        </span>
                      </div>
                      <p className="text-base font-bold text-[#0A0A0A]">{c.title}</p>
                      <p className="text-xs text-[#44403C] leading-relaxed">{c.resultSummary}</p>
                    </div>
                    <div className="sm:text-right font-mono tabular-nums shrink-0 text-xs space-y-0.5">
                      <p className="text-[#0A0A0A] font-semibold">
                        {c.costPaid === 0 ? 'No fee' : `-${formatMoneyFull(c.costPaid)}`}
                      </p>
                      {c.discountSaved > 0 && (
                        <p className="text-[#14532D]">Saved {formatMoneyFull(c.discountSaved)}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default ManagementApp;
