import { useEffect } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { PURPLE_ASSETS } from '../data/homepageAssets';
import { useDragScroll } from '../lib/useDragScroll';
import type { Category, CollectionCardConfig } from '../shared/types';

interface ShopByCollectionSectionProps {
  categories: Category[];
  configuredCards: CollectionCardConfig[];
  onSelectCategory: (slug: string) => void;
}

const FALLBACK_IMAGES = [
  PURPLE_ASSETS.catElectronics,
  PURPLE_ASSETS.catAuto,
  PURPLE_ASSETS.catBeauty,
];

export function ShopByCollectionSection({
  categories,
  configuredCards,
  onSelectCategory,
}: ShopByCollectionSectionProps) {
  const items =
    categories.length >= 3
      ? categories.map((cat, idx) => ({
          title: cat.name,
          slug: cat.slug,
          imageUrl:
            cat.imageUrl ||
            configuredCards[idx]?.imageUrl ||
            FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length],
          badgeNumber: idx + 1,
        }))
      : [0, 1, 2].map((idx) => {
          const realCat = categories[idx];
          const cfg = configuredCards[idx];
          return {
            title: realCat?.name || cfg?.title || `Collection ${idx + 1}`,
            slug: realCat?.slug || cfg?.slug || 'all',
            imageUrl: realCat?.imageUrl || cfg?.imageUrl || FALLBACK_IMAGES[idx],
            badgeNumber: idx + 1,
          };
        });

  const { ref, isDragging, isInteracting, scrollByAmount, dragHandlers } =
    useDragScroll<HTMLDivElement>();

  // Duplicate list once so auto-scrolling loops seamlessly without jumping
  const loopItems = items.length >= 3 ? [...items, ...items] : items;

  useEffect(() => {
    const el = ref.current;
    if (!el || items.length < 3 || isInteracting) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      const halfWidth = el.scrollWidth / 2;
      if (halfWidth > 0) {
        el.scrollLeft += dt * 0.042;
        if (el.scrollLeft >= halfWidth) {
          el.scrollLeft -= halfWidth;
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [items.length, isInteracting, ref]);

  return (
    <section
      id="shop-by-collection"
      aria-label="Shop by Collection"
      className="w-full border-y border-black/6 bg-white py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
        {/* Centered Gold Pill + Editorial Title */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC107] px-4 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-[#0A0A0A] sm:text-[11px]">
            ★ Shop by Collection
          </span>
          <h2 className="font-editorial mt-3 text-2xl font-bold text-[#0A0A0A] sm:text-3xl lg:text-4xl">
            Browse our trending categories
          </h2>
          <p className="mt-1.5 text-xs text-[#52525B] sm:text-sm">
            Swipe or drag to explore all collections — delivered across all 7 Emirates.
          </p>
        </div>

        {/* Continuous Auto-Scroll + Touch/Mouse Drag Track */}
        <div className="relative mt-8 sm:mt-11">
          {items.length > 2 && (
            <button
              type="button"
              onClick={() => scrollByAmount(-320)}
              aria-label="Scroll collections left"
              className="absolute left-0 top-[40%] z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white text-[#0A0A0A] shadow-md transition hover:scale-105 hover:bg-[#FFC107] sm:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <div
            ref={ref}
            {...dragHandlers}
            className={`no-scrollbar flex select-none gap-5 overflow-x-auto px-2 pb-2 pt-1 sm:gap-7 sm:px-12 ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {loopItems.map((card, idx) => (
              <button
                key={`${card.slug}-${idx}`}
                type="button"
                onClick={() => onSelectCategory(card.slug)}
                className="group flex w-[144px] shrink-0 flex-col items-center text-center focus:outline-none sm:w-[178px] lg:w-[196px]"
              >
                <div className="relative pt-4">
                  {/* Top-Center Gold Number Badge */}
                  <span className="absolute left-1/2 top-0 z-20 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#FFC107] text-xs font-black text-[#0A0A0A] shadow-md ring-4 ring-white transition-transform duration-300 group-hover:scale-110 sm:h-10 sm:w-10 sm:text-sm">
                    {card.badgeNumber}
                  </span>

                  {/* Thick Gold Concentric Ring */}
                  <div className="relative flex h-[132px] w-[132px] items-center justify-center rounded-full bg-gradient-to-b from-[#FFE082] via-[#FFC107] to-[#E0A300] p-2 shadow-[0_18px_32px_-16px_rgba(245,180,0,0.55)] transition-transform duration-300 group-hover:-translate-y-1.5 sm:h-[168px] sm:w-[168px] sm:p-2.5 lg:h-[188px] lg:w-[188px] lg:p-3">
                    <div className="h-full w-full overflow-hidden rounded-full bg-white p-1.5 shadow-inner">
                      <div className="h-full w-full overflow-hidden rounded-full bg-[#F5F5F3]">
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          loading="lazy"
                          draggable={false}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-1.5">
                  <span className="font-editorial line-clamp-2 text-[13px] font-bold leading-snug text-[#0A0A0A] transition-colors group-hover:text-[#B88400] sm:text-[15px]">
                    {card.title}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#0A0A0A] transition-transform group-hover:translate-x-1 group-hover:text-[#B88400]" />
                </div>
              </button>
            ))}
          </div>

          {items.length > 2 && (
            <button
              type="button"
              onClick={() => scrollByAmount(320)}
              aria-label="Scroll collections right"
              className="absolute right-0 top-[40%] z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white text-[#0A0A0A] shadow-md transition hover:scale-105 hover:bg-[#FFC107] sm:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
