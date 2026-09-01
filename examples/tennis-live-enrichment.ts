/**
 * Tennis live enrichment — pair Polymarket tennis markets with the live
 * state of the match they price.
 *
 * poly-scry resolves tennis markets via Gamma tag 864, but a market object
 * alone can't tell you whether the match is on serve, in a tiebreak, or
 * already decided on court. This example matches each tennis market's
 * question against live matches from the Live Tennis API and prints the
 * market price next to the actual score.
 *
 * Disclosure: contributed by the Live Tennis API team (livetennisapi.com).
 * Uses only their free keyed tier — 30 requests/minute, 100 requests/day,
 * which suits development, testing, or ~15-minute checks, NOT continuous
 * in-play polling (sustained live use needs a paid tier).
 * Free key: https://livetennisapi.com/subscribe/free
 *
 * Usage:
 *   export LIVETENNIS_API_KEY=...   # optional; degrades to markets-only
 *   npx tsx examples/tennis-live-enrichment.ts
 */

import { SportMarketFetcher, type ParsedMarket } from '../src/index.js';

const LIVETENNIS_BASE_URL = 'https://api.livetennisapi.com/api/public/v1';

const SEPARATOR = '─'.repeat(60);
const PREVIEW_LIMIT = 8;

interface LiveScore {
  readonly games?: ReadonlyArray<ReadonlyArray<number>>;
  readonly points?: ReadonlyArray<string | number | null>;
  readonly server?: number | null;
  readonly is_tiebreak?: boolean;
}

interface LiveMatch {
  readonly player1_name?: string;
  readonly player2_name?: string;
  readonly status?: string;
  readonly event_status?: string;
  readonly score?: LiveScore | null;
}

function section(title: string): void {
  console.log();
  console.log(SEPARATOR);
  console.log(title);
  console.log(SEPARATOR);
}

async function fetchLiveTennisMatches(): Promise<LiveMatch[]> {
  const apiKey = process.env.LIVETENNIS_API_KEY;
  if (!apiKey) {
    console.log('LIVETENNIS_API_KEY not set — showing markets without live state.');
    console.log('Free key: https://livetennisapi.com/subscribe/free');
    return [];
  }
  const response = await fetch(`${LIVETENNIS_BASE_URL}/matches?status=live&limit=50`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (response.status === 429) {
    console.log('Rate limit hit (free tier: 30 req/min, 100 req/day). Slow down.');
    return [];
  }
  if (!response.ok) {
    throw new Error(`Live Tennis API responded ${response.status}`);
  }
  const payload = (await response.json()) as { data?: LiveMatch[] };
  return payload.data ?? [];
}

/** Lowercased name-ish tokens (4+ letters) for loose player matching. */
function nameTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((token) => token.length >= 4),
  );
}

function matchMarketToLive(
  market: ParsedMarket,
  liveMatches: readonly LiveMatch[],
): LiveMatch | undefined {
  const marketTokens = nameTokens(market.question);
  return liveMatches.find((match) => {
    const players = nameTokens(`${match.player1_name ?? ''} ${match.player2_name ?? ''}`);
    let shared = 0;
    for (const token of players) {
      if (marketTokens.has(token)) shared += 1;
    }
    return shared >= 2;
  });
}

/** Render "6-4 3-2 (40-15)" from a Live Tennis API score object. */
function scoreLine(score: LiveScore | null | undefined): string {
  if (!score) return '(no score data)';
  const parts: string[] = [];
  const games = score.games ?? [];
  if (games.length === 2 && games[0].length > 0 && games[0].length === games[1].length) {
    for (let i = 0; i < games[0].length; i += 1) {
      parts.push(`${games[0][i]}-${games[1][i]}`);
    }
  }
  const points = score.points ?? [];
  if (points.length === 2 && points[0] != null && points[1] != null) {
    parts.push(`(${points[0]}-${points[1]})`);
  }
  return parts.length > 0 ? parts.join(' ') : '(no score data)';
}

function formatPrice(price: number | undefined): string {
  return typeof price === 'number' ? price.toFixed(3) : 'n/a';
}

function describeLive(market: ParsedMarket, live: LiveMatch | undefined): string {
  if (!live) return '    live: not in progress (or no key set)';
  const score = live.score ?? undefined;
  const server = score?.server;
  const serving =
    server === 1 ? live.player1_name : server === 2 ? live.player2_name : 'unknown';
  return [
    `    live: ${live.player1_name} vs ${live.player2_name}`,
    `      score   ${scoreLine(score)}${score?.is_tiebreak ? '  [tiebreak]' : ''}`,
    `      serving ${serving}`,
    `      status  ${live.event_status ?? live.status ?? 'unknown'}`,
  ].join('\n');
}

async function main(): Promise<void> {
  const fetcher = new SportMarketFetcher({ debug: false });

  section('Tennis markets (Gamma tag 864, via the sports resolver)');
  const markets = await fetcher.getMarketsBySports('tennis');
  console.log(`${markets.length} tennis markets`);

  section('Live match state (Live Tennis API, free keyed tier)');
  const liveMatches = await fetchLiveTennisMatches();
  console.log(`${liveMatches.length} matches in progress`);

  section('Markets enriched with live state');
  for (const market of markets.slice(0, PREVIEW_LIMIT)) {
    const yes = market.impliedProbability['Yes'];
    console.log(`  • ${market.question}  ·  Yes: ${formatPrice(yes)}`);
    console.log(describeLive(market, matchMarketToLive(market, liveMatches)));
  }
  if (markets.length > PREVIEW_LIMIT) {
    console.log(`  …and ${markets.length - PREVIEW_LIMIT} more`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
