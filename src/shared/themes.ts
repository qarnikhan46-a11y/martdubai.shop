export type StoreThemeId =
  | 'gold-obsidian'
  | 'royal-purple'
  | 'emerald-cream'
  | 'ocean-blue'
  | 'burgundy-rose'
  | 'teal-sand'
  | 'charcoal-orange';

export interface StoreThemeDefinition {
  id: StoreThemeId;
  name: string;
  tagline: string;
  description: string;
  paletteLabels: string[];
  swatches: {
    header: string;
    footer: string;
    accent: string;
    secondary: string;
    bg: string;
    card: string;
    text: string;
    buttonText: string;
    sale: string;
  };
}

export const DEFAULT_THEME_ID: StoreThemeId = 'gold-obsidian';
export const THEME_CACHE_KEY = 'martdubai_active_theme_v4';

export const STORE_THEMES: StoreThemeDefinition[] = [
  {
    id: 'gold-obsidian',
    name: 'Signature Gold & Obsidian',
    tagline: 'Default · Classic UAE Luxury',
    description:
      'Original white canvas with signature gold buttons, jet-black header strip & footer, and high-contrast red discount badges.',
    paletteLabels: ['Header #0A0A0A', 'Gold #FFC107', 'Bg #FFFFFF', 'Sale #DC2626'],
    swatches: {
      header: '#0A0A0A',
      footer: '#050505',
      accent: '#FFC107',
      secondary: '#FFE082',
      bg: '#FFFFFF',
      card: '#FFFFFF',
      text: '#0A0A0A',
      buttonText: '#0A0A0A',
      sale: '#DC2626',
    },
  },
  {
    id: 'royal-purple',
    name: '01. Royal Purple & Lavender',
    tagline: 'Premium & Luxury',
    description:
      'Deep royal purple header & footer paired with rich violet buttons, soft lavender accents, crisp white cards, and coral-red sale badges.',
    paletteLabels: ['Header #32105C', 'Accent #7138A8', 'Lavender #C7A8E8', 'Sale #E63946'],
    swatches: {
      header: '#32105C',
      footer: '#21152D',
      accent: '#7138A8',
      secondary: '#C7A8E8',
      bg: '#F8F4FC',
      card: '#FFFFFF',
      text: '#21152D',
      buttonText: '#FFFFFF',
      sale: '#E63946',
    },
  },
  {
    id: 'emerald-cream',
    name: '02. Emerald Green & Cream',
    tagline: 'Elegant & Natural',
    description:
      'Rich forest emerald header & footer with refined jade buttons, soft mint accents, warm cream canvas, and balanced red sale tags.',
    paletteLabels: ['Header #064E3B', 'Accent #087F5B', 'Mint #A7D7C5', 'Sale #D94848'],
    swatches: {
      header: '#064E3B',
      footer: '#042F24',
      accent: '#087F5B',
      secondary: '#A7D7C5',
      bg: '#F7F5EB',
      card: '#FFFFFF',
      text: '#18352B',
      buttonText: '#FFFFFF',
      sale: '#D94848',
    },
  },
  {
    id: 'ocean-blue',
    name: '03. Ocean Blue & Sky',
    tagline: 'Modern & Professional',
    description:
      'Deep navy header & footer with crisp ocean-blue actions, airy sky highlights, cool light canvas, and bold crimson sale badges.',
    paletteLabels: ['Header #102A43', 'Accent #1677C8', 'Sky #8BC7F0', 'Sale #E5484D'],
    swatches: {
      header: '#102A43',
      footer: '#0B1F33',
      accent: '#1677C8',
      secondary: '#8BC7F0',
      bg: '#EFF7FC',
      card: '#FFFFFF',
      text: '#172B4D',
      buttonText: '#FFFFFF',
      sale: '#E5484D',
    },
  },
  {
    id: 'burgundy-rose',
    name: '04. Burgundy & Rose Gold',
    tagline: 'Luxury Fashion Style',
    description:
      'Boutique burgundy header & deep plum footer with wine-rose buttons, muted rose-gold accents, blush-ivory canvas, and vivid red deals.',
    paletteLabels: ['Header #541B2B', 'Accent #923C55', 'Rose #D6A6A6', 'Sale #D93636'],
    swatches: {
      header: '#541B2B',
      footer: '#35131E',
      accent: '#923C55',
      secondary: '#D6A6A6',
      bg: '#FAF2F0',
      card: '#FFFFFF',
      text: '#352027',
      buttonText: '#FFFFFF',
      sale: '#D93636',
    },
  },
  {
    id: 'teal-sand',
    name: '05. Teal & Sand',
    tagline: 'Fresh & Premium',
    description:
      'Coastal deep teal header & footer with vibrant teal buttons, seafoam-mint accents, warm sand background, and coral-red offer tags.',
    paletteLabels: ['Header #124E52', 'Accent #168B85', 'Sand #F5F0E6', 'Sale #D94848'],
    swatches: {
      header: '#124E52',
      footer: '#0B3437',
      accent: '#168B85',
      secondary: '#B6D9D2',
      bg: '#F5F0E6',
      card: '#FFFFFF',
      text: '#203A3B',
      buttonText: '#FFFFFF',
      sale: '#D94848',
    },
  },
  {
    id: 'charcoal-orange',
    name: '06. Charcoal & Orange',
    tagline: 'Bold & Modern',
    description:
      'Architectural charcoal header & footer with high-impact orange buttons, soft apricot highlights, clean light-grey canvas, and red sale tags.',
    paletteLabels: ['Header #252525', 'Accent #E87524', 'Apricot #FFC18A', 'Sale #D93636'],
    swatches: {
      header: '#252525',
      footer: '#171717',
      accent: '#E87524',
      secondary: '#FFC18A',
      bg: '#F5F5F5',
      card: '#FFFFFF',
      text: '#202020',
      buttonText: '#FFFFFF',
      sale: '#D93636',
    },
  },
];

