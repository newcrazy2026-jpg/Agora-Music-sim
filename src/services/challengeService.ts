import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, auth } from './firebaseService';
import {
  ArtistProfile,
  ChallengeNewsItem,
  ChallengePlayerSnapshot,
  ChallengeServerInfo,
  ChallengeTweet,
} from '../../types';
import {
  buildSyncableChallengePlayerSnapshot,
  compressDataUriToThumbnail,
  createPlaceholderPlayerSnapshot,
  getSafeSyncImageUrl,
  getSnapshotFingerprint,
  isValidChallengeCode,
} from '../utils/challengeStats';
import { detectChallengeNewsEvents } from '../utils/challengeNews';
import {
  buildDailyTop9ChartTweets,
  buildDebutDayTweet,
  buildOvertakeTweets,
  detectLatestDebutCandidate,
  getTodayUtcDayKey,
} from '../utils/challengeTweets';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider: any) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function randomFourDigitCode(): string {
  // 1000..9999 inclusive — matches firestore.rules ^[1-9][0-9]{3}$
  return String(1000 + Math.floor(Math.random() * 9000));
}

// Track last successfully synced snapshot hash per server+user to suppress redundant writes
const lastSyncedFingerprint = new Map<string, string>();
const lastSyncAtMs = new Map<string, number>();
const lastNewsCheckAtMs = new Map<string, number>();
const prevSnapshotCache = new Map<string, ChallengePlayerSnapshot>();
const knownNewsIdsCache = new Map<string, Set<string>>();
const cachedServerPlayers = new Map<string, { list: ChallengePlayerSnapshot[]; fetchedAtMs: number }>();
const serverMetaCache = new Map<string, { serverName?: string; hostUid?: string }>();
const deletedExpiredTweetIds = new Set<string>();

const MIN_SYNC_INTERVAL_MS = 12_000;
const MIN_NEWS_CHECK_INTERVAL_MS = 45_000;
const PLAYERS_CACHE_TTL_MS = 120_000;

