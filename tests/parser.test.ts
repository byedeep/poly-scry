import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildImpliedProbability,
  deriveMarketStatus,
  parseClobTokenIds,
  parseEvent,
  parseMarket,
  parseNumberOrUndefined,
  parseNumberOrZero,
  parseOutcomePrices,
  parseOutcomes,
  parseSeries,
  parseTag,
} from '../src/parser.js';
import { ParseError } from '../src/errors.js';
import type { ParsedSportEvent } from '../src/types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturePath = resolve(__dirname, '../jsonResponse/eventsResponse.json');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf-8')) as unknown[];

function firstEvent() {
  const e = fixture[0];
  if (!e || typeof e !== 'object') throw new Error('fixture missing event');
  return e as Record<string, unknown>;
}

function firstMarket() {
  const event = firstEvent();
  const markets = event.markets;
  if (!Array.isArray(markets) || markets.length === 0) {
    throw new Error('fixture missing market');
  }
  return markets[0] as Record<string, unknown>;
}

function parsedEvent(): ParsedSportEvent {
  return parseEvent(firstEvent(), 'basketball');
}

function parsedMarket() {
  const event = parsedEvent();
  const m = event.markets[0];
  if (!m) throw new Error('parsed event has no markets');
  return { event, market: m };
}

describe('JSON-string field parsers', () => {
  it('parseOutcomes unwraps the JSON-serialised array', () => {
    expect(parseOutcomes('["Yes", "No"]', 'm1')).toEqual(['Yes', 'No']);
  });

  it('parseOutcomes throws ParseError on bad JSON', () => {
    expect(() => parseOutcomes('not json', 'm1')).toThrow(ParseError);
  });

  it('parseOutcomePrices coerces to numbers', () => {
    expect(parseOutcomePrices('["0.5", "0.25"]', 'm1')).toEqual([0.5, 0.25]);
  });

  it('parseOutcomePrices handles high-precision floats', () => {
    const raw =
      '["0.0000004113679809846114013590098187297978", "0.9999995886320190153885986409901813"]';
    const out = parseOutcomePrices(raw, 'm1');
    expect(out).toHaveLength(2);
    expect(out[0]).toBeCloseTo(0.00000041136798098, 14);
    expect(out[1]).toBeCloseTo(0.999999588632019, 14);
  });

  it('parseClobTokenIds returns string[]', () => {
    expect(parseClobTokenIds('["123", "456"]', 'm1')).toEqual(['123', '456']);
  });

  it('parseClobTokenIds throws ParseError on bad JSON', () => {
    expect(() => parseClobTokenIds('{not json}', 'm1')).toThrow(ParseError);
  });

  it('parseNumberOrZero defaults missing/NaN to 0', () => {
    expect(parseNumberOrZero(undefined)).toBe(0);
    expect(parseNumberOrZero(null)).toBe(0);
    expect(parseNumberOrZero('')).toBe(0);
    expect(parseNumberOrZero('abc')).toBe(0);
    expect(parseNumberOrZero(5)).toBe(5);
    expect(parseNumberOrZero('12.5')).toBe(12.5);
  });

  it('parseNumberOrUndefined returns undefined for missing/NaN', () => {
    expect(parseNumberOrUndefined(undefined)).toBeUndefined();
    expect(parseNumberOrUndefined(null)).toBeUndefined();
    expect(parseNumberOrUndefined('')).toBeUndefined();
    expect(parseNumberOrUndefined('abc')).toBeUndefined();
    expect(parseNumberOrUndefined(5)).toBe(5);
    expect(parseNumberOrUndefined('12.5')).toBe(12.5);
  });
});

