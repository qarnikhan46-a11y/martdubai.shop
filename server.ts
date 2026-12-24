import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  db,
  getStoreSettings,
  hashPassword,
  initDatabase,
  saveStoreSettings,
  sha256,
  verifyPassword,
} from './server/db.ts';
import { extractPixelId, type PixelPlatform } from './src/shared/pixels.ts';
import {
  calculateServerQuote,
  generateOrderNumber,
  getAnalytics,
  getBestSellerProductIds,
  getLiveVisitorsSnapshot,
  getOrderById,
  getProductById,
  getProductBySlug,
  listCustomers,
  listOrders,
  mapBanners,
  mapCategories,
  mapDealSections,
  mapDiscounts,
  mapHeroProducts,
  mapProducts,
  normalizeUaePhone,
  recomputeCustomerTotals,
  uniqueSlug,
} from './server/queries.ts';
import { ORDER_STATUSES } from './src/shared/types.ts';

initDatabase();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_HOURS = 24;
const uploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

// Lightweight in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }
    next();
  };
}

// Cleanup expired buckets periodically
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateBuckets.entries()) {
    if (now > v.resetAt) rateBuckets.delete(k);
  }
}, 60_000).unref();

// Real-time SSE broadcast pool for Admin Live Visitors
const sseClients = new Set<Response>();
let broadcastTimer: NodeJS.Timeout | null = null;
function scheduleVisitorBroadcast() {
  if (sseClients.size === 0 || broadcastTimer) return;
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null;
    try {
      const snap = getLiveVisitorsSnapshot();
      const payload = `event: visitors\ndata: ${JSON.stringify(snap)}\n\n`;
      for (const client of sseClients) {
        client.write(payload);
      }
    } catch (err) {
      console.error('Visitor SSE broadcast error:', err);
    }
  }, 250);
}

// Periodic keep-alive ping + snapshot refresh so inactive visitors drop off cleanly
setInterval(() => {
  if (sseClients.size === 0) return;
  try {
    const snap = getLiveVisitorsSnapshot();
    const payload = `event: visitors\ndata: ${JSON.stringify(snap)}\n\n`;
    for (const client of sseClients) {
      client.write(payload);
    }
  } catch {
    // ignore
  }
}, 10_000).unref();

// Safe URL validation helper (allow https, http, relative paths, and our /uploads/ files)
function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

// Detect device & traffic source from request headers (privacy-preserving first-party analytics)
function detectDevice(ua: string): 'Mobile' | 'Tablet' | 'Desktop' {
  const s = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(s)) return 'Tablet';
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/.test(s)) return 'Mobile';
  return 'Desktop';
}

function detectSource(referrer: string): string {
  if (!referrer) return 'Direct';
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '').toLowerCase();
    if (host.includes('google')) return 'Google Search';
    if (host.includes('instagram')) return 'Instagram';
    if (host.includes('tiktok')) return 'TikTok';
    if (host.includes('facebook') || host.includes('fb.')) return 'Facebook';
    if (host.includes('whatsapp')) return 'WhatsApp';
    if (host.includes('snapchat')) return 'Snapchat';
    return host.slice(0, 40);
  } catch {
    return 'Referral';
  }
}

function detectCountry(req: Request): string {
  const hdr =
    (req.headers['cf-ipcountry'] as string) ||
    (req.headers['x-appengine-country'] as string) ||
    (req.headers['x-country-code'] as string) ||
    '';
  if (!hdr) return 'United Arab Emirates';
  const code = hdr.trim().toUpperCase();
  if (code === 'AE' || code === 'ZZ') return 'United Arab Emirates';
  return code;
}

// Admin Auth helpers
interface AdminIdentity {
  id: number;
  email: string;
  name: string;
  role: string;
}

interface AuthedRequest extends Request {
  admin?: AdminIdentity;
  sessionToken?: string;
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function hasClaimedAdmin(): boolean {
  const row = db.prepare('SELECT COUNT(*) AS c FROM admin_users').get() as { c: number };
  return row.c > 0;
}

function createAdminSession(adminId: number): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 3600 * 1000).toISOString();
  db.prepare('INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    adminId,
    expiresAt,
  );
  // Housekeeping expired sessions (expires_at is stored as ISO 8601 UTC string)
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(new Date().toISOString());
  return { token, expiresAt };
}

function verifyBearerAdmin(req: AuthedRequest): AdminIdentity | null {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length < 32) return null;
  const tokenHash = sha256(token);
  const row = db
    .prepare(`
      SELECT a.id, a.email, a.name, a.role, s.expires_at
      FROM admin_sessions s
      JOIN admin_users a ON a.id = s.admin_id
      WHERE s.token_hash = ?
    `)
    .get(tokenHash) as any;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  req.sessionToken = token;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const admin = verifyBearerAdmin(req);
  if (!admin) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  req.admin = admin;
  next();
}

// Validation schemas
const checkoutItemSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable().optional(),
  bundleId: z.number().int().positive().nullable().optional(),
  packs: z.number().int().min(1).max(50),
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  customerPhone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid UAE phone number.')
    .max(24)
    .refine((v) => /^\+?[\d\s\-()]{7,24}$/.test(v), 'Please enter a valid phone number.'),
  deliveryAddress: z.string().trim().min(1, 'Please enter your delivery address.').max(500),
  couponCode: z.string().trim().max(40).nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(120),
  items: z.array(checkoutItemSchema).min(1).max(25),
});

const productPayloadSchema = z.object({
  title: z.string().trim().min(2).max(160),
  sku: z.string().trim().max(64).default(''),
  shortDesc: z.string().trim().max(400).default(''),
  description: z.string().trim().max(4000).default(''),
  ingredients: z.string().trim().max(2000).default(''),
  allergensHas: z.string().trim().max(300).default(''),
  allergensMay: z.string().trim().max(300).default(''),
  categoryId: z.number().int().positive().nullable().optional(),
  regularPriceFils: z.number().int().min(0).max(50_000_000),
  salePriceFils: z.number().int().min(0).max(50_000_000).nullable().optional(),
  stockQty: z.number().int().min(0).max(1_000_000).default(0),
  trackInventory: z.boolean().default(true),
  status: z.enum(['active', 'draft', 'archived']).default('active'),
  isFeatured: z.boolean().default(false),
  showInHero: z.boolean().default(false),
  heroSortOrder: z.number().int().min(0).max(999).default(0),
  tags: z.array(z.string().trim().max(40)).max(20).default([]),
  coat: z.string().trim().max(80).default(''),
  stageColor: z.string().trim().max(24).default('#f7bdcb'),
  proteinLabel: z.string().trim().max(60).default(''),
  seoTitle: z.string().trim().max(160).default(''),
  seoDescription: z.string().trim().max(320).default(''),
  foilIndex: z.number().int().min(0).max(4).nullable().optional(),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1).max(1000).refine(isSafeUrl, 'Invalid image URL'),
        altText: z.string().trim().max(200).default(''),
        isPrimary: z.boolean().default(false),
      }),
    )
    .max(10, 'Maximum 10 images allowed per product.')
    .default([]),
  variants: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(1).max(80),
        sku: z.string().trim().max(64).default(''),
        priceFils: z.number().int().min(0).max(50_000_000),
        stockQty: z.number().int().min(0).max(1_000_000).default(0),
        isActive: z.boolean().default(true),
      }),
    )
    .max(20)
    .default([]),
  bundles: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        label: z.string().trim().min(1).max(120),
        quantity: z.number().int().min(1).max(100),
        totalPriceFils: z.number().int().min(0).max(50_000_000),
        badgeText: z.string().trim().max(40).default(''),
        isPopular: z.boolean().default(false),
        isActive: z.boolean().default(true),
      }),
    )
    .max(12)
    .optional(),
});

