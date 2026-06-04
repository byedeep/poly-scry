import {
  SPORT_TAG_IDS,
  SportMarketFetcher,
  UnknownSportError,
  type ParsedMarket,
  type SportInput,
} from '../src/index.js';

const fetcher = new SportMarketFetcher({ debug: false });

const SEPARATOR = '─'.repeat(60);
const PREVIEW_LIMIT = 3;

function section(title: string): void {
  console.log();
  console.log(SEPARATOR);
  console.log(title);
  console.log(SEPARATOR);
}

function showSupportedSports(): void {
  section('Supported sports');
  const rows = Object.entries(SPORT_TAG_IDS).map(
    ([sport, tagId]) => `  ${sport.padEnd(12)} → tag_id ${tagId}`,
  );
  console.log(`${rows.length} sports registered:\n${rows.join('\n')}`);
}

function formatPrice(price: number | undefined): string {
  if (typeof price !== 'number') return 'n/a';
  if (price >= 0.9999) return '0.9999+';
  if (price <= 0.0001) return '0.0001-';
  return price.toFixed(3);
}

function previewMarket(market: ParsedMarket): string {
  const yes = market.impliedProbability['Yes'];
  const priceHint =
    typeof yes === 'number' ? `  ·  Yes: ${formatPrice(yes)}` : '';
  return `  • ${market.question}${priceHint}`;
}

function summariseMarkets(markets: ParsedMarket[]): string {
  const byStatus = markets.reduce<Record<string, number>>((acc, m) => {
    acc[m.marketStatus] = (acc[m.marketStatus] ?? 0) + 1;
    return acc;
  }, {});
  return Object.entries(byStatus)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([status, count]) => `${status}=${count}`)
    .join('  ');
}

async function fetchAndPreview(sport: SportInput): Promise<ParsedMarket[]> {
  const label = Array.isArray(sport) ? sport.join(' + ') : sport;
  let markets: ParsedMarket[] = [];
  try {
    markets = await fetcher.getMarketsBySports(sport);
  } catch (err) {
    if (err instanceof UnknownSportError) {
      console.error(`Unknown sport "${err.sportName}".`);
      console.error(`Available: ${err.availableSports.join(', ')}`);
      return [];
    }
    throw err;
  }

  console.log(`\n[${label}]  ${markets.length} markets  ·  ${summariseMarkets(markets)}`);
  for (const market of markets.slice(0, PREVIEW_LIMIT)) {
    console.log(previewMarket(market));
  }
  if (markets.length > PREVIEW_LIMIT) {
    console.log(`  …and ${markets.length - PREVIEW_LIMIT} more`);
  }
  return markets;
}

async function multiSportExample(): Promise<void> {
  section('Multi-sport fan-out');
  const markets = await fetchAndPreview(['tennis', 'cricket']);
  if (markets.length === 0) return;

  const byLeague = markets.reduce<Map<string, number>>((acc, m) => {
    const key = m.league ?? 'unknown';
    acc.set(key, (acc.get(key) ?? 0) + 1);
    return acc;
  }, new Map());
  console.log('\nMarkets per league:');
  for (const [league, count] of [...byLeague.entries()].sort(
    (a, b) => b[1] - a[1],
  )) {
    console.log(`  ${league.padEnd(24)} ${count}`);
  }
}

async function errorExample(): Promise<void> {
  section('Error handling — UnknownSportError');
  const markets = await fetchAndPreview('curling');
  if (markets.length === 0) {
    console.log('\nCaught UnknownSportError and returned an empty array.');
  }
}

async function main(): Promise<void> {
  showSupportedSports();

  section('Single-sport fetch');
  await fetchAndPreview('basketball');

  await multiSportExample();
  await errorExample();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
