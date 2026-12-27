import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
} from 'lucide-react';
import type { Banner, Product } from '../shared/types';
import heroDubaiGold from '../assets/images/hero_dubai_gold_1798289945204.jpg';
import heroHomeDecor from '../assets/images/hero_home_decor_1798289944831.jpg';
import heroCarLuxury from '../assets/images/hero_car_luxury_1798289946374.jpg';
import heroSmartLiving from '../assets/images/hero_smart_living_1798289945618.jpg';

interface PosterBannerCarouselProps {
  banners?: Banner[];
  products: Product[];
  onNavigateCta: (ctaLink: string) => void;
  onOpenProduct: (slug: string) => void;
}

interface EditorialSlide {
  id: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  perks: string[];
  ctaLabel: string;
  ctaLink: string;
  image: string;
  fallbackImage: string;
  imageAlt: string;
  imagePosition: string;
}

const FALLBACK_IMAGES = [heroDubaiGold, heroHomeDecor, heroCarLuxury, heroSmartLiving];

function resolveAssetForSubpath(rawUrl: string): string {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  if (url.startsWith('/assets/')) {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
    if (base) return `${base}${url}`;
    // Detect GitHub Pages project subpath at runtime if built without VITE_BASE_PATH
    if (typeof window !== 'undefined') {
      const segs = window.location.pathname.split('/').filter(Boolean);
      if (
        segs.length > 0 &&
        !['products', 'categories', 'product', 'admin'].includes(segs[0].toLowerCase()) &&
        window.location.hostname.endsWith('github.io')
      ) {
        return `/${segs[0]}${url}`;
      }
    }
  }
  return url;
}

const BUILTIN_SLIDES: EditorialSlide[] = [
  {
    id: 'dubai-store',
    eyebrow: 'MART DUBAI.SHOP',
    headline: 'Your Trusted Online Store in UAE',
    subtitle:
      'Premium quality, best prices & fast 3–5 day delivery across all 7 Emirates with FREE Cash on Delivery.',
    perks: ['Premium Quality', 'FREE Cash on Delivery', '7-Day Easy Returns'],
    ctaLabel: 'Shop Now',
    ctaLink: '#all-products',
    image: heroDubaiGold,
    fallbackImage: heroDubaiGold,
    imageAlt: 'Dubai skyline at golden hour with matte black and gold shopping bags on marble',
    imagePosition: 'object-right sm:object-[78%_center]',
  },
  {
    id: 'home-decor',
    eyebrow: 'HOME DECOR & AMBIENCE',
    headline: 'Calm Spaces, Elevated Living',
    subtitle:
      'Sculptural aroma diffusers, warm ambient lamps & modern home accents curated for UAE interiors.',
    perks: ['Curated Aesthetic', '3–5 Days Delivery', 'Cash on Delivery'],
    ctaLabel: 'Shop Home Decor',
    ctaLink: '/products?category=home-decor-accessories',
    image: heroHomeDecor,
    fallbackImage: heroHomeDecor,
    imageAlt: 'Minimalist sunlit living room console with glowing aroma diffuser and gold accents',
    imagePosition: 'object-right sm:object-[75%_center]',
  },
  {
    id: 'car-accessories',
    eyebrow: 'CAR & BIKE ACCESSORIES',
    headline: 'Upgrade Every Drive',
    subtitle:
      'Electric bakhoor burners, compact 12V vacuums & luxury cabin organizers delivered to your doorstep.',
    perks: ['Everyday Essentials', 'FREE Cash on Delivery', '7-Day Easy Returns'],
    ctaLabel: 'Shop Car Essentials',
    ctaLink: '/products?category=car-bike-accessories',
    image: heroCarLuxury,
    fallbackImage: heroCarLuxury,
    imageAlt: 'Luxury car interior with brushed gold electric bakhoor burner on console',
    imagePosition: 'object-right sm:object-[76%_center]',
  },
  {
    id: 'kitchen-appliances',
    eyebrow: 'KITCHEN & APPLIANCES',
    headline: 'Smart Tech, Better Mornings',
    subtitle:
      'Multi-function slow juicers, electric shoe dryers & practical home appliances built to save you time.',
    perks: ['Smart Practical Design', '3–5 Days Delivery', '7-Day Easy Returns'],
    ctaLabel: 'Shop Appliances',
    ctaLink: '/products?category=electronics-appliances',
    image: heroSmartLiving,
    fallbackImage: heroSmartLiving,
    imageAlt: 'Marble kitchen counter with matte white and gold slow juicer and fresh orange juice',
    imagePosition: 'object-right sm:object-[78%_center]',
  },
];

