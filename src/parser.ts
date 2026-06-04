import { ParseError } from './errors.js';
import type {
  MarketStatus,
  ParsedMarket,
  ParsedSportEvent,
  Series,
  Tag,
} from './types.js';

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

function asStringOptional(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value === 'string') return value.length > 0 ? value : undefined;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return undefined;
}

function asBool(value: unknown): boolean {
  return value === true;
}

function asNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function asNumberOptional(value: unknown): number | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function safeJsonParse(raw: string, field: string, marketId: string): unknown {
  try {
    return JSON.parse(raw);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new ParseError(
      `Failed to JSON.parse field "${field}" on market ${marketId}: ${reason}`,
      field,
      marketId,
      raw,
    );
  }
}

export function parseOutcomes(raw: string, marketId = 'unknown'): string[] {
  if (raw == null || raw === '') return [];
  const parsed = safeJsonParse(raw, 'outcomes', marketId);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((v) => (typeof v === 'string' ? v : String(v)));
}

export function parseOutcomePrices(
  raw: string,
  marketId = 'unknown',
): number[] {
  if (raw == null || raw === '') return [];
  const parsed = safeJsonParse(raw, 'outcomePrices', marketId);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((v) => asNumber(v));
}

export function parseClobTokenIds(
  raw: string,
  marketId = 'unknown',
): string[] {
  if (raw == null || raw === '') return [];
  const parsed = safeJsonParse(raw, 'clobTokenIds', marketId);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((v) => (typeof v === 'string' ? v : String(v)));
}

export function parseNumberOrZero(raw: unknown): number {
  return asNumber(raw);
}

export function parseNumberOrUndefined(raw: unknown): number | undefined {
  return asNumberOptional(raw);
}

export function buildImpliedProbability(
  outcomes: string[],
  prices: number[],
): Record<string, number> {
  const result: Record<string, number> = {};
  const len = Math.min(outcomes.length, prices.length);
  for (let i = 0; i < len; i++) {
    const outcome = outcomes[i];
    if (outcome == null) continue;
    result[outcome] = prices[i] ?? 0;
  }
  return result;
}

export function deriveMarketStatus(raw: {
  active: boolean;
  closed: boolean;
  archived: boolean;
  pendingDeployment: boolean;
  deploying: boolean;
}): MarketStatus {
  if (raw.archived) return 'archived';
  if (raw.closed) return 'closed';
  if (raw.pendingDeployment || raw.deploying) return 'pending';
  if (raw.active) return 'active';
  return 'unknown';
}

export function parseTag(raw: unknown): Tag {
  const obj = asRecord(raw);
  return {
    id: asString(obj.id),
    label: asString(obj.label),
    slug: asString(obj.slug),
    forceShow: asBool(obj.forceShow),
    updatedAt: asString(obj.updatedAt),
    requiresTranslation: asBool(obj.requiresTranslation),
  };
}

export function parseSeries(raw: unknown): Series {
  const obj = asRecord(raw);
  const series: Series = {
    id: asString(obj.id),
    ticker: asString(obj.ticker),
    slug: asString(obj.slug),
    title: asString(obj.title),
    seriesType: asString(obj.seriesType),
    recurrence: asString(obj.recurrence),
    layout: asString(obj.layout),
    active: asBool(obj.active),
    closed: asBool(obj.closed),
    archived: asBool(obj.archived),
    new: asBool(obj.new),
    featured: asBool(obj.featured),
    restricted: asBool(obj.restricted),
    publishedAt: asString(obj.publishedAt),
    createdBy: asString(obj.createdBy),
    updatedBy: asString(obj.updatedBy),
    createdAt: asString(obj.createdAt),
    updatedAt: asString(obj.updatedAt),
    commentsEnabled: asBool(obj.commentsEnabled),
    competitive: asString(obj.competitive),
    volume24hr: asNumber(obj.volume24hr),
    startDate: asString(obj.startDate),
    commentCount: asNumber(obj.commentCount),
    requiresTranslation: asBool(obj.requiresTranslation),
  };
  const image = asStringOptional(obj.image);
  if (image !== undefined) series.image = image;
  const icon = asStringOptional(obj.icon);
  if (icon !== undefined) series.icon = icon;
  const description = asStringOptional(obj.description);
  if (description !== undefined) series.description = description;
  const volume = asNumberOptional(obj.volume);
  if (volume !== undefined) series.volume = volume;
  const liquidity = asNumberOptional(obj.liquidity);
  if (liquidity !== undefined) series.liquidity = liquidity;
  return series;
}

