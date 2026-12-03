# Noon Store: full-stack e-commerce (MERN + Stripe)

[![CI](https://github.com/OsamaIbrahim1/noon-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/OsamaIbrahim1/noon-ecommerce/actions/workflows/ci.yml)

A Noon-style online store: product catalogue (categories → sub-categories → brands → products), cart, coupons, orders paid by **Stripe** or **Paymob** (local Egyptian payments) or cash on delivery, reviews, and an **admin dashboard**.

| | |
|---|---|
| **API** (`/api`) | Node.js, Express 4, MongoDB (Mongoose), JWT, Joi, Stripe, Cloudinary, Swagger UI, Vitest + Supertest |
| **Web** (`/web`) | React 18, React Router 6 (hash router), Context API, Formik + Yup, Axios, Bootstrap 5 (storefront + admin dashboard at `/#/admin`) |

> Live API docs: run the API and open **http://localhost:3000/docs** (Swagger UI, every endpoint documented and testable).

## Screenshots

Storefront (light and dark mode):

| Home | Products with filters |
|---|---|
| ![Home](docs/screenshots/home-light.png) | ![Products with filters](docs/screenshots/products-filters.png) |
| ![Home, dark mode](docs/screenshots/home-dark.png) | ![Product page with related products](docs/screenshots/product-details.png) |

| Cart and checkout | Wishlist |
|---|---|
| ![Checkout](docs/screenshots/checkout.png) | ![Wishlist](docs/screenshots/wishlist.png) |

Admin dashboard:

| Overview (sales chart, top products) | Orders |
|---|---|
| ![Dashboard overview](docs/screenshots/admin-overview.png) | ![Dashboard orders](docs/screenshots/admin-orders.png) |
| ![Products with image editing](docs/screenshots/admin-products.png) | ![Catalog](docs/screenshots/admin-catalog.png) |

API documentation (Swagger UI at `/docs`):

![Swagger UI](docs/screenshots/swagger.png)

## Highlights

- **Safe checkout.** Stock is reserved with one atomic `updateOne({ stock: { $gte: qty } })`, so two customers can never buy the last item. If anything fails afterwards, the reserved stock is released. Covered by a race-condition test.
- **Stripe done properly.** Checkout Session per order; the webhook verifies Stripe's **signature over the raw body**, and is **idempotent** (only a `Pending` order can become `Paid`, so replays do nothing). Refunds use an idempotency key.
- **Paymob (Egypt).** Intention API + hosted Unified Checkout. The callback is authenticated with **HMAC-SHA512** (constant-time compare), is idempotent, and the paid amount must equal the order total before it is marked paid.
- **Admin dashboard.** Revenue / orders-by-status / low-stock overview, order management (deliver, refund, filter, paginate), product management with image upload, and category / sub-category / brand creation. Access is checked by role in the UI **and** on every API endpoint.
- **Authentication & authorization.** bcrypt hashing, JWT (1 day), e-mail verification, password reset by signed link, role-based access (`user`, `admin`, `superadmin`, `deliver`). Public sign-up can only create normal users.
- **Server-side pricing.** Totals are computed from the database and the cart, never from client input; discounted prices are used consistently in the order, the coupon maths and Stripe line items.
- **Coupons.** Fixed or percentage, date window, per-user assignment and per-user usage limits, auto-expiry by a scheduled job.
- **Hardening.** `helmet`, CORS allow-list from env, rate limiting on login/sign-up/forgot-password, body size limit, upload size/type limits, env validation at boot (fails fast), consistent JSON errors.
- **Documented & tested.** OpenAPI 3 spec served at `/docs`; integration tests run against a real MongoDB in CI.

## Architecture

```
web (React)  ──HTTP/JSON──▶  api (Express)  ──▶ MongoDB
                                  │──▶ Stripe  (Checkout, webhook, refunds)
                                  └──▶ Cloudinary (product/brand/category images)
```

```
api/
  index.js                 # boot: env check, DB, cron, listen
  src/app.js               # createApp(): middlewares + routes (testable, no side effects)
  src/modules/<feature>/   # routes → validation (Joi) → controller
  src/middlewares/         # auth (JWT + roles), validation, error handling, uploads
  src/payment-handler/     # Stripe wrapper
  src/docs/openapi.js      # Swagger spec
  DB/models/               # Mongoose models
  tests/                   # Vitest + Supertest
web/
  src/Components/          # pages and UI
  src/Context/             # cart, orders, brands, categories, products, user
  src/config.js            # API base URL from REACT_APP_API_URL
```

## Run locally

Requirements: Node 18+ and Docker (for MongoDB).

```bash
# 1. database
docker compose up -d mongo

# 2. API
cd api
cp .env.example .env          # fill in the secrets (see comments inside)
npm install
npm run seed:admin            # needs ADMIN_EMAIL / ADMIN_PASSWORD in .env; creates a superadmin
                              # then sign in on the web app and click the "Dashboard" button in the navbar (or open /#/admin)
npm run dev                   # http://localhost:3000  ·  docs at /docs

# 3. Web (new terminal)
cd web
cp .env.example .env
npm install
npm start                     # http://localhost:3000 is taken by the API → CRA asks to use 3001, answer Y
```

Image uploads need Cloudinary credentials. Stripe is optional: without keys `payWithStripe` returns 503 and Cash orders still work.

### Try Stripe locally

```bash
stripe listen --events checkout.session.completed --forward-to localhost:3000/order/webhook
# copy the printed whsec_... into STRIPE_WEBHOOK_SECRET, restart the API
# (the API expects the header prefix from TOKEN_PREFIX, default "accesstoken_", same as the web app)
# pay with test card 4242 4242 4242 4242
```

### Try Paymob locally

1. Create a Paymob (Egypt) test account; from the dashboard copy the **secret key, public key, card integration ID and HMAC secret** into `api/.env` (`PAYMOB_*`).
2. Paymob must reach your machine to send the callback: run a tunnel (e.g. `ngrok http 3000`) and set `PUBLIC_API_URL` to the public URL.
3. Choose *Paymob* at checkout; use the test card from Paymob's docs. The order flips to **Paid** when the signed callback arrives.

Refunds for Paymob orders are done from the Paymob dashboard (Stripe refunds are available through the API/dashboard).

## Dashboard, dark mode and coupons

- **Dashboard button.** Admin and superadmin accounts see a *Dashboard* button in the navbar. The role is read from the API, and every admin request is checked again on the server.
- **Dark mode.** The sun/moon button in the navbar and in the dashboard switches the theme (Bootstrap `data-bs-theme`). The choice is saved in the browser and follows the OS setting on the first visit.
- **Dashboard screens.** Overview (stats), Orders (deliver, refund), Products (add, edit price/stock/discount, add and remove images, delete), Catalog (add and delete categories, sub-categories, brands, and click any image to replace it), Coupons (create, enable/disable) and Users (search, filter, change role, deactivate/re-activate).
- **Coupons.** A coupon created without assigned users is *public*: each customer can use it once at checkout. Coupons assigned to specific users through the API keep their own usage limits.
- **Overview charts.** Daily sales bars (revenue or orders, 7/30/90 days, grouped in `STATS_TIMEZONE`), top 5 products and a "needs restocking" list. Drawn with plain SVG, no chart library. Data: `GET /order/admin/stats?days=`.
- **Low-stock alerts.** When an order takes a product to `LOW_STOCK_THRESHOLD` (default 5) or below, an e-mail goes to `ADMIN_ALERT_EMAIL`: once per product, not once per sale. The dashboard shows the same list.
- **Rename from the dashboard.** Categories, sub-categories and brands can be renamed (pencil in Catalog); the slug follows and duplicates are refused (`PATCH /category|subCategory|brand/rename/:id`).
- **Users screen.** `GET /auth/admin/users` (search, role filter, pagination) for admins; role changes are superadmin-only; staff accounts can only be deactivated by a superadmin.
- **Sample data.** From `api/`: `npm run seed:admin` (once), then `npm run seed:data` to fill the database with 6 categories, sub-categories, brands and about 50 products (generated SVG images, sample EGP prices) plus a demo customer `customer@noonstore.dev` / `Demo@12345`. `npm run seed:reset` wipes the catalogue first. It is idempotent and refuses to run when `NODE_ENV=production`.
- **Search, filters and pagination.** `GET /product/search` (public) filters by text, category, sub-category, brand, price range, minimum rating and stock, sorts by newest / price / rating / discount, and paginates (`page`, `size` up to 48, totals in `pagination`). The products page keeps every filter in the URL, so a filtered view can be shared or bookmarked. Results are cached for 60 s like the rest of the catalogue.
- **Related products.** `GET /product/related/:id` returns up to 8 in-stock products: same brand first, then the sub-category, then the category.
- **Wishlist.** `GET/POST/DELETE /wishlist/:productId` for customers (adding is idempotent, 200 items max). Hearts on every product card, a wishlist page and a counter in the navbar.
- **Login lockout.** Five wrong passwords lock that account for 15 minutes (`429` + `Retry-After`, `code: ACCOUNT_LOCKED`); a successful login resets the counter. `MAX_LOGIN_ATTEMPTS` and `LOGIN_LOCK_MINUTES` tune it. On top of the per-IP rate limit.
- **Unverified accounts.** Logging in with the right password but an unconfirmed e-mail answers `403` with `code: EMAIL_NOT_VERIFIED`; the login page then explains it and offers *Resend confirmation e-mail* (`POST /auth/resendVerification`, same answer for unknown e-mails, rate limited).
- **Local development.** Set `AUTO_VERIFY_EMAIL=true` in `api/.env` to skip the confirmation e-mail. Never enable it in production.

## Performance and operations

- **Cache.** The storefront product list and the category tree are cached for 60 s (`CACHE_TTL_SECONDS`). Any successful write to products, categories, brands, orders or reviews clears the `catalog:` keys, so stock and prices never stay stale. With `REDIS_URL` the cache is shared by all API instances; without it the API uses an in-memory cache.
- **E-mail queue.** Verification and reset e-mails go through a BullMQ queue (4 attempts, exponential backoff) when `REDIS_URL` is set, and through the same retry logic in the background otherwise, so a slow SMTP server never blocks a request. `docker compose up` starts Redis for you.
- **Logs.** One JSON line per request (`requestId`, method, path, status, ms, user id) plus error logs with stack traces; passwords and tokens are redacted. `x-request-id` is accepted and returned for tracing. `LOG_LEVEL` controls verbosity.
- **Metrics.** `GET /metrics` (Prometheus format): request counts and latency histogram per route pattern, cache hit/miss, e-mails sent/failed. Protect it with `METRICS_TOKEN`; in production it stays hidden until a token is set.
- **Health.** `/health` (process is up) and `/health/ready` (database reachable) for load balancers.
- **Error tracking.** Set `SENTRY_DSN` to send unhandled errors to Sentry. No DSN, no overhead.

## Tests


```bash
cd api && docker compose -f ../docker-compose.yml up -d mongo && npm test
cd web && npm test -- --watchAll=false
```

End-to-end (real browser, real API and database). Start MongoDB, then:

```bash
cd api && npm run seed:admin && npm run seed:data && npm start      # AUTO_VERIFY_EMAIL=true in .env
cd web && npx playwright install chromium && npm run e2e           # set ADMIN_EMAIL / ADMIN_PASSWORD to include the dashboard tests
```

It covers browsing and search, dark mode persistence, a cash-on-delivery purchase, the dashboard gate for normal customers and admin product editing. CI runs it in the `e2e` job.

The API suite covers: sign-up/login/verification, role enforcement, token edge cases, price/stock correctness, the **last-item race**, cancel & restock, order ownership, signed/forged/replayed Stripe **and Paymob** webhooks (incl. HMAC field order and amount mismatch), admin endpoints, coupon expiry and the OpenAPI spec. The web suite covers route protection, including the admin role gate. CI (GitHub Actions) runs both suites and the production build on every push.

## API overview

| Area | Endpoints |
|---|---|
| Auth | sign-up, verify e-mail, sign-in, profile, change/reset password, soft delete |
| Catalogue | categories, sub-categories, brands, products (search, sort, filter, pagination, image upload) |
| Cart | add, remove, get, clear |
| Coupons | create/assign, enable/disable, update, list |
| Orders | place, cart → order, pay with Stripe / Paymob, webhooks, deliver, cancel, refund, list |
| Admin | all orders (filter, pagination), dashboard statistics |
| Reviews | add (only after delivery), delete, list |

Full list with schemas and access rules: `/docs`.

## Design decisions & known limitations

- JWT is kept in `localStorage` for simplicity; an httpOnly cookie plus CSRF protection would be the next hardening step.
- The web app uses Create React App (no longer maintained); migrating to Vite is planned.
- The dashboard does not manage coupons yet (the API does; use Swagger).
- Paymob refunds are not automated; do them from the Paymob dashboard.
- E-mail is sent through Gmail SMTP; for production a transactional provider (Resend, SES) would be better.

## License

MIT, see [LICENSE](LICENSE).