function readLs(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLs(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {}
}

function removeLs(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {}
}

function fnvHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${input.length}:${(h >>> 0).toString(36)}`;
}

function getStoredSyncHash(cacheKey: string): string | undefined {
  const mem = lastSyncedFingerprint.get(cacheKey);
  if (mem) return mem;
  const stored = readLs(`agora_ch_fp_${cacheKey}`);
  if (stored) {
    lastSyncedFingerprint.set(cacheKey, stored);
    return stored;
  }
  return undefined;
}

function setStoredSyncHash(cacheKey: string, hash: string): void {
  lastSyncedFingerprint.set(cacheKey, hash);
  writeLs(`agora_ch_fp_${cacheKey}`, hash);
}

function clearStoredSyncHash(cacheKey: string): void {
  lastSyncedFingerprint.delete(cacheKey);
  lastSyncAtMs.delete(cacheKey);
  removeLs(`agora_ch_fp_${cacheKey}`);
}

function getKnownNewsSet(serverCode: string): Set<string> {
  let set = knownNewsIdsCache.get(serverCode);
  if (!set) {
    set = new Set<string>();
    knownNewsIdsCache.set(serverCode, set);
  }
  return set;
}

function getLocalStorageReadKey(serverCode: string): string {
  return `agora_wire_last_read_${serverCode}`;
}

export function getNewsLastReadMs(serverCode: string): number {
  if (typeof window === 'undefined' || !serverCode) return 0;
  try {
    const raw = window.localStorage.getItem(getLocalStorageReadKey(serverCode));
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function markNewsRead(serverCode: string, timestampMs?: number): void {
  if (typeof window === 'undefined' || !serverCode) return;
  try {
    const val = Math.max(timestampMs || Date.now(), getNewsLastReadMs(serverCode));
    window.localStorage.setItem(getLocalStorageReadKey(serverCode), String(val));
  } catch {}
}

/**
 * Checks whether the synced snapshot crossed any high-signal milestone, chart debut,
 * or #1 overtake vs. other players in the server, and publishes immutable deduplicated docs.
 */
async function evaluateAndPublishNews(
  serverCode: string,
  userId: string,
  prevSelf: ChallengePlayerSnapshot | null,
  nextSelf: ChallengePlayerSnapshot,
  force?: boolean
): Promise<void> {
  if (!db) return;
  const now = Date.now();
  const lastCheck = lastNewsCheckAtMs.get(serverCode) || 0;
  if (!force && now - lastCheck < MIN_NEWS_CHECK_INTERVAL_MS) return;
  lastNewsCheckAtMs.set(serverCode, now);

  try {
    let otherPlayers: ChallengePlayerSnapshot[] = [];
    const cached = cachedServerPlayers.get(serverCode);
    if (cached && now - cached.fetchedAtMs < PLAYERS_CACHE_TTL_MS && cached.list.length > 0) {
      otherPlayers = cached.list.filter((p) => p && p.uid && p.uid !== userId);
    } else {
      const playersQuery = query(
        collection(db, 'challengeServers', serverCode, 'players'),
        where('serverCode', '==', serverCode),
        limit(100)
      );
      const playersSnap = await getDocs(playersQuery);
      const fullList: ChallengePlayerSnapshot[] = [];
      playersSnap.forEach((docSnap) => {
        const data = docSnap.data() as ChallengePlayerSnapshot;
        if (data && data.uid) {
          fullList.push(data);
          if (data.uid !== userId) {
            otherPlayers.push(data);
          }
        }
      });
      cachedServerPlayers.set(serverCode, { list: fullList, fetchedAtMs: now });
    }

    const knownIds = getKnownNewsSet(serverCode);
    const events = detectChallengeNewsEvents({
      serverCode,
      nextSelf,
      prevSelf,
      otherPlayers,
      existingIds: knownIds,
    });

    if (events.length === 0) return;

    for (const item of events) {
      const newsRef = doc(db, 'challengeServers', serverCode, 'news', item.id);
      try {
        const existing = await getDoc(newsRef);
        if (existing.exists()) {
          knownIds.add(item.id);
          continue;
        }
        await setDoc(newsRef, item);
        knownIds.add(item.id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
          knownIds.add(item.id); // avoid hammering immutable doc errors
        } else {
          console.warn('News publish skipped:', err);
        }
      }
    }
  } catch (err) {
    console.warn('Challenge news evaluation skipped:', err);
  }
}

/**
 * Creates a brand-new Challenge Mode server with a guaranteed unique unused 4-digit code.
 * Atomically writes both the server doc and the host's player entry inside one transaction.
 */
export async function createChallengeServer(
  user: FirebaseUser,
  rawServerName?: string
): Promise<ChallengeServerInfo> {
  if (!db) {
    throw new Error('Online Challenge Mode is unavailable right now. Check your internet connection.');
  }
  const serverName = (rawServerName || '').trim().slice(0, 60) || `${user.displayName || 'Artist'}'s Server`;
  const maxAttempts = 20;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidateCode = randomFourDigitCode();
    const serverRef = doc(db, 'challengeServers', candidateCode);
    const playerRef = doc(db, 'challengeServers', candidateCode, 'players', user.uid);

    try {
      const created = await runTransaction(db, async (tx) => {
        const existingServer = await tx.get(serverRef);
        if (existingServer.exists()) {
          return false;
        }
        const nowIso = new Date().toISOString();
        tx.set(serverRef, {
          code: candidateCode,
          hostUid: user.uid,
          serverName,
          createdAt: nowIso,
        });
        tx.set(
          playerRef,
          createPlaceholderPlayerSnapshot(candidateCode, user.uid, user.displayName, user.photoURL)
        );
        return true;
      });

      if (created) {
        clearStoredSyncHash(`${candidateCode}_${user.uid}`);
        return {
          code: candidateCode,
          role: 'host',
          serverName,
          joinedAt: new Date().toISOString(),
        };
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        handleFirestoreError(error, OperationType.CREATE, `challengeServers/${candidateCode}`);
      }
      throw error;
    }
  }

  throw new Error('Could not generate a unique 4-digit server code. Please try again.');
}

/**
 * Joins an existing Challenge Mode server by its 4-digit code.
 * Ensures the caller's player doc exists so Firestore security rules authorize reading the server leaderboard.
 */
