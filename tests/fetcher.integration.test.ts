import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { SportMarketFetcher } from '../src/fetcher.js';
import { FetchError, TimeoutError, UnknownSportError } from '../src/errors.js';
import type { ParsedMarket } from '../src/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturePath = resolve(__dirname, '../jsonResponse/eventsResponse.json');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf-8')) as unknown[];

function makeMockFetch(pages: unknown[][]): typeof fetch {
  let callIndex = 0;
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const page = pages[callIndex] ?? [];
    callIndex++;
    return new Response(JSON.stringify(page), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as unknown as typeof fetch;
}

function makeErrorFetch(status: number, statusText: string): typeof fetch {
  return vi.fn(async () =>
    new Response('', { status, statusText }),
  ) as unknown as typeof fetch;
}

describe('SportMarketFetcher', () => {
  describe('getMarketsBySports', () => {
    it('fetches and parses markets for a single sport', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      expect(markets.length).toBeGreaterThan(0);
      for (const m of markets) {
        expect(m.sport).toBe('basketball');
        expect(Array.isArray(m.outcomes)).toBe(true);
        expect(Array.isArray(m.outcomePrices)).toBe(true);
        expect(Array.isArray(m.clobTokenIds)).toBe(true);
        expect(typeof m.impliedProbability).toBe('object');
      }
    });

    it('fetches multiple sports in parallel', async () => {
      const mockFetch = makeMockFetch([fixture, fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports(['tennis', 'cricket']);

      const tennisMarkets = markets.filter((m) => m.sport === 'tennis');
      const cricketMarkets = markets.filter((m) => m.sport === 'cricket');
      expect(tennisMarkets.length).toBeGreaterThan(0);
      expect(cricketMarkets.length).toBeGreaterThan(0);
      expect(markets.length).toBe(tennisMarkets.length + cricketMarkets.length);
    });

    it('returns empty for empty input', async () => {
      const mockFetch = makeMockFetch([]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports([]);
      expect(markets).toEqual([]);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('throws UnknownSportError for unknown sport', async () => {
      const mockFetch = makeMockFetch([]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      await expect(fetcher.getMarketsBySports('curling')).rejects.toThrow(UnknownSportError);
    });

    it('constructs the correct URL with tag_id', async () => {
      const mockFetch = makeMockFetch([[]]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      await fetcher.getMarketsBySports('tennis');

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const calledUrl = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
      expect(calledUrl).toContain('tag_id=864');
      expect(calledUrl).toContain('/events?');
    });

    it('uses activeOnly and includeClosed options in query params', async () => {
      const mockFetch = makeMockFetch([[]]);
      const fetcher = new SportMarketFetcher({
        fetch: mockFetch,
        activeOnly: false,
        includeClosed: true,
      });

      await fetcher.getMarketsBySports('tennis');

      const calledUrl = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
      expect(calledUrl).toContain('active=false');
      expect(calledUrl).toContain('closed=true');
    });

    it('defaults to active=true and closed=false', async () => {
      const mockFetch = makeMockFetch([[]]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      await fetcher.getMarketsBySports('tennis');

      const calledUrl = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
      expect(calledUrl).toContain('active=true');
      expect(calledUrl).toContain('closed=false');
    });
  });

  describe('pagination', () => {
    it('paginates when first page is full', async () => {
      const fullPage = fixture.slice(0, 2);
      const partialPage = fixture.slice(0, 1);
      const mockFetch = makeMockFetch([fullPage, partialPage]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch, pageSize: 2 });

      const markets = await fetcher.getMarketsBySports('tennis');

      expect(mockFetch).toHaveBeenCalledTimes(2);
      const secondCall = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[1][0] as string;
      expect(secondCall).toContain('offset=2');
      expect(markets.length).toBeGreaterThan(0);
    });

    it('stops after one page when batch < pageSize', async () => {
      const mockFetch = makeMockFetch([fixture.slice(0, 1)]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch, pageSize: 100 });

      await fetcher.getMarketsBySports('tennis');

      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('error handling', () => {
    it('throws FetchError on non-200 response', async () => {
      const mockFetch = makeErrorFetch(500, 'Internal Server Error');
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      try {
      await fetcher.getMarketsBySports('tennis');
        expect.unreachable('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(FetchError);
        const e = err as FetchError;
        expect(e.statusCode).toBe(500);
        expect(e.url).toContain('/events?');
      }
    });

    it('throws FetchError on 404', async () => {
      const mockFetch = makeErrorFetch(404, 'Not Found');
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      await expect(fetcher.getMarketsBySports('basketball')).rejects.toThrow(FetchError);
    });

    it('handles non-array JSON response gracefully', async () => {
      const mockFetch = vi.fn(async () =>
        new Response(JSON.stringify({ error: 'unexpected' }), { status: 200 }),
      ) as unknown as typeof fetch;
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');
      expect(markets).toEqual([]);
    });
  });

  describe('parsed market data integrity', () => {
    it('clobTokenIds length matches outcomes when present', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      for (const m of markets) {
        expect(m.outcomes.length).toBe(m.outcomePrices.length);
        if (m.clobTokenIds.length > 0) {
          expect(m.clobTokenIds.length).toBe(m.outcomes.length);
        }
      }
    });

    it('impliedProbability keys match outcomes', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      for (const m of markets) {
        const keys = Object.keys(m.impliedProbability);
        expect(keys.sort()).toEqual(m.outcomes.sort());
      }
    });

    it('all outcome prices are numbers between 0 and 1', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      for (const m of markets) {
        for (const price of m.outcomePrices) {
          expect(typeof price).toBe('number');
          expect(price).toBeGreaterThanOrEqual(0);
          expect(price).toBeLessThanOrEqual(1);
        }
      }
    });

    it('marketStatus is consistent with flags', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      for (const m of markets) {
        if (m.archived) expect(m.marketStatus).toBe('archived');
        else if (m.closed) expect(m.marketStatus).toBe('closed');
        else if (m.pendingDeployment || m.deploying) expect(m.marketStatus).toBe('pending');
        else if (m.active) expect(m.marketStatus).toBe('active');
        else expect(m.marketStatus).toBe('unknown');
      }
    });

    it('eventId, eventTitle, eventSlug reference parent event', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      for (const m of markets) {
        expect(m.eventId).toBeTruthy();
        expect(m.eventTitle).toBeTruthy();
        expect(m.eventSlug).toBeTruthy();
      }
    });

    it('league is derived from series[0].title', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      const withLeague = markets.filter((m) => m.league !== undefined);
      expect(withLeague.length).toBeGreaterThan(0);
      for (const m of withLeague) {
        expect(typeof m.league).toBe('string');
        expect(m.league!.length).toBeGreaterThan(0);
      }
    });

    it('volume and liquidity are numbers, not strings', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsBySports('basketball');

      for (const m of markets) {
        expect(typeof m.volume).toBe('number');
        expect(typeof m.liquidity).toBe('number');
        expect(typeof m.volumeNum).toBe('number');
        expect(typeof m.liquidityNum).toBe('number');
      }
    });
  });

  describe('getMarketsByLeagues', () => {
    it('returns markets for a known league', async () => {
      const mockFetch = makeMockFetch([fixture]);
      const fetcher = new SportMarketFetcher({ fetch: mockFetch });

      const markets = await fetcher.getMarketsByLeagues('nba');

      expect(markets.length).toBeGreaterThan(0);
      for (const m of markets) {
        expect(m.id).toBeTruthy();
        expect(m.sport).toBe('nba');
      }
    });

    it('returns empty array for empty input', async () => {
      const fetcher = new SportMarketFetcher();
      const markets = await fetcher.getMarketsByLeagues([]);
      expect(markets).toEqual([]);
    });

    it('throws for unknown league', async () => {
      const fetcher = new SportMarketFetcher();
      await expect(fetcher.getMarketsByLeagues('fakeligue')).rejects.toThrow(UnknownSportError);
    });
  });
});
