import { useEffect, useState } from 'react';
import { RotateCcw, ShieldCheck, Sparkles, Truck } from 'lucide-react';

interface AnnouncementItem {
  badge?: string;
  text: string;
  icon: typeof Truck;
  isHot?: boolean;
}

const ITEMS: AnnouncementItem[] = [
  {
    badge: 'HOT',
    text: 'Save up to 40% on trending UAE essentials today',
    icon: Sparkles,
    isHot: true,
  },
  {
    badge: 'FREE',
    text: 'Cash on Delivery available across all 7 Emirates',
    icon: ShieldCheck,
  },
  {
    text: 'Fast 3–5 business days doorstep delivery',
    icon: Truck,
  },
  {
    text: '7-day easy return & refund guarantee on every order',
    icon: RotateCcw,
  },
];

export function AnnouncementBar({ categoryCount }: { categoryCount: number }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ITEMS.length);
    }, 3800);
    return () => window.clearInterval(id);
  }, [paused]);

  const current = ITEMS[index];
  const Icon = current.icon;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="w-full bg-[var(--header-solid)] text-white"
    >
      <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-center gap-2 px-4 text-[11px] font-medium tracking-wide sm:justify-between sm:px-6 lg:px-8 sm:text-xs">
        <span className="hidden items-center gap-2 text-white/80 lg:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-bright)]" />
          {categoryCount || 8} Curated Collections · UAE
        </span>

        <div className="flex min-w-0 items-center justify-center gap-2">
          {current.badge && (
            <span
              className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.12em]"
              style={
                current.isHot
                  ? { backgroundColor: 'var(--sale)', color: '#FFFFFF' }
                  : { backgroundColor: 'var(--accent-bright)', color: 'var(--accent-ink)' }
              }
            >
              {current.badge}
            </span>
          )}
          <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
          <span className="truncate font-semibold text-white">{current.text}</span>
        </div>

        <span className="hidden items-center gap-3 text-[11px] font-semibold text-white/80 sm:inline-flex">
          <span className="text-[var(--accent-secondary)]">COD Available</span>
          <span className="text-white/25">|</span>
          <span>7-Day Returns</span>
        </span>
      </div>
    </div>
  );
}
