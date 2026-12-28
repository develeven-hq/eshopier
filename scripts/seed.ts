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
    id: 'cat_digital',
    slug: 'digital-systems',
    sortOrder: 4,
    en: {
      name: 'Digital Systems',
      description: 'Instant-download UI kits, color grading LUTs, and field manuals.',
    },
    bn: {
      name: 'ডিজিটাল সিস্টেম',
      description: 'ইনস্ট্যান্ট ডাউনলোডযোগ্য UI কিট, কালার LUT এবং টেকনিক্যাল গাইড।',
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
    imageUrl: '/products/k-75-keyboard.svg',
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
    imageUrl: '/products/m-01-monitors.svg',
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
    imageUrl: '/products/l-04-desk-lamp.svg',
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
    imageUrl: '/products/d-02-desk-mat.svg',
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
    imageUrl: '/products/h-12-headphones.svg',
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
    imageUrl: '/products/monolith-ui-kit.svg',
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
    categoryId: 'cat_digital',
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
    categoryId: 'cat_digital',
    type: 'DIGITAL',
    featured: false,
    brand: 'DevEleven Press',
    badgeLabel: 'EDITION 02',
    imageUrl: '/products/systems-field-manual.svg',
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