const bundleSchema = z.object({
  productId: z.number().int().positive(),
  label: z.string().trim().min(1).max(120),
  quantity: z.number().int().min(1).max(100),
  totalPriceFils: z.number().int().min(0).max(50_000_000),
  badgeText: z.string().trim().max(40).default(''),
  isPopular: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

const discountSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((s) => s.toUpperCase()),
  type: z.enum(['percent', 'fixed']),
  value: z.number().int().min(1).max(50_000_000),
  minOrderFils: z.number().int().min(0).max(50_000_000).default(0),
  maxDiscountFils: z.number().int().min(0).max(50_000_000).nullable().optional(),
  expiresAt: z.string().trim().nullable().optional(),
  usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
  scope: z.enum(['all', 'products', 'categories']).default('all'),
  scopeIds: z.array(z.number().int().positive()).max(100).default([]),
  isActive: z.boolean().default(true),
});

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400).default(''),
  imageUrl: z.string().trim().max(1000).refine(isSafeUrl, 'Invalid image URL').default(''),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

const bannerSchema = z.object({
  title: z.string().trim().min(1).max(160),
  subtitle: z.string().trim().max(400).default(''),
  imageUrl: z.string().trim().max(1000).refine(isSafeUrl, 'Invalid image URL').default(''),
  ctaLabel: z.string().trim().max(60).default('Shop Now'),
  ctaLink: z.string().trim().max(300).refine(isSafeUrl, 'Invalid link').default('#featured'),
  badgeText: z.string().trim().max(60).default(''),
  bgColor: z.string().trim().max(24).default('#f4b6c2'),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

const dealSectionSchema = z.object({
  title: z.string().trim().min(2, 'Enter a deal section title.').max(140),
  subtitle: z.string().trim().max(300).default(''),
  slotLimit: z.number().int().min(1, 'Slot limit must be at least 1.').max(100, 'Slot limit cannot exceed 100.'),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});

const dealSectionItemSchema = z.object({
  productId: z.number().int().positive('Select a product.'),
  slotIndex: z.number().int().min(1).max(100).optional(),
  dealPriceFils: z.number().int().min(0).max(50_000_000).nullable().optional(),
  badgeText: z.string().trim().max(40).default(''),
});

async function start() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Basic security headers (without X-Frame-Options so AI Studio preview iframe works smoothly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Safe local uploads serving
  app.get('/uploads/:filename', (req, res) => {
    const raw = req.params.filename || '';
    if (!/^[a-zA-Z0-9._-]+$/.test(raw)) return res.status(400).end();
    const resolved = path.resolve(uploadsDir, raw);
    if (!resolved.startsWith(uploadsDir + path.sep)) return res.status(403).end();
    if (!fs.existsSync(resolved)) return res.status(404).end();
    res.sendFile(resolved);
  });

  /* ============================
     PUBLIC STOREFRONT ENDPOINTS
     ============================ */

  app.get('/api/storefront', (_req, res) => {
    try {
      const settings = getStoreSettings();
      const categories = mapCategories(true);
      const banners = mapBanners(true);
      const products = mapProducts({ activeOnly: true });
      const heroProducts = mapHeroProducts();
      const dealSections = mapDealSections(true);
      const bestSellerIds = getBestSellerProductIds(8);
      res.json({ settings, categories, banners, products, heroProducts, dealSections, bestSellerIds });
    } catch (err) {
      console.error('storefront error:', err);
      res.status(500).json({ error: 'Could not load storefront.' });
    }
  });

  app.get('/api/deals', (_req, res) => {
    try {
      res.json({ dealSections: mapDealSections(true) });
    } catch (err) {
      console.error('deals error:', err);
      res.status(500).json({ error: 'Could not load deals.' });
    }
  });

  app.get('/api/products', (req, res) => {
    try {
      const products = mapProducts({
        activeOnly: true,
        categorySlug: typeof req.query.category === 'string' ? req.query.category : undefined,
        search: typeof req.query.q === 'string' ? req.query.q : undefined,
        featuredOnly: req.query.featured === '1',
      });
      res.json({ products });
    } catch (err) {
      console.error('products list error:', err);
      res.status(500).json({ error: 'Could not load products.' });
    }
  });

  app.get('/api/products/:slug', (req, res) => {
    try {
      const product = getProductBySlug(req.params.slug, true);
      if (!product) return res.status(404).json({ error: 'Product not found.' });
      res.json({ product });
    } catch (err) {
      console.error('product detail error:', err);
      res.status(500).json({ error: 'Could not load product.' });
    }
  });

  // Server-side cart / bundle / coupon quote calculation
  app.post('/api/checkout/quote', rateLimit('quote', 60, 60_000), (req, res) => {
    const schema = z.object({
      items: z.array(checkoutItemSchema).min(1).max(25),
      couponCode: z.string().trim().max(40).nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid cart items.' });
    }
    try {
      const quote = calculateServerQuote(parsed.data.items, parsed.data.couponCode);
      res.json({ quote });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to calculate total.' });
    }
  });

  // Order submission (COD, idempotent, server-calculated totals)
  app.post('/api/orders', rateLimit('orders', 15, 60_000), (req, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check your order details.' });
    }
    const { customerName, customerPhone, deliveryAddress, couponCode, idempotencyKey, items } = parsed.data;
    const cleanPhone = normalizeUaePhone(customerPhone);

    // Prevent duplicate orders from repeated clicks
    const existingOrder = db.prepare('SELECT id FROM orders WHERE idempotency_key = ?').get(idempotencyKey) as { id: number } | undefined;
    if (existingOrder) {
      return res.status(200).json({ order: getOrderById(existingOrder.id), duplicate: true });
    }

    try {
      const quote = calculateServerQuote(items, couponCode);
      let createdOrderId = 0;

      db.exec('BEGIN IMMEDIATE');
      try {
        // Re-check inside transaction
        const dup = db.prepare('SELECT id FROM orders WHERE idempotency_key = ?').get(idempotencyKey) as { id: number } | undefined;
        if (dup) {
          db.exec('COMMIT');
          return res.status(200).json({ order: getOrderById(dup.id), duplicate: true });
        }

        // Upsert customer by normalized phone
        const existingCustomer = db.prepare('SELECT id FROM customers WHERE phone = ?').get(cleanPhone) as { id: number } | undefined;
        let customerId: number;
        if (existingCustomer) {
          customerId = existingCustomer.id;
          db.prepare("UPDATE customers SET full_name = ?, address = ?, updated_at = datetime('now') WHERE id = ?").run(
            customerName,
            deliveryAddress,
            customerId,
          );
        } else {
          const ins = db
            .prepare("INSERT INTO customers (full_name, phone, address, first_order_at, last_order_at) VALUES (?, ?, ?, datetime('now'), datetime('now'))")
            .run(customerName, cleanPhone, deliveryAddress);
          customerId = Number(ins.lastInsertRowid);
        }

        // Unique order number
        let orderNumber = generateOrderNumber();
        for (let attempt = 0; attempt < 5; attempt++) {
          const taken = db.prepare('SELECT id FROM orders WHERE order_number = ?').get(orderNumber);
          if (!taken) break;
          orderNumber = generateOrderNumber();
        }

        const orderRes = db
          .prepare(`
            INSERT INTO orders (
              order_number, idempotency_key, customer_id, customer_name, customer_phone, delivery_address,
              status, subtotal_fils, discount_fils, shipping_fils, total_fils, coupon_code, payment_method
            ) VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?, 'Cash on Delivery (FREE)')
          `)
          .run(
            orderNumber,
            idempotencyKey,
            customerId,
            customerName,
            cleanPhone,
            deliveryAddress,
            quote.subtotalFils,
            quote.discountFils,
            quote.shippingFils,
            quote.totalFils,
            quote.couponValid ? quote.couponCode : null,
          );

        createdOrderId = Number(orderRes.lastInsertRowid);

        const insItem = db.prepare(`
          INSERT INTO order_items (
            order_id, product_id, product_title, product_image, variant_id, variant_name,
            bundle_id, bundle_label, quantity, unit_price_fils, line_total_fils, regular_unit_price_fils
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        for (const it of quote.items) {
          insItem.run(
            createdOrderId,
            it.productId,
            it.productTitle,
            it.productImage,
            it.variantId,
            it.variantName,
            it.bundleId,
            it.bundleLabel,
            it.quantity,
            it.unitPriceFils,
            it.lineTotalFils,
            it.regularUnitPriceFils,
          );
          // Deduct stock if tracked
          db.prepare('UPDATE products SET stock_qty = MAX(0, stock_qty - ?) WHERE id = ? AND track_inventory = 1').run(
            it.quantity,
            it.productId,
          );
          if (it.variantId) {
            db.prepare('UPDATE product_variants SET stock_qty = MAX(0, stock_qty - ?) WHERE id = ?').run(
              it.quantity,
              it.variantId,
            );
          }
        }

        if (quote.couponValid && quote.couponId) {
          db.prepare('UPDATE discount_codes SET used_count = used_count + 1 WHERE id = ?').run(quote.couponId);
        }

        db.prepare(
          "INSERT INTO order_status_history (order_id, from_status, to_status, note, changed_by) VALUES (?, NULL, 'Pending', 'Order placed via Quick COD Checkout', 'customer')",
        ).run(createdOrderId);

        recomputeCustomerTotals(cleanPhone);

        db.prepare(
          "INSERT INTO analytics_events (session_id, event_type, path, product_id, meta_json) VALUES (?, 'order_placed', '/checkout', ?, ?)",
        ).run(
          typeof req.body.sessionId === 'string' ? req.body.sessionId.slice(0, 64) : 'checkout',
          quote.items[0]?.productId ?? null,
          JSON.stringify({ orderNumber, totalFils: quote.totalFils }),
        );

        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }

      const order = getOrderById(createdOrderId);
      scheduleVisitorBroadcast();
      res.status(201).json({ order });
    } catch (err) {
      console.error('create order error:', err);
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to place order.' });
    }
  });

  // Public order tracking (requires order number AND matching last 4+ phone digits for privacy)
  app.get('/api/orders/track', rateLimit('track', 30, 60_000), (req, res) => {
    const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
    const phone = normalizeUaePhone(String(req.query.phone || ''));
    if (!orderNumber || phone.length < 4) {
      return res.status(400).json({ error: 'Enter your order number and phone number.' });
    }
    const row = db.prepare('SELECT id, customer_phone FROM orders WHERE UPPER(order_number) = ?').get(orderNumber) as
      | { id: number; customer_phone: string }
      | undefined;
    if (!row) {
      return res.status(404).json({ error: 'Order not found. Please check your order number.' });
    }
    const storedNorm = normalizeUaePhone(row.customer_phone);
    if (!storedNorm.endsWith(phone.slice(-7)) && storedNorm !== phone) {
      return res.status(404).json({ error: 'Order number and phone number do not match.' });
    }
    const order = getOrderById(row.id)!;
    // Strip internal notes before returning to customer
    res.json({
      order: {
        orderNumber: order.orderNumber,
        status: order.status,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        subtotalFils: order.subtotalFils,
        discountFils: order.discountFils,
        shippingFils: order.shippingFils,
        totalFils: order.totalFils,
        paymentMethod: order.paymentMethod,
        couponCode: order.couponCode,
        items: order.items,
        history: (order.history || []).map((h) => ({
          toStatus: h.toStatus,
          createdAt: h.createdAt,
        })),
      },
    });
  });

  /* ============================
     FIRST-PARTY LIVE VISITORS
     ============================ */

  app.post('/api/visitors/heartbeat', rateLimit('heartbeat', 120, 60_000), (req, res) => {
    const schema = z.object({
      sessionId: z.string().trim().min(6).max(80),
      page: z.string().trim().max(80).default('Home'),
      path: z.string().trim().max(200).default('/'),
      productId: z.number().int().positive().nullable().optional(),
      referrer: z.string().trim().max(300).default(''),
      isNewPageView: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).end();

    const { sessionId, page, path: curPath, productId, referrer, isNewPageView } = parsed.data;
    const ua = String(req.headers['user-agent'] || '');
    const deviceType = detectDevice(ua);
    const trafficSource = detectSource(referrer);
    const country = detectCountry(req);

    try {
      const validProdId = productId
        ? ((db.prepare('SELECT id FROM products WHERE id = ?').get(productId) as { id: number } | undefined)?.id ?? null)
        : null;

      db.prepare(`
        INSERT INTO visitor_sessions (
          session_id, current_page, current_path, product_id, referrer, traffic_source, device_type, country, user_agent_short, first_seen_at, last_seen_at, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), 1)
        ON CONFLICT(session_id) DO UPDATE SET
          current_page = excluded.current_page,
          current_path = excluded.current_path,
          product_id = excluded.product_id,
          device_type = excluded.device_type,
          last_seen_at = datetime('now'),
          is_active = 1
      `).run(sessionId, page, curPath, validProdId, referrer, trafficSource, deviceType, country, ua.slice(0, 80));

      if (isNewPageView) {
        db.prepare(
          'INSERT INTO analytics_events (session_id, event_type, path, product_id, meta_json) VALUES (?, ?, ?, ?, ?)',
        ).run(
          sessionId,
          validProdId ? 'product_view' : 'page_view',
          curPath,
          validProdId,
          JSON.stringify({ page, source: trafficSource, device: deviceType }),
        );
      }
      scheduleVisitorBroadcast();
      res.json({ ok: true });
    } catch (err) {
      console.error('heartbeat error:', err);
      res.status(500).end();
    }
  });

  app.post('/api/visitors/event', rateLimit('vevent', 120, 60_000), (req, res) => {
    const schema = z.object({
      sessionId: z.string().trim().min(6).max(80),
      eventType: z.enum(['page_view', 'product_view', 'add_to_cart', 'checkout_open']),
      path: z.string().trim().max(200).default('/'),
      productId: z.number().int().positive().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).end();
    try {
      db.prepare('INSERT INTO analytics_events (session_id, event_type, path, product_id) VALUES (?, ?, ?, ?)').run(
        parsed.data.sessionId,
        parsed.data.eventType,
        parsed.data.path,
        parsed.data.productId ?? null,
      );
      res.json({ ok: true });
    } catch {
      res.status(500).end();
    }
  });

  app.post('/api/visitors/leave', (req, res) => {
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.slice(0, 80) : '';
    if (sessionId) {
      db.prepare('UPDATE visitor_sessions SET is_active = 0 WHERE session_id = ?').run(sessionId);
      scheduleVisitorBroadcast();
    }
    res.json({ ok: true });
  });

  /* ============================
     ADMIN AUTHENTICATION
     ============================ */

  app.get('/api/auth/status', (req: AuthedRequest, res) => {
    const envConfigured = Boolean(getEnvAdminPassword());
    const claimed = hasClaimedAdmin();
    const admin = verifyBearerAdmin(req);
    res.json({
      setupRequired: !envConfigured && !claimed,
      authenticated: Boolean(admin),
      admin,
    });
  });

  // One-time first-run Admin password claim (locks itself immediately once claimed or if ADMIN_PASSWORD env is set)
  app.post('/api/auth/setup', rateLimit('auth_setup', 10, 15 * 60_000), (req, res) => {
    if (getEnvAdminPassword() || hasClaimedAdmin()) {
      return res.status(403).json({ error: 'Admin account is already configured.' });
    }
    const schema = z.object({
      name: z.string().trim().min(2).max(80).default('Store Owner'),
      email: z.string().trim().email('Please enter a valid email address.').max(120),
      password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup fields.' });
    }
    try {
      const { hash, salt } = hashPassword(parsed.data.password);
      const info = db
        .prepare("INSERT INTO admin_users (email, name, role, password_hash, salt, last_login_at) VALUES (?, ?, 'owner', ?, ?, datetime('now'))")
        .run(parsed.data.email.toLowerCase(), parsed.data.name, hash, salt);
      const adminId = Number(info.lastInsertRowid);
      const { token, expiresAt } = createAdminSession(adminId);
      res.status(201).json({
        token,
        expiresAt,
        admin: { id: adminId, email: parsed.data.email.toLowerCase(), name: parsed.data.name, role: 'owner' },
      });
    } catch (err) {
      console.error('auth setup error:', err);
      res.status(500).json({ error: 'Could not complete admin setup.' });
    }
  });

  app.post('/api/auth/login', rateLimit('auth_login', 15, 15 * 60_000), (req, res) => {
    const schema = z.object({
      email: z.string().trim().max(120).optional().default(''),
      password: z.string().min(1, 'Password is required.').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    }

    const envPw = getEnvAdminPassword();
    // Env ADMIN_PASSWORD always overrides fallback claimed hash
    if (envPw) {
      const envBuf = Buffer.from(envPw);
      const inBuf = Buffer.from(parsed.data.password);
      const match = envBuf.length === inBuf.length && crypto.timingSafeEqual(envBuf, inBuf);
      if (!match) {
        return res.status(401).json({ error: 'Invalid admin password.' });
      }
      // Ensure an owner row exists for session FK
      let owner = db.prepare("SELECT * FROM admin_users WHERE role = 'owner' ORDER BY id ASC LIMIT 1").get() as any;
      if (!owner) {
        const { hash, salt } = hashPassword(crypto.randomBytes(24).toString('hex'));
        const info = db
          .prepare("INSERT INTO admin_users (email, name, role, password_hash, salt, last_login_at) VALUES (?, 'Store Owner', 'owner', ?, ?, datetime('now'))")
          .run(parsed.data.email?.toLowerCase() || 'admin@nibbo.ae', hash, salt);
        owner = { id: Number(info.lastInsertRowid), email: parsed.data.email?.toLowerCase() || 'admin@nibbo.ae', name: 'Store Owner', role: 'owner' };
      } else {
        db.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").run(owner.id);
      }
      const { token, expiresAt } = createAdminSession(owner.id);
      return res.json({
        token,
        expiresAt,
        admin: { id: owner.id, email: owner.email, name: owner.name, role: owner.role },
      });
    }

    // DB scrypt verification
    const email = parsed.data.email.trim().toLowerCase();
    const user = email
      ? (db.prepare('SELECT * FROM admin_users WHERE LOWER(email) = ?').get(email) as any)
      : (db.prepare("SELECT * FROM admin_users WHERE role = 'owner' ORDER BY id ASC LIMIT 1").get() as any);

    if (!user || !verifyPassword(parsed.data.password, user.password_hash, user.salt)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    db.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
    const { token, expiresAt } = createAdminSession(user.id);
    res.json({
      token,
      expiresAt,
      admin: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    const admin = verifyBearerAdmin(req);
    if (admin && req.sessionToken) {
      db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(sha256(req.sessionToken));
    }
    res.json({ ok: true });
  });

  /* ============================
     PROTECTED ADMIN API ROUTES
     ============================ */

  const adminRouter = express.Router();
  adminRouter.use(requireAdmin);

  // Password change
  adminRouter.post('/change-password', (req: AuthedRequest, res) => {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
    const row = db.prepare('SELECT * FROM admin_users WHERE id = ?').get(req.admin!.id) as any;
    if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash, row.salt)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const { hash, salt } = hashPassword(parsed.data.newPassword);
    db.prepare('UPDATE admin_users SET password_hash = ?, salt = ? WHERE id = ?').run(hash, salt, req.admin!.id);
    res.json({ ok: true });
  });

  // Safe image upload (base64 data URL from admin UI, magic byte verified)
  adminRouter.post('/upload', (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) {
      return res.status(400).json({ error: 'Only PNG, JPG, WebP, or GIF images are allowed.' });
    }
    const extMap: Record<string, string> = { png: 'png', jpeg: 'jpg', jpg: 'jpg', webp: 'webp', gif: 'gif' };
    const ext = extMap[m[1]] || 'png';
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image must be 5 MB or smaller.' });
    }
    const filename = `${crypto.randomUUID()}.${ext}`;
    const target = path.resolve(uploadsDir, filename);
    if (!target.startsWith(uploadsDir + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload path.' });
    }
    fs.writeFileSync(target, buf);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  // Overview & Analytics
  adminRouter.get('/analytics', (req, res) => {
    const range = typeof req.query.range === 'string' ? req.query.range : '30d';
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' ? req.query.to : undefined;
    res.json({ analytics: getAnalytics(range, from, to) });
  });

  // Live Visitors snapshot & SSE stream
  adminRouter.get('/visitors', (_req, res) => {
    res.json({ visitors: getLiveVisitorsSnapshot() });
  });

  adminRouter.get('/visitors/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    sseClients.add(res);
    const initial = getLiveVisitorsSnapshot();
    res.write(`event: visitors\ndata: ${JSON.stringify(initial)}\n\n`);
    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  // Orders
  adminRouter.get('/orders/export/csv', (req, res) => {
    const orders = listOrders({
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      includeArchived: req.query.archived === '1',
    });
    const csvEsc = (v: unknown) => {
      const s = String(v ?? '');
      // Guard against spreadsheet formula injection
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ['Order Number', 'Date', 'Status', 'Customer Name', 'Phone', 'Delivery Address', 'Items', 'Subtotal AED', 'Discount AED', 'Shipping AED', 'Total AED', 'Coupon', 'Payment'];
    const lines = [header.join(',')];
    for (const o of orders) {
      const itemSummary = o.items.map((it) => `${it.quantity}x ${it.productTitle}`).join(' | ');
      lines.push(
        [
          o.orderNumber,
          o.createdAt,
          o.status,
          o.customerName,
          o.customerPhone,
          o.deliveryAddress,
          itemSummary,
          (o.subtotalFils / 100).toFixed(2),
          (o.discountFils / 100).toFixed(2),
          (o.shippingFils / 100).toFixed(2),
          (o.totalFils / 100).toFixed(2),
          o.couponCode || '',
          o.paymentMethod,
        ]
          .map(csvEsc)
          .join(','),
      );
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nibbo-uae-orders.csv"');
    res.send(lines.join('\n'));
  });

  adminRouter.get('/orders', (req, res) => {
    const orders = listOrders({
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.q === 'string' ? req.query.q : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      includeArchived: req.query.archived === '1',
    });
    res.json({ orders });
  });

  adminRouter.get('/orders/:id', (req, res) => {
    const order = getOrderById(Number(req.params.id));
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order });
  });

  adminRouter.patch('/orders/:id/status', (req: AuthedRequest, res) => {
    const schema = z.object({
      status: z.enum(ORDER_STATUSES as [string, ...string[]]),
      note: z.string().trim().max(300).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid status.' });
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT status, customer_phone FROM orders WHERE id = ?').get(id) as
      | { status: string; customer_phone: string }
      | undefined;
    if (!existing) return res.status(404).json({ error: 'Order not found.' });
    db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(parsed.data.status, id);
    db.prepare(
      'INSERT INTO order_status_history (order_id, from_status, to_status, note, changed_by) VALUES (?, ?, ?, ?, ?)',
    ).run(id, existing.status, parsed.data.status, parsed.data.note, req.admin?.name || 'Admin');
    recomputeCustomerTotals(existing.customer_phone);
    res.json({ order: getOrderById(id) });
  });

  adminRouter.patch('/orders/:id/notes', (req, res) => {
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 2000) : '';
    const id = Number(req.params.id);
    const info = db.prepare("UPDATE orders SET notes = ?, updated_at = datetime('now') WHERE id = ?").run(notes, id);
    if (!info.changes) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order: getOrderById(id) });
  });

  adminRouter.patch('/orders/:id/archive', (req, res) => {
    const archived = req.body?.archived ? 1 : 0;
    const id = Number(req.params.id);
    const info = db.prepare("UPDATE orders SET is_archived = ?, updated_at = datetime('now') WHERE id = ?").run(archived, id);
    if (!info.changes) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order: getOrderById(id) });
  });

  adminRouter.delete('/orders/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT customer_phone FROM orders WHERE id = ?').get(id) as { customer_phone: string } | undefined;
    if (!existing) return res.status(404).json({ error: 'Order not found.' });
    db.prepare('DELETE FROM orders WHERE id = ?').run(id);
    recomputeCustomerTotals(existing.customer_phone);
    res.json({ ok: true });
  });

  // Products CRUD
  adminRouter.get('/products', (_req, res) => {
    res.json({ products: mapProducts({ activeOnly: false }) });
  });

  adminRouter.post('/products', (req, res) => {
    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data.' });
    }
    const p = parsed.data;
    try {
      let pid = 0;
      db.exec('BEGIN IMMEDIATE');
      try {
        const slug = uniqueSlug('products', p.title);
        const info = db
          .prepare(`
            INSERT INTO products (
              title, slug, sku, short_desc, description, ingredients, allergens_has, allergens_may,
              category_id, regular_price_fils, sale_price_fils, stock_qty, track_inventory, status,
              is_featured, show_in_hero, hero_sort_order, tags_json, coat, stage_color, protein_label, seo_title, seo_description, foil_index
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            p.title,
            slug,
            p.sku,
            p.shortDesc,
            p.description,
            p.ingredients,
            p.allergensHas,
            p.allergensMay,
            p.categoryId ?? null,
            p.regularPriceFils,
            p.salePriceFils ?? null,
            p.stockQty,
            p.trackInventory ? 1 : 0,
            p.status,
            p.isFeatured ? 1 : 0,
            p.showInHero ? 1 : 0,
            p.heroSortOrder ?? 0,
            JSON.stringify(p.tags),
            p.coat,
            p.stageColor,
            p.proteinLabel,
            p.seoTitle || p.title,
            p.seoDescription || p.shortDesc,
            p.foilIndex ?? null,
          );
        pid = Number(info.lastInsertRowid);

        const insImg = db.prepare('INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
        p.images.forEach((im, idx) => {
          insImg.run(pid, im.url, im.altText || p.title, idx === 0 || im.isPrimary ? 1 : 0, idx);
        });

        const insVar = db.prepare('INSERT INTO product_variants (product_id, name, sku, price_fils, stock_qty, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)');
        p.variants.forEach((v, idx) => {
          insVar.run(pid, v.name, v.sku, v.priceFils, v.stockQty, v.isActive ? 1 : 0, idx);
        });

        if (p.bundles && p.bundles.length > 0) {
          const insB = db.prepare('INSERT INTO bundle_offers (product_id, label, quantity, total_price_fils, badge_text, is_popular, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
          p.bundles.forEach((b, idx) => {
            insB.run(pid, b.label, b.quantity, b.totalPriceFils, b.badgeText, b.isPopular ? 1 : 0, b.isActive ? 1 : 0, idx);
          });
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      res.status(201).json({ product: getProductById(pid) });
    } catch (err) {
      console.error('create product error:', err);
      res.status(500).json({ error: 'Could not create product.' });
    }
  });

  adminRouter.put('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!db.prepare('SELECT id FROM products WHERE id = ?').get(id)) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const parsed = productPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data.' });
    }
    const p = parsed.data;
    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        const slug = uniqueSlug('products', p.title, id);
        db.prepare(`
          UPDATE products SET
            title = ?, slug = ?, sku = ?, short_desc = ?, description = ?, ingredients = ?, allergens_has = ?, allergens_may = ?,
            category_id = ?, regular_price_fils = ?, sale_price_fils = ?, stock_qty = ?, track_inventory = ?, status = ?,
            is_featured = ?, show_in_hero = ?, hero_sort_order = ?, tags_json = ?, coat = ?, stage_color = ?, protein_label = ?, seo_title = ?, seo_description = ?,
            foil_index = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(
          p.title,
          slug,
          p.sku,
          p.shortDesc,
          p.description,
          p.ingredients,
          p.allergensHas,
          p.allergensMay,
          p.categoryId ?? null,
          p.regularPriceFils,
          p.salePriceFils ?? null,
          p.stockQty,
          p.trackInventory ? 1 : 0,
          p.status,
          p.isFeatured ? 1 : 0,
          p.showInHero ? 1 : 0,
          p.heroSortOrder ?? 0,
          JSON.stringify(p.tags),
          p.coat,
          p.stageColor,
          p.proteinLabel,
          p.seoTitle || p.title,
          p.seoDescription || p.shortDesc,
          p.foilIndex ?? null,
          id,
        );

        db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
        const insImg = db.prepare('INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
        p.images.forEach((im, idx) => {
          insImg.run(id, im.url, im.altText || p.title, idx === 0 || im.isPrimary ? 1 : 0, idx);
        });

        db.prepare('DELETE FROM product_variants WHERE product_id = ?').run(id);
        const insVar = db.prepare('INSERT INTO product_variants (product_id, name, sku, price_fils, stock_qty, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)');
        p.variants.forEach((v, idx) => {
          insVar.run(id, v.name, v.sku, v.priceFils, v.stockQty, v.isActive ? 1 : 0, idx);
        });

        if (p.bundles !== undefined) {
          db.prepare('DELETE FROM bundle_offers WHERE product_id = ?').run(id);
          const insB = db.prepare('INSERT INTO bundle_offers (product_id, label, quantity, total_price_fils, badge_text, is_popular, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
          p.bundles.forEach((b, idx) => {
            insB.run(id, b.label, b.quantity, b.totalPriceFils, b.badgeText, b.isPopular ? 1 : 0, b.isActive ? 1 : 0, idx);
          });
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      res.json({ product: getProductById(id) });
    } catch (err) {
      console.error('update product error:', err);
      res.status(500).json({ error: 'Could not update product.' });
    }
  });

  adminRouter.delete('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (!info.changes) return res.status(404).json({ error: 'Product not found.' });
    res.json({ ok: true });
  });

  // Strict Hero Banner Products control (only selected products show in top hero banner; supports 0..50 products)
  const heroProductsSchema = z.object({
    productIds: z.array(z.number().int().positive()).max(50),
  });
  adminRouter.put('/hero-products', (req, res) => {
    const parsed = heroProductsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid hero product list.' });
    }
    const uniqueIds = Array.from(new Set(parsed.data.productIds));
    try {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE products SET show_in_hero = 0, hero_sort_order = 0').run();
        const upd = db.prepare(
          "UPDATE products SET show_in_hero = 1, hero_sort_order = ?, updated_at = datetime('now') WHERE id = ?",
        );
        uniqueIds.forEach((pid, idx) => upd.run(idx, pid));
        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }
      res.json({ heroProducts: mapHeroProducts(), products: mapProducts({ activeOnly: false }) });
    } catch (err) {
      console.error('hero-products update error:', err);
      res.status(500).json({ error: 'Could not save hero banner products.' });
    }
  });

  // Bundles CRUD
  adminRouter.get('/bundles', (_req, res) => {
    const products = mapProducts({ activeOnly: false });
    const bundles = products.flatMap((p) =>
      p.bundles.map((b) => ({
        ...b,
        productTitle: p.title,
        productRegularPriceFils: p.effectivePriceFils,
      })),
    );
    res.json({ bundles, products });
  });

  adminRouter.post('/bundles', (req, res) => {
    const parsed = bundleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bundle.' });
    const b = parsed.data;
    if (!db.prepare('SELECT id FROM products WHERE id = ?').get(b.productId)) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    const info = db
      .prepare('INSERT INTO bundle_offers (product_id, label, quantity, total_price_fils, badge_text, is_popular, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(b.productId, b.label, b.quantity, b.totalPriceFils, b.badgeText, b.isPopular ? 1 : 0, b.isActive ? 1 : 0, b.sortOrder);
    res.status(201).json({ id: Number(info.lastInsertRowid), product: getProductById(b.productId) });
  });

  adminRouter.put('/bundles/:id', (req, res) => {
    const id = Number(req.params.id);
    const parsed = bundleSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bundle.' });
    const b = parsed.data;
    const info = db
      .prepare('UPDATE bundle_offers SET product_id = ?, label = ?, quantity = ?, total_price_fils = ?, badge_text = ?, is_popular = ?, is_active = ?, sort_order = ? WHERE id = ?')
      .run(b.productId, b.label, b.quantity, b.totalPriceFils, b.badgeText, b.isPopular ? 1 : 0, b.isActive ? 1 : 0, b.sortOrder, id);
    if (!info.changes) return res.status(404).json({ error: 'Bundle not found.' });
    res.json({ ok: true, product: getProductById(b.productId) });
  });

  adminRouter.delete('/bundles/:id', (req, res) => {
    const info = db.prepare('DELETE FROM bundle_offers WHERE id = ?').run(Number(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Bundle not found.' });
    res.json({ ok: true });
  });

  // Custom Deal Sections CRUD (strict server-side slot_limit enforcement)
  adminRouter.get('/deals', (_req, res) => {
    res.json({ dealSections: mapDealSections(false) });
  });

  adminRouter.post('/deals', (req, res) => {
    const parsed = dealSectionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid deal section.' });
    }
    const d = parsed.data;
    const info = db
      .prepare('INSERT INTO deal_sections (title, subtitle, slot_limit, sort_order, is_active) VALUES (?, ?, ?, ?, ?)')
      .run(d.title, d.subtitle, d.slotLimit, d.sortOrder, d.isActive ? 1 : 0);
    res.status(201).json({ id: Number(info.lastInsertRowid), dealSections: mapDealSections(false) });
  });

  adminRouter.put('/deals/:id', (req, res) => {
    const id = Number(req.params.id);
    const parsed = dealSectionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid deal section.' });
    }
    const d = parsed.data;
    const currentCountRow = db
      .prepare('SELECT COUNT(*) AS c FROM deal_section_items WHERE section_id = ?')
      .get(id) as { c: number };
    if (d.slotLimit < Number(currentCountRow.c)) {
      return res.status(400).json({
        error: `This deal section currently holds ${currentCountRow.c} products. Remove products before lowering the slot limit to ${d.slotLimit}.`,
      });
    }
    const info = db
      .prepare("UPDATE deal_sections SET title = ?, subtitle = ?, slot_limit = ?, sort_order = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?")
      .run(d.title, d.subtitle, d.slotLimit, d.sortOrder, d.isActive ? 1 : 0, id);
    if (!info.changes) return res.status(404).json({ error: 'Deal section not found.' });
    res.json({ dealSections: mapDealSections(false) });
  });

  adminRouter.delete('/deals/:id', (req, res) => {
    const info = db.prepare('DELETE FROM deal_sections WHERE id = ?').run(Number(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Deal section not found.' });
    res.json({ ok: true, dealSections: mapDealSections(false) });
  });

  adminRouter.post('/deals/:id/items', (req, res) => {
    const sectionId = Number(req.params.id);
    const sec = db.prepare('SELECT id, slot_limit FROM deal_sections WHERE id = ?').get(sectionId) as
      | { id: number; slot_limit: number }
      | undefined;
    if (!sec) return res.status(404).json({ error: 'Deal section not found.' });

    const parsed = dealSectionItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid deal item.' });
    }
    const item = parsed.data;
    const prodExists = db.prepare('SELECT id FROM products WHERE id = ?').get(item.productId);
    if (!prodExists) return res.status(404).json({ error: 'Selected product was not found.' });

    const existingRows = db
      .prepare('SELECT slot_index, product_id FROM deal_section_items WHERE section_id = ?')
      .all(sectionId) as Array<{ slot_index: number; product_id: number }>;

    if (existingRows.some((r) => r.product_id === item.productId)) {
      return res.status(409).json({ error: 'This product is already added to this deal section.' });
    }
    if (existingRows.length >= sec.slot_limit) {
      return res.status(400).json({
        error: `Slot limit reached (${sec.slot_limit}/${sec.slot_limit}). Remove a product or increase the slot limit to add more.`,
      });
    }

    const usedSlots = new Set(existingRows.map((r) => Number(r.slot_index)));
    let targetSlot = item.slotIndex;
    if (targetSlot !== undefined) {
      if (targetSlot < 1 || targetSlot > sec.slot_limit) {
        return res.status(400).json({ error: `Slot number must be between 1 and ${sec.slot_limit}.` });
      }
      if (usedSlots.has(targetSlot)) {
        return res.status(409).json({ error: `Slot #${targetSlot} is already occupied.` });
      }
    } else {
      targetSlot = 1;
      while (usedSlots.has(targetSlot) && targetSlot <= sec.slot_limit) targetSlot += 1;
    }

    db.prepare(
      'INSERT INTO deal_section_items (section_id, product_id, slot_index, deal_price_fils, badge_text) VALUES (?, ?, ?, ?, ?)',
    ).run(sectionId, item.productId, targetSlot, item.dealPriceFils ?? null, item.badgeText || '');
    db.prepare("UPDATE deal_sections SET updated_at = datetime('now') WHERE id = ?").run(sectionId);
    res.status(201).json({ dealSections: mapDealSections(false) });
  });

  adminRouter.put('/deals/:id/items/:itemId', (req, res) => {
    const sectionId = Number(req.params.id);
    const itemId = Number(req.params.itemId);
    const sec = db.prepare('SELECT id, slot_limit FROM deal_sections WHERE id = ?').get(sectionId) as
      | { id: number; slot_limit: number }
      | undefined;
    if (!sec) return res.status(404).json({ error: 'Deal section not found.' });

    const schema = z.object({
      dealPriceFils: z.number().int().min(0).max(50_000_000).nullable().optional(),
      badgeText: z.string().trim().max(40).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid deal item update.' });
    }
    const info = db
      .prepare('UPDATE deal_section_items SET deal_price_fils = ?, badge_text = ? WHERE id = ? AND section_id = ?')
      .run(parsed.data.dealPriceFils ?? null, parsed.data.badgeText || '', itemId, sectionId);
    if (!info.changes) return res.status(404).json({ error: 'Deal item not found.' });
    res.json({ dealSections: mapDealSections(false) });
  });

  adminRouter.delete('/deals/:id/items/:itemId', (req, res) => {
    const sectionId = Number(req.params.id);
    const itemId = Number(req.params.itemId);
    const info = db.prepare('DELETE FROM deal_section_items WHERE id = ? AND section_id = ?').run(itemId, sectionId);
    if (!info.changes) return res.status(404).json({ error: 'Deal item not found.' });
    db.prepare("UPDATE deal_sections SET updated_at = datetime('now') WHERE id = ?").run(sectionId);
    res.json({ ok: true, dealSections: mapDealSections(false) });
  });

  // Categories / Collections CRUD
  adminRouter.get('/categories', (_req, res) => {
    res.json({ categories: mapCategories(false) });
  });

  adminRouter.post('/categories', (req, res) => {
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid collection.' });
    const c = parsed.data;
    const slug = uniqueSlug('categories', c.name);
    const info = db
      .prepare('INSERT INTO categories (name, slug, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?)')
      .run(c.name, slug, c.description, c.imageUrl, c.sortOrder, c.isActive ? 1 : 0);
    res.status(201).json({ id: Number(info.lastInsertRowid), categories: mapCategories(false) });
  });

  adminRouter.put('/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const parsed = categorySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid collection.' });
    const c = parsed.data;
    const slug = uniqueSlug('categories', c.name, id);
    const info = db
      .prepare('UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?')
      .run(c.name, slug, c.description, c.imageUrl, c.sortOrder, c.isActive ? 1 : 0, id);
    if (!info.changes) return res.status(404).json({ error: 'Collection not found.' });
    res.json({ categories: mapCategories(false) });
  });

  adminRouter.delete('/categories/:id', (req, res) => {
    const info = db.prepare('DELETE FROM categories WHERE id = ?').run(Number(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Collection not found.' });
    res.json({ ok: true, categories: mapCategories(false) });
  });

  // Discounts / Coupons CRUD
  adminRouter.get('/discounts', (_req, res) => {
    res.json({ discounts: mapDiscounts() });
  });

  adminRouter.post('/discounts', (req, res) => {
    const parsed = discountSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid discount.' });
    const d = parsed.data;
    if (d.type === 'percent' && d.value > 100) {
      return res.status(400).json({ error: 'Percentage discount cannot exceed 100%.' });
    }
    try {
      db.prepare(`
        INSERT INTO discount_codes (code, type, value, min_order_fils, max_discount_fils, expires_at, usage_limit, scope, scope_ids_json, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        d.code,
        d.type,
        d.value,
        d.minOrderFils,
        d.maxDiscountFils ?? null,
        d.expiresAt || null,
        d.usageLimit ?? null,
        d.scope,
        JSON.stringify(d.scopeIds),
        d.isActive ? 1 : 0,
      );
      res.status(201).json({ discounts: mapDiscounts() });
    } catch {
      res.status(409).json({ error: `Discount code "${d.code}" already exists.` });
    }
  });

  adminRouter.put('/discounts/:id', (req, res) => {
    const id = Number(req.params.id);
    const parsed = discountSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid discount.' });
    const d = parsed.data;
    if (d.type === 'percent' && d.value > 100) {
      return res.status(400).json({ error: 'Percentage discount cannot exceed 100%.' });
    }
    try {
      const info = db
        .prepare(`
          UPDATE discount_codes SET
            code = ?, type = ?, value = ?, min_order_fils = ?, max_discount_fils = ?,
            expires_at = ?, usage_limit = ?, scope = ?, scope_ids_json = ?, is_active = ?
          WHERE id = ?
        `)
        .run(
          d.code,
          d.type,
          d.value,
          d.minOrderFils,
          d.maxDiscountFils ?? null,
          d.expiresAt || null,
          d.usageLimit ?? null,
          d.scope,
          JSON.stringify(d.scopeIds),
          d.isActive ? 1 : 0,
          id,
        );
      if (!info.changes) return res.status(404).json({ error: 'Discount not found.' });
      res.json({ discounts: mapDiscounts() });
    } catch {
      res.status(409).json({ error: `Discount code "${d.code}" already exists.` });
    }
  });

  adminRouter.delete('/discounts/:id', (req, res) => {
    const info = db.prepare('DELETE FROM discount_codes WHERE id = ?').run(Number(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Discount not found.' });
    res.json({ ok: true, discounts: mapDiscounts() });
  });

  // Customers
  adminRouter.get('/customers', (req, res) => {
    const search = typeof req.query.q === 'string' ? req.query.q : undefined;
    res.json({ customers: listCustomers(search) });
  });

  adminRouter.get('/customers/:id', (req, res) => {
    const id = Number(req.params.id);
    const cust = db.prepare('SELECT * FROM customers WHERE id = ?').get(id) as any;
    if (!cust) return res.status(404).json({ error: 'Customer not found.' });
    const orders = listOrders({ search: cust.phone, includeArchived: true }).filter((o) => o.customerPhone === cust.phone);
    res.json({
      customer: {
        id: cust.id,
        fullName: cust.full_name,
        phone: cust.phone,
        address: cust.address,
        totalOrders: cust.total_orders,
        totalSpentFils: cust.total_spent_fils,
        firstOrderAt: cust.first_order_at,
        lastOrderAt: cust.last_order_at,
        isReturning: Number(cust.total_orders) > 1,
        orders,
      },
    });
  });

  // Banners CRUD
  adminRouter.get('/banners', (_req, res) => {
    res.json({ banners: mapBanners(false) });
  });

  adminRouter.post('/banners', (req, res) => {
    const parsed = bannerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid banner.' });
    const b = parsed.data;
    db.prepare(
      'INSERT INTO homepage_banners (title, subtitle, image_url, cta_label, cta_link, badge_text, bg_color, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).run(b.title, b.subtitle, b.imageUrl, b.ctaLabel, b.ctaLink, b.badgeText, b.bgColor, b.isActive ? 1 : 0, b.sortOrder);
    res.status(201).json({ banners: mapBanners(false) });
  });

  adminRouter.put('/banners/:id', (req, res) => {
    const id = Number(req.params.id);
    const parsed = bannerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid banner.' });
    const b = parsed.data;
    const info = db
      .prepare(
        'UPDATE homepage_banners SET title = ?, subtitle = ?, image_url = ?, cta_label = ?, cta_link = ?, badge_text = ?, bg_color = ?, is_active = ?, sort_order = ? WHERE id = ?',
      )
      .run(b.title, b.subtitle, b.imageUrl, b.ctaLabel, b.ctaLink, b.badgeText, b.bgColor, b.isActive ? 1 : 0, b.sortOrder, id);
    if (!info.changes) return res.status(404).json({ error: 'Banner not found.' });
    res.json({ banners: mapBanners(false) });
  });

  adminRouter.delete('/banners/:id', (req, res) => {
    const info = db.prepare('DELETE FROM homepage_banners WHERE id = ?').run(Number(req.params.id));
    if (!info.changes) return res.status(404).json({ error: 'Banner not found.' });
    res.json({ ok: true, banners: mapBanners(false) });
  });

  // Store Settings
  adminRouter.get('/settings', (_req, res) => {
    res.json({ settings: getStoreSettings(), banners: mapBanners(false) });
  });

  adminRouter.put('/settings', (req, res) => {
    const current = getStoreSettings();
    const body = req.body || {};
    const nextLogo = typeof body.logoUrl === 'string' && isSafeUrl(body.logoUrl) ? body.logoUrl.trim() : current.logoUrl;
    const updated = saveStoreSettings({
      ...current,
      storeName: typeof body.storeName === 'string' ? body.storeName.trim().slice(0, 80) || current.storeName : current.storeName,
      websiteTitle: typeof body.websiteTitle === 'string' ? body.websiteTitle.trim().slice(0, 120) : current.websiteTitle,
      logoUrl: nextLogo,
      announcementEnabled: typeof body.announcementEnabled === 'boolean' ? body.announcementEnabled : current.announcementEnabled,
      announcementText: typeof body.announcementText === 'string' ? body.announcementText.trim().slice(0, 260) : current.announcementText,
      contactEmail: typeof body.contactEmail === 'string' ? body.contactEmail.trim().slice(0, 120) : current.contactEmail,
      contactPhone: typeof body.contactPhone === 'string' ? body.contactPhone.trim().slice(0, 40) : current.contactPhone,
      contactAddress: typeof body.contactAddress === 'string' ? body.contactAddress.trim().slice(0, 260) : current.contactAddress,
      footerAbout: typeof body.footerAbout === 'string' ? body.footerAbout.trim().slice(0, 500) : current.footerAbout,
      footerCopyright: typeof body.footerCopyright === 'string' ? body.footerCopyright.trim().slice(0, 160) : current.footerCopyright,
      shippingFeeFils: typeof body.shippingFeeFils === 'number' && Number.isFinite(body.shippingFeeFils) ? Math.max(0, Math.round(body.shippingFeeFils)) : current.shippingFeeFils,
      freeDeliveryLabel: typeof body.freeDeliveryLabel === 'string' ? body.freeDeliveryLabel.trim().slice(0, 80) : current.freeDeliveryLabel,
      codBadgeText: typeof body.codBadgeText === 'string' ? body.codBadgeText.trim().slice(0, 80) : current.codBadgeText,
      sections: Array.isArray(body.sections) ? body.sections : current.sections,
      whatsapp: {
        enabled: typeof body.whatsapp?.enabled === 'boolean' ? body.whatsapp.enabled : current.whatsapp.enabled,
        phone: typeof body.whatsapp?.phone === 'string' ? body.whatsapp.phone.replace(/[^\d]/g, '').slice(0, 20) : current.whatsapp.phone,
        defaultMessage: typeof body.whatsapp?.defaultMessage === 'string' ? body.whatsapp.defaultMessage.trim().slice(0, 300) : current.whatsapp.defaultMessage,
        position: body.whatsapp?.position === 'bottom-left' ? 'bottom-left' : 'bottom-right',
      },
      pixels: current.pixels,
    });
    res.json({ settings: updated });
  });

  // Dedicated Marketing Pixels & Tracking route (extracts & validates ONLY safe alphanumeric IDs)
  const pixelEntrySchema = z.object({
    enabled: z.boolean().default(false),
    rawCode: z.string().max(15000).default(''),
  });
  const customPixelEntrySchema = z.object({
    id: z.string().trim().min(1).max(64).optional(),
    name: z.string().trim().min(1).max(80),
    platform: z.enum(['meta', 'tiktok', 'google', 'gtm', 'snapchat', 'pinterest']),
    rawCode: z.string().max(15000),
    enabled: z.boolean().default(true),
  });
  const pixelsPayloadSchema = z.object({
    meta: pixelEntrySchema.optional(),
    tiktok: pixelEntrySchema.optional(),
    google: pixelEntrySchema.optional(),
    gtm: pixelEntrySchema.optional(),
    snapchat: pixelEntrySchema.optional(),
    pinterest: pixelEntrySchema.optional(),
    custom: z.array(customPixelEntrySchema).max(15).optional(),
  });

  adminRouter.put('/pixels', (req, res) => {
    const parsed = pixelsPayloadSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid pixel settings.' });
    }
    const current = getStoreSettings();
    const nextPixels = {
      meta: { ...current.pixels.meta },
      tiktok: { ...current.pixels.tiktok },
      google: { ...current.pixels.google },
      gtm: { ...current.pixels.gtm },
      snapchat: { ...current.pixels.snapchat },
      pinterest: { ...current.pixels.pinterest },
      custom: [...current.pixels.custom],
    };

    const platforms: PixelPlatform[] = ['meta', 'tiktok', 'google', 'gtm', 'snapchat', 'pinterest'];
    for (const p of platforms) {
      const incoming = parsed.data[p];
      if (!incoming) continue;
      const trimmed = incoming.rawCode.trim();
      if (!trimmed) {
        nextPixels[p] = { enabled: false, pixelId: '' };
        continue;
      }
      const extracted = extractPixelId(p, trimmed);
      if (!extracted.valid || !extracted.id) {
        return res.status(400).json({ error: extracted.error || `Invalid ${p} pixel code or ID.` });
      }
      nextPixels[p] = {
        enabled: Boolean(incoming.enabled),
        pixelId: extracted.id,
      };
    }

    if (parsed.data.custom) {
      const sanitizedCustom: typeof current.pixels.custom = [];
      for (const item of parsed.data.custom) {
        const extracted = extractPixelId(item.platform, item.rawCode);
        if (!extracted.valid || !extracted.id) {
          return res.status(400).json({
            error: `${item.name}: ${extracted.error || 'Invalid pixel code or ID.'}`,
          });
        }
        sanitizedCustom.push({
          id: item.id || crypto.randomUUID(),
          name: item.name.trim().slice(0, 80),
          platform: item.platform,
          pixelId: extracted.id,
          enabled: Boolean(item.enabled),
        });
      }
      nextPixels.custom = sanitizedCustom;
    }

    const updated = saveStoreSettings({
      ...current,
      pixels: nextPixels,
    });
    res.json({ settings: updated, pixels: updated.pixels });
  });

  app.use('/api/admin', adminRouter);

  // Unknown API route returns JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Mount Vite middleware in development, or static dist in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MART DUBAI.SHOP E-Commerce server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
