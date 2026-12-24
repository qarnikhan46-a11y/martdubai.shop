import crypto from 'node:crypto';
import { db, getStoreSettings } from './db.ts';
import type {
  AnalyticsSummary,
  Banner,
  BundleOffer,
  Category,
  Customer,
  DealSection,
  DealSectionItem,
  DiscountCode,
  LiveVisitorsSnapshot,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductImage,
  ProductVariant,
} from '../src/shared/types.ts';

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

export function uniqueSlug(table: 'products' | 'categories', raw: string, excludeId?: number): string {
  const base = slugify(raw);
  let candidate = base;
  let n = 1;
  while (true) {
    const row = excludeId
      ? (db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).get(candidate, excludeId) as { id: number } | undefined)
      : (db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(candidate) as { id: number } | undefined);
    if (!row) return candidate;
    n += 1;
    candidate = `${base}-${n}`;
  }
}

export function mapCategories(activeOnly = false): Category[] {
  const sql = `
    SELECT c.*,
      (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id ${activeOnly ? "AND p.status = 'active'" : ''}) AS product_count
    FROM categories c
    ${activeOnly ? 'WHERE c.is_active = 1' : ''}
    ORDER BY c.sort_order ASC, c.id ASC
  `;
  const rows = db.prepare(sql).all() as any[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    imageUrl: r.image_url,
    sortOrder: r.sort_order,
    isActive: Boolean(r.is_active),
    productCount: Number(r.product_count || 0),
  }));
}

export function mapBanners(activeOnly = false): Banner[] {
  const rows = db
    .prepare(`SELECT * FROM homepage_banners ${activeOnly ? 'WHERE is_active = 1' : ''} ORDER BY sort_order ASC, id ASC`)
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    imageUrl: r.image_url,
    ctaLabel: r.cta_label,
    ctaLink: r.cta_link,
    badgeText: r.badge_text,
    bgColor: r.bg_color,
    isActive: Boolean(r.is_active),
    sortOrder: r.sort_order,
  }));
}

export function mapDealSections(activeOnly = false): DealSection[] {
  const sections = db
    .prepare(
      `SELECT * FROM deal_sections ${activeOnly ? 'WHERE is_active = 1' : ''} ORDER BY sort_order ASC, id ASC`,
    )
    .all() as any[];
  if (sections.length === 0) return [];

  const rows = db
    .prepare(`
      SELECT
        di.*,
        p.title AS product_title,
        p.slug AS product_slug,
        p.regular_price_fils,
        p.sale_price_fils,
        p.stock_qty,
        p.track_inventory,
        p.status AS product_status,
        p.stage_color,
        p.foil_index,
        (
          SELECT url FROM product_images pi
          WHERE pi.product_id = p.id
          ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC
          LIMIT 1
        ) AS product_image
      FROM deal_section_items di
      JOIN products p ON p.id = di.product_id
      ${activeOnly ? "WHERE p.status = 'active'" : ''}
      ORDER BY di.slot_index ASC, di.id ASC
    `)
    .all() as any[];

  const itemsBySection = new Map<number, DealSectionItem[]>();
  for (const r of rows) {
    const reg = Number(r.regular_price_fils || 0);
    const eff =
      r.sale_price_fils !== null && r.sale_price_fils !== undefined && Number(r.sale_price_fils) >= 0 && Number(r.sale_price_fils) < reg
        ? Number(r.sale_price_fils)
        : reg;
    const dealPrice =
      r.deal_price_fils !== null && r.deal_price_fils !== undefined && Number(r.deal_price_fils) >= 0
        ? Number(r.deal_price_fils)
        : null;
    const finalPrice = dealPrice !== null && dealPrice < eff ? dealPrice : eff;
    const list = itemsBySection.get(r.section_id) || [];
    list.push({
      id: r.id,
      sectionId: r.section_id,
      productId: r.product_id,
      slotIndex: Number(r.slot_index || 1),
      dealPriceFils: dealPrice,
      badgeText: r.badge_text || '',
      productTitle: r.product_title,
      productSlug: r.product_slug,
      productImage: r.product_image || '',
      regularPriceFils: reg,
      effectivePriceFils: eff,
      finalDealPriceFils: finalPrice,
      savingsFils: Math.max(0, reg - finalPrice),
      stageColor: r.stage_color || '#f5f5f5',
      foilIndex: r.foil_index === null || r.foil_index === undefined ? null : Number(r.foil_index),
      inStock: !r.track_inventory || Number(r.stock_qty) > 0,
    });
    itemsBySection.set(r.section_id, list);
  }

  return sections.map((s) => {
    const items = itemsBySection.get(s.id) || [];
    const slotLimit = Math.max(1, Number(s.slot_limit) || 5);
    return {
      id: s.id,
      title: s.title,
      subtitle: s.subtitle || '',
      slotLimit,
      sortOrder: Number(s.sort_order || 0),
      isActive: Boolean(s.is_active),
      items,
      isFull: items.length >= slotLimit,
      createdAt: s.created_at,
      updatedAt: s.updated_at,
    };
  });
}