export function PurpleBannerCarousel({ banners = [], onNavigateCta }: PosterBannerCarouselProps) {
  const slides: EditorialSlide[] = useMemo(() => {
    const activeAdmin = (banners || [])
      .filter((b) => b && b.isActive !== false && (b.title?.trim() || b.imageUrl?.trim()))
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

    if (activeAdmin.length === 0) return BUILTIN_SLIDES;

    return activeAdmin.map((b, idx) => {
      const fb = FALLBACK_IMAGES[idx % FALLBACK_IMAGES.length];
      const cleanedImg = resolveAssetForSubpath(b.imageUrl || '') || fb;
      return {
        id: `admin-banner-${b.id}`,
        eyebrow: (b.badgeText || 'MART DUBAI.SHOP').trim(),
        headline: (b.title || 'Trending UAE Essentials').trim(),
        subtitle:
          (b.subtitle || '').trim() ||
          'Fast 3–5 day delivery across all 7 Emirates with FREE Cash on Delivery.',
        perks: ['FREE Cash on Delivery', '3–5 Days Delivery', '7-Day Easy Returns'],
        ctaLabel: (b.ctaLabel || 'Shop Now').trim(),
        ctaLink: (b.ctaLink || '#all-products').trim(),
        image: cleanedImg,
        fallbackImage: fb,
        imageAlt: b.title || 'MART DUBAI.SHOP Banner',
        imagePosition: 'object-center sm:object-right',
      };
    });
  }, [banners]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, number>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [index, slides.length]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const goPrev = () => setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % slides.length);

  return (
    <section
      aria-label="Featured Store Banners"
      className="relative w-full overflow-hidden border-b border-black/8 bg-[var(--bg)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || slides.length <= 1) return;
        const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
        if (delta > 45) goPrev();
        else if (delta < -45) goNext();
        touchStartX.current = null;
      }}
    >
      <div className="relative min-h-[340px] w-full sm:min-h-[420px] lg:min-h-[500px]">
        {slides.map((slide, idx) => {
          const active = idx === index;
          const failLevel = brokenImages[slide.id] || 0;
          const resolvedSrc =
            failLevel === 0
              ? resolveAssetForSubpath(slide.image)
              : failLevel === 1
                ? resolveAssetForSubpath(slide.fallbackImage)
                : '';

          return (
            <div
              key={slide.id}
              aria-hidden={!active}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                active ? 'pointer-events-auto z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
              }`}
            >
              {/* Branded gradient base so a slide NEVER looks blank or broken */}
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 82% 28%, rgba(var(--accent-rgb), 0.22) 0%, transparent 55%), linear-gradient(125deg, #ffffff 0%, var(--surface-soft) 100%)',
                }}
              />

              {/* Full-bleed solid photographic background with graceful error fallback */}
              {resolvedSrc && (
                <img
                  src={resolvedSrc}
                  alt={slide.imageAlt}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding={idx === 0 ? 'sync' : 'async'}
                  fetchPriority={idx === 0 ? 'high' : 'low'}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    setBrokenImages((prev) => ({
                      ...prev,
                      [slide.id]: Math.min(2, (prev[slide.id] || 0) + 1),
                    }));
                  }}
                  className={`absolute inset-0 h-full w-full object-cover ${slide.imagePosition}`}
                />
              )}

              {/* Crisp editorial fade from solid light left side into photo on right */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/45 sm:via-white/82 sm:to-transparent md:from-white md:via-white/65 md:to-transparent"
              />
              {/* Extra bottom readability fade on mobile */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white/80 to-transparent sm:hidden"
              />

              {/* Slide Content Container */}
              <div className="relative z-10 mx-auto flex h-full min-h-[340px] max-w-[1360px] items-center px-5 pb-14 pt-8 sm:min-h-[420px] sm:px-14 sm:pb-16 sm:pt-12 lg:min-h-[500px] lg:px-16">
                <div className="max-w-[540px]">
                  <div className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-[var(--accent-depth)] sm:text-xs">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--sale)]" />
                    <span>{slide.eyebrow}</span>
                  </div>

                  <h1
                    className="font-editorial mt-2.5 text-[30px] font-extrabold leading-[1.08] tracking-tight text-[var(--ink)] sm:mt-3 sm:text-[44px] lg:text-[56px]"
                    style={{ textWrap: 'balance' }}
                  >
                    {slide.headline}
                  </h1>

                  <p className="mt-3 max-w-[460px] text-[13px] font-medium leading-relaxed text-[var(--ink-secondary)] sm:mt-4 sm:text-[15px]">
                    {slide.subtitle}
                  </p>

                  {/* 3 Clean Trust Perks */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mt-5">
                    {slide.perks.map((perk) => (
                      <span
                        key={perk}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ink)] sm:text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-depth)] sm:h-4 sm:w-4" />
                        <span>{perk}</span>
                      </span>
                    ))}
                  </div>

                  {/* Primary Theme CTA */}
                  <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-7">
                    <button
                      type="button"
                      onClick={() => onNavigateCta(slide.ctaLink)}
                      className="btn-gold inline-flex h-11 items-center gap-2 px-6 text-xs font-extrabold shadow-md transition hover:-translate-y-0.5 sm:h-12 sm:px-8 sm:text-sm"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      <span>{slide.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Desktop-only left/right arrows */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/95 text-[var(--ink)] shadow-md transition hover:scale-105 hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] sm:flex lg:left-5 lg:h-11 lg:w-11"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/95 text-[var(--ink)] shadow-md transition hover:scale-105 hover:bg-[var(--accent-bright)] hover:text-[var(--accent-ink)] sm:flex lg:right-5 lg:h-11 lg:w-11"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {/* Clean Bottom Pagination Pill */}
            <div className="absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/75 px-3.5 py-1.5 backdrop-blur-xs sm:bottom-5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === index ? 'w-7 bg-[var(--accent-bright)]' : 'w-2 bg-white/60 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
