import { UnknownSportError } from './errors.js';
import type { RawSport, SportInput } from './types.js';

export const SPORT_LEAGUES: Readonly<Record<string, readonly string[]>> = {
  basketball: [
    'nba', 'wnba', 'ncaab', 'cbb', 'cwbb', 'euroleague', 'bkcl', 'bkligend',
    'bkseriea', 'bknbl', 'bkcba', 'bkfr1', 'bkarg', 'bkkbl', 'bkvtb', 'bkbbl',
    'bkaba', 'bkbsl', 'bkgr1', 'bkjpn', 'bkfibaqaf', 'bkfibaqam', 'bkfibaqas',
    'bkfibaqeu',
  ],
  soccer: [
    'epl', 'lal', 'ucl', 'uel', 'col', 'mls', 'fl1', 'sea', 'bun', 'efl',
    'efa', 'ere', 'arg', 'itc', 'mex', 'lcs', 'lib', 'sud', 'tur', 'con',
    'cof', 'uef', 'caf', 'rus', 'bra', 'jap', 'ja2', 'kor', 'spl', 'chi',
    'aus', 'ind', 'nor', 'den', 'por', 'cdr', 'dfb', 'cde', 'ssc', 'ukr1',
    'fif', 'fifwc', 'ofc', 'afc', 'acn', 'col1', 'bra2', 'per1', 'bol1',
    'rou1', 'cze1', 'egy1', 'mar1', 'chi1', 'bl2', 'es2', 'fr2', 'elc',
    'itsb', 'j1100', 'j2100', 'ccc', 'aut', 'swe', 'isr', 'srb', 'hun',
    'slo', 'ire', 'bul', 'uwcl',
  ],
  cricket: [
    'ipl', 'odi', 't20', 'abb', 'csa', 'test', 'she', 'sasa', 'lpl', 'psp',
    'kbo', 'crban', 'crint', 'craus', 'creng', 'crnew', 'crind', 'crsou',
    'crpak', 'cruae', 'cru19wc', 'crwpl20', 'crwncl', 'crwt20wcgq',
    'crafgwi20', 'crbtnmlyhkg20', 'cricipl', 'cricpsl', 'criccpl', 'cricsm',
    'cricsa20', 'crict20plw', 'criccsat20w', 'cricwncl', 'cricss',
    'crichkt20w', 'cricbbl', 'crict20blast', 'cricbpl', 'crict20lpl',
    'cricilt20', 'cricmlc', 'criclcl', 'cricnt20c', 'cricthunderbolt',
    'cricpakt20cup', 'cricps', 'crictbcl', 'wbc',
  ],
  american_football: ['nfl', 'cfb'],
  baseball: ['mlb', 'kbo'],
  ice_hockey: ['nhl', 'shl', 'cehl', 'dehl', 'snhl', 'khl', 'ahl', 'wch'],
  tennis: ['atp', 'wta', 'itf'],
  esports: [
    'dota2', 'lol', 'val', 'cs2', 'mlbb', 'ow', 'codmw', 'fifa', 'pubg',
    'r6siege', 'rl', 'hok', 'wildrift', 'sc2', 'sc',
  ],
  rugby: [
    'ruprem', 'rutopft', 'rusixnat', 'rueuchamp', 'ruurc', 'rusrp', 'ruchamp',
  ],
  mma: ['ufc', 'zuffa'],
  table_tennis: ['wttmen'],
  chess: ['chess'],
  lacrosse: ['pll', 'wll'],
  motorsport: ['f1'],
  winter_olympics: ['mwoh', 'wwoh'],
  padel: ['mlp'],
  other: ['powerslap'],
};

export const ALL_SPORTS_TOKEN = 'all';

export const ALL_SPORTS: readonly string[] = Object.freeze(
  Object.keys(SPORT_LEAGUES),
);

export function expandSportInput(input: SportInput): string[] {
  const list = Array.isArray(input) ? input : [input as string];
  const normalized = list
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);

  if (normalized.some((s) => s === ALL_SPORTS_TOKEN || s === '*')) {
    return [...ALL_SPORTS];
  }
  return Array.from(new Set(normalized));
}

export async function fetchSports(
  baseUrl: string,
  fetchFn: typeof fetch,
  timeoutMs: number,
): Promise<RawSport[]> {
  const url = `${baseUrl}/sports`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchFn(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Fetch failed: ${res.status} ${res.statusText} (${url})`);
    }
    return (await res.json()) as RawSport[];
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveSportName(
  _catalog: RawSport[],
  _name: string,
): Promise<string> {
  throw new Error('Not implemented');
}

export function resolveEventIdsForSport(
  catalog: RawSport[],
  sportName: string,
): number[] {
  return resolveEventIdsForSports(catalog, sportName);
}

export function resolveEventIdsForSports(
  catalog: RawSport[],
  input: SportInput,
): number[] {
  const sports = expandSportInput(input);
  if (sports.length === 0) return [];

  const unknown: string[] = [];
  const ids = new Set<number>();

  for (const sport of sports) {
    const leagues = SPORT_LEAGUES[sport];
    if (!leagues) {
      unknown.push(sport);
      continue;
    }
    const leagueSet = new Set(leagues);
    for (const entry of catalog) {
      if (leagueSet.has(entry.sport)) {
        ids.add(entry.id);
      }
    }
  }

  if (unknown.length > 0) {
    const label = unknown.length > 1 ? 'sports' : 'sport';
    throw new UnknownSportError(
      `Unknown ${label}: ${unknown.map((s) => `"${s}"`).join(', ')}`,
      unknown.join(', '),
      Object.keys(SPORT_LEAGUES),
    );
  }

  return [...ids];
}

export function resolveSeriesIdsForSports(
  catalog: RawSport[],
  input: SportInput,
): Array<{ sport: string; seriesId: string }> {
  const sports = expandSportInput(input);
  if (sports.length === 0) return [];

  const unknown: string[] = [];
  const result: Array<{ sport: string; seriesId: string }> = [];
  const seen = new Set<string>();

  for (const sport of sports) {
    const leagues = SPORT_LEAGUES[sport];
    if (!leagues) {
      unknown.push(sport);
      continue;
    }
    const leagueSet = new Set(leagues);
    for (const entry of catalog) {
      if (!leagueSet.has(entry.sport)) continue;
      for (const seriesId of parseSeriesField(entry.series)) {
        const key = `${sport}:${seriesId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        result.push({ sport, seriesId });
      }
    }
  }

  if (unknown.length > 0) {
    const label = unknown.length > 1 ? 'sports' : 'sport';
    throw new UnknownSportError(
      `Unknown ${label}: ${unknown.map((s) => `"${s}"`).join(', ')}`,
      unknown.join(', '),
      Object.keys(SPORT_LEAGUES),
    );
  }

  return result;
}

export function parseSeriesField(raw: string | undefined | null): string[] {
  if (raw == null) return [];
  const trimmed = String(raw).trim();
  if (trimmed.length === 0) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((v) => String(v).trim())
          .filter((s) => s.length > 0);
      }
    } catch {
      void 0;
    }
  }

  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function fuzzyMatchSlug(_slug: string, _input: string): boolean {
  throw new Error('Not implemented');
}

export function fuzzyMatchLabel(_label: string, _input: string): boolean {
  throw new Error('Not implemented');
}