export function getBestSellerProductIds(limit = 8): number[] {
  const rows = db
    .prepare(`
      SELECT oi.product_id, SUM(oi.quantity) AS units
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE oi.product_id IS NOT NULL
        AND o.status NOT IN ('Cancelled', 'Failed')
      GROUP BY oi.product_id
      ORDER BY units DESC
      LIMIT ?
    `)
    .all(limit) as Array<{ product_id: number; units: number }>;
  return rows.map((r) => Number(r.product_id));
}

export function mapHeroProducts(): Product[] {
  return mapProducts({ activeOnly: true, heroOnly: true });
}

export function mapProducts(options?: {
  activeOnly?: boolean;
  featuredOnly?: boolean;
  heroOnly?: boolean;
  categorySlug?: string;
  search?: string;
}): Product[] {
  const where: string[] = [];
  const params: any[] = [];
  if (options?.activeOnly) where.push("p.status = 'active'");
  if (options?.featuredOnly) where.push('p.is_featured = 1');
  if (options?.heroOnly) where.push('p.show_in_hero = 1');
  if (options?.categorySlug) {
    where.push('c.slug = ?');
    params.push(options.categorySlug);
  }
  if (options?.search?.trim()) {
    const q = `%${options.search.trim().toLowerCase()}%`;
    where.push('(LOWER(p.title) LIKE ? OR LOWER(p.short_desc) LIKE ? OR LOWER(p.sku) LIKE ? OR LOWER(p.tags_json) LIKE ?)');
    params.push(q, q, q, q);
  }

  const sql = `
    SELECT p.*, c.name AS category_name
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${options?.heroOnly ? 'p.hero_sort_order ASC, p.id ASC' : 'p.sort_order ASC, p.id DESC'}
  `;
  const rows = db.prepare(sql).all(...params) as any[];
  if (rows.length === 0) return [];

  const imagesAll = db.prepare('SELECT * FROM product_images ORDER BY is_primary DESC, sort_order ASC, id ASC').all() as any[];
  const variantsAll = db.prepare('SELECT * FROM product_variants ORDER BY sort_order ASC, id ASC').all() as any[];
  const bundlesAll = db.prepare('SELECT * FROM bundle_offers ORDER BY sort_order ASC, quantity ASC, id ASC').all() as any[];

  const imgMap = new Map<number, ProductImage[]>();
  for (const r of imagesAll) {
    const list = imgMap.get(r.product_id) || [];
    list.push({
      id: r.id,
      productId: r.product_id,
      url: r.url,
      altText: r.alt_text,
      isPrimary: Boolean(r.is_primary),
      sortOrder: r.sort_order,
    });
    imgMap.set(r.product_id, list);
  }

  const varMap = new Map<number, ProductVariant[]>();
  for (const r of variantsAll) {
    const list = varMap.get(r.product_id) || [];
    list.push({
      id: r.id,
      productId: r.product_id,
      name: r.name,
      sku: r.sku,
      priceFils: r.price_fils,
      stockQty: r.stock_qty,
      isActive: Boolean(r.is_active),
      sortOrder: r.sort_order,
    });
    varMap.set(r.product_id, list);
  }

  const bunMap = new Map<number, any[]>();
  for (const r of bundlesAll) {
    if (options?.activeOnly && !r.is_active) continue;
    const list = bunMap.get(r.product_id) || [];
    list.push(r);
    bunMap.set(r.product_id, list);
  }

  return rows.map((r) => {
    const eff = r.sale_price_fils !== null && r.sale_price_fils !== undefined && r.sale_price_fils >= 0 && r.sale_price_fils < r.regular_price_fils
      ? r.sale_price_fils
      : r.regular_price_fils;
    let tags: string[] = [];
    try {
      const parsed = JSON.parse(r.tags_json || '[]');
      if (Array.isArray(parsed)) tags = parsed.map(String);
    } catch {
      tags = [];
    }

    const bundles: BundleOffer[] = (bunMap.get(r.id) || []).map((b) => {
      const qty = Math.max(1, Number(b.quantity) || 1);
      const total = Math.max(0, Number(b.total_price_fils) || 0);
      const regularTotal = eff * qty;
      return {
        id: b.id,
        productId: b.product_id,
        productTitle: r.title,
        label: b.label,
        quantity: qty,
        totalPriceFils: total,
        unitPriceFils: Math.round(total / qty),
        savingsFils: Math.max(0, regularTotal - total),
        badgeText: b.badge_text || '',
        isPopular: Boolean(b.is_popular),
        isActive: Boolean(b.is_active),
        sortOrder: b.sort_order,
      };
    });

    return {
      id: r.id,
      title: r.title,
      slug: r.slug,
      sku: r.sku,
      shortDesc: r.short_desc,
      description: r.description,
      ingredients: r.ingredients,
      allergensHas: r.allergens_has,
      allergensMay: r.allergens_may,
      categoryId: r.category_id,
      categoryName: r.category_name || 'Uncategorised',
      regularPriceFils: r.regular_price_fils,
      salePriceFils: r.sale_price_fils,
      effectivePriceFils: eff,
      stockQty: r.stock_qty,
      trackInventory: Boolean(r.track_inventory),
      status: r.status,
      isFeatured: Boolean(r.is_featured),
      showInHero: Boolean(r.show_in_hero),
      heroSortOrder: Number(r.hero_sort_order || 0),
      tags,
      coat: r.coat,
      stageColor: r.stage_color || '#f7bdcb',
      proteinLabel: r.protein_label || '',
      seoTitle: r.seo_title || r.title,
      seoDescription: r.seo_description || r.short_desc,
      foilIndex: r.foil_index === null || r.foil_index === undefined ? null : Number(r.foil_index),
      sortOrder: r.sort_order,
      images: imgMap.get(r.id) || [],
      variants: varMap.get(r.id) || [],
      bundles,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

export function getProductBySlug(slug: string, activeOnly = true): Product | null {
  const all = mapProducts({ activeOnly });
  return all.find((p) => p.slug === slug) || null;
}

export function getProductById(id: number): Product | null {
  const all = mapProducts({ activeOnly: false });
  return all.find((p) => p.id === id) || null;
}

export function mapDiscounts(): DiscountCode[] {
  const rows = db.prepare('SELECT * FROM discount_codes ORDER BY id DESC').all() as any[];
  return rows.map((r) => {
    let scopeIds: number[] = [];
    try {
      const parsed = JSON.parse(r.scope_ids_json || '[]');
      if (Array.isArray(parsed)) scopeIds = parsed.map(Number).filter((n) => !Number.isNaN(n));
    } catch {
      scopeIds = [];
    }
    return {
      id: r.id,
      code: r.code,
      type: r.type,
      value: r.value,
      minOrderFils: r.min_order_fils,
      maxDiscountFils: r.max_discount_fils,
      expiresAt: r.expires_at,
      usageLimit: r.usage_limit,
      usedCount: r.used_count,
      scope: r.scope,
      scopeIds,
      isActive: Boolean(r.is_active),
      createdAt: r.created_at,
    };
  });
}

export interface QuoteInputItem {
  productId: number;
  variantId?: number | null;
  bundleId?: number | null;
  packs: number;
}

export interface ServerQuoteItem {
  productId: number;
  productTitle: string;
  productImage: string;
  categoryId: number | null;
  variantId: number | null;
  variantName: string | null;
  bundleId: number | null;
  bundleLabel: string | null;
  packs: number;
  quantity: number; // total physical units
  unitPriceFils: number;
  lineTotalFils: number;
  regularUnitPriceFils: number;
  bundleSavingsFils: number;
}

export interface ServerQuoteResult {
  items: ServerQuoteItem[];
  subtotalFils: number;
  bundleSavingsFils: number;
  discountFils: number;
  shippingFils: number;
  totalFils: number;
  couponCode: string | null;
  couponMessage: string | null;
  couponValid: boolean;
  couponId: number | null;
}

export function calculateServerQuote(rawItems: QuoteInputItem[], rawCouponCode?: string | null): ServerQuoteResult {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const settings = getStoreSettings();
  const resolvedItems: ServerQuoteItem[] = [];
  let subtotalFils = 0;
  let bundleSavingsFils = 0;

  for (const entry of rawItems) {
    const packs = Math.max(1, Math.min(50, Math.floor(Number(entry.packs) || 1)));
    const pRow = db.prepare("SELECT * FROM products WHERE id = ? AND status = 'active'").get(entry.productId) as any;
    if (!pRow) {
      throw new Error('One of the selected products is no longer available.');
    }

    const baseUnit = pRow.sale_price_fils !== null && pRow.sale_price_fils !== undefined && pRow.sale_price_fils >= 0 && pRow.sale_price_fils < pRow.regular_price_fils
      ? Number(pRow.sale_price_fils)
      : Number(pRow.regular_price_fils);

    let variantId: number | null = null;
    let variantName: string | null = null;
    let effectiveUnit = baseUnit;
    let availableStock = Number(pRow.stock_qty);

    if (entry.variantId) {
      const vRow = db
        .prepare('SELECT * FROM product_variants WHERE id = ? AND product_id = ? AND is_active = 1')
        .get(entry.variantId, pRow.id) as any;
      if (vRow) {
        variantId = vRow.id;
        variantName = vRow.name;
        effectiveUnit = Number(vRow.price_fils);
        availableStock = Number(vRow.stock_qty);
      }
    }

    // Apply lowest active Deal Section price if no variant overrides it (authoritative server lookup)
    let activeDealPriceFils: number | null = null;
    if (!entry.variantId) {
      const dealRow = db
        .prepare(`
          SELECT MIN(di.deal_price_fils) AS min_deal
          FROM deal_section_items di
          JOIN deal_sections ds ON ds.id = di.section_id
          WHERE di.product_id = ?
            AND ds.is_active = 1
            AND di.deal_price_fils IS NOT NULL
            AND di.deal_price_fils >= 0
        `)
        .get(pRow.id) as { min_deal: number | null } | undefined;
      if (dealRow && dealRow.min_deal !== null && Number(dealRow.min_deal) < effectiveUnit) {
        activeDealPriceFils = Number(dealRow.min_deal);
      }
    }

    let bundleId: number | null = null;
    let bundleLabel: string | null = null;
    let bundleQty = 1;
    let bundleTotalFils = activeDealPriceFils !== null ? activeDealPriceFils : effectiveUnit;

    if (entry.bundleId) {
      const bRow = db
        .prepare('SELECT * FROM bundle_offers WHERE id = ? AND product_id = ? AND is_active = 1')
        .get(entry.bundleId, pRow.id) as any;
      if (!bRow) {
        throw new Error(`The selected bundle for ${pRow.title} is no longer active.`);
      }
      bundleId = bRow.id;
      bundleLabel = bRow.label;
      bundleQty = Math.max(1, Number(bRow.quantity) || 1);
      bundleTotalFils = Math.max(0, Number(bRow.total_price_fils));
    }

    const totalQty = bundleQty * packs;
    if (Boolean(pRow.track_inventory) && availableStock < totalQty) {
      throw new Error(`Only ${availableStock} unit(s) left in stock for ${pRow.title}.`);
    }

    const lineTotalFils = bundleTotalFils * packs;
    const regularTotalFils = effectiveUnit * totalQty;
    const savings = Math.max(0, regularTotalFils - lineTotalFils);
    const imgRow = db
      .prepare('SELECT url FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC LIMIT 1')
      .get(pRow.id) as { url: string } | undefined;

    resolvedItems.push({
      productId: pRow.id,
      productTitle: pRow.title,
      productImage: imgRow?.url || '',
      categoryId: pRow.category_id,
      variantId,
      variantName,
      bundleId,
      bundleLabel,
      packs,
      quantity: totalQty,
      unitPriceFils: Math.round(lineTotalFils / totalQty),
      lineTotalFils,
      regularUnitPriceFils: effectiveUnit,
      bundleSavingsFils: savings,
    });

    subtotalFils += lineTotalFils;
    bundleSavingsFils += savings;
  }

  let discountFils = 0;
  let couponCode: string | null = null;
  let couponMessage: string | null = null;
  let couponValid = false;
  let couponId: number | null = null;

  const trimmedCode = (rawCouponCode || '').trim().toUpperCase();
  if (trimmedCode) {
    const cRow = db.prepare('SELECT * FROM discount_codes WHERE UPPER(code) = ?').get(trimmedCode) as any;
    if (!cRow) {
      couponMessage = `Coupon "${trimmedCode}" was not found.`;
    } else if (!cRow.is_active) {
      couponMessage = `Coupon "${trimmedCode}" is currently inactive.`;
    } else if (cRow.expires_at && new Date(cRow.expires_at).getTime() < Date.now()) {
      couponMessage = `Coupon "${trimmedCode}" has expired.`;
    } else if (cRow.usage_limit !== null && cRow.usage_limit !== undefined && Number(cRow.used_count) >= Number(cRow.usage_limit)) {
      couponMessage = `Coupon "${trimmedCode}" has reached its usage limit.`;
    } else {
      let scopeIds: number[] = [];
      try {
        scopeIds = JSON.parse(cRow.scope_ids_json || '[]').map(Number);
      } catch {
        scopeIds = [];
      }

      const eligibleSubtotal = resolvedItems.reduce((acc, it) => {
        if (cRow.scope === 'all') return acc + it.lineTotalFils;
        if (cRow.scope === 'products' && scopeIds.includes(it.productId)) return acc + it.lineTotalFils;
        if (cRow.scope === 'categories' && it.categoryId !== null && scopeIds.includes(it.categoryId)) return acc + it.lineTotalFils;
        return acc;
      }, 0);

      if (eligibleSubtotal <= 0) {
        couponMessage = `Coupon "${trimmedCode}" does not apply to the items in your cart.`;
      } else if (subtotalFils < Number(cRow.min_order_fils || 0)) {
        couponMessage = `Minimum order of AED ${(Number(cRow.min_order_fils) / 100).toFixed(2)} required for "${trimmedCode}".`;
      } else {
        if (cRow.type === 'percent') {
          discountFils = Math.round((eligibleSubtotal * Math.min(100, Math.max(0, Number(cRow.value)))) / 100);
        } else {
          discountFils = Math.min(eligibleSubtotal, Math.max(0, Number(cRow.value)));
        }
        if (cRow.max_discount_fils !== null && cRow.max_discount_fils !== undefined) {
          discountFils = Math.min(discountFils, Math.max(0, Number(cRow.max_discount_fils)));
        }
        discountFils = Math.min(subtotalFils, discountFils);
        couponCode = cRow.code;
        couponId = cRow.id;
        couponValid = true;
        couponMessage = `Coupon "${cRow.code}" applied (-AED ${(discountFils / 100).toFixed(2)})`;
      }
    }
  }

  const shippingFils = Math.max(0, Number(settings.shippingFeeFils || 0));
  const totalFils = Math.max(0, subtotalFils - discountFils + shippingFils);

  return {
    items: resolvedItems,
    subtotalFils,
    bundleSavingsFils,
    discountFils,
    shippingFils,
    totalFils,
    couponCode,
    couponMessage,
    couponValid,
    couponId,
  };
}

export function normalizeUaePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '').trim();
}

export function generateOrderNumber(): string {
  const d = new Date();
  const y = String(d.getFullYear()).slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = crypto.randomInt(1000, 9999);
  return `MDS-${y}${m}${day}-${rand}`;
}

export function getOrderById(orderId: number): Order | null {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as any;
  if (!row) return null;
  const items = (db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC').all(orderId) as any[]).map((it): OrderItem => ({
    id: it.id,
    orderId: it.order_id,
    productId: it.product_id,
    productTitle: it.product_title,
    productImage: it.product_image,
    variantId: it.variant_id,
    variantName: it.variant_name,
    bundleId: it.bundle_id,
    bundleLabel: it.bundle_label,
    quantity: it.quantity,
    unitPriceFils: it.unit_price_fils,
    lineTotalFils: it.line_total_fils,
    regularUnitPriceFils: it.regular_unit_price_fils,
  }));
  const history = (db.prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id DESC').all(orderId) as any[]).map((h) => ({
    id: h.id,
    orderId: h.order_id,
    fromStatus: h.from_status,
    toStatus: h.to_status as OrderStatus,
    note: h.note,
    changedBy: h.changed_by,
    createdAt: h.created_at,
  }));
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    deliveryAddress: row.delivery_address,
    status: row.status,
    subtotalFils: row.subtotal_fils,
    discountFils: row.discount_fils,
    shippingFils: row.shipping_fils,
    totalFils: row.total_fils,
    couponCode: row.coupon_code,
    paymentMethod: row.payment_method,
    notes: row.notes,
    isArchived: Boolean(row.is_archived),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
    history,
  };
}