export function getThemeById(id?: string | null): StoreThemeDefinition {
  const found = STORE_THEMES.find((t) => t.id === id);
  return found || STORE_THEMES[0];
}

export function buildThemeFaviconDataUrl(id?: string | null): string {
  const theme = getThemeById(id);
  const bg = theme.swatches.header;
  const ring = theme.swatches.accent;
  const icon = theme.id === 'gold-obsidian' ? theme.swatches.accent : theme.swatches.secondary;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${bg}"/><rect x="2" y="2" width="60" height="60" rx="14" fill="none" stroke="${ring}" stroke-opacity="0.65" stroke-width="2.5"/><g transform="translate(14 14) scale(1.2)" fill="none" stroke="${icon}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 2.5 3.75 7.5v17.5a2.5 2.5 0 0 0 2.5 2.5h17.5a2.5 2.5 0 0 0 2.5-2.5V7.5L22.5 2.5Z"/><path d="M3.75 7.5h22.5"/><path d="M20 12.5a5 5 0 0 1-10 0"/></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function syncThemeFavicon(id?: string | null): void {
  if (typeof document === 'undefined') return;
  const theme = getThemeById(id);
  const href = buildThemeFaviconDataUrl(theme.id);

  // Update all existing icon / shortcut icon links so every browser picks up the new color immediately
  const existingLinks = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]'),
  );
  if (existingLinks.length === 0) {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    link.href = href;
    document.head.appendChild(link);
  } else {
    for (const link of existingLinks) {
      link.type = 'image/svg+xml';
      link.href = href;
    }
  }

  // Update mobile browser chrome theme-color
  let metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!metaTheme) {
    metaTheme = document.createElement('meta');
    metaTheme.name = 'theme-color';
    document.head.appendChild(metaTheme);
  }
  metaTheme.content = theme.swatches.header;
}

