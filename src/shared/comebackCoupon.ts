import { formatAEDFull, type DiscountCode, type Order } from './types';

export const DEFAULT_COMEBACK_MIN_ORDER_FILS = 10000; // AED 100 minimum shopping
export const DEFAULT_COMEBACK_BASE_DISCOUNT_FILS = 3000; // AED 30 off on 1st product
export const DEFAULT_COMEBACK_STEP_FILS = 10000; // Fallback step if itemCount not provided
export const DEFAULT_COMEBACK_STEP_BONUS_FILS = 2000; // +AED 20 off on 2nd & each additional product
export const DEFAULT_COMEBACK_EXPIRY_DAYS = 7; // Default 7 days expiry
export const MIN_COMEBACK_EXPIRY_DAYS = 7;
export const MAX_COMEBACK_EXPIRY_DAYS = 10;

/**
 * Computes an expiry ISO timestamp clamped strictly between 7 and 10 days from now.
 */
export function computeComebackExpiryIso(days?: number | null): string {
  const raw = Math.round(Number(days) || DEFAULT_COMEBACK_EXPIRY_DAYS);
  const clampedDays = Math.min(MAX_COMEBACK_EXPIRY_DAYS, Math.max(MIN_COMEBACK_EXPIRY_DAYS, raw));
  return new Date(Date.now() + clampedDays * 24 * 60 * 60 * 1000).toISOString();
}

