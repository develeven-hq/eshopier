import { sql } from 'drizzle-orm';
import { getDb } from '../src/db';
import {
  categories,
  categoryTranslations,
  coupons,
  digitalAssets,
  fulfillmentGroups,
  fxRates,
  inventoryItems,
  orderItems,
  orders,
  productMedia,
  products,
  productTranslations,
  productVariants,
  reviews,
  searchQueryLogs,
  shipmentEvents,
  shipments,
  shippingZones,
  storeSettings,
  variantPrices,
} from '../src/db/schema';
import { assignUserRoleByEmail, getAuthHandler } from '../src/modules/identity';

const FX_SEED = [
  { currencyCode: 'USD' as const, rateMicros: 1_000_000 },
  { currencyCode: 'BDT' as const, rateMicros: 120_000_000 },
  { currencyCode: 'EUR' as const, rateMicros: 920_000 },
  { currencyCode: 'GBP' as const, rateMicros: 790_000 },
];

const CATEGORIES_SEED = [
  {
    id: 'cat_keyboards',
    slug: 'keyboards-input',
    sortOrder: 1,
    en: {
      name: 'Keyboards & Input',
      description: 'CNC-milled mechanical keyboards and tactile control surfaces.',
    },
    bn: {
      name: 'কিবোর্ড ও ইনপুট',
      description: 'CNC-মিলড মেকানিক্যাল কিবোর্ড ও ট্যাকটাইল কন্ট্রোল হার্ডওয়্যার।',
    },
  },
  {
    id: 'cat_audio',
    slug: 'audio-acoustics',
    sortOrder: 2,
    en: {
      name: 'Audio & Acoustics',
      description: 'Studio nearfield monitors and open-back reference headphones.',
    },
    bn: {
      name: 'অডিও ও অ্যাকোস্টিকস',
      description: 'স্টুডিও নিয়ারফিল্ড মনিটর ও ওপেন-ব্যাক রেফারেন্স হেডফোন।',
    },
  },
  {
    id: 'cat_desk',
    slug: 'desk-architecture',
    sortOrder: 3,
    en: {
      name: 'Desk Architecture',
      description: 'Task lighting, acoustic felt mats, and workspace essentials.',
    },
    bn: {
      name: 'ডেস্ক আর্কিটেকচার',
      description: 'টাস্ক লাইটিং, অ্যাকোস্টিক ফেল্ট ম্যাট ও ওয়ার্কস্পেস উপকরণ।',
    },
  },
  {
    id: 'cat_capture',
    slug: 'power-docks-capture',
    sortOrder: 4,
    en: {
      name: 'Power, Docks & Capture',
      description: 'Thunderbolt docks, GaN power blocks, 4K cameras, and Qi2 stands.',
    },
    bn: {
      name: 'পাওয়ার, ডক ও ক্যাপচার',
      description: 'থান্ডারবোল্ট ডক, GaN পাওয়ার স্টেশন, ৪K ক্যামেরা ও Qi2 চার্জিং স্ট্যান্ড।',
    },
  },
  {
    id: 'cat_digital',
    slug: 'digital-systems',
    sortOrder: 5,
    en: {
      name: 'UI & Design Systems',
      description: 'Instant-download UI kits, motion curves, icon sets, and deck systems.',
    },
    bn: {
      name: 'UI ও ডিজাইন সিস্টেম',
      description: 'ইনস্ট্যান্ট ডাউনলোডযোগ্য UI কিট, মোশন কার্ভ, আইকন সেট ও প্রেজেন্টেশন সিস্টেম।',
    },
  },
  {
    id: 'cat_creator_digital',
    slug: 'creator-media-guides',
    sortOrder: 6,
    en: {
      name: 'Creator Media & Guides',
      description: 'Cinema LUTs, studio SFX packs, architectural blueprints, and manuals.',
    },
    bn: {
      name: 'ক্রিয়েটর মিডিয়া ও গাইড',
      description: 'সিনেমা LUT, স্টুডিও SFX প্যাক, ডেস্ক ব্লুপ্রিন্ট ও ইঞ্জিনিয়ারিং ম্যানুয়াল।',
    },
  },
];

interface SeedVariant {
  id: string;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  isDefault: boolean;
  weightGrams?: number;
  digitalFileSizeLabel?: string;
  digitalFormat?: string;
  onHand?: number;
  prices: {
    USD: number;
    BDT: number;
    EUR: number;
    GBP: number;
    compareAtUSD?: number;
    compareAtBDT?: number;
  };
}

interface SeedProduct {
  id: string;
  slug: string;
  categoryId: string;
  type: 'PHYSICAL' | 'DIGITAL';
  featured: boolean;
  brand: string;
  badgeLabel: string | null;
  imageUrl: string;
  specs: Record<string, string>;
  en: {
    title: string;
    subtitle: string;
    description: string;
    tags: string[];
  };
  bn: {
    title: string;
    subtitle: string;
    description: string;
    tags: string[];
  };
  variants: SeedVariant[];
  reviews: Array<{
    id: string;
    authorName: string;
    rating: number;
    title: string;
    body: string;
  }>;
}

