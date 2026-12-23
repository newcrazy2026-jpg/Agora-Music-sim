import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowLeftRight, ChevronDown, Disc3, RefreshCw, Trophy, X } from 'lucide-react';
import { ArtistProfile, ChallengePlayerSnapshot } from '../types';
import {
  DetailedAlbumEra,
  DetailedSingle,
  EraAwardEntry,
  computeArtistReleasedEras,
  computeArtistReleasedSongsDetailed,
  computeChallengePlayerSnapshot,
} from '../src/utils/challengeStats';
import {
  fetchChallengeServerMeta,
  fetchChallengeServerPlayersOnce,
  subscribeToChallengeServer,
  syncChallengePlayerStats,
} from '../src/services/challengeService';
import { auth, onAuthStateChanged, signInWithGoogle } from '../src/services/firebaseService';

interface EraVsEraAppProps {
  artist: ArtistProfile;
  onBack: () => void;
}

interface EraEntry {
  key: string;
  ownerUid: string;
  ownerName: string;
  ownerAvatarUrl: string | null;
  title: string;
  releaseType: string;
  releaseYear: string;
  releaseDateLabel: string;
  coverUrl: string | null;
  streams: number;
  dailyStreams: number;
  firstDayStreams: number;
  sales: number | null;
  trackCount: number | null;
  hot100Peak: number | null;
  hot100Entries: number | null;
  hot100Weeks: number | null;
  bb200Peak: number | null;
  bb200Weeks: number | null;
  grammyWins: number | null;
  grammyNoms: number | null;
  awardWins: number | null;
  awardNoms: number | null;
  awardBreakdown?: Array<{ show: string; wins: number; noms: number }>;
  topTrackTitle?: string;
  topTrackStreams?: number;
  topTrackPeak?: number;
  grammyAwards?: Array<{ title: string; category: string; year: number; isWinner: boolean }>;
  allAwards?: EraAwardEntry[];
  isLocal: boolean;
}

function formatCompact(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return '—';
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')}B`;
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (abs >= 1_000) return `${(num / 1_000).toFixed(abs >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return Math.round(num).toLocaleString();
}

function formatRank(rank: number | null | undefined): string {
  if (!rank || rank <= 0) return '—';
  return `#${rank}`;
}

function parseReleaseDate(dayKey: string | undefined): { year: string; label: string } {
  if (!dayKey || !/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
    return { year: '', label: 'Released' };
  }
  const [y, m, d] = dayKey.split('-');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = Math.max(0, Math.min(11, parseInt(m, 10) - 1));
  return {
    year: y,
    label: `${monthNames[mIdx]} ${parseInt(d, 10)}, ${y}`,
  };
}

