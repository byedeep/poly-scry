import { FetchError, TimeoutError } from './errors.js';
import { createLogger } from './logger.js';
import type { Logger } from './logger.js';
import { paginate } from './paginator.js';
import { parseEvent } from './parser.js';
import { resolveTagIdsForSports } from './sports-resolver.js';
import { resolveTagIdsForLeagues } from './league-resolver.js';
import type {
  LeagueInput,
  ParsedMarket,
  SportInput,
  SportMarketFetcherOptions,
} from './types.js';

const DEFAULT_BASE_URL = 'https://gamma-api.polymarket.com';
const DEFAULT_PAGE_SIZE = 100;
const DEFAULT_TIMEOUT_MS = 10_000;

export class SportMarketFetcher {
  private readonly baseUrl: string;
  private readonly pageSize: number;
  private readonly activeOnly: boolean;
  private readonly includeClosed: boolean;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;
  private readonly logger: Logger;

  constructor(options: SportMarketFetcherOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE;
    this.activeOnly = options.activeOnly ?? true;
    this.includeClosed = options.includeClosed ?? false;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchFn = options.fetch ?? fetch;
    this.logger = createLogger({
      debug: options.debug,
      level: options.logLevel,
      logger: options.logger,
    });
  }

  async getMarketsBySports(sports: SportInput): Promise<ParsedMarket[]> {
    const mappings = resolveTagIdsForSports(sports);
    if (mappings.length === 0) return [];

    this.logger.debug('getMarketsBySports: resolved tag_ids', {
      count: mappings.length,
      mappings,
    });

    const batches = await Promise.all(
      mappings.map(async ({ sport, tagId }) => {
        const events = await this.fetchEventsForTagId(tagId);
        return events.flatMap((rawEvent) =>
          this.parseMarketsFromEvent(rawEvent, sport),
        );
      }),
    );

    return batches.flat();
  }

  async getMarketsByLeagues(leagues: LeagueInput): Promise<ParsedMarket[]> {
    const mappings = resolveTagIdsForLeagues(leagues);
    if (mappings.length === 0) return [];

    this.logger.debug('getMarketsByLeagues: resolved tag_ids', {
      count: mappings.length,
      mappings,
    });

    const batches = await Promise.all(
      mappings.map(async ({ league, tagId }) => {
        const events = await this.fetchEventsForTagId(tagId);
        return events.flatMap((rawEvent) =>
          this.parseMarketsFromEvent(rawEvent, league),
        );
      }),
    );

    return batches.flat();
  }

  private async fetchEventsForTagId(tagId: string): Promise<unknown[]> {
    return paginate<unknown>(async (offset) => {
      const params = new URLSearchParams({
        tag_id: tagId,
        active: String(this.activeOnly),
        closed: String(this.includeClosed),
        limit: String(this.pageSize),
        offset: String(offset),
      });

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

  private parseMarketsFromEvent(
    rawEvent: unknown,
    sport: string,
  ): ParsedMarket[] {
    if (!rawEvent || typeof rawEvent !== 'object') return [];
    return parseEvent(rawEvent, sport).markets;
  }
}

export { resolveTagIdsForSports };
