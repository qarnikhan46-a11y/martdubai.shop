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
    <section
      id="our-story"
      className="mx-auto grid w-full max-w-[1360px] grid-cols-1 gap-4 px-4 sm:px-6 lg:grid-cols-2 lg:gap-5"
    >
      {/* LEFT — Our Story */}
      <div className="luxe-card flex flex-col justify-between gap-5 overflow-hidden rounded-[24px] bg-gradient-to-br from-white via-[#FFFDF5] to-[#FFF2C2] p-6 sm:p-7 md:flex-row md:items-center">
        <div className="max-w-md md:pr-2">
          <span className="gold-pill-badge inline-flex items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
            {content.storyBadge}
          </span>
          <h2 className="font-editorial mt-3 text-2xl font-bold leading-[1.12] text-[#0A0A0A] sm:text-3xl">
            {content.storyHeading}{' '}
            <span className="block italic text-[#B88400]">{content.storyHighlight}</span>
          </h2>
          <p className="mt-3 text-xs leading-relaxed text-[#3F3F46] sm:text-sm">
            {content.storyBody}
          </p>
          <button
            type="button"
            onClick={onShopNow}
            className="btn-gold mt-5 inline-flex h-10 items-center gap-2 px-6 text-xs font-extrabold sm:h-11 sm:text-sm"
          >
            {content.storyCtaLabel}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="shrink-0 md:w-[42%]">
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

      {/* RIGHT — Our Journey with Gold Vertical Timeline */}
      <div className="luxe-card flex flex-col justify-between gap-5 overflow-hidden rounded-[24px] bg-white p-6 sm:flex-row sm:items-center sm:p-7">
        <div className="max-w-sm">
          <span className="gold-pill-badge inline-flex items-center rounded-full px-3.5 py-1 text-[10px] font-black uppercase tracking-wider">
            {content.journeyBadge}
          </span>
          <h2 className="font-editorial mt-3 text-2xl font-bold leading-[1.12] text-[#0A0A0A] sm:text-3xl">
            {content.journeyHeading}
          </h2>
          <p className="mt-3 text-xs leading-relaxed text-[#52525B] sm:text-sm">
            {content.journeyDescription}
          </p>
        </div>

        <div className="relative shrink-0 pl-9 sm:w-[46%] sm:pl-10">
          <div
            aria-hidden="true"
            className="absolute bottom-3 left-3.5 top-3 w-[3px] rounded-full bg-gradient-to-b from-[#FFE082] via-[#FFC107] to-[#E0A300] sm:left-4"
          />
          <ol className="space-y-4">
            {content.journeySteps.map((st, idx) => (
              <li key={`${st.step}-${idx}`} className="relative">
                <span className="absolute -left-9 top-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#FFC107] text-[#0A0A0A] shadow-sm ring-4 ring-white sm:-left-10">
                  <Star className="h-3.5 w-3.5 fill-current" />
                </span>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#B88400]">
                  {st.step}
                </p>
                <p className="font-editorial text-sm font-bold text-[#0A0A0A]">{st.title}</p>
                {st.description && (
                  <p className="mt-0.5 text-[11px] leading-snug text-[#52525B]">
                    {st.description}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
