import {
  SportMarketFetcher,
  SPORT_TAG_IDS,
  UnknownSportError,
  type ParsedMarket,
} from '../src/index.js';

const fetcher = new SportMarketFetcher({ debug: true });

async function listSupportedSports(): Promise<void> {
  console.log(`Supported sports (${Object.keys(SPORT_TAG_IDS).length}):`);
  for (const [sport, tagId] of Object.entries(SPORT_TAG_IDS)) {
    console.log(`  ${sport.padEnd(18)} → tag_id ${tagId}`);
  }
  console.log();
}

async function fetchMarketsForSport(
  sportName: string,
): Promise<ParsedMarket[]> {
  try {
    const markets = await fetcher.getMarketsBySports(sportName);
    console.log(`[${sportName}] ${markets.length} markets across all events`);
    for (const market of markets.slice(0, 3)) {
      const yes = market.impliedProbability['Yes'];
      const priceStr = typeof yes === 'number' ? ` (Yes: ${yes.toFixed(2)})` : '';
      console.log(`  - ${market.question}${priceStr}`);
    }
    return markets;
  } catch (err) {
    if (err instanceof UnknownSportError) {
      console.error(`Unknown sport "${sportName}".`);
      console.error(`Available: ${err.availableSports.join(', ')}`);
    } else {
      throw err;
    }
    return [];
  }
}

async function multiSportExample(): Promise<void> {
  const markets = await fetcher.getMarketsBySports(['tennis', 'cricket']);
  console.log(`[tennis + cricket] ${markets.length} markets (combined)`);
}

async function unknownSportExample(): Promise<void> {
  await fetchMarketsForSport('curling');
}

async function main(): Promise<void> {
  await listSupportedSports();

  await fetchMarketsForSport('basketball');
  console.log();
  await fetchMarketsForSport('soccer');
  console.log();
  await multiSportExample();
  console.log();
  await unknownSportExample();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
