# scry

A typed fetcher for sports prediction markets, built around the `SportMarketFetcher` class.

## Status

This package is under active development. The public API is not yet stable.

## Project structure

```
src/
  index.ts                  # public exports
  fetcher.ts                # SportMarketFetcher class
  parser.ts                 # raw -> ParsedMarket / ParsedSportEvent
  sports-resolver.ts        # sport name -> tagId resolution + caching
  paginator.ts              # generic offset-paginator for Gamma endpoints
  errors.ts                 # error classes
  types.ts                  # all TypeScript interfaces
examples/
  basic-usage.ts            # end-to-end walkthrough
tests/
  parser.test.ts
  resolver.test.ts
  fetcher.integration.test.ts
```

## Quick start

```bash
npm install
npx tsx examples/basic-usage.ts
```

See [`examples/basic-usage.ts`](./examples/basic-usage.ts) for a full end-to-end walkthrough covering:

- Resolving a sport name (`"basketball"`) to all `/sports` event IDs
- Inspecting the `SPORT_LEAGUES` distribution
- Fetching live events and markets for a sport
- Deduplicating events across multiple sports
- Handling `UnknownSportError` for invalid sport names

## Scripts

- `npm run build` - compile TypeScript to `dist/`
- `npm run typecheck` - type-check without emitting
- `npm test` - run the test suite once
- `npm run test:watch` - run the test suite in watch mode