export function parseEvent(raw: unknown, sportName: string): ParsedSportEvent {
  const obj = asRecord(raw);
  const seriesArr = asArray(obj.series).map(parseSeries);
  const tagsArr = asArray(obj.tags).map(parseTag);

  const eventShell: ParsedSportEvent = {
    id: asString(obj.id),
    ticker: asString(obj.ticker),
    slug: asString(obj.slug),
    title: asString(obj.title),
    description: asString(obj.description),
    category: asString(obj.category),
    sport: sportName,
    startDate: asString(obj.startDate),
    endDate: asString(obj.endDate),
    creationDate: asString(obj.creationDate),
    active: asBool(obj.active),
    closed: asBool(obj.closed),
    archived: asBool(obj.archived),
    featured: asBool(obj.featured),
    restricted: asBool(obj.restricted),
    enableNegRisk: asBool(obj.enableNegRisk),
    negRiskAugmented: asBool(obj.negRiskAugmented),
    cyom: asBool(obj.cyom),
    pendingDeployment: asBool(obj.pendingDeployment),
    deploying: asBool(obj.deploying),
    volume: asNumber(obj.volume),
    volume24hr: asNumber(obj.volume24hr),
    volume1wk: asNumber(obj.volume1wk),
    volume1mo: asNumber(obj.volume1mo),
    volume1yr: asNumber(obj.volume1yr),
    liquidity: asNumber(obj.liquidity),
    liquidityAmm: asNumber(obj.liquidityAmm),
    liquidityClob: asNumber(obj.liquidityClob),
    openInterest: asNumber(obj.openInterest),
    competitive: asNumber(obj.competitive),
    image: asString(obj.image),
    icon: asString(obj.icon),
    markets: [],
    series: seriesArr,
    tags: tagsArr,
    commentCount: asNumber(obj.commentCount),
    showAllOutcomes: asBool(obj.showAllOutcomes),
    showMarketImages: asBool(obj.showMarketImages),
    requiresTranslation: asBool(obj.requiresTranslation),
    createdAt: asString(obj.createdAt),
    updatedAt: asString(obj.updatedAt),
    published_at: asString(obj.published_at),
    sortBy: asString(obj.sortBy),
    new: asBool(obj.new),
  };

  const subcategory = asStringOptional(obj.subcategory);
  if (subcategory !== undefined) eventShell.subcategory = subcategory;
  const closedTime = asStringOptional(obj.closedTime);
  if (closedTime !== undefined) eventShell.closedTime = closedTime;
  const resolutionSource = asStringOptional(obj.resolutionSource);
  if (resolutionSource !== undefined)
    eventShell.resolutionSource = resolutionSource;
  const seriesSlug = asStringOptional(obj.seriesSlug);
  if (seriesSlug !== undefined) eventShell.seriesSlug = seriesSlug;
  const commentsEnabled = obj.commentsEnabled;
  if (typeof commentsEnabled === 'boolean')
    eventShell.commentsEnabled = commentsEnabled;
  const updatedBy = asStringOptional(obj.updatedBy);
  if (updatedBy !== undefined) eventShell.updatedBy = updatedBy;
  const eventMetadata = asRecord(obj.eventMetadata);
  if (Object.keys(eventMetadata).length > 0) {
    eventShell.eventMetadata = {
      context_requires_regen: asBool(
        eventMetadata.context_requires_regen,
      ),
    };
  }

  const markets = asArray(obj.markets).map((m) =>
    parseMarket(m, eventShell, sportName),
  );
  eventShell.markets = markets;

  return eventShell;
}

