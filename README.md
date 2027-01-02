# eShopier

**Single-vendor hybrid e-commerce engine by [DevEleven](https://develeven.net)** — engineered as a strict modular monolith for selling physical hardware and instant-delivery digital goods side by side across Bangladesh and global markets.

**Live Demo:** [eshopier.vercel.app](https://eshopier.vercel.app)

---

## Table of Contents

- [Overview & Key Capabilities](#overview--key-capabilities)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
  - [High-Level Modular Monolith](#high-level-modular-monolith)
  - [Hybrid Checkout & Split Fulfillment Flow](#hybrid-checkout--split-fulfillment-flow)
  - [Enforced Architectural Guardrails](#enforced-architectural-guardrails)
- [Repository Structure](#repository-structure)
- [Domain Modules (12)](#domain-modules-12)
- [Database Schema (32 Tables, 15 Enums)](#database-schema-32-tables-15-enums)
- [Routes & API Reference](#routes--api-reference)
  - [App Router Pages (20)](#app-router-pages-20)
  - [REST API & Webhook Endpoints (28)](#rest-api--webhook-endpoints-28)
- [Local Development](#local-development)
- [Scripts](#scripts)
- [Environment Variables](#environment-variables)
- [Demo Credentials & Sample Data](#demo-credentials--sample-data)
- [Testing & Verification](#testing--verification)
- [Deployment (Vercel + Neon Postgres)](#deployment-vercel--neon-postgres)
- [White-Labeling & Handover](#white-labeling--handover)
- [License & Credits](#license--credits)

---

## Overview & Key Capabilities

eShopier is built to operate as both a flagship **Industrial Design, Tech & Creator Goods** storefront and a clean, white-labelable commerce foundation that can be handed over to clients without rewriting core business logic.

- **Hybrid Commerce (`PHYSICAL` + `DIGITAL`):** Single cart and checkout handle physical hardware, instant digital downloads, and mixed orders using automatic split fulfillment groups.
- **Curated Seeded Catalog:** 24 products across 6 balanced departments (16 Physical + 8 Digital, 37 SKUs, 11 digital asset records) with consistent studio visuals under `public/products/`.
- **Multi-Currency Pricing:** Integer minor-unit storage (`BDT`, `USD`, `EUR`, `GBP`) with explicit per-SKU overrides and deterministic FX rate fallback (`fx_rates`).
- **Multi-Gateway Payment Adapters:** Unified gateway contract supporting `STRIPE`, `SSLCOMMERZ`, `BKASH`, `NAGAD`, `COD` (automatically disabled on digital-only carts), and env-gated `SANDBOX_SHOWCASE` simulator with immutable transaction ledger and HMAC webhook verification.
- **Unified Courier Tracking:** `STEADFAST`, `PATHAO`, `REDX`, and `GLOBAL_GENERIC` carrier adapters with normalized status state machine, webhook ingestion, and public `/track/[orderNumber]` timeline.
- **Full Bilingual Localization (`EN` / `BN`):** 100% key-parity UI dictionaries (`messages/en.json`, `messages/bn.json`), localized catalog tables, locale-aware money formatting, and dual-script typography (`Plus Jakarta Sans`, `JetBrains Mono`, `Hind Siliguri`).
- **Guest-First Shopping & Better Auth RBAC:** Full browsing, search, Q&A, concierge, tracking, and guest cart work without sign-in; signing in at `/checkout` automatically merges the guest cart into the authenticated user cart. Role-gated operations console (`CUSTOMER`, `STAFF`, `ADMIN`).
- **AI Commerce Suite:** Hybrid search with EN/BN natural-language filter extraction and Reciprocal Rank Fusion (RRF), spec-grounded product Q&A, complementary recommendations, DB-grounded Shopping Concierge drawer, and Admin AI Co-pilot (EN/BN copy enrichment + zero-result search demand-gap analytics).
- **Tokenized Design System:** Subtle rounded monochrome industrial minimalism with a refined light-only theme (`src/design-system/tokens.css`), `next/image` optimization, zero inline styles, and zero scattered custom CSS.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `16.5.3` (App Router, Turbopack, Fluid Compute Node.js runtime) |
| UI & Styling | React `19.3.1`, Tailwind CSS `v4`, `lucide-react`, `clsx`, `tailwind-merge` |
| Language | TypeScript `6.0.3` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| Validation | Zod `4.6.7` |
| Database & ORM | PostgreSQL 16 (Docker locally / Neon Postgres in production), Drizzle ORM `0.45.4`, `node-postgres` (`pg` `Pool`), `drizzle-kit` `0.31.11` |
| Authentication | Better Auth `1.7.32` (Drizzle adapter, cookie cache, RBAC) |
| Internationalization | `next-intl` `4.17.5` (`en` default, `bn` localized routes) |
| AI Layer | Vercel AI SDK (`ai` `7.1.21`) + Vercel AI Gateway (deterministic local fallback when unconfigured) |
| Cache & Rate Limiting | Upstash Redis + `@upstash/ratelimit` (in-memory fallback when unconfigured) |
| File Storage | Vercel Blob (private digital asset streaming with showcase fallback) |
| Transactional Email | Resend (structured logger fallback when unconfigured) |
| Testing | Vitest `5.1.2` |
| Lint & Boundaries | ESLint `9.39.5`, `eslint-config-next`, `eslint-plugin-boundaries` `7.4.5` |

---

## System Architecture

### High-Level Modular Monolith

eShopier follows a **Strict Modular Monolith** inside a single Next.js 16 application. Every domain capability lives in an isolated, framework-agnostic module under `src/modules/<module>/` structured into:

- `domain/` — pure business rules, calculators, and state machines (zero I/O)
- `application/` — orchestration services and cross-module use cases (calls peer modules only via their public `index.ts`)
- `infrastructure/` — Drizzle repositories, external SDK adapters, and webhook verifiers
- `schemas.ts` — Zod contracts shared across layers
- `index.ts` — sole public barrel export allowed to outside callers

```mermaid
flowchart TD
  Client["Browser / Mobile Client"] --> Proxy["src/proxy.ts (next-intl + Optimistic Session Guard)"]
  Proxy --> App["src/app/** (Thin RSC Pages & REST API Routes)"]
  App --> DS["src/design-system/** (Tokenized UI Components)"]
  App --> ModPublic["src/modules/*/index.ts (Public Module Barrels)"]

  subgraph Modules["src/modules/* (Framework-Agnostic Core)"]
    ModApp["application/ (Use Cases & Orchestrators)"]
    ModDomain["domain/ (Pure Rules & State Machines)"]
    ModInfra["infrastructure/ (Repositories & Adapters)"]
    ModApp --> ModDomain
    ModApp --> ModInfra
  end

  ModPublic --> ModApp
  ModInfra --> DB["src/db (Drizzle ORM + Lazy pg Pool)"]
  DB --> Postgres["PostgreSQL 16 (Local Docker / Neon Serverless)"]

  ModInfra --> Redis["Upstash Redis (Rate Limit Fallback)"]
  ModInfra --> Blob["Vercel Blob (Private Digital Assets)"]
  ModInfra --> AI["Vercel AI Gateway (Search / Q&A / Concierge)"]
  ModInfra --> Resend["Resend (Transactional Email)"]
  ModInfra --> Gateways["Payment Adapters (Stripe, SSLCommerz, bKash, Nagad, COD, Sandbox)"]
  ModInfra --> Couriers["Courier Adapters (Steadfast, Pathao, RedX, Global)"]
```

### Hybrid Checkout & Split Fulfillment Flow

```mermaid
sequenceDiagram
  actor Shopper
  participant UI as Storefront / Checkout
  participant API as /api/v1/checkout
  participant Cart as cart + pricing
  participant Inv as inventory
  participant Ord as orders + payments
  participant Dig as digital-delivery
  participant Ship as shipping

  Shopper->>UI: Add physical and/or digital SKUs (guest or signed-in)
  Shopper->>UI: Optional sign-in at /checkout
  UI->>Cart: Auto-merge guest cart into user cart
  Shopper->>API: POST /api/v1/checkout (with Idempotency-Key)
  API->>Cart: Hydrate items, apply coupon & shipping zone
  API->>Ord: Create idempotent order & fulfillment groups
  API->>Inv: Reserve stock for PHYSICAL variants
  API-->>UI: Redirect to gateway or SANDBOX_SHOWCASE
  Shopper->>Ord: Complete payment / signed webhook callback
  Ord->>Ord: Append immutable payment transaction ledger entry
  alt Has DIGITAL items
    Ord->>Dig: Issue license key & download entitlement immediately
  end
  alt Has PHYSICAL items
    Ord->>Inv: Consume reserved stock
    Ord->>Ship: Ready for courier dispatch (Steadfast / Pathao / RedX / Global)
  end
```

### Enforced Architectural Guardrails

Architecture rules are mechanically enforced in `eslint.config.mjs` via `eslint-plugin-boundaries` v7, `no-restricted-imports`, and `no-restricted-syntax`:

| Rule | Enforced Policy |
| --- | --- |
| App transport boundary | `src/app/**` may never import `src/db/**` or deep module internals (`src/modules/*/domain|application|infrastructure`). Only `src/modules/*/index.ts` is allowed. |
| Design system isolation | `src/design-system/**` may only import `design-system`, `shared`, and `i18n` — never `src/modules/**`, `src/db/**`, or `src/app/**`. |
| Pure domain layer | `src/modules/*/domain/**` may only import its own `domain`, its own `schemas.ts`, and `src/shared/**` (no I/O, no DB, no peer modules). |
| Framework-agnostic core | All files under `src/modules/**` forbid importing `react`, `react-dom`, or `next/*`. |
| Anti-messiness UI hygiene | Inline `style={{}}` JSX attributes are forbidden across `src/app/**/*.tsx` and `src/design-system/**/*.tsx`. |
| Strict typing | `@typescript-eslint/no-explicit-any: "error"` plus TypeScript `strict`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes`. |
| i18n parity | `tests/unit/i18n-parity.test.ts` asserts exact 1:1 key parity between `messages/en.json` and `messages/bn.json`. |
| Unified SQL transactions | `src/db/index.ts` uses lazy `node-postgres` (`pg` `Pool`) so Better Auth transactions and build-time static analysis both work seamlessly. |

---

## Repository Structure

```text
eshopier/
├── docker-compose.yml            # Local Postgres 16 container (127.0.0.1:5433)
├── drizzle.config.ts             # Drizzle Kit config (prefers DATABASE_URL_UNPOOLED)
├── eslint.config.mjs             # Boundary, framework-agnostic & anti-inline-style rules
├── next.config.ts                # next-intl plugin + image format optimization
├── package.json                  # Dependencies & pnpm scripts
├── tsconfig.json                 # Strict TypeScript 6 configuration
├── vercel.ts                     # Vercel build config (`pnpm db:sync && pnpm build`)
├── vitest.config.ts              # Vitest test runner config
├── .env.example                  # Documented environment variable template
├── messages/
│   ├── en.json                   # English dictionary (default locale)
│   └── bn.json                   # Bengali dictionary (1:1 parity enforced by test)
├── public/products/              # 24 studio product visuals (11 JPG + 13 cohesive SVG)
├── scripts/
│   ├── db-sync.ts                # Auto push + idempotent seed helper for Vercel builds
│   └── seed.ts                   # Idempotent seed (6 departments, 24 products, 37 SKUs, demo data)
├── src/
│   ├── proxy.ts                  # Next.js 16 proxy (next-intl + optimistic auth cookie guard)
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── layout.tsx        # Root locale layout & dual-script fonts
│   │   │   ├── (storefront)/     # Public shopper pages (12 routes)
│   │   │   └── (admin)/admin/    # Role-gated operations console (4 routes)
│   │   └── api/
│   │       ├── auth/[...all]/    # Better Auth handler (503 guard if DB missing)
│   │       └── v1/               # Versioned REST API & webhook handlers (17 routes)
│   ├── db/
│   │   ├── index.ts              # Lazy singleton pg Pool + Drizzle client
│   │   └── schema/               # Modular table & enum definitions (9 files)
│   ├── design-system/
│   │   ├── tokens.css            # Light/dark CSS variables & Tailwind v4 @theme inline
│   │   ├── primitives/           # Button, Badge, Surface
│   │   ├── auth/                 # Better Auth client & sign-in/up/out forms
│   │   ├── storefront/           # Header, Footer, ProductCard, CartDrawer, Concierge, Checkout, Track
│   │   └── admin/                # Dispatch controls, AI enrichment panel, store settings form
│   ├── i18n/                     # next-intl routing, navigation helpers, request config
│   ├── modules/                  # 12 strict 4-layer domain modules
│   └── shared/                   # Errors, Result, money math, cookies, env, logger, rate-limit, email
└── tests/unit/                   # 11 Vitest unit test suites (33 tests)
```

---

## Domain Modules (12)

| Module | Path | Responsibility |
| --- | --- | --- |
| `identity` | `src/modules/identity` | Better Auth instance (`trustedOrigins` for local & Vercel URLs), session lookup, RBAC guards (`CUSTOMER`, `STAFF`, `ADMIN`). |
| `store-config` | `src/modules/store-config` | White-label store metadata (DB-backed `store_settings` with safe static defaults), enabled currencies/gateways/couriers. |
| `catalog` | `src/modules/catalog` | Localized categories & products (`en`/`bn`), multi-variant SKUs, specs, media, reviews, inventory status, admin stats. |
| `pricing` | `src/modules/pricing` | Integer minor-unit price resolution, FX fallback math, coupon validation (`PERCENTAGE` / `FIXED_MINOR`), shipping zone calculation. |
| `cart` | `src/modules/cart` | Persistent guest/user carts, hybrid cart analysis (`PHYSICAL` / `DIGITAL` / mixed), automatic guest-to-user merge on login. |
| `inventory` | `src/modules/inventory` | Stock availability checks, time-bound checkout reservations, release/expiration, and atomic consumption on settlement. |
| `orders` | `src/modules/orders` | Idempotent order creation, status transition state machine, split fulfillment groups, customer order history. |
| `payments` | `src/modules/payments` | Unified gateway adapter contract (`STRIPE`, `SSLCOMMERZ`, `BKASH`, `NAGAD`, `COD`, `SANDBOX_SHOWCASE`), HMAC verification, immutable ledger. |
| `digital-delivery` | `src/modules/digital-delivery` | Entitlement issuance, license key generation, download limits & expiry rules, private Vercel Blob streaming with showcase fallback. |
| `shipping` | `src/modules/shipping` | `STEADFAST`, `PATHAO`, `REDX`, and `GLOBAL_GENERIC` carrier adapters, shipment state machine, normalized tracking timeline. |
| `checkout` | `src/modules/checkout` | End-to-end idempotent checkout orchestrator coordinating `cart`, `pricing`, `inventory`, `orders`, `payments`, and `digital-delivery`. |
| `ai` | `src/modules/ai` | EN/BN natural-language filter extraction, hybrid RRF search ranking, complementary recommendations, spec-grounded Q&A, concierge, admin enrichment & demand-gap analytics. |

---

## Database Schema (32 Tables, 15 Enums)

All schemas live under `src/db/schema/` and are re-exported from `src/db/schema/index.ts`.

| Schema File | Tables | Key Design Notes |
| --- | --- | --- |
| `enums.ts` | — (15 enums) | `coupon_type`, `courier_provider`, `currency_code`, `entitlement_status`, `fulfillment_status`, `fulfillment_type`, `locale_code`, `order_status`, `payment_provider`, `payment_tx_type`, `product_status`, `product_type`, `reservation_status`, `shipment_status`, `user_role`. |
| `identity.ts` | `user`, `session`, `account`, `verification`, `audit_logs` | Better Auth tables extended with `role`, `preferred_locale`, `preferred_currency`, plus admin audit log trail. |
| `store-config.ts` | `store_settings`, `fx_rates` | White-label brand configuration and integer-micros FX rates (`USD = 1_000_000`). |
| `catalog.ts` | `categories`, `category_translations`, `products`, `product_translations`, `product_variants`, `variant_prices`, `product_media`, `inventory_items`, `reviews` | Separate localized EN/BN translation tables, per-SKU multi-currency minor-unit pricing (`uniqueIndex` on `variant_id + currency_code`). |
| `cart-pricing.ts` | `coupons`, `carts`, `cart_items`, `stock_reservations` | Persistent guest/user carts (`uniqueIndex` on `cart_id + variant_id`) and expiring inventory reservations. |
| `orders-payments.ts` | `orders`, `order_items`, `fulfillment_groups`, `payment_transactions` | Immutable snapshots for SKU/title/price/address, `idempotency_key`, split `PHYSICAL`/`DIGITAL` groups, idempotent provider event ledger. |
| `fulfillment.ts` | `digital_assets`, `digital_entitlements`, `digital_download_logs`, `shipping_zones`, `shipments`, `shipment_events` | License keys, download counters, courier consignments (`uniqueIndex` on `carrier + tracking_code`), and normalized event timeline. |
| `ai.ts` | `search_query_logs`, `ai_review_summaries` | Tracks query volume and zero-result demand gaps for Admin AI insights. |

> **Extensions:** `scripts/seed.ts` automatically attempts to enable `pg_trgm` and `vector` (`pgvector`) if supported by the Postgres host (both are enabled on Neon Postgres; `vector` degrades gracefully on stock local `postgres:16-alpine`).

---

## Routes & API Reference

### App Router Pages (20)

All page routes are served under `/[locale]` (`/` defaults to `en`; `/bn/...` serves Bengali).

| Route | Access | Purpose |
| --- | --- | --- |
| `/[locale]` | Public | Storefront hero, tag-cached featured studio grid, 3×2 department grid, shopping promises. |
| `/[locale]/catalog` | Public | SQL-filtered & paginated catalog (`?page=`) by department, type, sort, and query. |
| `/[locale]/products/[slug]` | Public | Product detail page, variant switcher, live stock/format info, specs, verified-buyer review submission, AI Q&A, recommendations. |
| `/[locale]/search` | Public | Hybrid search with EN/BN natural-language filter extraction and badge breakdown. |
| `/[locale]/checkout` | Public / Auth | Adaptive hybrid checkout with live shipping/discount/coupon quote preview and guest cart merge. |
| `/[locale]/checkout/sandbox/[orderNumber]` | Owner / Token (env+DB gated) | Interactive `SANDBOX_SHOWCASE` payment simulator (`PAID` / `FAILED`). |
| `/[locale]/orders/[orderNumber]` | Owner / Token | Order breakdown, split fulfillment groups, cancel/print-invoice controls, digital license keys & downloads, tracking link. |
| `/[locale]/track` | Public | Public courier tracking lookup form. |
| `/[locale]/track/[orderNumber]` | Public | Normalized shipment event timeline (`STEADFAST`, `PATHAO`, `REDX`, `GLOBAL_GENERIC`). |
| `/[locale]/sign-in` | Public | Better Auth sign-in with `?next=` redirect, forgot-password link, and demo fill buttons. |
| `/[locale]/sign-up` | Public | Better Auth registration preserving `?next=` redirect. |
| `/[locale]/forgot-password` | Public | Resend-backed password reset request form (enumeration-safe). |
| `/[locale]/reset-password` | Public (token) | Token-verified password update flow. |
| `/[locale]/account` | Authenticated | Profile summary, auto-claimed guest orders & digital library with instant downloads. |
| `/[locale]/admin` | `STAFF` / `ADMIN` | Catalog, order, revenue, user, and zero-result search KPI overview. |
| `/[locale]/admin/products` | `STAFF` / `ADMIN` | Full product creation, inline price/stock/status/featured editing, archiving, and Blob uploads. |
| `/[locale]/admin/coupons` | `STAFF` / `ADMIN` | Promo code creation, activation toggle, usage tracking, and deletion. |
| `/[locale]/admin/orders` | `STAFF` / `ADMIN` | Order list, courier consignment dispatch, status progression, cancel & refund actions. |
| `/[locale]/admin/ai` | `STAFF` / `ADMIN` | Zero-result demand gaps, top search queries, and EN/BN product draft enrichment with Save Draft to Catalog. |
| `/[locale]/admin/settings` | `STAFF` / `ADMIN` (`ADMIN` write) | White-label brand metadata, tagline, support email, and sandbox payment toggle. |

### REST API & Webhook Endpoints (28)

| Method(s) | Endpoint | Purpose |
| --- | --- | --- |
| `GET`, `POST` | `/api/auth/[...all]` | Better Auth endpoints (returns clean HTTP `503` if `DATABASE_URL` is missing). |
| `GET` | `/api/v1/health` | Service health with live Postgres connectivity ping (HTTP `503` when degraded). |
| `GET` | `/api/v1/cart` | Fetch or initialize hydrated guest/user cart. |
| `POST` | `/api/v1/cart/items` | Add SKU variant to cart and attach HTTP-only cart cookie. |
| `PATCH`, `DELETE` | `/api/v1/cart/items/[variantId]` | Update line quantity or remove line item. |
| `POST` | `/api/v1/cart/coupon` | Apply or clear promo code on cart. |
| `POST` | `/api/v1/checkout/quote` | Server-computed live quote returning subtotal, discount, shipping, and total. |
| `POST` | `/api/v1/checkout` | Rate-limited, idempotent checkout orchestrator (returns signed guest order token). |
| `POST` | `/api/v1/orders/[orderNumber]/cancel` | Owner/staff/token-gated order cancellation with reservation release, restock, and entitlement revocation. |
| `POST` | `/api/v1/payments/sandbox` | Owner/token-gated simulated `PAID` / `FAILED` settlement when both DB and env flags enable sandbox mode. |
| `POST` | `/api/v1/webhooks/payments/[provider]` | Verified payment webhook ingestion (Stripe `Stripe-Signature`, SSLCommerz form IPN validation, internal HMAC). |
| `POST` | `/api/v1/webhooks/couriers/[carrier]` | Verified courier status webhook ingestion (`COURIER_WEBHOOK_SECRET` / HMAC / Bearer; fails closed in production). |
| `GET`, `POST` | `/api/v1/cron/sweep-reservations` | `CRON_SECRET`-authenticated job releasing expired stock reservations and expiring abandoned orders. |
| `GET` | `/api/v1/digital/download/[entitlementId]` | Authorized digital asset download (owner session, admin, or signed `?token=`). |
| `POST` | `/api/v1/products/[slug]/reviews` | Rate-limited customer review submission with automatic `verifiedPurchase` detection. |
| `GET` | `/api/v1/track/[orderNumber]` | Public JSON shipment tracking payload. |
| `GET` | `/api/v1/search` | Hybrid search API returning products and extracted EN/BN filters. |
| `POST` | `/api/v1/ai/concierge` | DB-grounded Shopping Concierge endpoint. |
| `POST` | `/api/v1/ai/product-qa` | Spec-grounded Product Q&A endpoint. |
| `GET`, `POST` | `/api/v1/admin/products` | List all products (incl. draft/archived) and create products with cache invalidation (`STAFF`/`ADMIN`). |
| `PATCH`, `DELETE` | `/api/v1/admin/products/[productId]` | Update product status/price/stock or archive product with cache invalidation (`STAFF`/`ADMIN`). |
| `POST` | `/api/v1/admin/uploads` | Upload validated catalog images/assets to Vercel Blob (`STAFF`/`ADMIN`). |
| `GET`, `POST` | `/api/v1/admin/coupons` | List and create promo codes (`STAFF`/`ADMIN`). |
| `PATCH`, `DELETE` | `/api/v1/admin/coupons/[couponId]` | Toggle/update or delete promo codes (`STAFF`/`ADMIN`). |
| `POST` | `/api/v1/admin/orders/[orderNumber]/refund` | Issue full or partial refund with ledger entry and entitlement revocation (`STAFF`/`ADMIN`). |
| `POST`, `PATCH` | `/api/v1/admin/shipments` | Dispatch courier consignment or advance shipment status (`STAFF`/`ADMIN`). |
| `POST` | `/api/v1/admin/ai/enrich` | Generate localized EN/BN product draft copy (`STAFF`/`ADMIN`). |
| `PATCH` | `/api/v1/admin/store-config` | Update white-label store settings (`ADMIN` only). |

---

## Local Development

### Prerequisites

- **Node.js** `>= 22.0.0`
- **pnpm** `12.x` (`corepack enable`)
- **Docker** (for local Postgres 16) — or a Neon Postgres connection string

### Quick Start

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Create `.env.local` from template:**
   ```bash
   cp .env.example .env.local
   ```
   Set at minimum:
   ```env
   DATABASE_URL=postgresql://eshopier:eshopier_dev@127.0.0.1:5433/eshopier
   BETTER_AUTH_SECRET=<generate-with: openssl rand -base64 36>
   BETTER_AUTH_URL=http://localhost:3000
   ESHOP_SANDBOX_PAYMENTS_ENABLED=true
   ```

3. **Start local Postgres 16** (bound to `127.0.0.1:5433` to avoid colliding with default `5432`):
   ```bash
   docker compose up -d
   ```

4. **Push Drizzle schema & seed 24 products + demo accounts:**
   ```bash
   pnpm db:push
   pnpm db:seed
   ```
   *(Running `pnpm db:seed` multiple times is safe and idempotent.)*

5. **Start the development server:**
   ```bash
   pnpm dev
   ```
   If port `3000` is occupied by another local project, run on `3001` (already whitelisted in Better Auth `trustedOrigins`):
   ```bash
   pnpm dev -- -p 3001
   ```

Open [http://localhost:3000](http://localhost:3000) (English) or [http://localhost:3000/bn](http://localhost:3000/bn) (Bengali).

---

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start Next.js 16 dev server (Turbopack). |
| `pnpm build` | Build production bundle. |
| `pnpm start` | Serve production build. |
| `pnpm lint` | Run ESLint + architectural boundary rules. |
| `pnpm typecheck` | Run `tsc --noEmit` with strict TypeScript flags. |
| `pnpm test` | Run all Vitest unit test suites. |
| `pnpm check` | Run `typecheck && lint && test`. |
| `pnpm db:generate` | Generate Drizzle SQL migration files under `src/db/migrations`. |
| `pnpm db:migrate` | Apply Drizzle migrations using `.env.local`. |
| `pnpm db:push` | Push current Drizzle schema directly to Postgres using `.env.local`. |
| `pnpm db:seed` | Run idempotent catalog, FX, zones, coupons, order, and demo user seed. |
| `pnpm db:sync` | Runs versioned `drizzle-kit migrate` when `src/db/migrations/*.sql` exists (guards `push --force` and auto-seed behind explicit opt-ins in production). |

---

## Environment Variables

See [`.env.example`](.env.example) for the complete template. Optional integrations degrade gracefully with clean local fallbacks when unset.

| Category | Variable(s) | Required | Notes |
| --- | --- | --- | --- |
| Database | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Yes | Local Docker (`127.0.0.1:5433`) or Neon Postgres. `drizzle.config.ts` prefers `DATABASE_URL_UNPOOLED` for DDL. |
| Auth | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Yes | Random secret + canonical base URL (e.g., `https://eshopier.vercel.app` in prod). |
| Security & Cron | `ORDER_ACCESS_SECRET`, `CRON_SECRET`, `COURIER_WEBHOOK_SECRET` | Recommended (Prod) | HMAC secret for guest order/download tokens, Bearer secret for reservation sweep cron, and courier webhook verification (fails closed in production when unset). |
| Showcase | `ESHOP_SANDBOX_PAYMENTS_ENABLED`, `ESHOP_ALLOW_SCHEMA_PUSH`, `ESHOP_AUTO_SEED` | Optional | Sandbox payment toggle (must also be enabled in DB settings) and explicit production opt-ins for `db:sync`. |
| AI | `AI_GATEWAY_API_KEY` | Optional | Uses deterministic grounded fallbacks when unset. |
| Rate Limit | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional | Uses in-memory limiter fallback when unset. |
| Blob Storage | `BLOB_READ_WRITE_TOKEN`, `BLOB_STORE_ID` | Optional | Private digital asset streaming; falls back to showcase archive response locally. |
| Email | `RESEND_API_KEY`, `EMAIL_FROM` | Optional | Logs structured email events when unset. |
| Payments | `STRIPE_*`, `SSLCOMMERZ_*`, `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`, `BKASH_IS_LIVE`, `NAGAD_*`, `NAGAD_IS_LIVE` | Optional | Live gateway credentials for production payment processing (sandbox fallback when unconfigured). |
| Couriers | `STEADFAST_*`, `PATHAO_CLIENT_ID`, `PATHAO_CLIENT_SECRET`, `PATHAO_USERNAME`, `PATHAO_PASSWORD`, `PATHAO_STORE_ID`, `PATHAO_IS_LIVE`, `REDX_API_TOKEN`, `REDX_IS_LIVE` | Optional | Live carrier dispatch credentials for Bangladesh couriers (sandbox fallback when unconfigured). |

> Never commit `.env.local` or secret values to version control.

---

## Demo Credentials & Sample Data

Seeded by `pnpm db:seed` (one-click fill buttons are also provided on `/sign-in`):

| Role | Email | Password | Access |
| --- | --- | --- | --- |
| `ADMIN` | `admin@develeven.net` | `AdminPass123!` | Full storefront + `/admin` (orders, couriers, AI insights, settings) |
| `CUSTOMER` | `customer@develeven.net` | `CustomerPass123!` | Storefront + `/account` order history & digital library |

- **Promo Codes:** `DEV10` (10% off) · `WELCOME20` (\$20 off USD orders >= \$100)
- **Sample Tracked Order:** `ESH-2026-000101` (`STEADFAST`, tracking code `STF-2026-884210`, status `OUT_FOR_DELIVERY`) at `/track/ESH-2026-000101`
- **Seeded Catalog:** 6 departments (`Keyboards & Input`, `Audio & Acoustics`, `Desk Architecture`, `Power, Docks & Capture`, `UI & Design Systems`, `Creator Media & Guides`), 24 products (16 Physical + 8 Digital), 37 SKU variants, 11 digital assets.

---

## Testing & Verification

Run the full quality gate before opening or merging a pull request:

```bash
pnpm check && pnpm build
```

Current Vitest test suites (`tests/` — **16 files, 51 tests**):

**Unit tests (`tests/unit/` — 14 files, 43 tests):**

- `ai-search.test.ts` — EN/BN natural-language filter parsing & RRF ranking
- `cart-rules.test.ts` — Hybrid cart classification & guest/user quantity merge
- `catalog-pricing.test.ts` — SKU price resolution & stock status derivation
- `digital-entitlement.test.ts` — Download limits, expiry & license invariants
- `i18n-parity.test.ts` — Strict 1:1 key parity between `messages/en.json` and `messages/bn.json`
- `money.test.ts` — Integer minor-unit formatting & unified FX conversion
- `order-access-token.test.ts` — Signed HMAC order access token generation & timing-safe verification
- `payment-adapters.test.ts` — bKash/Nagad URLs, tokenized payload builder & sandbox fallback
- `pricing-engine.test.ts` — Coupons, subtotals & shipping zone calculations
- `rbac.test.ts` — `CUSTOMER` / `STAFF` / `ADMIN` access guards
- `shipping-tracking.test.ts` — Carrier status normalization, shipment state machine & adapter fallbacks
- `state-machines.test.ts` — Order, expiry, refund & fulfillment group transition guards
- `store-config.test.ts` — Default & override config resolution
- `webhook-security.test.ts` — Stripe `Stripe-Signature`, replay-window, and courier webhook authentication

**API integration tests (`tests/integration/` — 2 files, 8 tests):**

- `api-security.test.ts` — `health`, `cron/sweep-reservations`, `webhooks/couriers`, `digital/download`, `payments/sandbox`, and `admin/products` route guards
- `checkout-quote.test.ts` — `POST /api/v1/checkout/quote` unconfigured 503 + structured quote response

Versioned Drizzle SQL baseline migration is checked in under `src/db/migrations/` (`0000_baseline_init.sql` covering all 32 tables).

---

## Deployment (Vercel + Neon Postgres)

`vercel.ts` configures Vercel builds with:

```ts
buildCommand: 'pnpm db:sync && pnpm build'
```

Every production or preview deployment automatically:
1. Pushes the Drizzle schema (`drizzle-kit push --force`) using `DATABASE_URL_UNPOOLED` / `DATABASE_URL`.
2. Runs the idempotent seed (`scripts/seed.ts`), enabling `pg_trgm` and `vector` extensions on Neon Postgres.
3. Builds the Next.js 16 Turbopack application on Vercel Fluid Compute (Node.js runtime).

**Required Vercel Environment Variables:**
- `DATABASE_URL` / `DATABASE_URL_UNPOOLED` (automatically attached via Vercel Marketplace Neon Postgres integration)
- `BETTER_AUTH_SECRET` (encrypted, `production` + `preview` + `development`)
- `BETTER_AUTH_URL` (e.g., `https://eshopier.vercel.app` for `production`)
- `ESHOP_SANDBOX_PAYMENTS_ENABLED` (`true` for showcase demos; `false` when live gateways are active)

---

## White-Labeling & Handover

To rebrand eShopier for a client deployment without touching domain logic:

1. **Brand Metadata:** Update `brandName`, `organization`, `taglineEn`, `taglineBn`, `supportEmail`, default locale/currency, and sandbox mode directly from `/admin/settings` (persisted in `store_settings`).
2. **Visual Tokens:** Edit light/dark CSS variables in `src/design-system/tokens.css`.
3. **Copy & Translations:** Update `messages/en.json` and `messages/bn.json` (verified by `tests/unit/i18n-parity.test.ts`).
4. **Catalog:** Replace or extend seed records in `scripts/seed.ts` and visuals under `public/products/`.
5. **Payment & Courier Credentials:** Supply live provider keys in environment variables to swap cleanly from showcase mode to live settlement/dispatch.

---

## License & Credits

Built and maintained by **[DevEleven](https://develeven.net)**. All rights reserved.
