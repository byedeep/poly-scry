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
tests/
  parser.test.ts
  resolver.test.ts
  fetcher.integration.test.ts
```

## Scripts

- `npm run build` - compile TypeScript to `dist/`
- `npm run typecheck` - type-check without emitting
- `npm test` - run the test suite once
- `npm run test:watch` - run the test suite in watch mode
