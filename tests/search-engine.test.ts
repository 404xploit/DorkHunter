import { describe, expect, it } from 'vitest';
import { exportResults, getExportMimeType, performSearch } from '../src/utils/searchEngine';
import type { FilterState, SearchResult } from '../src/types';

const filters: FilterState = {
  categories: ['admin-panels', 'api-endpoints'],
  platforms: ['generic', 'hackerone'],
  assetTypes: ['endpoint', 'panel'],
  noiseLevel: ['low', 'medium'],
  searchTerm: '',
};

const makeResult = (overrides: Partial<SearchResult> = {}): SearchResult => ({
  id: 'result-1',
  title: 'Example result',
  url: 'https://example.com/admin',
  snippet: 'A harmless demonstration result.',
  domain: 'example.com',
  detectedTechnologies: ['Nginx'],
  riskLevel: 'medium',
  timestamp: '2026-11-29T12:00:00.000Z',
  ...overrides,
});

describe('performSearch', () => {
  it('normalizes whitespace and filter ordering before generating demo results', async () => {
    const reorderedFilters: FilterState = {
      ...filters,
      categories: [...filters.categories].reverse(),
      platforms: [...filters.platforms].reverse(),
      assetTypes: [...filters.assetTypes].reverse(),
      noiseLevel: [...filters.noiseLevel].reverse(),
    };

    const [first, second] = await Promise.all([
      performSearch('  inurl:admin   site:example.com  ', filters),
      performSearch('inurl:admin site:example.com', reorderedFilters),
    ]);

    const stableFields = (results: SearchResult[]) => results.map(({
      id,
      title,
      url,
      snippet,
      domain,
      detectedTechnologies,
      riskLevel,
    }) => ({ id, title, url, snippet, domain, detectedTechnologies, riskLevel }));

    expect(stableFields(first)).toEqual(stableFields(second));
  });

  it('returns no demo results for a blank query', async () => {
    await expect(performSearch('   ', filters)).resolves.toEqual([]);
  });

  it('uses one valid timestamp for every result in a search batch', async () => {
    const results = await performSearch('site:example.com', filters);
    const timestamps = new Set(results.map((result) => result.timestamp));

    expect(timestamps.size).toBe(1);
    expect(Number.isFinite(Date.parse(results[0].timestamp))).toBe(true);
  });
});

describe('CSV export', () => {
  it('prefixes spreadsheet formula payloads with a literal marker', () => {
    const csv = exportResults([makeResult({
      title: '=HYPERLINK("https://attacker.invalid","open")',
      domain: ' =1+1',
      snippet: '\t=1+1',
    })], 'csv');

    expect(csv).toContain('"' + "'" + '=HYPERLINK(""https://attacker.invalid"",""open"")"');
    expect(csv).toContain('"' + "'" + ' =1+1"');
    expect(csv).toContain('"' + "'" + '\t=1+1"');
  });

  it('preserves valid CSV quoting and returns the header for empty results', () => {
    const csv = exportResults([makeResult({ title: 'A "quoted" title' })], 'csv');

    expect(csv.split('\n')[1]).toMatch(/^"A ""quoted"" title",/);
    expect(exportResults([], 'csv')).toBe('Title,URL,Domain,Risk Level,Technologies,Snippet');
  });
});

describe('export MIME types', () => {
  it('uses the correct content type for each supported format', () => {
    expect(getExportMimeType('json')).toBe('application/json;charset=utf-8');
    expect(getExportMimeType('csv')).toBe('text/csv;charset=utf-8');
    expect(getExportMimeType('markdown')).toBe('text/markdown;charset=utf-8');
  });
});