export function getDaysRemaining(expiresAt?: string | null): number | null {
  if (!expiresAt) return null;
  const raw = String(expiresAt).trim();
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T23:59:59.999Z`).getTime()
    : new Date(raw).getTime();
  if (!Number.isFinite(ms)) return null;
  const diffMs = ms - Date.now();
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function formatShortExpiryDate(expiresAt?: string | null): string {
  if (!expiresAt) return '';
  const raw = String(expiresAt).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T23:59:59.999Z`)
    : new Date(raw);
  if (!Number.isFinite(d.getTime())) return raw;
  return d.toLocaleDateString('en-AE', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Normalize UAE/international phone numbers into digits so
 * +971 50 123 4567, 00971501234567, 0501234567, and 971501234567 all match.
 */
export function normalizePhoneDigits(rawPhone: string): string {
  let digits = String(rawPhone || '').replace(/[^\d]/g, '').replace(/^00/, '');
  if (digits.length === 10 && digits.startsWith('05')) {
    digits = `971${digits.slice(1)}`;
  } else if (digits.length === 9 && digits.startsWith('5')) {
    digits = `971${digits}`;
  }
  return digits;
}

export interface ComebackTierOptions {
  minOrderFils?: number | null;
  baseDiscountFils?: number | null;
  stepFils?: number | null;
  stepBonusFils?: number | null;
  itemCount?: number | null;
}

/**
 * Flat price-based per-product comeback discount calculation (+ Free Delivery when eligible):
 * - Order total below minOrderFils (AED 100): 0 (must shop above AED 100)
 * - 1st product: baseDiscountFils (default AED 30 OFF)
 * - 2nd product added: +stepBonusFils (default +AED 20 → AED 50 total OFF)
 * - Each extra product added: +stepBonusFils (3rd→70, 4th→90, etc.)
 * Falls back to spend-tier calculation only if itemCount is omitted.
 */
export function computeTieredComebackDiscountFils(
  subtotalFils: number,
  options?: ComebackTierOptions,
): number {
  const minOrder = Math.max(100, Math.round(Number(options?.minOrderFils) || DEFAULT_COMEBACK_MIN_ORDER_FILS));
  const baseDiscount = Math.max(0, Math.round(Number(options?.baseDiscountFils) || DEFAULT_COMEBACK_BASE_DISCOUNT_FILS));
  const stepFils = Math.max(100, Math.round(Number(options?.stepFils) || DEFAULT_COMEBACK_STEP_FILS));
  const stepBonus = Math.max(0, Math.round(Number(options?.stepBonusFils ?? DEFAULT_COMEBACK_STEP_BONUS_FILS)));

  const sub = Math.max(0, Math.round(Number(subtotalFils) || 0));
  if (sub < minOrder) return 0;

  const hasItemCount =
    options?.itemCount !== null &&
    options?.itemCount !== undefined &&
    Number.isFinite(Number(options.itemCount));

  if (hasItemCount) {
    const count = Math.max(1, Math.floor(Number(options!.itemCount)));
    const totalDiscount = baseDiscount + (count - 1) * stepBonus;
    return Math.min(sub, Math.max(0, Math.round(totalDiscount)));
  }

  const extraSteps = Math.floor((sub - minOrder) / stepFils);
  const totalDiscount = baseDiscount + extraSteps * stepBonus;
  return Math.min(sub, Math.max(0, Math.round(totalDiscount)));
}

/**
 * Returns what the customer needs to unlock or boost their comeback discount.
 */
export function getNextComebackTierInfo(
  subtotalFils: number,
  options?: ComebackTierOptions,
): { kind: 'spend' | 'product'; neededFils: number; nextDiscountFils: number; addBonusFils: number } | null {
  const minOrder = Math.max(100, Math.round(Number(options?.minOrderFils) || DEFAULT_COMEBACK_MIN_ORDER_FILS));
  const baseDiscount = Math.max(0, Math.round(Number(options?.baseDiscountFils) || DEFAULT_COMEBACK_BASE_DISCOUNT_FILS));
  const stepBonus = Math.max(0, Math.round(Number(options?.stepBonusFils ?? DEFAULT_COMEBACK_STEP_BONUS_FILS)));
  const sub = Math.max(0, Math.round(Number(subtotalFils) || 0));

  if (sub < minOrder) {
    return { kind: 'spend', neededFils: minOrder - sub, nextDiscountFils: baseDiscount, addBonusFils: baseDiscount };
  }
  if (stepBonus <= 0) return null;
  const count = Math.max(1, Math.floor(Number(options?.itemCount) || 1));
  return {
    kind: 'product',
    neededFils: 0,
    nextDiscountFils: baseDiscount + count * stepBonus,
    addBonusFils: stepBonus,
  };
}

/**
 * Generates a unique, name-personalized single-use coupon code matching ^[A-Z0-9_-]{1,40}$.
 * When variationIndex > 0 (repeat customer's 2nd, 3rd... order), automatically varies the name
 * prefix so every new order gets a visibly fresh code (e.g. ALI-8K4M2P -> ALIKHAN-3R7T or ALI2-9X3R7T).
 */
export function generateComebackCode(customerName: string, variationIndex = 0): string {
  const parts = String(customerName || 'VIP')
    .trim()
    .split(/\s+/)
    .map((p) => p.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .filter((p) => p.length > 0);
  const firstName = (parts[0] || 'VIP').slice(0, 10);
  const secondName = (parts[1] || '').slice(0, 6);
  const base = firstName.length >= 2 ? firstName : 'VIP';

  const v = Math.max(0, Math.floor(Number(variationIndex) || 0));
  let prefix = base;
  if (v === 1) {
    prefix = secondName ? `${base.slice(0, 6)}${secondName}` : `${base.slice(0, 8)}2`;
  } else if (v === 2) {
    prefix = `${base.slice(0, 7)}-VIP`;
  } else if (v === 3) {
    prefix = `${base.slice(0, 7)}-PLUS`;
  } else if (v >= 4) {
    prefix = `${base.slice(0, 7)}${v}`;
  }

  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randomBytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < randomBytes.length; i += 1) {
    suffix += alphabet[randomBytes[i] % alphabet.length];
  }
  return `${prefix}-${suffix}`.slice(0, 40);
}

export function formatComebackRuleSummary(
  d: Pick<DiscountCode, 'minOrderFils' | 'value' | 'tierStepFils' | 'tierBonusFils'>,
): string {
  const min = Math.round((Number(d.minOrderFils) || DEFAULT_COMEBACK_MIN_ORDER_FILS) / 100);
  const base = Math.round((Number(d.value) || DEFAULT_COMEBACK_BASE_DISCOUNT_FILS) / 100);
  const bonus = Math.round(Number(d.tierBonusFils ?? DEFAULT_COMEBACK_STEP_BONUS_FILS) / 100);
  return `1st prod → AED ${base} off · +AED ${bonus}/extra prod · Min AED ${min}+ · Free Delivery`;
}

export function buildComebackWhatsAppMessage(params: {
  customerName: string;
  code: string;
  expiresAt?: string | null;
  storeName?: string;
  storeUrl?: string;
  minOrderFils?: number | null;
  baseDiscountFils?: number | null;
  stepFils?: number | null;
  stepBonusFils?: number | null;
}): string {
  const firstName = String(params.customerName || 'Valued Customer').trim().split(/\s+/)[0] || 'Friend';
  const storeName = (params.storeName || 'MART DUBAI.SHOP').trim();
  const storeUrl = (params.storeUrl || 'https://martdubai.shop').trim().replace(/\/+$/, '');
  const min = Math.round((Number(params.minOrderFils) || DEFAULT_COMEBACK_MIN_ORDER_FILS) / 100);
  const base = Math.round((Number(params.baseDiscountFils) || DEFAULT_COMEBACK_BASE_DISCOUNT_FILS) / 100);
  const bonus = Math.round(Number(params.stepBonusFils ?? DEFAULT_COMEBACK_STEP_BONUS_FILS) / 100);
  const daysLeft = getDaysRemaining(params.expiresAt);
  const expiryDateStr = formatShortExpiryDate(params.expiresAt);
  const expiryLine = expiryDateStr
    ? `Valid for ${daysLeft && daysLeft > 0 ? `${daysLeft} days` : '7 days'} (until ${expiryDateStr}).`
    : `Valid for 7 days only.`;

  return [
    `Salam ${firstName},`,
    `Thank you for shopping with ${storeName}.`,
    ``,
    `Your personal coupon code:`,
    ``,
    `${params.code}`,
    ``,
    `Offer (orders above AED ${min}):`,
    `1st product: AED ${base} OFF + Free Delivery`,
    `Each extra product: +AED ${bonus} OFF`,
    ``,
    expiryLine,
    `One-time use only.`,
    ``,
    `Shop now:`,
    storeUrl,
  ].join('\n');
}

export function buildComebackWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export interface PerCouponStats {
  ordersCount: number;
  salesFils: number;
  discountGivenFils: number;
}

export interface CouponAnalyticsSummary {
  totalCoupons: number;
  activeCoupons: number;
  workingUnusedCoupons: number;
  usedCoupons: number;
  expiredCoupons: number;
  comebackIssued: number;
  comebackUsed: number;
  comebackPendingWhatsApp: number;
  comebackRedemptionRate: number;
  couponOrdersCount: number;
  directOrdersCount: number;
  couponSalesFils: number;
  directSalesFils: number;
  totalDiscountGivenFils: number;
  couponSalesSharePct: number;
  directSalesSharePct: number;
  perCoupon: Record<string, PerCouponStats>;
}

export function computeCouponAnalytics(
  orders: Order[],
  discounts: DiscountCode[],
): CouponAnalyticsSummary {
  const validOrders = (orders || []).filter(
    (o) => o.status !== 'Cancelled' && o.status !== 'Failed',
  );

  let couponOrdersCount = 0;
  let directOrdersCount = 0;
  let couponSalesFils = 0;
  let directSalesFils = 0;
  let totalDiscountGivenFils = 0;
  const perCoupon: Record<string, PerCouponStats> = {};

  for (const o of validOrders) {
    const code = String(o.couponCode || '').trim().toUpperCase();
    const orderTotal = Math.max(0, Number(o.totalFils) || 0);
    const disc = Math.max(0, Number(o.discountFils) || 0);
    if (code) {
      couponOrdersCount += 1;
      couponSalesFils += orderTotal;
      totalDiscountGivenFils += disc;
      if (!perCoupon[code]) {
        perCoupon[code] = { ordersCount: 0, salesFils: 0, discountGivenFils: 0 };
      }
      perCoupon[code].ordersCount += 1;
      perCoupon[code].salesFils += orderTotal;
      perCoupon[code].discountGivenFils += disc;
    } else {
      directOrdersCount += 1;
      directSalesFils += orderTotal;
    }
  }

  const totalSales = couponSalesFils + directSalesFils;
  const couponSalesSharePct = totalSales > 0 ? Math.round((couponSalesFils / totalSales) * 100) : 0;
  const directSalesSharePct = totalSales > 0 ? 100 - couponSalesSharePct : 0;

  let activeCoupons = 0;
  let workingUnusedCoupons = 0;
  let usedCoupons = 0;
  let expiredCoupons = 0;
  let comebackIssued = 0;
  let comebackUsed = 0;
  let comebackPendingWhatsApp = 0;

  for (const d of discounts || []) {
    const isLimitReached =
      d.usageLimit !== null &&
      d.usageLimit !== undefined &&
      Number(d.usageLimit) > 0 &&
      Number(d.usedCount || 0) >= Number(d.usageLimit);
    const daysLeft = getDaysRemaining(d.expiresAt);
    const isExpired = daysLeft !== null && daysLeft < 0;
    if (isExpired) expiredCoupons += 1;

    const used = Number(d.usedCount || 0) > 0 || (perCoupon[d.code]?.ordersCount || 0) > 0;
    if (used) usedCoupons += 1;

    if (d.isActive && !isExpired && !isLimitReached) {
      activeCoupons += 1;
      if (!used) workingUnusedCoupons += 1;
    }

    if (d.isComebackCoupon || d.type === 'tiered_comeback') {
      comebackIssued += 1;
      if (used) comebackUsed += 1;
      if (!d.whatsappSentAt && !used && !isExpired && d.isActive) {
        comebackPendingWhatsApp += 1;
      }
    }
  }

  const comebackRedemptionRate =
    comebackIssued > 0 ? Math.round((comebackUsed / comebackIssued) * 100) : 0;

  return {
    totalCoupons: (discounts || []).length,
    activeCoupons,
    workingUnusedCoupons,
    usedCoupons,
    expiredCoupons,
    comebackIssued,
    comebackUsed,
    comebackPendingWhatsApp,
    comebackRedemptionRate,
    couponOrdersCount,
    directOrdersCount,
    couponSalesFils,
    directSalesFils,
    totalDiscountGivenFils,
    couponSalesSharePct,
    directSalesSharePct,
    perCoupon,
  };
}

export function formatTieredSavingsMessage(
  code: string,
  subtotalFils: number,
  discountFils: number,
  expiresAt?: string | null,
  options?: ComebackTierOptions,
): string {
  const next = getNextComebackTierInfo(subtotalFils, options);
  const daysLeft = getDaysRemaining(expiresAt);
  const count = Math.max(1, Math.floor(Number(options?.itemCount) || 1));
  const expNote =
    daysLeft !== null && daysLeft >= 0 && daysLeft <= 10
      ? ` (expires in ${daysLeft === 0 ? 'today' : `${daysLeft}d`})`
      : '';
  const baseMsg = `Coupon ${code} applied! ${formatAEDFull(discountFils)} OFF (${count} ${count === 1 ? 'product' : 'products'}) + FREE Delivery${expNote}.`;
  if (next && next.kind === 'product' && next.addBonusFils > 0) {
    return `${baseMsg} Add 1 more product for +${formatAEDFull(next.addBonusFils)} extra OFF!`;
  }
  return baseMsg;
}
