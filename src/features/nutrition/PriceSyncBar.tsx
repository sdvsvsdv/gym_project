import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import type { AppSettings } from '../../db/types.ts';
import { isFeedUrl, nextPriceSyncAt, shouldSyncPrices, SYNC_INTERVAL_DAYS } from '../../engine/priceSync.ts';
import { formatDay, toISODate } from '../../utils/dates.ts';
import { OUTLINE_BUTTON, type Run } from './parts.tsx';
import { setAutoSync, syncMarketPrices } from './priceSyncStore.ts';

const dayOf = (timestamp: string) => formatDay(toISODate(new Date(timestamp)));

/** Where the prices come from and when they are checked next. Never claims a feed that is not there. */
export function PriceSyncBar({ settings, now, run }: { settings: AppSettings; now: Date; run: Run }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { priceFeedUrl, lastPriceSyncAt } = settings;
  const isConnected = isFeedUrl(priceFeedUrl);
  const isAuto = settings.autoSyncPrices !== false;

  const refresh = async () => {
    if (!isFeedUrl(priceFeedUrl)) return;
    setBusy(true);
    setFailed(false);
    try {
      const { updatedIds, protectedIds } = await syncMarketPrices(priceFeedUrl);
      const kept = protectedIds.length > 0 ? ` وسعرك إنت في ${protectedIds.length} زي ما هو.` : '';
      await run(async () => undefined, `اتحدّث سعر ${updatedIds.length} مكمل.${kept}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-labelledby="price-sync-title"
      data-price-sync={isConnected ? 'connected' : 'none'}
      className="space-y-2 rounded-2xl border border-line bg-surface p-4"
    >
      <h2 id="price-sync-title" className="font-semibold">
        تحديث أسعار السوق
      </h2>
      <p className="text-sm leading-relaxed text-ink-muted">
        {lastPriceSyncAt ? `آخر تحديث: ${dayOf(lastPriceSyncAt)}.` : 'الأسعار لسه ماتحدّثتش من السوق.'}{' '}
        {!isConnected
          ? 'لسه التحديث التلقائي للسوق مش متوصل — بيتفعّل مع سيرفر التحديث الأسبوعي.'
          : !isAuto
            ? 'التحديث التلقائي مقفول.'
            : lastPriceSyncAt && !shouldSyncPrices(lastPriceSyncAt, now)
              ? `الفحص الجاي: ${dayOf(nextPriceSyncAt(lastPriceSyncAt))} (كل ${SYNC_INTERVAL_DAYS} أيام).`
              : `بيتفحص كل ${SYNC_INTERVAL_DAYS} أيام لما تفتح المكملات.`}
      </p>
      <p className="text-sm leading-relaxed text-ink-muted">السعر اللي إنت كاتبه مابيتغيرش أبداً.</p>
      {isConnected && (
        <>
          <button type="button" onClick={() => void refresh()} disabled={busy} className={`${OUTLINE_BUTTON} w-full disabled:opacity-50`}>
            <RefreshCw aria-hidden className={`size-4 ${busy ? 'animate-spin' : ''}`} />
            {busy ? 'بنحدّث…' : 'حدّث دلوقتي'}
          </button>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={isAuto}
              onChange={(event) => {
                const { checked } = event.target;
                void run(() => setAutoSync(checked));
              }}
              className="size-5 shrink-0 accent-accent"
            />
            حدّث لوحدك كل أسبوع
          </label>
          {failed && (
            <p role="status" className="text-sm leading-relaxed text-caution">
              معرفناش نجيب الأسعار دلوقتي. أسعارك زي ما هي، وجرّب تاني لما النت يظبط.
            </p>
          )}
        </>
      )}
    </section>
  );
}
