import { describe, expect, it } from 'vitest';
import {
  ALL_SPORTS,
  ALL_SPORTS_TOKEN,
  expandSportInput,
  resolveTagIdsForSports,
  SPORT_TAG_IDS,
} from '../src/sports-resolver.js';
import { UnknownSportError } from '../src/errors.js';

describe('SPORT_TAG_IDS', () => {
  it('is frozen', () => {
    expect(Object.isFrozen(SPORT_TAG_IDS)).toBe(true);
  });

  it('contains all expected sports', () => {
    expect(Object.keys(SPORT_TAG_IDS).sort()).toEqual(
      [
        'all',
        'american-football',
        'baseball',
        'basketball',
        'chess',
        'cricket',
        'esports',
        'hockey',
        'lacrosse',
        'mma',
        'motorsport',
        'rugby',
        'soccer',
        'tennis',
      ].sort(),
    );
  });

  it('every value is a non-empty numeric string or array of numeric strings', () => {
    for (const [sport, ids] of Object.entries(SPORT_TAG_IDS)) {
      const list = Array.isArray(ids) ? ids : [ids];
      for (const tagId of list) {
        expect(tagId).toMatch(/^\d+$/);
        expect(tagId.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('ALL_SPORTS', () => {
  it('is frozen and matches SPORT_TAG_IDS keys', () => {
    expect(Object.isFrozen(ALL_SPORTS)).toBe(true);
    expect([...ALL_SPORTS].sort()).toEqual(Object.keys(SPORT_TAG_IDS).sort());
  });
});

describe('ALL_SPORTS_TOKEN', () => {
  it('is "all"', () => {
    expect(ALL_SPORTS_TOKEN).toBe('all');
  });
});

describe('expandSportInput', () => {
  it('wraps a single string into an array', () => {
    expect(expandSportInput('basketball')).toEqual(['basketball']);
  });

  it('passes through an array unchanged', () => {
    expect(expandSportInput(['tennis', 'cricket'])).toEqual(['tennis', 'cricket']);
  });

  it('normalises case and trims whitespace', () => {
    expect(expandSportInput('  Basketball ')).toEqual(['basketball']);
    expect(expandSportInput(['  TENNIS ', ' Cricket'])).toEqual(['tennis', 'cricket']);
  });

  it('filters out empty strings', () => {
    expect(expandSportInput(['', '  ', 'tennis'])).toEqual(['tennis']);
  });

  it('deduplicates', () => {
    expect(expandSportInput(['tennis', 'tennis', 'TENNIS'])).toEqual(['tennis']);
  });

  it('expands "all" token to ["all"] (tag_id 1)', () => {
    expect(expandSportInput('all')).toEqual(['all']);
  });

  it('expands "*" token to ["all"] (tag_id 1)', () => {
    expect(expandSportInput('*')).toEqual(['all']);
  });

  it('expands "all" inside an array to ["all"]', () => {
    expect(expandSportInput(['all'])).toEqual(['all']);
  });

  it('returns empty for empty input', () => {
    expect(expandSportInput([])).toEqual([]);
    expect(expandSportInput(['', '  '])).toEqual([]);
  });
});

describe('resolveTagIdsForSports', () => {
  it('resolves a single known sport', () => {
    const result = resolveTagIdsForSports('tennis');
    expect(result).toEqual([{ sport: 'tennis', tagId: SPORT_TAG_IDS.tennis }]);
  });

  it('resolves a multi-tag sport', () => {
    const result = resolveTagIdsForSports('basketball');
    expect(result).toHaveLength(4);
    expect(result.map((r) => r.sport)).toEqual(['basketball', 'basketball', 'basketball', 'basketball']);
    expect(result.map((r) => r.tagId).sort()).toEqual(
      (SPORT_TAG_IDS.basketball as readonly string[]).slice().sort(),
    );
  });

  it('resolves multiple sports', () => {
    const result = resolveTagIdsForSports(['tennis', 'cricket']);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ sport: 'tennis', tagId: SPORT_TAG_IDS.tennis });
    expect(result[1]).toEqual({ sport: 'cricket', tagId: SPORT_TAG_IDS.cricket });
  });

  it('resolves "all" to tag_id 1', () => {
    const result = resolveTagIdsForSports('all');
    expect(result).toEqual([{ sport: 'all', tagId: '1' }]);
  });

  it('deduplicates input sports but preserves all distinct tagIds', () => {
    const result = resolveTagIdsForSports(['basketball', 'basketball']);
    expect(result).toHaveLength(4);
    expect(result.map((r) => r.tagId).sort()).toEqual(
      (SPORT_TAG_IDS.basketball as readonly string[]).slice().sort(),
    );
  });

  it('normalises case', () => {
    const result = resolveTagIdsForSports('TENNIS');
    expect(result).toEqual([{ sport: 'tennis', tagId: SPORT_TAG_IDS.tennis }]);
  });

  it('throws UnknownSportError for a single unknown sport', () => {
    expect(() => resolveTagIdsForSports('curling')).toThrow(UnknownSportError);
  });

  it('throws UnknownSportError listing all unknown sports', () => {
    try {
      resolveTagIdsForSports(['curling', 'bowling']);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(UnknownSportError);
      const e = err as UnknownSportError;
      expect(e.sportName).toBe('curling, bowling');
      expect(e.availableSports.sort()).toEqual(Object.keys(SPORT_TAG_IDS).sort());
      expect(e.message).toContain('"curling"');
      expect(e.message).toContain('"bowling"');
    }
  });

  it('throws even when some sports are known', () => {
    expect(() => resolveTagIdsForSports(['tennis', 'curling'])).toThrow(UnknownSportError);
  });

  it('returns empty array for empty input', () => {
    expect(resolveTagIdsForSports([])).toEqual([]);
  });

  it('every resolved tagId is unique', () => {
    const result = resolveTagIdsForSports(['basketball', 'hockey', 'tennis']);
    const tagIds = result.map((r) => r.tagId);
    expect(new Set(tagIds).size).toBe(tagIds.length);
  });
});
