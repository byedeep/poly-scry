import { UnknownSportError } from './errors.js';
import type { SportInput } from './types.js';

export const LEAGUE_TAG_IDS: Readonly<Record<string, string | readonly string[]>> = Object.freeze({
  all: '1',

  // Soccer
  epl: '82',
  'la-liga': '780',
  ucl: '100977',
  bundesliga: '1494',
  'serie-a': '101962',
  ligue1: '102070',
  eredivisie: '101735',
  'liga-portugal': '101772',
  mls: '100100',
  brasileirao: '102648',
  'argentine-primera': '102561',
  'liga-mx': '102448',
  'super-lig': '102564',
  'russian-premier-league': '102593',
  'ukrainian-premier-league': '103886',
  'austrian-bundesliga': '104929',
  'serbian-superliga': '104932',
  'hungarian-league': '104933',
  'irish-league': '104935',
  'slovenian-league': '104934',
  'bulgarian-league': '104936',
  allsvenskan: '104930',
  'israeli-league': '104931',
  eliteserien: '102651',
  superliga: '102652',
  'j1-league': '102649',
  'j2-league': '102770',
  'efl-championship': '102643',
  'la-liga2': '102866',
  ligue2: '102871',
  'serie-b': '102870',
  '2-bundesliga': '102864',

  // Cups & Super Cups
  'fa-cup': '102594',
  'efl-cup': '102595',
  'coppa-italia': '102008',
  'coupe-france': '102604',
  'dfb-pokal': '102154',
  supercopa: '103075',
  'leagues-cup': '102449',

  // International Club
  uel: '101787',
  uecl: '102763',
  'copa-lib': '102562',
  'copa-sud': '102563',

  // International
  'world-cup': '102232',
  conmebol: '100787',
  concacaf: '101280',
  uefa: '102544',
  caf: '102540',
  fifa: '102539',
  ofc: '102566',
  afc: '101680',
  ccc: '104343',

  // Basketball
  nba: '745',
  wnba: '100254',
  euroleague: '102669',
  ncaam: '100149',
  ncaa: '101178',
  wcbb: '102003',
  vtb: '104344',
  'bbl-ger': '104345',
  aba: '104346',
  bsl: '104347',
  'greek-league': '104348',
  'b-league': '104349',
  'fiba-q-africa': '104350',
  'fiba-q-americas': '104351',
  'fiba-q-asia': '104352',
  'fiba-q-europe': '104353',

  // Hockey
  nhl: '899',
  khl: '102908',
  ahl: '102907',
  shl: '102906',
  del: '102909',
  'czech-extraliga': '102910',
  'swiss-nl': '100642',
  'iihf-wc': '102151',
  'olympic-hockey-m': '103666',
  'olympic-hockey-w': '103667',

  // American Football
  nfl: '450',
  cfb: '100351',

  // Baseball
  mlb: '100381',
  wbc: '10063',

  // Combat Sports
  zuffa: '683',
  'power-slap': '104084',

  // Lacrosse
  pll: '102392',
  wll: '103911',

  // Table Tennis
  wtt: '103767',

  // Pickleball
  mlp: '102471',

  // Soccer Women
  wucl: '103885',

  // Esports
  lol: '65',
  dota2: '102366',
  cs2: '100780',
  valorant: '101672',
  cod: '100230',
  mlbb: '102750',
  eafc: '102751',
  overwatch: '102753',
  pubg: '102754',
  r6: '102755',
  'rocket-league': '102756',
  hok: '102757',
  sc2: '102758',
  scbw: '102759',
  'wild-rift': '102752',

  // Cricket
  ipl: '101977',
  bbl: '102813',
  sa20: '102814',
  t20: '102810',
  odi: '102815',
  test: '102842',
  lpl: '102812',
  'psl-cricket': '102811',
  'intl-cricket': '102803',
  'aus-cricket': '102946',
  'eng-cricket': '102944',
  'nz-cricket': '102949',
  'ind-cricket': '102943',
  'sa-cricket': '102947',
  'pak-cricket': '102945',
  'uae-cricket': '102948',
  'ban-cricket': '103014',
  'u19-wc': '103178',
  wt20: '103179',
  wncl: '103180',
  'wt20-wcq': '103183',
  'afg-t20': '103181',
  't20-asia': '103182',
  'hk-t20': '104072',
  'pak-t20-cup': '104073',
  'nepal-t20': '104204',
  't10-thunder': '104206',
  llc: '104203',
  t10: '104447',
  psl: '103805',
  cpl: '103808',
  'bpl-cricket': '103809',
  smat: '103810',
  ilt20: '103812',
  'mlc-cricket': '103813',
  'csa-t20': '102808',
  'sheffield-shield': '102817',

  // Rugby
  rugby: '102193',
  'prem-rugby': '103054',
  top14: '103055',
  'six-nations': '103111',
  'champions-cup': '103113',
  urc: '103112',
  'super-rugby': '103114',
  'currie-cup': '103115',
});

export const ALL_LEAGUES_TOKEN = 'all';

export const ALL_LEAGUES: readonly string[] = Object.freeze(
  Object.keys(LEAGUE_TAG_IDS),
);

export function expandLeagueInput(input: SportInput): string[] {
  const list = Array.isArray(input) ? input : [input as string];
  const normalized = list
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);

  if (normalized.some((s) => s === 'all' || s === '*')) {
    return ['all'];
  }
  return Array.from(new Set(normalized));
}

export function resolveTagIdsForLeagues(
  input: SportInput,
): Array<{ league: string; tagId: string }> {
  const leagues = expandLeagueInput(input);
  if (leagues.length === 0) return [];

  const unknown: string[] = [];
  const result: Array<{ league: string; tagId: string }> = [];
  const seen = new Set<string>();

  for (const league of leagues) {
    const ids = LEAGUE_TAG_IDS[league];
    if (!ids) {
      unknown.push(league);
      continue;
    }
    for (const tagId of Array.isArray(ids) ? ids : [ids]) {
      if (seen.has(tagId)) continue;
      seen.add(tagId);
      result.push({ league, tagId });
    }
  }

  if (unknown.length > 0) {
    const label = unknown.length > 1 ? 'leagues' : 'league';
    throw new UnknownSportError(
      `Unknown ${label}: ${unknown.map((s) => `"${s}"`).join(', ')}`,
      unknown.join(', '),
      Object.keys(LEAGUE_TAG_IDS),
    );
  }

  return result;
}
