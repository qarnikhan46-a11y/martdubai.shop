import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useDragScroll } from '../lib/useDragScroll';
import type { Category, Product } from '../shared/types';
import { FloatingProductCard } from './FloatingProductCard';

interface CategoryShowcaseSectionProps {
  categories: Category[];
  products: Product[];
  wishlistIds: number[];
  compareIds: number[];
  addedFeedbackKey: string | null;
  onOpenProduct: (slug: string) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (id: number) => void;
  onQuickView: (product: Product) => void;
  onToggleCompare: (id: number) => void;
  onViewCategory: (slug: string) => void;
}

interface ScrollableCategoryRowProps {
  category: Category;
  items: Product[];
  wishlistIds: number[];
  compareIds: number[];
  addedFeedbackKey: string | null;
  onOpenProduct: (slug: string) => void;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (id: number) => void;
  onQuickView: (product: Product) => void;
  onToggleCompare: (id: number) => void;
  onViewCategory: (slug: string) => void;
}

function ScrollableCategoryRow({
  category,
  items,
  wishlistIds,
  compareIds,
  addedFeedbackKey,
  onOpenProduct,
  onAddToCart,
  onToggleWishlist,
  onQuickView,
  onToggleCompare,
  onViewCategory,
}: ScrollableCategoryRowProps) {
  const { ref, isDragging, scrollByAmount, dragHandlers } = useDragScroll<HTMLDivElement>();

  return (
    <section className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
      {/* Bracketed Theme Editorial Serif Heading with Sale accent dot */}
      <div className="mb-7 flex justify-center sm:mb-9">
        <div className="relative inline-flex items-center px-5 py-2.5 sm:px-7 sm:py-3">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 top-0 w-24 border-b-2 border-l-2 border-[var(--accent-bright)] sm:w-36"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-1.5 right-0 top-0 border-r-2 border-[var(--accent-bright)]"
          />
          <span
            aria-hidden="true"
            className="mr-2.5 inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--sale)] sm:h-2.5 sm:w-2.5"
          />
          <h2
            className="font-editorial text-center text-2xl font-bold leading-tight text-[var(--ink)] sm:text-4xl lg:text-[2.5rem]"
            style={{ textWrap: 'balance' }}
          >
            Trending in {category.name}
          </h2>
        </div>
      </div>

      {/* Single-Row Horizontal Scrollable Strip (Touch Swipe + Mouse Drag + Desktop Arrows) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => scrollByAmount(-560)}
          aria-label={`Scroll ${category.name} left`}
          className="absolute -left-3 top-1/2 z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-[var(--card-bg)] text-[var(--ink)] shadow-md transition hover:scale-105 hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] sm:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div
          ref={ref}
          {...dragHandlers}
          className={`no-scrollbar grid select-none grid-flow-col grid-rows-1 gap-3.5 overflow-x-auto pb-3 pt-1 sm:gap-5 auto-cols-[62vw] sm:auto-cols-[245px] lg:auto-cols-[270px] ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {items.map((product) => (
            <div key={product.id} className="min-w-0">
              <FloatingProductCard
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                isCompared={compareIds.includes(product.id)}
                justAdded={addedFeedbackKey === String(product.id)}
                onOpenProduct={onOpenProduct}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                onQuickView={onQuickView}
                onToggleCompare={onToggleCompare}
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount(560)}
          aria-label={`Scroll ${category.name} right`}
          className="absolute -right-3 top-1/2 z-30 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-[var(--card-bg)] text-[var(--ink)] shadow-md transition hover:scale-105 hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] sm:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Theme-Outlined View All Products Pill */}
      <div className="mt-7 flex justify-center sm:mt-9">
        <button
          type="button"
          onClick={() => onViewCategory(category.slug)}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-bright)] bg-[var(--card-bg)] px-7 py-2.5 text-xs font-bold text-[var(--ink)] shadow-xs transition hover:-translate-y-0.5 hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] sm:text-sm"
        >
          <span>View all products</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

export function CategoryShowcaseSection({
  categories,
  products,
  wishlistIds,
  compareIds,
  addedFeedbackKey,
  onOpenProduct,
  onAddToCart,
  onToggleWishlist,
  onQuickView,
  onToggleCompare,
  onViewCategory,
}: CategoryShowcaseSectionProps) {
  // Show up to 3 active categories with ALL their products scrollable across 2 rows
  const sections = categories
    .map((cat) => ({
      category: cat,
      items: products.filter((p) => p.categoryId === cat.id),
    }))
    .filter((entry) => entry.items.length > 0)
    .slice(0, 3);

  if (sections.length === 0) return null;

  return (
    <div className="space-y-12 py-4 sm:space-y-16 sm:py-6">
      {sections.map(({ category, items }) => (
        <ScrollableCategoryRow
          key={category.id}
          category={category}
          items={items}
          wishlistIds={wishlistIds}
          compareIds={compareIds}
          addedFeedbackKey={addedFeedbackKey}
          onOpenProduct={onOpenProduct}
          onAddToCart={onAddToCart}
          onToggleWishlist={onToggleWishlist}
          onQuickView={onQuickView}
          onToggleCompare={onToggleCompare}
          onViewCategory={onViewCategory}
        />
      ))}
    </div>
  );
}