export async function joinChallengeServer(
  user: FirebaseUser,
  rawCode: string
): Promise<ChallengeServerInfo> {
  if (!db) {
    throw new Error('Online Challenge Mode is unavailable right now. Check your internet connection.');
  }
  const code = rawCode.trim();
  if (!isValidChallengeCode(code)) {
    throw new Error('Enter a valid 4-digit server code (1000–9999).');
  }

  const serverRef = doc(db, 'challengeServers', code);
  let serverSnap;
  try {
    serverSnap = await getDoc(serverRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `challengeServers/${code}`);
  }

  if (!serverSnap.exists()) {
    throw new Error(`No Challenge server found with code #${code}. Double-check the code and try again.`);
  }

  const serverData = serverSnap.data() as { serverName?: string; hostUid?: string };
  const playerRef = doc(db, 'challengeServers', code, 'players', user.uid);

  try {
    const existingPlayer = await getDoc(playerRef);
    if (!existingPlayer.exists()) {
      await setDoc(
        playerRef,
        createPlaceholderPlayerSnapshot(code, user.uid, user.displayName, user.photoURL)
      );
    }
    clearStoredSyncHash(`${code}_${user.uid}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `challengeServers/${code}/players/${user.uid}`);
  }

  return {
    code,
    role: serverData.hostUid === user.uid ? 'host' : 'member',
    serverName: serverData.serverName || `Server #${code}`,
    joinedAt: new Date().toISOString(),
  };
}

/**
 * Automatically pushes compact live stats for a Challenge Mode artist.
 * Skips redundant no-op writes when nothing relevant changed since the last sync.
 */
export async function syncChallengePlayerStats(
  userId: string,
  artist: ArtistProfile,
  options?: { force?: boolean }
): Promise<boolean> {
  if (!db || !userId || !artist?.challengeServer?.code) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  const code = artist.challengeServer.code.trim();
  if (!isValidChallengeCode(code)) return false;

  const snapshot = await buildSyncableChallengePlayerSnapshot(artist, code, userId);
  const cacheKey = `${code}_${userId}`;
  const fingerprint = fnvHash(getSnapshotFingerprint(snapshot));

  if (!options?.force && getStoredSyncHash(cacheKey) === fingerprint) {
    return false;
  }

  const now = Date.now();
  const prevSyncAt = lastSyncAtMs.get(cacheKey) || 0;
  if (!options?.force && now - prevSyncAt < MIN_SYNC_INTERVAL_MS) {
    return false;
  }

  const prevSelf = prevSnapshotCache.get(cacheKey) || null;
  const playerRef = doc(db, 'challengeServers', code, 'players', userId);
  try {
    await setDoc(playerRef, snapshot);
    setStoredSyncHash(cacheKey, fingerprint);
    lastSyncAtMs.set(cacheKey, now);
    prevSnapshotCache.set(cacheKey, snapshot);
    // Update cached server roster in place so news evaluation avoids an extra getDocs read
    const cached = cachedServerPlayers.get(code);
    if (cached) {
      let replaced = false;
      const updated = cached.list.map((p) => {
        if (p.uid === userId) {
          replaced = true;
          return snapshot;
        }
        return p;
      });
      if (!replaced) updated.push(snapshot);
      cachedServerPlayers.set(code, { list: updated, fetchedAtMs: cached.fetchedAtMs });
    }
    // Fire news & instant Twitter 2.0 debut/overtake evaluation asynchronously after successful write
    evaluateAndPublishNews(code, userId, prevSelf, snapshot, options?.force).catch(() => {});
    publishDebutAndOvertakeTweets(code, userId, artist, prevSelf, snapshot).catch(() => {});
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      handleFirestoreError(error, OperationType.WRITE, `challengeServers/${code}/players/${userId}`);
    }
    console.warn('Challenge stats sync skipped:', error);
    return false;
  }
}

/**
 * Removes a player's leaderboard entry when they delete their Challenge Mode career slot.
 */