function getInitials(name: string): string {
  return (
    (name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || '?'
  );
}

function detailedEraToEntry(
  era: DetailedAlbumEra,
  ownerUid: string,
  ownerName: string,
  ownerAvatarUrl: string | null
): EraEntry {
  const { year, label } = parseReleaseDate(era.releaseDayKey);
  return {
    key: `${ownerUid}::${era.cleanTitle}`,
    ownerUid,
    ownerName,
    ownerAvatarUrl,
    title: era.title,
    releaseType: era.releaseType || 'Album',
    releaseYear: year,
    releaseDateLabel: label,
    coverUrl: era.coverUrl || ownerAvatarUrl || null,
    streams: era.streams || 0,
    dailyStreams: era.dailyStreams || 0,
    firstDayStreams: era.firstDayStreams || 0,
    sales: typeof era.sales === 'number' ? era.sales : 0,
    trackCount: typeof era.trackCount === 'number' ? era.trackCount : null,
    hot100Peak: era.hot100Peak && era.hot100Peak > 0 ? era.hot100Peak : 0,
    hot100Entries: typeof era.hot100Entries === 'number' ? era.hot100Entries : 0,
    hot100Weeks: typeof era.hot100Weeks === 'number' ? era.hot100Weeks : 0,
    bb200Peak: era.bb200Peak && era.bb200Peak > 0 ? era.bb200Peak : 0,
    bb200Weeks: typeof era.bb200Weeks === 'number' ? era.bb200Weeks : 0,
    grammyWins: typeof era.grammyWins === 'number' ? era.grammyWins : 0,
    grammyNoms: typeof era.grammyNoms === 'number' ? era.grammyNoms : 0,
    awardWins: typeof era.awardWins === 'number' ? era.awardWins : 0,
    awardNoms: typeof era.awardNoms === 'number' ? era.awardNoms : 0,
    awardBreakdown: era.awardBreakdown || [],
    topTrackTitle: era.topTrackTitle,
    topTrackStreams: era.topTrackStreams,
    topTrackPeak: era.topTrackPeak,
    grammyAwards: era.grammyAwards,
    allAwards: era.allAwards || [],
    isLocal: true,
  };
}

function remoteAlbumToEntry(
  player: ChallengePlayerSnapshot,
  alb: NonNullable<ChallengePlayerSnapshot['topAlbums']>[number]
): EraEntry {
  const { year, label } = parseReleaseDate(alb.releaseDayKey);
  const cleanKey = (alb.title || '').trim().toLowerCase();
  const hasAllAwards = typeof alb.awardWins === 'number' || typeof alb.awardNoms === 'number';
  return {
    key: `${player.uid}::${cleanKey}`,
    ownerUid: player.uid,
    ownerName: player.artistName || 'Artist',
    ownerAvatarUrl: player.avatarUrl || null,
    title: alb.title || 'Untitled Album',
    releaseType: alb.releaseType || 'Album',
    releaseYear: year,
    releaseDateLabel: label,
    coverUrl: alb.coverUrl || player.avatarUrl || null,
    streams: Math.max(0, Number(alb.streams) || 0),
    dailyStreams: Math.max(0, Number(alb.dailyStreams) || 0),
    firstDayStreams: Math.max(0, Number(alb.firstDayStreams) || 0),
    sales: typeof alb.sales === 'number' ? Math.max(0, alb.sales) : null,
    trackCount: typeof alb.trackCount === 'number' ? Math.max(0, alb.trackCount) : null,
    hot100Peak: typeof alb.hot100Peak === 'number' ? alb.hot100Peak : null,
    hot100Entries: typeof alb.hot100Entries === 'number' ? alb.hot100Entries : null,
    hot100Weeks: typeof alb.hot100Weeks === 'number' ? alb.hot100Weeks : null,
    bb200Peak: typeof alb.bb200Peak === 'number' ? alb.bb200Peak : null,
    bb200Weeks: typeof alb.bb200Weeks === 'number' ? alb.bb200Weeks : null,
    grammyWins: typeof alb.grammyWins === 'number' ? alb.grammyWins : null,
    grammyNoms: typeof alb.grammyNoms === 'number' ? alb.grammyNoms : null,
    awardWins: hasAllAwards
      ? Math.max(0, Number(alb.awardWins) || 0)
      : typeof alb.grammyWins === 'number'
      ? Math.max(0, alb.grammyWins)
      : null,
    awardNoms: hasAllAwards
      ? Math.max(0, Number(alb.awardNoms) || 0)
      : typeof alb.grammyNoms === 'number'
      ? Math.max(0, alb.grammyNoms)
      : null,
    awardBreakdown: Array.isArray(alb.awardBreakdown) ? alb.awardBreakdown : [],
    isLocal: false,
  };
}

function detailedSingleToEntry(
  song: DetailedSingle,
  ownerUid: string,
  ownerName: string,
  ownerAvatarUrl: string | null
): EraEntry {
  const { year, label } = parseReleaseDate(song.releaseDayKey);
  return {
    key: `${ownerUid}::single::${song.id}`,
    ownerUid,
    ownerName,
    ownerAvatarUrl,
    title: song.title,
    releaseType: song.albumTitle ? `Single · ${song.albumTitle}` : 'Single',
    releaseYear: year,
    releaseDateLabel: label,
    coverUrl: song.coverUrl || ownerAvatarUrl || null,
    streams: song.streams || 0,
    dailyStreams: song.dailyStreams || 0,
    firstDayStreams: song.firstDayStreams || 0,
    sales: typeof song.sales === 'number' ? song.sales : 0,
    trackCount: null,
    hot100Peak: song.hot100Peak && song.hot100Peak > 0 ? song.hot100Peak : 0,
    hot100Entries: null,
    hot100Weeks: typeof song.hot100Weeks === 'number' ? song.hot100Weeks : 0,
    bb200Peak: null,
    bb200Weeks: null,
    grammyWins: typeof song.grammyWins === 'number' ? song.grammyWins : 0,
    grammyNoms: typeof song.grammyNoms === 'number' ? song.grammyNoms : 0,
    awardWins: typeof song.awardWins === 'number' ? song.awardWins : 0,
    awardNoms: typeof song.awardNoms === 'number' ? song.awardNoms : 0,
    awardBreakdown: song.awardBreakdown || [],
    allAwards: song.allAwards || [],
    isLocal: true,
  };
}

function remoteSongToEntry(
  player: ChallengePlayerSnapshot,
  song: NonNullable<ChallengePlayerSnapshot['topSongs']>[number]
): EraEntry {
  const { year, label } = parseReleaseDate(song.releaseDayKey);
  const cleanKey = (song.title || '').trim().toLowerCase();
  const hasAllAwards = typeof song.awardWins === 'number' || typeof song.awardNoms === 'number';
  return {
    key: `${player.uid}::single::${cleanKey}`,
    ownerUid: player.uid,
    ownerName: player.artistName || 'Artist',
    ownerAvatarUrl: player.avatarUrl || null,
    title: song.title || 'Untitled Single',
    releaseType: song.albumTitle ? `Single · ${song.albumTitle}` : 'Single',
    releaseYear: year,
    releaseDateLabel: label,
    coverUrl: song.coverUrl || player.avatarUrl || null,
    streams: Math.max(0, Number(song.streams) || 0),
    dailyStreams: Math.max(0, Number(song.dailyStreams) || 0),
    firstDayStreams: Math.max(0, Number(song.firstDayStreams) || 0),
    sales: typeof song.sales === 'number' ? Math.max(0, song.sales) : null,
    trackCount: null,
    hot100Peak: typeof song.hot100Peak === 'number' ? song.hot100Peak : null,
    hot100Entries: null,
    hot100Weeks: typeof song.hot100Weeks === 'number' ? song.hot100Weeks : null,
    bb200Peak: null,
    bb200Weeks: null,
    grammyWins: typeof song.grammyWins === 'number' ? song.grammyWins : null,
    grammyNoms: typeof song.grammyNoms === 'number' ? song.grammyNoms : null,
    awardWins: hasAllAwards
      ? Math.max(0, Number(song.awardWins) || 0)
      : typeof song.grammyWins === 'number'
      ? Math.max(0, song.grammyWins)
      : null,
    awardNoms: hasAllAwards
      ? Math.max(0, Number(song.awardNoms) || 0)
      : typeof song.grammyNoms === 'number'
      ? Math.max(0, song.grammyNoms)
      : null,
    awardBreakdown: Array.isArray(song.awardBreakdown) ? song.awardBreakdown : [],
    isLocal: false,
  };
}

type CompareMode = 'albums' | 'singles';

interface MetricRowDef {
  id: string;
  label: string;
  leftDisplay: string;
  rightDisplay: string;
  leftSub?: string;
  rightSub?: string;
  winner: 'left' | 'right' | 'tie' | 'none';
  leftPct: number;
}

function compareHigherWins(
  leftVal: number | null,
  rightVal: number | null,
  formatFn: (v: number | null) => string,
  leftSub?: string,
  rightSub?: string,
  id = '',
  label = ''
): MetricRowDef {
  const lValid = typeof leftVal === 'number' && Number.isFinite(leftVal);
  const rValid = typeof rightVal === 'number' && Number.isFinite(rightVal);
  const lNum = lValid ? Math.max(0, leftVal!) : 0;
  const rNum = rValid ? Math.max(0, rightVal!) : 0;

  let winner: MetricRowDef['winner'] = 'none';
  if (lValid || rValid) {
    if (lNum > rNum) winner = 'left';
    else if (rNum > lNum) winner = 'right';
    else if (lNum > 0 || rNum > 0) winner = 'tie';
  }

  const total = lNum + rNum;
  const leftPct = total > 0 ? Math.max(6, Math.min(94, Math.round((lNum / total) * 100))) : 50;

  return {
    id,
    label,
    leftDisplay: lValid ? formatFn(leftVal) : '—',
    rightDisplay: rValid ? formatFn(rightVal) : '—',
    leftSub,
    rightSub,
    winner,
    leftPct,
  };
}

function compareLowerRankWins(
  leftRank: number | null,
  rightRank: number | null,
  maxRank: number,
  leftSub?: string,
  rightSub?: string,
  id = '',
  label = ''
): MetricRowDef {
  const lCharted = typeof leftRank === 'number' && leftRank > 0;
  const rCharted = typeof rightRank === 'number' && rightRank > 0;

  let winner: MetricRowDef['winner'] = 'none';
  if (lCharted && rCharted) {
    if (leftRank! < rightRank!) winner = 'left';
    else if (rightRank! < leftRank!) winner = 'right';
    else winner = 'tie';
  } else if (lCharted) {
    winner = 'left';
  } else if (rCharted) {
    winner = 'right';
  }

  const lScore = lCharted ? Math.max(1, maxRank + 1 - leftRank!) : 0;
  const rScore = rCharted ? Math.max(1, maxRank + 1 - rightRank!) : 0;
  const total = lScore + rScore;
  const leftPct = total > 0 ? Math.max(8, Math.min(92, Math.round((lScore / total) * 100))) : 50;

  return {
    id,
    label,
    leftDisplay: lCharted ? formatRank(leftRank) : leftRank === 0 ? 'Uncharted' : '—',
    rightDisplay: rCharted ? formatRank(rightRank) : rightRank === 0 ? 'Uncharted' : '—',
    leftSub,
    rightSub,
    winner,
    leftPct,
  };
}

function parseErrorMessage(err: any): string {
  const raw = err?.message || String(err || '');
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.error) return String(parsed.error);
    } catch {}
  }
  return raw || 'Unable to sync server albums right now.';
}

