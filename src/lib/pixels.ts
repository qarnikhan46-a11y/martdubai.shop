import { isValidPixelId, type PixelPlatform } from '../shared/pixels';
import { getActiveCurrencyCode, type PixelSettings } from '../shared/types';

declare global {
  interface Window {
    fbq?: ((...args: any[]) => void) & {
      callMethod?: (...args: any[]) => void;
      queue?: any[];
      loaded?: boolean;
      version?: string;
      push?: (...args: any[]) => void;
    };
    _fbq?: any;
    ttq?: any;
    TiktokAnalyticsObject?: string;
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    snaptr?: ((...args: any[]) => void) & { queue?: any[]; handleRequest?: (...args: any[]) => void };
    pintrk?: ((...args: any[]) => void) & { queue?: any[]; version?: string };
  }
}

const initializedIds = new Set<string>();
const loadedSdkScripts = new Set<string>();

function loadExternalScript(src: string, id: string): void {
  if (loadedSdkScripts.has(id) || document.getElementById(id)) {
    loadedSdkScripts.add(id);
    return;
  }
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  script.referrerPolicy = 'no-referrer-when-downgrade';
  document.head.appendChild(script);
  loadedSdkScripts.add(id);
}

function initMetaPixel(pixelId: string): void {
  if (!isValidPixelId('meta', pixelId)) return;
  const key = `meta:${pixelId}`;
  if (initializedIds.has(key)) return;

  if (!window.fbq) {
    const fbq: any = function (...args: any[]) {
      if (fbq.callMethod) {
        fbq.callMethod.apply(fbq, args);
      } else {
        fbq.queue.push(args);
      }
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq = fbq;
  }
  loadExternalScript('https://connect.facebook.net/en_US/fbevents.js', 'mds-sdk-meta');
  window.fbq?.('init', pixelId);
  window.fbq?.('track', 'PageView');
  initializedIds.add(key);
}

function initTikTokPixel(pixelId: string): void {
  if (!isValidPixelId('tiktok', pixelId)) return;
  const key = `tiktok:${pixelId}`;
  if (initializedIds.has(key)) return;

  window.TiktokAnalyticsObject = 'ttq';
  if (!window.ttq) {
    const ttq: any = [];
    const methods = [
      'page',
      'track',
      'identify',
      'instances',
      'debug',
      'on',
      'off',
      'once',
      'ready',
      'alias',
      'group',
      'enableCookie',
      'disableCookie',
    ];
    methods.forEach((m) => {
      ttq[m] = (...args: any[]) => ttq.push([m, ...args]);
    });
    ttq.load = (id: string) => {
      loadExternalScript(
        `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(id)}&lib=ttq`,
        `mds-sdk-tiktok-${id}`,
      );
    };
    window.ttq = ttq;
  }
  window.ttq.load(pixelId);
  window.ttq.page();
  initializedIds.add(key);
}

function initGoogleTag(tagId: string): void {
  if (!isValidPixelId('google', tagId)) return;
  const key = `google:${tagId}`;
  if (initializedIds.has(key)) return;

  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function (...args: any[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
  }
  loadExternalScript(
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tagId)}`,
    `mds-sdk-gtag-${tagId}`,
  );
  window.gtag('config', tagId);
  initializedIds.add(key);
}

function initGtm(containerId: string): void {
  if (!isValidPixelId('gtm', containerId)) return;
  const key = `gtm:${containerId}`;
  if (initializedIds.has(key)) return;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  loadExternalScript(
    `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`,
    `mds-sdk-gtm-${containerId}`,
  );
  initializedIds.add(key);
}

function initSnapchatPixel(pixelId: string): void {
  if (!isValidPixelId('snapchat', pixelId)) return;
  const key = `snapchat:${pixelId}`;
  if (initializedIds.has(key)) return;

  if (!window.snaptr) {
    const snaptr: any = function (...args: any[]) {
      if (snaptr.handleRequest) {
        snaptr.handleRequest.apply(snaptr, args);
      } else {
        snaptr.queue.push(args);
      }
    };
    snaptr.queue = [];
    window.snaptr = snaptr;
  }
  loadExternalScript('https://sc-static.net/scevent.min.js', 'mds-sdk-snapchat');
  window.snaptr?.('init', pixelId);
  window.snaptr?.('track', 'PAGE_VIEW');
  initializedIds.add(key);
}

function initPinterestTag(tagId: string): void {
  if (!isValidPixelId('pinterest', tagId)) return;
  const key = `pinterest:${tagId}`;
  if (initializedIds.has(key)) return;

  if (!window.pintrk) {
    const pintrk: any = function (...args: any[]) {
      pintrk.queue.push(args);
    };
    pintrk.queue = [];
    pintrk.version = '3.0';
    window.pintrk = pintrk;
  }
  loadExternalScript('https://s.pinimg.com/ct/core.js', 'mds-sdk-pinterest');
  window.pintrk?.('load', tagId);
  window.pintrk?.('page');
  initializedIds.add(key);
}

function initSingle(platform: PixelPlatform, pixelId: string): void {
  if (!pixelId) return;
  switch (platform) {
    case 'meta':
      initMetaPixel(pixelId);
      break;
    case 'tiktok':
      initTikTokPixel(pixelId);
      break;
    case 'google':
      initGoogleTag(pixelId);
      break;
    case 'gtm':
      initGtm(pixelId);
      break;
    case 'snapchat':
      initSnapchatPixel(pixelId);
      break;
    case 'pinterest':
      initPinterestTag(pixelId);
      break;
  }
}

export function syncPixels(pixels?: PixelSettings | null): void {
  if (!pixels || typeof window === 'undefined') return;
  try {
    const primary: PixelPlatform[] = ['meta', 'tiktok', 'google', 'gtm', 'snapchat', 'pinterest'];
    for (const p of primary) {
      const cfg = pixels[p];
      if (cfg?.enabled && cfg.pixelId) {
        initSingle(p, cfg.pixelId);
      }
    }
    if (Array.isArray(pixels.custom)) {
      for (const item of pixels.custom) {
        if (item?.enabled && item.pixelId) {
          initSingle(item.platform, item.pixelId);
        }
      }
    }
  } catch {
    // Ignore third-party script or ad-blocker errors
  }
}

export function trackPixelPageView(path?: string): void {
  if (typeof window === 'undefined' || initializedIds.size === 0) return;
  try {
    window.fbq?.('track', 'PageView');
    window.ttq?.page?.();
    if (window.gtag && path) {
      window.gtag('event', 'page_view', { page_path: path });
    }
    window.snaptr?.('track', 'PAGE_VIEW');
    window.pintrk?.('track', 'pagevisit');
    window.dataLayer?.push({ event: 'page_view', page_path: path || window.location.pathname });
  } catch {
    // Ignore third-party script errors
  }
}

export function trackPixelViewContent(params: { id: number; title: string; priceAed: number }): void {
  if (typeof window === 'undefined' || initializedIds.size === 0) return;
  try {
    window.fbq?.('track', 'ViewContent', {
      content_ids: [String(params.id)],
      content_name: params.title,
      content_type: 'product',
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
    });
    window.ttq?.track?.('ViewContent', {
      content_id: String(params.id),
      content_name: params.title,
      content_type: 'product',
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
    });
    window.gtag?.('event', 'view_item', {
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
      items: [{ item_id: String(params.id), item_name: params.title, price: params.priceAed }],
    });
    window.snaptr?.('track', 'VIEW_CONTENT', {
      item_ids: [String(params.id)],
      currency: getActiveCurrencyCode(),
      price: params.priceAed,
    });
    window.pintrk?.('track', 'viewcategory', {
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
      line_items: [{ product_id: String(params.id), product_name: params.title, product_price: params.priceAed }],
    });
  } catch {
    // Ignore third-party script errors
  }
}

export function trackPixelAddToCart(params: {
  id: number;
  title: string;
  priceAed: number;
  quantity: number;
}): void {
  if (typeof window === 'undefined' || initializedIds.size === 0) return;
  try {
    window.fbq?.('track', 'AddToCart', {
      content_ids: [String(params.id)],
      content_name: params.title,
      content_type: 'product',
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
      num_items: params.quantity,
    });
    window.ttq?.track?.('AddToCart', {
      content_id: String(params.id),
      content_name: params.title,
      content_type: 'product',
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
      quantity: params.quantity,
    });
    window.gtag?.('event', 'add_to_cart', {
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
      items: [
        {
          item_id: String(params.id),
          item_name: params.title,
          price: params.priceAed,
          quantity: params.quantity,
        },
      ],
    });
    window.snaptr?.('track', 'ADD_CART', {
      item_ids: [String(params.id)],
      currency: getActiveCurrencyCode(),
      price: params.priceAed,
      number_items: params.quantity,
    });
    window.pintrk?.('track', 'addtocart', {
      currency: getActiveCurrencyCode(),
      value: params.priceAed,
      order_quantity: params.quantity,
      line_items: [
        {
          product_id: String(params.id),
          product_name: params.title,
          product_price: params.priceAed,
          product_quantity: params.quantity,
        },
      ],
    });
  } catch {
    // Ignore third-party script errors
  }
}

export function trackPixelInitiateCheckout(params: { valueAed: number; itemCount: number }): void {
  if (typeof window === 'undefined' || initializedIds.size === 0) return;
  try {
    window.fbq?.('track', 'InitiateCheckout', {
      currency: getActiveCurrencyCode(),
      value: params.valueAed,
      num_items: params.itemCount,
    });
    window.ttq?.track?.('InitiateCheckout', {
      currency: getActiveCurrencyCode(),
      value: params.valueAed,
      quantity: params.itemCount,
    });
    window.gtag?.('event', 'begin_checkout', {
      currency: getActiveCurrencyCode(),
      value: params.valueAed,
    });
    window.snaptr?.('track', 'START_CHECKOUT', {
      currency: getActiveCurrencyCode(),
      price: params.valueAed,
      number_items: params.itemCount,
    });
  } catch {
    // Ignore third-party script errors
  }
}

export function trackPixelPurchase(params: {
  orderNumber: string;
  valueAed: number;
  itemCount: number;
}): void {
  if (typeof window === 'undefined' || initializedIds.size === 0) return;
  try {
    window.fbq?.('track', 'Purchase', {
      currency: getActiveCurrencyCode(),
      value: params.valueAed,
      order_id: params.orderNumber,
      num_items: params.itemCount,
    });
    window.ttq?.track?.('CompletePayment', {
      currency: getActiveCurrencyCode(),
      value: params.valueAed,
      order_id: params.orderNumber,
      quantity: params.itemCount,
    });
    window.gtag?.('event', 'purchase', {
      transaction_id: params.orderNumber,
      currency: getActiveCurrencyCode(),
      value: params.valueAed,
    });
    window.snaptr?.('track', 'PURCHASE', {
      transaction_id: params.orderNumber,
      currency: getActiveCurrencyCode(),
      price: params.valueAed,
      number_items: params.itemCount,
    });
    window.pintrk?.('track', 'checkout', {
      order_id: params.orderNumber,
      currency: getActiveCurrencyCode(),
      value: params.valueAed,
      order_quantity: params.itemCount,
    });
    window.dataLayer?.push({
      event: 'purchase',
      ecommerce: {
        transaction_id: params.orderNumber,
        currency: getActiveCurrencyCode(),
        value: params.valueAed,
      },
    });
  } catch {
    // Ignore third-party script errors
  }
}
