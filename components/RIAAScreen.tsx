import React, { useState, useMemo } from 'react';
import { ArtistProfile, CertificationAuditEntry, Song, ReleaseType } from '../types';
import { Icons, MONTHS } from '../constants';
import {
  CERT_AUDIT_DURATION_DAYS,
  buildCertMilestoneId,
  getBPIAlbumUnitsBreakdown,
  getBPISingleUnits,
  getHighestCertifiedTier,
  getHighestUncertifiedThreshold,
  getRIAAAlbumUnitsBreakdown,
  getRIAASingleUnits,
  getSongRegionalEligibleStreams,
  getSongRegionalSalesBreakdown,
  CertTierResult,
} from '../src/utils/riaaUtils';
import { canonicalizeAlbumTitle } from '../src/utils/chartMath';
import { toRealCalendarDays } from '../src/utils/dateUtils';

interface RIAAScreenProps {
  artist: ArtistProfile;
  onUpdateArtist?: (updated: ArtistProfile) => void;
  onBack: () => void;
}

interface Certification {
  type: 'Silver' | 'Gold' | 'Platinum' | 'Multi-Platinum' | 'Diamond';
  multiplicity: number;
  date: string;
}

interface CertRowData {
  id: string;
  targetId: string;
  artist: string;
  title: string;
  certDate: string;
  label: string;
  format: 'SINGLE' | 'ALBUM' | 'EP';
  units: number;
  releaseDate: string;
  genre: string;
  certs: Certification[];
  status: 'certified' | 'pending' | 'eligible';
  eligibleTier?: CertTierResult | null;
  pendingEntry?: CertificationAuditEntry | null;
  breakdown: {
    pureAlbumSales?: number;
    teaUnits?: number;
    seaUnits?: number;
    trackDownloads?: number;
    sales?: number;
    eligibleStreams: number;
    videoViews: number;
  };
}

const CertSeal: React.FC<{ cert: Certification; body: 'RIAA' | 'BPI'; size?: 'sm' | 'lg'; muted?: boolean }> = ({ cert, body, size = 'sm', muted = false }) => {
  const isSilver = cert.type === 'Silver';
  const isPlatinum = cert.type === 'Platinum' || cert.type === 'Multi-Platinum';
  const isDiamond = cert.type === 'Diamond';

  const colorClass = isDiamond
    ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
    : isPlatinum
    ? 'bg-zinc-200 text-zinc-800 border-zinc-400'
    : isSilver
    ? 'bg-slate-200 text-slate-700 border-slate-400'
    : 'bg-yellow-400 text-amber-950 border-amber-500';

  const label = isDiamond ? 'DIAMOND' : isPlatinum ? 'PLATINUM' : isSilver ? 'SILVER' : 'GOLD';

  return (
    <div className={`flex flex-col items-center gap-1 ${size === 'lg' ? 'scale-110' : 'scale-90'} ${muted ? 'opacity-55 grayscale-[35%]' : ''}`}>
      <div className={`relative ${size === 'lg' ? 'w-24 h-24' : 'w-16 h-16'} rounded-full flex items-center justify-center border-4 shadow-md ${colorClass}`}>
        <div className="flex flex-col items-center leading-none text-center">
          <span className="text-[9px] font-black uppercase tracking-tighter">{body === 'RIAA' ? 'RIAA' : 'BRIT'}</span>
          <span className="text-[11px] font-black uppercase mt-0.5">{label}</span>
          {cert.multiplicity > 1 && <span className="text-[13px] font-black mt-0.5">{cert.multiplicity}X</span>}
        </div>
        <div className="absolute inset-1.5 rounded-full border border-black/10 pointer-events-none" />
        <div className="absolute inset-3 rounded-full border border-black/5 pointer-events-none" />
      </div>
    </div>
  );
};

const formatUnitsShort = (units: number): string => {
  if (units >= 1_000_000_000) return `${(units / 1_000_000_000).toFixed(2)} Billion`;
  if (units >= 1_000_000) return `${(units / 1_000_000).toFixed(2)} Million`;
  if (units >= 1_000) return `${(units / 1_000).toFixed(1)}K`;
  return units.toLocaleString();
};