const EraVsEraApp: React.FC<EraVsEraAppProps> = ({ artist, onBack }) => {
  const serverCode = artist.challengeServer?.code || '';
  const isChallengeMode = Boolean(serverCode);

  const [authUserUid, setAuthUserUid] = useState<string | null>(() => auth?.currentUser?.uid || null);
  const [authReady, setAuthReady] = useState<boolean>(!isChallengeMode);
  const [players, setPlayers] = useState<ChallengePlayerSnapshot[]>([]);
  const [serverName, setServerName] = useState<string>(
    artist.challengeServer?.serverName || (serverCode ? `Server #${serverCode}` : '')
  );
  const [isLoading, setIsLoading] = useState<boolean>(isChallengeMode);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [mode, setMode] = useState<CompareMode>('albums');
  const [leftAlbumKey, setLeftAlbumKey] = useState<string>('');
  const [rightAlbumKey, setRightAlbumKey] = useState<string>('');
  const [leftSingleKey, setLeftSingleKey] = useState<string>('');
  const [rightSingleKey, setRightSingleKey] = useState<string>('');
  const [pickerSide, setPickerSide] = useState<'left' | 'right' | null>(null);
  const [pickerPlayerUid, setPickerPlayerUid] = useState<string>('');

  const isSinglesMode = mode === 'singles';
  const leftKey = isSinglesMode ? leftSingleKey : leftAlbumKey;
  const rightKey = isSinglesMode ? rightSingleKey : rightAlbumKey;
  const setLeftKey = isSinglesMode ? setLeftSingleKey : setLeftAlbumKey;
  const setRightKey = isSinglesMode ? setRightSingleKey : setRightAlbumKey;

  useEffect(() => {
    if (!isChallengeMode) return;
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUserUid(u?.uid || null);
      setAuthReady(true);
    });
    return unsub;
  }, [isChallengeMode]);

  useEffect(() => {
    if (!isChallengeMode || !authReady) return;
    if (!authUserUid) {
      setIsLoading(false);
      return;
    }

    let active = true;
    setIsLoading(true);
    setErrorMsg(null);

    syncChallengePlayerStats(authUserUid, artist).catch(() => {});

    fetchChallengeServerMeta(serverCode)
      .then((meta) => {
        if (active && meta?.serverName) setServerName(meta.serverName);
      })
      .catch(() => {});

    const unsubPlayers = subscribeToChallengeServer(
      serverCode,
      (list) => {
        if (!active) return;
        setPlayers(list);
        setIsLoading(false);
      },
      (err) => {
        if (!active) return;
        setIsLoading(false);
        setErrorMsg(parseErrorMessage(err));
      }
    );

    return () => {
      active = false;
      unsubPlayers();
    };
  }, [isChallengeMode, serverCode, authReady, authUserUid]);

  // Keep synced Challenge album stats fresh whenever the player's career day advances
  useEffect(() => {
    if (!isChallengeMode || !authUserUid) return;
    syncChallengePlayerStats(authUserUid, artist).catch(() => {});
  }, [isChallengeMode, authUserUid, artist.currentYear, artist.currentMonth, artist.currentDay]);

  // Live released albums & singles for the local player (always fresh, full resolution covers, full history)
  const localUid = isChallengeMode ? authUserUid || 'self' : 'self';
  const localEras = useMemo(() => {
    const detailed = computeArtistReleasedEras(artist, { allowRawDataUri: true });
    return detailed.map((e) =>
      detailedEraToEntry(e, localUid, artist.name || 'Artist', artist.profilePic || null)
    );
  }, [artist, localUid]);

  const localSingles = useMemo(() => {
    const detailed = computeArtistReleasedSongsDetailed(artist, {
      allowRawDataUri: true,
      singlesOnly: true,
    });
    return detailed.map((s) =>
      detailedSingleToEntry(s, localUid, artist.name || 'Artist', artist.profilePic || null)
    );
  }, [artist, localUid]);

  const activeLocalItems = isSinglesMode ? localSingles : localEras;

  // Group all available released albums or singles by player (Challenge Mode) or local player (Solo Mode)
  const playerGroups = useMemo(() => {
    if (!isChallengeMode) {
      return [
        {
          uid: 'self',
          name: artist.name || 'Your Artist',
          avatarUrl: artist.profilePic || null,
          eras: activeLocalItems,
        },
      ];
    }

    const groups: Array<{
      uid: string;
      name: string;
      avatarUrl: string | null;
      eras: EraEntry[];
    }> = [];

    const localSnap = authUserUid
      ? computeChallengePlayerSnapshot(artist, serverCode, authUserUid, {
          includeFullLocalArtwork: true,
        })
      : null;

    let sawLocal = false;
    for (const p of players) {
      if (!p || !p.uid) continue;
      if (authUserUid && p.uid === authUserUid) {
        sawLocal = true;
        groups.push({
          uid: p.uid,
          name: localSnap?.artistName || artist.name || p.artistName || 'You',
          avatarUrl: artist.profilePic || p.avatarUrl || null,
          eras: activeLocalItems,
        });
      } else {
        let remoteItems: EraEntry[];
        if (isSinglesMode) {
          const songsList = Array.isArray(p.topSongs) ? p.topSongs : [];
          const hasSingleFlags = songsList.some((s) => typeof s?.isSingle === 'boolean');
          const filtered = hasSingleFlags ? songsList.filter((s) => s?.isSingle) : songsList;
          remoteItems = filtered
            .filter((s) => s && s.title)
            .map((s) => remoteSongToEntry(p, s))
            .sort((a, b) => b.streams - a.streams);
        } else {
          remoteItems = (Array.isArray(p.topAlbums) ? p.topAlbums : [])
            .filter((a) => a && a.title)
            .map((a) => remoteAlbumToEntry(p, a))
            .sort((a, b) => b.streams - a.streams);
        }
        if (remoteItems.length > 0) {
          groups.push({
            uid: p.uid,
            name: p.artistName || 'Artist',
            avatarUrl: p.avatarUrl || null,
            eras: remoteItems,
          });
        }
      }
    }

    if (!sawLocal && authUserUid && activeLocalItems.length > 0) {
      groups.unshift({
        uid: authUserUid,
        name: artist.name || 'You',
        avatarUrl: artist.profilePic || null,
        eras: activeLocalItems,
      });
    }

    // Put local player first, then sort rivals by biggest album/single streams
    return groups.sort((a, b) => {
      if (a.uid === authUserUid) return -1;
      if (b.uid === authUserUid) return 1;
      return (b.eras[0]?.streams || 0) - (a.eras[0]?.streams || 0);
    });
  }, [isChallengeMode, isSinglesMode, artist, activeLocalItems, players, authUserUid, serverCode]);

  const allEras = useMemo(() => {
    const map = new Map<string, EraEntry>();
    for (const g of playerGroups) {
      for (const e of g.eras) {
        map.set(e.key, e);
      }
    }
    return map;
  }, [playerGroups]);

  const playersWithEras = useMemo(
    () => playerGroups.filter((g) => g.eras.length > 0),
    [playerGroups]
  );

  // Smart default matchup selection (preserves user choices when live data refreshes)
  useEffect(() => {
    if (allEras.size === 0) return;

    const validLeft = leftKey && allEras.has(leftKey) ? leftKey : '';
    const validRight = rightKey && allEras.has(rightKey) ? rightKey : '';

    if (isChallengeMode && playersWithEras.length >= 2) {
      const nextLeft = validLeft || playersWithEras[0].eras[0]?.key || '';
      const leftOwner = allEras.get(nextLeft)?.ownerUid;
      let nextRight = validRight;
      if (!nextRight || allEras.get(nextRight)?.ownerUid === leftOwner) {
        const otherGroup = playersWithEras.find((g) => g.uid !== leftOwner);
        nextRight = otherGroup?.eras[0]?.key || '';
      }
      if (nextLeft !== leftKey) setLeftKey(nextLeft);
      if (nextRight !== rightKey) setRightKey(nextRight);
    } else {
      // Solo Mode (or Challenge server with only 1 player who has released an album)
      const pool = playersWithEras[0]?.eras || [];
      const nextLeft = validLeft || pool[0]?.key || '';
      let nextRight = validRight;
      if (!nextRight || nextRight === nextLeft) {
        nextRight = pool.find((e) => e.key !== nextLeft)?.key || '';
      }
      if (nextLeft !== leftKey) setLeftKey(nextLeft);
      if (nextRight !== rightKey) setRightKey(nextRight);
    }
  }, [allEras, playersWithEras, isChallengeMode, leftKey, rightKey]);

  const leftEra = leftKey ? allEras.get(leftKey) || null : null;
  const rightEra = rightKey ? allEras.get(rightKey) || null : null;

  const canSwap = Boolean(leftEra && rightEra);
  const handleSwap = () => {
    if (!canSwap) return;
    setLeftKey(rightKey);
    setRightKey(leftKey);
  };

  const openPicker = (side: 'left' | 'right') => {
    const activeEra = side === 'left' ? leftEra : rightEra;
    const otherEra = side === 'left' ? rightEra : leftEra;
    if (isChallengeMode && playersWithEras.length >= 2) {
      const preferred =
        activeEra?.ownerUid && activeEra.ownerUid !== otherEra?.ownerUid
          ? activeEra.ownerUid
          : playersWithEras.find((g) => g.uid !== otherEra?.ownerUid)?.uid ||
            playersWithEras[0].uid;
      setPickerPlayerUid(preferred);
    } else {
      setPickerPlayerUid(playersWithEras[0]?.uid || '');
    }
    setPickerSide(side);
  };

  const handlePickEra = (entry: EraEntry) => {
    if (pickerSide === 'left') setLeftKey(entry.key);
    else if (pickerSide === 'right') setRightKey(entry.key);
    setPickerSide(null);
  };

  const handleRefresh = async () => {
    if (!isChallengeMode || !authUserUid || isRefreshing) return;
    setIsRefreshing(true);
    setErrorMsg(null);
    try {
      await syncChallengePlayerStats(authUserUid, artist, { force: true });
      const freshPlayers = await fetchChallengeServerPlayersOnce(serverCode);
      setPlayers(freshPlayers);
    } catch (err) {
      setErrorMsg(parseErrorMessage(err));
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to sign in with Google.');
    }
  };

  // Build head-to-head comparison rows
  const metricRows = useMemo<MetricRowDef[]>(() => {
    if (!leftEra || !rightEra) return [];
    const formatNoms = (e: EraEntry) => {
      if (e.grammyNoms === null) return undefined;
      if (e.grammyNoms === 0) return '0 nominations';
      return `${e.grammyNoms} ${e.grammyNoms === 1 ? 'nomination' : 'nominations'}`;
    };
    const formatBbWeeks = (e: EraEntry) => {
      if (!e.bb200Weeks || e.bb200Weeks <= 0) return undefined;
      return `${e.bb200Weeks} ${e.bb200Weeks === 1 ? 'week' : 'weeks'}`;
    };

    const rows: MetricRowDef[] = [
      compareHigherWins(
        leftEra.firstDayStreams,
        rightEra.firstDayStreams,
        formatCompact,
        undefined,
        undefined,
        'debut',
        'Debut Streams'
      ),
      compareHigherWins(
        leftEra.streams,
        rightEra.streams,
        formatCompact,
        undefined,
        undefined,
        'streams',
        'Total Streams'
      ),
      compareHigherWins(
        leftEra.dailyStreams,
        rightEra.dailyStreams,
        (v) => `+${formatCompact(v)}`,
        undefined,
        undefined,
        'daily',
        'Daily Streams'
      ),
      compareHigherWins(
        leftEra.sales,
        rightEra.sales,
        formatCompact,
        undefined,
        undefined,
        'sales',
        'Total Sales'
      ),
      compareLowerRankWins(
        leftEra.hot100Peak,
        rightEra.hot100Peak,
        100,
        !isSinglesMode && leftEra.hot100Entries !== null
          ? `${leftEra.hot100Entries} entries`
          : undefined,
        !isSinglesMode && rightEra.hot100Entries !== null
          ? `${rightEra.hot100Entries} entries`
          : undefined,
        'hot100_peak',
        'Hot 100 Peak'
      ),
      compareHigherWins(
        leftEra.hot100Weeks,
        rightEra.hot100Weeks,
        (v) => `${Math.round(v || 0)} wks`,
        undefined,
        undefined,
        'hot100_weeks',
        'Weeks Charting'
      ),
    ];

    if (!isSinglesMode) {
      rows.push(
        compareLowerRankWins(
          leftEra.bb200Peak,
          rightEra.bb200Peak,
          200,
          formatBbWeeks(leftEra),
          formatBbWeeks(rightEra),
          'bb200_peak',
          'Billboard 200'
        )
      );
    }

    rows.push(
      compareHigherWins(
        leftEra.grammyWins,
        rightEra.grammyWins,
        (v) => `${Math.round(v || 0)}`,
        formatNoms(leftEra),
        formatNoms(rightEra),
        'grammys',
        'Grammy Wins'
      ),
      compareHigherWins(
        leftEra.awardWins,
        rightEra.awardWins,
        (v) => `${Math.round(v || 0)}`,
        leftEra.awardNoms !== null
          ? `${leftEra.awardNoms} ${leftEra.awardNoms === 1 ? 'nom' : 'noms'}`
          : undefined,
        rightEra.awardNoms !== null
          ? `${rightEra.awardNoms} ${rightEra.awardNoms === 1 ? 'nom' : 'noms'}`
          : undefined,
        'all_awards',
        'Total Award Wins'
      ),
      compareHigherWins(
        leftEra.awardNoms,
        rightEra.awardNoms,
        (v) => `${Math.round(v || 0)}`,
        undefined,
        undefined,
        'all_noms',
        'Award Nominations'
      )
    );

    return rows;
  }, [leftEra, rightEra, isSinglesMode]);

  const scoreSummary = useMemo(() => {
    let leftWins = 0;
    let rightWins = 0;
    let ties = 0;
    let counted = 0;
    for (const r of metricRows) {
      if (r.winner === 'none') continue;
      counted += 1;
      if (r.winner === 'left') leftWins += 1;
      else if (r.winner === 'right') rightWins += 1;
      else ties += 1;
    }
    const leadPct =
      leftWins + rightWins > 0
        ? Math.max(12, Math.min(88, Math.round((leftWins / (leftWins + rightWins)) * 100)))
        : 50;
    return { leftWins, rightWins, ties, counted, leadPct };
  }, [metricRows]);

  const oppositeKey = pickerSide === 'left' ? rightKey : pickerSide === 'right' ? leftKey : '';
  const oppositeOwnerUid = oppositeKey ? allEras.get(oppositeKey)?.ownerUid : '';
  const pickerPlayerOptions = useMemo(() => {
    if (!isChallengeMode || playersWithEras.length < 2) return playersWithEras;
    return playersWithEras.filter((g) => g.uid !== oppositeOwnerUid);
  }, [isChallengeMode, playersWithEras, oppositeOwnerUid]);

  const activePickerGroup = useMemo(() => {
    return (
      pickerPlayerOptions.find((g) => g.uid === pickerPlayerUid) ||
      pickerPlayerOptions[0] ||
      null
    );
  }, [pickerPlayerOptions, pickerPlayerUid]);

  const isWaitingForRival = isChallengeMode && playersWithEras.length === 1;

  return (
    <div className="h-full w-full bg-[#09090b] text-zinc-100 flex flex-col overflow-hidden">
      <div className="w-full max-w-[480px] sm:max-w-[680px] mx-auto h-full flex flex-col bg-[#09090b] sm:border-x sm:border-white/[0.06] overflow-hidden relative">
        {/* Clean Editorial Header */}
        <header className="shrink-0 sticky top-0 z-20 bg-[#09090b]/92 backdrop-blur-md border-b border-white/[0.08]">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
                aria-label="Back to Apps"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-[17px] font-bold tracking-[-0.02em] text-white leading-tight truncate">
                  {isSinglesMode ? 'Single vs. Single' : 'Era vs. Era'}
                </h1>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {isChallengeMode
                    ? `${serverName} · Server #${serverCode}`
                    : `${artist.name || 'Artist'} · ${activeLocalItems.length} released ${
                        isSinglesMode
                          ? activeLocalItems.length === 1
                            ? 'single'
                            : 'singles'
                          : activeLocalItems.length === 1
                          ? 'era'
                          : 'eras'
                      }`}
                </p>
              </div>
            </div>

            {isChallengeMode && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || !authUserUid}
                className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                aria-label="Refresh server catalog"
                title="Refresh server catalog"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
              </button>
            )}
          </div>

          {/* Albums / Singles Segmented Switcher */}
          <div className="px-4 pb-3">
            <div className="grid grid-cols-2 p-1 rounded-lg bg-[#141418] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  setMode('albums');
                  setPickerSide(null);
                }}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  !isSinglesMode
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Albums
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('singles');
                  setPickerSide(null);
                }}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  isSinglesMode
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Singles
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto custom-scroll">
          {isChallengeMode && authReady && !authUserUid ? (
            <div className="px-6 py-24 text-center space-y-4">
              <Disc3 className="w-10 h-10 text-zinc-600 mx-auto" />
              <div className="space-y-1.5">
                <h2 className="text-base font-bold text-white">
                  Sign in to compare server {isSinglesMode ? 'singles' : 'eras'}
                </h2>
                <p className="text-xs text-zinc-400 max-w-[280px] mx-auto leading-relaxed">
                  Sign in with the Google account linked to Challenge server #{serverCode} to compare{' '}
                  {isSinglesMode ? 'singles' : 'albums'} against other players.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignIn}
                className="px-6 py-2.5 rounded-lg bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : isLoading ? (
            <div className="py-24 flex flex-col items-center gap-3">
              <div className="w-6 h-6 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-zinc-500">
                Syncing released {isSinglesMode ? 'singles' : 'eras'}…
              </p>
            </div>
          ) : allEras.size === 0 ? (
            <div className="px-6 py-24 text-center space-y-3">
              <Disc3 className="w-10 h-10 text-zinc-600 mx-auto" />
              <h2 className="text-base font-bold text-white">
                No released {isSinglesMode ? 'singles' : 'albums'} yet
              </h2>
              <p className="text-xs text-zinc-400 max-w-[300px] mx-auto leading-relaxed">
                {isSinglesMode
                  ? isChallengeMode
                    ? 'Single vs. Single only compares officially released singles. Drop a single to start comparing.'
                    : 'Release a single first to compare your singles side-by-side.'
                  : isChallengeMode
                  ? 'Era vs. Era only compares officially released albums, EPs, and mixtapes. Drop a project to start comparing.'
                  : 'Release an album, EP, or mixtape first to compare your eras side-by-side.'}
              </p>
            </div>
          ) : allEras.size === 1 && leftEra ? (
            <div className="px-5 py-10 space-y-6">
              <div className="max-w-[240px] mx-auto text-center space-y-3">
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-zinc-900 border border-white/[0.08]">
                  {leftEra.coverUrl ? (
                    <img
                      src={leftEra.coverUrl}
                      alt={leftEra.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-zinc-700">
                      {getInitials(leftEra.title)}
                    </div>
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">{leftEra.title}</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {leftEra.ownerName}
                    {leftEra.releaseYear ? ` · ${leftEra.releaseYear}` : ''}
                    {leftEra.trackCount ? ` · ${leftEra.trackCount} tracks` : ''}
                  </p>
                </div>
              </div>

              <div className="border-t border-white/[0.08] pt-6 text-center space-y-1.5">
                <p className="text-sm font-semibold text-white">
                  One more {isSinglesMode ? 'single' : 'era'} needed
                </p>
                <p className="text-xs text-zinc-400 max-w-[300px] mx-auto leading-relaxed">
                  {isSinglesMode
                    ? isChallengeMode
                      ? 'Release a second single or wait for another player in your server to drop a single so you can compare them head-to-head.'
                      : 'Release another single to compare it directly against this track.'
                    : isChallengeMode
                    ? 'Release a second album or wait for another player in your server to drop a project so you can compare eras head-to-head.'
                    : 'Release another album, EP, or mixtape to compare it directly against this era.'}
                </p>
              </div>
            </div>
          ) : leftEra && rightEra ? (
            <div className="pb-14">
              {errorMsg && (
                <div className="mx-4 mt-4 px-3.5 py-2.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-200 text-xs">
                  {errorMsg}
                </div>
              )}

              {isWaitingForRival && (
                <div className="mx-4 mt-4 pb-3 border-b border-white/[0.08] text-xs text-zinc-400">
                  No rival player has released {isSinglesMode ? 'a single' : 'an album'} yet — showing two of your own{' '}
                  {isSinglesMode ? 'singles' : 'eras'} until another player drops one.
                </div>
              )}

              {/* Hero Stage: Dual Released Album Covers */}
              <section className="px-4 pt-6 pb-5">
                <div className="grid grid-cols-[1fr_auto_1fr] gap-3 sm:gap-5 items-start">
                  {/* Left Era */}
                  <div className="min-w-0 flex flex-col">
                    <button
                      type="button"
                      onClick={() => openPicker('left')}
                      className="group relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-900 border border-white/[0.1] hover:border-white/30 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      aria-label={`Change first era (${leftEra.title})`}
                    >
                      {leftEra.coverUrl ? (
                        <img
                          src={leftEra.coverUrl}
                          alt={leftEra.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-zinc-700">
                          {getInitials(leftEra.title)}
                        </div>
                      )}
                      {scoreSummary.leftWins > scoreSummary.rightWins && (
                        <div className="absolute inset-x-0 bottom-0 h-1 bg-emerald-400" />
                      )}
                    </button>

                    <div className="mt-3 min-w-0">
                      <h2 className="text-[15px] sm:text-[17px] font-bold text-white tracking-[-0.015em] leading-snug truncate">
                        {leftEra.title}
                      </h2>
                      <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                        {isChallengeMode && leftEra.ownerAvatarUrl && (
                          <img
                            src={leftEra.ownerAvatarUrl}
                            alt={leftEra.ownerName}
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full object-cover shrink-0"
                          />
                        )}
                        <span className="text-xs font-medium text-zinc-300 truncate">
                          {leftEra.ownerName}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                        {leftEra.releaseType}
                        {leftEra.releaseYear ? ` · ${leftEra.releaseYear}` : ''}
                        {leftEra.trackCount ? ` · ${leftEra.trackCount} tracks` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => openPicker('left')}
                        className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-300 hover:text-white border-b border-white/20 hover:border-white/60 pb-0.5 transition cursor-pointer"
                      >
                        {isSinglesMode ? 'Change single' : 'Change era'}
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Swap Control */}
                  <div className="pt-[38%] sm:pt-[42%] flex flex-col items-center justify-center">
                    <button
                      type="button"
                      onClick={handleSwap}
                      disabled={!canSwap}
                      className="w-9 h-9 rounded-full border border-white/[0.12] bg-[#141418] hover:bg-zinc-800 hover:border-white/30 text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer disabled:opacity-30"
                      title="Swap sides"
                      aria-label="Swap compared eras"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Right Era */}
                  <div className="min-w-0 flex flex-col text-right items-end">
                    <button
                      type="button"
                      onClick={() => openPicker('right')}
                      className="group relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-900 border border-white/[0.1] hover:border-white/30 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      aria-label={`Change second era (${rightEra.title})`}
                    >
                      {rightEra.coverUrl ? (
                        <img
                          src={rightEra.coverUrl}
                          alt={rightEra.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-zinc-700">
                          {getInitials(rightEra.title)}
                        </div>
                      )}
                      {scoreSummary.rightWins > scoreSummary.leftWins && (
                        <div className="absolute inset-x-0 bottom-0 h-1 bg-amber-400" />
                      )}
                    </button>

                    <div className="mt-3 min-w-0 w-full">
                      <h2 className="text-[15px] sm:text-[17px] font-bold text-white tracking-[-0.015em] leading-snug truncate">
                        {rightEra.title}
                      </h2>
                      <div className="flex items-center justify-end gap-1.5 mt-0.5 min-w-0">
                        <span className="text-xs font-medium text-zinc-300 truncate">
                          {rightEra.ownerName}
                        </span>
                        {isChallengeMode && rightEra.ownerAvatarUrl && (
                          <img
                            src={rightEra.ownerAvatarUrl}
                            alt={rightEra.ownerName}
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full object-cover shrink-0"
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                        {rightEra.releaseType}
                        {rightEra.releaseYear ? ` · ${rightEra.releaseYear}` : ''}
                        {rightEra.trackCount ? ` · ${rightEra.trackCount} tracks` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => openPicker('right')}
                        className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-300 hover:text-white border-b border-white/20 hover:border-white/60 pb-0.5 transition cursor-pointer"
                      >
                        {isSinglesMode ? 'Change single' : 'Change era'}
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Category Tally Summary */}
              <section className="px-4 py-4 border-y border-white/[0.08] bg-[#0d0d11]">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className={`text-2xl sm:text-3xl font-black tabular-nums tracking-tight ${
                        scoreSummary.leftWins > scoreSummary.rightWins
                          ? 'text-emerald-400'
                          : 'text-white'
                      }`}
                    >
                      {scoreSummary.leftWins}
                    </span>
                    <span className="text-[11px] text-zinc-500">wins</span>
                  </div>

                  <div className="text-center min-w-0">
                    <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-zinc-400 truncate">
                      {scoreSummary.leftWins === scoreSummary.rightWins
                        ? 'Dead Heat'
                        : scoreSummary.leftWins > scoreSummary.rightWins
                        ? `${leftEra.title} leads`
                        : `${rightEra.title} leads`}
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                      {scoreSummary.counted} categories
                      {scoreSummary.ties > 0 ? ` · ${scoreSummary.ties} tied` : ''}
                    </p>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[11px] text-zinc-500">wins</span>
                    <span
                      className={`text-2xl sm:text-3xl font-black tabular-nums tracking-tight ${
                        scoreSummary.rightWins > scoreSummary.leftWins
                          ? 'text-amber-400'
                          : 'text-white'
                      }`}
                    >
                      {scoreSummary.rightWins}
                    </span>
                  </div>
                </div>

                <div className="mt-3 h-1.5 w-full rounded-full overflow-hidden bg-zinc-800/80 flex">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: `${scoreSummary.leadPct}%` }}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${100 - scoreSummary.leadPct}%` }}
                  />
                </div>
              </section>

              {/* Stat-by-Stat Comparison Ledger */}
              <section className="px-4 pt-2 divide-y divide-white/[0.07]">
                {metricRows.map((row) => (
                  <div key={row.id} className="py-4">
                    <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-3">
                      {/* Left Value */}
                      <div className="min-w-0">
                        <p
                          className={`text-[18px] sm:text-[21px] font-bold tabular-nums tracking-tight leading-none ${
                            row.winner === 'left'
                              ? 'text-emerald-400'
                              : row.winner === 'tie'
                              ? 'text-white'
                              : 'text-zinc-400'
                          }`}
                        >
                          {row.leftDisplay}
                        </p>
                        {row.leftSub && (
                          <p className="text-[10px] text-zinc-500 mt-1 tabular-nums truncate">
                            {row.leftSub}
                          </p>
                        )}
                      </div>

                      {/* Center Metric Label */}
                      <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-zinc-400 text-center whitespace-nowrap">
                        {row.label}
                      </p>

                      {/* Right Value */}
                      <div className="min-w-0 text-right">
                        <p
                          className={`text-[18px] sm:text-[21px] font-bold tabular-nums tracking-tight leading-none ${
                            row.winner === 'right'
                              ? 'text-amber-400'
                              : row.winner === 'tie'
                              ? 'text-white'
                              : 'text-zinc-400'
                          }`}
                        >
                          {row.rightDisplay}
                        </p>
                        {row.rightSub && (
                          <p className="text-[10px] text-zinc-500 mt-1 tabular-nums truncate">
                            {row.rightSub}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Dual-Side Proportion Bar */}
                    <div className="mt-2.5 h-[3px] w-full rounded-full overflow-hidden bg-zinc-800/80 flex">
                      <div
                        className={`h-full transition-all duration-300 ${
                          row.winner === 'left'
                            ? 'bg-emerald-400'
                            : row.winner === 'tie'
                            ? 'bg-zinc-400'
                            : 'bg-zinc-700'
                        }`}
                        style={{ width: `${row.leftPct}%` }}
                      />
                      <div
                        className={`h-full transition-all duration-300 ${
                          row.winner === 'right'
                            ? 'bg-amber-400'
                            : row.winner === 'tie'
                            ? 'bg-zinc-400'
                            : 'bg-zinc-700'
                        }`}
                        style={{ width: `${100 - row.leftPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </section>

              {/* Era History & Highlights */}
              <section className="mt-4 px-4 pt-6 border-t border-white/[0.08]">
                <h3 className="text-[11px] uppercase tracking-[0.14em] font-semibold text-zinc-400 mb-4">
                  {isSinglesMode ? 'Single History & Awards' : 'Era History & Highlights'}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {[
                    { era: leftEra, accent: 'text-emerald-400' },
                    { era: rightEra, accent: 'text-amber-400' },
                  ].map(({ era, accent }) => (
                    <div key={era.key} className="space-y-3 min-w-0">
                      <div className="border-b border-white/[0.08] pb-2">
                        <p className={`text-xs font-semibold truncate ${accent}`}>{era.title}</p>
                        <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                          {era.releaseDateLabel} · {era.ownerName}
                        </p>
                      </div>

                      <dl className="space-y-2.5 text-xs">
                        {!isSinglesMode && era.topTrackTitle && (
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-zinc-500 shrink-0">Biggest Track</dt>
                            <dd className="text-right text-zinc-200 font-medium min-w-0">
                              <span className="block truncate">{era.topTrackTitle}</span>
                              <span className="text-[10px] text-zinc-500 tabular-nums">
                                {formatCompact(era.topTrackStreams)} streams
                                {era.topTrackPeak && era.topTrackPeak > 0
                                  ? ` · Peak #${era.topTrackPeak}`
                                  : ''}
                              </span>
                            </dd>
                          </div>
                        )}

                        {!isSinglesMode ? (
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-zinc-500">Billboard 200</dt>
                            <dd className="text-zinc-200 font-medium tabular-nums">
                              {era.bb200Peak && era.bb200Peak > 0
                                ? `Peak #${era.bb200Peak}${era.bb200Weeks ? ` · ${era.bb200Weeks} wks` : ''}`
                                : era.bb200Peak === 0
                                ? 'Did not chart'
                                : '—'}
                            </dd>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-zinc-500">Hot 100 Run</dt>
                            <dd className="text-zinc-200 font-medium tabular-nums">
                              {era.hot100Peak && era.hot100Peak > 0
                                ? `Peak #${era.hot100Peak}${era.hot100Weeks ? ` · ${era.hot100Weeks} wks` : ''}`
                                : era.hot100Peak === 0
                                ? 'Did not chart'
                                : '—'}
                            </dd>
                          </div>
                        )}

                        {!isSinglesMode && (
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-zinc-500">Hot 100 Songs</dt>
                            <dd className="text-zinc-200 font-medium tabular-nums">
                              {era.hot100Entries !== null
                                ? `${era.hot100Entries} ${era.hot100Entries === 1 ? 'entry' : 'entries'}`
                                : '—'}
                              {era.hot100Weeks && era.hot100Weeks > 0
                                ? ` · ${era.hot100Weeks} wks`
                                : ''}
                            </dd>
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-zinc-500 shrink-0 flex items-center gap-1">
                            <Trophy className="w-3 h-3 text-amber-400" />
                            All Awards
                          </dt>
                          <dd className="text-right text-zinc-200 font-medium tabular-nums min-w-0">
                            {era.awardWins !== null ? (
                              <>
                                <span>
                                  {era.awardWins} {era.awardWins === 1 ? 'win' : 'wins'}
                                </span>
                                {era.awardNoms !== null && (
                                  <span className="text-zinc-500">
                                    {' '}
                                    / {era.awardNoms} {era.awardNoms === 1 ? 'nom' : 'noms'}
                                  </span>
                                )}
                              </>
                            ) : (
                              '—'
                            )}
                          </dd>
                        </div>
                      </dl>

                      {/* Per-Show Breakdown (visible for both local & synced Challenge players) */}
                      {era.awardBreakdown && era.awardBreakdown.length > 0 && (
                        <div className="pt-2.5 space-y-1.5 border-t border-white/[0.06]">
                          <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-zinc-500">
                            By Award Show
                          </p>
                          {era.awardBreakdown.map((b) => (
                            <div
                              key={b.show}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="text-zinc-300">{b.show}</span>
                              <span className="tabular-nums text-zinc-400">
                                <span className={b.wins > 0 ? 'text-amber-400 font-semibold' : ''}>
                                  {b.wins} {b.wins === 1 ? 'win' : 'wins'}
                                </span>
                                <span className="text-zinc-600"> / </span>
                                {b.noms} {b.noms === 1 ? 'nom' : 'noms'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Complete Nomination & Win History (every award for local era) */}
                      {era.allAwards && era.allAwards.length > 0 ? (
                        <div className="pt-2.5 space-y-2 border-t border-white/[0.06]">
                          <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-zinc-500">
                            All Nominations &amp; Wins ({era.allAwards.length})
                          </p>
                          <div className="space-y-1.5">
                            {era.allAwards.map((award) => (
                              <div
                                key={award.id}
                                className="flex items-start justify-between gap-2 text-[11px] leading-snug"
                              >
                                <div className="min-w-0">
                                  <p className="text-zinc-200 truncate">
                                    {award.show} · {award.category}
                                  </p>
                                  <p className="text-[10px] text-zinc-500 truncate">
                                    {award.title}
                                    {award.year ? ` · ${award.year}` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`font-semibold shrink-0 pt-0.5 ${
                                    award.isWinner ? 'text-amber-400' : 'text-zinc-500'
                                  }`}
                                >
                                  {award.isWinner ? 'Won' : 'Nom'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        era.awardWins === 0 &&
                        era.awardNoms === 0 && (
                          <p className="pt-2 text-[11px] text-zinc-600 border-t border-white/[0.06]">
                            No award nominations yet.
                          </p>
                        )
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : null}
        </main>

        {/* Era Selection Modal */}
        {pickerSide && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPickerSide(null)}
          >
            <div
              className="w-full max-w-[480px] max-h-[82vh] bg-[#111115] border-t sm:border border-white/[0.1] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.08] shrink-0">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    {pickerSide === 'left'
                      ? isSinglesMode
                        ? 'Select first single'
                        : 'Select first era'
                      : isSinglesMode
                      ? 'Select second single'
                      : 'Select second era'}
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {isChallengeMode && playersWithEras.length >= 2
                      ? `Choose a released ${isSinglesMode ? 'single' : 'album'} from another player`
                      : `Choose a released ${isSinglesMode ? 'single' : 'album'} from your discography`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerSide(null)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                  aria-label="Close picker"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Player Switcher (Challenge Mode with 2+ players) */}
              {isChallengeMode && pickerPlayerOptions.length > 1 && (
                <div className="flex items-center gap-4 px-4 border-b border-white/[0.08] overflow-x-auto custom-scroll shrink-0">
                  {pickerPlayerOptions.map((g) => {
                    const isActive = activePickerGroup?.uid === g.uid;
                    return (
                      <button
                        key={g.uid}
                        type="button"
                        onClick={() => setPickerPlayerUid(g.uid)}
                        className={`py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition cursor-pointer shrink-0 ${
                          isActive
                            ? 'border-white text-white'
                            : 'border-transparent text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Released Albums List */}
              <div className="flex-1 overflow-y-auto custom-scroll divide-y divide-white/[0.06]">
                {(activePickerGroup?.eras || []).map((entry) => {
                  const isCurrent =
                    (pickerSide === 'left' && entry.key === leftKey) ||
                    (pickerSide === 'right' && entry.key === rightKey);
                  const isDisabled = entry.key === oppositeKey;

                  return (
                    <button
                      key={entry.key}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handlePickEra(entry)}
                      className={`w-full px-4 py-3 flex items-center gap-3.5 text-left transition cursor-pointer ${
                        isDisabled
                          ? 'opacity-35 cursor-not-allowed'
                          : isCurrent
                          ? 'bg-white/[0.06]'
                          : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-zinc-800 border border-white/[0.08] shrink-0">
                        {entry.coverUrl ? (
                          <img
                            src={entry.coverUrl}
                            alt={entry.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-bold text-zinc-600">
                            {getInitials(entry.title)}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-semibold text-white truncate">
                          {entry.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {entry.releaseType}
                          {entry.releaseYear ? ` · ${entry.releaseYear}` : ''}
                          {entry.trackCount ? ` · ${entry.trackCount} tracks` : ''}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[12px] font-bold text-zinc-200 tabular-nums">
                          {formatCompact(entry.streams)}
                        </p>
                        <p className="text-[10px] text-zinc-500 tabular-nums">
                          {isSinglesMode
                            ? entry.hot100Peak && entry.hot100Peak > 0
                              ? `Hot 100 #${entry.hot100Peak}`
                              : 'streams'
                            : entry.bb200Peak && entry.bb200Peak > 0
                            ? `BB200 #${entry.bb200Peak}`
                            : 'streams'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EraVsEraApp;
