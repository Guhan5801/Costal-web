# Coastal

Coastal is a mobile-first phone charm storefront for India, built with the Next.js App Router, TypeScript, Tailwind CSS, Framer Motion, PostgreSQL, and Prisma.

## What is included

- Original local SVG placeholder artwork and six product categories.
- Responsive catalogue search, category filters, sorting, and product detail pages.
- Owner-only product management with signed, HTTP-only admin sessions, PostgreSQL-backed login throttling, available/out-of-stock controls, archive/restore, and a licensing confirmation for Cartoon & Fan products.
- Optional customer phone OTP login through MSG91, customer sessions, guest/customer carts, guest or signed-in WhatsApp order requests, and account order history.
- Server-calculated order prices, manually verified prepaid payments, and a paginated, status-filterable owner order ledger with payment, status, cancellation, and return activity history.
- Wholesale applications with admin approval, admin-managed minimum quantities and rates, and pricing visible only to approved wholesale accounts.
- Return/refund requests for captured orders with a required, server-validated opening video stored as an authenticated Cloudinary asset and reviewed by an admin.
- Split-the-Pair gifting for one pair item, with two recipient addresses/messages, per-address shipping, an encrypted private link token, and a payment-gated QR gift page.
- Build-a-Charm with server-validated configuration and server-calculated component pricing; Dangle Studio uses draggable spring motion, Charm Match asks three questions, and Reel-to-Cart uses original placeholder artwork until real clips are provided.
- A calm Blessing Corner page for devotional products.
- Checkout is prepaid only. Orders show dispatch in 5-6 days. Shipping is ₹60 per Tamil Nadu address and ₹100 per address elsewhere in India.

## Run locally

```powershell
npm install
Copy-Item .env.example .env
```

Set `DATABASE_URL` and `DIRECT_URL` to your PostgreSQL connection strings, `COASTAL_ADMIN_PASSWORD` (at least 12 characters), `COASTAL_SESSION_SECRET` and `COASTAL_GIFT_LINK_SECRET` (each at least 32 characters), `COASTAL_WHATSAPP_NUMBER`, and `NEXT_PUBLIC_SITE_URL` in `.env`. `DATABASE_URL` is used by the app; `DIRECT_URL` is used by Prisma for migrations. For local PostgreSQL, both can use the same URL. Create a PostgreSQL database, then initialize it and load the sample products:

```powershell
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
npm run dev
```

Visit `http://localhost:3000`; the interactive pages are `/build-a-charm`, `/dangle-studio`, `/charm-match`, `/reels`, and `/blessings`. Customer login is at `/login`, wholesale applications/prices at `/wholesale`, and product administration at `/admin/login`. Admins review orders at `/admin/orders`, buyers at `/admin/wholesale`, and return requests at `/admin/returns`. Cart and catalogue browsing work without provider credentials. OTP, WhatsApp order requests, split-gift QR codes, and video uploads require the configuration below.

The development and production scripts use Next.js Webpack mode for reliable Windows native CSS-module resolution in this workspace.

## Customer login and WhatsApp order requests

Add these server-side values to `.env` to enable OTP and order requests:

| Variable | Purpose |
| --- | --- |
| `MSG91_AUTH_KEY` | MSG91 authentication key |
| `MSG91_TEMPLATE_ID` | MSG91 Flow template configured for the six-digit Coastal OTP |
| `MSG91_SENDER_ID` | Approved sender ID |
| `MSG91_OTP_VARIABLE` | OTP template variable; defaults to `OTP` |
| `COASTAL_WHATSAPP_NUMBER` | Store WhatsApp number in international format, digits only (country code followed by number) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name for private return-video storage |
| `CLOUDINARY_API_KEY` | Server-side Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Server-only Cloudinary API secret |
| `COASTAL_GIFT_LINK_SECRET` | Separate 32+ character server secret used to encrypt private split-gift link tokens |
| `NEXT_PUBLIC_SITE_URL` | Canonical storefront origin used to generate gift links (for example `https://coastal.example`) |

Confirm the MSG91 Flow request format and template variable using the merchant account before enabling OTP delivery. Never expose provider secrets in client-side variables.

