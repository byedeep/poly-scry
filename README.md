# `poly-scry`

> A TypeScript-first NPM package that fetches, parses, and normalises Polymarket sports events into clean structured data — ready to drop into a trading bot, scanner, or analytics pipeline.

`poly-scry` talks to the public Polymarket Gamma API and handles the usual footguns for you: JSON-serialised `outcomes` / `outcomePrices` / `clobTokenIds` on each child market, duplicated string-vs-number volume/liquidity fields, and sport-to-tag-id resolution.

---

## Install

```bash
npm i poly-scry
# or
pnpm add poly-scry
```

No API key required — the Gamma API is public.

---

## Quick Start

```ts
import { SportMarketFetcher } from 'poly-scry';

const fetcher = new SportMarketFetcher();

const markets = await fetcher.getMarketsBySports(['basketball', 'tennis']);

for (const m of markets) {
  console.log(m.question);            // "Will Djokovic win Wimbledon 2025?"
  console.log(m.outcomes);            // ["Yes", "No"]        ← already parsed
  console.log(m.outcomePrices);       // [0.72, 0.28]         ← already parsed
  console.log(m.clobTokenIds);        // ["12345...", "67890..."]
  console.log(m.impliedProbability);  // { Yes: 0.72, No: 0.28 }
  console.log(m.spread);              // 0.03
  console.log(m.sport);               // "tennis"
  console.log(m.league);              // "Wimbledon 2025"
}
```

---

## Examples

### Fetch a single sport

```ts
import { SportMarketFetcher } from 'poly-scry';

const fetcher = new SportMarketFetcher();
const nba = await fetcher.getMarketsBySports('basketball');
```

### Fan out across multiple sports

```ts
import { SportMarketFetcher } from 'poly-scry';

const fetcher = new SportMarketFetcher();
const markets = await fetcher.getMarketsBySports(['tennis', 'cricket', 'mma']);
```

### Fetch every supported sport

```ts
import { SportMarketFetcher } from 'poly-scry';

const fetcher = new SportMarketFetcher();
const all = await fetcher.getMarketsBySports('all'); // or '*'
```

### Filter for trade-ready markets

```ts
import { SportMarketFetcher } from 'poly-scry';

const fetcher = new SportMarketFetcher();
const markets = await fetcher.getMarketsBySports('soccer');

const tradeable = markets.filter(
  (m) => m.marketStatus === 'active' && !m.cyom && m.spread < 0.05,
);

for (const m of tradeable) {
  console.log(`${m.league}  ${m.question}  @  ${m.lastTradePrice}`);
}
```

### Handle `UnknownSportError`

```ts
import { SportMarketFetcher, UnknownSportError } from 'poly-scry';

const fetcher = new SportMarketFetcher();
try {
  await fetcher.getMarketsBySports('curling');
} catch (err) {
  if (err instanceof UnknownSportError) {
    console.error(`Sport not found: ${err.sportName}`);
    console.error(`Available: ${err.availableSports.join(', ')}`);
  }
}
```

### Pass a custom `fetch` (proxy, retries, etc.)

```ts
import { SportMarketFetcher } from 'poly-scry';

const fetcher = new SportMarketFetcher({
  baseUrl: 'https://gamma-api.polymarket.com',
  pageSize: 100,
  activeOnly: true,
  includeClosed: false,
  timeoutMs: 10_000,
  debug: true, // structured request/response logs
});
```

A full end-to-end walkthrough lives at [`examples/basic-usage.ts`](./examples/basic-usage.ts) — run it with:

```bash
npx tsx examples/basic-usage.ts
```

---

## API

### `new SportMarketFetcher(options?)`

```ts
interface SportMarketFetcherOptions {
  baseUrl?: string;          // default: 'https://gamma-api.polymarket.com'
  pageSize?: number;         // events per page, default: 100
  activeOnly?: boolean;      // default: true
  includeClosed?: boolean;   // default: false
  timeoutMs?: number;        // per-request timeout, default: 10_000
  fetch?: typeof fetch;      // custom fetch (proxy, undici, etc.)
  debug?: boolean;           // default: false
  logLevel?: 'debug' | 'info' | 'warn' | 'error';
  logger?: Logger;           // custom logger
}
```

