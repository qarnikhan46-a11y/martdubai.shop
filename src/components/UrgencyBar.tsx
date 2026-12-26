import { useEffect, useState } from 'react';
import { Clock, RotateCcw, Truck } from 'lucide-react';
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

export function DeliveryEtaStrip(_props: { product?: Product }) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      <div className="flex items-center gap-2.5 rounded-xl border border-[#F5B400]/20 bg-[#FAF9F6] px-3.5 py-2.5 text-xs font-semibold text-[#0A0A0A]">
        <Truck className="h-4 w-4 shrink-0 text-[#F5B400]" />
        <span>
          Estimated Delivery:{' '}
          <strong className="text-[#F5B400]">3–5 business days</strong> across all 7 UAE Emirates
        </span>
      </div>
      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/75 px-3.5 py-2 text-xs font-semibold text-emerald-950">
        <RotateCcw className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          <strong className="text-emerald-700">7-day easy return &amp; refund policy</strong> — shop with confidence
        </span>
      </div>
    </div>
  );
}
