import type { StorefrontPayload } from '../lib/api';
import { DEFAULT_HOMEPAGE_CONTENT, DEFAULT_POLICY_PAGES, DEFAULT_PURPLE_BANNERS, DEFAULT_SOCIAL_LINKS } from './homepageDefaults';
import { SHOPIFY_IMPORT_CATEGORIES, SHOPIFY_IMPORT_PRODUCTS } from './shopifyImport';

// Public storefront snapshot containing the exact 8 Shopify collections and 39 imported products.
export const STOREFRONT_FALLBACK: StorefrontPayload = {
  settings: {
    storeName: 'MART DUBAI.SHOP',
    websiteTitle: 'MART DUBAI.SHOP — UAE Online Store | Cash on Delivery',
    logoUrl: '',
    announcementEnabled: true,
    announcementText: 'Cash on Delivery across all 7 UAE Emirates • 3–5 Days Delivery • 7-Day Easy Returns',
    contactEmail: 'Martdubaishop@gmail.com',
    contactPhone: '',
    contactAddress: 'Dubai, United Arab Emirates',
    footerAbout:
      'martdubai.shop is your online store for trending products in the UAE. Browse our collections and get your order delivered to your door in 3–5 days, with Cash on Delivery available.',
    footerCopyright: '© 2026 MART DUBAI.SHOP. All rights reserved.',
    currency: 'AED',
    currencyLabel: 'AED',
    shippingFeeFils: 0,
    freeDeliveryLabel: '3–5 Days Delivery across UAE',
    codBadgeText: 'Cash on Delivery',
    activeThemeId: 'gold-obsidian',
    openingGateEnabled: true,
    featuredProductIds: [1039, 1019],
    homepageContent: DEFAULT_HOMEPAGE_CONTENT,
    socialLinks: DEFAULT_SOCIAL_LINKS,
    policyPages: DEFAULT_POLICY_PAGES,
    sections: [
      { id: 'hero_slider', label: 'Hero Product Showcase', enabled: true, order: 1 },
      { id: 'trust_strip', label: 'COD & Delivery Strip', enabled: true, order: 2 },
      { id: 'banners', label: 'Promotional Banners', enabled: true, order: 3 },
      { id: 'deals', label: 'Deals & Special Offers', enabled: true, order: 4 },
      { id: 'categories', label: 'Collections Grid', enabled: true, order: 5 },
      { id: 'featured_products', label: 'Featured Products & Catalog', enabled: true, order: 6 },
      { id: 'best_sellers', label: 'Best-Selling Products', enabled: true, order: 7 },
      { id: 'new_arrivals', label: 'New Arrivals', enabled: true, order: 8 },
      { id: 'story', label: 'Brand Promise & Story', enabled: true, order: 9 },
      { id: 'cod_guarantee', label: 'Order Tracking & COD Promise', enabled: true, order: 10 },
    ],
    whatsapp: {
      enabled: true,
      phone: '',
      defaultMessage: 'Hi MART DUBAI.SHOP, I have a question about a product.',
      position: 'bottom-right',
    },
    pixels: {
      meta: { enabled: false, pixelId: '' },
      tiktok: { enabled: false, pixelId: '' },
      google: { enabled: false, pixelId: '' },
      gtm: { enabled: false, pixelId: '' },
      snapchat: { enabled: false, pixelId: '' },
      pinterest: { enabled: false, pixelId: '' },
      custom: [],
    },
  },
  categories: SHOPIFY_IMPORT_CATEGORIES,
  banners: DEFAULT_PURPLE_BANNERS,
  products: SHOPIFY_IMPORT_PRODUCTS,
  heroProducts: SHOPIFY_IMPORT_PRODUCTS.filter((p) => p.showInHero),
  dealSections: [],
  bestSellerIds: [1039, 1019, 1005, 1038],
};
