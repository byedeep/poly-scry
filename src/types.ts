export interface Series {
  id: string;
  ticker: string;
  slug: string;
  title: string;
  seriesType: string;
  recurrence: string;
  image?: string;
  icon?: string;
  layout: string;
  active: boolean;
  closed: boolean;
  archived: boolean;
  new: boolean;
  featured: boolean;
  restricted: boolean;
  publishedAt: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  commentsEnabled: boolean;
  competitive: string;
  volume24hr: number;
  startDate: string;
  commentCount: number;
  requiresTranslation: boolean;
  description?: string;
  volume?: number;
  liquidity?: number;
}

export interface Tag {
  id: string;
  label: string;
  slug: string;
  forceShow: boolean;
  updatedAt: string;
  requiresTranslation: boolean;
}

export interface SportMeta {
  tagId: string;
  label: string;
  slug: string;
  image?: string;
  icon?: string;
}

export type MarketStatus =
  | 'active'
  | 'closed'
  | 'archived'
  | 'pending'
  | 'unknown';

export interface ParsedSportEvent {
  id: string;
  ticker: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  subcategory?: string;

  sport: string;

  startDate: string;
  endDate: string;
  creationDate: string;
  closedTime?: string;

  active: boolean;
  closed: boolean;
  archived: boolean;
  featured: boolean;
  restricted: boolean;
  enableNegRisk: boolean;
  negRiskAugmented: boolean;
  cyom: boolean;
  pendingDeployment: boolean;
  deploying: boolean;

  volume: number;
  volume24hr: number;
  volume1wk: number;
  volume1mo: number;
  volume1yr: number;
  liquidity: number;
  liquidityAmm: number;
  liquidityClob: number;
  openInterest: number;
  competitive: number;

  resolutionSource?: string;

  image: string;
  icon: string;

  markets: ParsedMarket[];
  series: Series[];
  tags: Tag[];
  seriesSlug?: string;

  commentCount: number;
  showAllOutcomes: boolean;
  showMarketImages: boolean;
  commentsEnabled?: boolean;
  requiresTranslation: boolean;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
  published_at: string;
  eventMetadata?: { context_requires_regen: boolean };
  sortBy: string;
  new: boolean;
}

export interface ParsedMarket {
  id: string;
  conditionId: string;
  slug: string;
  question: string;
  description: string;
  category: string;
  subcategory?: string;

  sport: string;
  eventId: string;
  eventTitle: string;
  eventSlug: string;
  series: Series[];
  league?: string;
  impliedProbability: Record<string, number>;
  marketStatus: MarketStatus;

  outcomes: string[];
  outcomePrices: number[];
  clobTokenIds: string[];

  startDate?: string;
  endDate: string;
  endDateIso: string;
  startDateIso?: string;
  closedTime: string;
  umaEndDate?: string;
  umaEndDateIso?: string;

  active: boolean;
  closed: boolean;
  archived: boolean;
  featured: boolean;
  restricted: boolean;
  marketType: string;
  enableOrderBook: boolean;
  negRiskOther: boolean;
  cyom: boolean;
  approved: boolean;
  ready: boolean;
  funded: boolean;
  fpmmLive: boolean;
  pendingDeployment: boolean;
  deploying: boolean;
  rfqEnabled: boolean;
  holdingRewardsEnabled: boolean;
  feesEnabled: boolean;
  clearBookOnStart: boolean;
  manualActivation: boolean;

  lastTradePrice: number;
  bestBid: number;
  bestAsk: number;
  spread: number;
  oneDayPriceChange: number;
  oneHourPriceChange: number;
  oneWeekPriceChange: number;
  oneMonthPriceChange: number;
  oneYearPriceChange: number;

  volume: number;
  volumeNum: number;
  volume24hr: number;
  volume1wk: number;
  volume1mo: number;
  volume1yr: number;
  volume1wkAmm: number;
  volume1moAmm: number;
  volume1yrAmm: number;
  volume1wkClob: number;
  volume1moClob: number;
  volume1yrClob: number;
  liquidity: number;
  liquidityNum: number;
  liquidityAmm: number;
  competitive: number;

  rewardsMinSize: number;
  rewardsMaxSpread: number;
  fee: string;
  feeType?: unknown;

  resolutionSource?: string;
  resolvedBy?: string;
  umaResolutionStatus?: string;
  umaResolutionStatuses: string;

  image: string;
  icon: string;

  marketMakerAddress: string;
  creator: string;
  questionID?: string;
  groupItemTitle?: string;
  groupItemThreshold?: string;
  submitted_by?: string;
  updatedBy: number;
  createdAt: string;
  updatedAt: string;
  wideFormat: boolean;
  new: boolean;
  sentDiscord: boolean;
  pagerDutyNotificationEnabled: boolean;
  hasReviewedDates: boolean;
  readyForCron: boolean;
  secondsDelay?: number;
  requiresTranslation: boolean;
  twitterCardLocation?: string;
  twitterCardLastRefreshed?: string;
  twitterCardLastValidated?: string;
  mailchimpTag?: string;
  categoryMailchimpTag?: string;
}

export interface RawSport {
  id: number;
  sport: string;
  image: string;
  resolution: string;
  ordering: string;
  tags: string;
  series: string;
  createdAt: string;
}

import type { Logger, LogLevel } from './logger.js';

export type SportInput = string | readonly string[];

export interface RawEventEnvelope {
  sport: string;
  seriesId: string;
  raw: unknown;
}

export interface SportMarketFetcherOptions {
  baseUrl?: string;
  cacheTtlMs?: number;
  pageSize?: number;
  activeOnly?: boolean;
  includeClosed?: boolean;
  timeoutMs?: number;
  fetch?: typeof fetch;
  debug?: boolean;
  logLevel?: LogLevel;
  logger?: Logger;
}
