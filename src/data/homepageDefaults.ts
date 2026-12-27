import { PURPLE_ASSETS } from './homepageAssets';
import type {
  Banner,
  HomepageContentConfig,
  PolicyPagesConfig,
  SocialLinksConfig,
  StoreSettings,
} from '../shared/types';

export const DEFAULT_HOMEPAGE_CONTENT: HomepageContentConfig = {
  whyBadge: 'WHY CHOOSE US',
  whySubtitle: 'Shopping made simple',
  whyHeading: 'Why Shop With Us?',
  whyDescription:
    'We bring you trending products across home, beauty, electronics, car care and more, all in one place. Our focus is on value, convenience and a smooth shopping experience across the UAE.',
  whyCtaLabel: 'Shop all products',
  whyRows: [
    { feature: 'Trending products across curated categories', ours: true, others: false },
    { feature: 'Affordable prices & genuine bundle deals', ours: true, others: false },
    { feature: 'Cash on Delivery across all 7 Emirates', ours: true, others: false },
    { feature: '3–5 days delivery & 7-day easy returns', ours: true, others: false },
  ],
  storyBadge: 'OUR STORY',
  storyHeading: 'Made with intention,',
  storyHighlight: 'built to last',
  storyBody:
    'Every item at MART DUBAI.SHOP is selected for everyday usefulness, lasting quality, and honest UAE value — delivered right to your door with simple Cash on Delivery.',
  storyCtaLabel: 'Shop Now',
  storyImageUrl: PURPLE_ASSETS.storyBags,
  journeyBadge: 'OUR JOURNEY',
  journeyHeading: 'Everything you need, one trusted store',
  journeyDescription:
    'MART DUBAI.SHOP brings you trending products for your home, kitchen, health & beauty, car accessories, gadgets and more. We pick items for their everyday usefulness and deliver across the UAE with Cash on Delivery available.',
  journeySteps: [
    { step: 'STEP 1', title: 'Browse and choose.', description: 'Explore collections and pick your favorites in seconds.' },
    { step: 'STEP 2', title: 'Place your order.', description: 'Checkout quickly with FREE Cash on Delivery — no card needed.' },
    { step: 'STEP 3', title: 'We confirm your order.', description: 'We verify your details and dispatch straight to your doorstep.' },
  ],
  facebookUrl: 'https://www.facebook.com',
  feedbackHeading: 'Facebook Community Feedback',
  feedbackSubtitle: 'Discover what shoppers are saying about their shopping experience with MART DUBAI.SHOP.',
  newsletterHeading: 'Join our community',
  newsletterSubtitle: 'Get new arrivals and exclusive offers straight to your inbox.',
  newsletterPlaceholder: 'Your email address',
  newsletterButtonLabel: 'Subscribe',
  collectionCards: [
    {
      title: 'Electronics & Appliances',
      slug: 'electronics-appliances',
      imageUrl: PURPLE_ASSETS.catElectronics,
      badgeNumber: 1,
    },
    {
      title: 'Car & Bike Accessories',
      slug: 'car-bike-accessories',
      imageUrl: PURPLE_ASSETS.catAuto,
      badgeNumber: 2,
    },
    {
      title: 'Health & Beauty',
      slug: 'health-beauty',
      imageUrl: PURPLE_ASSETS.catBeauty,
      badgeNumber: 3,
    },
  ],
};

export const DEFAULT_SOCIAL_LINKS: SocialLinksConfig = {
  facebook: 'https://www.facebook.com',
  instagram: 'https://www.instagram.com',
  youtube: 'https://www.youtube.com',
  tiktok: 'https://www.tiktok.com',
  x: 'https://x.com',
};

export const DEFAULT_POLICY_PAGES: PolicyPagesConfig = {
  privacy:
    'At MART DUBAI.SHOP, we respect your privacy. Information submitted during checkout (name, delivery address, and contact details for courier delivery) is used solely to confirm, fulfill, and deliver your Cash on Delivery order across the UAE. Reviewer email addresses and newsletter emails are stored securely and never shared publicly or sold to third parties. For privacy requests, email us at Martdubaishop@gmail.com.',
  refund:
    'We offer a 7-day easy return & refund policy. If your item arrives damaged, defective, or incorrect, email our support team at Martdubaishop@gmail.com within 7 days of delivery with your order number and clear photos of the item. Once inspected and approved, we will arrange a free replacement or full refund.',
  shipping:
    'We deliver across all 7 UAE Emirates — Dubai, Abu Dhabi, Sharjah, Ajman, Ras Al Khaimah, Fujairah, and Umm Al Quwain. Standard delivery time is 3–5 business days with Cash on Delivery available at your doorstep. For delivery questions, email Martdubaishop@gmail.com.',
};

