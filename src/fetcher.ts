import { FetchError, TimeoutError } from './errors.js';
import { paginate } from './paginator.js';
import {
  fetchSports,
  resolveEventIdsForSports,
  resolveSeriesIdsForSports,
} from './sports-resolver.js';
import type {
  SportMarketFetcherOptions,
  ParsedSportEvent,
  ParsedMarket,
  SportMeta,
  RawSport,
  RawEventEnvelope,
  SportInput,
} from './types.js';

const DEFAULT_BASE_URL = 'https://gamma-api.polymarket.com';
const DEFAULT_CACHE_TTL_MS = 3_600_000;
const DEFAULT_PAGE_SIZE = 100;
const DEFAULT_TIMEOUT_MS = 10_000;

export class SportMarketFetcher {
  private readonly baseUrl: string;
  private readonly cacheTtlMs: number;
  private readonly pageSize: number;
  private readonly activeOnly: boolean;
  private readonly includeClosed: boolean;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;

  private sportsCache: { data: RawSport[]; expiresAt: number } | null = null;

  constructor(options: SportMarketFetcherOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
    this.activeOnly = options.activeOnly ?? true;
    this.includeClosed = options.includeClosed ?? false;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchFn = options.fetch ?? fetch;
  }

  async getSportEvents(sports: SportInput): Promise<ParsedSportEvent[]> {
    throw new Error('Not implemented');
  }

  async getSportMarkets(sports: SportInput): Promise<ParsedMarket[]> {
    throw new Error('Not implemented');
  }

  async getEventBySlug(slug: string): Promise<ParsedSportEvent | null> {
    throw new Error('Not implemented');
  }

  async listSupportedSports(): Promise<SportMeta[]> {
    throw new Error('Not implemented');
  }

  async resolveTagId(sportName: string): Promise<string> {
    throw new Error('Not implemented');
  }

  async getEventIdsForSport(sport: SportInput): Promise<number[]> {
    const catalog = await this.getSportsCatalog();
    return resolveEventIdsForSports(catalog, sport);
  }

  async getSeriesIdsForSport(
    sport: SportInput,
  ): Promise<Array<{ sport: string; seriesId: string }>> {
    const catalog = await this.getSportsCatalog();
    return resolveSeriesIdsForSports(catalog, sport);
  }

  async getRawEventsForSports(
    sport: SportInput,
  ): Promise<RawEventEnvelope[]> {
    const catalog = await this.getSportsCatalog();
    const mappings = resolveSeriesIdsForSports(catalog, sport);
    if (mappings.length === 0) return [];

    const batches = await Promise.all(
      mappings.map(async ({ sport: sportName, seriesId }) => {
        const events = await this.fetchEventsForSeries(seriesId);
        return events.map<RawEventEnvelope>((raw) => ({
          sport: sportName,
          seriesId,
          raw,
        }));
      }),
    );

    return batches.flat();
  }

  private async getSportsCatalog(): Promise<RawSport[]> {
    if (this.sportsCache && this.sportsCache.expiresAt > Date.now()) {
      return this.sportsCache.data;
    }
    const data = await fetchSports(this.baseUrl, this.fetchFn, this.timeoutMs);
    this.sportsCache = { data, expiresAt: Date.now() + this.cacheTtlMs };
    return data;
  }

  private async fetchEventsForSeries(seriesId: string): Promise<unknown[]> {
    return paginate<unknown>(async (offset) => {
      const params = new URLSearchParams({
        series_id: seriesId,
        closed: this.includeClosed ? 'true' : 'false',
        limit: String(this.pageSize),
        offset: String(offset),
      });
      if (this.activeOnly) {
        params.set('active', 'true');
      }

      const url = `${this.baseUrl}/events?${params.toString()}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const res = await this.fetchFn(url, { signal: controller.signal });
        if (!res.ok) {
          throw new FetchError(
            `Fetch failed: ${res.status} ${res.statusText} (${url})`,
            res.status,
            url,
          );
        }
        const data = (await res.json()) as unknown;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw new TimeoutError(
            `Request timed out after ${this.timeoutMs}ms (${url})`,
            url,
            this.timeoutMs,
          );
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }, this.pageSize);
  }

  private async fetchEventBySlugRaw(_slug: string): Promise<unknown> {
    throw new Error('Not implemented');
  }

  private parseEvent(_raw: unknown, _sportName: string): ParsedSportEvent {
    throw new Error('Not implemented');
  }

  private parseMarket(_raw: unknown, _event: ParsedSportEvent): ParsedMarket {
    throw new Error('Not implemented');
  }
}
