import { ArrowRight, Star } from 'lucide-react';
import { PURPLE_ASSETS } from '../data/homepageAssets';
import type { HomepageContentConfig } from '../shared/types';

interface StoryAndJourneySectionProps {
  content: HomepageContentConfig;
  onShopNow: () => void;
}

export function StoryAndJourneySection({ content, onShopNow }: StoryAndJourneySectionProps) {
  const storyImg = content.storyImageUrl || PURPLE_ASSETS.storyBags;

  return (
    <div id="our-story" className="mx-auto w-full max-w-[1180px] space-y-6 px-4 sm:px-6">
      {/* Row 6: Our Story (Full-Width Dedicated Section) */}
      <section
        className="luxe-card overflow-hidden rounded-[24px] p-6 sm:p-8 lg:p-10"
        style={{
          background:
            'linear-gradient(135deg, var(--card-bg) 0%, var(--accent-soft) 100%)',
        }}
      >
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row lg:gap-10">
          <div className="max-w-xl flex-1">
            <span className="gold-pill-badge inline-flex items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
              {content.storyBadge}
            </span>
            <h2 className="font-editorial mt-3 text-2xl font-bold leading-[1.12] text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {content.storyHeading}{' '}
              <span className="block italic text-[var(--accent-depth)]">{content.storyHighlight}</span>
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
              {content.storyBody}
            </p>
            <button
              type="button"
              onClick={onShopNow}
              className="btn-gold mt-5 inline-flex h-11 items-center gap-2 px-7 text-xs font-extrabold sm:text-sm"
            >
              {content.storyCtaLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="w-full shrink-0 md:w-[38%]">
            <div className="overflow-hidden rounded-2xl border-2 border-white bg-white shadow-lg">
              <img
                src={storyImg}
                alt="MART DUBAI.SHOP"
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Row 7: Our Journey (Full-Width Dedicated Section) */}
      <section className="luxe-card overflow-hidden rounded-[24px] bg-[var(--card-bg)] p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center lg:gap-12">
          <div className="max-w-lg flex-1">
            <span className="gold-pill-badge inline-flex items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
              {content.journeyBadge}
            </span>
            <h2 className="font-editorial mt-3 text-2xl font-bold leading-[1.12] text-[var(--ink)] sm:text-3xl lg:text-4xl">
              {content.journeyHeading}
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
              {content.journeyDescription}
            </p>
          </div>

          <div className="relative w-full shrink-0 pl-10 md:w-[44%]">
            <div
              aria-hidden="true"
              className="absolute bottom-3 left-3.5 top-3 w-[3px] rounded-full sm:left-4"
              style={{
                background:
                  'linear-gradient(to bottom, var(--accent-secondary), var(--accent-bright), var(--accent-depth))',
              }}
            />
            <ol className="space-y-5">
              {content.journeySteps.map((st, idx) => (
                <li key={`${st.step}-${idx}`} className="relative">
                  <span
                    className="absolute -left-10 top-0.5 flex h-7 w-7 items-center justify-center rounded-full shadow-sm ring-4 ring-white"
                    style={{
                      backgroundColor: 'var(--accent-bright)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    <Star className="h-3.5 w-3.5 fill-current" />
                  </span>
                  <p className="text-[10px] font-black uppercase tracking-wider text-[var(--accent-depth)]">
                    {st.step}
                  </p>
                  <p className="font-editorial text-base font-bold text-[var(--ink)]">{st.title}</p>
                  {st.description && (
                    <p className="mt-0.5 text-xs leading-snug text-[var(--ink-secondary)]">
                      {st.description}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