export const DEFAULT_PURPLE_BANNERS: Banner[] = [
  {
    id: 9001,
    badgeText: 'UAE Trending Store',
    title: 'MART DUBAI.SHOP',
    subtitle: 'Handpicked electronics, car care, beauty & home essentials delivered in 3–5 days with Cash on Delivery.',
    imageUrl: 'https://cdn.shopify.com/s/files/1/0859/6707/7573/files/Jellyfish_Flame_Diffuser_Ad.png?v=1797317938',
    ctaLabel: 'Shop All Products',
    ctaLink: '#all-products',
    bgColor: '#390078',
    isActive: true,
    sortOrder: 0,
  },
  {
    id: 9002,
    badgeText: 'Car & Tech Deals',
    title: 'Smart Car & Home Gadgets',
    subtitle: 'Upgrade every drive and room with top-rated chargers, bakhoor burners, projectors & dryers.',
    imageUrl: 'https://cdn.shopify.com/s/files/1/0859/6707/7573/files/WhatsAppImage2026-12-16at11.28.51PM.jpg?v=1797509897',
    ctaLabel: 'Browse Car Gear',
    ctaLink: '#shop-by-collection',
    bgColor: '#4B0099',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 9003,
    badgeText: '7-Day Easy Returns',
    title: 'Kitchen & Wellness Favorites',
    subtitle: 'Save up to 50% on slow juicers, food warmers, massagers & lighted makeup mirrors.',
    imageUrl: 'https://cdn.shopify.com/s/files/1/0859/6707/7573/files/Gemini_Generated_Image_177adcf86a0f3684_1.jpg?v=1797587587',
    ctaLabel: 'View Featured',
    ctaLink: '#featured-products',
    bgColor: '#5B18B8',
    isActive: true,
    sortOrder: 2,
  },
];

function normalizeBundledImageUrl(url: string | undefined, fallback: string, legacyPrefix?: string): string {
  const clean = String(url || '').trim();
  if (!clean) return fallback;
  // Stale root-relative dev or hashed Vite paths saved into Firestore break on subpaths (e.g., GitHub Pages)
  if (clean.startsWith('/src/assets/') || clean.startsWith('/assets/')) {
    if (!legacyPrefix || clean.includes(legacyPrefix) || clean.includes('purple_story_bags') || clean.includes('our_story_dubai')) {
      return fallback;
    }
    return fallback;
  }
  return clean;
}

export function resolveHomepageContent(settings: StoreSettings): HomepageContentConfig {
  const incoming = settings.homepageContent;
  const resolvedCards =
    Array.isArray(incoming?.collectionCards) && incoming.collectionCards.length > 0
      ? incoming.collectionCards.map((card, idx) => {
          const fallbackCard =
            DEFAULT_HOMEPAGE_CONTENT.collectionCards[idx] ||
            DEFAULT_HOMEPAGE_CONTENT.collectionCards[0];
          return {
            ...card,
            imageUrl: normalizeBundledImageUrl(card.imageUrl, fallbackCard.imageUrl, 'cat_'),
          };
        })
      : DEFAULT_HOMEPAGE_CONTENT.collectionCards;

  return {
    ...DEFAULT_HOMEPAGE_CONTENT,
    ...(incoming || {}),
    whyRows:
      Array.isArray(incoming?.whyRows) && incoming.whyRows.length > 0
        ? incoming.whyRows
        : DEFAULT_HOMEPAGE_CONTENT.whyRows,
    journeySteps:
      Array.isArray(incoming?.journeySteps) && incoming.journeySteps.length > 0
        ? incoming.journeySteps
        : DEFAULT_HOMEPAGE_CONTENT.journeySteps,
    collectionCards: resolvedCards,
    storyImageUrl: normalizeBundledImageUrl(
      incoming?.storyImageUrl,
      DEFAULT_HOMEPAGE_CONTENT.storyImageUrl,
      'story',
    ),
  };
}

export function resolveSocialLinks(settings: StoreSettings): SocialLinksConfig {
  return {
    ...DEFAULT_SOCIAL_LINKS,
    ...(settings.socialLinks || {}),
  };
}

export function resolvePolicyPages(settings: StoreSettings): PolicyPagesConfig {
  return {
    ...DEFAULT_POLICY_PAGES,
    ...(settings.policyPages || {}),
  };
}

export function resolveThreeBanners(adminBanners: Banner[]): Banner[] {
  const active = (adminBanners || [])
    .filter((b) => b.isActive !== false && (b.title || b.imageUrl))
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  // If admin configured at least 1 banner, prefer them; fill remaining slots up to EXACTLY 3
  // with our high-res purple banners (never duplicate URLs).
  if (active.length >= 3) return active.slice(0, 3);
  const result: Banner[] = [...active];
  for (const fallback of DEFAULT_PURPLE_BANNERS) {
    if (result.length >= 3) break;
    result.push(fallback);
  }
  return result.slice(0, 3);
}
