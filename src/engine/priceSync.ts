import type { ISODate, ISOTimestamp, SupplementItem, UserProfile } from '../db/types.ts';
import { toISODate } from '../utils/dates.ts';
import { monthlyCost } from './nutritionEngine.ts';

/** Weekly market prices. Feed format: DATA_SCHEMA.md section 5. A price the user typed is never touched. */

type Currency = UserProfile['currency'];
export type PriceSource = NonNullable<SupplementItem['priceSource']>;

export const SYNC_INTERVAL_DAYS = 7;
const DAY_MS = 86_400_000;
const MAX_PRICE = 1_000_000;
const MAX_SERVINGS = 1000;
const MAX_NOTE_LENGTH = 80;

/** Rows from before `priceSource`: only an untouched built-in estimate may be replaced. */
export const priceSourceOf = ({ priceSource, isPriceEstimate }: SupplementItem): PriceSource =>
  priceSource ?? (isPriceEstimate ? 'estimate' : 'user');

/** Never synced, 7 days ago or more, or a date that makes no sense. */
export function shouldSyncPrices(lastPriceSyncAt: ISOTimestamp | undefined, now: Date): boolean {
  const elapsed = now.getTime() - Date.parse(lastPriceSyncAt ?? '');
  return !(elapsed >= 0 && elapsed < SYNC_INTERVAL_DAYS * DAY_MS);
}

export const nextPriceSyncAt = (lastPriceSyncAt: ISOTimestamp): ISOTimestamp =>
  new Date(Date.parse(lastPriceSyncAt) + SYNC_INTERVAL_DAYS * DAY_MS).toISOString();

export function isFeedUrl(url: string | undefined): url is string {
  try {
    return new URL(url ?? '').protocol === 'https:';
  } catch {
    return false;
  }
}

export interface MarketPrice {
  id: string;
  packPrice: number;
  packServings: number;
  currency: Currency;
  noteAr?: string;
}

export interface MarketFeed {
  updatedAt: ISODate;
  prices: MarketPrice[];
  /** Entries that failed the checks. */
  rejected: number;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const inRange = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max;

function parsePrice(value: unknown): MarketPrice | undefined {
  if (!isObject(value)) return undefined;
  const { id, packPrice, packServings, currency, noteAr } = value;
  if (typeof id !== 'string' || id === '') return undefined;
  if (!inRange(packPrice, MAX_PRICE) || !inRange(packServings, MAX_SERVINGS)) return undefined;
  if (currency !== 'EGP' && currency !== 'USD') return undefined;
  const note = typeof noteAr === 'string' ? noteAr.trim().slice(0, MAX_NOTE_LENGTH) : '';
  return { id, packPrice, packServings, currency, ...(note ? { noteAr: note } : {}) };
}

/** `undefined` when this is not a price feed at all. */
export function parseMarketFeed(payload: unknown, now: Date): MarketFeed | undefined {
  if (!isObject(payload) || payload.version !== 1 || !Array.isArray(payload.prices)) return undefined;
  const { updatedAt } = payload;
  if (typeof updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(updatedAt) || Number.isNaN(Date.parse(updatedAt))) {
    return undefined;
  }
  const today = toISODate(now);
  const date = updatedAt.slice(0, 10);
  const parsed = payload.prices.map(parsePrice);
  const prices = parsed.filter((price) => price !== undefined);
  return { updatedAt: date > today ? today : date, prices, rejected: parsed.length - prices.length };
}

export interface FeedResult {
  /** Every supplement, in the same order. */
  supplements: SupplementItem[];
  /** The ones to write back. */
  changed: SupplementItem[];
  /** Got a new price. */
  updatedIds: string[];
  /** Kept the user's price. */
  protectedIds: string[];
  /** Bad entries, and good ones in another currency. */
  rejected: number;
}

function withPrice(item: SupplementItem, price: Omit<MarketPrice, 'id'>, source: PriceSource, date?: ISODate): SupplementItem {
  const { marketPriceNoteAr: _note, priceUpdatedAt: _date, ...rest } = item;
  const next: SupplementItem = {
    ...rest,
    packPrice: price.packPrice,
    packServings: price.packServings,
    priceCurrency: price.currency,
    priceSource: source,
    isPriceEstimate: source === 'estimate',
    ...(date ? { priceUpdatedAt: date } : {}),
    ...(price.noteAr ? { marketPriceNoteAr: price.noteAr } : {}),
  };
  return { ...next, monthlyCostEst: monthlyCost(next, price.currency) ?? 0 };
}

/**
 * `currency` is the profile's, for rows that never had a price. `undefined` when the payload is not a feed,
 * or has nothing usable in it.
 */
export function applyMarketPriceFeed(
  supplements: readonly SupplementItem[],
  payload: unknown,
  { currency = 'EGP', now = new Date() }: { currency?: Currency; now?: Date } = {},
): FeedResult | undefined {
  const feed = parseMarketFeed(payload, now);
  if (!feed || feed.prices.length === 0) return undefined;
  const result: FeedResult = { supplements: [], changed: [], updatedIds: [], protectedIds: [], rejected: feed.rejected };
  for (const item of supplements) {
    const offers = feed.prices.filter(({ id }) => id === item.id);
    const price = offers.find((offer) => offer.currency === (item.priceCurrency ?? currency));
    if (!price) {
      result.rejected += offers.length;
      result.supplements.push(item);
      continue;
    }
    const { packPrice, packServings } = price;
    const marketQuote = { packPrice, packServings, currency: price.currency, updatedAt: feed.updatedAt };
    let next: SupplementItem;
    if (priceSourceOf(item) === 'user') {
      next = { ...item, marketQuote };
      result.protectedIds.push(item.id);
    } else {
      next = { ...withPrice(item, price, 'market_auto', feed.updatedAt), marketQuote };
      result.updatedIds.push(item.id);
    }
    result.supplements.push(next);
    result.changed.push(next);
  }
  return result;
}

/** Drops the user's price for the last market one, or for the built-in estimate. Weekly updates resume. */
export function resetToMarketPrice(
  item: SupplementItem,
  builtIn: Pick<SupplementItem, 'packPrice' | 'packServings' | 'priceCurrency'> | undefined,
): SupplementItem | undefined {
  if (item.marketQuote) {
    const { updatedAt, ...price } = item.marketQuote;
    return withPrice(item, price, 'market_auto', updatedAt);
  }
  if (!builtIn?.packPrice || !builtIn.packServings) return undefined;
  const { packPrice, packServings, priceCurrency = 'EGP' } = builtIn;
  return withPrice(item, { packPrice, packServings, currency: priceCurrency }, 'estimate');
}
