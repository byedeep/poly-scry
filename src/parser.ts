import type {
  ParsedSportEvent,
  ParsedMarket,
  Series,
  Tag,
  MarketStatus,
} from './types.js';

export function parseMarket(
  _raw: unknown,
  _event: ParsedSportEvent,
  _sportName: string,
): ParsedMarket {
  throw new Error('Not implemented');
}

export function parseEvent(_raw: unknown, _sportName: string): ParsedSportEvent {
  throw new Error('Not implemented');
}

export function parseSeries(_raw: unknown): Series {
  throw new Error('Not implemented');
}

export function parseTag(_raw: unknown): Tag {
  throw new Error('Not implemented');
}

export function parseOutcomes(_raw: string): string[] {
  throw new Error('Not implemented');
}

export function parseOutcomePrices(_raw: string): number[] {
  throw new Error('Not implemented');
}

export function parseClobTokenIds(_raw: string): string[] {
  throw new Error('Not implemented');
}

export function parseNumberOrZero(_raw: unknown): number {
  throw new Error('Not implemented');
}

export function parseNumberOrUndefined(_raw: unknown): number | undefined {
  throw new Error('Not implemented');
}

export function buildImpliedProbability(
  _outcomes: string[],
  _prices: number[],
): Record<string, number> {
  throw new Error('Not implemented');
}

export function deriveMarketStatus(_raw: {
  active: boolean;
  closed: boolean;
  archived: boolean;
  pendingDeployment: boolean;
  deploying: boolean;
}): MarketStatus {
  throw new Error('Not implemented');
}
