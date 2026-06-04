import {
  SportMarketFetcher,
  SPORT_LEAGUES,
  UnknownSportError,
  type ParsedSportEvent,
  type ParsedMarket,
} from '../src/index.js';

const fetcher = new SportMarketFetcher();

async function listLeaguesForSport(sportName: string): Promise<number[]> {
  try {
    const ids = await fetcher.getEventIdsForSport(sportName);
    console.log(`[${sportName}] ${ids.length} league entries on /sports`);
    console.log(`  ids: ${ids.join(', ')}`);
    return ids;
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

async function fetchEventsForSport(sportName: string): Promise<ParsedSportEvent[]> {
  const events = await fetcher.getSportEvents([sportName]);
  console.log(`[${sportName}] ${events.length} live events`);
  for (const event of events.slice(0, 3)) {
    console.log(`  - ${event.title}  (id=${event.id}, sport=${event.sport})`);
  }
  return events;
}

async function fetchMarketsForSport(sportName: string): Promise<ParsedMarket[]> {
  const markets = await fetcher.getSportMarkets([sportName]);
  console.log(`[${sportName}] ${markets.length} markets across all events`);
  for (const market of markets.slice(0, 3)) {
    const yes = market.impliedProbability['Yes'];
    const priceStr = typeof yes === 'number' ? ` (Yes: ${yes.toFixed(2)})` : '';
    console.log(`  - ${market.question}${priceStr}`);
  }
  return markets;
}

async function inspectDistribution(): Promise<void> {
  console.log(`Distribution has ${Object.keys(SPORT_LEAGUES).length} sport groups:`);
  for (const [sport, leagues] of Object.entries(SPORT_LEAGUES)) {
    console.log(`  ${sport.padEnd(18)} → ${leagues.length} league codes`);
  }
  console.log();
}

async function multiSportExample(): Promise<void> {
  const events = await fetcher.getSportEvents(['tennis', 'cricket']);
  const seen = new Set<string>();
  const deduped: ParsedSportEvent[] = [];
  for (const e of events) {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      deduped.push(e);
    }
  }
  console.log(`[tennis + cricket] ${deduped.length} unique events`);
}

async function main(): Promise<void> {
  await inspectDistribution();

  await listLeaguesForSport('basketball');
  await listLeaguesForSport('soccer');
  await listLeaguesForSport('mma');
  await listLeaguesForSport('curling');

  console.log();
  await fetchEventsForSport('tennis');
  console.log();
  await fetchMarketsForSport('cricket');
  console.log();
  await multiSportExample();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
