import { describe, expect, it } from 'vitest';
import {
  loadSavedQueries,
  parseSavedQueries,
  persistSavedQueries,
  SAVED_QUERIES_STORAGE_KEY,
} from '../src/utils/savedQueries';
import type { SavedQuery } from '../src/types';

const validQuery: SavedQuery = {
  id: 'query-1',
  name: 'Recon',
  dorks: ['site:example.com inurl:admin'],
  lastRun: '2026-11-29T12:00:00.000Z',
  resultCount: 4,
};

const createStorage = (initialValue: string | null = null) => {
  const values = new Map<string, string>();
  if (initialValue !== null) values.set(SAVED_QUERIES_STORAGE_KEY, initialValue);

  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
};

describe('parseSavedQueries', () => {
  it('returns an empty list for missing or malformed data', () => {
    expect(parseSavedQueries(null)).toEqual([]);
    expect(parseSavedQueries('{invalid json')).toEqual([]);
    expect(parseSavedQueries(JSON.stringify({ id: 'not-an-array' }))).toEqual([]);
  });

  it('keeps valid entries, trims user text, and ignores duplicate IDs', () => {
    const serialized = JSON.stringify([
      { ...validQuery, name: '  Recon  ', dorks: [' site:example.com inurl:admin '] },
      { ...validQuery, name: 'Duplicate ID' },
      { ...validQuery, id: 'bad-date', lastRun: 'not-a-date' },
      { ...validQuery, id: 'bad-count', resultCount: -1 },
      { ...validQuery, id: 'empty-dork', dorks: ['   '] },
    ]);

    expect(parseSavedQueries(serialized)).toEqual([{
      ...validQuery,
      name: 'Recon',
      dorks: ['site:example.com inurl:admin'],
    }]);
  });
});

describe('saved-query storage', () => {
  it('loads saved queries from the versioned storage key', () => {
    const storage = createStorage(JSON.stringify([validQuery]));
    expect(loadSavedQueries(storage)).toEqual([validQuery]);
    expect(storage.values.has(SAVED_QUERIES_STORAGE_KEY)).toBe(true);
  });

  it('persists saved queries as JSON', () => {
    const storage = createStorage();
    expect(persistSavedQueries([validQuery], storage)).toBe(true);
    expect(storage.getItem(SAVED_QUERIES_STORAGE_KEY)).toBe(JSON.stringify([validQuery]));
  });

  it('fails closed when browser storage is unavailable or throws', () => {
    const unavailableStorage = {
      getItem: () => {
        throw new Error('storage disabled');
      },
      setItem: () => {
        throw new Error('quota exceeded');
      },
    };

    expect(loadSavedQueries(unavailableStorage)).toEqual([]);
    expect(persistSavedQueries([validQuery], unavailableStorage)).toBe(false);
  });
});
