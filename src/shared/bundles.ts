import type { BundleOffer, Product } from './types';

export interface DefaultBundleTierSpec {
  id: number;
  quantity: number;
  discountPct: number;
  label: string;
  subtitle: string;
  badgeText: string;
  isPopular: boolean;
}

/**
 * Built-in 4-tier volume bundle schedule shown automatically on every product
 * that does not have custom admin-configured bundles.
 *
 * Example at AED 50.00 / item:
 * - Buy 1: AED 50.00 each (Total AED 50.00)
 * - Buy 2: AED 45.00 each (Total AED 90.00 · Save AED 10.00 / 10%)
 * - Buy 3: AED 42.50 each (Total AED 127.50 · Save AED 22.50 / 15%)
 * - Buy 4: AED 40.00 each (Total AED 160.00 · Save AED 40.00 / 20%)
 */
export const DEFAULT_BUNDLE_TIERS: readonly DefaultBundleTierSpec[] = [
  {
    id: -1,
    quantity: 1,
    discountPct: 0,
    label: 'Buy 1',
    subtitle: 'Standard price',
    badgeText: '',
    isPopular: false,
  },
  {
    id: -2,
    quantity: 2,
    discountPct: 10,
    label: 'Buy 2 · Duo Pack',
    subtitle: 'Save 10% per item',
    badgeText: 'Most Popular',
    isPopular: true,
  },
  {
    id: -3,
    quantity: 3,
    discountPct: 15,
    label: 'Buy 3 · Trio Pack',
    subtitle: 'Save 15% per item',
    badgeText: 'Extra Savings',
    isPopular: false,
  },
  {
    id: -4,
    quantity: 4,
    discountPct: 20,
    label: 'Buy 4 · Value Pack',
    subtitle: 'Save 20% per item',
    badgeText: 'Best Value',
    isPopular: false,
  },
] as const;

export function isDefaultBundleId(bundleId: number | null | undefined): boolean {
  return typeof bundleId === 'number' && bundleId < 0;
}

export function computeBundleTierPricing(
  unitRegularFils: number,
  quantity: number,
  discountPct: number,
) {
  const safeUnit = Math.max(0, Math.round(unitRegularFils));
  const safeQty = Math.max(1, Math.round(quantity));
  const unitPriceFils =
    discountPct > 0 ? Math.round((safeUnit * (100 - discountPct)) / 100) : safeUnit;
  const totalPriceFils = unitPriceFils * safeQty;
  const regularTotalFils = safeUnit * safeQty;
  const savingsFils = Math.max(0, regularTotalFils - totalPriceFils);
  return { unitPriceFils, totalPriceFils, regularTotalFils, savingsFils };
}

export function buildDefaultBundlesForProduct(
  productId: number,
  unitRegularFils: number,
): BundleOffer[] {
  return DEFAULT_BUNDLE_TIERS.map((tier, idx) => {
    const { unitPriceFils, totalPriceFils, savingsFils } = computeBundleTierPricing(
      unitRegularFils,
      tier.quantity,
      tier.discountPct,
    );
    return {
      id: tier.id,
      productId,
      label: tier.label,
      quantity: tier.quantity,
      totalPriceFils,
      unitPriceFils,
      savingsFils,
      badgeText: tier.badgeText,
      isPopular: tier.isPopular,
      isActive: true,
      sortOrder: idx,
    };
  });
}

/**
 * Returns the effective active bundles for a product:
 * - If the admin configured custom active bundles on the product, returns those.
 * - Otherwise returns the 4 built-in volume bundle tiers computed from `unitRegularFils`.
 */
export function getEffectiveProductBundles(
  product: Pick<Product, 'id' | 'bundles' | 'effectivePriceFils'>,
  unitRegularFils?: number,
): { bundles: BundleOffer[]; isDefault: boolean } {
  const customActive = (product.bundles || [])
    .filter((b) => b.isActive)
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.quantity - b.quantity);

  if (customActive.length > 0) {
    return { bundles: customActive, isDefault: false };
  }

  const baseUnit =
    typeof unitRegularFils === 'number' && Number.isFinite(unitRegularFils)
      ? unitRegularFils
      : product.effectivePriceFils;

  return {
    bundles: buildDefaultBundlesForProduct(product.id, baseUnit),
    isDefault: true,
  };
}

/**
 * Resolves a bundle by ID for both client cart and checkout/order quoting.
 * Ensures built-in negative bundle IDs (-1..-4) match the exact fils shown on the product page.
 */
export function resolveBundleOffer(
  product: Pick<Product, 'id' | 'bundles' | 'effectivePriceFils'>,
  bundleId: number | null | undefined,
  unitRegularFils: number,
): BundleOffer | null {
  if (bundleId === null || bundleId === undefined) return null;
  const numericId = Number(bundleId);
  if (!Number.isFinite(numericId) || numericId === 0) return null;

  if (numericId > 0) {
    return product.bundles.find((b) => b.id === numericId && b.isActive) || null;
  }

  // Only allow built-in tier IDs when the product has no custom active bundles
  const hasCustom = (product.bundles || []).some((b) => b.isActive);
  if (hasCustom) return null;

  const builtIn = buildDefaultBundlesForProduct(product.id, unitRegularFils);
  return builtIn.find((b) => b.id === numericId) || null;
}

/**
 * Normalizes a selected bundle for cart storage: a 1-piece full-price tier maps to `null`
 * so it merges cleanly with standard single-item quick-adds from collection grids.
 */
export function normalizeCartBundle(
  bundle: BundleOffer | null,
  unitRegularFils: number,
): BundleOffer | null {
  if (!bundle) return null;
  if (bundle.id === -1 && bundle.quantity === 1 && bundle.totalPriceFils === unitRegularFils) {
    return null;
  }
  return bundle;
}
