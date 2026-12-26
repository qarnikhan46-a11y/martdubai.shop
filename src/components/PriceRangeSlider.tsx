import { useMemo } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { getActiveCurrencyLabel } from '../shared/types';

interface PriceRangeSliderProps {
  maxCatalogPrice: number;
  minValue: number | null;
  maxValue: number | null;
  resultCount: number;
  allPrices?: number[];
  onChange: (min: number | null, max: number | null) => void;
  label?: string;
}

const BUCKET_COUNT = 12;

export function PriceRangeSlider({
  maxCatalogPrice,
  minValue,
  maxValue,
  resultCount,
  allPrices = [],
  onChange,
  label = 'Price Range',
}: PriceRangeSliderProps) {
  const currency = getActiveCurrencyLabel();

  const ceiling = useMemo(() => {
    const raw = Math.max(50, Math.ceil(maxCatalogPrice));
    if (raw <= 100) return Math.ceil(raw / 10) * 10;
    if (raw <= 500) return Math.ceil(raw / 25) * 25;
    if (raw <= 2000) return Math.ceil(raw / 50) * 50;
    return Math.ceil(raw / 100) * 100;
  }, [maxCatalogPrice]);

  const step = ceiling <= 200 ? 5 : ceiling <= 1000 ? 10 : 25;
  const currentMin =
    minValue !== null ? Math.max(0, Math.min(minValue, ceiling)) : 0;
  const currentMax =
    maxValue !== null ? Math.max(currentMin, Math.min(maxValue, ceiling)) : ceiling;

  const leftPct = (currentMin / ceiling) * 100;
  const rightPct = (currentMax / ceiling) * 100;
  const isFiltered = currentMin > 0 || currentMax < ceiling;

  const histogram = useMemo(() => {
    const counts = new Array<number>(BUCKET_COUNT).fill(0);
    const bucketWidth = ceiling / BUCKET_COUNT;
    for (const p of allPrices) {
      if (!Number.isFinite(p) || p < 0) continue;
      const idx = Math.min(BUCKET_COUNT - 1, Math.floor(p / bucketWidth));
      counts[idx] += 1;
    }
    const maxCount = Math.max(1, ...counts);
    return counts.map((count, i) => {
      const start = i * bucketWidth;
      const end = (i + 1) * bucketWidth;
      const inRange = end >= currentMin && start <= currentMax;
      return {
        count,
        heightPct: count > 0 ? Math.max(18, Math.round((count / maxCount) * 100)) : 8,
        inRange,
      };
    });
  }, [allPrices, ceiling, currentMin, currentMax]);

  const presets = useMemo(() => {
    const q1 = Math.max(step, Math.round((ceiling * 0.25) / step) * step);
    const q2 = Math.max(q1 + step, Math.round((ceiling * 0.5) / step) * step);
    const q3 = Math.max(q2 + step, Math.round((ceiling * 0.75) / step) * step);
    return [
      { label: 'All', min: null, max: null },
      { label: `< ${q1}`, min: null, max: q1 },
      { label: `${q1}–${q2}`, min: q1, max: q2 },
      { label: `${q2}–${q3}`, min: q2, max: q3 },
      { label: `${q3}+`, min: q3, max: null },
    ];
  }, [ceiling, step]);

  const handleMinChange = (raw: number) => {
    const nextMin = Math.min(raw, currentMax - step);
    onChange(
      nextMin <= 0 ? null : Math.max(0, nextMin),
      currentMax >= ceiling ? null : currentMax,
    );
  };

  const handleMaxChange = (raw: number) => {
    const nextMax = Math.max(raw, currentMin + step);
    onChange(
      currentMin <= 0 ? null : currentMin,
      nextMax >= ceiling ? null : Math.min(ceiling, nextMax),
    );
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0A0A0A]">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#B88400]" />
          {label}
        </span>
        <span className="text-[11px] font-semibold text-[#71717A] tabular-nums">
          {resultCount} {resultCount === 1 ? 'item' : 'items'}
        </span>
      </div>

      {allPrices.length > 0 && (
        <div
          className="flex h-14 items-end gap-1 rounded-xl bg-[#FAF9F6] px-2 pb-1.5 pt-2"
          aria-hidden="true"
        >
          {histogram.map((bar, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-sm transition-all duration-200"
              style={{
                height: `${bar.heightPct}%`,
                backgroundColor: bar.inRange
                  ? bar.count > 0
                    ? '#FFC107'
                    : '#FFE89A'
                  : '#E5E5E0',
              }}
            />
          ))}
        </div>
      )}

      <div className="relative flex h-7 items-center px-0.5" dir="ltr">
        <div className="h-2 w-full rounded-full bg-[#ECECE7]" />
        <div
          className="pointer-events-none absolute h-2 rounded-full bg-gradient-to-r from-[#E0A300] via-[#FFC107] to-[#FFD54F] transition-[left,width] duration-75"
          style={{
            left: `calc(${leftPct}% + 2px)`,
            width: `max(0px, calc(${rightPct - leftPct}% - 4px))`,
          }}
        />
        <input
          type="range"
          min={0}
          max={ceiling}
          step={step}
          value={currentMin}
          onChange={(e) => handleMinChange(Number(e.target.value))}
          aria-label={`Minimum price in ${currency}`}
          className="dual-range-input"
          style={{ zIndex: currentMin > ceiling * 0.85 ? 5 : 3 }}
        />
        <input
          type="range"
          min={0}
          max={ceiling}
          step={step}
          value={currentMax}
          onChange={(e) => handleMaxChange(Number(e.target.value))}
          aria-label={`Maximum price in ${currency}`}
          className="dual-range-input"
          style={{ zIndex: 4 }}
        />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#71717A]">
            {currency}
          </span>
          <input
            type="number"
            min={0}
            max={currentMax}
            value={currentMin}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v >= 0) handleMinChange(Math.min(v, currentMax));
            }}
            aria-label="Minimum price input"
            className="h-9 w-full rounded-xl border border-black/15 bg-[#FAF9F6] pl-10 pr-2 text-xs font-bold text-[#0A0A0A] tabular-nums outline-none focus:border-[#FFC107] focus:bg-white"
          />
        </div>
        <span className="text-xs font-bold text-[#71717A]">—</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#71717A]">
            {currency}
          </span>
          <input
            type="number"
            min={currentMin}
            max={ceiling}
            value={currentMax}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v >= 0) handleMaxChange(Math.min(ceiling, v));
            }}
            aria-label="Maximum price input"
            className="h-9 w-full rounded-xl border border-black/15 bg-[#FAF9F6] pl-10 pr-2 text-xs font-bold text-[#0A0A0A] tabular-nums outline-none focus:border-[#FFC107] focus:bg-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => {
          const active =
            (preset.min === null ? currentMin === 0 : currentMin === preset.min) &&
            (preset.max === null ? currentMax === ceiling : currentMax === preset.max);
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.min, preset.max)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'bg-[#FFC107] text-[#0A0A0A] shadow-xs'
                  : 'bg-[#F4F4F2] text-[#3F3F46] hover:bg-[#FFF2C2]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {isFiltered && (
        <button
          type="button"
          onClick={() => onChange(null, null)}
          className="text-[11px] font-bold text-[#B88400] hover:underline"
        >
          Reset price range
        </button>
      )}
    </div>
  );
}
