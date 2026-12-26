# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev                                 # http://localhost:3000
npm run build                               # production build into .next
npm run lint                                # eslint
npx tsc --noEmit                            # type check
npm run preview                             # serve the build on :3300 with a local DB, made-up accounts, test payments

npm test                                    # API tests against the current build, so run "npm run build" first
npm test -- tests/orders.test.mjs           # one file
npm test -- --test-name-pattern="oversell"  # tests by name

node scripts/seed-admin.mjs [password]      # create or reset the admin account
```

`npm test` and `npm run preview` need MongoDB on this machine (`MONGODB_URI=mongodb://127.0.0.1:27117` in `.env`) and refuse any other host. Environment variables are documented in `.env.example`.

Leave these alone unless asked: `.zscripts/`, `watchdog-server.sh`, `keep-alive.sh`, `serve.sh`, `start-*.sh` and `scripts/deploy-watch.mjs` belong to the servers this runs on; some kill processes or deploy by themselves.

## Architecture

Next.js 16 App Router (React 19, Tailwind 4) serving storefront, customer account and admin panel from one Node process. MongoDB through the plain driver (`src/lib/mongodb.ts`), no ORM. The database may be a standalone server, so **multi-document transactions are not available**: anything that must be atomic is a single conditional update.

### Orders, payment and stock

`src/lib/order-service.ts` owns every order transition; route handlers only validate and call it. The store is prepaid only.

1. `POST /api/orders` prices the cart from the database, compares it with the total the customer saw, reserves stock, claims the coupon and stores the order as `Pending Payment`. An idempotency key makes retries return the same order.
2. The payment provider reports to `/api/payments/webhook/[provider]`. `applyPaymentEvent` checks the amount and moves the order to `Processing`. Only then are emails sent and a shipment booked.
3. Unpaid orders expire after 20 minutes. There is no cron: `expireUnpaidOrders` runs with order traffic and catalog reads. It also repeats the work after a payment (`followUpAt`) when the server stopped half-way.

Stock is taken when an order is created. Each taken quantity is recorded in `products.reservations`, which makes releasing it idempotent. Do not write `stock` for an order any other way, and never expose `reservations`. A cancelled paid order or a returned parcel gets `paymentInfo.refundDue`; the shop refunds outside the app and records it (`settle` in `PATCH /api/orders/:id`).

Statuses and allowed transitions are in `src/lib/order-status.ts`.

`src/lib/payments` and `src/lib/shipping` each hold a provider interface and a registry, selected by `PAYMENT_PROVIDER` and `SHIPPING_PROVIDER`. With no payment provider the store takes no orders. The `mock` provider works only when visitor and database are both on this machine, and a production build also needs `LOCAL_PREVIEW=1` (the preview and test scripts set it).

### Catalog

`src/lib/catalog-server.ts` is the only reader of `products` for display. `getPublicCatalog()` returns visible products through a field allow-list and caches them in the process for 15 seconds, so call `invalidateCatalog()` after any write to `products`. `src/lib/catalog-data.ts` holds the seed products and the pure helpers shared with the browser. Seed `sales` and `rating` are placeholders and must never be shown.

Storefront pages are server components that load data with `src/lib/storefront.ts` and pass it to `<ClientStateProvider initialCatalog={...}>` (`src/lib/client-state.tsx`), which holds cart, wishlist and session for everything below it. Without that prop the provider fetches the catalog in the browser.

`src/lib/cart.ts` describes how the browser cart and the account cart are reconciled; read its header before changing it.

### Search and structured data

`src/lib/seo.ts` holds the site URL and the shared JSON-LD builders. Every public page sets its own canonical; never put one in the root layout, because all pages inherit it. Structured data may only state what the page shows: no ratings without reviews, no invented dates, and an `Offer` only while a payment provider is active. FAQ answers live in `src/lib/faq.ts` and feed the page, its schema and `/llms.txt`. `tests/seo.test.mjs` crawls the sitemap and checks these rules.

### Accounts and admin

Sessions are HS256 tokens in the httpOnly `shri_session` cookie (`src/lib/auth-core.ts`, `src/lib/server-auth.ts`). Every API route verifies the session itself with `requireUserStrict` or its admin variant; these also reject cross-site requests. `src/proxy.ts` only redirects pages. `getSession()` in `src/lib/auth.ts` is a browser copy for display, never for access decisions.

Read request bodies with `readJsonObject` or `readTextBody`, never `req.json()`: they limit the size. Signing out stores the token's hash in `revoked_sessions`.

Password reset (`src/lib/password-reset.ts`) needs the mail server from the admin settings and never serves an admin address; that password is reset with `scripts/seed-admin.mjs`.

A user is an admin only while their address is listed in `ADMIN_EMAILS`. SMTP and courier credentials are entered in the admin panel, stored in the `settings` document and never returned by the API.

The home page hero is edited in the admin panel (`src/lib/hero.ts`, `hero-shared.ts`). Uploads go to `public/uploads/hero`. File paths there carry `turbopackIgnore`: without it the build traces the whole project folder.

## Product rules

- Prices, ratings, reviews, stock levels and delivery promises must come from data or from the owner. Do not write placeholder numbers or claims into the storefront.
- Shipping fees and the default minimum order are in `src/lib/constants.ts`; the admin panel can override the minimum.
