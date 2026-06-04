import { UnknownSportError } from './errors.js';
import type { SportInput } from './types.js';

export const SPORT_TAG_IDS: Readonly<Record<string, string>> = Object.freeze({
  soccer: '100350',
  esports: '64',
  cricket: '517',
  basketball: '28',
  hockey: '100088',
  tennis: '864',
  rugby: '102193',
});

export const ALL_SPORTS_TOKEN = 'all';

export const ALL_SPORTS: readonly string[] = Object.freeze(
  Object.keys(SPORT_TAG_IDS),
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

export function resolveTagIdsForSports(
  input: SportInput,
): Array<{ sport: string; tagId: string }> {
  const sports = expandSportInput(input);
  if (sports.length === 0) return [];

  const unknown: string[] = [];
  const result: Array<{ sport: string; tagId: string }> = [];
  const seen = new Set<string>();

  for (const sport of sports) {
    const tagId = SPORT_TAG_IDS[sport];
    if (!tagId) {
      unknown.push(sport);
      continue;
    }
    if (seen.has(tagId)) continue;
    seen.add(tagId);
    result.push({ sport, tagId });
  }

  if (unknown.length > 0) {
    const label = unknown.length > 1 ? 'sports' : 'sport';
    throw new UnknownSportError(
      `Unknown ${label}: ${unknown.map((s) => `"${s}"`).join(', ')}`,
      unknown.join(', '),
      Object.keys(SPORT_TAG_IDS),
    );
  }

  return result;
}