export async function removeChallengePlayer(userId: string, serverCode: string): Promise<void> {
  if (!db || !userId || !isValidChallengeCode(serverCode)) return;
  const code = serverCode.trim();
  const playerRef = doc(db, 'challengeServers', code, 'players', userId);
  try {
    await deleteDoc(playerRef);
    clearStoredSyncHash(`${code}_${userId}`);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      handleFirestoreError(error, OperationType.DELETE, `challengeServers/${code}/players/${userId}`);
    }
    console.warn('Failed to remove player from Challenge server:', error);
  }
}

/**
 * Subscribes to live leaderboard updates for a Challenge Mode server.
 * Only attach while the Stats screen is mounted, and always clean up on unmount.
 */
export function subscribeToChallengeServer(
  serverCode: string,
  onPlayers: (players: ChallengePlayerSnapshot[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !isValidChallengeCode(serverCode)) {
    onPlayers([]);
    return () => {};
  }
  const code = serverCode.trim();
  const path = `challengeServers/${code}/players`;
  const playersQuery = query(
    collection(db, 'challengeServers', code, 'players'),
    where('serverCode', '==', code),
    limit(100)
  );

  return onSnapshot(
    playersQuery,
    (snapshot) => {
      const list: ChallengePlayerSnapshot[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ChallengePlayerSnapshot;
        if (data && data.uid) {
          list.push(data);
        }
      });
      cachedServerPlayers.set(code, { list, fetchedAtMs: Date.now() });
      onPlayers(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrappedErr) {
        if (onError && wrappedErr instanceof Error) {
          onError(wrappedErr);
        }
      }
    }
  );
}

/**
 * One-time manual refresh of all players inside a Challenge Mode server.
 */
export async function fetchChallengeServerPlayersOnce(
  serverCode: string
): Promise<ChallengePlayerSnapshot[]> {
  if (!db || !isValidChallengeCode(serverCode)) return [];
  const code = serverCode.trim();
  const path = `challengeServers/${code}/players`;
  try {
    const playersQuery = query(
      collection(db, 'challengeServers', code, 'players'),
      where('serverCode', '==', code),
      limit(100)
    );
    const snapshot = await getDocs(playersQuery);
    const list: ChallengePlayerSnapshot[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ChallengePlayerSnapshot;
      if (data && data.uid) list.push(data);
    });
    cachedServerPlayers.set(code, { list, fetchedAtMs: Date.now() });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Reads metadata (server name) for a specific Challenge server code.
 */
export async function fetchChallengeServerMeta(
  serverCode: string
): Promise<{ serverName?: string; hostUid?: string } | null> {
  if (!db || !isValidChallengeCode(serverCode)) return null;
  const code = serverCode.trim();
  const cached = serverMetaCache.get(code);
  if (cached) return cached;
  const lsRaw = readLs(`agora_ch_meta_${code}`);
  if (lsRaw) {
    try {
      const parsed = JSON.parse(lsRaw) as { serverName?: string; hostUid?: string };
      if (parsed && typeof parsed === 'object') {
        serverMetaCache.set(code, parsed);
        return parsed;
      }
    } catch {}
  }
  try {
    const snap = await getDoc(doc(db, 'challengeServers', code));
    if (!snap.exists()) return null;
    const data = snap.data() as { serverName?: string; hostUid?: string };
    serverMetaCache.set(code, data);
    writeLs(`agora_ch_meta_${code}`, JSON.stringify(data));
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `challengeServers/${code}`);
  }
}

/**
 * Subscribes to live Server Wire breaking news items for a Challenge server.
 * Uses only single-field equality filter (no composite index required) and sorts newest-first client-side.
 */
export function subscribeToChallengeNews(
  serverCode: string,
  onNews: (items: ChallengeNewsItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !isValidChallengeCode(serverCode)) {
    onNews([]);
    return () => {};
  }
  const code = serverCode.trim();
  const path = `challengeServers/${code}/news`;
  const newsQuery = query(
    collection(db, 'challengeServers', code, 'news'),
    where('serverCode', '==', code),
    limit(60)
  );

  return onSnapshot(
    newsQuery,
    (snapshot) => {
      const known = getKnownNewsSet(code);
      const list: ChallengeNewsItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ChallengeNewsItem;
        if (data && data.id) {
          known.add(data.id);
          list.push(data);
        }
      });
      list.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
      onNews(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrappedErr) {
        if (onError && wrappedErr instanceof Error) {
          onError(wrappedErr);
        }
      }
    }
  );
}

