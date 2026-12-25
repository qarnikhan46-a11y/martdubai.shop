import { useMemo } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { getActiveCurrencyLabel } from '../shared/types';

interface PriceRangeSliderProps {
  maxCatalogPrice: number;
  minValue: number | null;
  maxValue: number | null;
  resultCount: number;
  onChange: (min: number | null, max: number | null) => void;
  label?: string;
}

export function PriceRangeSlider({
  maxCatalogPrice,
  minValue,
  maxValue,
  resultCount,
  onChange,
  label = 'Price Range',
}: PriceRangeSliderProps) {
  const currency = getActiveCurrencyLabel();

  // Compute clean upper bound based on real catalog prices
  const ceiling = useMemo(() => {
    const raw = Math.max(50, Math.ceil(maxCatalogPrice));
    if (raw <= 100) return Math.ceil(raw / 10) * 10;
    if (raw <= 500) return Math.ceil(raw / 25) * 25;
    if (raw <= 2000) return Math.ceil(raw / 50) * 50;
    return Math.ceil(raw / 100) * 100;
  }, [maxCatalogPrice]);

  const step = ceiling <= 200 ? 5 : ceiling <= 1000 ? 10 : 25;
  const currentMin = minValue !== null ? Math.max(0, Math.min(minValue, ceiling)) : 0;
  const currentMax = maxValue !== null ? Math.max(currentMin, Math.min(maxValue, ceiling)) : ceiling;

  const leftPct = (currentMin / ceiling) * 100;
  const rightPct = (currentMax / ceiling) * 100;
  const isFiltered = currentMin > 0 || currentMax < ceiling;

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
    onChange(nextMin <= 0 ? null : Math.max(0, nextMin), currentMax >= ceiling ? null : currentMax);
  };

  const handleMaxChange = (raw: number) => {
    const nextMax = Math.max(raw, currentMin + step);
    onChange(currentMin <= 0 ? null : currentMin, nextMax >= ceiling ? null : Math.min(ceiling, nextMax));
  };

  return (
    <div className="space-y-3">
      {/* Top readout header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#1D4ED8]" />
          {label}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold tabular-nums transition ${
              isFiltered
                ? 'bg-[#1D4ED8] text-white shadow-sm'
                : 'bg-[#F1F5F9] text-[#0F172A]'
            }`}
          >
            <span>{currency} {currentMin}</span>
            <span className={isFiltered ? 'text-blue-200' : 'text-[#94A3B8]'}>—</span>
            <span>{currency} {currentMax}{currentMax >= ceiling ? '+' : ''}</span>
          </span>
          <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
            ({resultCount})
          </span>
        </div>
      </div>

      {/* Modern interactive dual-handle range track */}
      <div className="relative flex h-8 items-center px-1" dir="ltr">
        {/* Base rail */}
        <div className="h-2 w-full rounded-full bg-slate-200/90 shadow-[inset_0_1px_2px_rgba(15,23,42,0.12)]" />
        {/* Active glowing gradient fill */}
        <div
          className="pointer-events-none absolute h-2 rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0EA5E9] shadow-[0_2px_10px_-2px_rgba(29,78,216,0.55)] transition-[left,width] duration-75"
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

      {/* Scale labels + Smart Quick Preset Chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="hidden text-[10px] font-semibold text-[#94A3B8] tabular-nums sm:inline">
          {currency} 0
        </span>
        <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
          {presets.map((preset) => {
            const active =
              (preset.min === null ? currentMin === 0 : currentMin === preset.min) &&
              (preset.max === null ? currentMax === ceiling : currentMax === preset.max);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange(preset.min, preset.max)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'bg-[#F1F5F9] text-[#334155] hover:bg-blue-50 hover:text-[#1D4ED8]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <span className="hidden text-[10px] font-semibold text-[#94A3B8] tabular-nums sm:inline">
          {currency} {ceiling}+
        </span>
      </div>
    </div>
  );
}