### `fetcher.getMarketsBySports(sports)`

Resolves one or more sport names to their `tag_id`s and returns a flat `ParsedMarket[]` across all matching leagues.

```ts
fetcher.getMarketsBySports('basketball');
fetcher.getMarketsBySports(['tennis', 'cricket', 'mma']);
fetcher.getMarketsBySports('all'); // every supported sport
```

Throws `UnknownSportError` if any input has no entry in `SPORT_TAG_IDS`.

### Supported sports

| Sport key | Tag ID(s) |
|---|---|
| `all` | `1` |
| `soccer` | `100350` |
| `esports` | `64` |
| `cricket` | `517` |
| `basketball` | `28`, `745`, `100254`, `102669` |
| `hockey` | `100088`, `899` |
| `tennis` | `864` |
| `rugby` | `102193` |
| `motorsport` | `435` |
| `chess` | `256` |
| `american-football` | `450`, `100351` |
| `baseball` | `100381`, `678`, `10063` |
| `lacrosse` | `102393` |
| `mma` | `683`, `104084` |

Use `'all'` or `'*'` to fetch every sport with a single `tag_id=1` API call.

### `fetcher.getMarketsByLeagues(leagues)`

> **Not implemented yet.** Reserved API. Throws `Error('Not implemented')` for now.

---

## Types

The most important ones — see [`src/types.ts`](./src/types.ts) for the full list.

```ts
type MarketStatus = 'active' | 'closed' | 'archived' | 'pending' | 'unknown';

interface ParsedMarket {
  // identity
  id: string;
  question: string;
  slug: string;

  // injected by poly-scry
  sport: string;
  eventId: string;
  eventTitle: string;
  league?: string;
  impliedProbability: Record<string, number>;
  marketStatus: MarketStatus;

  // outcomes — already parsed, not strings
  outcomes: string[];
  outcomePrices: number[];
  clobTokenIds: string[];

  // pricing & orderbook
  lastTradePrice: number;
  bestBid: number;
  bestAsk: number;
  spread: number;

  // volume / liquidity — normalised to numbers
  volume: number;
  volume24hr: number;
  liquidity: number;
}
```

---

## Errors

All thrown errors extend `PolymarketSportsError`.

| Error | When | Extra fields |
|---|---|---|
| `UnknownSportError` | Sport name not in `SPORT_TAG_IDS` | `sportName`, `availableSports` |
| `FetchError` | Non-2xx from Gamma API | `statusCode`, `url` |
| `ParseError` | `JSON.parse` fails on a market field | `field`, `marketId`, `raw` |
| `TimeoutError` | Request exceeds `timeoutMs` | `url`, `timeoutMs` |

```ts
import {
  SportMarketFetcher,
  PolymarketSportsError,
  UnknownSportError,
  FetchError,
  ParseError,
  TimeoutError,
} from 'poly-scry';
```

---

## Project structure

```
src/
  index.ts                # public exports
  fetcher.ts              # SportMarketFetcher class
  parser.ts               # raw → ParsedMarket / ParsedSportEvent
  sports-resolver.ts      # sport name → tagId + caching
  paginator.ts            # offset-paginator for Gamma endpoints
  errors.ts               # error classes
  logger.ts               # structured logger
  types.ts                # TypeScript interfaces
examples/
  basic-usage.ts          # end-to-end walkthrough
tests/
  parser.test.ts
  resolver.test.ts
  fetcher.integration.test.ts
```

## Scripts

- `npm run build` — compile TypeScript to `dist/`
- `npm run typecheck` — type-check without emitting
- `npm test` — run the test suite once
- `npm run test:watch` — run the test suite in watch mode

## Status

The public API is still settling. `SportMarketFetcher.getMarketsBySports` is the stable entry point; `getMarketsByLeagues` is reserved and not yet implemented.