const RIAAScreen: React.FC<RIAAScreenProps> = ({ artist, onUpdateArtist, onBack }) => {
  const [certBody, setCertBody] = useState<'RIAA' | 'BPI'>('RIAA');
  const [activeFilter, setActiveFilter] = useState<'certified' | 'pending' | 'eligible'>('certified');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const todayDays = useMemo(
    () => toRealCalendarDays({ day: artist.currentDay, month: artist.currentMonth, year: artist.currentYear }),
    [artist.currentDay, artist.currentMonth, artist.currentYear]
  );

  const auditQueue = artist.certificationAuditQueue || {};
  const achievedMilestones = artist.achievedMilestones || [];

  const handleSubmitAudit = (row: CertRowData) => {
    if (!onUpdateArtist || !row.eligibleTier) return;
    const mId = buildCertMilestoneId(certBody, row.format, row.targetId, row.eligibleTier.threshold);
    const existing = auditQueue[mId];
    if (existing?.status === 'pending' || existing?.status === 'certified') return;

    const newEntry: CertificationAuditEntry = {
      id: mId,
      body: certBody,
      targetId: row.targetId,
      format: row.format,
      title: row.title,
      tierThreshold: row.eligibleTier.threshold,
      tierLabel: row.eligibleTier.label,
      unitsAtSubmission: row.units,
      submittedDay: todayDays,
      auditCompleteDay: todayDays + CERT_AUDIT_DURATION_DAYS,
      status: 'pending',
    };

    onUpdateArtist({
      ...artist,
      certificationAuditQueue: {
        ...auditQueue,
        [mId]: newEntry,
      },
    });

    setToast(`Submitted "${row.title}" for ${certBody} ${row.eligibleTier.label} audit (${CERT_AUDIT_DURATION_DAYS} days).`);
    setActiveFilter('pending');
    setTimeout(() => setToast(null), 4000);
  };

  const allRows: CertRowData[] = useMemo(() => {
    const data: CertRowData[] = [];
    const releasedSongs = (artist.songs || []).filter((s) => s.status === 'Released');
    const isUk = certBody === 'BPI';
    const region = isUk ? 'UK' : 'USA';

    const buildRow = (params: {
      id: string;
      targetId: string;
      title: string;
      format: 'SINGLE' | 'ALBUM' | 'EP';
      units: number;
      relDate: string;
      genre: string;
      breakdown: CertRowData['breakdown'];
    }): CertRowData | null => {
      const { id, targetId, title, format, units, relDate, genre, breakdown } = params;
      const highestCertified = getHighestCertifiedTier({
        body: certBody,
        format,
        targetId,
        achievedMilestones,
        auditQueue,
      });

      const highestEligible = getHighestUncertifiedThreshold({
        body: certBody,
        format,
        targetId,
        units,
        achievedMilestones,
        auditQueue,
      });

      const pendingEntry = Object.values(auditQueue).find(
        (e) =>
          e &&
          e.status === 'pending' &&
          e.body === certBody &&
          e.targetId === targetId &&
          e.format === format
      ) || null;

      // Determine which bucket this work sits in
      const canSubmitHigher =
        Boolean(highestEligible) &&
        (!highestCertified || highestEligible!.threshold > highestCertified.tier.threshold) &&
        (!pendingEntry || highestEligible!.threshold > pendingEntry.tierThreshold);

      if (pendingEntry) {
        data.push({
          id: `${id}-pending`,
          targetId,
          artist: artist.name,
          title,
          certDate: `Audit due in ${Math.max(0, pendingEntry.auditCompleteDay - todayDays)}d`,
          label: isUk ? 'BPI / AUDIT IN PROGRESS' : 'RIAA / AUDIT IN PROGRESS',
          format,
          units,
          releaseDate: relDate,
          genre,
          certs: [
            {
              type: pendingEntry.tierLabel.includes('Diamond')
                ? 'Diamond'
                : pendingEntry.tierLabel.includes('Platinum')
                ? pendingEntry.tierLabel.includes('x')
                  ? 'Multi-Platinum'
                  : 'Platinum'
                : pendingEntry.tierLabel.includes('Silver')
                ? 'Silver'
                : 'Gold',
              multiplicity: parseInt(pendingEntry.tierLabel, 10) || 1,
              date: 'Pending Audit',
            },
          ],
          status: 'pending',
          pendingEntry,
          breakdown,
        });
      } else if (canSubmitHigher && highestEligible) {
        data.push({
          id: `${id}-eligible`,
          targetId,
          artist: artist.name,
          title,
          certDate: `Eligible for ${highestEligible.label}`,
          label: isUk ? 'BPI / READY TO SUBMIT' : 'RIAA / READY TO SUBMIT',
          format,
          units,
          releaseDate: relDate,
          genre,
          certs: [{ type: highestEligible.type, multiplicity: highestEligible.multiplicity, date: 'Ready' }],
          status: 'eligible',
          eligibleTier: highestEligible,
          breakdown,
        });
      }

      if (highestCertified) {
        const certDateObj = highestCertified.auditEntry?.certifiedDate;
        const certDateStr = certDateObj
          ? `${MONTHS[certDateObj.month]} ${certDateObj.day}, ${certDateObj.year}`
          : relDate;
        return {
          id,
          targetId,
          artist: artist.name,
          title,
          certDate: certDateStr,
          label: isUk ? 'BPI / OFFICIAL UK' : 'RIAA (USA)',
          format,
          units,
          releaseDate: relDate,
          genre,
          certs: [{ type: highestCertified.tier.type, multiplicity: highestCertified.tier.multiplicity, date: certDateStr }],
          status: 'certified',
          breakdown,
        };
      }

      return null;
    };

    // 1. Projects (Albums / EPs / Mixtapes / Deluxe / Re-Up combined canonically)
    const projectGroups: Record<string, Song[]> = {};
    releasedSongs.forEach((s) => {
      const isAlbumProject =
        s.releaseType === ReleaseType.EP ||
        s.releaseType === ReleaseType.ALBUM ||
        s.releaseType === ReleaseType.DELUXE ||
        s.releaseType === ReleaseType.RE_UP ||
        s.releaseType === ReleaseType.MIXTAPE ||
        s.releaseType === ReleaseType.LIVE_ALBUM ||
        s.releaseType === ReleaseType.COMPILATION ||
        s.releaseType === ReleaseType.COLLAB_ALBUM;
      if (isAlbumProject && s.projectTitle) {
        const key = canonicalizeAlbumTitle(s.projectTitle);
        if (!projectGroups[key]) projectGroups[key] = [];
        projectGroups[key].push(s);
      }
    });

    Object.entries(projectGroups).forEach(([title, songs]) => {
      const bd = isUk ? getBPIAlbumUnitsBreakdown(songs, artist) : getRIAAAlbumUnitsBreakdown(songs, artist);
      const relDateRaw = songs[0].releaseDate;
      const relDate = relDateRaw ? `${MONTHS[relDateRaw.month]} ${relDateRaw.day}, ${relDateRaw.year}` : 'N/A';
      const format: 'ALBUM' | 'EP' = songs[0].releaseType === ReleaseType.EP ? 'EP' : 'ALBUM';

      const certRow = buildRow({
        id: `project-${title}`,
        targetId: title,
        title,
        format,
        units: bd.totalUnits,
        relDate,
        genre: (songs[0].genre || 'Pop').toUpperCase(),
        breakdown: {
          pureAlbumSales: bd.pureAlbumSales,
          teaUnits: bd.teaUnits,
          seaUnits: bd.seaUnits,
          trackDownloads: bd.trackDownloads,
          eligibleStreams: bd.eligibleStreams,
          videoViews: bd.videoViews,
        },
      });
      if (certRow) data.push(certRow);
    });

    // 2. Singles (SoundCloud excluded, official YouTube videos included, real per-song regional shares)
    releasedSongs.forEach((s) => {
      if (s.wasSingle || s.releaseType === ReleaseType.SINGLE) {
        const units = isUk ? getBPISingleUnits(s, artist) : getRIAASingleUnits(s, artist);
        const regStreams = getSongRegionalEligibleStreams(s, region, artist);
        const regSales = getSongRegionalSalesBreakdown(s, region, artist);
        const relDateRaw = s.originalReleaseDate || s.releaseDate;
        const relDate = relDateRaw ? `${MONTHS[relDateRaw.month]} ${relDateRaw.day}, ${relDateRaw.year}` : 'N/A';

        const certRow = buildRow({
          id: `single-${s.id}`,
          targetId: s.id,
          title: s.title,
          format: 'SINGLE',
          units,
          relDate,
          genre: (s.genre || 'Pop').toUpperCase(),
          breakdown: {
            sales: regSales.combinedSales,
            eligibleStreams: regStreams.eligibleStreams,
            videoViews: regStreams.videoViews,
          },
        });
        if (certRow) data.push(certRow);
      }
    });

    return data.sort((a, b) => b.units - a.units);
  }, [artist, certBody, achievedMilestones, auditQueue, todayDays]);

  const counts = useMemo(
    () => ({
      certified: allRows.filter((r) => r.status === 'certified').length,
      pending: allRows.filter((r) => r.status === 'pending').length,
      eligible: allRows.filter((r) => r.status === 'eligible').length,
    }),
    [allRows]
  );

  const visibleRows = useMemo(
    () => allRows.filter((r) => r.status === activeFilter),
    [allRows, activeFilter]
  );

  return (
    <div className="h-full w-full bg-zinc-200 flex justify-center overflow-hidden">
      <div className="h-full w-full max-w-[430px] mx-auto bg-white text-black border-x border-zinc-200 shadow-2xl flex flex-col overflow-hidden animate-in fade-in duration-500 font-sans relative">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-zinc-200 flex flex-col gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3">
            <button onClick={onBack} className="p-2 hover:bg-zinc-100 rounded-full transition-colors border border-zinc-200 shrink-0 cursor-pointer">
              <Icons.ArrowLeft />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-black tracking-tightest truncate">
                {certBody === 'RIAA' ? 'RIAA GOLD & ' : 'BRIT CERTIFIED '}
                <span className="text-zinc-400">{certBody === 'RIAA' ? 'PLATINUM' : 'AWARDS'}</span>
              </h1>
              <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider leading-tight mt-0.5">
                {certBody === 'RIAA'
                  ? 'USA (Gold 500k • Plat 1M–9M • Diamond 10M)'
                  : 'UK (Silver 200k • Gold 400k • Plat 600k)'}
              </p>
            </div>
          </div>

          {/* Region Switcher */}
          <div className="grid grid-cols-2 gap-1.5 bg-zinc-100 p-1 rounded-xl border border-zinc-200">
            <button
              onClick={() => { setCertBody('RIAA'); setExpandedId(null); }}
              className={`py-2 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${certBody === 'RIAA' ? 'bg-black text-white shadow-sm' : 'text-zinc-600 hover:text-black'}`}
            >
              <span>🇺🇸</span> RIAA (USA)
            </button>
            <button
              onClick={() => { setCertBody('BPI'); setExpandedId(null); }}
              className={`py-2 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${certBody === 'BPI' ? 'bg-black text-white shadow-sm' : 'text-zinc-600 hover:text-black'}`}
            >
              <span>🇬🇧</span> BPI (UK)
            </button>
          </div>

          {/* Status Tabs */}
          <div className="grid grid-cols-3 gap-1.5">
            {([
              { id: 'certified', label: `Certified (${counts.certified})` },
              { id: 'eligible', label: `Eligible (${counts.eligible})` },
              { id: 'pending', label: `In Audit (${counts.pending})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => { setActiveFilter(tab.id); setExpandedId(null); }}
                className={`py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer ${
                  activeFilter === tab.id
                    ? tab.id === 'eligible'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : tab.id === 'pending'
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold shadow-md">
            {toast}
          </div>
        )}

        {/* Main List */}
        <div className="flex-1 overflow-y-auto custom-scroll">
          <div className="px-4 py-4">
            <div className="flex flex-col divide-y divide-zinc-200">
              {visibleRows.length > 0 ? visibleRows.map((row) => (
                <div key={row.id} className="flex flex-col py-4">
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <CertSeal cert={row.certs[0]} body={certBody} muted={row.status !== 'certified'} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 truncate">{row.artist}</span>
                        <span className="px-2 py-0.5 bg-zinc-100 border border-zinc-200 rounded text-[10px] font-black shrink-0">{row.format}</span>
                      </div>
                      <div className="text-base font-black text-black leading-tight mt-0.5 truncate">
                        {row.title}
                      </div>
                      <div className="text-[11px] font-medium text-zinc-600 mt-1">
                        {row.status === 'certified' ? 'Certified: ' : row.status === 'pending' ? 'Status: ' : 'Ready: '}
                        <span className="font-bold text-zinc-800">{row.certDate}</span>
                      </div>
                      <div className="text-[10px] font-bold text-zinc-400 uppercase leading-snug mt-0.5 truncate">
                        {row.label} • {formatUnitsShort(row.units)} units
                      </div>

                      <div className="mt-2.5 flex items-center gap-3 flex-wrap">
                        {row.status === 'eligible' && onUpdateArtist && (
                          <button
                            onClick={() => handleSubmitAudit(row)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            Submit for Audit ({CERT_AUDIT_DURATION_DAYS}d)
                          </button>
                        )}
                        <button
                          onClick={() => setExpandedId(expandedId === row.id ? null : row.id)}
                          className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-zinc-600 hover:text-black transition-colors cursor-pointer"
                        >
                          MORE DETAILS <span className={`transition-transform duration-300 ${expandedId === row.id ? 'rotate-180' : ''}`}>▼</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {expandedId === row.id && (
                    <div className="bg-[#424242] text-white p-4 rounded-xl animate-in slide-in-from-top-2 duration-300 shadow-inner mt-3">
                      <div className="grid grid-cols-2 gap-3 text-[11px]">
                        <div>
                          <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Release Date</span>
                          <span className="font-bold">{row.releaseDate.toUpperCase()}</span>
                        </div>
                        <div>
                          <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Total Eligible Units</span>
                          <span className="font-bold">{row.units.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Territory</span>
                          <span className="font-bold">{certBody === 'RIAA' ? 'UNITED STATES 🇺🇸' : 'UNITED KINGDOM 🇬🇧'}</span>
                        </div>
                        <div>
                          <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Genre</span>
                          <span className="font-bold uppercase">{row.genre}</span>
                        </div>

                        {row.format === 'SINGLE' ? (
                          <>
                            <div>
                              <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Regional Sales</span>
                              <span className="font-bold">{(row.breakdown.sales || 0).toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Eligible Audio + Video</span>
                              <span className="font-bold">{formatUnitsShort(row.breakdown.eligibleStreams)}</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Pure Album Sales</span>
                              <span className="font-bold">{(row.breakdown.pureAlbumSales || 0).toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">TEA Units (10 tracks)</span>
                              <span className="font-bold">{(row.breakdown.teaUnits || 0).toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">SEA Units</span>
                              <span className="font-bold">{(row.breakdown.seaUnits || 0).toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] font-black uppercase tracking-widest text-zinc-400">Eligible Streams</span>
                              <span className="font-bold">{formatUnitsShort(row.breakdown.eligibleStreams)}</span>
                            </div>
                          </>
                        )}

                        <div className="col-span-2 pt-1 border-t border-white/10 text-[10px] text-zinc-300">
                          Includes {formatUnitsShort(row.breakdown.videoViews)} official YouTube video views. SoundCloud is excluded from {certBody} certifications.
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )) : (
                <div className="py-20 flex flex-col items-center justify-center text-center space-y-4 grayscale opacity-45 px-4">
                  <Icons.Award size={42} />
                  <div className="space-y-1">
                    <p className="text-sm font-black uppercase tracking-widest">
                      {activeFilter === 'certified'
                        ? `No ${certBody} Certifications Yet`
                        : activeFilter === 'pending'
                        ? `No Pending ${certBody} Audits`
                        : `No Eligible Works to Submit`}
                    </p>
                    <p className="text-xs font-medium">
                      {activeFilter === 'eligible'
                        ? certBody === 'RIAA'
                          ? 'Reach 500K US units (Singles: 150 streams/official video views = 1 unit · Albums: pure sales 1:1 + 10 tracks TEA + 1,500 streams SEA; SoundCloud excluded).'
                          : 'BPI UK thresholds — Singles: 200K Silver / 400K Gold / 600K Platinum · Albums: 60K Silver / 100K Gold / 300K Platinum (SoundCloud excluded).'
                        : activeFilter === 'certified' && counts.eligible > 0
                        ? `You have ${counts.eligible} eligible work${counts.eligible === 1 ? '' : 's'} ready to submit in the Eligible tab.`
                        : 'Submit eligible songs and albums for a 7-day label audit to earn official plaques.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-zinc-100 py-3.5 px-4 border-t border-zinc-200 shrink-0">
          <div className="flex flex-col items-center gap-1.5 opacity-60 text-center">
            <span className="text-[9px] font-black uppercase tracking-[0.2em]">
              {certBody === 'RIAA' ? 'RECORDING INDUSTRY ASSOCIATION OF AMERICA®' : 'BRITISH PHONOGRAPHIC INDUSTRY (BPI)'}
            </span>
            <div className="flex gap-4 text-[8px] font-black uppercase tracking-widest">
              <span>No SoundCloud</span>
              <span>7-Day Label Audit</span>
              <span>Official Video Views Included</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RIAAScreen;