describe('derived fields', () => {
  it('buildImpliedProbability zips outcomes with prices', () => {
    expect(
      buildImpliedProbability(['Yes', 'No'], [0.7, 0.3]),
    ).toEqual({ Yes: 0.7, No: 0.3 });
  });

  it('buildImpliedProbability stops at the shorter length', () => {
    expect(
      buildImpliedProbability(['Yes', 'No', 'Maybe'], [0.5, 0.5]),
    ).toEqual({ Yes: 0.5, No: 0.5 });
  });

  it('deriveMarketStatus: archived wins', () => {
    expect(
      deriveMarketStatus({
        active: false,
        closed: true,
        archived: true,
        pendingDeployment: false,
        deploying: false,
      }),
    ).toBe('archived');
  });

  it('deriveMarketStatus: closed wins over active', () => {
    expect(
      deriveMarketStatus({
        active: true,
        closed: true,
        archived: false,
        pendingDeployment: false,
        deploying: false,
      }),
    ).toBe('closed');
  });

  it('deriveMarketStatus: pendingDeployment/deploying → pending', () => {
    expect(
      deriveMarketStatus({
        active: false,
        closed: false,
        archived: false,
        pendingDeployment: true,
        deploying: false,
      }),
    ).toBe('pending');
  });

  it('deriveMarketStatus: active when nothing else', () => {
    expect(
      deriveMarketStatus({
        active: true,
        closed: false,
        archived: false,
        pendingDeployment: false,
        deploying: false,
      }),
    ).toBe('active');
  });

  it('deriveMarketStatus: unknown fallback', () => {
    expect(
      deriveMarketStatus({
        active: false,
        closed: false,
        archived: false,
        pendingDeployment: false,
        deploying: false,
      }),
    ).toBe('unknown');
  });
});

describe('parseTag / parseSeries', () => {
  it('parseTag extracts all required fields', () => {
    const tag = parseTag({
      id: '100215',
      label: 'All',
      slug: 'all',
      forceShow: false,
      updatedAt: '2026-04-17T20:23:54.340488Z',
      requiresTranslation: false,
    });
    expect(tag).toEqual({
      id: '100215',
      label: 'All',
      slug: 'all',
      forceShow: false,
      updatedAt: '2026-04-17T20:23:54.340488Z',
      requiresTranslation: false,
    });
  });

  it('parseSeries handles missing optional fields', () => {
    const series = parseSeries({
      id: '2',
      ticker: 'nba',
      slug: 'nba',
      title: 'NBA',
      seriesType: 'single',
      recurrence: 'daily',
      layout: 'default',
      active: true,
      closed: false,
      archived: false,
      new: false,
      featured: false,
      restricted: true,
      publishedAt: '2023-01-30 17:13:39.006+00',
      createdBy: '15',
      updatedBy: '15',
      createdAt: '2022-10-13T00:36:01.131Z',
      updatedAt: '2026-06-04T12:27:20.871428Z',
      commentsEnabled: false,
      competitive: '0',
      volume24hr: 11.07,
      startDate: '2021-01-01T17:00:00Z',
      commentCount: 6275,
      requiresTranslation: false,
    });
    expect(series.id).toBe('2');
    expect(series.ticker).toBe('nba');
    expect(series.image).toBeUndefined();
    expect(series.description).toBeUndefined();
    expect(series.volume).toBeUndefined();
    expect(series.liquidity).toBeUndefined();
  });
});

describe('parseEvent', () => {
  it('parses the first fixture event end-to-end', () => {
    const event = parsedEvent();
    expect(event.id).toBe('2890');
    expect(event.ticker).toBe(
      'nba-will-the-mavericks-beat-the-grizzlies-by-more-than-5pt5-points-in-their-december-4-matchup',
    );
    expect(event.slug).toBe(event.ticker);
    expect(event.title).toContain('NBA: Will the Mavericks');
    expect(event.category).toBe('Sports');
    expect(event.sport).toBe('basketball');
    expect(event.startDate).toBe('2021-12-04T00:00:00Z');
    expect(event.endDate).toBe('2021-12-04T00:00:00Z');
    expect(event.creationDate).toBe('2021-12-04T00:00:00Z');
    expect(event.active).toBe(true);
    expect(event.closed).toBe(true);
    expect(event.archived).toBe(false);
    expect(event.volume).toBe(1335.05);
    expect(event.liquidity).toBe(0);
    expect(event.openInterest).toBe(0);
    expect(event.competitive).toBe(0);
    expect(event.eventMetadata).toEqual({ context_requires_regen: true });
    expect(event.series).toHaveLength(1);
    expect(event.series[0]?.ticker).toBe('nba');
    expect(event.tags).toHaveLength(1);
    expect(event.tags[0]?.label).toBe('All');
    expect(event.markets).toHaveLength(1);
  });

  it('returns defaults for non-object input', () => {
    const event = parseEvent(null, 'basketball');
    expect(event.id).toBe('');
    expect(event.markets).toEqual([]);
    expect(event.sport).toBe('basketball');
  });

  it('handles every event in the fixture without throwing', () => {
    expect(fixture.length).toBeGreaterThan(0);
    for (const raw of fixture) {
      const event = parseEvent(raw, 'basketball');
      expect(event.markets.length).toBeGreaterThan(0);
    }
  });
});

