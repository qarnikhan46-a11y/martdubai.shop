import { useEffect, useState } from 'react';
import { Clock, Flame, Truck } from 'lucide-react';
import type { Product } from '../shared/types';

function getUaeCountdownParts() {
  // Always calculate against midnight UAE time (UTC+4) so it rolls daily and never hits 00:00:00
  const nowUtcMs = Date.now();
  const uaeOffsetMs = 4 * 60 * 60 * 1000;
  const uaeNow = new Date(nowUtcMs + uaeOffsetMs);
  const nextMidnightUaeMs = Date.UTC(
    uaeNow.getUTCFullYear(),
    uaeNow.getUTCMonth(),
    uaeNow.getUTCDate() + 1,
    0,
    0,
    0,
  );
  const diffMs = Math.max(1000, nextMidnightUaeMs - uaeNow.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { hours, minutes, seconds, hh: pad(hours), mm: pad(minutes), ss: pad(seconds) };
}

function getNextDayEtaText() {
  // Cutoff at 18:00 UAE (UTC+4) for next-day dispatch
  const uaeOffsetMs = 4 * 60 * 60 * 1000;
  const uaeNow = new Date(Date.now() + uaeOffsetMs);
  const cutoffMs = Date.UTC(
    uaeNow.getUTCFullYear(),
    uaeNow.getUTCMonth(),
    uaeNow.getUTCDate(),
    18,
    0,
    0,
  );
  let targetMs = cutoffMs;
  let dayLabel = 'tomorrow';
  if (uaeNow.getTime() >= cutoffMs) {
    targetMs = cutoffMs + 24 * 60 * 60 * 1000;
    dayLabel = 'in 2 days';
  }
  const diffMs = Math.max(60_000, targetMs - uaeNow.getTime());
  const totalMin = Math.floor(diffMs / 60_000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return { hrs, mins, dayLabel };
}

export function getLowStockLabel(product: Product): string | null {
  if (!product.trackInventory) return null;
  if (product.stockQty > 0 && product.stockQty <= 5) {
    return `Only ${product.stockQty} left!`;
  }
  return null;
}

export function DealCountdownBadge() {
  const [time, setTime] = useState(getUaeCountdownParts);

  useEffect(() => {
    const id = window.setInterval(() => setTime(getUaeCountdownParts()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-[#E11D48] shadow-xs sm:px-3 sm:text-xs">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">Ends in</span>
      <span className="font-mono tabular-nums tracking-tight">
        {time.hh}:{time.mm}:{time.ss}
      </span>
    </div>
  );
}

export function DeliveryEtaStrip({ product }: { product?: Product }) {
  const [eta, setEta] = useState(getNextDayEtaText);

  useEffect(() => {
    const id = window.setInterval(() => setEta(getNextDayEtaText()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const lowStock = product ? getLowStockLabel(product) : null;

  return (
    <div className="mt-4 flex flex-col gap-2">
      <div className="flex items-center gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/75 px-3.5 py-2.5 text-xs font-semibold text-[#0F172A]">
        <Truck className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
        <span>
          Order within{' '}
          <strong className="tabular-nums text-[#1D4ED8]">
            {eta.hrs}h {eta.mins}m
          </strong>{' '}
          for delivery <strong>{eta.dayLabel}</strong> across UAE
        </span>
      </div>
      {lowStock && (
        <div className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
          <Flame className="h-3.5 w-3.5 text-amber-600" />
          <span>{lowStock} — selling fast</span>
        </div>
      )}
    </div>
  );
}
