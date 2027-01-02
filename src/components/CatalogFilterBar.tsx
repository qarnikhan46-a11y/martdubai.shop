import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { PriceRangeSlider } from './PriceRangeSlider';
import { getActiveCurrencyLabel, type Category } from '../shared/types';

export type CatalogSortOption =
  | 'featured'
  | 'price-asc'
  | 'price-desc'
  | 'newest'
  | 'discount';

type ActivePopover = 'all' | 'sort' | 'category' | 'price' | null;

const SORT_OPTIONS: Array<{ id: CatalogSortOption; label: string }> = [
  { id: 'featured', label: 'Featured' },
  { id: 'newest', label: 'Newest' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
  { id: 'discount', label: 'Biggest Discount' },
];

interface CatalogFilterBarProps {
  searchQuery: string;
  selectedCategory: string;
  categories: Category[];
  totalCatalogCount: number;
  maxCatalogPrice: number;
  allPrices: number[];
  minPriceNum: number | null;
  maxPriceNum: number | null;
  sortBy: CatalogSortOption;
  onlyOnSale: boolean;
  onlyInStock: boolean;
  resultCount: number;
  viewMode: 'grid' | 'list';
  priceSliderLabel: string;
  onBackHome: () => void;
  onSearchChange: (q: string) => void;
  onCategoryChange: (slug: string) => void;
  onPriceChange: (min: number | null, max: number | null) => void;
  onSortChange: (sort: CatalogSortOption) => void;
  onToggleOnSale: (next: boolean) => void;
  onToggleInStock: (next: boolean) => void;
  onViewModeChange: (mode: 'grid' | 'list') => void;
  onResetAll: () => void;
}

export function CatalogFilterBar({
  searchQuery,
  selectedCategory,
  categories,
  totalCatalogCount,
  maxCatalogPrice,
  allPrices,
  minPriceNum,
  maxPriceNum,
  sortBy,
  onlyOnSale,
  onlyInStock,
  resultCount,
  viewMode,
  priceSliderLabel,
  onBackHome,
  onSearchChange,
  onCategoryChange,
  onPriceChange,
  onSortChange,
  onToggleOnSale,
  onToggleInStock,
  onViewModeChange,
  onResetAll,
}: CatalogFilterBarProps) {
  const [activePopover, setActivePopover] = useState<ActivePopover>(null);
  const currency = getActiveCurrencyLabel();
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const hasCategoryFilter = selectedCategory !== 'all';
  const hasPriceFilter = minPriceNum !== null || maxPriceNum !== null;
  const hasSortChange = sortBy !== 'featured';
  const activeFilterCount =
    (hasCategoryFilter ? 1 : 0) +
    (hasPriceFilter ? 1 : 0) +
    (onlyOnSale ? 1 : 0) +
    (onlyInStock ? 1 : 0) +
    (hasSortChange ? 1 : 0);
  const hasAnyFilter = activeFilterCount > 0 || searchQuery.trim().length > 0;

  const selectedCatObj = hasCategoryFilter
    ? categories.find((c) => c.slug === selectedCategory) || null
    : null;
  const currentSortLabel = SORT_OPTIONS.find((s) => s.id === sortBy)?.label || 'Sort';
  const priceChipLabel = hasPriceFilter
    ? `${minPriceNum ?? 0}–${maxPriceNum ?? 'Max'} ${currency}`
    : 'Price';

  // Close popover on Escape
  useEffect(() => {
    if (!activePopover) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePopover(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePopover]);

  // Lock background body scroll while sheet/popup is open so page behind never scrolls
  useEffect(() => {
    if (!activePopover) return;
    const scrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    const prevPosition = document.body.style.position;
    const prevTop = document.body.style.top;
    const prevLeft = document.body.style.left;
    const prevRight = document.body.style.right;
    const prevWidth = document.body.style.width;
    const prevHtmlScroll = document.documentElement.style.scrollBehavior;

    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.position = prevPosition;
      document.body.style.top = prevTop;
      document.body.style.left = prevLeft;
      document.body.style.right = prevRight;
      document.body.style.width = prevWidth;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, scrollY);
      document.documentElement.style.scrollBehavior = prevHtmlScroll;
    };
  }, [activePopover]);

  const togglePopover = (target: ActivePopover) => {
    setActivePopover((prev) => (prev === target ? null : target));
  };

  const chipBase =
    'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-all duration-150 sm:h-9.5';
  const chipInactive =
    'border-black/12 bg-white text-[#111111] hover:border-black/30 hover:bg-[#FAF9F6]';
  const chipActive =
    'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFC107] shadow-xs';

  return (
    <div ref={wrapperRef} className="space-y-3">
      {/* Row 1: Clean Back Arrow + Pill Search Bar (exact "After" header feel) */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Back to home"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#111111] ring-1 ring-black/10 transition hover:bg-[#F3F4F6]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <input
            id="catalog-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search products..."
            className="h-10 w-full rounded-full border border-black/10 bg-[#F3F4F6] pl-10 pr-10 text-sm font-medium text-[#111111] outline-none transition placeholder:text-[#6B7280] focus:border-[#FFC107] focus:bg-white focus:ring-2 focus:ring-[#FFC107]/25 sm:h-11"
          />
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-black/10 text-[#111111] transition hover:bg-black/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Horizontal Scrollable Filter Pills (exact "After" filter strip) */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
        {/* Main All-Filters Button */}
        <button
          type="button"
          onClick={() => togglePopover('all')}
          aria-label="Open all filters"
          className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-bold transition ${
            activeFilterCount > 0 ? chipActive : chipInactive
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {activeFilterCount > 0 && (
            <span className="tabular-nums text-[11px] font-extrabold">{activeFilterCount}</span>
          )}
        </button>

        {/* Sort Chip */}
        <button
          type="button"
          onClick={() => togglePopover('sort')}
          className={`${chipBase} ${hasSortChange ? chipActive : chipInactive}`}
        >
          <span>{hasSortChange ? currentSortLabel : 'Sort'}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-75" />
        </button>

        {/* Category Chip */}
        <button
          type="button"
          onClick={() => togglePopover('category')}
          className={`${chipBase} ${hasCategoryFilter ? chipActive : chipInactive}`}
        >
          <span className="max-w-[140px] truncate">
            {selectedCatObj ? selectedCatObj.name : 'Category'}
          </span>
          <ChevronDown className="h-3.5 w-3.5 opacity-75" />
        </button>

        {/* Price Chip */}
        <button
          type="button"
          onClick={() => togglePopover('price')}
          className={`${chipBase} ${hasPriceFilter ? chipActive : chipInactive}`}
        >
          <span className="tabular-nums">{priceChipLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-75" />
        </button>

        {/* One-Tap On Sale Toggle */}
        <button
          type="button"
          onClick={() => onToggleOnSale(!onlyOnSale)}
          aria-pressed={onlyOnSale}
          className={`${chipBase} ${
            onlyOnSale
              ? 'border-[#DC2626] bg-[#DC2626] text-white shadow-xs'
              : chipInactive
          }`}
        >
          <span>On Sale</span>
        </button>

        {/* One-Tap In Stock Toggle */}
        <button
          type="button"
          onClick={() => onToggleInStock(!onlyInStock)}
          aria-pressed={onlyInStock}
          className={`${chipBase} ${onlyInStock ? chipActive : chipInactive}`}
        >
          <span>In Stock</span>
        </button>
      </div>

      {/* Row 3: Slim Results Count + Grid/List View Toggle */}
      <div className="flex items-center justify-between gap-3 border-b border-black/6 pb-3 pt-1">
        <div className="flex min-w-0 items-center gap-3 text-xs sm:text-sm">
          <span className="tabular-nums font-medium text-[#52525B]">
            {resultCount} {resultCount === 1 ? 'result' : 'results'}
          </span>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={onResetAll}
              className="whitespace-nowrap text-xs font-semibold text-[#DC2626] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="inline-flex shrink-0 items-center rounded-lg bg-[#F3F4F6] p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            aria-label="Grid view"
            aria-pressed={viewMode === 'grid'}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
              viewMode === 'grid'
                ? 'bg-white text-[#111111] shadow-xs'
                : 'text-[#6B7280] hover:text-[#111111]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            aria-label="List view"
            aria-pressed={viewMode === 'list'}
            className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
              viewMode === 'list'
                ? 'bg-white text-[#111111] shadow-xs'
                : 'text-[#6B7280] hover:text-[#111111]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Filter Popup / Mobile Bottom Sheet (z-[85] cleanly above MobileBottomNav) */}
      {activePopover && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center bg-[#0A0A0A]/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePopover(null);
          }}
        >
          <div className="animate-modal-in flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white text-[#111111] shadow-2xl sm:max-w-md sm:rounded-3xl">
            {/* Sheet Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-black/8 px-5 py-4">
              <h3 className="text-base font-bold text-[#0A0A0A]">
                {activePopover === 'sort'
                  ? 'Sort Products'
                  : activePopover === 'category'
                    ? 'Category'
                    : activePopover === 'price'
                      ? 'Price Range'
                      : 'Filters'}
              </h3>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                aria-label="Close filter popup"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F4F6] text-[#111111] transition hover:bg-[#E5E7EB]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Sheet Body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
              {/* SORT POPUP */}
              {activePopover === 'sort' && (
                <div className="space-y-1">
                  {SORT_OPTIONS.map((opt) => {
                    const selected = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSortChange(opt.id);
                          setActivePopover(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                          selected
                            ? 'bg-[#FFF8E1] text-[#0A0A0A]'
                            : 'text-[#374151] hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="h-4 w-4 text-[#B88400]" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* CATEGORY POPUP */}
              {activePopover === 'category' && (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onCategoryChange('all');
                      setActivePopover(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                      selectedCategory === 'all'
                        ? 'bg-[#FFF8E1] text-[#0A0A0A]'
                        : 'text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <span>All Categories</span>
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums text-xs text-[#6B7280]">{totalCatalogCount}</span>
                      {selectedCategory === 'all' && <Check className="h-4 w-4 text-[#B88400]" />}
                    </span>
                  </button>
                  {categories.map((cat) => {
                    const selected = selectedCategory === cat.slug;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onCategoryChange(cat.slug);
                          setActivePopover(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-semibold transition ${
                          selected
                            ? 'bg-[#FFF8E1] text-[#0A0A0A]'
                            : 'text-[#374151] hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <span className="truncate pr-2">{cat.name}</span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="tabular-nums text-xs text-[#6B7280]">
                            {cat.productCount || 0}
                          </span>
                          {selected && <Check className="h-4 w-4 text-[#B88400]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* PRICE POPUP */}
              {activePopover === 'price' && (
                <PriceRangeSlider
                  maxCatalogPrice={maxCatalogPrice}
                  allPrices={allPrices}
                  minValue={minPriceNum}
                  maxValue={maxPriceNum}
                  resultCount={resultCount}
                  label={priceSliderLabel}
                  onChange={onPriceChange}
                />
              )}

              {/* ALL FILTERS COMBINED POPUP */}
              {activePopover === 'all' && (
                <div className="space-y-6">
                  {/* Sort */}
                  <div>
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                      Sort By
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {SORT_OPTIONS.map((opt) => {
                        const selected = sortBy === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onSortChange(opt.id)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                              selected
                                ? 'bg-[#0A0A0A] text-[#FFC107]'
                                : 'bg-[#F3F4F6] text-[#111111] hover:bg-[#E5E7EB]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Category */}
                  <div className="border-t border-black/8 pt-5">
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                      Category
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onCategoryChange('all')}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          selectedCategory === 'all'
                            ? 'bg-[#FFC107] text-[#0A0A0A]'
                            : 'bg-[#F3F4F6] text-[#111111] hover:bg-[#E5E7EB]'
                        }`}
                      >
                        All ({totalCatalogCount})
                      </button>
                      {categories.map((cat) => {
                        const selected = selectedCategory === cat.slug;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => onCategoryChange(cat.slug)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                              selected
                                ? 'bg-[#FFC107] text-[#0A0A0A]'
                                : 'bg-[#F3F4F6] text-[#111111] hover:bg-[#E5E7EB]'
                            }`}
                          >
                            {cat.name} ({cat.productCount || 0})
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Price */}
                  <div className="border-t border-black/8 pt-5">
                    <PriceRangeSlider
                      maxCatalogPrice={maxCatalogPrice}
                      allPrices={allPrices}
                      minValue={minPriceNum}
                      maxValue={maxPriceNum}
                      resultCount={resultCount}
                      label={priceSliderLabel}
                      onChange={onPriceChange}
                    />
                  </div>

                  {/* Availability */}
                  <div className="space-y-2 border-t border-black/8 pt-5">
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                      Availability
                    </h4>
                    <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#F9FAFB] px-4 py-3 text-sm font-semibold text-[#111111]">
                      <span>In Stock Only</span>
                      <input
                        type="checkbox"
                        checked={onlyInStock}
                        onChange={(e) => onToggleInStock(e.target.checked)}
                        className="h-4 w-4 accent-[#0A0A0A]"
                      />
                    </label>
                    <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#F9FAFB] px-4 py-3 text-sm font-semibold text-[#111111]">
                      <span>On Sale Only</span>
                      <input
                        type="checkbox"
                        checked={onlyOnSale}
                        onChange={(e) => onToggleOnSale(e.target.checked)}
                        className="h-4 w-4 accent-[#DC2626]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Sheet Footer (safe-area padded above mobile home bar) */}
            {(activePopover === 'all' || activePopover === 'price') && (
              <div className="flex shrink-0 items-center gap-3 border-t border-black/8 bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5">
                <button
                  type="button"
                  onClick={() => {
                    if (activePopover === 'price') {
                      onPriceChange(null, null);
                    } else {
                      onResetAll();
                    }
                  }}
                  className="h-11 rounded-full border border-black/15 px-5 text-xs font-bold text-[#111111] transition hover:bg-[#F3F4F6]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="h-11 flex-1 rounded-full bg-[#FFC107] px-5 text-xs font-extrabold text-[#0A0A0A] transition hover:bg-[#F5B400] sm:text-sm"
                >
                  Show {resultCount} {resultCount === 1 ? 'result' : 'results'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