describe('parseMarket', () => {
  it('parses the first fixture market end-to-end', () => {
    const { event, market } = parsedMarket();
    expect(market.id).toBe('239826');
    expect(market.conditionId).toBe(
      '0x064d33e3f5703792aafa92bfb0ee10e08f461b1b34c02c1f02671892ede1609a',
    );
    expect(market.question).toBe(event.title);
    expect(market.eventId).toBe(event.id);
    expect(market.eventTitle).toBe(event.title);
    expect(market.eventSlug).toBe(event.slug);
    expect(market.series).toBe(event.series);
    expect(market.league).toBe('NBA');
    expect(market.sport).toBe('basketball');
    expect(market.outcomes).toEqual(['Yes', 'No']);
    expect(market.outcomePrices).toHaveLength(2);
    expect(market.clobTokenIds).toHaveLength(2);
    expect(market.outcomePrices[0]).toBeCloseTo(4.1136798098e-7, 12);
    expect(market.outcomePrices[1]).toBeCloseTo(0.9999995886, 6);
    expect(market.impliedProbability).toEqual({
      Yes: market.outcomePrices[0],
      No: market.outcomePrices[1],
    });
    expect(market.marketStatus).toBe('closed');
    expect(market.fee).toBe('20000000000000000');
    expect(market.feeType).toBeNull();
    expect(market.active).toBe(true);
    expect(market.closed).toBe(true);
    expect(market.archived).toBe(false);
    expect(market.volume).toBe(1335.045385);
    expect(market.volumeNum).toBe(1335.05);
    expect(market.liquidity).toBe(50.000009);
    expect(market.liquidityNum).toBe(50);
    expect(market.endDate).toBe('2021-12-04T00:00:00Z');
    expect(market.endDateIso).toBe('2021-12-04');
    expect(market.startDateIso).toBe('2021-12-04');
    expect(market.wideFormat).toBe(false);
  });

  it('injects league from the first series entry', () => {
    const { market } = parsedMarket();
    expect(market.league).toBe('NBA');
  });

  it('falls back to league = series[0].ticker when title is empty', () => {
    const event: ParsedSportEvent = {
      ...parsedEvent(),
      series: [
        {
          ...parsedEvent().series[0]!,
          title: '',
        },
      ],
      markets: [],
    };
    const market = parseMarket(firstMarket(), event, 'basketball');
    expect(market.league).toBe('nba');
  });

  it('keeps marketStatus consistent with the deriveMarketStatus helper', () => {
    const { market } = parsedMarket();
    expect(market.marketStatus).toBe('closed');
    expect(
      deriveMarketStatus({
        active: market.active,
        closed: market.closed,
        archived: market.archived,
        pendingDeployment: market.pendingDeployment,
        deploying: market.deploying,
      }),
    ).toBe(market.marketStatus);
  });

  it('handles every market in the fixture without throwing', () => {
    for (const raw of fixture) {
      const event = parseEvent(raw, 'basketball');
      for (const m of event.markets) {
        expect(Array.isArray(m.outcomes)).toBe(true);
        expect(Array.isArray(m.outcomePrices)).toBe(true);
        expect(Array.isArray(m.clobTokenIds)).toBe(true);
        if (m.outcomes.length > 0) {
          const firstOutcome = m.outcomes[0]!;
          expect(m.impliedProbability[firstOutcome]).toBe(
            m.outcomePrices[0],
          );
        }
      }
    }
  });
});