/**
 * One-time manual refresh of Server Wire headlines.
 */
export async function fetchChallengeNewsOnce(
  serverCode: string
): Promise<ChallengeNewsItem[]> {
  if (!db || !isValidChallengeCode(serverCode)) return [];
  const code = serverCode.trim();
  const path = `challengeServers/${code}/news`;
  try {
    const newsQuery = query(
      collection(db, 'challengeServers', code, 'news'),
      where('serverCode', '==', code),
      limit(60)
    );
    const snapshot = await getDocs(newsQuery);
    const known = getKnownNewsSet(code);
    const list: ChallengeNewsItem[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ChallengeNewsItem;
      if (data && data.id) {
        known.add(data.id);
        list.push(data);
      }
    });
    list.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ============================================================================
// Twitter 2.0 (Challenge Mode shared player feed + daily Top 9 Chart Data)
// ============================================================================

const knownPublishedTweetIds = new Map<string, Set<string>>();

function getKnownTweetSet(cacheKey: string): Set<string> {
  let set = knownPublishedTweetIds.get(cacheKey);
  if (set) return set;
  set = new Set<string>();
  const raw = readLs(`agora_ch_twids_${cacheKey}`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((id) => {
          if (typeof id === 'string') set!.add(id);
        });
      }
    } catch {}
  }
  knownPublishedTweetIds.set(cacheKey, set);
  return set;
}

function recordKnownTweetId(cacheKey: string, tweetId: string): void {
  const set = getKnownTweetSet(cacheKey);
  set.add(tweetId);
  const arr = Array.from(set).slice(-60);
  writeLs(`agora_ch_twids_${cacheKey}`, JSON.stringify(arr));
}

function shortTweetHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Publishes instant Debut Day Update (with both artist profile pic and song/album cover)
 * and Breaking Overtake tweets for Twitter 2.0 when a player drops music or takes #1.
 */
