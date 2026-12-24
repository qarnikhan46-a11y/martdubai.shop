export type PixelPlatform = 'meta' | 'tiktok' | 'google' | 'gtm' | 'snapchat' | 'pinterest';

export interface PixelExtractionResult {
  id: string | null;
  valid: boolean;
  error?: string;
}

export const PIXEL_PLATFORM_META: Record<
  PixelPlatform,
  {
    label: string;
    shortLabel: string;
    exampleId: string;
    placeholder: string;
    helpText: string;
    color: string;
  }
> = {
  meta: {
    label: 'Facebook / Meta Pixel',
    shortLabel: 'Meta',
    exampleId: '123456789012345',
    placeholder: "Paste your Facebook Pixel ID or full <script> code (e.g. fbq('init', '123456789012345'))",
    helpText: 'Auto-tracks PageView, ViewContent, AddToCart, InitiateCheckout & Purchase.',
    color: '#1877F2',
  },
  tiktok: {
    label: 'TikTok Pixel',
    shortLabel: 'TikTok',
    exampleId: 'C1234567890ABCDEFGHI',
    placeholder: "Paste your TikTok Pixel ID or full <script> code (e.g. ttq.load('C123...'))",
    helpText: 'Auto-tracks PageView, ViewContent, AddToCart, InitiateCheckout & CompletePayment.',
    color: '#000000',
  },
  google: {
    label: 'Google Tag (GA4 / Ads)',
    shortLabel: 'Google',
    exampleId: 'G-ABC1234DEF',
    placeholder: "Paste your GA4 / Google Ads ID (G-..., AW-...) or full gtag <script> code",
    helpText: 'Auto-tracks page views, view_item, add_to_cart, begin_checkout & purchase.',
    color: '#4285F4',
  },
  gtm: {
    label: 'Google Tag Manager',
    shortLabel: 'GTM',
    exampleId: 'GTM-ABC1234',
    placeholder: "Paste your GTM Container ID (GTM-XXXXXXX) or full GTM <script> snippet",
    helpText: 'Loads your official GTM container and pushes e-commerce events to dataLayer.',
    color: '#246FDB',
  },
  snapchat: {
    label: 'Snapchat Pixel',
    shortLabel: 'Snap',
    exampleId: 'a1b2c3d4-e5f6-4789-8123-456789abcdef',
    placeholder: "Paste your Snap Pixel ID or full <script> code (e.g. snaptr('init', '...'))",
    helpText: 'Auto-tracks PAGE_VIEW, VIEW_CONTENT, ADD_CART, START_CHECKOUT & PURCHASE.',
    color: '#FFFC00',
  },
  pinterest: {
    label: 'Pinterest Tag',
    shortLabel: 'Pinterest',
    exampleId: '2612345678901',
    placeholder: "Paste your Pinterest Tag ID or full <script> code (e.g. pintrk('load', '...'))",
    helpText: 'Auto-tracks pagevisit, viewcategory, addtocart & checkout.',
    color: '#E60023',
  },
};

const DIRECT_ID_PATTERNS: Record<PixelPlatform, RegExp> = {
  meta: /^\d{8,22}$/,
  tiktok: /^[A-Za-z0-9]{10,36}$/,
  google: /^(G|AW|GT)-[A-Z0-9]{4,20}(?:\/[A-Za-z0-9_-]{4,32})?$/i,
  gtm: /^GTM-[A-Z0-9]{4,12}$/i,
  snapchat: /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i,
  pinterest: /^\d{8,20}$/,
};

export function isValidPixelId(platform: PixelPlatform, id: string): boolean {
  return DIRECT_ID_PATTERNS[platform].test(id.trim());
}

/**
 * Safely extracts ONLY the verified alphanumeric Pixel / Tag ID from either
 * a plain ID or a full copy-pasted vendor <script> snippet.
 * Raw HTML/JS is never persisted or executed.
 */
export function extractPixelId(platform: PixelPlatform, rawInput: string): PixelExtractionResult {
  const input = (rawInput || '').trim();
  if (!input) {
    return { id: null, valid: true };
  }

  // 1. Direct clean ID match
  if (DIRECT_ID_PATTERNS[platform].test(input)) {
    const normalized =
      platform === 'google' || platform === 'gtm'
        ? input.toUpperCase()
        : platform === 'snapchat'
          ? input.toLowerCase()
          : input;
    return { id: normalized, valid: true };
  }

  // 2. Extract from full pasted vendor snippet
  let match: RegExpMatchArray | null = null;
  switch (platform) {
    case 'meta':
      match =
        input.match(/fbq\s*\(\s*['"]init['"]\s*,\s*['"](\d{8,22})['"]/i) ||
        input.match(/[?&]id=(\d{8,22})/i) ||
        input.match(/\b(\d{12,20})\b/);
      break;
    case 'tiktok':
      match =
        input.match(/ttq\.load\s*\(\s*['"]([A-Za-z0-9]{10,36})['"]/i) ||
        input.match(/[?&]sdkid=([A-Za-z0-9]{10,36})/i);
      break;
    case 'google':
      match =
        input.match(/gtag\s*\(\s*['"]config['"]\s*,\s*['"]((?:G|AW|GT)-[A-Z0-9]{4,20})['"]/i) ||
        input.match(/[?&]id=((?:G|AW|GT)-[A-Z0-9]{4,20})/i) ||
        input.match(/\b((?:G|AW|GT)-[A-Z0-9]{4,20})\b/i);
      break;
    case 'gtm':
      match =
        input.match(/['"](GTM-[A-Z0-9]{4,12})['"]/i) ||
        input.match(/[?&]id=(GTM-[A-Z0-9]{4,12})/i) ||
        input.match(/\b(GTM-[A-Z0-9]{4,12})\b/i);
      break;
    case 'snapchat':
      match =
        input.match(/snaptr\s*\(\s*['"]init['"]\s*,\s*['"]([a-f0-9-]{36})['"]/i) ||
        input.match(/\b([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\b/i);
      break;
    case 'pinterest':
      match =
        input.match(/pintrk\s*\(\s*['"]load['"]\s*,\s*['"](\d{8,20})['"]/i) ||
        input.match(/[?&]tid=(\d{8,20})/i) ||
        input.match(/\b(\d{10,18})\b/);
      break;
  }

  const candidate = match?.[1]?.trim() || '';
  if (candidate && DIRECT_ID_PATTERNS[platform].test(candidate)) {
    const normalized =
      platform === 'google' || platform === 'gtm'
        ? candidate.toUpperCase()
        : platform === 'snapchat'
          ? candidate.toLowerCase()
          : candidate;
    return { id: normalized, valid: true };
  }

  return {
    id: null,
    valid: false,
    error: `Could not find a valid ${PIXEL_PLATFORM_META[platform].label} ID (example: ${PIXEL_PLATFORM_META[platform].exampleId}).`,
  };
}
