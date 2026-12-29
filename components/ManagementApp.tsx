import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  Headphones,
  Megaphone,
  RefreshCw,
  Tv,
  Users,
  XCircle
} from 'lucide-react';
import { ArtistProfile, ManagerSuggestion, ManagerSuggestionType } from '../types';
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

type ManagementTab = 'home' | 'calendar' | 'history';
type ProposalFilter = 'all' | 'free' | 'paid';

interface CalendarEvent {
  id: string;
  day: number;
  month: number;
  year: number;
  kind: 'Release' | 'Media' | 'Tour' | 'Festival' | 'Bill' | 'Contract';
  title: string;
  detail: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getProposalMeta = (type: ManagerSuggestionType) => {
  switch (type) {
    case 'talk_show':
      return { label: 'Live TV Set', icon: Tv, accent: 'text-indigo-300 bg-indigo-500/15 border-indigo-500/30' };
    case 'playlist_pitch':
      return { label: 'Playlist Pitch', icon: Headphones, accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30' };
    case 'listening_party':
      return { label: 'Listening Event', icon: Users, accent: 'text-amber-300 bg-amber-500/15 border-amber-500/30' };
    default:
      return { label: 'Promo Push', icon: Megaphone, accent: 'text-sky-300 bg-sky-500/15 border-sky-500/30' };
  }
};

const getEventStyle = (kind: CalendarEvent['kind']) => {
  switch (kind) {
    case 'Release':
      return { dot: 'bg-emerald-400', text: 'text-emerald-300', row: 'bg-emerald-500/10 border-emerald-500/25' };
    case 'Media':
      return { dot: 'bg-indigo-400', text: 'text-indigo-300', row: 'bg-indigo-500/10 border-indigo-500/25' };
    case 'Tour':
    case 'Festival':
      return { dot: 'bg-amber-400', text: 'text-amber-300', row: 'bg-amber-500/10 border-amber-500/25' };
    case 'Bill':
    case 'Contract':
      return { dot: 'bg-rose-400', text: 'text-rose-300', row: 'bg-rose-500/10 border-rose-500/25' };
  }
};

export const ManagementApp: React.FC<ManagementAppProps> = ({
  artist,
  onUpdateArtist,
  onBack,
  onOpenManagers
}) => {
  const [tab, setTab] = useState<ManagementTab>('home');
  const [proposalFilter, setProposalFilter] = useState<ProposalFilter>('all');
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

  const cash = artist.stats?.money || 0;
  const campaigns = artist.managerCampaignHistory || [];

  const pendingSuggestions = useMemo(
    () => (artist.managerSuggestions || []).filter(s => s.status === 'pending'),
    [artist.managerSuggestions]
  );

  const visibleSuggestions = useMemo(() => {
    if (proposalFilter === 'free') return pendingSuggestions.filter(s => s.discountedCost === 0);
    if (proposalFilter === 'paid') return pendingSuggestions.filter(s => s.discountedCost > 0);
    return pendingSuggestions;
  }, [pendingSuggestions, proposalFilter]);

  const songsById = useMemo(() => {
    const map = new Map<string, (typeof artist.songs)[number]>();
    (artist.songs || []).forEach(s => map.set(s.id, s));
    return map;
  }, [artist.songs]);

  const upcomingReleases = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      coverArt?: string | null;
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
          subtitle: `${song.releaseType || 'Album'}`,
          coverArt: song.coverArt,
          day: rd.day,
          month: rd.month,
          year: rd.year,
          daysAway: dTotal - todayTotal
        });
      } else {
        items.push({
          id: `rel-song-${song.id}`,
          title: song.title,
          subtitle: 'Single',
          coverArt: song.coverArt,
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

  const calendarEvents = useMemo<CalendarEvent[]>(() => {
    const events: CalendarEvent[] = [];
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
          title: s.title,
          detail: `${s.status} Single`
        });
      }
    });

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

    (artist.bookedFestivals || []).forEach(f => {
      if (typeof f.day !== 'number' || typeof f.month !== 'number' || typeof f.year !== 'number') return;
      events.push({
        id: `cal-fest-${f.id}`,
        day: f.day,
        month: f.month,
        year: f.year,
        kind: 'Festival',
        title: f.name || 'Festival Set',
        detail: f.location || 'Confirmed slot'
      });
    });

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

    if (activeContract) {
      events.push({
        id: `cal-bill-${calYear}-${calMonth}`,
        day: 1,
        month: calMonth,
        year: calYear,
        kind: 'Bill',
        title: 'Manager Retainer',
        detail: `${formatMoneyFull(activeContract.monthlyRetainer)} · ${activeContract.managerName}`
      });
      events.push({
        id: `cal-contract-end`,
        day: activeContract.endDate.day,
        month: activeContract.endDate.month,
        year: activeContract.endDate.year,
        kind: 'Contract',
        title: 'Contract Ends',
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

  const historyStats = useMemo(() => {
    const wins = campaigns.filter(c => c.outcome === 'success').length;
    const saved = campaigns.reduce((sum, c) => sum + (c.discountSaved || 0), 0);
    const spent = campaigns.reduce((sum, c) => sum + (c.costPaid || 0), 0);
    return { wins, saved, spent };
  }, [campaigns]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
    setSelectedDay(1);
  };

  const jumpToNextRelease = () => {
    if (!nextRelease) return;
    setCalYear(nextRelease.year);
    setCalMonth(nextRelease.month);
    setSelectedDay(nextRelease.day);
    setTab('calendar');
  };

  const handleRefreshSuggestions = () => {
    if (!activeContract) return;
    if (activeContract.status === 'grace') {
      showToast('Suggestions are paused until your monthly retainer is paid.', 'error');
      return;
    }
    const fresh = generateManagerSuggestions(artist, todayTotal);
    if (fresh.length === 0) {
      showToast('No new moves yet — check back after releasing or advancing days.', 'info');
      return;
    }
    onUpdateArtist({
      ...artist,
      managerSuggestions: [...fresh, ...(artist.managerSuggestions || [])].slice(0, 40),
      lastManagerSuggestionDay: todayTotal
    });
    showToast(`${fresh.length} new idea${fresh.length === 1 ? '' : 's'} ready from ${activeContract.managerName.split(' ')[0]}!`, 'success');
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
          resultSummary: 'Skipped — no money spent.'
        },
        ...(artist.managerCampaignHistory || [])
      ].slice(0, 80)
    });
    showToast(`Skipped "${suggestion.title}".`, 'info');
  };

  const daysLeftOnDeal = activeContract ? Math.max(0, activeContract.endDayTotal - todayTotal) : 0;

  return (
    <div className="h-full w-full bg-[#070709] text-white flex flex-col overflow-hidden">
      <InAppToast toast={toast} onDismiss={dismissToast} />

      {/* Header */}
      <header className="shrink-0 bg-[#0b0b10]/95 backdrop-blur-md border-b border-white/10 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBack}
              className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-200 transition-colors cursor-pointer shrink-0"
              aria-label="Back to Apps"
            >
              <ArrowLeft size={16} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-black tracking-tight truncate leading-tight">Management</h1>
              <p className="text-[11px] text-zinc-400 truncate font-mono tabular-nums">
                {formatMgmtDate(today)} · {formatMoneyCompact(cash)}
              </p>
            </div>
          </div>

          {activeContract && onOpenManagers && (
            <button
              onClick={onOpenManagers}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              My Manager
            </button>
          )}
        </div>

        {/* Simple 3-Tab Bar */}
        <div className="max-w-3xl mx-auto mt-3 grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
          {(
            [
              { id: 'home', label: pendingSuggestions.length > 0 ? `Ideas (${pendingSuggestions.length})` : 'Ideas' },
              { id: 'calendar', label: 'Calendar' },
              { id: 'history', label: 'History' }
            ] as const
          ).map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'bg-white text-black shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Scroll Area */}
      <main className="flex-1 overflow-y-auto custom-scroll px-4 py-5 pb-12">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* ===================== HOME / IDEAS TAB ===================== */}
          {tab === 'home' && (
            <>
              {/* Active Manager Card OR Easy Onboarding Card */}
              {!activeContract ? (
                <div className="rounded-2xl bg-gradient-to-br from-indigo-950/70 via-zinc-900 to-zinc-950 border border-indigo-500/30 p-5 space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-indigo-300">No manager yet</p>
                    <h2 className="text-xl font-black tracking-tight">Get a manager to help push your music.</h2>
                    <p className="text-sm text-zinc-300 leading-relaxed">
                      Hire someone in Managers and they will drop weekly promo ideas right here — you just tap Approve or Pass.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                      <p className="font-bold text-white">1. Hire a manager</p>
                      <p className="text-zinc-400">Pick a tier that fits your budget.</p>
                    </div>
                    <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                      <p className="font-bold text-white">2. Get weekly ideas</p>
                      <p className="text-zinc-400">TV sets, playlists, and promo pushes.</p>
                    </div>
                    <div className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-1">
                      <p className="font-bold text-white">3. Tap Approve</p>
                      <p className="text-zinc-400">Nothing spends money unless you say yes.</p>
                    </div>
                  </div>

                  {onOpenManagers && (
                    <button
                      onClick={onOpenManagers}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-black text-sm font-black hover:bg-zinc-200 transition-colors cursor-pointer"
                    >
                      Pick a Manager
                      <ArrowRight size={15} />
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-gradient-to-br from-zinc-900 via-[#121218] to-[#0b0d14] border border-white/10 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-black flex items-center justify-center text-base font-black shrink-0">
                        {activeContract.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-zinc-400 truncate">
                          Your manager · Tier {activeContract.tier}
                        </p>
                        <h2 className="text-lg font-black truncate leading-tight">{activeContract.managerName}</h2>
                        <p className="text-xs text-zinc-400 truncate">{activeContract.specialty}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-zinc-400">Deal left</p>
                      <p
                        className={`text-sm font-mono font-bold tabular-nums ${
                          activeContract.status === 'grace' || activeContract.status === 'expiring'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {daysLeftOnDeal}d
                      </p>
                    </div>
                  </div>

                  {/* Easy-to-scan perk strip */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-white/[0.04] border border-white/5 p-2.5 text-center">
                      <p className="text-[10px] text-zinc-400">Promo Off</p>
                      <p className="text-sm font-mono font-bold tabular-nums text-emerald-400 mt-0.5">
                        -{activeContract.promoDiscountPct}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/[0.04] border border-white/5 p-2.5 text-center">
                      <p className="text-[10px] text-zinc-400">Pitch Boost</p>
                      <p className="text-sm font-mono font-bold tabular-nums text-indigo-300 mt-0.5">
                        +{activeContract.pitchBonusPct}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/[0.04] border border-white/5 p-2.5 text-center">
                      <p className="text-[10px] text-zinc-400">Pay</p>
                      <p className="text-sm font-mono font-bold tabular-nums text-white mt-0.5">
                        {activeContract.commissionPct}% + {formatMoneyCompact(activeContract.monthlyRetainer)}
                      </p>
                    </div>
                  </div>

                  {activeContract.status === 'grace' && (
                    <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200 font-medium">
                      Your monthly retainer ({formatMoneyFull(activeContract.monthlyRetainer)}) was past due. Perks and new ideas are paused until you have enough cash on the 1st.
                    </div>
                  )}
                </div>
              )}

              {/* Next Release Banner */}
              {nextRelease && (
                <button
                  onClick={jumpToNextRelease}
                  className="w-full text-left rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-white/10 hover:border-emerald-500/40 p-3.5 flex items-center gap-3.5 transition-all cursor-pointer group"
                >
                  <div className="w-12 h-12 rounded-xl bg-zinc-800 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                    {nextRelease.coverArt ? (
                      <img src={nextRelease.coverArt} alt={nextRelease.title} className="w-full h-full object-cover" />
                    ) : (
                      <Disc3 size={20} className="text-emerald-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold text-emerald-400">
                      Next release · {nextRelease.subtitle}
                    </p>
                    <p className="text-sm font-black text-white truncate">{nextRelease.title}</p>
                    <p className="text-xs text-zinc-400 font-mono tabular-nums">
                      {formatMgmtDate(nextRelease)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-white bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-lg">
                      <Clock size={12} className="text-emerald-400" />
                      {nextRelease.daysAway > 0 ? `${nextRelease.daysAway}d` : nextRelease.daysAway === 0 ? 'Today' : 'Out'}
                    </span>
                  </div>
                </button>
              )}

              {/* Promo Ideas Queue */}
              {activeContract && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-white">Manager Ideas</h3>
                      <p className="text-xs text-zinc-400">Tap Approve to launch it right away, or Pass to skip.</p>
                    </div>
                    <button
                      onClick={handleRefreshSuggestions}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
                    >
                      <RefreshCw size={12} />
                      New Ideas
                    </button>
                  </div>

                  {/* Quick filter */}
                  {pendingSuggestions.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${pendingSuggestions.length})` },
                          { id: 'free', label: `Free (${pendingSuggestions.filter(s => s.discountedCost === 0).length})` },
                          { id: 'paid', label: `Paid (${pendingSuggestions.filter(s => s.discountedCost > 0).length})` }
                        ] as const
                      ).map(f => (
                        <button
                          key={f.id}
                          onClick={() => setProposalFilter(f.id)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            proposalFilter === f.id
                              ? 'bg-indigo-500 text-white border-indigo-400'
                              : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {visibleSuggestions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center space-y-2.5">
                      <p className="text-sm font-bold text-white">You&apos;re all caught up!</p>
                      <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                        {pendingSuggestions.length > 0
                          ? 'No ideas match that filter right now. Switch back to All.'
                          : `${activeContract.managerName.split(' ')[0]} brings fresh promo ideas every week as you release songs and advance days.`}
                      </p>
                      {pendingSuggestions.length === 0 && (
                        <button
                          onClick={handleRefreshSuggestions}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
                        >
                          <RefreshCw size={12} />
                          Check for Ideas Now
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {visibleSuggestions.map(sug => {
                        const meta = getProposalMeta(sug.type);
                        const Icon = meta.icon;
                        const targetSong = (sug.targetSongIds || []).map(id => songsById.get(id)).find(Boolean);
                        const canAfford = cash >= sug.discountedCost;
                        const isFree = sug.discountedCost === 0;

                        return (
                          <div
                            key={sug.id}
                            className="rounded-2xl bg-zinc-900/80 border border-white/10 hover:border-white/20 p-4 space-y-3.5 transition-colors"
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-12 h-12 rounded-xl bg-zinc-800 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                {targetSong?.coverArt ? (
                                  <img
                                    src={targetSong.coverArt}
                                    alt={targetSong.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Icon size={20} className="text-zinc-300" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.accent}`}>
                                    <Icon size={10} />
                                    {meta.label}
                                  </span>
                                  {isFree ? (
                                    <span className="text-[11px] font-bold text-emerald-400">Free</span>
                                  ) : (
                                    <span className="text-[11px] font-mono font-bold tabular-nums text-white">
                                      {formatMoneyFull(sug.discountedCost)}
                                    </span>
                                  )}
                                  {sug.discountSaved > 0 && (
                                    <span className="text-[10px] font-mono tabular-nums text-emerald-400">
                                      (saved {formatMoneyCompact(sug.discountSaved)})
                                    </span>
                                  )}
                                </div>
                                <h4 className="text-sm sm:text-base font-black text-white leading-snug">
                                  {sug.title}
                                </h4>
                                <p className="text-xs text-zinc-400 leading-relaxed">{sug.rationale}</p>
                              </div>
                            </div>

                            {/* Visual odds + reward strip */}
                            <div className="rounded-xl bg-black/40 border border-white/5 p-3 space-y-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-zinc-400">Chance to land</span>
                                <span className="font-mono font-bold tabular-nums text-white">
                                  {sug.successOddsPct}%
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    sug.successOddsPct >= 70
                                      ? 'bg-emerald-400'
                                      : sug.successOddsPct >= 40
                                      ? 'bg-amber-400'
                                      : 'bg-indigo-400'
                                  }`}
                                  style={{ width: `${Math.max(8, Math.min(100, sug.successOddsPct))}%` }}
                                />
                              </div>
                              <p className="text-[11px] text-emerald-300 font-medium">
                                Reward: {sug.estimatedLift}
                              </p>
                            </div>

                            {/* Action Buttons */}
                            <div className="grid grid-cols-3 gap-2">
                              <button
                                onClick={() => handleApprove(sug)}
                                disabled={!canAfford}
                                className="col-span-2 py-2.5 rounded-xl bg-white text-black hover:bg-zinc-200 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-black transition-all active:scale-[0.99] cursor-pointer"
                              >
                                {canAfford
                                  ? isFree
                                    ? 'Approve (Free)'
                                    : `Approve · ${formatMoneyCompact(sug.discountedCost)}`
                                  : `Need ${formatMoneyCompact(sug.discountedCost - cash)} more`}
                              </button>
                              <button
                                onClick={() => handlePass(sug)}
                                className="py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white text-xs font-bold transition-colors cursor-pointer"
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

              {/* Upcoming Release List */}
              {upcomingReleases.length > 0 && (
                <section className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-white">Upcoming Drops</h3>
                    <button
                      onClick={() => setTab('calendar')}
                      className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                    >
                      Open Calendar →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {upcomingReleases.slice(0, 4).map(rel => (
                      <div
                        key={rel.id}
                        className="rounded-xl bg-zinc-900/60 border border-white/5 p-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center">
                            {rel.coverArt ? (
                              <img src={rel.coverArt} alt={rel.title} className="w-full h-full object-cover" />
                            ) : (
                              <Disc3 size={15} className="text-zinc-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{rel.title}</p>
                            <p className="text-[11px] text-zinc-400">{rel.subtitle}</p>
                          </div>
                        </div>
                        <p className="text-xs font-mono tabular-nums text-zinc-300 shrink-0">
                          {formatMgmtDate(rel)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ===================== CALENDAR TAB ===================== */}
          {tab === 'calendar' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black tracking-tight">
                    {MONTHS[calMonth]} {calYear}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    {monthEvents.length} scheduled event{monthEvents.length === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => shiftMonth(-1)}
                    className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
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
                    className="px-3 h-9 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-bold cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    onClick={() => shiftMonth(1)}
                    className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
                    aria-label="Next month"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* Color Legend */}
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-400" />Releases</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-indigo-400" />TV / Media</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" />Shows</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-400" />Bills & Deal</span>
              </div>

              {/* Dark Month Grid */}
              <div className="rounded-2xl bg-zinc-900/80 border border-white/10 overflow-hidden">
                <div className="grid grid-cols-7 border-b border-white/10 text-[11px] font-bold text-zinc-400 bg-white/[0.02]">
                  {WEEKDAYS.map(d => (
                    <div key={d} className="py-2.5 text-center">
                      {d}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {Array.from({ length: firstDayOffset }).map((_, i) => (
                    <div key={`pad-${i}`} className="min-h-[58px] sm:min-h-[70px] border-r border-b border-white/5 bg-black/20" />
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
                        className={`min-h-[58px] sm:min-h-[70px] p-1.5 sm:p-2 border-r border-b border-white/5 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : isToday
                            ? 'bg-white/[0.08] hover:bg-white/[0.12]'
                            : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <span
                          className={`text-xs font-mono tabular-nums ${
                            isSelected ? 'font-black text-white' : isToday ? 'font-black text-emerald-400' : 'text-zinc-300'
                          }`}
                        >
                          {dayNum}
                        </span>
                        {dayEvents.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dayEvents.slice(0, 4).map(ev => (
                              <span
                                key={ev.id}
                                className={`w-2 h-2 rounded-full ${isSelected ? 'bg-white' : getEventStyle(ev.kind).dot}`}
                              />
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Day Agenda */}
              <div className="rounded-2xl bg-zinc-900/75 border border-white/10 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <CalendarDays size={16} className="text-indigo-400" />
                  <h3 className="text-sm font-black">
                    {MONTHS[calMonth]} {selectedDay}, {calYear}
                  </h3>
                </div>

                {selectedDayEvents.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-2">Nothing scheduled for this day.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedDayEvents.map(ev => {
                      const style = getEventStyle(ev.kind);
                      return (
                        <div key={ev.id} className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${style.row}`}>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">{ev.title}</p>
                            <p className="text-xs text-zinc-300 mt-0.5">{ev.detail}</p>
                          </div>
                          <span className={`text-[10px] font-bold shrink-0 ${style.text}`}>{ev.kind}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===================== HISTORY TAB ===================== */}
          {tab === 'history' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 text-center">
                  <p className="text-[11px] text-zinc-400">Landed</p>
                  <p className="text-xl font-mono font-black tabular-nums text-white mt-0.5">{historyStats.wins}</p>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 text-center">
                  <p className="text-[11px] text-zinc-400">Saved</p>
                  <p className="text-xl font-mono font-black tabular-nums text-emerald-400 mt-0.5">
                    {formatMoneyCompact(historyStats.saved)}
                  </p>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/10 p-3.5 text-center">
                  <p className="text-[11px] text-zinc-400">Spent</p>
                  <p className="text-xl font-mono font-black tabular-nums text-zinc-200 mt-0.5">
                    {formatMoneyCompact(historyStats.spent)}
                  </p>
                </div>
              </div>

              {campaigns.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-white">No moves logged yet</p>
                  <p className="text-xs text-zinc-400">
                    When you approve or skip ideas on the Ideas tab, the results show up here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {campaigns.map(c => {
                    const isWin = c.outcome === 'success';
                    const isDeclined = c.outcome === 'declined';
                    return (
                      <div
                        key={c.id}
                        className="rounded-2xl bg-zinc-900/75 border border-white/10 p-4 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            {isWin ? (
                              <CheckCircle2 size={18} className="text-emerald-400" />
                            ) : isDeclined ? (
                              <XCircle size={18} className="text-rose-400" />
                            ) : (
                              <Clock size={18} className="text-zinc-500" />
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-bold text-white leading-snug">{c.title}</p>
                            <p className="text-xs text-zinc-400 leading-relaxed">{c.resultSummary}</p>
                            <p className="text-[11px] font-mono tabular-nums text-zinc-500">
                              {formatMgmtDate(c.date)}
                            </p>
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0 text-xs space-y-0.5">
                          <p className="font-bold text-white">
                            {c.costPaid === 0 ? 'Free' : `-${formatMoneyCompact(c.costPaid)}`}
                          </p>
                          {c.discountSaved > 0 && (
                            <p className="text-[11px] text-emerald-400">
                              +{formatMoneyCompact(c.discountSaved)} saved
                            </p>
                          )}
                        </div>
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

export default ManagementApp;