async function publishDebutAndOvertakeTweets(
  serverCode: string,
  userId: string,
  artist: ArtistProfile,
  prevSelf: ChallengePlayerSnapshot | null,
  nextSelf: ChallengePlayerSnapshot
): Promise<void> {
  if (!db || !userId || !isValidChallengeCode(serverCode)) return;
  const code = serverCode.trim();
  const todayKey = getTodayUtcDayKey();
  const dailyKey = `${code}_${todayKey}`;
  const knownDaily = getKnownTweetSet(dailyKey);
  const knownDebut = getKnownTweetSet(`debut_${code}`);

  const cached = cachedServerPlayers.get(code);
  const allPlayers =
    cached && cached.list.length > 0
      ? cached.list
      : [nextSelf];
  const otherPlayers = allPlayers.filter((p) => p && p.uid && p.uid !== userId);

  const toPublish: ChallengeTweet[] = [];

  // 1) Debut Day Update (single or album dropped today / within 1 career day)
  try {
    const candidate = detectLatestDebutCandidate(artist);
    if (candidate) {
      const debutKey = `${userId}_${candidate.idKey}`;
      if (!knownDebut.has(debutKey)) {
        const compressedCover = candidate.coverRaw
          ? await compressDataUriToThumbnail(candidate.coverRaw, 'square')
          : null;
        const safeCover = getSafeSyncImageUrl(compressedCover);
        const debutTweet = buildDebutDayTweet({
          serverCode: code,
          authorUid: userId,
          artistName: nextSelf.artistName,
          artistAvatarUrl: nextSelf.avatarUrl || null,
          candidate,
          coverUrl: safeCover,
          allPlayers,
          dayKey: todayKey,
        });
        if (!knownDaily.has(debutTweet.id)) {
          toPublish.push(debutTweet);
        }
      }
    }
  } catch {}

  // 2) Overtake Breaking News
  try {
    const overtakes = buildOvertakeTweets({
      serverCode: code,
      prevSelf,
      nextSelf,
      otherPlayers,
      dayKey: todayKey,
    });
    for (const ov of overtakes) {
      if (!knownDaily.has(ov.id)) toPublish.push(ov);
    }
  } catch {}

  for (const tweet of toPublish) {
    const tweetRef = doc(db, 'challengeServers', code, 'tweets', tweet.id);
    try {
      const check = await getDoc(tweetRef);
      if (check.exists()) {
        recordKnownTweetId(dailyKey, tweet.id);
        if (tweet.kind === 'debut') {
          const candidate = detectLatestDebutCandidate(artist);
          if (candidate) recordKnownTweetId(`debut_${code}`, `${userId}_${candidate.idKey}`);
        }
        continue;
      }
      await setDoc(tweetRef, tweet);
      recordKnownTweetId(dailyKey, tweet.id);
      if (tweet.kind === 'debut') {
        const candidate = detectLatestDebutCandidate(artist);
        if (candidate) recordKnownTweetId(`debut_${code}`, `${userId}_${candidate.idKey}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        recordKnownTweetId(dailyKey, tweet.id);
      }
    }
  }
}

/**
 * Subscribes to live Twitter 2.0 posts for a Challenge Mode server.
 * Only today's (UTC dayKey) tweets are displayed on the timeline; older ones are dropped the next day.
 */
export function subscribeToChallengeTweets(
  serverCode: string,
  onTweets: (tweets: ChallengeTweet[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !isValidChallengeCode(serverCode)) {
    onTweets([]);
    return () => {};
  }
  const code = serverCode.trim();
  const path = `challengeServers/${code}/tweets`;
  const tweetsQuery = query(
    collection(db, 'challengeServers', code, 'tweets'),
    where('serverCode', '==', code),
    limit(80)
  );

  return onSnapshot(
    tweetsQuery,
    (snapshot) => {
      const list: ChallengeTweet[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ChallengeTweet;
        if (data && data.id) list.push(data);
      });
      list.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
      onTweets(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrappedErr) {
        if (onError && wrappedErr instanceof Error) {
          onError(wrappedErr);
        }
      }
    }
  );
}

/**
 * One-time manual refresh of Twitter 2.0 posts.
 */
export async function fetchChallengeTweetsOnce(
  serverCode: string
): Promise<ChallengeTweet[]> {
  if (!db || !isValidChallengeCode(serverCode)) return [];
  const code = serverCode.trim();
  const path = `challengeServers/${code}/tweets`;
  try {
    const tweetsQuery = query(
      collection(db, 'challengeServers', code, 'tweets'),
      where('serverCode', '==', code),
      limit(80)
    );
    const snapshot = await getDocs(tweetsQuery);
    const list: ChallengeTweet[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as ChallengeTweet;
      if (data && data.id) list.push(data);
    });
    list.sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Publishes a text-only tweet from the signed-in player into Twitter 2.0.
 */
export async function postChallengePlayerTweet(
  userId: string,
  artist: ArtistProfile,
  rawContent: string
): Promise<ChallengeTweet> {
  if (!db || !userId || !artist?.challengeServer?.code) {
    throw new Error('Twitter 2.0 is only available in Challenge Mode.');
  }
  const code = artist.challengeServer.code.trim();
  if (!isValidChallengeCode(code)) {
    throw new Error('Invalid Challenge Mode server code.');
  }
  const content = rawContent.trim().slice(0, 280);
  if (!content) {
    throw new Error('Write something before posting.');
  }

  const nowMs = Date.now();
  const dayKey = getTodayUtcDayKey(nowMs);
  const rand = Math.random().toString(36).slice(2, 7);
  const id = `tw_${shortTweetHash(userId)}_${nowMs.toString(36)}_${rand}`;

  // Use the player's already-compressed avatar from snapshot builder so it fits Firestore rule caps
  const snap = await buildSyncableChallengePlayerSnapshot(artist, code, userId);
  const rawHandle = (artist.name || 'artist')
    .replace(/^@/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .toLowerCase()
    .slice(0, 60);

  const tweet: ChallengeTweet = {
    id,
    serverCode: code,
    authorUid: userId,
    kind: 'player',
    authorName: (artist.name || 'Artist').trim().slice(0, 80),
    authorHandle: rawHandle || 'artist',
    authorAvatarUrl: snap.avatarUrl || null,
    isVerified: true,
    content,
    collageHeader: null,
    collageItems: null as unknown as undefined,
    dayKey,
    createdAt: new Date(nowMs).toISOString(),
    createdAtMs: nowMs,
  };

  // Strip null optional collageItems key cleanly
  delete (tweet as Partial<ChallengeTweet>).collageItems;
  if (!tweet.collageHeader) delete (tweet as Partial<ChallengeTweet>).collageHeader;

  const tweetRef = doc(db, 'challengeServers', code, 'tweets', id);
  try {
    await setDoc(tweetRef, tweet);
    return tweet;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `challengeServers/${code}/tweets/${id}`);
  }
}

/**
 * Deletes a tweet owned by the signed-in user.
 */
export async function deleteChallengeTweet(
  serverCode: string,
  tweetId: string
): Promise<void> {
  if (!db || !isValidChallengeCode(serverCode) || !tweetId) return;
  const code = serverCode.trim();
  const tweetRef = doc(db, 'challengeServers', code, 'tweets', tweetId);
  try {
    await deleteDoc(tweetRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `challengeServers/${code}/tweets/${tweetId}`);
  }
}

/**
 * Ensures today's two Chart Data Top 9 collage tweets exist for this server:
 *   - top9_total_{dayKey}: "Most streamed songs by {players}"
 *   - top9_daily_{dayKey}: "Most streamed songs today by {players}"
 * Also deletes expired tweets (dayKey < today) authored by this user so Twitter 2.0 resets cleanly each day.
 */
export async function ensureDailyTop9TweetsAndCleanup(params: {
  serverCode: string;
  userId: string;
  serverName: string;
  players: ChallengePlayerSnapshot[];
  existingTweets: ChallengeTweet[];
}): Promise<void> {
  const { serverCode, userId, serverName, players, existingTweets } = params;
  if (!db || !userId || !isValidChallengeCode(serverCode)) return;
  const code = serverCode.trim();
  const todayKey = getTodayUtcDayKey();

  // 1) Clean up yesterday's (or older) tweets authored by this user (once per id per session)
  const expiredMine = existingTweets.filter(
    (t) =>
      t &&
      t.id &&
      t.authorUid === userId &&
      t.dayKey &&
      t.dayKey < todayKey &&
      !deletedExpiredTweetIds.has(t.id)
  );
  for (const oldTweet of expiredMine) {
    deletedExpiredTweetIds.add(oldTweet.id);
    try {
      await deleteDoc(doc(db, 'challengeServers', code, 'tweets', oldTweet.id));
    } catch {
      // Ignore already-deleted or transient failures
    }
  }

  // 2) Publish today's eligible Chart Data tweets (Top 9 songs/daily, Albums, H2H, Movers, Records, Power Ranking)
  const cacheKey = `${code}_${todayKey}`;
  const knownIds = getKnownTweetSet(cacheKey);
  const existingIds = new Set(existingTweets.map((t) => t.id));
  for (const id of existingIds) {
    if (!knownIds.has(id)) recordKnownTweetId(cacheKey, id);
  }

  const candidates = buildDailyTop9ChartTweets({
    serverCode: code,
    serverName,
    authorUid: userId,
    players,
    dayKey: todayKey,
    persistTracking: true,
  });
  if (candidates.length === 0) return;

  for (const tweet of candidates) {
    if (existingIds.has(tweet.id) || knownIds.has(tweet.id)) continue;
    const tweetRef = doc(db, 'challengeServers', code, 'tweets', tweet.id);
    try {
      const check = await getDoc(tweetRef);
      if (check.exists()) {
        recordKnownTweetId(cacheKey, tweet.id);
        continue;
      }
      await setDoc(tweetRef, tweet);
      recordKnownTweetId(cacheKey, tweet.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        recordKnownTweetId(cacheKey, tweet.id);
      }
    }
  }
}
