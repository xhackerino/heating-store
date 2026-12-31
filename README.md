# Heating store

An online store I designed and built for a heating equipment supplier: catalogue, product configurator, cart, order requests and an admin panel.

> **This is the public version of a store that is live in production.** The code comes from the client's store. To protect their data, the company details, contacts, products, prices and pictures were replaced with placeholders, and the interface was translated into English. The original, with its full commit history, is in a private repository. I can share a link to the live store on request.

![Catalogue with filters](docs/catalog.png)

![Boiler configurator](docs/configurator.png)

## Stack

Next.js 15 (App Router), React 19, TypeScript, PostgreSQL, Prisma, Zod, Vitest, Docker.

## What it does

- **Catalogue** – categories, price and power filters, search that tolerates typos, product comparison, recently viewed products.
- **Configurator** – the options of an outdoor boiler narrow each other down, so only existing variants can be selected.
- **Orders** – a cart in the browser and a checkout that creates an order request. There is no online payment: a manager confirms each order.
- **Admin panel** – products, variants, photos, bulk price changes, CSV export, orders, messages and company details.
- **Email notifications** – optional; the store works without a mail server.

## Where to look in the code

| Topic | File |
| --- | --- |
| Order creation: server-side prices, price-change check, protection from double submits | [`src/app/api/orders/route.ts`](src/app/api/orders/route.ts) |
| Private links to order pages (order numbers are sequential, so a number alone is not enough) | [`src/lib/order-access.ts`](src/lib/order-access.ts) |
| Admin sessions that can be revoked, same-origin check | [`src/lib/auth.ts`](src/lib/auth.ts) |
| Spam scoring for the contact form | [`src/lib/feedback-spam.ts`](src/lib/feedback-spam.ts) |
| Refusing to start in production with unsafe settings | [`src/instrumentation.ts`](src/instrumentation.ts) |
| Data model and migrations | [`prisma/`](prisma) |
| Import of the old site's MySQL dump, dry run by default | [`scripts/migration/import-legacy-cms.ts`](scripts/migration/import-legacy-cms.ts) |

How an order is placed:

1. The browser sends variant IDs, quantities, the prices the customer saw and a random key for this attempt.
2. The server reads current prices from the database. If a price has changed, it returns `409` and the cart is recalculated.
3. The order is saved in one transaction with copies of product names and prices, so later catalogue edits do not change old orders.
4. If the same attempt is sent again, the existing order is returned instead of a second one.
5. Emails are sent after the response, so a slow mail server does not delay the customer.

## Run it locally

You need Node.js 22 and Docker.

1. Copy `.env.example` to `.env` and set `AUTH_SECRET` to a random string of at least 32 characters. In `DATABASE_URL`, use the password `store_local_password`, which is the default of the local container.
2. Start the database and load the demo catalogue:

   ```sh
   docker compose up -d db
   npm ci
   npm run db:deploy
   npm run db:seed
   ```

3. Create an admin password. The command prints an `ADMIN_PASSWORD_HASH` line for `.env`:

   ```sh
   npm run admin:hash
   ```

4. Start the store:

   ```sh
   npm run dev
   ```

The store opens at `http://localhost:3000` and the admin panel at `http://localhost:3000/admin`.

`Dockerfile` and `docker-compose.production.example.yml` show the production setup: one application container and PostgreSQL behind a reverse proxy with HTTPS.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

The tests need no database or mail server.

## Known limits

- Rate limits are kept in memory, so the store is meant to run as a single instance.
- The automated tests cover order creation, order links, contact formats, catalogue search and pricing. The admin panel and page layouts have no automated tests yet.

## Use

The code is published for reading. Please ask before reusing it.
