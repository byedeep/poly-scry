# `polymarket-sports` — NPM Package Documentation

> A TypeScript-first NPM package that fetches, parses, and normalises Polymarket sports events into clean structured data — ready to drop into a trading bot, scanner, or analytics pipeline.

---

## Table of Contents

1. [Overview](#overview)
2. [Installation](#installation)
3. [Quick Start](#quick-start)
4. [How It Works — Fetch Strategy](#how-it-works--fetch-strategy)
5. [API Reference](#api-reference)
6. [TypeScript Interfaces](#typescript-interfaces)
7. [Field Reference](#field-reference)
8. [Supported Sports & Tag Resolution](#supported-sports--tag-resolution)
9. [Pagination & Rate Limiting](#pagination--rate-limiting)
10. [Error Handling](#error-handling)
11. [Package Structure](#package-structure)
12. [Design Decisions & Gotchas](#design-decisions--gotchas)

---

## Overview

The Polymarket Gamma API returns events as deeply nested objects with several footguns:
- `outcomes`, `outcomePrices`, and `clobTokenIds` on each child market are **JSON-serialised strings**, not arrays.
- Volumes and liquidity are duplicated across `string` fields and `number` fields (`volume` vs `volumeNum`).
- Sport filtering requires a **two-step flow**: resolve sport name → tag ID, then query events by tag ID.
- `series[]` and `tags[]` on an event give you league/tournament context that most bots ignore entirely.

This package handles all of that. You give it sport names. It gives you clean, typed, trade-ready data.

---

## Installation

```bash
npm install polymarket-sports
# or
pnpm add polymarket-sports
```

No API key required. The Gamma API is public.

---

## Quick Start

```typescript
import { SportMarketFetcher } from 'polymarket-sports';

const fetcher = new SportMarketFetcher();

// Fetch all active tennis and cricket events
const events = await fetcher.getSportEvents(['tennis', 'cricket']);

// Or get a flat array of parsed markets directly
const markets = await fetcher.getSportMarkets(['tennis', 'cricket']);

for (const market of markets) {
  console.log(market.question);             // "Will Djokovic win Wimbledon 2025?"
  console.log(market.outcomes);             // ["Yes", "No"]  ← already parsed
  console.log(market.outcomePrices);        // [0.72, 0.28]   ← already parsed, always floats
  console.log(market.clobTokenIds);         // ["12345...", "67890..."]
  console.log(market.impliedProbability);   // { Yes: 0.72, No: 0.28 }  ← derived
  console.log(market.spread);               // 0.03
  console.log(market.sport);               // "tennis"
  console.log(market.league);              // "Wimbledon 2025"  ← from series[0].title
}
```

---

## How It Works — Fetch Strategy

The package uses the **tag-first** approach, which is the most deterministic way to fetch sports markets on Polymarket.

```
Step 1:  GET /sports
         → returns array of sport objects with { tagId, slug, title, ... }
         → cached in-process (TTL: 1 hour by default)

Step 2:  resolve input sport name → tagId
         → fuzzy-match against tag label/slug (e.g. "tennis" → tagId "100381")
         → throws UnknownSportError if no match found

Step 3:  GET /events?tag_id=<tagId>&active=true&closed=false&limit=100
         → paginate with offset until has_more is false / batch < limit

Step 4:  parse each event's markets[]
         → JSON.parse outcomes, outcomePrices, clobTokenIds
         → coerce string volumes/liquidity to numbers
         → derive impliedProbability map, spread, marketStatus

Step 5:  return typed ParsedSportEvent[] or ParsedMarket[] depending on method
```

Multiple sports are fetched in parallel (`Promise.all`), deduplicated by event ID, then merged.

---

## API Reference

### `new SportMarketFetcher(options?)`

```typescript
const fetcher = new SportMarketFetcher({
  baseUrl: 'https://gamma-api.polymarket.com', // default
  cacheTtlMs: 60 * 60 * 1000,                  // sports tag cache, default 1hr
  pageSize: 100,                                // events per page, default 100
  activeOnly: true,                             // default true
  includeClosed: false,                         // default false
  timeoutMs: 10_000,                            // per-request timeout, default 10s
});
```

---

### `fetcher.getSportEvents(sports: string[]): Promise<ParsedSportEvent[]>`

Returns the full event-level structure with nested parsed markets.

```typescript
const events = await fetcher.getSportEvents(['nba', 'nfl']);

// events[0].id          — event ID
// events[0].title       — "Will the Lakers win the NBA Finals?"
// events[0].sport       — "nba"  ← injected by this package
// events[0].series      — Series[]
// events[0].tags        — Tag[]
// events[0].markets     — ParsedMarket[]
// events[0].volume24hr  — number
// events[0].liquidity   — number
```

---

### `fetcher.getSportMarkets(sports: string[]): Promise<ParsedMarket[]>`

Flattens all events → markets into a single array. Each market is enriched with event-level context (`sport`, `eventTitle`, `eventSlug`, `series`).

```typescript
const markets = await fetcher.getSportMarkets(['tennis']);
```

Best used when feeding a `SimpleMarketScanner` or entry-filter pipeline.

---

### `fetcher.getEventBySlug(slug: string): Promise<ParsedSportEvent | null>`

Fetches a single event by its Polymarket slug. Parses markets inline.

```typescript
const event = await fetcher.getEventBySlug('wimbledon-2025-mens-final');
```

---

### `fetcher.listSupportedSports(): Promise<SportMeta[]>`

Returns all sports available on Polymarket with their tag IDs and metadata.

```typescript
const sports = await fetcher.listSupportedSports();
// [{ tagId: "100381", slug: "tennis", label: "Tennis", ... }, ...]
```

---

### `fetcher.resolveTagId(sportName: string): Promise<string>`

Resolves a human sport name to a Polymarket tag ID. Useful for building your own query.

```typescript
const tagId = await fetcher.resolveTagId('cricket');  // "100399"
```

Matching is case-insensitive and fuzzy — `"Soccer"`, `"soccer"`, `"football"` all resolve to the correct tag.

---

## TypeScript Interfaces

### `ParsedSportEvent`

Represents one Gamma `/events` item, with all fields normalised.

```typescript
interface ParsedSportEvent {
  // --- Identity ---
  id: string;
  ticker: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  subcategory?: string;

  // --- Injected by this package ---
  sport: string;               // the sport name you queried for

  // --- Timing ---
  startDate: string;           // ISO 8601
  endDate: string;             // ISO 8601
  creationDate: string;
  closedTime?: string;

  // --- Status flags ---
  active: boolean;
  closed: boolean;
  archived: boolean;
  featured: boolean;
  restricted: boolean;
  enableNegRisk: boolean;
  negRiskAugmented: boolean;
  cyom: boolean;               // "Create Your Own Market"
  pendingDeployment: boolean;
  deploying: boolean;

  // --- Volume & Liquidity (all numbers, normalised) ---
  volume: number;
  volume24hr: number;
  volume1wk: number;
  volume1mo: number;
  volume1yr: number;
  liquidity: number;
  liquidityAmm: number;
  liquidityClob: number;
  openInterest: number;
  competitive: number;

  // --- Resolution ---
  resolutionSource?: string;

  // --- Media ---
  image: string;
  icon: string;

  // --- Relationships ---
  markets: ParsedMarket[];     // child markets, fully parsed
  series: Series[];
  tags: Tag[];
  seriesSlug?: string;

  // --- Meta ---
  commentCount: number;
  showAllOutcomes: boolean;
  showMarketImages: boolean;
  commentsEnabled?: boolean;
  requiresTranslation: boolean;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
  published_at: string;
  eventMetadata?: { context_requires_regen: boolean };
  sortBy: string;
  new: boolean;
}
```

---

### `ParsedMarket`

One binary or multi-outcome market nested inside an event.

```typescript
interface ParsedMarket {
  // --- Identity ---
  id: string;
  conditionId: string;
  slug: string;
  question: string;
  description: string;
  category: string;
  subcategory?: string;

  // --- Injected by this package ---
  sport: string;                           // from parent event
  eventId: string;                         // parent event ID
  eventTitle: string;                      // parent event title
  eventSlug: string;                       // parent event slug
  series: Series[];                        // from parent event
  league?: string;                         // series[0]?.title if available
  impliedProbability: Record<string, number>; // { "Yes": 0.72, "No": 0.28 }
  marketStatus: MarketStatus;              // derived enum

  // --- Outcomes (PARSED — not strings) ---
  outcomes: string[];                      // e.g. ["Yes", "No"] or ["Lakers", "Celtics", ...]
  outcomePrices: number[];                 // same order as outcomes, 0–1 floats
  clobTokenIds: string[];                  // same order as outcomes

  // --- Timing ---
  startDate?: string;
  endDate: string;
  endDateIso: string;
  startDateIso?: string;
  closedTime: string;
  umaEndDate?: string;
  umaEndDateIso?: string;

  // --- Status ---
  active: boolean;
  closed: boolean;
  archived: boolean;
  featured: boolean;
  restricted: boolean;
  marketType: string;                      // "binary" | "categorical" etc.
  enableOrderBook: boolean;
  negRiskOther: boolean;
  cyom: boolean;
  approved: boolean;
  ready: boolean;
  funded: boolean;
  fpmmLive: boolean;
  pendingDeployment: boolean;
  deploying: boolean;
  rfqEnabled: boolean;
  holdingRewardsEnabled: boolean;
  feesEnabled: boolean;
  clearBookOnStart: boolean;
  manualActivation: boolean;

  // --- Pricing & Orderbook ---
  lastTradePrice: number;
  bestBid: number;
  bestAsk: number;
  spread: number;
  oneDayPriceChange: number;
  oneHourPriceChange: number;
  oneWeekPriceChange: number;
  oneMonthPriceChange: number;
  oneYearPriceChange: number;

  // --- Volume & Liquidity (all numbers) ---
  volume: number;                // normalised from string field
  volumeNum: number;
  volume24hr: number;
  volume1wk: number;
  volume1mo: number;
  volume1yr: number;
  volume1wkAmm: number;
  volume1moAmm: number;
  volume1yrAmm: number;
  volume1wkClob: number;
  volume1moClob: number;
  volume1yrClob: number;
  liquidity: number;             // normalised from string field
  liquidityNum: number;
  liquidityAmm: number;
  competitive: number;

  // --- Rewards config ---
  rewardsMinSize: number;
  rewardsMaxSpread: number;
  fee: string;
  feeType?: unknown;

  // --- Resolution ---
  resolutionSource?: string;
  resolvedBy?: string;
  umaResolutionStatus?: string;
  umaResolutionStatuses: string;

  // --- Media ---
  image: string;
  icon: string;

  // --- Meta ---
  marketMakerAddress: string;
  creator: string;
  questionID?: string;
  groupItemTitle?: string;
  groupItemThreshold?: string;
  submitted_by?: string;
  updatedBy: number;
  createdAt: string;
  updatedAt: string;
  wideFormat: boolean;
  new: boolean;
  sentDiscord: boolean;
  pagerDutyNotificationEnabled: boolean;
  hasReviewedDates: boolean;
  readyForCron: boolean;
  secondsDelay?: number;
  requiresTranslation: boolean;
  twitterCardLocation?: string;
  twitterCardLastRefreshed?: string;
  twitterCardLastValidated?: string;
  mailchimpTag?: string;
  categoryMailchimpTag?: string;
}
```

---

### `Series`

League/tournament series that an event belongs to.

```typescript
interface Series {
  id: string;
  ticker: string;
  slug: string;
  title: string;
  seriesType: string;
  recurrence: string;
  image?: string;
  icon?: string;
  layout: string;
  active: boolean;
  closed: boolean;
  archived: boolean;
  new: boolean;
  featured: boolean;
  restricted: boolean;
  publishedAt: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  commentsEnabled: boolean;
  competitive: string;
  volume24hr: number;
  startDate: string;
  commentCount: number;
  requiresTranslation: boolean;
  description?: string;
  volume?: number;
  liquidity?: number;
}
```

---

### `Tag`

Category tag attached to an event. Used internally to resolve sport names to tag IDs.

```typescript
interface Tag {
  id: string;
  label: string;
  slug: string;
  forceShow: boolean;
  updatedAt: string;
  requiresTranslation: boolean;
}
```

---

### `SportMeta`

Returned by `listSupportedSports()`.

```typescript
interface SportMeta {
  tagId: string;
  label: string;
  slug: string;
  image?: string;
  icon?: string;
}
```

---

### `MarketStatus` (derived enum)

```typescript
type MarketStatus =
  | 'active'        // active=true, closed=false, archived=false
  | 'closed'        // closed=true
  | 'archived'      // archived=true
  | 'pending'       // pendingDeployment=true or deploying=true
  | 'unknown';
```

---

### `SportMarketFetcherOptions`

```typescript
interface SportMarketFetcherOptions {
  baseUrl?: string;         // default: 'https://gamma-api.polymarket.com'
  cacheTtlMs?: number;      // sports tag cache TTL in ms, default: 3_600_000 (1hr)
  pageSize?: number;        // events per page, default: 100, max: 100
  activeOnly?: boolean;     // filter active=true, default: true
  includeClosed?: boolean;  // include closed events, default: false
  timeoutMs?: number;       // per-request timeout in ms, default: 10_000
  fetch?: typeof fetch;     // custom fetch implementation (e.g. node-fetch, proxy-wrapped)
}
```

---

## Field Reference

### Parsing gotchas from the raw API

| Raw API field | Raw type | Parsed type | Notes |
|---|---|---|---|
| `market.outcomes` | `string` | `string[]` | JSON-serialised. Always `JSON.parse()` before use. |
| `market.outcomePrices` | `string` | `number[]` | JSON-serialised array of float strings — parse AND coerce. |
| `market.clobTokenIds` | `string` | `string[]` | JSON-serialised. Required for CLOB order placement. |
| `market.volume` | `string` | `number` | String despite looking numeric. Use `volumeNum` or cast. |
| `market.liquidity` | `string` | `number` | Same as above. Use `liquidityNum` or cast. |
| `market.fee` | `string` | `string` | Kept as string (e.g. `"0.02"`). |
| `event.volume` | `number` | `number` | Correct type at event level. |
| `event.liquidity` | `number` | `number` | Correct type at event level. |
| `market.umaResolutionStatuses` | `string` | `string` | Raw JSON string — not parsed by this package, left as-is. |

### Derived fields added by this package

| Field | On | How derived |
|---|---|---|
| `sport` | `ParsedMarket`, `ParsedSportEvent` | Injected from the query input sport name |
| `eventId` | `ParsedMarket` | Copied from parent `ParsedSportEvent.id` |
| `eventTitle` | `ParsedMarket` | Copied from parent `ParsedSportEvent.title` |
| `eventSlug` | `ParsedMarket` | Copied from parent `ParsedSportEvent.slug` |
| `league` | `ParsedMarket` | `event.series[0]?.title ?? undefined` |
| `impliedProbability` | `ParsedMarket` | `zip(outcomes, outcomePrices)` as a `Record<string, number>` |
| `marketStatus` | `ParsedMarket` | Derived from `active`, `closed`, `archived`, `pendingDeployment`, `deploying` flags |

---

## Supported Sports & Tag Resolution

Sports are resolved at runtime via `GET /sports`. The package does not hardcode tag IDs since Polymarket may add new sports or reassign IDs.

Fuzzy matching rules (applied in order):
1. Exact slug match: `"tennis"` → slug `"tennis"`
2. Exact label match (case-insensitive): `"Tennis"` → label `"Tennis"`
3. Partial slug match: `"nba"` matches slug `"nba-basketball"`
4. Partial label match: `"american football"` matches label `"NFL"`

If no match is found, the method throws `UnknownSportError`.

### Common sport name aliases that resolve correctly

| Input | Resolves to |
|---|---|
| `tennis` | Tennis |
| `cricket` | Cricket |
| `nba`, `basketball` | NBA |
| `nfl`, `american football` | NFL |
| `soccer`, `football` | Soccer |
| `baseball`, `mlb` | MLB |
| `hockey`, `nhl` | NHL |
| `mma`, `ufc` | MMA |
| `golf` | Golf |

---

## Pagination & Rate Limiting

The `/events` endpoint is paginated. `SportMarketFetcher` handles this automatically:

```
while true:
  fetch page at current offset
  append results
  if batch.length < pageSize → break
  offset += pageSize
```

There is no explicit `has_more` field in the Gamma API response — end of results is detected when the batch size is smaller than `pageSize`.

**Rate limiting:** Gamma API has no documented rate limit but bots should be respectful. The package introduces no artificial throttling by default. If you're running a high-frequency scanner, wrap the `fetch` option with your own rate-limiter or route through your WireGuard proxy.

```typescript
import { SportMarketFetcher } from 'polymarket-sports';
import { socksDispatcher } from 'fetch-socks'; // example

const fetcher = new SportMarketFetcher({
  fetch: (url, init) => fetch(url, {
    ...init,
    dispatcher: socksDispatcher({ type: 5, host: '127.0.0.1', port: 1080 })
  })
});
```

---

## Error Handling

All errors thrown by this package extend `PolymarketSportsError`.

```typescript
import {
  PolymarketSportsError,
  UnknownSportError,
  FetchError,
  ParseError,
} from 'polymarket-sports';

try {
  const markets = await fetcher.getSportMarkets(['curling']);
} catch (err) {
  if (err instanceof UnknownSportError) {
    console.error(`Sport not found: ${err.sportName}`);
    console.error(`Available: ${err.availableSports.join(', ')}`);
  } else if (err instanceof FetchError) {
    console.error(`HTTP ${err.statusCode} from Gamma API`);
  } else if (err instanceof ParseError) {
    console.error(`Failed to parse field ${err.field} on market ${err.marketId}`);
  }
}
```

| Error class | When thrown | Extra fields |
|---|---|---|
| `UnknownSportError` | Sport name can't be resolved to a tag | `sportName`, `availableSports` |
| `FetchError` | Non-200 from Gamma API | `statusCode`, `url` |
| `ParseError` | JSON.parse fails on `outcomes`/`outcomePrices`/`clobTokenIds` | `field`, `marketId`, `raw` |
| `TimeoutError` | Request exceeds `timeoutMs` | `url`, `timeoutMs` |

---

## Package Structure

```
polymarket-sports/
├── src/
│   ├── index.ts                  # public exports
│   ├── fetcher.ts                # SportMarketFetcher class
│   ├── parser.ts                 # raw → ParsedMarket / ParsedSportEvent
│   ├── sports-resolver.ts        # sport name → tagId resolution + caching
│   ├── paginator.ts              # generic offset-paginator for Gamma endpoints
│   ├── errors.ts                 # error classes
│   └── types.ts                  # all TypeScript interfaces
├── tests/
│   ├── parser.test.ts
│   ├── resolver.test.ts
│   └── fetcher.integration.test.ts
├── package.json
├── tsconfig.json
└── README.md
```

### Key internal responsibilities

**`parser.ts`** — the most critical file. Handles:
- `JSON.parse(market.outcomes)` → `string[]`
- `JSON.parse(market.outcomePrices).map(Number)` → `number[]`
- `JSON.parse(market.clobTokenIds)` → `string[]`
- `parseFloat(market.volume)` / `parseFloat(market.liquidity)` → `number`
- Building `impliedProbability` map
- Deriving `marketStatus` enum
- Injecting `sport`, `eventId`, `eventTitle`, `eventSlug`, `league` onto each market

**`sports-resolver.ts`** — hits `GET /sports`, caches the result, fuzzy-matches sport name input to a `tagId`.

**`paginator.ts`** — stateless utility: takes a fetch function and loops until batch < pageSize.

---

## Design Decisions & Gotchas

**Why events endpoint instead of markets endpoint?**
Events contain their child markets inline. One events page = N markets. Using `/markets` directly would require separate fetches to get event-level context (series, tags, league name). The events-first approach halves API calls.

**Why not hardcode tag IDs?**
Polymarket has changed tag IDs before without notice. The `GET /sports` + cache approach is one extra request on cold start, costs nothing after that, and never breaks silently.

**`outcomes` and `outcomePrices` are strings on the market, not the event**
This is a Gamma API quirk. At the event level these fields don't exist — they only exist on `event.markets[i]`. Always access outcomes through the child market, not the event.

**`volume` vs `volumeNum` at the market level**
The API returns both `volume: "12345.67"` (string) and `volumeNum: 12345.67` (number) on the same object. `ParsedMarket.volume` in this package is always a `number` (we cast the string field). `volumeNum` is preserved as-is.

**`negRiskOther` + `enableNegRisk`**
NegRisk markets are multi-outcome (e.g. "Which team wins the group?"). If `event.enableNegRisk === true`, the child markets share a single negRisk contract. The `clobTokenIds` represent the individual outcome tokens within that contract. Your trading engine needs to handle these differently from binary markets.

**`cyom` (Create Your Own Market)**
User-created markets. Usually lower liquidity and less reliable resolution. Filter these out with `market.cyom === false` if you want only Polymarket-curated sports markets.

**`competitive` score**
A Polymarket-internal score (0–1 float) indicating how "competitive" or close a market is. Higher = more contested. Useful as a pre-filter to avoid heavily one-sided markets.
