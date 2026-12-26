export type StoreThemeId =
  | 'royal-purple'
  | 'sapphire-3d'
  | 'obsidian-cyber'
  | 'emerald-luxe'
  | 'violet-aurora'
  | 'crimson-velocity'
  | 'teal-horizon'
  | 'marble-graphite'
  | 'sunset-coral'
  | 'midnight-prism'
  | 'cobalt-market';

export type HeroLayoutMode = 'split-right' | 'split-left' | 'centered' | 'editorial';
export type GridDensityMode = 'standard' | 'spacious' | 'compact' | 'showcase';

export interface StoreThemeDefinition {
  id: StoreThemeId;
  name: string;
  tagline: string;
  description: string;
  mode: 'light' | 'dark';
  surfaceStyle: string;
  heroLayout: HeroLayoutMode;
  heroLayoutLabel: string;
  gridDensity: GridDensityMode;
  gridLayoutLabel: string;
  gridClass: string;
  swatches: {
    bg: string;
    stage: string;
    accent: string;
    card: string;
    glow: string;
  };
}

export const DEFAULT_THEME_ID: StoreThemeId = 'royal-purple';
export const THEME_CACHE_KEY = 'martdubai_active_theme_v2';

export const STORE_THEMES: StoreThemeDefinition[] = [
  {
    id: 'royal-purple',
    name: 'MART DUBAI Royal Purple',
    tagline: 'Signature Purple & Soft Lavender',
    description: 'Official MART DUBAI.SHOP luxury palette with deep purple #390078, vibrant violet #6500C8, soft lavender #F8F5FF, and gold #FFC107 accents.',
    mode: 'light',
    surfaceStyle: 'Royal Purple Luxe',
    heroLayout: 'split-right',
    heroLayoutLabel: 'Classic Split',
    gridDensity: 'standard',
    gridLayoutLabel: '4-Col Balanced',
    gridClass: 'grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5',
    swatches: {
      bg: '#F8F5FF',
      stage: '#390078',
      accent: '#6500C8',
      card: '#FFFFFF',
      glow: '#E9D9FF',
    },
  },
  {
    id: 'sapphire-3d',
    name: 'Royal Sapphire 3D',
    tagline: 'Signature Porcelain & Sapphire',
    description: 'Clean porcelain surfaces with midnight sapphire hero stage, royal blue 3D bevels, and balanced tilt cards.',
    mode: 'light',
    surfaceStyle: 'Porcelain 3D',
    heroLayout: 'split-right',
    heroLayoutLabel: 'Classic Split',
    gridDensity: 'standard',
    gridLayoutLabel: '4-Col Balanced',
    gridClass: 'grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5',
    swatches: {
      bg: '#F4F6FA',
      stage: '#0B132B',
      accent: '#1D4ED8',
      card: '#FFFFFF',
      glow: '#93C5FD',
    },
  },
  {
    id: 'obsidian-cyber',
    name: 'Obsidian Cyan 3D',
    tagline: 'Dark Glass & Neon Horizon',
    description: 'High-contrast dark mode storefront with translucent obsidian glass cards, electric cyan bevels, and floating depth.',
    mode: 'dark',
    surfaceStyle: 'Dark Glass 3D',
    heroLayout: 'split-right',
    heroLayoutLabel: 'Classic Split',
    gridDensity: 'standard',
    gridLayoutLabel: '4-Col Balanced',
    gridClass: 'grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5',
    swatches: {
      bg: '#070B14',
      stage: '#0D1526',
      accent: '#06B6D4',
      card: '#0F172A',
      glow: '#22D3EE',
    },
  },
  {
    id: 'emerald-luxe',
    name: 'Dubai Emerald 3D',
    tagline: 'Pearl & Deep Botanical Depth',
    description: 'Flipped luxury showcase stage on deep emerald velvet with warm pearl cards and spacious 3-column gallery layout.',
    mode: 'light',
    surfaceStyle: 'Ceramic Luxe 3D',
    heroLayout: 'split-left',
    heroLayoutLabel: 'Reversed Showcase',
    gridDensity: 'spacious',
    gridLayoutLabel: '3-Col Luxury',
    gridClass: 'grid-cols-2 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6',
    swatches: {
      bg: '#F3F7F5',
      stage: '#062C22',
      accent: '#047857',
      card: '#FFFFFF',
      glow: '#6EE7B7',
    },
  },
  {
    id: 'violet-aurora',
    name: 'Aurora Violet 3D',
    tagline: 'Centered Cosmic Stage',
    description: 'Centered cinematic hero spotlight over iridescent indigo-violet gradients with frosted floating product cards.',
    mode: 'light',
    surfaceStyle: 'Frosted Aurora 3D',
    heroLayout: 'centered',
    heroLayoutLabel: 'Centered Cinema',
    gridDensity: 'spacious',
    gridLayoutLabel: '3-Col Luxury',
    gridClass: 'grid-cols-2 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6',
    swatches: {
      bg: '#F5F3FF',
      stage: '#1E1145',
      accent: '#6D28D9',
      card: '#FFFFFF',
      glow: '#C4B5FD',
    },
  },
  {
    id: 'crimson-velocity',
    name: 'Crimson Velocity 3D',
    tagline: 'Editorial Performance Grid',
    description: 'Sharp architectural cards with energetic ruby-crimson 3D triggers and bold editorial hero composition.',
    mode: 'light',
    surfaceStyle: 'Kinetic Sharp 3D',
    heroLayout: 'editorial',
    heroLayoutLabel: 'Editorial Wide',
    gridDensity: 'standard',
    gridLayoutLabel: '4-Col Balanced',
    gridClass: 'grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5',
    swatches: {
      bg: '#F6F4F5',
      stage: '#1E0B14',
      accent: '#BE123C',
      card: '#FFFFFF',
      glow: '#FDA4AF',
    },
  },
  {
    id: 'teal-horizon',
    name: 'Teal Horizon 3D',
    tagline: 'Soft Clay & Arctic Depth',
    description: 'Tactile pillowy clay-style 3D cards with reversed ocean-teal stage and rounded floating button physics.',
    mode: 'light',
    surfaceStyle: 'Soft Clay 3D',
    heroLayout: 'split-left',
    heroLayoutLabel: 'Reversed Showcase',
    gridDensity: 'standard',
    gridLayoutLabel: '4-Col Balanced',
    gridClass: 'grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5',
    swatches: {
      bg: '#EFF7F8',
      stage: '#082F3A',
      accent: '#0E7490',
      card: '#FFFFFF',
      glow: '#67E8F9',
    },
  },
  {
    id: 'marble-graphite',
    name: 'Graphite Studio 3D',
    tagline: 'Minimal Architectural Stone',
    description: 'Sculpted stone-white gallery surfaces with crisp slate edges, wide editorial hero, and spacious display rhythm.',
    mode: 'light',
    surfaceStyle: 'Architectural 3D',
    heroLayout: 'editorial',
    heroLayoutLabel: 'Editorial Wide',
    gridDensity: 'showcase',
    gridLayoutLabel: '3-Col Gallery',
    gridClass: 'grid-cols-2 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6',
    swatches: {
      bg: '#F4F4F5',
      stage: '#18181B',
      accent: '#334155',
      card: '#FFFFFF',
      glow: '#CBD5E1',
    },
  },
  {
    id: 'sunset-coral',
    name: 'Coral Atelier 3D',
    tagline: 'Warm Sculpted Boutique',
    description: 'Warm blush-alabaster backdrop with deep plum-wine stage, rounded soft-clay 3D depth, and centered spotlight hero.',
    mode: 'light',
    surfaceStyle: 'Boutique Clay 3D',
    heroLayout: 'centered',
    heroLayoutLabel: 'Centered Cinema',
    gridDensity: 'spacious',
    gridLayoutLabel: '3-Col Luxury',
    gridClass: 'grid-cols-2 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6',
    swatches: {
      bg: '#FCF5F3',
      stage: '#2C1222',
      accent: '#E11D48',
      card: '#FFFFFF',
      glow: '#FDBA74',
    },
  },
  {
    id: 'midnight-prism',
    name: 'Midnight Prism 3D',
    tagline: 'Dark Iridescent Crystal',
    description: 'Deep midnight-indigo dark storefront with dual violet-cyan crystalline glow and reversed floating pedestal.',
    mode: 'dark',
    surfaceStyle: 'Prism Crystal 3D',
    heroLayout: 'split-left',
    heroLayoutLabel: 'Reversed Showcase',
    gridDensity: 'spacious',
    gridLayoutLabel: '3-Col Luxury',
    gridClass: 'grid-cols-2 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6',
    swatches: {
      bg: '#09091A',
      stage: '#16113A',
      accent: '#7C3AED',
      card: '#12122B',
      glow: '#38BDF8',
    },
  },
  {
    id: 'cobalt-market',
    name: 'Cobalt Express 3D',
    tagline: 'High-Density Smart Grid',
    description: 'Ultra-crisp high-conversion marketplace layout with tight 5-column desktop grid and electric cobalt 3D triggers.',
    mode: 'light',
    surfaceStyle: 'Crisp Market 3D',
    heroLayout: 'split-right',
    heroLayoutLabel: 'Classic Split',
    gridDensity: 'compact',
    gridLayoutLabel: '5-Col Marketplace',
    gridClass: 'grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5 lg:gap-3.5',
    swatches: {
      bg: '#F2F6FC',
      stage: '#0A2563',
      accent: '#2563EB',
      card: '#FFFFFF',
      glow: '#60A5FA',
    },
  },
];

export function getThemeById(id?: string | null): StoreThemeDefinition {
  const found = STORE_THEMES.find((t) => t.id === id);
  return found || STORE_THEMES[0];
}