Checkout is available to guests without an account or OTP; signing in remains optional for account history and other account features. Guest orders are bound to a hash of the guest cart's HTTP-only session token, not the raw token. Checkout creates an unpaid order at the server-calculated price, clears the cart, and offers a prefilled WhatsApp message containing the order number, items, product-photo links, shipping, and total. WhatsApp click-to-chat cannot attach image files, so the message links to each product image instead. The customer must send the message in WhatsApp; the owner then replies with QR/UPI payment details. Orders remain pending until an admin verifies the payment and marks it received in `/admin/orders`. The owner can update orders only through allowed lifecycle transitions, including cancellation before payment and refund tracking after payment; status and payment actions are recorded in each order's activity timeline. The order address is visible only in the admin area. Split-the-Pair private links and QR codes appear in admin orders only after payment is verified; the owner can share them with guest buyers. Shipping is ₹60 for each Tamil Nadu destination and ₹100 for each other destination; Split-the-Pair orders are charged once for each recipient address.

Products can be marked available or out of stock in the owner catalogue. Out-of-stock items remain visible to shoppers but cannot be added to a cart or checked out; existing cart quantities may still be reduced or removed. Archiving hides a product without deleting it or breaking historical order references. The owner order ledger is paginated and status-filterable so older orders remain accessible.

Guest orders are not shown in `/account` and cannot be managed from account order history. Guest buyers should keep their order number and use the Coastal WhatsApp conversation for order follow-up. A return request can only be filed through the account for an order placed while signed in; guest buyers should contact Coastal on WhatsApp with their order number and opening video.

The Razorpay verification and webhook routes remain for existing Razorpay records, but new checkout requests do not create Razorpay payments.

Wholesale applicants sign in with OTP and provide a business name; GSTIN is optional. Only an admin can approve applicants or set wholesale prices/minimum quantities. Approved prices are rendered only for approved customer sessions.

Return requests are available for captured orders and require a video in MP4, WebM, or QuickTime format, up to 4 MB. The server checks the file signature and size, uploads it to Cloudinary as an authenticated asset, and only exposes a short-lived private download link in the admin review page. Configure Cloudinary before accepting return requests.

## Vercel deployment

1. Import the repository into Vercel and keep the repository root as the project root. Vercel can use the existing Next.js build configuration; the install step runs `prisma generate` to build the Prisma Client. Migrations are not run automatically during the build.
2. Provision a production PostgreSQL database and set `DATABASE_URL` and `DIRECT_URL` in the Vercel Production environment. Use the provider's recommended pooled URL for `DATABASE_URL` application traffic, and a direct or session-mode URL for `DIRECT_URL` migrations.
3. Configure `COASTAL_SESSION_SECRET`, `COASTAL_GIFT_LINK_SECRET`, `COASTAL_ADMIN_PASSWORD`, `COASTAL_WHATSAPP_NUMBER`, MSG91, and Cloudinary variables in Vercel Project Settings → Environment Variables. Keep secrets server-only and separate Preview/Test credentials from Production/Live credentials.
   Set `NEXT_PUBLIC_SITE_URL` to the canonical production HTTPS domain so split-gift QR codes point to the deployed store.
4. Apply migrations from a trusted environment with both production database URLs before deploying schema-dependent code, including the guest-checkout migration. Prisma uses `DIRECT_URL` for migration commands:

   ```powershell
   npm run db:deploy
   ```

5. Razorpay is not required for new orders. If you still need to process existing Razorpay orders, keep their API keys and webhook configured; otherwise this step can be skipped.
6. Configure an approved MSG91 Flow template and sender for the production account, then send and verify a test OTP. Confirm the provider's template variable matches `MSG91_OTP_VARIABLE`.
7. Deploy, then test `/`, `/shop`, `/build-a-charm` pricing, `/dangle-studio`, `/charm-match`, `/reels`, `/blessings`, `/admin/login`, guest and signed-in WhatsApp checkout, admin payment confirmation, split-gift checkout/QR access after payment confirmation, wholesale application/approval and price visibility, and an account return request/video review. Confirm that gift pages reveal no delivery addresses. Add the custom domain only after these checks.

Do not accept live orders until the production database, store WhatsApp number, shipping policy, and manual payment confirmation flow have all been verified. OTP is optional for guest checkout but is required for account features; actual OTP/video-upload end-to-end testing requires merchant credentials and cannot be completed with placeholder environment values.

## Validate

```powershell
npm run db:generate
npm run lint
npx tsc --noEmit
npm run build
```
