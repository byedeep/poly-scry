import { describe, expect, it } from 'vitest';
import {
  ALL_LEAGUES,
  ALL_LEAGUES_TOKEN,
  expandLeagueInput,
  resolveTagIdsForLeagues,
  LEAGUE_TAG_IDS,
} from '../src/league-resolver.js';
import { UnknownSportError } from '../src/errors.js';

describe('LEAGUE_TAG_IDS', () => {
  it('is frozen', () => {
    expect(Object.isFrozen(LEAGUE_TAG_IDS)).toBe(true);
  });

  it('every value is a non-empty numeric string', () => {
    for (const [league, ids] of Object.entries(LEAGUE_TAG_IDS)) {
      const list = Array.isArray(ids) ? ids : [ids];
      for (const tagId of list) {
        expect(tagId).toMatch(/^\d+$/);
        expect(tagId.length).toBeGreaterThan(0);
      }
    }
  });

  it('has unique keys (no duplicate league names)', () => {
    const keys = Object.keys(LEAGUE_TAG_IDS);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('contains expected major leagues', () => {
    expect(LEAGUE_TAG_IDS.epl).toBe('82');
    expect(LEAGUE_TAG_IDS.nba).toBe('745');
    expect(LEAGUE_TAG_IDS.nfl).toBe('450');
    expect(LEAGUE_TAG_IDS.mlb).toBe('100381');
    expect(LEAGUE_TAG_IDS.nhl).toBe('899');
    expect(LEAGUE_TAG_IDS.ucl).toBe('100977');
    expect(LEAGUE_TAG_IDS.mls).toBe('100100');
    expect(LEAGUE_TAG_IDS.lol).toBe('65');
    expect(LEAGUE_TAG_IDS.ipl).toBe('101977');
  });
});

describe('ALL_LEAGUES', () => {
  it('is frozen and matches LEAGUE_TAG_IDS keys', () => {
    expect(Object.isFrozen(ALL_LEAGUES)).toBe(true);
    expect([...ALL_LEAGUES].sort()).toEqual(Object.keys(LEAGUE_TAG_IDS).sort());
  });
});

describe('ALL_LEAGUES_TOKEN', () => {
  it('is "all"', () => {
    expect(ALL_LEAGUES_TOKEN).toBe('all');
  });
});

describe('expandLeagueInput', () => {
  it('wraps a single string into an array', () => {
    expect(expandLeagueInput('nba')).toEqual(['nba']);
  });

  it('passes through an array unchanged', () => {
    expect(expandLeagueInput(['nba', 'nfl'])).toEqual(['nba', 'nfl']);
  });

  it('normalises case and trims whitespace', () => {
    expect(expandLeagueInput('  NBA ')).toEqual(['nba']);
    expect(expandLeagueInput(['  NFL ', ' Mlb'])).toEqual(['nfl', 'mlb']);
  });

  it('filters out empty strings', () => {
    expect(expandLeagueInput(['', '  ', 'nba'])).toEqual(['nba']);
  });

  it('deduplicates', () => {
    expect(expandLeagueInput(['nba', 'nba', 'NBA'])).toEqual(['nba']);
  });

  it('expands "all" token to ["all"]', () => {
    expect(expandLeagueInput('all')).toEqual(['all']);
  });

  it('expands "*" token to ["all"]', () => {
    expect(expandLeagueInput('*')).toEqual(['all']);
  });

  it('returns empty for empty input', () => {
    expect(expandLeagueInput([])).toEqual([]);
    expect(expandLeagueInput(['', '  '])).toEqual([]);
  });
});

describe('resolveTagIdsForLeagues', () => {
  it('resolves a single known league', () => {
    const result = resolveTagIdsForLeagues('nba');
    expect(result).toEqual([{ league: 'nba', tagId: '745' }]);
  });

  it('resolves multiple leagues', () => {
    const result = resolveTagIdsForLeagues(['nba', 'nfl']);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ league: 'nba', tagId: '745' });
    expect(result[1]).toEqual({ league: 'nfl', tagId: '450' });
  });

  it('resolves "all" to tag_id "1"', () => {
    const result = resolveTagIdsForLeagues('all');
    expect(result).toEqual([{ league: 'all', tagId: '1' }]);
  });

  it('normalises case', () => {
    const result = resolveTagIdsForLeagues('NBA');
    expect(result).toEqual([{ league: 'nba', tagId: '745' }]);
  });

  it('throws UnknownSportError for unknown league', () => {
    expect(() => resolveTagIdsForLeagues('fakeligue')).toThrow(UnknownSportError);
  });

  it('throws UnknownSportError listing all unknown leagues', () => {
    try {
      resolveTagIdsForLeagues(['fakeligue', 'bogus']);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(UnknownSportError);
      const e = err as UnknownSportError;
      expect(e.sportName).toBe('fakeligue, bogus');
      expect(e.availableSports.sort()).toEqual(Object.keys(LEAGUE_TAG_IDS).sort());
      expect(e.message).toContain('"fakeligue"');
      expect(e.message).toContain('"bogus"');
    }
  });

  it('throws even when some leagues are known', () => {
    expect(() => resolveTagIdsForLeagues(['nba', 'fakeligue'])).toThrow(UnknownSportError);
  });

  it('returns empty array for empty input', () => {
    expect(resolveTagIdsForLeagues([])).toEqual([]);
  });

  it('every resolved tagId is unique', () => {
    const result = resolveTagIdsForLeagues(['nba', 'wnba', 'euroleague']);
    const tagIds = result.map((r) => r.tagId);
    expect(new Set(tagIds).size).toBe(tagIds.length);
  });
});
