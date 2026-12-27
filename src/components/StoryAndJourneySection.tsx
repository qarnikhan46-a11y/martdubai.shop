import { useEffect, useState } from 'react';
import { ArrowRight, ShoppingBag, Star } from 'lucide-react';
import { PURPLE_ASSETS } from '../data/homepageAssets';
import { buildWhatsAppUrl } from '../lib/api';
import type { HomepageContentConfig, WhatsAppSettings } from '../shared/types';

interface StoryAndJourneySectionProps {
  content: HomepageContentConfig;
  whatsapp?: WhatsAppSettings;
  onWhatsAppUnconfigured?: () => void;
  onShopNow: () => void;
}

export function StoryAndJourneySection({
  content,
  whatsapp,
  onWhatsAppUnconfigured,
  onShopNow,
}: StoryAndJourneySectionProps) {
  const preferredImg = content.storyImageUrl || PURPLE_ASSETS.storyBags;
  const [imgSrc, setImgSrc] = useState(preferredImg);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgSrc(preferredImg);
    setImgFailed(false);
  }, [preferredImg]);

  const waUrl = whatsapp?.phone
    ? buildWhatsAppUrl(whatsapp.phone, whatsapp.defaultMessage)
    : '';
  const showWa = Boolean(waUrl || whatsapp?.enabled !== false || !(whatsapp?.phone || '').trim());

  const waSvg = (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-6 w-6 fill-current"
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.87 9.87 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.82 14.01c-.25.7-1.45 1.34-2.01 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.36-5.16-4.56-.15-.2-1.23-1.64-1.23-3.13s.78-2.22 1.06-2.52c.28-.3.61-.38.81-.38.2 0 .4 0 .58.01.19.01.44-.07.69.53.25.6.85 2.08.93 2.23.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.39-.46.53-.15.15-.31.32-.13.62.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.66-.08.18-.2.76-.88.96-1.19.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.13.08.73-.17 1.43Z" />
    </svg>
  );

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
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onShopNow}
                className="btn-gold inline-flex h-11 items-center gap-2 px-7 text-xs font-extrabold sm:text-sm"
              >
                {content.storyCtaLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
              {showWa &&
                (waUrl ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat on WhatsApp"
                    title="Chat on WhatsApp"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_20px_-6px_rgba(37,211,102,0.7)] transition hover:scale-105 hover:brightness-105 active:scale-95"
                  >
                    {waSvg}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onWhatsAppUnconfigured}
                    aria-label="WhatsApp Support"
                    title="WhatsApp Support"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_8px_20px_-6px_rgba(37,211,102,0.7)] transition hover:scale-105 hover:brightness-105 active:scale-95"
                  >
                    {waSvg}
                  </button>
                ))}
            </div>
          </div>

          <div className="w-full shrink-0 md:w-[38%]">
            <div className="overflow-hidden rounded-2xl border-2 border-white bg-[var(--surface-soft)] shadow-lg">
              {!imgFailed ? (
                <img
                  src={imgSrc}
                  alt="Curated MART DUBAI.SHOP lifestyle collection"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (imgSrc !== PURPLE_ASSETS.storyBags) {
                      setImgSrc(PURPLE_ASSETS.storyBags);
                    } else {
                      setImgFailed(true);
                    }
                  }}
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-[var(--accent-soft)] p-6 text-center text-[var(--ink-secondary)]">
                  <ShoppingBag className="h-9 w-9 text-[var(--accent-depth)]" />
                  <span className="font-editorial text-base font-bold text-[var(--ink)]">
                    MART DUBAI.SHOP
                  </span>
                </div>
              )}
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
