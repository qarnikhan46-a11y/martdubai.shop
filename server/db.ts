import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { StoreSettings } from '../src/shared/types.ts';

const dbPath = process.env.SQLITE_DB_PATH
  ? path.resolve(process.env.SQLITE_DB_PATH)
  : path.resolve(process.cwd(), 'data', 'store.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

// Enable foreign keys and WAL mode for durability & concurrency
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'MART DUBAI.SHOP',
  websiteTitle: 'MART DUBAI.SHOP — UAE Online Store | Free COD & Delivery',
  logoUrl: '',
  announcementEnabled: true,
  announcementText: 'FREE Cash on Delivery across all 7 UAE Emirates • FREE Delivery (AED 0) • Bundle & Deal Savings',
  contactEmail: 'Martdubaishop@gmail.com',
  contactPhone: '',
  contactAddress: 'Al Quoz Industrial Area 3, Dubai, United Arab Emirates',
  footerAbout: 'Shop quality everyday essentials, snacks, and exclusive multi-buy bundles delivered across Dubai, Abu Dhabi, Sharjah, and all 7 UAE Emirates with FREE Cash on Delivery.',
  footerCopyright: '© 2026 MART DUBAI.SHOP. All rights reserved.',
  currency: 'AED',
  currencyLabel: 'AED',
  shippingFeeFils: 0,
  freeDeliveryLabel: 'FREE Delivery across UAE',
  codBadgeText: 'FREE Cash on Delivery',
  sections: [
    { id: 'hero_slider', label: 'Hero Product Showcase', enabled: true, order: 1 },
    { id: 'trust_strip', label: 'FREE COD & Delivery Strip', enabled: true, order: 2 },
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
    phone: '971500000000',
    defaultMessage: 'Hi MART DUBAI.SHOP, I would like to ask about your deals, bundles, and FREE Cash on Delivery.',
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
};

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT NOT NULL DEFAULT '',
      short_desc TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      ingredients TEXT NOT NULL DEFAULT '',
      allergens_has TEXT NOT NULL DEFAULT '',
      allergens_may TEXT NOT NULL DEFAULT '',
      category_id INTEGER,
      regular_price_fils INTEGER NOT NULL,
      sale_price_fils INTEGER,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      track_inventory INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'archived')),
      is_featured INTEGER NOT NULL DEFAULT 0,
      show_in_hero INTEGER NOT NULL DEFAULT 0,
      hero_sort_order INTEGER NOT NULL DEFAULT 0,
      tags_json TEXT NOT NULL DEFAULT '[]',
      coat TEXT NOT NULL DEFAULT '',
      stage_color TEXT NOT NULL DEFAULT '#f7bdcb',
      protein_label TEXT NOT NULL DEFAULT '20g protein',
      seo_title TEXT NOT NULL DEFAULT '',
      seo_description TEXT NOT NULL DEFAULT '',
      foil_index INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      alt_text TEXT NOT NULL DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      sku TEXT NOT NULL DEFAULT '',
      price_fils INTEGER NOT NULL,
      stock_qty INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bundle_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      total_price_fils INTEGER NOT NULL,
      badge_text TEXT NOT NULL DEFAULT '',
      is_popular INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS discount_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK (type IN ('percent', 'fixed')),
      value INTEGER NOT NULL,
      min_order_fils INTEGER NOT NULL DEFAULT 0,
      max_discount_fils INTEGER,
      expires_at TEXT,
      usage_limit INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      scope TEXT NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'products', 'categories')),
      scope_ids_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      address TEXT NOT NULL,
      total_orders INTEGER NOT NULL DEFAULT 0,
      total_spent_fils INTEGER NOT NULL DEFAULT 0,
      first_order_at TEXT,
      last_order_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      idempotency_key TEXT UNIQUE,
      customer_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled', 'Failed')),
      subtotal_fils INTEGER NOT NULL,
      discount_fils INTEGER NOT NULL DEFAULT 0,
      shipping_fils INTEGER NOT NULL DEFAULT 0,
      total_fils INTEGER NOT NULL,
      coupon_code TEXT,
      payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery (FREE)',
      notes TEXT NOT NULL DEFAULT '',
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      product_title TEXT NOT NULL,
      product_image TEXT NOT NULL DEFAULT '',
      variant_id INTEGER,
      variant_name TEXT,
      bundle_id INTEGER,
      bundle_label TEXT,
      quantity INTEGER NOT NULL,
      unit_price_fils INTEGER NOT NULL,
      line_total_fils INTEGER NOT NULL,
      regular_unit_price_fils INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      changed_by TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS homepage_banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT 'Shop Now',
      cta_link TEXT NOT NULL DEFAULT '#collections',
      badge_text TEXT NOT NULL DEFAULT '',
      bg_color TEXT NOT NULL DEFAULT '#f4b6c2',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS visitor_sessions (
      session_id TEXT PRIMARY KEY,
      current_page TEXT NOT NULL DEFAULT 'Home',
      current_path TEXT NOT NULL DEFAULT '/',
      product_id INTEGER,
      referrer TEXT NOT NULL DEFAULT '',
      traffic_source TEXT NOT NULL DEFAULT 'Direct',
      device_type TEXT NOT NULL DEFAULT 'Desktop',
      country TEXT NOT NULL DEFAULT 'United Arab Emirates',
      user_agent_short TEXT NOT NULL DEFAULT '',
      first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      is_active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      path TEXT NOT NULL DEFAULT '/',
      product_id INTEGER,
      meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deal_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      slot_limit INTEGER NOT NULL DEFAULT 5 CHECK (slot_limit >= 1 AND slot_limit <= 100),
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS deal_section_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      slot_index INTEGER NOT NULL,
      deal_price_fils INTEGER,
      badge_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(section_id, slot_index),
      UNIQUE(section_id, product_id),
      FOREIGN KEY (section_id) REFERENCES deal_sections(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_bundles_product ON bundle_offers(product_id);
    CREATE INDEX IF NOT EXISTS idx_deal_items_section ON deal_section_items(section_id);
    CREATE INDEX IF NOT EXISTS idx_deal_items_product ON deal_section_items(product_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_events_type_created ON analytics_events(event_type, created_at);
    CREATE INDEX IF NOT EXISTS idx_events_product ON analytics_events(product_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_last_seen ON visitor_sessions(last_seen_at);
  `);

  // Safe migration for existing databases: add explicit hero banner product control
  const prodCols = db.prepare("PRAGMA table_info('products')").all() as Array<{ name: string }>;
  const colNames = new Set(prodCols.map((c) => c.name));
  if (!colNames.has('show_in_hero')) {
    db.exec('ALTER TABLE products ADD COLUMN show_in_hero INTEGER NOT NULL DEFAULT 0;');
    // Preserve current live banner once during first migration; owner can fully change/clear from Admin
    const activeIds = db
      .prepare("SELECT id FROM products WHERE status = 'active' ORDER BY sort_order ASC, id DESC LIMIT 10")
      .all() as Array<{ id: number }>;
    const markHero = db.prepare('UPDATE products SET show_in_hero = 1 WHERE id = ?');
    for (const row of activeIds) markHero.run(row.id);
  }
  if (!colNames.has('hero_sort_order')) {
    db.exec('ALTER TABLE products ADD COLUMN hero_sort_order INTEGER NOT NULL DEFAULT 0;');
    const heroRows = db
      .prepare('SELECT id FROM products WHERE show_in_hero = 1 ORDER BY sort_order ASC, id DESC')
      .all() as Array<{ id: number }>;
    const setOrder = db.prepare('UPDATE products SET hero_sort_order = ? WHERE id = ?');
    heroRows.forEach((row, idx) => setOrder.run(idx, row.id));
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_products_hero ON products(show_in_hero, hero_sort_order);');

  seedInitialData();

  // One-time restoration if a freshly created DB had 0 hero products selected
  const heroFlag = db
    .prepare('SELECT value_json FROM store_settings WHERE key = ?')
    .get('hero_banner_restored_v1') as { value_json: string } | undefined;
  if (!heroFlag) {
    const heroCount = (
      db.prepare("SELECT COUNT(*) as c FROM products WHERE show_in_hero = 1 AND status = 'active'").get() as { c: number }
    ).c;
    if (heroCount === 0) {
      const rows = db
        .prepare("SELECT id FROM products WHERE status = 'active' ORDER BY sort_order ASC, id ASC LIMIT 10")
        .all() as Array<{ id: number }>;
      const upd = db.prepare(
        "UPDATE products SET show_in_hero = 1, hero_sort_order = ?, updated_at = datetime('now') WHERE id = ?",
      );
      rows.forEach((r, idx) => upd.run(idx, r.id));
    }
    const generalRow = db
      .prepare('SELECT value_json FROM store_settings WHERE key = ?')
      .get('general') as { value_json: string } | undefined;
    if (generalRow) {
      try {
        const parsed = JSON.parse(generalRow.value_json);
        if (Array.isArray(parsed.sections)) {
          const hasHero = parsed.sections.some((s: any) => s.id === 'hero_slider');
          if (!hasHero) {
            parsed.sections.unshift({ id: 'hero_slider', label: 'Hero Product Showcase', enabled: true, order: 1 });
          } else {
            parsed.sections = parsed.sections.map((s: any) =>
              s.id === 'hero_slider' ? { ...s, enabled: true } : s,
            );
          }
          db.prepare("UPDATE store_settings SET value_json = ?, updated_at = datetime('now') WHERE key = 'general'").run(
            JSON.stringify(parsed),
          );
        }
      } catch {
        // leave general settings untouched if malformed
      }
    }
    db.prepare(
      "INSERT OR REPLACE INTO store_settings (key, value_json, updated_at) VALUES ('hero_banner_restored_v1', '{\"done\":true}', datetime('now'))",
    ).run();
  }
}

function seedInitialData(): void {
  // Store settings (with clean migration from legacy default branding if present)
  const existingRow = db.prepare('SELECT value_json FROM store_settings WHERE key = ?').get('general') as { value_json: string } | undefined;
  if (!existingRow) {
    db.prepare('INSERT INTO store_settings (key, value_json) VALUES (?, ?)').run(
      'general',
      JSON.stringify(DEFAULT_STORE_SETTINGS),
    );
  } else {
    try {
      const parsed = JSON.parse(existingRow.value_json) as Partial<StoreSettings>;
      let changed = false;
      if (parsed.storeName === 'Nibbo!' || !parsed.storeName) {
        parsed.storeName = DEFAULT_STORE_SETTINGS.storeName;
        parsed.websiteTitle = DEFAULT_STORE_SETTINGS.websiteTitle;
        parsed.contactEmail = DEFAULT_STORE_SETTINGS.contactEmail;
        parsed.footerAbout = DEFAULT_STORE_SETTINGS.footerAbout;
        parsed.footerCopyright = DEFAULT_STORE_SETTINGS.footerCopyright;
        parsed.announcementText = DEFAULT_STORE_SETTINGS.announcementText;
        if (parsed.whatsapp && String(parsed.whatsapp.defaultMessage || '').includes('Nibbo!')) {
          parsed.whatsapp.defaultMessage = DEFAULT_STORE_SETTINGS.whatsapp.defaultMessage;
        }
        changed = true;
      }
      const existingIds = new Set((parsed.sections || []).map((s) => s.id));
      const mergedSections = Array.isArray(parsed.sections) ? [...parsed.sections] : [...DEFAULT_STORE_SETTINGS.sections];
      for (const defSec of DEFAULT_STORE_SETTINGS.sections) {
        if (!existingIds.has(defSec.id)) {
          mergedSections.push({ ...defSec, order: mergedSections.length + 1 });
          changed = true;
        }
      }
      if (!parsed.contactEmail || parsed.contactEmail === 'support@martdubai.shop' || parsed.contactEmail === 'hello@nibbo.ae') {
        parsed.contactEmail = 'Martdubaishop@gmail.com';
        changed = true;
      }
      if (parsed.contactPhone === '+971 50 000 0000' || parsed.contactPhone === '+971 4 000 0000') {
        parsed.contactPhone = '';
        changed = true;
      }
      if (changed) {
        parsed.sections = mergedSections;
        db.prepare("UPDATE store_settings SET value_json = ?, updated_at = datetime('now') WHERE key = ?").run(
          JSON.stringify(parsed),
          'general',
        );
      }
    } catch {
      // Leave existing settings intact if malformed
    }
  }

  // Categories
  const catCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (catCount === 0) {
    const insCat = db.prepare(
      'INSERT INTO categories (name, slug, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)',
    );
    insCat.run(
      'Fruit & Yoghurt',
      'fruit-yoghurt',
      'Bright freeze-dried fruit pressed into protein bars with yoghurt coats.',
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152057_d873c6c0-3b67-489b-841c-9c889f0cfb91.png&w=1400&q=85',
      1,
    );
    insCat.run(
      'Chocolate & Nut',
      'chocolate-nut',
      'Slow-roasted almonds, cocoa nibs and silky chocolate coats.',
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85',
      2,
    );
    insCat.run(
      'Classic Bakery',
      'classic-bakery',
      'Honey nougat, vanilla bean and chunky cookie dough favourites.',
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152222_9193f8ad-c6e4-4ba0-9edd-40396148bdfd.png&w=1400&q=85',
      3,
    );
  }

  // Products (preserving exact Nibbo! 5 protein bar products & official CDN burst images)
  const prodCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  if (prodCount === 0) {
    const cats = db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>;
    const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

    const nibboProducts = [
      {
        title: 'Strawberry Cocoa Protein Pack',
        slug: 'strawberry-cocoa',
        sku: 'NIB-SC-4PK',
        shortDesc: 'Freeze-dried strawberries folded into a cocoa-nib bar with a pink yoghurt coat. 20g plant protein.',
        description: 'Our #1 bestseller in the UAE. Every box contains 4 individually wrapped 45g bars crafted with freeze-dried strawberries, roasted cocoa nibs, and a smooth pink yoghurt coat that delivers a crisp snap with 20g plant protein.',
        ingredients: 'Pea & rice protein blend (38%), chicory root fibre, pink yoghurt coating (sugar, cocoa butter, milk powder, beetroot powder, soya lecithin), freeze-dried strawberries (8%), roasted cocoa nibs (6%), oat syrup, sea salt, natural strawberry flavour.',
        has: 'milk, soya',
        may: 'peanuts, tree nuts',
        categoryId: catBySlug['fruit-yoghurt'],
        regularPriceFils: 5000,
        salePriceFils: null,
        stockQty: 120,
        status: 'active',
        isFeatured: 1,
        tags: ['Best Seller', '20g Protein', 'Plant Protein'],
        coat: 'Pink yoghurt coat',
        stageColor: '#f7bdcb',
        proteinLabel: '20g plant protein',
        foilIndex: 0,
        image: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152057_d873c6c0-3b67-489b-841c-9c889f0cfb91.png&w=1400&q=85',
        alt: 'Snapped Strawberry Cocoa protein bar bursting apart with pink yoghurt splash and freeze-dried strawberries',
        bundles: [
          { label: 'Buy 1 Pack (4 Bars)', qty: 1, total: 5000, badge: '', popular: 0 },
          { label: 'Buy 2 Packs (8 Bars)', qty: 2, total: 9000, badge: 'Save AED 10', popular: 0 },
          { label: 'Buy 3 Packs (12 Bars)', qty: 3, total: 13500, badge: 'MOST POPULAR', popular: 1 },
        ],
      },
      {
        title: 'Toasted Almond Protein Pack',
        slug: 'toasted-almond',
        sku: 'NIB-TA-4PK',
        shortDesc: 'Slow-roasted almonds and a ribbon of almond butter in a crisp cocoa bar, dipped in milk chocolate. 20g protein.',
        description: 'Rich, nutty, and built to satisfy post-gym cravings. Slow-roasted almonds meet a ribbon of smooth almond butter inside a crisp cocoa bar wrapped in silky milk chocolate. Includes 4 × 45g bars.',
        ingredients: 'Milk & whey protein blend (36%), roasted almond butter (14%), milk chocolate (sugar, cocoa butter, whole milk powder, cocoa mass, soya lecithin), slow-roasted almonds (10%), cocoa crisps, chicory root fibre, date syrup, sea salt.',
        has: 'almonds, milk, soya',
        may: 'peanuts',
        categoryId: catBySlug['chocolate-nut'],
        regularPriceFils: 5000,
        salePriceFils: null,
        stockQty: 95,
        status: 'active',
        isFeatured: 1,
        tags: ['20g Protein', 'Milk Chocolate', 'Nutty'],
        coat: 'Milk chocolate coat',
        stageColor: '#e8c2a6',
        proteinLabel: '20g protein',
        foilIndex: 1,
        image: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85',
        alt: 'Snapped Toasted Almond protein bar bursting apart with glossy milk chocolate splash and roasted almonds',
        bundles: [
          { label: 'Buy 1 Pack (4 Bars)', qty: 1, total: 5000, badge: '', popular: 0 },
          { label: 'Buy 2 Packs (8 Bars)', qty: 2, total: 9000, badge: 'Save AED 10', popular: 0 },
          { label: 'Buy 3 Packs (12 Bars)', qty: 3, total: 13500, badge: 'MOST POPULAR', popular: 1 },
        ],
      },
      {
        title: 'Blueberry Oat Protein Pack',
        slug: 'blueberry-oat',
        sku: 'NIB-BO-4PK',
        shortDesc: 'Toasted oats and whole blueberries pressed into a soft-baked bar under a lilac yoghurt coat. 18g protein.',
        description: 'Bright morning energy in foil. Jumbo toasted oats and whole dried blueberries sit under a creamy lilac blueberry yoghurt coat. Perfect for commutes across Dubai or pre-workout fuel. Includes 4 × 45g bars.',
        ingredients: 'Whey & oat protein blend (32%), jumbo toasted oats (18%), blueberry yoghurt coating (cocoa butter, milk powder, blueberry powder, cane sugar), dried whole blueberries (9%), agave nectar, cold-pressed rapeseed oil, lemon zest, pinch of salt.',
        has: 'oats, milk',
        may: 'soya, tree nuts',
        categoryId: catBySlug['fruit-yoghurt'],
        regularPriceFils: 4800,
        salePriceFils: 4500,
        stockQty: 80,
        status: 'active',
        isFeatured: 1,
        tags: ['18g Protein', 'Oats', 'Morning Snack'],
        coat: 'Blueberry yoghurt coat',
        stageColor: '#d9b8e8',
        proteinLabel: '18g protein',
        foilIndex: 2,
        image: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152220_3a7d4a0b-943e-48dc-8494-1dcbef33688e.png&w=1400&q=85',
        alt: 'Snapped Blueberry Oat protein bar bursting apart with lilac yoghurt splash and whole blueberries',
        bundles: [
          { label: 'Buy 1 Pack (4 Bars)', qty: 1, total: 4500, badge: '', popular: 0 },
          { label: 'Buy 2 Packs (8 Bars)', qty: 2, total: 8200, badge: 'Save AED 8', popular: 0 },
          { label: 'Buy 3 Packs (12 Bars)', qty: 3, total: 11900, badge: 'MOST POPULAR', popular: 1 },
        ],
      },
      {
        title: 'Honey Vanilla Protein Pack',
        slug: 'honey-vanilla',
        sku: 'NIB-HV-4PK',
        shortDesc: 'A soft vanilla nougat centre with wildflower honey, dipped in a golden white-chocolate coat. 20g protein.',
        description: 'Silky, golden, and crowd-pleasing. Soft Madagascan vanilla nougat layered with wildflower honey and dipped in white chocolate for an effortless 20g protein treat. Includes 4 × 45g bars.',
        ingredients: 'Milk protein isolate (36%), white chocolate coating (cocoa butter, whole milk powder, sugar, soya lecithin), wildflower honey (11%), free-range egg white powder, chicory fibre, Madagascan vanilla bean paste (1.2%), sea salt.',
        has: 'milk, soya, egg',
        may: 'tree nuts, peanuts',
        categoryId: catBySlug['classic-bakery'],
        regularPriceFils: 5000,
        salePriceFils: null,
        stockQty: 110,
        status: 'active',
        isFeatured: 1,
        tags: ['20g Protein', 'White Chocolate', 'Honey'],
        coat: 'White chocolate coat',
        stageColor: '#f6d38a',
        proteinLabel: '20g protein',
        foilIndex: 3,
        image: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152222_9193f8ad-c6e4-4ba0-9edd-40396148bdfd.png&w=1400&q=85',
        alt: 'Snapped Honey Vanilla protein bar bursting apart with golden honey splash and vanilla bean',
        bundles: [
          { label: 'Buy 1 Pack (4 Bars)', qty: 1, total: 5000, badge: '', popular: 0 },
          { label: 'Buy 2 Packs (8 Bars)', qty: 2, total: 9000, badge: 'Save AED 10', popular: 0 },
          { label: 'Buy 3 Packs (12 Bars)', qty: 3, total: 13500, badge: 'MOST POPULAR', popular: 1 },
        ],
      },
      {
        title: 'Cookie Dough Protein Pack',
        slug: 'cookie-dough',
        sku: 'NIB-CD-4PK',
        shortDesc: 'Chunky cookie dough and dark chocolate chips in a dark cocoa coat, with a swirl of vanilla cream. 20g protein.',
        description: 'Dessert energy without the sugar crash. Chunky cookie dough loaded with dark chocolate chips, vanilla cream swirl, and a deep cocoa outer snap. Includes 4 × 45g bars.',
        ingredients: 'Milk & pea protein blend (35%), wheat flour cookie pieces (gluten), dark cocoa coating (cocoa mass, cocoa butter, sugar, soya lecithin), dark chocolate chips (9%), vanilla cream swirl, chicory fibre, butter oil, sea salt.',
        has: 'gluten, milk, soya',
        may: 'tree nuts, peanuts',
        categoryId: catBySlug['classic-bakery'],
        regularPriceFils: 5500,
        salePriceFils: 5000,
        stockQty: 60,
        status: 'active',
        isFeatured: 1,
        tags: ['20g Protein', 'Dark Cocoa', 'Limited Batch'],
        coat: 'Dark cocoa coat',
        stageColor: '#b8ccf0',
        proteinLabel: '20g protein',
        foilIndex: 4,
        image: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152224_b85ee631-9a6f-447e-b93a-42fee6e8cd77.png&w=1400&q=85',
        alt: 'Snapped Cookie Dough protein bar bursting apart with vanilla cream swirl and dark chocolate chips',
        bundles: [
          { label: 'Buy 1 Pack (4 Bars)', qty: 1, total: 5000, badge: '', popular: 0 },
          { label: 'Buy 2 Packs (8 Bars)', qty: 2, total: 9000, badge: 'Save AED 10', popular: 0 },
          { label: 'Buy 3 Packs (12 Bars)', qty: 3, total: 13500, badge: 'MOST POPULAR', popular: 1 },
        ],
      },
    ];

    const insProd = db.prepare(`
      INSERT INTO products (
        title, slug, sku, short_desc, description, ingredients, allergens_has, allergens_may,
        category_id, regular_price_fils, sale_price_fils, stock_qty, track_inventory, status,
        is_featured, show_in_hero, hero_sort_order, tags_json, coat, stage_color, protein_label, seo_title, seo_description,
        foil_index, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insImg = db.prepare(
      'INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, 1, 0)',
    );
    const insBundle = db.prepare(
      'INSERT INTO bundle_offers (product_id, label, quantity, total_price_fils, badge_text, is_popular, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, ?)',
    );
    const insVar = db.prepare(
      'INSERT INTO product_variants (product_id, name, sku, price_fils, stock_qty, is_active, sort_order) VALUES (?, ?, ?, ?, ?, 1, ?)',
    );

    nibboProducts.forEach((p, idx) => {
      const res = insProd.run(
        p.title,
        p.slug,
        p.sku,
        p.shortDesc,
        p.description,
        p.ingredients,
        p.has,
        p.may,
        p.categoryId,
        p.regularPriceFils,
        p.salePriceFils,
        p.stockQty,
        p.status,
        p.isFeatured,
        idx,
        JSON.stringify(p.tags),
        p.coat,
        p.stageColor,
        p.proteinLabel,
        `${p.title} | Nibbo! UAE`,
        p.shortDesc,
        p.foilIndex,
        idx,
      );
      const pid = Number(res.lastInsertRowid);
      insImg.run(pid, p.image, p.alt);
      p.bundles.forEach((b, bi) => {
        insBundle.run(pid, b.label, b.qty, b.total, b.badge, b.popular, bi);
      });
      insVar.run(pid, 'Standard Box (4 × 45g)', `${p.sku}-STD`, p.salePriceFils ?? p.regularPriceFils, p.stockQty, 0);
    });
  }

  // Homepage banners
  const banCount = (db.prepare('SELECT COUNT(*) as c FROM homepage_banners').get() as { c: number }).c;
  if (banCount === 0) {
    const insBan = db.prepare(
      'INSERT INTO homepage_banners (title, subtitle, image_url, cta_label, cta_link, badge_text, bg_color, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)',
    );
    insBan.run(
      'Bundle 3 Packs & Save AED 15',
      'Delivered across Dubai, Abu Dhabi & Sharjah with FREE Cash on Delivery — pay only when your box arrives.',
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152100_5e900094-34c0-4c7e-9c0e-f1f97da7fdde.png&w=1600&q=85',
      'Shop Best Sellers',
      '#featured',
      'FREE COD • UAE WIDE',
      '#f4b6c2',
      0,
    );
    insBan.run(
      'Zero Delivery Fee. Zero COD Charge.',
      'Order in 20 seconds using just your name, phone number, and UAE delivery address. No account needed.',
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85',
      'Explore Collections',
      '#collections',
      'AED 0 SHIPPING',
      '#e8c2a6',
      1,
    );
  }

  // Starter coupon code (disabled/ready or active — real coupon in DB)
  const coupCount = (db.prepare('SELECT COUNT(*) as c FROM discount_codes').get() as { c: number }).c;
  if (coupCount === 0) {
    db.prepare(`
      INSERT INTO discount_codes (code, type, value, min_order_fils, max_discount_fils, expires_at, usage_limit, used_count, scope, scope_ids_json, is_active)
      VALUES (?, 'percent', 10, 5000, 3000, NULL, NULL, 0, 'all', '[]', 1)
    `).run('WELCOME10');
  }

  // Starter Deal Section (5-slot limit, strictly populated with 3 products)
  const dealCount = (db.prepare('SELECT COUNT(*) as c FROM deal_sections').get() as { c: number }).c;
  if (dealCount === 0) {
    const prods = db.prepare("SELECT id, regular_price_fils FROM products WHERE status = 'active' ORDER BY sort_order ASC, id ASC LIMIT 3").all() as Array<{ id: number; regular_price_fils: number }>;
    if (prods.length > 0) {
      const secInfo = db.prepare(
        'INSERT INTO deal_sections (title, subtitle, slot_limit, sort_order, is_active) VALUES (?, ?, 5, 0, 1)',
      ).run('Flash Deals — UAE Specials', 'Limited-time offers with FREE Cash on Delivery & AED 0 shipping across all Emirates.');
      const secId = Number(secInfo.lastInsertRowid);
      const insItem = db.prepare(
        'INSERT INTO deal_section_items (section_id, product_id, slot_index, deal_price_fils, badge_text) VALUES (?, ?, ?, ?, ?)',
      );
      prods.forEach((p, idx) => {
        const dealPrice = Math.max(1000, Math.round(p.regular_price_fils * 0.85 / 100) * 100);
        insItem.run(secId, p.id, idx + 1, dealPrice, idx === 0 ? 'HOT DEAL' : '15% OFF');
      });
    }
  }
}

export function getStoreSettings(): StoreSettings {
  const row = db.prepare('SELECT value_json FROM store_settings WHERE key = ?').get('general') as { value_json: string } | undefined;
  if (!row) return DEFAULT_STORE_SETTINGS;
  try {
    const parsed = JSON.parse(row.value_json);
    return {
      ...DEFAULT_STORE_SETTINGS,
      ...parsed,
      whatsapp: {
        ...DEFAULT_STORE_SETTINGS.whatsapp,
        ...(parsed.whatsapp || {}),
      },
      pixels: {
        meta: { ...DEFAULT_STORE_SETTINGS.pixels.meta, ...(parsed.pixels?.meta || {}) },
        tiktok: { ...DEFAULT_STORE_SETTINGS.pixels.tiktok, ...(parsed.pixels?.tiktok || {}) },
        google: { ...DEFAULT_STORE_SETTINGS.pixels.google, ...(parsed.pixels?.google || {}) },
        gtm: { ...DEFAULT_STORE_SETTINGS.pixels.gtm, ...(parsed.pixels?.gtm || {}) },
        snapchat: { ...DEFAULT_STORE_SETTINGS.pixels.snapchat, ...(parsed.pixels?.snapchat || {}) },
        pinterest: { ...DEFAULT_STORE_SETTINGS.pixels.pinterest, ...(parsed.pixels?.pinterest || {}) },
        custom: Array.isArray(parsed.pixels?.custom) ? parsed.pixels.custom : [],
      },
      sections: Array.isArray(parsed.sections) && parsed.sections.length > 0
        ? parsed.sections
        : DEFAULT_STORE_SETTINGS.sections,
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export function saveStoreSettings(settings: StoreSettings): StoreSettings {
  db.prepare(`
    INSERT INTO store_settings (key, value_json, updated_at)
    VALUES ('general', ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `).run(JSON.stringify(settings));
  return settings;
}