const PRODUCTS_SEED: SeedProduct[] = [
  {
    id: 'prod_k75',
    slug: 'k-75-machined-keyboard',
    categoryId: 'cat_keyboards',
    type: 'PHYSICAL',
    featured: true,
    brand: 'DevEleven Lab',
    badgeLabel: 'FLAGSHIP',
    imageUrl: '/products/k-75-keyboard.jpg',
    specs: {
      Chassis: '6063 CNC Aluminum',
      Layout: '75% (82 Keys)',
      Mount: 'Silicone Gasket',
      PCB: 'Hot-Swap South-Facing, QMK/VIA',
      Weight: '1,480 g',
    },
    en: {
      title: 'K-75 Machined Keyboard',
      subtitle: 'CNC aluminum 75% chassis with gasket mount and QMK/VIA firmware.',
      description:
        'Milled from a single billet of 6063 aluminum and bead-blasted for a matte architectural finish. Engineered for acoustic clarity with dual-layer Poron dampening and south-facing hot-swap sockets.',
      tags: ['keyboard', 'mechanical', 'aluminum', 'desk', 'hardware'],
    },
    bn: {
      title: 'K-75 মেশিন্ড কিবোর্ড',
      subtitle: 'CNC অ্যালুমিনিয়াম ৭৫% চেসিস, গ্যাসকেট মাউন্ট ও QMK/VIA ফার্মওয়্যার।',
      description:
        'সলিড ৬০৬৩ অ্যালুমিনিয়াম থেকে মিলড এবং ম্যাট ফিনিশে তৈরি। ডুয়াল-লেয়ার Poron ড্যাম্পেনিং এবং হট-সোয়্যাপ সকেটের কারণে দীর্ঘসময় টাইপিংয়ে নিখুঁত অ্যাকোস্টিক অনুভূতি দেয়।',
      tags: ['কিবোর্ড', 'মেকানিক্যাল', 'অ্যালুমিনিয়াম', 'হার্ডওয়্যার'],
    },
    variants: [
      {
        id: 'var_k75_graphite_lin',
        sku: 'K75-GRP-LIN',
        name: 'Graphite / Linear 45g',
        attributes: { Finish: 'Graphite', Switch: 'Linear 45g' },
        isDefault: true,
        weightGrams: 1480,
        onHand: 18,
        prices: { USD: 21900, BDT: 2499000, EUR: 20500, GBP: 17500, compareAtUSD: 24900, compareAtBDT: 2799000 },
      },
      {
        id: 'var_k75_silver_tac',
        sku: 'K75-SLV-TAC',
        name: 'Anodized Silver / Tactile 55g',
        attributes: { Finish: 'Anodized Silver', Switch: 'Tactile 55g' },
        isDefault: false,
        weightGrams: 1480,
        onHand: 4,
        prices: { USD: 22900, BDT: 2599000, EUR: 21500, GBP: 18200 },
      },
    ],
    reviews: [
      {
        id: 'rev_k75_1',
        authorName: 'Rafiq Ahmed',
        rating: 5,
        title: 'Solid acoustic profile out of the box',
        body: 'Zero ping, dense aluminum feel, and QMK remapping worked immediately on Linux.',
      },
    ],
  },
  {
    id: 'prod_m01',
    slug: 'm-01-studio-monitors',
    categoryId: 'cat_audio',
    type: 'PHYSICAL',
    featured: true,
    brand: 'Forma Audio',
    badgeLabel: 'STUDIO',
    imageUrl: '/products/m-01-monitors.jpg',
    specs: {
      Drivers: '4.5" Woofer / 1" Silk Dome',
      Response: '48 Hz – 24 kHz (±3 dB)',
      Amplification: '110W Class-D Bi-Amp',
      Inputs: 'Balanced TRS, RCA',
    },
    en: {
      title: 'M-01 Nearfield Studio Pair',
      subtitle: 'Bi-amplified 110W reference monitors calibrated for compact desks.',
      description:
        'Flat response tuned specifically for untreated home studios and editing suites. Front-ported enclosures allow flush wall placement without low-end buildup.',
      tags: ['audio', 'speakers', 'monitors', 'studio'],
    },
    bn: {
      title: 'M-01 নিয়ারফিল্ড স্টুডিও পেয়ার',
      subtitle: 'ছোট ডেস্কের জন্য ক্যালিব্রেটেড ১১০ ওয়াট বাই-অ্যাম্প রেফারেন্স মনিটর।',
      description:
        'হোম স্টুডিও ও ভিডিও এডিটিং ডেস্কের জন্য ফ্ল্যাট ফ্রিকোয়েন্সি টিউনিংসহ ডিজাইন করা। ফ্রন্ট-পোর্টেড হওয়ায় দেয়ালের কাছাকাছি রাখলেও ব্যাস বিকৃত হয় না।',
      tags: ['অডিও', 'স্পিকার', 'মনিটর', 'স্টুডিও'],
    },
    variants: [
      {
        id: 'var_m01_black',
        sku: 'M01-BLK-PAIR',
        name: 'Matte Obsidian (Pair)',
        attributes: { Finish: 'Matte Obsidian' },
        isDefault: true,
        weightGrams: 5400,
        onHand: 11,
        prices: { USD: 34900, BDT: 3999000, EUR: 32500, GBP: 27900 },
      },
      {
        id: 'var_m01_stone',
        sku: 'M01-STN-PAIR',
        name: 'Warm Stone (Pair)',
        attributes: { Finish: 'Warm Stone' },
        isDefault: false,
        weightGrams: 5400,
        onHand: 3,
        prices: { USD: 35900, BDT: 4099000, EUR: 33500, GBP: 28900 },
      },
    ],
    reviews: [
      {
        id: 'rev_m01_1',
        authorName: 'Nadia Chowdhury',
        rating: 5,
        title: 'Clean stereo imaging for dialogue edits',
        body: 'Replaced larger 7-inch speakers and immediately gained cleaner desk depth.',
      },
    ],
  },
  {
    id: 'prod_l04',
    slug: 'l-04-cantilever-desk-lamp',
    categoryId: 'cat_desk',
    type: 'PHYSICAL',
    featured: true,
    brand: 'Nordic Form',
    badgeLabel: null,
    imageUrl: '/products/l-04-desk-lamp.jpg',
    specs: {
      CRI: '97+ Full Spectrum LED',
      ColorTemp: '2700K – 5000K Stepless',
      Base: '2.1 kg Powder-Coated Steel',
      Reach: '480 mm Cantilever Arm',
    },
    en: {
      title: 'L-04 Cantilever Task Lamp',
      subtitle: 'Weighted architectural lighting with CRI 97+ glare-free optics.',
      description:
        'Counterbalanced aluminum arm paired with a stepless rotary dimmer and warm-to-daylight color tuning. Built to illuminate physical sketches without screen glare.',
      tags: ['lamp', 'lighting', 'desk', 'workspace'],
    },
    bn: {
      title: 'L-04 ক্যান্টিলিভার টাস্ক ল্যাম্প',
      subtitle: 'CRI ৯৭+ গ্লেয়ার-ফ্রি অপটিক্স ও ওয়েটেড স্টিল বেসের ডেস্ক লাইট।',
      description:
        'ব্যালান্সড অ্যালুমিনিয়াম আর্ম ও স্টেপলেস রোটারি ডিমারসহ তৈরি। মনিটরে কোনো রিফ্লেকশন না ফেলে পুরো ডেস্কজুড়ে আরামদায়ক আলো ছড়িয়ে দেয়।',
      tags: ['ল্যাম্প', 'লাইটিং', 'ডেস্ক', 'ওয়ার্কস্পেস'],
    },
    variants: [
      {
        id: 'var_l04_obsidian',
        sku: 'L04-OBS',
        name: 'Obsidian Black',
        attributes: { Finish: 'Obsidian' },
        isDefault: true,
        weightGrams: 2100,
        onHand: 15,
        prices: { USD: 12900, BDT: 1450000, EUR: 11900, GBP: 10200 },
      },
      {
        id: 'var_l04_raw',
        sku: 'L04-ALU',
        name: 'Brushed Aluminum',
        attributes: { Finish: 'Brushed Aluminum' },
        isDefault: false,
        weightGrams: 2100,
        onHand: 9,
        prices: { USD: 13900, BDT: 1550000, EUR: 12900, GBP: 10900 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_d02',
    slug: 'd-02-merino-desk-mat',
    categoryId: 'cat_desk',
    type: 'PHYSICAL',
    featured: false,
    brand: 'Nordic Form',
    badgeLabel: null,
    imageUrl: '/products/d-02-desk-mat.jpg',
    specs: {
      Dimensions: '900 × 400 × 4 mm',
      Material: 'Merino Wool Felt + Full-Grain Trim',
      Backing: 'Natural Latex Grip',
    },
    en: {
      title: 'D-02 Merino Felt Desk Mat',
      subtitle: 'Acoustic 4mm wool felt surface sized for full dual-device setups.',
      description:
        'Dampens keyboard resonance while defining a calm visual boundary on wood or metal desks. Stitched leather edge prevents fraying over years of daily use.',
      tags: ['desk mat', 'felt', 'acoustic', 'workspace'],
    },
    bn: {
      title: 'D-02 মেরিনো ফেল্ট ডেস্ক ম্যাট',
      subtitle: 'কি-বোর্ডের শব্দ কমানোর জন্য ৪মিমি উলের অ্যাকোস্টিক ডেস্ক ম্যাট।',
      description:
        'কাঠ বা মেটাল ডেস্কে কিবোর্ডের ভাইব্রেশন শোষণ করে এবং কাজের জায়গায় পরিচ্ছন্ন ফ্রেম তৈরি করে।',
      tags: ['ডেস্ক ম্যাট', 'ফেল্ট', 'অ্যাকোস্টিক'],
    },
    variants: [
      {
        id: 'var_d02_charcoal',
        sku: 'D02-CHR-LG',
        name: 'Charcoal / Large (900×400)',
        attributes: { Color: 'Charcoal', Size: 'Large' },
        isDefault: true,
        weightGrams: 460,
        onHand: 34,
        prices: { USD: 5900, BDT: 650000, EUR: 5500, GBP: 4700 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_h12',
    slug: 'h-12-open-back-headphones',
    categoryId: 'cat_audio',
    type: 'PHYSICAL',
    featured: false,
    brand: 'Forma Audio',
    badgeLabel: 'LOW STOCK',
    imageUrl: '/products/h-12-headphones.jpg',
    specs: {
      Driver: '45mm Planar Magnetic',
      Impedance: '120 Ohm',
      Weight: '260 g',
      Cable: 'Detachable 3.5mm + 6.35mm Adapter',
    },
    en: {
      title: 'H-12 Open-Back Reference',
      subtitle: 'Featherweight planar magnetic headphones for extended mixing sessions.',
      description:
        'Designed with a breathable velour suspension band and zero-clamp spring steel yoke for effortless multi-hour comfort.',
      tags: ['headphones', 'audio', 'planar', 'reference'],
    },
    bn: {
      title: 'H-12 ওপেন-ব্যাক রেফারেন্স হেডফোন',
      subtitle: 'দীর্ঘ মিক্সিং ও লিসেনিং সেশনের জন্য হালকা প্ল্যানার ম্যাগনেটিক হেডফোন।',
      description:
        'ব্রিথেবল ভেল্যুর ইয়ারপ্যাড ও স্প্রিং স্টিল ইয়োকে তৈরি—ঘণ্টার পর ঘণ্টা ব্যবহারেও আরামদায়ক ফিট।',
      tags: ['হেডফোন', 'অডিও', 'রেফারেন্স'],
    },
    variants: [
      {
        id: 'var_h12_std',
        sku: 'H12-OBS-120',
        name: 'Obsidian / 120 Ohm',
        attributes: { Finish: 'Obsidian', Impedance: '120 Ohm' },
        isDefault: true,
        weightGrams: 260,
        onHand: 3,
        prices: { USD: 27900, BDT: 3199000, EUR: 25900, GBP: 22500 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_monolith',
    slug: 'monolith-ui-system-v3',
    categoryId: 'cat_digital',
    type: 'DIGITAL',
    featured: true,
    brand: 'DevEleven Press',
    badgeLabel: 'INSTANT',
    imageUrl: '/products/monolith-ui-kit.jpg',
    specs: {
      Components: '420+ Auto-Layout Primitives',
      Formats: 'Figma (.fig) + CSS Tokens + JSON',
      Themes: 'Light & Dark Parity',
      License: 'Commercial Single / Team',
    },
    en: {
      title: 'Monolith UI System v3',
      subtitle: 'Editorial component library and design token kit for product teams.',
      description:
        'Built from production SaaS and commerce systems with strict 4/8px spacing discipline, accessible contrast pairs, and Tailwind v4 ready CSS token exports.',
      tags: ['digital', 'figma', 'ui kit', 'design system', 'tokens'],
    },
    bn: {
      title: 'মনোলিথ UI সিস্টেম v3',
      subtitle: 'প্রোডাক্ট টিমের জন্য এডিটোরিয়াল কম্পোনেন্ট লাইব্রেরি ও ডিজাইন টোকেন কিট।',
      description:
        'স্ট্রিক্ট ৪/৮px স্পেসিং সিস্টেম, লাইট/ডার্ক থিম প্যারিটি এবং Tailwind v4 উপযোগী CSS টোকেন এক্সপোর্টসহ ইনস্ট্যান্ট ডাউনলোডযোগ্য ডিজাইন সিস্টেম।',
      tags: ['ডিজিটাল', 'ফিগমা', 'ডিজাইন সিস্টেম', 'টোকেন'],
    },
    variants: [
      {
        id: 'var_mono_solo',
        sku: 'DIG-MONO-SOLO',
        name: 'Solo Builder License',
        attributes: { License: 'Solo (1 seat)' },
        isDefault: true,
        digitalFileSizeLabel: '148 MB',
        digitalFormat: '.FIG / .JSON / .CSS',
        prices: { USD: 6900, BDT: 790000, EUR: 6400, GBP: 5500, compareAtUSD: 8900, compareAtBDT: 990000 },
      },
      {
        id: 'var_mono_team',
        sku: 'DIG-MONO-TEAM',
        name: 'Studio Team License',
        attributes: { License: 'Team (up to 10 seats)' },
        isDefault: false,
        digitalFileSizeLabel: '148 MB',
        digitalFormat: '.FIG / .JSON / .CSS',
        prices: { USD: 18900, BDT: 2150000, EUR: 17500, GBP: 14900 },
      },
    ],
    reviews: [
      {
        id: 'rev_mono_1',
        authorName: 'Tariq Hassan',
        rating: 5,
        title: 'Cleanest token naming I have used',
        body: 'Dropped the CSS tokens straight into Next.js and Tailwind v4 in under ten minutes.',
      },
    ],
  },
  {
    id: 'prod_cinelog',
    slug: 'cinelog-raw-lut-suite',
    categoryId: 'cat_creator_digital',
    type: 'DIGITAL',
    featured: false,
    brand: 'DevEleven Press',
    badgeLabel: 'INSTANT',
    imageUrl: '/products/cinelog-raw-luts.svg',
    specs: {
      Profiles: 'S-Log3, C-Log2, V-Log, Rec.709',
      Precision: '65-Point 3D LUT (.cube)',
      Count: '24 Graded Looks + Conversion LUTs',
    },
    en: {
      title: 'CineLog RAW LUT Suite',
      subtitle: '24 calibrated 65-point filmic color grades for hardware creators.',
      description:
        'Restrained neutral skin tones and matte shadow roll-off crafted for studio product films, architectural walkthroughs, and desk documentaries.',
      tags: ['digital', 'luts', 'video', 'color grading', 'creator'],
    },
    bn: {
      title: 'CineLog RAW LUT স্যুট',
      subtitle: 'ক্রিয়েটরদের জন্য ২৪টি ক্যালিব্রেটেড ৬৫-পয়েন্ট ফিল্মিক কালার LUT।',
      description:
        'প্রোডাক্ট ফিল্ম ও স্টুডিও ভিডিওর জন্য ন্যাচারাল স্কিন-টোন ও ম্যাট শ্যাডো গ্রেডিংয়ের প্রোডাকশন LUT কালেকশন।',
      tags: ['ডিজিটাল', 'LUT', 'ভিডিও', 'কালার গ্রেডিং'],
    },
    variants: [
      {
        id: 'var_cinelog_std',
        sku: 'DIG-CLOG-24',
        name: 'Complete 24-LUT Bundle',
        attributes: { Format: '65-Point .CUBE' },
        isDefault: true,
        digitalFileSizeLabel: '62 MB',
        digitalFormat: '.CUBE + PDF Guide',
        prices: { USD: 3900, BDT: 450000, EUR: 3600, GBP: 3100 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_manual',
    slug: 'production-systems-field-manual',
    categoryId: 'cat_creator_digital',
    type: 'DIGITAL',
    featured: true,
    brand: 'DevEleven Press',
    badgeLabel: 'EDITION 02',
    imageUrl: '/products/systems-field-manual.jpg',
    specs: {
      Length: '312 Pages, Illustrated',
      Formats: 'PDF + EPUB (DRM-Free)',
      Updates: 'Lifetime Edition Updates',
    },
    en: {
      title: 'Production Systems Field Manual',
      subtitle: 'Architectural handbook for modular monoliths, payments, and AI search.',
      description:
        'A concise, zero-fluff engineering reference covering database state machines, idempotent checkouts, hybrid pgvector retrieval, and clean repository boundaries.',
      tags: ['digital', 'ebook', 'architecture', 'engineering', 'guide'],
    },
    bn: {
      title: 'প্রোডাকশন সিস্টেমস ফিল্ড ম্যানুয়াল',
      subtitle: 'মডুলার মনোলিথ, পেমেন্ট ও AI সার্চ নিয়ে ৩১২ পৃষ্ঠার ইঞ্জিনিয়ারিং গাইড।',
      description:
        'ডেটাবেস স্টেট মেশিন, আইডেমপোটেন্ট চেকআউট, হাইব্রিড pgvector সার্চ ও ক্লিন রিপোজিটরি আর্কিটেকচারের প্র্যাকটিক্যাল হ্যান্ডবুক।',
      tags: ['ডিজিটাল', 'ইবুক', 'আর্কিটেকচার', 'ইঞ্জিনিয়ারিং'],
    },
    variants: [
      {
        id: 'var_manual_std',
        sku: 'DIG-MAN-ED2',
        name: 'Edition 02 (PDF + EPUB)',
        attributes: { Format: 'PDF + EPUB' },
        isDefault: true,
        digitalFileSizeLabel: '28 MB',
        digitalFormat: 'PDF / EPUB',
        prices: { USD: 2900, BDT: 320000, EUR: 2700, GBP: 2300 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_s08',
    slug: 's-08-usb-audio-interface',
    categoryId: 'cat_audio',
    type: 'PHYSICAL',
    featured: true,
    brand: 'Forma Audio',
    badgeLabel: 'NEW',
    imageUrl: '/products/s-08-audio-interface.jpg',
    specs: {
      Conversion: '32-bit / 192 kHz DAC + ADC',
      Preamps: '2× Ultra-Low-Noise Mic/Line',
      Connectivity: 'USB-C Bus Powered',
      Chassis: 'Anodized 6063 Aluminum',
    },
    en: {
      title: 'S-08 Studio Audio Interface',
      subtitle: 'Compact 2×2 USB-C interface with a machined tactile monitor dial.',
      description:
        'Built for crisp voiceovers, acoustic tracking, and zero-latency studio monitoring. Features a weighted knurled volume encoder and discreet front-panel metering.',
      tags: ['audio', 'interface', 'usb-c', 'dac', 'studio', 'recording'],
    },
    bn: {
      title: 'S-08 স্টুডিও অডিও ইন্টারফেস',
      subtitle: 'মেশিন্ড রোটারি ডায়ালসহ কমপ্যাক্ট ২×২ USB-C অডিও ইন্টারফেস।',
      description:
        'ভয়েসওভার, রেকর্ডিং ও জিরো-ল্যাটেন্সি মনিটরিংয়ের জন্য তৈরি। ভারী অ্যালুমিনিয়াম ভলিউম ডায়াল ও পরিচ্ছন্ন মিটারিং সুবিধা রয়েছে।',
      tags: ['অডিও', 'ইন্টারফেস', 'স্টুডিও', 'রেকর্ডিং'],
    },
    variants: [
      {
        id: 'var_s08_graphite',
        sku: 'S08-GRP-2X2',
        name: 'Graphite 2×2',
        attributes: { Finish: 'Graphite' },
        isDefault: true,
        weightGrams: 720,
        onHand: 14,
        prices: { USD: 24900, BDT: 2890000, EUR: 22900, GBP: 19900 },
      },
      {
        id: 'var_s08_silver',
        sku: 'S08-SLV-2X2',
        name: 'Brushed Silver 2×2',
        attributes: { Finish: 'Brushed Silver' },
        isDefault: false,
        weightGrams: 720,
        onHand: 6,
        prices: { USD: 25900, BDT: 2990000, EUR: 23900, GBP: 20500 },
      },
    ],
    reviews: [
      {
        id: 'rev_s08_1',
        authorName: 'Imran Mahmud',
        rating: 5,
        title: 'Whisper-quiet preamps and tank-like dial',
        body: 'The weighted encoder makes headphone volume adjustments effortless during editing.',
      },
    ],
  },
  {
    id: 'prod_r03',
    slug: 'r-03-tactile-macro-dial',
    categoryId: 'cat_keyboards',
    type: 'PHYSICAL',
    featured: true,
    brand: 'DevEleven Lab',
    badgeLabel: 'CREATOR',
    imageUrl: '/products/r-03-macro-dial.jpg',
    specs: {
      Encoder: 'Stepless Magnetic Hall-Effect Dial',
      Keys: '4× Hot-Swap Programmable Switches',
      Battery: '60 Days via USB-C / Bluetooth 5.3',
      Body: 'Solid CNC Billet Aluminum',
    },
    en: {
      title: 'R-03 Precision Macro Dial',
      subtitle: 'Wireless rotary controller and 4-key pad for timelines and CAD.',
      description:
        'Scrub video timelines, brush sizes, and Figma zoom with effortless magnetic resistance. Remap every detent and key layer wirelessly via web configurator.',
      tags: ['macro', 'dial', 'keyboard', 'creator', 'editing', 'wireless'],
    },
    bn: {
      title: 'R-03 প্রিসিশন ম্যাক্রো ডায়াল',
      subtitle: 'ভিডিও এডিটিং ও CAD কাজের জন্য ওয়্যারলেস রোটারি ডায়াল ও ৪-কী প্যাড।',
      description:
        'ভিডিও টাইমলাইন, ব্রাশ সাইজ ও জুম নিখুঁতভাবে কন্ট্রোল করার জন্য ম্যাগনেটিক এনকোডার ও প্রোগ্রামেবল কীসহ তৈরি।',
      tags: ['ম্যাক্রো', 'ডায়াল', 'কিবোর্ড', 'এডিটিং'],
    },
    variants: [
      {
        id: 'var_r03_obsidian',
        sku: 'R03-OBS',
        name: 'Obsidian Matte',
        attributes: { Finish: 'Obsidian Matte' },
        isDefault: true,
        weightGrams: 490,
        onHand: 22,
        prices: { USD: 13900, BDT: 1590000, EUR: 12900, GBP: 10900 },
      },
      {
        id: 'var_r03_raw',
        sku: 'R03-RAW',
        name: 'Raw Aluminum',
        attributes: { Finish: 'Raw Aluminum' },
        isDefault: false,
        weightGrams: 490,
        onHand: 8,
        prices: { USD: 14900, BDT: 1690000, EUR: 13900, GBP: 11900 },
      },
    ],
    reviews: [
      {
        id: 'rev_r03_1',
        authorName: 'Farhana Karim',
        rating: 5,
        title: 'Game changer for color grading timelines',
        body: 'Pairing it next to the K-75 cleaned up half the keyboard shortcuts I used to remember.',
      },
    ],
  },
  {
    id: 'prod_p05',
    slug: 'p-05-aluminum-laptop-stand',
    categoryId: 'cat_desk',
    type: 'PHYSICAL',
    featured: false,
    brand: 'Nordic Form',
    badgeLabel: null,
    imageUrl: '/products/p-05-laptop-stand.jpg',
    specs: {
      Material: '5mm Bead-Blasted Aluminum',
      Compatibility: '13" to 16" Laptops',
      Elevation: '145 mm Ergonomic Lift',
      Pads: 'Flush Matte Silicone Grip',
    },
    en: {
      title: 'P-05 Machined Laptop Stand',
      subtitle: 'Single-sheet anodized aluminum stand with passive airflow design.',
      description:
        'Elevates your screen to eye level while leaving generous room underneath for a keyboard or audio interface. Weighted curvature keeps typing wobble-free.',
      tags: ['laptop stand', 'desk', 'aluminum', 'ergonomic', 'workspace'],
    },
    bn: {
      title: 'P-05 মেশিন্ড ল্যাপটপ স্ট্যান্ড',
      subtitle: 'প্যাসিভ এয়ারফ্লো ডিজাইনের সিঙ্গেল-শিট অ্যানোডাইজড অ্যালুমিনিয়াম স্ট্যান্ড।',
      description:
        'স্ক্রিনকে চোখের লেভেলে রেখে আরামদায়ক ভঙ্গিতে কাজের সুযোগ দেয় এবং নিচে কিবোর্ড বা এক্সেসরিজ রাখার জায়গা তৈরি করে।',
      tags: ['ল্যাপটপ স্ট্যান্ড', 'ডেস্ক', 'অ্যালুমিনিয়াম'],
    },
    variants: [
      {
        id: 'var_p05_graphite',
        sku: 'P05-GRP',
        name: 'Space Graphite',
        attributes: { Finish: 'Space Graphite' },
        isDefault: true,
        weightGrams: 1180,
        onHand: 19,
        prices: { USD: 8900, BDT: 990000, EUR: 8200, GBP: 7100 },
      },
      {
        id: 'var_p05_silver',
        sku: 'P05-SLV',
        name: 'Natural Silver',
        attributes: { Finish: 'Natural Silver' },
        isDefault: false,
        weightGrams: 1180,
        onHand: 12,
        prices: { USD: 8900, BDT: 990000, EUR: 8200, GBP: 7100 },
      },
    ],
    reviews: [
      {
        id: 'rev_p05_1',
        authorName: 'Sajid Rahman',
        rating: 5,
        title: 'Matches my desk lamp and feels rock solid',
        body: 'Zero flex even with a 16-inch workstation laptop resting on it all day.',
      },
    ],
  },
  {
    id: 'prod_motion',
    slug: 'motion-primitives-kit',
    categoryId: 'cat_digital',
    type: 'DIGITAL',
    featured: true,
    brand: 'DevEleven Press',
    badgeLabel: 'INSTANT',
    imageUrl: '/products/motion-primitives-kit.jpg',
    specs: {
      Presets: '84 Spring & Bezier Transitions',
      Formats: 'React/Framer + CSS Keyframes + Figma',
      Accessibility: 'Reduced-Motion Safe Defaults',
      License: 'Commercial Solo / Studio',
    },
    en: {
      title: 'Motion Primitives — UI Animation Kit',
      subtitle: 'Tasteful micro-interactions and physics curves for modern web apps.',
      description:
        'A restrained collection of entrance, drawer, tab, and state-change transitions tuned for calm product interfaces without sluggish or noisy effects.',
      tags: ['digital', 'animation', 'motion', 'ui kit', 'react', 'figma'],
    },
    bn: {
      title: 'মোশন প্রিমিটিভস — UI অ্যানিমেশন কিট',
      subtitle: 'আধুনিক ওয়েব অ্যাপের জন্য মার্জিত মাইক্রো-ইন্টারঅ্যাকশন ও ফিজিক্স কার্ভ।',
      description:
        'ড্রয়ার, ট্যাব, কার্ড ও স্টেট-চেঞ্জের জন্য ৮৪টি প্রোডাকশন-রেডি ট্রানজিশন যা ভারী ইফেক্ট ছাড়াই প্রোডাক্টকে প্রাণবন্ত করে।',
      tags: ['ডিজিটাল', 'অ্যানিমেশন', 'UI কিট', 'ফিগমা'],
    },
    variants: [
      {
        id: 'var_motion_solo',
        sku: 'DIG-MOT-SOLO',
        name: 'Solo License',
        attributes: { License: 'Solo (1 seat)' },
        isDefault: true,
        digitalFileSizeLabel: '44 MB',
        digitalFormat: '.TSX / .CSS / .FIG',
        prices: { USD: 5900, BDT: 650000, EUR: 5500, GBP: 4700 },
      },
      {
        id: 'var_motion_team',
        sku: 'DIG-MOT-TEAM',
        name: 'Studio License',
        attributes: { License: 'Studio (up to 10 seats)' },
        isDefault: false,
        digitalFileSizeLabel: '44 MB',
        digitalFormat: '.TSX / .CSS / .FIG',
        prices: { USD: 14900, BDT: 1650000, EUR: 13900, GBP: 11900 },
      },
    ],
    reviews: [
      {
        id: 'rev_motion_1',
        authorName: 'Mehedi Hasan',
        rating: 5,
        title: 'Subtle transitions that feel expensive',
        body: 'Everything feels crisp and responsive instead of bouncy or over-animated.',
      },
    ],
  },
  {
    id: 'prod_m06',
    slug: 'm-06-wireless-precision-mouse',
    categoryId: 'cat_keyboards',
    type: 'PHYSICAL',
    featured: false,
    brand: 'DevEleven Lab',
    badgeLabel: 'NEW',
    imageUrl: '/products/m-06-mouse.svg',
    specs: {
      Sensor: '26,000 DPI Optical Precision',
      Wheel: 'Mag-Ratchet Machined Aluminum',
      Weight: '82 g Balanced Chassis',
      Connectivity: '2.4 GHz Dongle / Bluetooth 5.3 / USB-C',
    },
    en: {
      title: 'M-06 Sculpted Wireless Mouse',
      subtitle: 'Ergonomic matte graphite mouse with a machined aluminum scroll wheel.',
      description:
        'Contoured for low-fatigue 10-hour studio work across design canvases and code editors. Switches seamlessly between three paired machines with zero wake lag.',
      tags: ['mouse', 'wireless', 'ergonomic', 'input', 'desk', 'hardware'],
    },
    bn: {
      title: 'M-06 স্কাল্পটেড ওয়্যারলেস মাউস',
      subtitle: 'মেশিন্ড অ্যালুমিনিয়াম স্ক্রল হুইলসহ এরগোনোমিক ম্যাট গ্রাফাইট মাউস।',
      description:
        'দীর্ঘসময় ডিজাইন ও কোডিংয়ের জন্য আরামদায়ক গ্রিপ। তিনটি ডিভাইসের মধ্যে মুহূর্তেই সুইচ করা যায় এবং ব্যাটারি ব্যাকআপ দারুণ।',
      tags: ['মাউস', 'ওয়্যারলেস', 'এরগোনোমিক', 'হার্ডওয়্যার'],
    },
    variants: [
      {
        id: 'var_m06_graphite',
        sku: 'M06-GRP',
        name: 'Graphite Matte',
        attributes: { Finish: 'Graphite Matte' },
        isDefault: true,
        weightGrams: 82,
        onHand: 28,
        prices: { USD: 11900, BDT: 1350000, EUR: 10900, GBP: 9500, compareAtUSD: 13900, compareAtBDT: 1550000 },
      },
      {
        id: 'var_m06_stone',
        sku: 'M06-STN',
        name: 'Warm Stone',
        attributes: { Finish: 'Warm Stone' },
        isDefault: false,
        weightGrams: 82,
        onHand: 11,
        prices: { USD: 11900, BDT: 1350000, EUR: 10900, GBP: 9500 },
      },
    ],
    reviews: [
      {
        id: 'rev_m06_1',
        authorName: 'Arif Chowdhury',
        rating: 5,
        title: 'Scroll wheel feels like precision hardware',
        body: 'Tracks smoothly on wood and felt desk mats without skipping a single pixel.',
      },
    ],
  },
  {
    id: 'prod_n20',
    slug: 'n-20-wireless-numpad',
    categoryId: 'cat_keyboards',
    type: 'PHYSICAL',
    featured: false,
    brand: 'DevEleven Lab',
    badgeLabel: null,
    imageUrl: '/products/n-20-numpad.svg',
    specs: {
      Chassis: '6063 CNC Aluminum',
      Layout: '20 Keys + Rotary Encoder',
      Firmware: 'QMK / VIA Programmable',
      Battery: '45 Days Wireless (2000 mAh)',
    },
    en: {
      title: 'N-20 Wireless Mechanical Numpad',
      subtitle: 'CNC companion keypad built to match the K-75 keyboard profile.',
      description:
        'Keep your desk compact and pull out dedicated numeric entry or custom Blender/Figma macro layers whenever you need them. Gasket-mounted for muted acoustics.',
      tags: ['numpad', 'keypad', 'keyboard', 'mechanical', 'qmk', 'wireless'],
    },
    bn: {
      title: 'N-20 ওয়্যারলেস মেকানিক্যাল নামপ্যাড',
      subtitle: 'K-75 কিবোর্ডের সাথে ম্যাচিং CNC কম্প্যানিয়ন নামপ্যাড ও রোটারি নব।',
      description:
        'ডেস্ক কমপ্যাক্ট রেখে প্রয়োজনের সময় নম্বর এন্ট্রি বা কাস্টম ম্যাক্রো লেয়ারের জন্য দারুণ। QMK ও VIA সাপোর্টসহ।',
      tags: ['নামপ্যাড', 'কিবোর্ড', 'মেকানিক্যাল', 'ওয়্যারলেস'],
    },
    variants: [
      {
        id: 'var_n20_graphite',
        sku: 'N20-GRP',
        name: 'Graphite / Linear 45g',
        attributes: { Finish: 'Graphite', Switch: 'Linear 45g' },
        isDefault: true,
        weightGrams: 540,
        onHand: 16,
        prices: { USD: 9900, BDT: 1120000, EUR: 9200, GBP: 7900 },
      },
      {
        id: 'var_n20_silver',
        sku: 'N20-SLV',
        name: 'Anodized Silver / Tactile 55g',
        attributes: { Finish: 'Anodized Silver', Switch: 'Tactile 55g' },
        isDefault: false,
        weightGrams: 540,
        onHand: 7,
        prices: { USD: 10900, BDT: 1220000, EUR: 9900, GBP: 8700 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_v04',
    slug: 'v-04-condenser-microphone',
    categoryId: 'cat_audio',
    type: 'PHYSICAL',
    featured: false,
    brand: 'Forma Audio',
    badgeLabel: 'STUDIO',
    imageUrl: '/products/v-04-microphone.svg',
    specs: {
      Capsule: '34mm Gold-Sputtered Cardioid',
      Frequency: '20 Hz – 20 kHz Flat Studio',
      Connection: 'Balanced XLR (48V Phantom)',
      Mount: 'Machined Aluminum Shockmount Included',
    },
    en: {
      title: 'V-04 Studio Condenser Mic',
      subtitle: 'Large-diaphragm XLR condenser tuned for crisp voiceovers and vocals.',
      description:
        'Captures natural vocal warmth with tight off-axis rejection for treated or home desk environments. Includes a heavy machined desktop base and suspended shockmount.',
      tags: ['microphone', 'xlr', 'condenser', 'podcast', 'audio', 'studio'],
    },
    bn: {
      title: 'V-04 স্টুডিও কনডেনসার মাইক্রোফোন',
      subtitle: 'ভয়েসওভার, পডকাস্ট ও ভোকালের জন্য লার্জ-ডায়াফ্রাম XLR মাইক।',
      description:
        'ন্যাচারাল ভোকাল ক্ল্যারিটি ও রুম নয়েজ কমানোর জন্য ডিজাইন করা। সাথেই থাকছে ভারী ডেস্ক বেস ও অ্যালুমিনিয়াম শকমাউন্ট।',
      tags: ['মাইক্রোফোন', 'অডিও', 'পডকাস্ট', 'স্টুডিও'],
    },
    variants: [
      {
        id: 'var_v04_obsidian',
        sku: 'V04-OBS-XLR',
        name: 'Obsidian + Shockmount Kit',
        attributes: { Finish: 'Obsidian' },
        isDefault: true,
        weightGrams: 1120,
        onHand: 13,
        prices: { USD: 19900, BDT: 2290000, EUR: 18500, GBP: 15900, compareAtUSD: 22900, compareAtBDT: 2590000 },
      },
    ],
    reviews: [
      {
        id: 'rev_v04_1',
        authorName: 'Tanvir Islam',
        rating: 5,
        title: 'Broadcast presence right into the S-08',
        body: 'Zero harshness on sibilance and the aluminum shockmount feels indestructible.',
      },
    ],
  },
  {
    id: 'prod_t09',
    slug: 't-09-modular-desk-tray',
    categoryId: 'cat_desk',
    type: 'PHYSICAL',
    featured: false,
    brand: 'Nordic Form',
    badgeLabel: null,
    imageUrl: '/products/t-09-desk-tray.svg',
    specs: {
      Dimensions: '280 × 125 × 22 mm',
      Material: 'CNC Aluminum + Natural Cork Inlays',
      Weight: '690 g Solid Weighted Block',
      Base: 'Non-Slip Full Cork Underside',
    },
    en: {
      title: 'T-09 Modular Desk Valet Tray',
      subtitle: 'Weighted aluminum organizer lined with acoustic natural cork.',
      description:
        'Give pens, SD cards, earbuds, and everyday hardware a calm permanent home. Removable cork inserts keep metal-on-metal clatter completely silent.',
      tags: ['tray', 'organizer', 'desk', 'cork', 'aluminum', 'workspace'],
    },
    bn: {
      title: 'T-09 মডুলার ডেস্ক ভ্যালেট ট্রে',
      subtitle: 'ন্যাচারাল কর্ক ইনলেসহ ওয়েটেড অ্যালুমিনিয়াম ডেস্ক অর্গানাইজার।',
      description:
        'কলম, মেমোরি কার্ড, ইয়ারবাড ও প্রয়োজনীয় গিয়ার গুছিয়ে রাখার জন্য নিঃশব্দ ও পরিপাটি সমাধান।',
      tags: ['ট্রে', 'অর্গানাইজার', 'ডেস্ক', 'কর্ক'],
    },
    variants: [
      {
        id: 'var_t09_graphite',
        sku: 'T09-GRP-CRK',
        name: 'Graphite / Natural Cork',
        attributes: { Finish: 'Graphite', Liner: 'Natural Cork' },
        isDefault: true,
        weightGrams: 690,
        onHand: 27,
        prices: { USD: 6900, BDT: 780000, EUR: 6400, GBP: 5500 },
      },
      {
        id: 'var_t09_silver',
        sku: 'T09-SLV-CRK',
        name: 'Silver / Natural Cork',
        attributes: { Finish: 'Silver', Liner: 'Natural Cork' },
        isDefault: false,
        weightGrams: 690,
        onHand: 15,
        prices: { USD: 6900, BDT: 780000, EUR: 6400, GBP: 5500 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_c14',
    slug: 'c-14-thunderbolt-studio-dock',
    categoryId: 'cat_capture',
    type: 'PHYSICAL',
    featured: false,
    brand: 'DevEleven Lab',
    badgeLabel: 'FLAGSHIP',
    imageUrl: '/products/c-14-studio-dock.svg',
    specs: {
      Ports: '14 Total (3× TB4, 2.5GbE, UHS-II SD)',
      PowerDelivery: '96W Single-Cable Host Charge',
      Display: 'Dual 4K @ 60Hz or Single 8K @ 30Hz',
      Chassis: 'Extruded Bead-Blasted Aluminum',
    },
    en: {
      title: 'C-14 Thunderbolt 4 Studio Dock',
      subtitle: 'Single-cable 14-port desktop hub with front SD UHS-II and 96W PD.',
      description:
        'Connect dual calibrated displays, studio audio, 2.5Gb ethernet, and fast camera card imports through one clean anodized block sitting beneath your monitor.',
      tags: ['dock', 'thunderbolt', 'usb-c', 'hub', 'power', 'desk'],
    },
    bn: {
      title: 'C-14 থান্ডারবোল্ট ৪ স্টুডিও ডক',
      subtitle: '৯৬ ওয়াট চার্জিং ও ফ্রন্ট SD স্লটসহ ১৪-পোর্ট সিঙ্গেল-কেবল ডেস্ক হাব।',
      description:
        'একটি মাত্র কেবলে ডুয়াল ৪K মনিটর, অডিও ইন্টারফেস, ২.৫Gb ইথারনেট ও ক্যামেরা কার্ড রিডার কানেক্ট করার প্রফেশনাল ডক।',
      tags: ['ডক', 'থান্ডারবোল্ট', 'হাব', 'পাওয়ার'],
    },
    variants: [
      {
        id: 'var_c14_silver',
        sku: 'C14-TB4-SLV',
        name: 'Anodized Silver (96W PD)',
        attributes: { Finish: 'Anodized Silver' },
        isDefault: true,
        weightGrams: 640,
        onHand: 10,
        prices: { USD: 28900, BDT: 3350000, EUR: 26900, GBP: 22900, compareAtUSD: 32900, compareAtBDT: 3750000 },
      },
      {
        id: 'var_c14_graphite',
        sku: 'C14-TB4-GRP',
        name: 'Graphite (96W PD)',
        attributes: { Finish: 'Graphite' },
        isDefault: false,
        weightGrams: 640,
        onHand: 5,
        prices: { USD: 29900, BDT: 3450000, EUR: 27900, GBP: 23900 },
      },
    ],
    reviews: [
      {
        id: 'rev_c14_1',
        authorName: 'Shadman Sakib',
        rating: 5,
        title: 'Replaced three dongles instantly',
        body: 'Runs two 4K displays and my audio interface reliably with zero coil whine.',
      },
    ],
  },
  {
    id: 'prod_g140',
    slug: 'g-140-gan-power-station',
    categoryId: 'cat_capture',
    type: 'PHYSICAL',
    featured: false,
    brand: 'DevEleven Lab',
    badgeLabel: 'NEW',
    imageUrl: '/products/g-140-power-station.svg',
    specs: {
      Output: '140W Total Dynamic GaN III',
      Ports: '3× USB-C PD 3.1 + 1× USB-A QC',
      Cable: '1.8m Braided Detachable AC Cord',
      Safety: 'Thermal Fin Dissipation + Surge Guard',
    },
    en: {
      title: 'G-140 GaN Desktop Power Station',
      subtitle: 'Compact 140W 4-port matte charging monolith for studio desks.',
      description:
        'Power a workstation laptop, tablet, camera battery, and phone simultaneously without cluttering the floor with oversized bricks.',
      tags: ['charger', 'gan', 'power', 'usb-c', '140w', 'desk'],
    },
    bn: {
      title: 'G-140 GaN ডেস্কটপ পাওয়ার স্টেশন',
      subtitle: 'স্টুডিও ডেস্কের জন্য কমপ্যাক্ট ১৪০ ওয়াট ৪-পোর্ট GaN চার্জিং ব্লক।',
      description:
        'একসাথে ল্যাপটপ, ট্যাবলেট, ক্যামেরা ও ফোন ফাস্ট-চার্জ করার জন্য পরিচ্ছন্ন ম্যাট-চারকোল পাওয়ার স্টেশন।',
      tags: ['চার্জার', 'পাওয়ার', 'GaN', 'USB-C'],
    },
    variants: [
      {
        id: 'var_g140_charcoal',
        sku: 'G140-CHR',
        name: 'Matte Charcoal (EU/BD/US Plug)',
        attributes: { Finish: 'Matte Charcoal' },
        isDefault: true,
        weightGrams: 410,
        onHand: 24,
        prices: { USD: 9500, BDT: 1090000, EUR: 8800, GBP: 7600 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_w02',
    slug: 'w-02-4k-studio-camera',
    categoryId: 'cat_capture',
    type: 'PHYSICAL',
    featured: false,
    brand: 'Forma Optics',
    badgeLabel: 'CREATOR',
    imageUrl: '/products/w-02-desk-camera.svg',
    specs: {
      Resolution: '4K @ 30fps / 1080p @ 60fps',
      Sensor: '1/2.8" Low-Light CMOS',
      Optics: 'Multi-Coated Glass f/1.8 Fixed 24mm',
      Mount: '1/4" Tripod Thread + Desk Base',
    },
    en: {
      title: 'W-02 4K Studio Desk Camera',
      subtitle: 'Machined aluminum webcam with large low-light glass optics.',
      description:
        'Engineered for sharp client calls, product demos, and overhead studio streams with natural color science and zero software bloat.',
      tags: ['camera', 'webcam', '4k', 'streaming', 'video', 'creator'],
    },
    bn: {
      title: 'W-02 ৪K স্টুডিও ডেস্ক ক্যামেরা',
      subtitle: 'লো-লাইট গ্লাস অপটিক্সসহ মেশিন্ড অ্যালুমিনিয়াম ৪K ওয়েবক্যাম।',
      description:
        'ক্লায়েন্ট মিটিং, প্রোডাক্ট ডেমো ও স্ট্রিমিংয়ের জন্য ন্যাচারাল কালার ও ক্রিস্প ভিডিও কোয়ালিটির প্রোফেশনাল ক্যামেরা।',
      tags: ['ক্যামেরা', 'ওয়েবক্যাম', '৪K', 'স্ট্রিমিং'],
    },
    variants: [
      {
        id: 'var_w02_obsidian',
        sku: 'W02-OBS-4K',
        name: 'Obsidian Aluminum',
        attributes: { Finish: 'Obsidian' },
        isDefault: true,
        weightGrams: 380,
        onHand: 12,
        prices: { USD: 17900, BDT: 2050000, EUR: 16500, GBP: 14200 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_b01',
    slug: 'b-01-qi2-magnetic-stand',
    categoryId: 'cat_capture',
    type: 'PHYSICAL',
    featured: false,
    brand: 'Nordic Form',
    badgeLabel: null,
    imageUrl: '/products/b-01-magsafe-stand.svg',
    specs: {
      Standard: 'Qi2 Certified 15W Fast Magnetic',
      Secondary: '5W Base Pad for Earbuds',
      Weight: '780 g Steel Weighted Base',
      Input: 'USB-C 30W PD (Cable Included)',
    },
    en: {
      title: 'B-01 Qi2 Magnetic Desk Stand',
      subtitle: '2-in-1 weighted steel wireless charger with brushed aluminum arm.',
      description:
        'Docks your phone at an ideal glanceable angle while charging wireless earbuds on the recessed base pad—stays firmly planted for one-handed removal.',
      tags: ['charger', 'qi2', 'magsafe', 'wireless', 'stand', 'desk'],
    },
    bn: {
      title: 'B-01 Qi2 ম্যাগনেটিক ডেস্ক স্ট্যান্ড',
      subtitle: 'ব্রাশড অ্যালুমিনিয়াম আর্মসহ ২-ইন-১ ওয়্যারলেস চার্জিং স্ট্যান্ড।',
      description:
        'ভারী স্টিল বেসের কারণে এক হাতেই ফোন তোলা যায় এবং নিচের প্যাডে ইয়ারবাড চার্জ হয় একই সাথে।',
      tags: ['চার্জার', 'ম্যাগনেটিক', 'ওয়্যারলেস', 'স্ট্যান্ড'],
    },
    variants: [
      {
        id: 'var_b01_charcoal',
        sku: 'B01-CHR-QI2',
        name: 'Charcoal / Brushed Aluminum',
        attributes: { Finish: 'Charcoal' },
        isDefault: true,
        weightGrams: 780,
        onHand: 21,
        prices: { USD: 7900, BDT: 890000, EUR: 7400, GBP: 6300 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_gridline',
    slug: 'gridline-icon-foundry',
    categoryId: 'cat_digital',
    type: 'DIGITAL',
    featured: false,
    brand: 'DevEleven Press',
    badgeLabel: 'INSTANT',
    imageUrl: '/products/gridline-icon-foundry.svg',
    specs: {
      Icons: '1,800 Pixel-Aligned Vector Icons',
      Grid: '24×24 px & 20×20 px Optical Masters',
      Formats: 'SVG + React TSX + Figma Library',
      License: 'Commercial Solo / Team',
    },
    en: {
      title: 'Gridline Icon Foundry',
      subtitle: '1,800 sharp geometric UI icons crafted for SaaS and commerce interfaces.',
      description:
        'Consistent stroke weights, clean corner geometry, and zero visual noise across outline, solid, and duotone weights ready for React, Vue, and Figma.',
      tags: ['digital', 'icons', 'svg', 'figma', 'react', 'ui kit'],
    },
    bn: {
      title: 'গ্রিডলাইন আইকন ফাউন্ড্রি',
      subtitle: 'SaaS ও ই-কমার্স ইন্টারফেসের জন্য ১,৮০০টি পিক্সেল-অ্যালাইনড UI আইকন।',
      description:
        'একই স্ট্রোক ওয়েট ও পরিচ্ছন্ন জ্যামিতিতে তৈরি আউটলাইন, সলিড ও ডুওটোন আইকন লাইব্রেরি—SVG, React ও Figma ফরম্যাটে।',
      tags: ['ডিজিটাল', 'আইকন', 'SVG', 'ফিগমা'],
    },
    variants: [
      {
        id: 'var_gridline_solo',
        sku: 'DIG-GRD-SOLO',
        name: 'Solo License (1,800 Icons)',
        attributes: { License: 'Solo (1 seat)' },
        isDefault: true,
        digitalFileSizeLabel: '36 MB',
        digitalFormat: '.SVG / .TSX / .FIG',
        prices: { USD: 4900, BDT: 550000, EUR: 4500, GBP: 3900 },
      },
      {
        id: 'var_gridline_team',
        sku: 'DIG-GRD-TEAM',
        name: 'Studio Team License',
        attributes: { License: 'Team (up to 10 seats)' },
        isDefault: false,
        digitalFileSizeLabel: '36 MB',
        digitalFormat: '.SVG / .TSX / .FIG',
        prices: { USD: 12900, BDT: 1450000, EUR: 11900, GBP: 10200 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_deckform',
    slug: 'deckform-pitch-spec-system',
    categoryId: 'cat_digital',
    type: 'DIGITAL',
    featured: false,
    brand: 'DevEleven Press',
    badgeLabel: 'INSTANT',
    imageUrl: '/products/deckform-pitch-templates.svg',
    specs: {
      Slides: '120+ Modular Editorial Layouts',
      Themes: 'Warm Light & Studio Dark Modes',
      Formats: 'Figma Slides + Keynote + PPTX',
      Aspect: '16:9 Widescreen Print-Ready',
    },
    en: {
      title: 'Deckform Pitch & Spec System',
      subtitle: 'Swiss-editorial slide system for product pitches, case studies, and specs.',
      description:
        'Present architecture diagrams, traction metrics, roadmaps, and pricing cleanly without generic corporate clip art or cluttered gradients.',
      tags: ['digital', 'slides', 'pitch deck', 'template', 'figma', 'keynote'],
    },
    bn: {
      title: 'ডেকফর্ম পিচ ও স্পেক সিস্টেম',
      subtitle: 'প্রোডাক্ট পিচ, কেস স্টাডি ও স্পেসিফিকেশনের জন্য ১২০+ মিনিমাল স্লাইড।',
      description:
        'লাইট ও ডার্ক দুই থিমে Figma Slides, Keynote ও PowerPoint ফরম্যাটে সাজানো প্রফেশনাল প্রেজেন্টেশন সিস্টেম।',
      tags: ['ডিজিটাল', 'স্লাইড', 'টেমপ্লেট', 'প্রেজেন্টেশন'],
    },
    variants: [
      {
        id: 'var_deckform_std',
        sku: 'DIG-DCK-120',
        name: 'Complete 120-Slide Pack',
        attributes: { Format: 'Figma + Keynote + PPTX' },
        isDefault: true,
        digitalFileSizeLabel: '94 MB',
        digitalFormat: '.FIG / .KEY / .PPTX',
        prices: { USD: 5400, BDT: 610000, EUR: 4900, GBP: 4300 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_atmos',
    slug: 'atmos-studio-sfx-pack',
    categoryId: 'cat_creator_digital',
    type: 'DIGITAL',
    featured: false,
    brand: 'Forma Audio',
    badgeLabel: 'INSTANT',
    imageUrl: '/products/atmos-sfx-pack.svg',
    specs: {
      Samples: '320 Mastered Foley & UI Sounds',
      Quality: '24-bit / 96 kHz Uncompressed WAV',
      Categories: 'Tactile Clicks, Swooshes, Room Tone',
      License: 'Royalty-Free Commercial Use',
    },
    en: {
      title: 'Atmos Studio SFX & Foley Pack',
      subtitle: '320 subtle mechanical clicks, transitions, and studio room tones.',
      description:
        'Recorded with reference condenser mics for product launch films, UI prototypes, and desk documentaries—clean sound design without cheap stock hype.',
      tags: ['digital', 'audio', 'sfx', 'foley', 'sound', 'creator'],
    },
    bn: {
      title: 'অ্যাটমস স্টুডিও SFX ও ফোলি প্যাক',
      subtitle: 'প্রোডাক্ট ফিল্ম ও UI প্রোটোটাইপের জন্য ৩২০টি প্রিমিয়াম সাউন্ড ইফেক্ট।',
      description:
        '২৪-বিট ৯৬kHz WAV ফরম্যাটে মেকানিক্যাল ক্লিক, স্মুথ ট্রানজিশন ও অ্যাম্বিয়েন্ট রুম টোনের রয়্যালটি-ফ্রি কালেকশন।',
      tags: ['ডিজিটাল', 'সাউন্ড', 'SFX', 'ভিডিও'],
    },
    variants: [
      {
        id: 'var_atmos_wav',
        sku: 'DIG-ATM-320',
        name: 'Full 320 WAV Library',
        attributes: { Quality: '24-bit / 96kHz WAV' },
        isDefault: true,
        digitalFileSizeLabel: '410 MB',
        digitalFormat: '.WAV (DRM-Free)',
        prices: { USD: 4500, BDT: 510000, EUR: 4200, GBP: 3600 },
      },
    ],
    reviews: [],
  },
  {
    id: 'prod_blueprint',
    slug: 'studio-desk-acoustics-blueprint',
    categoryId: 'cat_creator_digital',
    type: 'DIGITAL',
    featured: false,
    brand: 'DevEleven Press',
    badgeLabel: 'GUIDE',
    imageUrl: '/products/studio-desk-blueprint.svg',
    specs: {
      Pages: '88 Illustrated Elevation Sheets',
      Files: 'PDF + CAD Dimension Sheets + BOM',
      Topics: 'Lighting, Monitor Placement, Cable Routing',
      Updates: 'Lifetime Digital Updates',
    },
    en: {
      title: 'Studio Desk & Acoustics Blueprint',
      subtitle: 'Practical CAD layouts and lighting specs for calm creative desks.',
      description:
        'Skip trial-and-error setups with measured desk dimensions, nearfield speaker triangles, CRI lighting angles, and cable-tray bills of materials.',
      tags: ['digital', 'guide', 'blueprint', 'desk', 'acoustics', 'cad'],
    },
    bn: {
      title: 'স্টুডিও ডেস্ক ও অ্যাকোস্টিকস ব্লুপ্রিন্ট',
      subtitle: 'ক্রিয়েটিভ ডেস্ক সেটআপ, লাইটিং ও স্পিকার প্লেসমেন্টের CAD গাইড।',
      description:
        'সঠিক ডেস্ক মাপ, মনিটর ও স্পিকার অ্যাঙ্গেল, CRI লাইটিং সেটআপ এবং কেবল ম্যানেজমেন্টের বিস্তারিত ইলাস্ট্রেটেড ব্লুপ্রিন্ট।',
      tags: ['ডিজিটাল', 'ব্লুপ্রিন্ট', 'ডেস্ক', 'গাইড'],
    },
    variants: [
      {
        id: 'var_blueprint_std',
        sku: 'DIG-BLP-01',
        name: 'Edition 01 (PDF + CAD)',
        attributes: { Format: 'PDF + CAD' },
        isDefault: true,
        digitalFileSizeLabel: '52 MB',
        digitalFormat: '.PDF / .DXF',
        prices: { USD: 3400, BDT: 390000, EUR: 3100, GBP: 2700 },
      },
    ],
    reviews: [],
  },
];

async function ensureExtensions() {
  const db = getDb();
  for (const ext of ['pg_trgm', 'vector']) {
    try {
      await db.execute(sql.raw(`CREATE EXTENSION IF NOT EXISTS ${ext}`));
      console.info(`[seed] Extension "${ext}" ready.`);
    } catch (error) {
      console.warn(
        `[seed] Could not enable extension "${ext}" (continuing):`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }
}

async function seedDemoAccount(
  name: string,
  email: string,
  password: string,
  role: 'ADMIN' | 'CUSTOMER',
) {
  const auth = getAuthHandler();
  try {
    await auth.api.signUpEmail({
      body: { name, email, password },
    });
    console.info(`[seed] Created demo user ${email}`);
  } catch {
    console.info(`[seed] Demo user ${email} already exists, ensuring role.`);
  }
  await assignUserRoleByEmail(email, role);
}

async function main() {
  const db = getDb();
  await ensureExtensions();

  await db
    .insert(storeSettings)
    .values({
      id: 'default',
      brandName: 'eShopier',
      organization: 'DevEleven',
      taglineEn:
        'Precision tools, industrial hardware, and digital systems for modern builders.',
      taglineBn:
        'আধুনিক নির্মাতাদের জন্য প্রিসিশন টুলস, ইন্ডাস্ট্রিয়াল হার্ডওয়্যার এবং ডিজিটাল সিস্টেম।',
      supportEmail: 'hello@develeven.net',
      defaultLocale: 'en',
      defaultCurrency: 'USD',
      sandboxPaymentsEnabled: true,
    })
    .onConflictDoNothing();

  for (const fx of FX_SEED) {
    await db
      .insert(fxRates)
      .values(fx)
      .onConflictDoUpdate({
        target: fxRates.currencyCode,
        set: { rateMicros: fx.rateMicros, updatedAt: new Date() },
      });
  }

  for (const cat of CATEGORIES_SEED) {
    await db
      .insert(categories)
      .values({ id: cat.id, slug: cat.slug, sortOrder: cat.sortOrder })
      .onConflictDoUpdate({
        target: categories.id,
        set: { slug: cat.slug, sortOrder: cat.sortOrder },
      });

    for (const locale of ['en', 'bn'] as const) {
      await db
        .insert(categoryTranslations)
        .values({
          categoryId: cat.id,
          locale,
          name: cat[locale].name,
          description: cat[locale].description,
        })
        .onConflictDoUpdate({
          target: [categoryTranslations.categoryId, categoryTranslations.locale],
          set: {
            name: cat[locale].name,
            description: cat[locale].description,
          },
        });
    }
  }

  for (const prod of PRODUCTS_SEED) {
    await db
      .insert(products)
      .values({
        id: prod.id,
        slug: prod.slug,
        categoryId: prod.categoryId,
        type: prod.type,
        status: 'ACTIVE',
        featured: prod.featured,
        brand: prod.brand,
        badgeLabel: prod.badgeLabel,
        specs: prod.specs,
      })
      .onConflictDoUpdate({
        target: products.id,
        set: {
          slug: prod.slug,
          categoryId: prod.categoryId,
          type: prod.type,
          status: 'ACTIVE',
          featured: prod.featured,
          brand: prod.brand,
          badgeLabel: prod.badgeLabel,
          specs: prod.specs,
          updatedAt: new Date(),
        },
      });

    for (const locale of ['en', 'bn'] as const) {
      const tr = prod[locale];
      await db
        .insert(productTranslations)
        .values({
          productId: prod.id,
          locale,
          title: tr.title,
          subtitle: tr.subtitle,
          description: tr.description,
          seoTitle: `${tr.title} — eShopier`,
          seoDescription: tr.subtitle,
          tags: tr.tags,
        })
        .onConflictDoUpdate({
          target: [productTranslations.productId, productTranslations.locale],
          set: {
            title: tr.title,
            subtitle: tr.subtitle,
            description: tr.description,
            seoTitle: `${tr.title} — eShopier`,
            seoDescription: tr.subtitle,
            tags: tr.tags,
          },
        });
    }

    await db
      .insert(productMedia)
      .values({
        id: `med_${prod.id}_1`,
        productId: prod.id,
        url: prod.imageUrl,
        altEn: prod.en.title,
        altBn: prod.bn.title,
        sortOrder: 0,
      })
      .onConflictDoUpdate({
        target: productMedia.id,
        set: { url: prod.imageUrl, altEn: prod.en.title, altBn: prod.bn.title },
      });

    for (const variant of prod.variants) {
      await db
        .insert(productVariants)
        .values({
          id: variant.id,
          productId: prod.id,
          sku: variant.sku,
          name: variant.name,
          attributes: variant.attributes,
          isDefault: variant.isDefault,
          weightGrams: variant.weightGrams ?? null,
          digitalFileSizeLabel: variant.digitalFileSizeLabel ?? null,
          digitalFormat: variant.digitalFormat ?? null,
        })
        .onConflictDoUpdate({
          target: productVariants.id,
          set: {
            sku: variant.sku,
            name: variant.name,
            attributes: variant.attributes,
            isDefault: variant.isDefault,
            weightGrams: variant.weightGrams ?? null,
            digitalFileSizeLabel: variant.digitalFileSizeLabel ?? null,
            digitalFormat: variant.digitalFormat ?? null,
          },
        });

      for (const currencyCode of ['USD', 'BDT', 'EUR', 'GBP'] as const) {
        const compareAt =
          currencyCode === 'USD'
            ? (variant.prices.compareAtUSD ?? null)
            : currencyCode === 'BDT'
              ? (variant.prices.compareAtBDT ?? null)
              : null;

        await db
          .insert(variantPrices)
          .values({
            id: `pr_${variant.id}_${currencyCode}`,
            variantId: variant.id,
            currencyCode,
            amountMinor: variant.prices[currencyCode],
            compareAtMinor: compareAt,
          })
          .onConflictDoUpdate({
            target: variantPrices.id,
            set: {
              amountMinor: variant.prices[currencyCode],
              compareAtMinor: compareAt,
            },
          });
      }

      if (prod.type === 'PHYSICAL') {
        await db
          .insert(inventoryItems)
          .values({
            variantId: variant.id,
            onHand: variant.onHand ?? 0,
            reserved: 0,
          })
          .onConflictDoUpdate({
            target: inventoryItems.variantId,
            set: { onHand: variant.onHand ?? 0, updatedAt: new Date() },
          });
      }
    }

    for (const review of prod.reviews) {
      await db
        .insert(reviews)
        .values({
          id: review.id,
          productId: prod.id,
          authorName: review.authorName,
          rating: review.rating,
          title: review.title,
          body: review.body,
          verifiedPurchase: true,
        })
        .onConflictDoNothing();
    }
  }

  await seedDemoAccount(
    'DevEleven Admin',
    'admin@develeven.net',
    'AdminPass123!',
    'ADMIN',
  );
  await seedDemoAccount(
    'Demo Customer',
    'customer@develeven.net',
    'CustomerPass123!',
    'CUSTOMER',
  );

  // Seed shipping zones
  const zones = [
    {
      code: 'BD_DHAKA',
      nameEn: 'Dhaka Metro (1–2 days)',
      nameBn: 'ঢাকা মেট্রো (১–২ দিন)',
      baseRateUsdMinor: 100,
      perKgUsdMinor: 50,
      estimatedDaysMin: 1,
      estimatedDaysMax: 2,
      sortOrder: 1,
    },
    {
      code: 'BD_NATIONWIDE',
      nameEn: 'Bangladesh Nationwide (2–4 days)',
      nameBn: 'সারা বাংলাদেশ (২–৪ দিন)',
      baseRateUsdMinor: 180,
      perKgUsdMinor: 75,
      estimatedDaysMin: 2,
      estimatedDaysMax: 4,
      sortOrder: 2,
    },
    {
      code: 'GLOBAL_EXPRESS',
      nameEn: 'Global Express (5–9 days)',
      nameBn: 'গ্লোবাল এক্সপ্রেস (৫–৯ দিন)',
      baseRateUsdMinor: 1800,
      perKgUsdMinor: 800,
      estimatedDaysMin: 5,
      estimatedDaysMax: 9,
      sortOrder: 3,
    },
  ];
  for (const zone of zones) {
    await db
      .insert(shippingZones)
      .values(zone)
      .onConflictDoUpdate({
        target: shippingZones.code,
        set: zone,
      });
  }

  // Seed active demo coupons
  await db
    .insert(coupons)
    .values([
      {
        id: 'cpn_dev10',
        code: 'DEV10',
        type: 'PERCENTAGE',
        value: 10,
        currencyCode: null,
        minSubtotalMinor: 0,
        active: true,
      },
      {
        id: 'cpn_welcome20',
        code: 'WELCOME20',
        type: 'FIXED_MINOR',
        value: 2000,
        currencyCode: 'USD',
        minSubtotalMinor: 10000,
        active: true,
      },
    ])
    .onConflictDoNothing();

  // Seed private digital asset metadata for digital product variants
  const digitalAssetsSeed = [
    {
      id: 'asset_mono_solo',
      variantId: 'var_mono_solo',
      fileName: 'monolith-ui-system-v3-solo.zip',
      blobPathname: 'digital/monolith-ui-system-v3-solo.zip',
      contentType: 'application/zip',
      fileSizeBytes: 155189248,
      maxDownloads: 5,
      expiryDays: 365,
    },
    {
      id: 'asset_mono_team',
      variantId: 'var_mono_team',
      fileName: 'monolith-ui-system-v3-team.zip',
      blobPathname: 'digital/monolith-ui-system-v3-team.zip',
      contentType: 'application/zip',
      fileSizeBytes: 155189248,
      maxDownloads: 20,
      expiryDays: 365,
    },
    {
      id: 'asset_cinelog_24',
      variantId: 'var_cinelog_std',
      fileName: 'cinelog-raw-lut-suite-24.zip',
      blobPathname: 'digital/cinelog-raw-lut-suite-24.zip',
      contentType: 'application/zip',
      fileSizeBytes: 65011712,
      maxDownloads: 5,
      expiryDays: 365,
    },
    {
      id: 'asset_manual_ed2',
      variantId: 'var_manual_std',
      fileName: 'production-systems-field-manual-ed2.zip',
      blobPathname: 'digital/production-systems-field-manual-ed2.zip',
      contentType: 'application/zip',
      fileSizeBytes: 29360128,
      maxDownloads: 5,
      expiryDays: 365,
    },
    {
      id: 'asset_motion_solo',
      variantId: 'var_motion_solo',
      fileName: 'motion-primitives-kit-solo.zip',
      blobPathname: 'digital/motion-primitives-kit-solo.zip',
      contentType: 'application/zip',
      fileSizeBytes: 46137344,
      maxDownloads: 5,
      expiryDays: 365,
    },
    {
      id: 'asset_motion_team',
      variantId: 'var_motion_team',
      fileName: 'motion-primitives-kit-studio.zip',
      blobPathname: 'digital/motion-primitives-kit-studio.zip',
      contentType: 'application/zip',
      fileSizeBytes: 46137344,
      maxDownloads: 20,
      expiryDays: 365,
    },
    {
      id: 'asset_gridline_solo',
      variantId: 'var_gridline_solo',
      fileName: 'gridline-icon-foundry-solo.zip',
      blobPathname: 'digital/gridline-icon-foundry-solo.zip',
      contentType: 'application/zip',
      fileSizeBytes: 37748736,
      maxDownloads: 5,
      expiryDays: 365,
    },
    {
      id: 'asset_gridline_team',
      variantId: 'var_gridline_team',
      fileName: 'gridline-icon-foundry-studio.zip',
      blobPathname: 'digital/gridline-icon-foundry-studio.zip',
      contentType: 'application/zip',
      fileSizeBytes: 37748736,
      maxDownloads: 20,
      expiryDays: 365,
    },
    {
      id: 'asset_deckform_std',
      variantId: 'var_deckform_std',
      fileName: 'deckform-pitch-spec-system-120.zip',
      blobPathname: 'digital/deckform-pitch-spec-system-120.zip',
      contentType: 'application/zip',
      fileSizeBytes: 98566144,
      maxDownloads: 5,
      expiryDays: 365,
    },
    {
      id: 'asset_atmos_wav',
      variantId: 'var_atmos_wav',
      fileName: 'atmos-studio-sfx-pack-320.zip',
      blobPathname: 'digital/atmos-studio-sfx-pack-320.zip',
      contentType: 'application/zip',
      fileSizeBytes: 429916160,
      maxDownloads: 5,
      expiryDays: 365,
    },
    {
      id: 'asset_blueprint_std',
      variantId: 'var_blueprint_std',
      fileName: 'studio-desk-acoustics-blueprint-ed1.zip',
      blobPathname: 'digital/studio-desk-acoustics-blueprint-ed1.zip',
      contentType: 'application/zip',
      fileSizeBytes: 54525952,
      maxDownloads: 5,
      expiryDays: 365,
    },
  ];
  for (const asset of digitalAssetsSeed) {
    await db
      .insert(digitalAssets)
      .values(asset)
      .onConflictDoUpdate({
        target: digitalAssets.id,
        set: { fileName: asset.fileName, blobPathname: asset.blobPathname },
      });
  }

  // Seed showcase order + Steadfast tracking timeline for /track/ESH-2026-000101
  await db
    .insert(orders)
    .values({
      id: 'ord_showcase_101',
      orderNumber: 'ESH-2026-000101',
      idempotencyKey: 'seed-showcase-order-101',
      userId: null,
      customerEmail: 'customer@develeven.net',
      status: 'SHIPPED',
      locale: 'en',
      currencyCode: 'BDT',
      fxRateMicrosSnapshot: 120_000_000,
      subtotalMinor: 2499000,
      discountMinor: 0,
      shippingMinor: 18000,
      taxMinor: 0,
      totalMinor: 2517000,
      paymentProvider: 'SANDBOX_SHOWCASE',
      shippingZoneCode: 'BD_DHAKA',
      addressSnapshot: {
        fullName: 'Demo Customer',
        phone: '+8801700000000',
        line1: 'House 12, Road 4, Banani',
        city: 'Dhaka',
        country: 'Bangladesh',
      },
    })
    .onConflictDoNothing();

  await db
    .insert(orderItems)
    .values({
      id: 'oi_showcase_101',
      orderId: 'ord_showcase_101',
      productId: 'prod_k75',
      variantId: 'var_k75_graphite_lin',
      skuSnapshot: 'K75-GRP-LIN',
      titleSnapshot: 'K-75 Machined Keyboard',
      variantNameSnapshot: 'Graphite / Linear 45g',
      productType: 'PHYSICAL',
      quantity: 1,
      unitPriceMinor: 2499000,
      lineTotalMinor: 2499000,
    })
    .onConflictDoNothing();

  await db
    .insert(fulfillmentGroups)
    .values({
      id: 'fg_showcase_101_phys',
      orderId: 'ord_showcase_101',
      type: 'PHYSICAL',
      status: 'SHIPPED',
    })
    .onConflictDoNothing();

  await db
    .insert(shipments)
    .values({
      id: 'shp_showcase_101',
      fulfillmentGroupId: 'fg_showcase_101_phys',
      carrier: 'STEADFAST',
      trackingCode: 'STF-2026-884210',
      consignmentId: 'cns_seed_101',
      status: 'OUT_FOR_DELIVERY',
      estimatedDeliveryAt: new Date(Date.now() + 86_400_000),
    })
    .onConflictDoNothing();

  await db
    .insert(shipmentEvents)
    .values([
      {
        id: 'sev_showcase_1',
        shipmentId: 'shp_showcase_101',
        status: 'LABEL_CREATED',
        location: 'DevEleven Fulfillment Center, Dhaka',
        description: 'Consignment booked with STEADFAST (STF-2026-884210).',
        occurredAt: new Date(Date.now() - 86_400_000 * 2),
      },
      {
        id: 'sev_showcase_2',
        shipmentId: 'shp_showcase_101',
        status: 'IN_TRANSIT',
        location: 'Tejgaon Central Sorting Hub',
        description: 'Parcel scanned and cleared for local dispatch.',
        occurredAt: new Date(Date.now() - 86_400_000),
      },
      {
        id: 'sev_showcase_3',
        shipmentId: 'shp_showcase_101',
        status: 'OUT_FOR_DELIVERY',
        location: 'Banani Delivery Zone',
        description: 'Assigned to rider for doorstep delivery.',
        occurredAt: new Date(Date.now() - 3_600_000 * 4),
      },
    ])
    .onConflictDoNothing();

  // Seed search intelligence query logs (including zero-result demand gaps)
  await db
    .insert(searchQueryLogs)
    .values([
      { id: 'sq_seed_1', query: 'mechanical keyboard', locale: 'en', resultCount: 1, extractedFilters: { productType: 'PHYSICAL' } },
      { id: 'sq_seed_2', query: 'figma ui kit', locale: 'en', resultCount: 1, extractedFilters: { productType: 'DIGITAL' } },
      { id: 'sq_seed_3', query: 'ergonomic split keyboard', locale: 'en', resultCount: 0, extractedFilters: { productType: 'PHYSICAL' } },
      { id: 'sq_seed_4', query: 'usb-c dac amp', locale: 'en', resultCount: 0, extractedFilters: { productType: 'ALL' } },
    ])
    .onConflictDoNothing();

  console.info('[seed] Completed cleanly (idempotent).');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exit(1);
  });
