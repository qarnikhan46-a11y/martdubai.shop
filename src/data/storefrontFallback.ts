import type { StorefrontPayload } from '../lib/api';

// Public storefront snapshot used ONLY when deployed on static-only hosts (e.g. GitHub Pages)
// where no Node.js backend API server is running.
export const STOREFRONT_FALLBACK: StorefrontPayload = {
  "settings": {
    "storeName": "MART DUBAI.SHOP",
    "websiteTitle": "MART DUBAI.SHOP — UAE Online Store | Free COD & Delivery",
    "logoUrl": "",
    "announcementEnabled": true,
    "announcementText": "FREE Cash on Delivery across all 7 UAE Emirates • FREE Delivery (AED 0) • Bundle & Deal Savings",
    "contactEmail": "Martdubaishop@gmail.com",
    "contactPhone": "",
    "contactAddress": "Al Quoz Industrial Area 3, Dubai, United Arab Emirates",
    "footerAbout": "Shop quality everyday essentials, snacks, and exclusive multi-buy bundles delivered across Dubai, Abu Dhabi, Sharjah, and all 7 UAE Emirates with FREE Cash on Delivery.",
    "footerCopyright": "© 2026 MART DUBAI.SHOP. All rights reserved.",
    "currency": "AED",
    "currencyLabel": "AED",
    "shippingFeeFils": 0,
    "freeDeliveryLabel": "FREE Delivery across UAE",
    "codBadgeText": "FREE Cash on Delivery",
    "sections": [
      {
        "id": "hero_slider",
        "label": "Hero Product Showcase",
        "enabled": true,
        "order": 1
      },
      {
        "id": "trust_strip",
        "label": "FREE COD & Delivery Strip",
        "enabled": true,
        "order": 2
      },
      {
        "id": "banners",
        "label": "Promotional Banners",
        "enabled": true,
        "order": 3
      },
      {
        "id": "deals",
        "label": "Deals & Special Offers",
        "enabled": true,
        "order": 4
      },
      {
        "id": "categories",
        "label": "Collections Grid",
        "enabled": true,
        "order": 5
      },
      {
        "id": "featured_products",
        "label": "Featured Products & Catalog",
        "enabled": true,
        "order": 6
      },
      {
        "id": "best_sellers",
        "label": "Best-Selling Products",
        "enabled": true,
        "order": 7
      },
      {
        "id": "new_arrivals",
        "label": "New Arrivals",
        "enabled": true,
        "order": 8
      },
      {
        "id": "story",
        "label": "Brand Promise & Story",
        "enabled": true,
        "order": 9
      },
      {
        "id": "cod_guarantee",
        "label": "Order Tracking & COD Promise",
        "enabled": true,
        "order": 10
      }
    ],
    "whatsapp": {
      "enabled": true,
      "phone": "971500000000",
      "defaultMessage": "Hi MART DUBAI.SHOP, I would like to ask about your deals, bundles, and FREE Cash on Delivery.",
      "position": "bottom-right"
    },
    "pixels": {
      "meta": {
        "enabled": false,
        "pixelId": ""
      },
      "tiktok": {
        "enabled": false,
        "pixelId": ""
      },
      "google": {
        "enabled": false,
        "pixelId": ""
      },
      "gtm": {
        "enabled": false,
        "pixelId": ""
      },
      "snapchat": {
        "enabled": false,
        "pixelId": ""
      },
      "pinterest": {
        "enabled": false,
        "pixelId": ""
      },
      "custom": []
    }
  },
  "categories": [
    {
      "id": 1,
      "name": "Fruit & Yoghurt",
      "slug": "fruit-yoghurt",
      "description": "Bright freeze-dried fruit pressed into protein bars with yoghurt coats.",
      "imageUrl": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152057_d873c6c0-3b67-489b-841c-9c889f0cfb91.png&w=1400&q=85",
      "sortOrder": 1,
      "isActive": true,
      "productCount": 2
    },
    {
      "id": 2,
      "name": "Chocolate & Nut",
      "slug": "chocolate-nut",
      "description": "Slow-roasted almonds, cocoa nibs and silky chocolate coats.",
      "imageUrl": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85",
      "sortOrder": 2,
      "isActive": true,
      "productCount": 1
    },
    {
      "id": 3,
      "name": "Classic Bakery",
      "slug": "classic-bakery",
      "description": "Honey nougat, vanilla bean and chunky cookie dough favourites.",
      "imageUrl": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152222_9193f8ad-c6e4-4ba0-9edd-40396148bdfd.png&w=1400&q=85",
      "sortOrder": 3,
      "isActive": true,
      "productCount": 2
    }
  ],
  "banners": [
    {
      "id": 1,
      "title": "Bundle 3 Packs & Save AED 15",
      "subtitle": "Delivered across Dubai, Abu Dhabi & Sharjah with FREE Cash on Delivery — pay only when your box arrives.",
      "imageUrl": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152100_5e900094-34c0-4c7e-9c0e-f1f97da7fdde.png&w=1600&q=85",
      "ctaLabel": "Shop Best Sellers",
      "ctaLink": "#featured",
      "badgeText": "FREE COD • UAE WIDE",
      "bgColor": "#f4b6c2",
      "isActive": true,
      "sortOrder": 0
    },
    {
      "id": 2,
      "title": "Zero Delivery Fee. Zero COD Charge.",
      "subtitle": "Order in 20 seconds using just your name, phone number, and UAE delivery address. No account needed.",
      "imageUrl": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85",
      "ctaLabel": "Explore Collections",
      "ctaLink": "#collections",
      "badgeText": "AED 0 SHIPPING",
      "bgColor": "#e8c2a6",
      "isActive": true,
      "sortOrder": 1
    }
  ],
  "products": [
    {
      "id": 1,
      "title": "Strawberry Cocoa Protein Pack",
      "slug": "strawberry-cocoa",
      "sku": "NIB-SC-4PK",
      "shortDesc": "Freeze-dried strawberries folded into a cocoa-nib bar with a pink yoghurt coat. 20g plant protein.",
      "description": "Our #1 bestseller in the UAE. Every box contains 4 individually wrapped 45g bars crafted with freeze-dried strawberries, roasted cocoa nibs, and a smooth pink yoghurt coat that delivers a crisp snap with 20g plant protein.",
      "ingredients": "Pea & rice protein blend (38%), chicory root fibre, pink yoghurt coating (sugar, cocoa butter, milk powder, beetroot powder, soya lecithin), freeze-dried strawberries (8%), roasted cocoa nibs (6%), oat syrup, sea salt, natural strawberry flavour.",
      "allergensHas": "milk, soya",
      "allergensMay": "peanuts, tree nuts",
      "categoryId": 1,
      "categoryName": "Fruit & Yoghurt",
      "regularPriceFils": 5000,
      "salePriceFils": null,
      "effectivePriceFils": 5000,
      "stockQty": 120,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 0,
      "tags": [
        "Best Seller",
        "20g Protein",
        "Plant Protein"
      ],
      "coat": "Pink yoghurt coat",
      "stageColor": "#f7bdcb",
      "proteinLabel": "20g plant protein",
      "seoTitle": "Strawberry Cocoa Protein Pack | Nibbo! UAE",
      "seoDescription": "Freeze-dried strawberries folded into a cocoa-nib bar with a pink yoghurt coat. 20g plant protein.",
      "foilIndex": 0,
      "sortOrder": 0,
      "images": [
        {
          "id": 1,
          "productId": 1,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152057_d873c6c0-3b67-489b-841c-9c889f0cfb91.png&w=1400&q=85",
          "altText": "Snapped Strawberry Cocoa protein bar bursting apart with pink yoghurt splash and freeze-dried strawberries",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 1,
          "productId": 1,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-SC-4PK-STD",
          "priceFils": 5000,
          "stockQty": 120,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 1,
          "productId": 1,
          "productTitle": "Strawberry Cocoa Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 2,
          "productId": 1,
          "productTitle": "Strawberry Cocoa Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 3,
          "productId": 1,
          "productTitle": "Strawberry Cocoa Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 2,
      "title": "Toasted Almond Protein Pack",
      "slug": "toasted-almond",
      "sku": "NIB-TA-4PK",
      "shortDesc": "Slow-roasted almonds and a ribbon of almond butter in a crisp cocoa bar, dipped in milk chocolate. 20g protein.",
      "description": "Rich, nutty, and built to satisfy post-gym cravings. Slow-roasted almonds meet a ribbon of smooth almond butter inside a crisp cocoa bar wrapped in silky milk chocolate. Includes 4 × 45g bars.",
      "ingredients": "Milk & whey protein blend (36%), roasted almond butter (14%), milk chocolate (sugar, cocoa butter, whole milk powder, cocoa mass, soya lecithin), slow-roasted almonds (10%), cocoa crisps, chicory root fibre, date syrup, sea salt.",
      "allergensHas": "almonds, milk, soya",
      "allergensMay": "peanuts",
      "categoryId": 2,
      "categoryName": "Chocolate & Nut",
      "regularPriceFils": 5000,
      "salePriceFils": null,
      "effectivePriceFils": 5000,
      "stockQty": 95,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 1,
      "tags": [
        "20g Protein",
        "Milk Chocolate",
        "Nutty"
      ],
      "coat": "Milk chocolate coat",
      "stageColor": "#e8c2a6",
      "proteinLabel": "20g protein",
      "seoTitle": "Toasted Almond Protein Pack | Nibbo! UAE",
      "seoDescription": "Slow-roasted almonds and a ribbon of almond butter in a crisp cocoa bar, dipped in milk chocolate. 20g protein.",
      "foilIndex": 1,
      "sortOrder": 1,
      "images": [
        {
          "id": 2,
          "productId": 2,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85",
          "altText": "Snapped Toasted Almond protein bar bursting apart with glossy milk chocolate splash and roasted almonds",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 2,
          "productId": 2,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-TA-4PK-STD",
          "priceFils": 5000,
          "stockQty": 95,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 4,
          "productId": 2,
          "productTitle": "Toasted Almond Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 5,
          "productId": 2,
          "productTitle": "Toasted Almond Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 6,
          "productId": 2,
          "productTitle": "Toasted Almond Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 3,
      "title": "Blueberry Oat Protein Pack",
      "slug": "blueberry-oat",
      "sku": "NIB-BO-4PK",
      "shortDesc": "Toasted oats and whole blueberries pressed into a soft-baked bar under a lilac yoghurt coat. 18g protein.",
      "description": "Bright morning energy in foil. Jumbo toasted oats and whole dried blueberries sit under a creamy lilac blueberry yoghurt coat. Perfect for commutes across Dubai or pre-workout fuel. Includes 4 × 45g bars.",
      "ingredients": "Whey & oat protein blend (32%), jumbo toasted oats (18%), blueberry yoghurt coating (cocoa butter, milk powder, blueberry powder, cane sugar), dried whole blueberries (9%), agave nectar, cold-pressed rapeseed oil, lemon zest, pinch of salt.",
      "allergensHas": "oats, milk",
      "allergensMay": "soya, tree nuts",
      "categoryId": 1,
      "categoryName": "Fruit & Yoghurt",
      "regularPriceFils": 4800,
      "salePriceFils": 4500,
      "effectivePriceFils": 4500,
      "stockQty": 80,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 2,
      "tags": [
        "18g Protein",
        "Oats",
        "Morning Snack"
      ],
      "coat": "Blueberry yoghurt coat",
      "stageColor": "#d9b8e8",
      "proteinLabel": "18g protein",
      "seoTitle": "Blueberry Oat Protein Pack | Nibbo! UAE",
      "seoDescription": "Toasted oats and whole blueberries pressed into a soft-baked bar under a lilac yoghurt coat. 18g protein.",
      "foilIndex": 2,
      "sortOrder": 2,
      "images": [
        {
          "id": 3,
          "productId": 3,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152220_3a7d4a0b-943e-48dc-8494-1dcbef33688e.png&w=1400&q=85",
          "altText": "Snapped Blueberry Oat protein bar bursting apart with lilac yoghurt splash and whole blueberries",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 3,
          "productId": 3,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-BO-4PK-STD",
          "priceFils": 4500,
          "stockQty": 80,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 7,
          "productId": 3,
          "productTitle": "Blueberry Oat Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 4500,
          "unitPriceFils": 4500,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 8,
          "productId": 3,
          "productTitle": "Blueberry Oat Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 8200,
          "unitPriceFils": 4100,
          "savingsFils": 800,
          "badgeText": "Save AED 8",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 9,
          "productId": 3,
          "productTitle": "Blueberry Oat Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 11900,
          "unitPriceFils": 3967,
          "savingsFils": 1600,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 4,
      "title": "Honey Vanilla Protein Pack",
      "slug": "honey-vanilla",
      "sku": "NIB-HV-4PK",
      "shortDesc": "A soft vanilla nougat centre with wildflower honey, dipped in a golden white-chocolate coat. 20g protein.",
      "description": "Silky, golden, and crowd-pleasing. Soft Madagascan vanilla nougat layered with wildflower honey and dipped in white chocolate for an effortless 20g protein treat. Includes 4 × 45g bars.",
      "ingredients": "Milk protein isolate (36%), white chocolate coating (cocoa butter, whole milk powder, sugar, soya lecithin), wildflower honey (11%), free-range egg white powder, chicory fibre, Madagascan vanilla bean paste (1.2%), sea salt.",
      "allergensHas": "milk, soya, egg",
      "allergensMay": "tree nuts, peanuts",
      "categoryId": 3,
      "categoryName": "Classic Bakery",
      "regularPriceFils": 5000,
      "salePriceFils": null,
      "effectivePriceFils": 5000,
      "stockQty": 110,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 3,
      "tags": [
        "20g Protein",
        "White Chocolate",
        "Honey"
      ],
      "coat": "White chocolate coat",
      "stageColor": "#f6d38a",
      "proteinLabel": "20g protein",
      "seoTitle": "Honey Vanilla Protein Pack | Nibbo! UAE",
      "seoDescription": "A soft vanilla nougat centre with wildflower honey, dipped in a golden white-chocolate coat. 20g protein.",
      "foilIndex": 3,
      "sortOrder": 3,
      "images": [
        {
          "id": 4,
          "productId": 4,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152222_9193f8ad-c6e4-4ba0-9edd-40396148bdfd.png&w=1400&q=85",
          "altText": "Snapped Honey Vanilla protein bar bursting apart with golden honey splash and vanilla bean",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 4,
          "productId": 4,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-HV-4PK-STD",
          "priceFils": 5000,
          "stockQty": 110,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 10,
          "productId": 4,
          "productTitle": "Honey Vanilla Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 11,
          "productId": 4,
          "productTitle": "Honey Vanilla Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 12,
          "productId": 4,
          "productTitle": "Honey Vanilla Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 5,
      "title": "Cookie Dough Protein Pack",
      "slug": "cookie-dough",
      "sku": "NIB-CD-4PK",
      "shortDesc": "Chunky cookie dough and dark chocolate chips in a dark cocoa coat, with a swirl of vanilla cream. 20g protein.",
      "description": "Dessert energy without the sugar crash. Chunky cookie dough loaded with dark chocolate chips, vanilla cream swirl, and a deep cocoa outer snap. Includes 4 × 45g bars.",
      "ingredients": "Milk & pea protein blend (35%), wheat flour cookie pieces (gluten), dark cocoa coating (cocoa mass, cocoa butter, sugar, soya lecithin), dark chocolate chips (9%), vanilla cream swirl, chicory fibre, butter oil, sea salt.",
      "allergensHas": "gluten, milk, soya",
      "allergensMay": "tree nuts, peanuts",
      "categoryId": 3,
      "categoryName": "Classic Bakery",
      "regularPriceFils": 5500,
      "salePriceFils": 5000,
      "effectivePriceFils": 5000,
      "stockQty": 60,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 4,
      "tags": [
        "20g Protein",
        "Dark Cocoa",
        "Limited Batch"
      ],
      "coat": "Dark cocoa coat",
      "stageColor": "#b8ccf0",
      "proteinLabel": "20g protein",
      "seoTitle": "Cookie Dough Protein Pack | Nibbo! UAE",
      "seoDescription": "Chunky cookie dough and dark chocolate chips in a dark cocoa coat, with a swirl of vanilla cream. 20g protein.",
      "foilIndex": 4,
      "sortOrder": 4,
      "images": [
        {
          "id": 5,
          "productId": 5,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152224_b85ee631-9a6f-447e-b93a-42fee6e8cd77.png&w=1400&q=85",
          "altText": "Snapped Cookie Dough protein bar bursting apart with vanilla cream swirl and dark chocolate chips",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 5,
          "productId": 5,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-CD-4PK-STD",
          "priceFils": 5000,
          "stockQty": 60,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 13,
          "productId": 5,
          "productTitle": "Cookie Dough Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 14,
          "productId": 5,
          "productTitle": "Cookie Dough Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 15,
          "productId": 5,
          "productTitle": "Cookie Dough Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    }
  ],
  "heroProducts": [
    {
      "id": 1,
      "title": "Strawberry Cocoa Protein Pack",
      "slug": "strawberry-cocoa",
      "sku": "NIB-SC-4PK",
      "shortDesc": "Freeze-dried strawberries folded into a cocoa-nib bar with a pink yoghurt coat. 20g plant protein.",
      "description": "Our #1 bestseller in the UAE. Every box contains 4 individually wrapped 45g bars crafted with freeze-dried strawberries, roasted cocoa nibs, and a smooth pink yoghurt coat that delivers a crisp snap with 20g plant protein.",
      "ingredients": "Pea & rice protein blend (38%), chicory root fibre, pink yoghurt coating (sugar, cocoa butter, milk powder, beetroot powder, soya lecithin), freeze-dried strawberries (8%), roasted cocoa nibs (6%), oat syrup, sea salt, natural strawberry flavour.",
      "allergensHas": "milk, soya",
      "allergensMay": "peanuts, tree nuts",
      "categoryId": 1,
      "categoryName": "Fruit & Yoghurt",
      "regularPriceFils": 5000,
      "salePriceFils": null,
      "effectivePriceFils": 5000,
      "stockQty": 120,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 0,
      "tags": [
        "Best Seller",
        "20g Protein",
        "Plant Protein"
      ],
      "coat": "Pink yoghurt coat",
      "stageColor": "#f7bdcb",
      "proteinLabel": "20g plant protein",
      "seoTitle": "Strawberry Cocoa Protein Pack | Nibbo! UAE",
      "seoDescription": "Freeze-dried strawberries folded into a cocoa-nib bar with a pink yoghurt coat. 20g plant protein.",
      "foilIndex": 0,
      "sortOrder": 0,
      "images": [
        {
          "id": 1,
          "productId": 1,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152057_d873c6c0-3b67-489b-841c-9c889f0cfb91.png&w=1400&q=85",
          "altText": "Snapped Strawberry Cocoa protein bar bursting apart with pink yoghurt splash and freeze-dried strawberries",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 1,
          "productId": 1,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-SC-4PK-STD",
          "priceFils": 5000,
          "stockQty": 120,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 1,
          "productId": 1,
          "productTitle": "Strawberry Cocoa Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 2,
          "productId": 1,
          "productTitle": "Strawberry Cocoa Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 3,
          "productId": 1,
          "productTitle": "Strawberry Cocoa Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 2,
      "title": "Toasted Almond Protein Pack",
      "slug": "toasted-almond",
      "sku": "NIB-TA-4PK",
      "shortDesc": "Slow-roasted almonds and a ribbon of almond butter in a crisp cocoa bar, dipped in milk chocolate. 20g protein.",
      "description": "Rich, nutty, and built to satisfy post-gym cravings. Slow-roasted almonds meet a ribbon of smooth almond butter inside a crisp cocoa bar wrapped in silky milk chocolate. Includes 4 × 45g bars.",
      "ingredients": "Milk & whey protein blend (36%), roasted almond butter (14%), milk chocolate (sugar, cocoa butter, whole milk powder, cocoa mass, soya lecithin), slow-roasted almonds (10%), cocoa crisps, chicory root fibre, date syrup, sea salt.",
      "allergensHas": "almonds, milk, soya",
      "allergensMay": "peanuts",
      "categoryId": 2,
      "categoryName": "Chocolate & Nut",
      "regularPriceFils": 5000,
      "salePriceFils": null,
      "effectivePriceFils": 5000,
      "stockQty": 95,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 1,
      "tags": [
        "20g Protein",
        "Milk Chocolate",
        "Nutty"
      ],
      "coat": "Milk chocolate coat",
      "stageColor": "#e8c2a6",
      "proteinLabel": "20g protein",
      "seoTitle": "Toasted Almond Protein Pack | Nibbo! UAE",
      "seoDescription": "Slow-roasted almonds and a ribbon of almond butter in a crisp cocoa bar, dipped in milk chocolate. 20g protein.",
      "foilIndex": 1,
      "sortOrder": 1,
      "images": [
        {
          "id": 2,
          "productId": 2,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85",
          "altText": "Snapped Toasted Almond protein bar bursting apart with glossy milk chocolate splash and roasted almonds",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 2,
          "productId": 2,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-TA-4PK-STD",
          "priceFils": 5000,
          "stockQty": 95,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 4,
          "productId": 2,
          "productTitle": "Toasted Almond Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 5,
          "productId": 2,
          "productTitle": "Toasted Almond Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 6,
          "productId": 2,
          "productTitle": "Toasted Almond Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 3,
      "title": "Blueberry Oat Protein Pack",
      "slug": "blueberry-oat",
      "sku": "NIB-BO-4PK",
      "shortDesc": "Toasted oats and whole blueberries pressed into a soft-baked bar under a lilac yoghurt coat. 18g protein.",
      "description": "Bright morning energy in foil. Jumbo toasted oats and whole dried blueberries sit under a creamy lilac blueberry yoghurt coat. Perfect for commutes across Dubai or pre-workout fuel. Includes 4 × 45g bars.",
      "ingredients": "Whey & oat protein blend (32%), jumbo toasted oats (18%), blueberry yoghurt coating (cocoa butter, milk powder, blueberry powder, cane sugar), dried whole blueberries (9%), agave nectar, cold-pressed rapeseed oil, lemon zest, pinch of salt.",
      "allergensHas": "oats, milk",
      "allergensMay": "soya, tree nuts",
      "categoryId": 1,
      "categoryName": "Fruit & Yoghurt",
      "regularPriceFils": 4800,
      "salePriceFils": 4500,
      "effectivePriceFils": 4500,
      "stockQty": 80,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 2,
      "tags": [
        "18g Protein",
        "Oats",
        "Morning Snack"
      ],
      "coat": "Blueberry yoghurt coat",
      "stageColor": "#d9b8e8",
      "proteinLabel": "18g protein",
      "seoTitle": "Blueberry Oat Protein Pack | Nibbo! UAE",
      "seoDescription": "Toasted oats and whole blueberries pressed into a soft-baked bar under a lilac yoghurt coat. 18g protein.",
      "foilIndex": 2,
      "sortOrder": 2,
      "images": [
        {
          "id": 3,
          "productId": 3,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152220_3a7d4a0b-943e-48dc-8494-1dcbef33688e.png&w=1400&q=85",
          "altText": "Snapped Blueberry Oat protein bar bursting apart with lilac yoghurt splash and whole blueberries",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 3,
          "productId": 3,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-BO-4PK-STD",
          "priceFils": 4500,
          "stockQty": 80,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 7,
          "productId": 3,
          "productTitle": "Blueberry Oat Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 4500,
          "unitPriceFils": 4500,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 8,
          "productId": 3,
          "productTitle": "Blueberry Oat Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 8200,
          "unitPriceFils": 4100,
          "savingsFils": 800,
          "badgeText": "Save AED 8",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 9,
          "productId": 3,
          "productTitle": "Blueberry Oat Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 11900,
          "unitPriceFils": 3967,
          "savingsFils": 1600,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 4,
      "title": "Honey Vanilla Protein Pack",
      "slug": "honey-vanilla",
      "sku": "NIB-HV-4PK",
      "shortDesc": "A soft vanilla nougat centre with wildflower honey, dipped in a golden white-chocolate coat. 20g protein.",
      "description": "Silky, golden, and crowd-pleasing. Soft Madagascan vanilla nougat layered with wildflower honey and dipped in white chocolate for an effortless 20g protein treat. Includes 4 × 45g bars.",
      "ingredients": "Milk protein isolate (36%), white chocolate coating (cocoa butter, whole milk powder, sugar, soya lecithin), wildflower honey (11%), free-range egg white powder, chicory fibre, Madagascan vanilla bean paste (1.2%), sea salt.",
      "allergensHas": "milk, soya, egg",
      "allergensMay": "tree nuts, peanuts",
      "categoryId": 3,
      "categoryName": "Classic Bakery",
      "regularPriceFils": 5000,
      "salePriceFils": null,
      "effectivePriceFils": 5000,
      "stockQty": 110,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 3,
      "tags": [
        "20g Protein",
        "White Chocolate",
        "Honey"
      ],
      "coat": "White chocolate coat",
      "stageColor": "#f6d38a",
      "proteinLabel": "20g protein",
      "seoTitle": "Honey Vanilla Protein Pack | Nibbo! UAE",
      "seoDescription": "A soft vanilla nougat centre with wildflower honey, dipped in a golden white-chocolate coat. 20g protein.",
      "foilIndex": 3,
      "sortOrder": 3,
      "images": [
        {
          "id": 4,
          "productId": 4,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152222_9193f8ad-c6e4-4ba0-9edd-40396148bdfd.png&w=1400&q=85",
          "altText": "Snapped Honey Vanilla protein bar bursting apart with golden honey splash and vanilla bean",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 4,
          "productId": 4,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-HV-4PK-STD",
          "priceFils": 5000,
          "stockQty": 110,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 10,
          "productId": 4,
          "productTitle": "Honey Vanilla Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 11,
          "productId": 4,
          "productTitle": "Honey Vanilla Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 12,
          "productId": 4,
          "productTitle": "Honey Vanilla Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    },
    {
      "id": 5,
      "title": "Cookie Dough Protein Pack",
      "slug": "cookie-dough",
      "sku": "NIB-CD-4PK",
      "shortDesc": "Chunky cookie dough and dark chocolate chips in a dark cocoa coat, with a swirl of vanilla cream. 20g protein.",
      "description": "Dessert energy without the sugar crash. Chunky cookie dough loaded with dark chocolate chips, vanilla cream swirl, and a deep cocoa outer snap. Includes 4 × 45g bars.",
      "ingredients": "Milk & pea protein blend (35%), wheat flour cookie pieces (gluten), dark cocoa coating (cocoa mass, cocoa butter, sugar, soya lecithin), dark chocolate chips (9%), vanilla cream swirl, chicory fibre, butter oil, sea salt.",
      "allergensHas": "gluten, milk, soya",
      "allergensMay": "tree nuts, peanuts",
      "categoryId": 3,
      "categoryName": "Classic Bakery",
      "regularPriceFils": 5500,
      "salePriceFils": 5000,
      "effectivePriceFils": 5000,
      "stockQty": 60,
      "trackInventory": true,
      "status": "active",
      "isFeatured": true,
      "showInHero": true,
      "heroSortOrder": 4,
      "tags": [
        "20g Protein",
        "Dark Cocoa",
        "Limited Batch"
      ],
      "coat": "Dark cocoa coat",
      "stageColor": "#b8ccf0",
      "proteinLabel": "20g protein",
      "seoTitle": "Cookie Dough Protein Pack | Nibbo! UAE",
      "seoDescription": "Chunky cookie dough and dark chocolate chips in a dark cocoa coat, with a swirl of vanilla cream. 20g protein.",
      "foilIndex": 4,
      "sortOrder": 4,
      "images": [
        {
          "id": 5,
          "productId": 5,
          "url": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152224_b85ee631-9a6f-447e-b93a-42fee6e8cd77.png&w=1400&q=85",
          "altText": "Snapped Cookie Dough protein bar bursting apart with vanilla cream swirl and dark chocolate chips",
          "isPrimary": true,
          "sortOrder": 0
        }
      ],
      "variants": [
        {
          "id": 5,
          "productId": 5,
          "name": "Standard Box (4 × 45g)",
          "sku": "NIB-CD-4PK-STD",
          "priceFils": 5000,
          "stockQty": 60,
          "isActive": true,
          "sortOrder": 0
        }
      ],
      "bundles": [
        {
          "id": 13,
          "productId": 5,
          "productTitle": "Cookie Dough Protein Pack",
          "label": "Buy 1 Pack (4 Bars)",
          "quantity": 1,
          "totalPriceFils": 5000,
          "unitPriceFils": 5000,
          "savingsFils": 0,
          "badgeText": "",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 0
        },
        {
          "id": 14,
          "productId": 5,
          "productTitle": "Cookie Dough Protein Pack",
          "label": "Buy 2 Packs (8 Bars)",
          "quantity": 2,
          "totalPriceFils": 9000,
          "unitPriceFils": 4500,
          "savingsFils": 1000,
          "badgeText": "Save AED 10",
          "isPopular": false,
          "isActive": true,
          "sortOrder": 1
        },
        {
          "id": 15,
          "productId": 5,
          "productTitle": "Cookie Dough Protein Pack",
          "label": "Buy 3 Packs (12 Bars)",
          "quantity": 3,
          "totalPriceFils": 13500,
          "unitPriceFils": 4500,
          "savingsFils": 1500,
          "badgeText": "MOST POPULAR",
          "isPopular": true,
          "isActive": true,
          "sortOrder": 2
        }
      ],
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    }
  ],
  "dealSections": [
    {
      "id": 1,
      "title": "Flash Deals — UAE Specials",
      "subtitle": "Limited-time offers with FREE Cash on Delivery & AED 0 shipping across all Emirates.",
      "slotLimit": 5,
      "sortOrder": 0,
      "isActive": true,
      "items": [
        {
          "id": 1,
          "sectionId": 1,
          "productId": 1,
          "slotIndex": 1,
          "dealPriceFils": 4300,
          "badgeText": "HOT DEAL",
          "productTitle": "Strawberry Cocoa Protein Pack",
          "productSlug": "strawberry-cocoa",
          "productImage": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152057_d873c6c0-3b67-489b-841c-9c889f0cfb91.png&w=1400&q=85",
          "regularPriceFils": 5000,
          "effectivePriceFils": 5000,
          "finalDealPriceFils": 4300,
          "savingsFils": 700,
          "stageColor": "#f7bdcb",
          "foilIndex": 0,
          "inStock": true
        },
        {
          "id": 2,
          "sectionId": 1,
          "productId": 2,
          "slotIndex": 2,
          "dealPriceFils": 4300,
          "badgeText": "15% OFF",
          "productTitle": "Toasted Almond Protein Pack",
          "productSlug": "toasted-almond",
          "productImage": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152218_b38d3ab7-7a66-49e6-a39b-1b8f3e3576ac.png&w=1400&q=85",
          "regularPriceFils": 5000,
          "effectivePriceFils": 5000,
          "finalDealPriceFils": 4300,
          "savingsFils": 700,
          "stageColor": "#e8c2a6",
          "foilIndex": 1,
          "inStock": true
        },
        {
          "id": 3,
          "sectionId": 1,
          "productId": 3,
          "slotIndex": 3,
          "dealPriceFils": 4100,
          "badgeText": "15% OFF",
          "productTitle": "Blueberry Oat Protein Pack",
          "productSlug": "blueberry-oat",
          "productImage": "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261213_152220_3a7d4a0b-943e-48dc-8494-1dcbef33688e.png&w=1400&q=85",
          "regularPriceFils": 4800,
          "effectivePriceFils": 4500,
          "finalDealPriceFils": 4100,
          "savingsFils": 700,
          "stageColor": "#d9b8e8",
          "foilIndex": 2,
          "inStock": true
        }
      ],
      "isFull": false,
      "createdAt": "2026-12-25 06:07:30",
      "updatedAt": "2026-12-25 06:07:30"
    }
  ],
  "bestSellerIds": []
};
