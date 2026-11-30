import type { SavedQuery } from '../types';

export const SAVED_QUERIES_STORAGE_KEY = 'dorkhunter:saved-queries:v1';

type StorageReader = Pick<Storage, 'getItem'>;
type StorageWriter = Pick<Storage, 'setItem'>;

const getBrowserStorage = (): Storage | undefined => {
  if (typeof window === 'undefined') return undefined;

  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

const isSavedQuery = (value: unknown): value is SavedQuery => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === 'string'
    && candidate.id.trim().length > 0
    && typeof candidate.name === 'string'
    && candidate.name.trim().length > 0
    && Array.isArray(candidate.dorks)
    && candidate.dorks.length > 0
    && candidate.dorks.every((dork) => typeof dork === 'string' && dork.trim().length > 0)
    && typeof candidate.lastRun === 'string'
    && Number.isFinite(Date.parse(candidate.lastRun))
    && Number.isSafeInteger(candidate.resultCount)
    && (candidate.resultCount as number) >= 0;
};

export const parseSavedQueries = (serialized: string | null): SavedQuery[] => {
  if (!serialized) return [];

  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) return [];

    const seenIds = new Set<string>();
    return parsed
      .filter(isSavedQuery)
      .filter((query) => {
        if (seenIds.has(query.id)) return false;
        seenIds.add(query.id);
        return true;
      })
      .map((query) => ({
        id: query.id,
        name: query.name.trim(),
        dorks: query.dorks.map((dork) => dork.trim()),
        lastRun: query.lastRun,
        resultCount: query.resultCount,
      }));
  } catch {
    return [];
  }
};

export const loadSavedQueries = (
  storage: StorageReader | undefined = getBrowserStorage(),
): SavedQuery[] => {
  try {
    return parseSavedQueries(storage?.getItem(SAVED_QUERIES_STORAGE_KEY) ?? null);
  } catch {
    return [];
  }
};

export const persistSavedQueries = (
  queries: readonly SavedQuery[],
  storage: StorageWriter | undefined = getBrowserStorage(),
): boolean => {
  if (!storage) return false;

  try {
    storage.setItem(SAVED_QUERIES_STORAGE_KEY, JSON.stringify(queries));
    return true;
  } catch {
    return false;
  }
};
