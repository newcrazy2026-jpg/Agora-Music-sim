const ALIAS_TO_CANONICAL: Record<string, string> = {
  'sexxy red': 'sexyy red',
  'chxrry22': 'chxrry',
  'chappel roan': 'chappell roan',
  'beyonce': 'beyoncé',
  'rosalia': 'rosalía',
};

export function normalizeAiArtistKey(name?: string | null): string {
  const trimmed = String(name || '').trim().toLowerCase();
  if (!trimmed) return '';
  return ALIAS_TO_CANONICAL[trimmed] || trimmed;
}

let activeRemovedSet = new Set<string>();

export function setActiveRemovedAiArtists(names?: string[] | null): void {
  const next = new Set<string>();
  if (Array.isArray(names)) {
    for (const n of names) {
      const k = normalizeAiArtistKey(n);
      if (k) next.add(k);
    }
  }
  activeRemovedSet = next;
}

export function getActiveRemovedAiArtists(): string[] {
  return Array.from(activeRemovedSet);
}

export function isAiArtistRemoved(
  artistName?: string | null,
  explicitRemoved?: string[] | null
): boolean {
  if (!artistName) return false;

  const hasExplicit = Array.isArray(explicitRemoved);
  if (!hasExplicit && activeRemovedSet.size === 0) return false;

  const targetSet = hasExplicit
    ? (() => {
        const s = new Set<string>(activeRemovedSet);
        for (const n of explicitRemoved!) {
          const k = normalizeAiArtistKey(n);
          if (k) s.add(k);
        }
        return s;
      })()
    : activeRemovedSet;

  if (targetSet.size === 0) return false;

  const fullKey = normalizeAiArtistKey(artistName);
  if (targetSet.has(fullKey)) return true;

  // Also catch collaborative credits involving a removed AI artist (e.g., "Artist A feat. Artist B")
  const tokens = String(artistName)
    .split(/\s+(?:feat\.|ft\.|featuring|with|x|&)\s+|,\s*/i)
    .map((t) => normalizeAiArtistKey(t))
    .filter(Boolean);

  if (tokens.length > 1) {
    return tokens.some((t) => targetSet.has(t));
  }

  return false;
}
