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
import { ArtistProfile, ChallengeNewsItem, ChallengePlayerSnapshot, ChallengeServerInfo } from '../../types';
import {
  buildSyncableChallengePlayerSnapshot,
  createPlaceholderPlayerSnapshot,
  getSnapshotFingerprint,
  isValidChallengeCode,
} from '../utils/challengeStats';
import { detectChallengeNewsEvents } from '../utils/challengeNews';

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

// Track last successfully synced snapshot fingerprint per server+user to suppress redundant writes
const lastSyncedFingerprint = new Map<string, string>();
const prevSnapshotCache = new Map<string, ChallengePlayerSnapshot>();
const knownNewsIdsCache = new Map<string, Set<string>>();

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
  nextSelf: ChallengePlayerSnapshot
): Promise<void> {
  if (!db) return;
  try {
    const playersQuery = query(
      collection(db, 'challengeServers', serverCode, 'players'),
      where('serverCode', '==', serverCode),
      limit(100)
    );
    const playersSnap = await getDocs(playersQuery);
    const otherPlayers: ChallengePlayerSnapshot[] = [];
    playersSnap.forEach((docSnap) => {
      const data = docSnap.data() as ChallengePlayerSnapshot;
      if (data && data.uid && data.uid !== userId) {
        otherPlayers.push(data);
      }
    });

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
        lastSyncedFingerprint.delete(`${candidateCode}_${user.uid}`);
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
    lastSyncedFingerprint.delete(`${code}_${user.uid}`);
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
  const fingerprint = getSnapshotFingerprint(snapshot);

  if (!options?.force && lastSyncedFingerprint.get(cacheKey) === fingerprint) {
    return false;
  }

  const prevSelf = prevSnapshotCache.get(cacheKey) || null;
  const playerRef = doc(db, 'challengeServers', code, 'players', userId);
  try {
    await setDoc(playerRef, snapshot);
    lastSyncedFingerprint.set(cacheKey, fingerprint);
    prevSnapshotCache.set(cacheKey, snapshot);
    // Fire news evaluation asynchronously after successful write so UI stays snappy
    evaluateAndPublishNews(code, userId, prevSelf, snapshot).catch(() => {});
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
    lastSyncedFingerprint.delete(`${code}_${userId}`);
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
  try {
    const snap = await getDoc(doc(db, 'challengeServers', code));
    if (!snap.exists()) return null;
    return snap.data() as { serverName?: string; hostUid?: string };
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