export function listOrders(filters?: {
  status?: string;
  search?: string;
  from?: string;
  to?: string;
  includeArchived?: boolean;
}): Order[] {
  const where: string[] = [];
  const params: any[] = [];
  if (!filters?.includeArchived) where.push('is_archived = 0');
  if (filters?.status && filters.status !== 'all') {
    where.push('status = ?');
    params.push(filters.status);
  }
  if (filters?.from) {
    where.push("date(created_at) >= date(?)");
    params.push(filters.from);
  }
  if (filters?.to) {
    where.push("date(created_at) <= date(?)");
    params.push(filters.to);
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    where.push('(LOWER(order_number) LIKE ? OR LOWER(customer_name) LIKE ? OR LOWER(customer_phone) LIKE ? OR LOWER(delivery_address) LIKE ?)');
    params.push(q, q, q, q);
  }
  const rows = db
    .prepare(`SELECT id FROM orders ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT 500`)
    .all(...params) as Array<{ id: number }>;
  return rows.map((r) => getOrderById(r.id)!).filter(Boolean);
}

export function listCustomers(search?: string): Customer[] {
  const where: string[] = [];
  const params: any[] = [];
  if (search?.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    where.push('(LOWER(full_name) LIKE ? OR LOWER(phone) LIKE ? OR LOWER(address) LIKE ?)');
    params.push(q, q, q);
  }
  const rows = db
    .prepare(`SELECT * FROM customers ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY last_order_at DESC, id DESC LIMIT 500`)
    .all(...params) as any[];
  return rows.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    phone: r.phone,
    address: r.address,
    totalOrders: Number(r.total_orders || 0),
    totalSpentFils: Number(r.total_spent_fils || 0),
    firstOrderAt: r.first_order_at,
    lastOrderAt: r.last_order_at,
    isReturning: Number(r.total_orders || 0) > 1,
  }));
}