export function parseMarket(
  raw: unknown,
  event: ParsedSportEvent,
  sportName: string,
): ParsedMarket {
  const obj = asRecord(raw);
  const marketId = asString(obj.id) || 'unknown';

  const outcomesRaw = asString(obj.outcomes);
  const pricesRaw = asString(obj.outcomePrices);
  const clobRaw = asString(obj.clobTokenIds);

  const outcomes = parseOutcomes(outcomesRaw, marketId);
  const outcomePrices = parseOutcomePrices(pricesRaw, marketId);
  const clobTokenIds = parseClobTokenIds(clobRaw, marketId);

  const impliedProbability = buildImpliedProbability(
    outcomes,
    outcomePrices,
  );
  const marketStatus = deriveMarketStatus({
    active: asBool(obj.active),
    closed: asBool(obj.closed),
    archived: asBool(obj.archived),
    pendingDeployment: asBool(obj.pendingDeployment),
    deploying: asBool(obj.deploying),
  });

  const market: ParsedMarket = {
    id: marketId,
    conditionId: asString(obj.conditionId),
    slug: asString(obj.slug),
    question: asString(obj.question),
    description: asString(obj.description),
    category: asString(obj.category),
    sport: sportName,
    eventId: event.id,
    eventTitle: event.title,
    eventSlug: event.slug,
    series: event.series,
    impliedProbability,
    marketStatus,
    outcomes,
    outcomePrices,
    clobTokenIds,
    endDate: asString(obj.endDate),
    endDateIso: asString(obj.endDateIso),
    closedTime: asString(obj.closedTime),
    active: asBool(obj.active),
    closed: asBool(obj.closed),
    archived: asBool(obj.archived),
    featured: asBool(obj.featured),
    restricted: asBool(obj.restricted),
    marketType: asString(obj.marketType),
    enableOrderBook: asBool(obj.enableOrderBook),
    negRiskOther: asBool(obj.negRiskOther),
    cyom: asBool(obj.cyom),
    approved: asBool(obj.approved),
    ready: asBool(obj.ready),
    funded: asBool(obj.funded),
    fpmmLive: asBool(obj.fpmmLive),
    pendingDeployment: asBool(obj.pendingDeployment),
    deploying: asBool(obj.deploying),
    rfqEnabled: asBool(obj.rfqEnabled),
    holdingRewardsEnabled: asBool(obj.holdingRewardsEnabled),
    feesEnabled: asBool(obj.feesEnabled),
    clearBookOnStart: asBool(obj.clearBookOnStart),
    manualActivation: asBool(obj.manualActivation),
    lastTradePrice: asNumber(obj.lastTradePrice),
    bestBid: asNumber(obj.bestBid),
    bestAsk: asNumber(obj.bestAsk),
    spread: asNumber(obj.spread),
    oneDayPriceChange: asNumber(obj.oneDayPriceChange),
    oneHourPriceChange: asNumber(obj.oneHourPriceChange),
    oneWeekPriceChange: asNumber(obj.oneWeekPriceChange),
    oneMonthPriceChange: asNumber(obj.oneMonthPriceChange),
    oneYearPriceChange: asNumber(obj.oneYearPriceChange),
    volume: asNumber(obj.volume),
    volumeNum: asNumber(obj.volumeNum),
    volume24hr: asNumber(obj.volume24hr),
    volume1wk: asNumber(obj.volume1wk),
    volume1mo: asNumber(obj.volume1mo),
    volume1yr: asNumber(obj.volume1yr),
    volume1wkAmm: asNumber(obj.volume1wkAmm),
    volume1moAmm: asNumber(obj.volume1moAmm),
    volume1yrAmm: asNumber(obj.volume1yrAmm),
    volume1wkClob: asNumber(obj.volume1wkClob),
    volume1moClob: asNumber(obj.volume1moClob),
    volume1yrClob: asNumber(obj.volume1yrClob),
    liquidity: asNumber(obj.liquidity),
    liquidityNum: asNumber(obj.liquidityNum),
    liquidityAmm: asNumber(obj.liquidityAmm),
    competitive: asNumber(obj.competitive),
    rewardsMinSize: asNumber(obj.rewardsMinSize),
    rewardsMaxSpread: asNumber(obj.rewardsMaxSpread),
    fee: asString(obj.fee),
    umaResolutionStatuses: asString(obj.umaResolutionStatuses),
    image: asString(obj.image),
    icon: asString(obj.icon),
    marketMakerAddress: asString(obj.marketMakerAddress),
    creator: asString(obj.creator),
    updatedBy: asNumber(obj.updatedBy),
    createdAt: asString(obj.createdAt),
    updatedAt: asString(obj.updatedAt),
    wideFormat: asBool(obj.wideFormat),
    new: asBool(obj.new),
    sentDiscord: asBool(obj.sentDiscord),
    pagerDutyNotificationEnabled: asBool(obj.pagerDutyNotificationEnabled),
    hasReviewedDates: asBool(obj.hasReviewedDates),
    readyForCron: asBool(obj.readyForCron),
    requiresTranslation: asBool(obj.requiresTranslation),
  };

  const subcategory = asStringOptional(obj.subcategory);
  if (subcategory !== undefined) market.subcategory = subcategory;
  const startDate = asStringOptional(obj.startDate);
  if (startDate !== undefined) market.startDate = startDate;
  const startDateIso = asStringOptional(obj.startDateIso);
  if (startDateIso !== undefined) market.startDateIso = startDateIso;
  const umaEndDate = asStringOptional(obj.umaEndDate);
  if (umaEndDate !== undefined) market.umaEndDate = umaEndDate;
  const umaEndDateIso = asStringOptional(obj.umaEndDateIso);
  if (umaEndDateIso !== undefined) market.umaEndDateIso = umaEndDateIso;
  const secondsDelay = asNumberOptional(obj.secondsDelay);
  if (secondsDelay !== undefined) market.secondsDelay = secondsDelay;
  const resolutionSource = asStringOptional(obj.resolutionSource);
  if (resolutionSource !== undefined)
    market.resolutionSource = resolutionSource;
  const resolvedBy = asStringOptional(obj.resolvedBy);
  if (resolvedBy !== undefined) market.resolvedBy = resolvedBy;
  const umaResolutionStatus = asStringOptional(obj.umaResolutionStatus);
  if (umaResolutionStatus !== undefined)
    market.umaResolutionStatus = umaResolutionStatus;
  if ('feeType' in obj) {
    market.feeType = obj.feeType;
  }
  const questionID = asStringOptional(obj.questionID);
  if (questionID !== undefined) market.questionID = questionID;
  const groupItemTitle = asStringOptional(obj.groupItemTitle);
  if (groupItemTitle !== undefined) market.groupItemTitle = groupItemTitle;
  const groupItemThreshold = asStringOptional(obj.groupItemThreshold);
  if (groupItemThreshold !== undefined)
    market.groupItemThreshold = groupItemThreshold;
  const submittedBy = asStringOptional(obj.submitted_by);
  if (submittedBy !== undefined) market.submitted_by = submittedBy;
  const twitterCardLocation = asStringOptional(obj.twitterCardLocation);
  if (twitterCardLocation !== undefined)
    market.twitterCardLocation = twitterCardLocation;
  const twitterCardLastRefreshed = asStringOptional(
    obj.twitterCardLastRefreshed,
  );
  if (twitterCardLastRefreshed !== undefined)
    market.twitterCardLastRefreshed = twitterCardLastRefreshed;
  const twitterCardLastValidated = asStringOptional(
    obj.twitterCardLastValidated,
  );
  if (twitterCardLastValidated !== undefined)
    market.twitterCardLastValidated = twitterCardLastValidated;
  const mailchimpTag = asStringOptional(obj.mailchimpTag);
  if (mailchimpTag !== undefined) market.mailchimpTag = mailchimpTag;
  const categoryMailchimpTag = asStringOptional(obj.categoryMailchimpTag);
  if (categoryMailchimpTag !== undefined)
    market.categoryMailchimpTag = categoryMailchimpTag;

  const firstSeries = event.series[0];
  if (firstSeries) {
    market.league = firstSeries.title || firstSeries.slug || firstSeries.ticker;
  }

  return market;
}
