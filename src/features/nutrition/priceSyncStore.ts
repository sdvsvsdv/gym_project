import { db } from '../../db/database.ts';
import type { SupplementItem } from '../../db/types.ts';
import {
  applyMarketPriceFeed,
  isFeedUrl,
  resetToMarketPrice,
  shouldSyncPrices,
  type FeedResult,
} from '../../engine/priceSync.ts';
import { nutritionProfile, withScores } from './nutritionStore.ts';

const TIMEOUT_MS = 8000;
const MAX_FEED_LENGTH = 500_000;

/** Writes a feed over the rows as they are now. `undefined` when the payload is not usable. */
export async function storeMarketFeed(payload: unknown, now = new Date()): Promise<FeedResult | undefined> {
  return db.transaction('rw', db.supplements, db.settings, db.profile, async () => {
    const profile = nutritionProfile(await db.profile.get('me'));
    const result = applyMarketPriceFeed(await db.supplements.toArray(), payload, { currency: profile.currency, now });
    if (!result) return undefined;
    await db.supplements.bulkPut(result.changed.map((item) => withScores(item, profile)));
    await db.settings.update('app', { lastPriceSyncAt: now.toISOString() });
    return result;
  });
}

async function download(url: string): Promise<unknown> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Price feed answered ${response.status}`);
  const body = await response.text();
  if (body.length > MAX_FEED_LENGTH) throw new Error('Price feed is too big');
  return JSON.parse(body);
}

let running: Promise<FeedResult> | undefined;

/** One download at a time. Rejects on any trouble, and then nothing has changed. */
export function syncMarketPrices(url: string): Promise<FeedResult> {
  running ??= download(url)
    .then((payload) => storeMarketFeed(payload))
    .then((result) => {
      if (!result) throw new Error('Not a price feed');
      return result;
    })
    .finally(() => {
      running = undefined;
    });
  return running;
}

/** The weekly check. Silent: offline or broken feeds are simply tried again next time. */
export async function syncPricesIfDue(): Promise<void> {
  try {
    const settings = await db.settings.get('app');
    if (!navigator.onLine || !settings || settings.autoSyncPrices === false) return;
    if (!isFeedUrl(settings.priceFeedUrl) || !shouldSyncPrices(settings.lastPriceSyncAt, new Date())) return;
    await syncMarketPrices(settings.priceFeedUrl);
  } catch {
    // Nothing to tell the user: the prices they had are still there.
  }
}

export const setAutoSync = (autoSyncPrices: boolean) => db.settings.update('app', { autoSyncPrices });

/** Gives up the user's own price for the market one, or for the built-in estimate. */
export async function resetPrice(id: string): Promise<void> {
  const { SEED_SUPPLEMENTS } = await import('../../db/seedSupplements.ts');
  const builtIn: SupplementItem | undefined = SEED_SUPPLEMENTS.find((item) => item.id === id);
  await db.transaction('rw', db.supplements, db.profile, async () => {
    const item = await db.supplements.get(id);
    const next = item && resetToMarketPrice(item, builtIn);
    if (!next) throw new Error('No price to go back to');
    await db.supplements.put(withScores(next, nutritionProfile(await db.profile.get('me'))));
  });
}