export function recomputeCustomerTotals(phone: string): void {
  const cust = db.prepare('SELECT id FROM customers WHERE phone = ?').get(phone) as { id: number } | undefined;
  if (!cust) return;
  const agg = db
    .prepare(`
      SELECT
        COUNT(*) AS cnt,
        COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Failed') THEN total_fils ELSE 0 END), 0) AS spent,
        MIN(created_at) AS first_at,
        MAX(created_at) AS last_at
      FROM orders
      WHERE customer_phone = ?
    `)
    .get(phone) as { cnt: number; spent: number; first_at: string | null; last_at: string | null };
  db.prepare(`
    UPDATE customers
    SET total_orders = ?, total_spent_fils = ?, first_order_at = ?, last_order_at = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(agg.cnt, agg.spent, agg.first_at, agg.last_at, cust.id);
}

export function getAnalytics(range: string, customFrom?: string, customTo?: string): AnalyticsSummary {
  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  let from = iso(today);
  let to = iso(today);

  if (range === 'today') {
    from = iso(today);
    to = iso(today);
  } else if (range === 'yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    from = iso(y);
    to = iso(y);
  } else if (range === '7d') {
    const d = new Date(today);
    d.setDate(d.getDate() - 6);
    from = iso(d);
  } else if (range === '30d') {
    const d = new Date(today);
    d.setDate(d.getDate() - 29);
    from = iso(d);
  } else if (range === '90d') {
    const d = new Date(today);
    d.setDate(d.getDate() - 89);
    from = iso(d);
  } else if (range === 'custom' && customFrom && customTo) {
    from = customFrom;
    to = customTo;
  }

  // Note: Include archived orders in sales totals so archiving never silently corrupts financial reports
  const ordersAgg = db
    .prepare(`
      SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Failed') THEN total_fils ELSE 0 END), 0) AS total_sales,
        COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
        COALESCE(SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END), 0) AS delivered_orders,
        COALESCE(SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders,
        COALESCE(COUNT(DISTINCT customer_phone), 0) AS customers
      FROM orders
      WHERE date(created_at) BETWEEN date(?) AND date(?)
    `)
    .get(from, to) as any;

  const productsSoldRow = db
    .prepare(`
      SELECT COALESCE(SUM(oi.quantity), 0) AS units
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE date(o.created_at) BETWEEN date(?) AND date(?)
        AND o.status NOT IN ('Cancelled', 'Failed')
    `)
    .get(from, to) as { units: number };

  const sessionsRow = db
    .prepare(`
      SELECT COUNT(DISTINCT session_id) AS cnt
      FROM analytics_events
      WHERE date(created_at) BETWEEN date(?) AND date(?)
    `)
    .get(from, to) as { cnt: number };

  const seriesRows = db
    .prepare(`
      SELECT
        date(created_at) AS d,
        COUNT(*) AS orders,
        COALESCE(SUM(CASE WHEN status NOT IN ('Cancelled', 'Failed') THEN total_fils ELSE 0 END), 0) AS sales_fils
      FROM orders
      WHERE date(created_at) BETWEEN date(?) AND date(?)
      GROUP BY date(created_at)
      ORDER BY d ASC
    `)
    .all(from, to) as Array<{ d: string; orders: number; sales_fils: number }>;

  const bestRows = db
    .prepare(`
      SELECT
        oi.product_id,
        oi.product_title AS title,
        SUM(oi.quantity) AS units,
        SUM(oi.line_total_fils) AS revenue_fils
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE date(o.created_at) BETWEEN date(?) AND date(?)
        AND o.status NOT IN ('Cancelled', 'Failed')
      GROUP BY oi.product_title, oi.product_id
      ORDER BY revenue_fils DESC
      LIMIT 8
    `)
    .all(from, to) as Array<{ product_id: number | null; title: string; units: number; revenue_fils: number }>;

  const catRows = db
    .prepare(`
      SELECT
        COALESCE(c.name, 'Uncategorised') AS category,
        SUM(oi.quantity) AS units,
        SUM(oi.line_total_fils) AS revenue_fils
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.id = oi.product_id
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE date(o.created_at) BETWEEN date(?) AND date(?)
        AND o.status NOT IN ('Cancelled', 'Failed')
      GROUP BY category
      ORDER BY revenue_fils DESC
      LIMIT 6
    `)
    .all(from, to) as Array<{ category: string; units: number; revenue_fils: number }>;

  const totalOrders = Number(ordersAgg.total_orders || 0);
  const totalSalesFils = Number(ordersAgg.total_sales || 0);
  const sessionsCount = Number(sessionsRow.cnt || 0);
  const validOrders = totalOrders - Number(ordersAgg.cancelled_orders || 0);

  return {
    range,
    from,
    to,
    totalSalesFils,
    totalOrders,
    totalCustomers: Number(ordersAgg.customers || 0),
    averageOrderValueFils: validOrders > 0 ? Math.round(totalSalesFils / validOrders) : 0,
    conversionRate: sessionsCount > 0 ? Number(((totalOrders / sessionsCount) * 100).toFixed(2)) : 0,
    totalProductsSold: Number(productsSoldRow.units || 0),
    pendingOrders: Number(ordersAgg.pending_orders || 0),
    deliveredOrders: Number(ordersAgg.delivered_orders || 0),
    cancelledOrders: Number(ordersAgg.cancelled_orders || 0),
    revenueSeries: seriesRows.map((r) => ({ date: r.d, salesFils: Number(r.sales_fils || 0), orders: Number(r.orders || 0) })),
    bestSellingProducts: bestRows.map((r) => ({
      productId: r.product_id,
      title: r.title,
      units: Number(r.units || 0),
      revenueFils: Number(r.revenue_fils || 0),
    })),
    topCategories: catRows.map((r) => ({
      category: r.category,
      units: Number(r.units || 0),
      revenueFils: Number(r.revenue_fils || 0),
    })),
    sessionsCount,
  };
}

export function getLiveVisitorsSnapshot(): LiveVisitorsSnapshot {
  // Active within the last 90 seconds
  const activeRows = db
    .prepare(`
      SELECT vs.*, p.title AS product_title
      FROM visitor_sessions vs
      LEFT JOIN products p ON p.id = vs.product_id
      WHERE vs.is_active = 1
        AND datetime(vs.last_seen_at) >= datetime('now', '-90 seconds')
      ORDER BY vs.last_seen_at DESC
      LIMIT 100
    `)
    .all() as any[];

  const homepageCount = activeRows.filter((r) => r.current_path === '/' || r.current_page === 'Home').length;
  const productPageCount = activeRows.filter((r) => r.product_id !== null || String(r.current_path).startsWith('/product/')).length;

  const mostViewed = db
    .prepare(`
      SELECT
        e.product_id,
        COALESCE(p.title, 'Product') AS title,
        COUNT(*) AS views,
        (
          SELECT COUNT(*) FROM visitor_sessions vs
          WHERE vs.product_id = e.product_id
            AND vs.is_active = 1
            AND datetime(vs.last_seen_at) >= datetime('now', '-90 seconds')
        ) AS active_now
      FROM analytics_events e
      LEFT JOIN products p ON p.id = e.product_id
      WHERE e.event_type = 'product_view'
        AND e.product_id IS NOT NULL
      GROUP BY e.product_id
      ORDER BY views DESC
      LIMIT 8
    `)
    .all() as Array<{ product_id: number; title: string; views: number; active_now: number }>;

  return {
    activeCount: activeRows.length,
    homepageCount,
    productPageCount,
    mostViewedProducts: mostViewed.map((r) => ({
      productId: r.product_id,
      title: r.title,
      views: Number(r.views || 0),
      activeNow: Number(r.active_now || 0),
    })),
    activeSessions: activeRows.map((r) => ({
      sessionId: r.session_id.slice(0, 8),
      currentPage: r.current_page,
      currentPath: r.current_path,
      productTitle: r.product_title || null,
      trafficSource: r.traffic_source || 'Direct',
      deviceType: r.device_type || 'Desktop',
      country: r.country || 'United Arab Emirates',
      lastSeenAt: r.last_seen_at,
    })),
    updatedAt: new Date().toISOString(),
  };
}
