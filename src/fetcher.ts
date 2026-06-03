import { fetchSports } from './sports-resolver.js';
import type {
  SportMarketFetcherOptions,
  ParsedSportEvent,
  ParsedMarket,
  SportMeta,
  RawSport,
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

  async getSportEvents(sports: string[]): Promise<ParsedSportEvent[]> {
    throw new Error('Not implemented');
  }

  async getSportMarkets(sports: string[]): Promise<ParsedMarket[]> {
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

  private async getSportsCatalog(): Promise<RawSport[]> {
    if (this.sportsCache && this.sportsCache.expiresAt > Date.now()) {
      return this.sportsCache.data;
    }
    const data = await fetchSports(this.baseUrl, this.fetchFn, this.timeoutMs);
    this.sportsCache = { data, expiresAt: Date.now() + this.cacheTtlMs };
    return data;
  }

  private async fetchEventsForTag(_tagId: string): Promise<unknown[]> {
    throw new Error('Not implemented');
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
