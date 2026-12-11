# Coastal

Coastal is a mobile-first phone charm storefront for India, built with the Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, PostgreSQL, and Prisma.

## What is included

- Original local SVG placeholder artwork and six product categories.
- Responsive catalogue search, category filters, sorting, and product detail pages.
- Admin product management with a signed, HTTP-only admin session, PostgreSQL-backed login throttling, and a licensing confirmation for Cartoon & Fan products.
- Customer phone OTP login through MSG91, customer sessions, guest/customer carts, prepaid Razorpay checkout, and account order history.
- Server-calculated order prices, Razorpay signature and payment verification, and signed, deduplicated webhook processing.
- Wholesale applications with admin approval, admin-managed minimum quantities and rates, and pricing visible only to approved wholesale accounts.
- Return/refund requests for captured orders with a required, server-validated opening video stored as an authenticated Cloudinary asset and reviewed by an admin.
- Split-the-Pair gifting for one pair item, with two recipient addresses/messages, complimentary extra shipping, an encrypted private link token, and a payment-gated QR gift page.
- Build-a-Charm with server-validated configuration and server-calculated component pricing; Dangle Studio uses draggable spring motion, Charm Match asks three questions, and Reel-to-Cart uses original placeholder artwork until real clips are provided.
- A calm Blessing Corner page for devotional products.
- Checkout is prepaid only. Orders show dispatch in 5-6 days. Shipping is complimentary (₹0).

## Run locally

```powershell
npm install
Copy-Item .env.example .env
```

Set `DATABASE_URL` and `DIRECT_URL` to your PostgreSQL connection strings, `COASTAL_ADMIN_PASSWORD` (at least 12 characters), `COASTAL_SESSION_SECRET` and `COASTAL_GIFT_LINK_SECRET` (each at least 32 characters), and `NEXT_PUBLIC_SITE_URL` in `.env`. `DATABASE_URL` is used by the app; `DIRECT_URL` is used by Prisma for migrations. For local PostgreSQL, both can use the same URL. Create a PostgreSQL database, then initialize it and load the sample products:

```powershell
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
npm run dev
```

Visit `http://localhost:3000`; the interactive pages are `/build-a-charm`, `/dangle-studio`, `/charm-match`, `/reels`, and `/blessings`. Customer login is at `/login`, wholesale applications/prices at `/wholesale`, and product administration at `/admin/login`. Admins review orders at `/admin/orders`, buyers at `/admin/wholesale`, and return requests at `/admin/returns`. Cart and catalogue browsing work without provider credentials. OTP, prepaid checkout, split-gift QR codes, and video uploads require the provider configuration below.

The development and production scripts use Next.js Webpack mode for reliable Windows native CSS-module resolution in this workspace.

## Customer login and prepaid checkout

Add these server-side values to `.env` to enable OTP and Razorpay test checkout:

| Variable | Purpose |
| --- | --- |
| `MSG91_AUTH_KEY` | MSG91 authentication key |
| `MSG91_TEMPLATE_ID` | MSG91 Flow template configured for the six-digit Coastal OTP |
| `MSG91_SENDER_ID` | Approved sender ID |
| `MSG91_OTP_VARIABLE` | OTP template variable; defaults to `OTP` |
| `RAZORPAY_KEY_ID` | Razorpay key ID (use test credentials during development) |
| `RAZORPAY_KEY_SECRET` | Server-side Razorpay API and checkout signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | Separate secret configured for the Razorpay webhook |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name for private return-video storage |
| `CLOUDINARY_API_KEY` | Server-side Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Server-only Cloudinary API secret |
| `COASTAL_GIFT_LINK_SECRET` | Separate 32+ character server secret used to encrypt private split-gift link tokens |
| `NEXT_PUBLIC_SITE_URL` | Canonical storefront origin used to generate gift links (for example `https://coastal.example`) |

Confirm the MSG91 Flow request format and template variable using the merchant account before enabling OTP delivery. Never expose provider secrets in client-side variables.

The checkout uses complimentary shipping. The customer and server both display/calculate ₹0 shipping, including split-pair gifts.

Wholesale applicants sign in with OTP and provide a business name; GSTIN is optional. Only an admin can approve applicants or set wholesale prices/minimum quantities. Approved prices are rendered only for approved customer sessions.

Return requests are available for captured orders and require a video in MP4, WebM, or QuickTime format, up to 4 MB. The server checks the file signature and size, uploads it to Cloudinary as an authenticated asset, and only exposes a short-lived private download link in the admin review page. Configure Cloudinary before accepting return requests.

## Vercel deployment

1. Import the repository into Vercel and keep the repository root as the project root. Vercel can use the existing Next.js build configuration; migrations are not run automatically during the build.
2. Provision a production PostgreSQL database and set `DATABASE_URL` and `DIRECT_URL` in the Vercel Production environment. Use the provider's recommended pooled URL for `DATABASE_URL` application traffic, and a direct or session-mode URL for `DIRECT_URL` migrations.
3. Configure `COASTAL_SESSION_SECRET`, `COASTAL_GIFT_LINK_SECRET`, `COASTAL_ADMIN_PASSWORD`, MSG91, Razorpay, and Cloudinary variables in Vercel Project Settings → Environment Variables. Keep secrets server-only and separate Preview/Test credentials from Production/Live credentials.
   Set `NEXT_PUBLIC_SITE_URL` to the canonical production HTTPS domain so split-gift QR codes point to the deployed store.
4. Apply migrations from a trusted environment with both production database URLs before the first deployment and after schema changes. Prisma uses `DIRECT_URL` for migration commands:

   ```powershell
   npm run db:deploy
   ```

5. In Razorpay, register `https://YOUR-DOMAIN/api/webhooks/razorpay`, select `payment.captured` and `payment.failed`, and set the matching signing secret as `RAZORPAY_WEBHOOK_SECRET` in Vercel. Use the test webhook and test API keys before enabling live payments.
6. Configure an approved MSG91 Flow template and sender for the production account, then send and verify a test OTP. Confirm the provider's template variable matches `MSG91_OTP_VARIABLE`.
7. Deploy, then test `/`, `/shop`, `/build-a-charm` pricing, `/dangle-studio`, `/charm-match`, `/reels`, `/blessings`, `/admin/login`, OTP login, a Razorpay test payment, the Razorpay webhook, split-gift checkout/QR access after captured payment, wholesale application/approval and price visibility, and a return request/video review. Confirm that gift pages reveal no delivery addresses. Add the custom domain only after these checks.

Do not enable live checkout until the production database, payment webhook, OTP delivery, shipping policy, and order confirmation flow have all been verified. Actual OTP/payment/video-upload end-to-end testing requires merchant credentials and cannot be completed with placeholder environment values.

## Validate

```powershell
npm run db:generate
npm run lint
npx tsc --noEmit
npm run build
```
