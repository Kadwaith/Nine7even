# NINE7EVEN® — Ecommerce Storefront & Admin CMS

Production-ready ecommerce web application for **NINE7EVEN®**, built with a modular architecture and zero-cost local development / free-tier deployment strategy.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons, Framer Motion
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Tooling:** ESLint, Prettier, strict TypeScript
- **Hosting Target:** Cloudflare Pages (frontend) + Supabase Free Tier (backend)

## Project Structure

```text
src/
├── admin/         # Protected admin dashboard modules
├── assets/        # Local static assets
├── components/    # Reusable UI, product, cart, SEO, and layout components
├── context/       # Catalog and Cart state providers
├── data/          # Clearly labelled sample preview catalog
├── hooks/         # Custom React hooks
├── layouts/       # Storefront and Admin page shells
├── lib/           # Supabase client initialization
├── pages/         # Route-level pages
├── services/      # Env config, auth, catalog, orders, payment adapter, GA4 analytics
├── styles/        # Tailwind CSS v4 theme tokens and global styles
├── types/         # Shared TypeScript interfaces and domain models
└── utils/         # Formatting, class, and size-guide helpers
```

## Local Setup

1. Copy `.env.example` to `.env.local` and fill in values as they become available:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

> **Windows PowerShell note:** If PowerShell script execution is `Restricted`, run `npm.cmd run dev` instead of `npm run dev` (or enable `RemoteSigned` for the current user).

## Available Scripts

| Command                | Description                                         |
| ---------------------- | --------------------------------------------------- |
| `npm run dev`          | Start Vite local development server                 |
| `npm run build`        | Type-check (`tsc -b`) and build production bundle   |
| `npm run preview`      | Preview the production build locally                |
| `npm run typecheck`    | Run TypeScript type-checking without emitting files |
| `npm run lint`         | Run ESLint across the codebase                      |
| `npm run format`       | Format files with Prettier                          |
| `npm run format:check` | Verify Prettier formatting                          |

## Supabase Setup (Free Tier)

1. Create a free Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`. This creates `admin_users`, `collections`, `products`, `product_variants`, `orders`, `order_items`, RLS policies, the `lookup_order_status` RPC, and the `product-images` Storage bucket.
3. Run `supabase/migrations_phase_b.sql`, then `supabase/migrations_phase_d.sql` in the SQL Editor. Phase B adds storefront settings and campaigns; Phase D adds testimonials, product reviews, newsletter subscriptions, restock alerts, and the public testimonial view.
4. Under **Authentication → Users**, create your owner account and copy its `User UID`.
5. Insert that user into `public.admin_users`:
   ```sql
   INSERT INTO public.admin_users (user_id, email)
   VALUES ('<YOUR_AUTH_USER_UUID>', 'owner@yourdomain.com');
   ```
6. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local` (never expose service-role keys on the client).

## Google Analytics 4 Setup

1. Create a free GA4 property and Web data stream in Google Analytics.
2. Copy the Measurement ID (`G-XXXXXXXXXX`) into `VITE_GA4_MEASUREMENT_ID` in `.env.local` (or Cloudflare Pages environment variables).
3. **Important:** Leave `VITE_GA4_MEASUREMENT_ID` blank during local testing unless intentionally testing with GA4 DebugView so local/test clicks do not pollute live reporting.
4. Tracked events: `page_view`, `view_item`, `search`, `add_to_cart`, `remove_from_cart`, `begin_checkout`, and `test_order_completed` (test checkout orders never fire live `purchase` revenue events).

## Google Search Console & SEO Setup

1. Set `VITE_SITE_URL` to your deployed canonical domain (e.g. `https://nine7even.pages.dev`) and update `<loc>` URLs in `public/sitemap.xml` when you connect a custom domain.
2. In Google Search Console, choose **HTML tag** verification, copy the `content` token, and set `VITE_GSC_VERIFICATION` in your environment variables.
3. After deploying, submit `https://yourdomain.com/sitemap.xml` in Google Search Console.

## Private GitHub & Cloudflare Pages Deployment (₹0 Budget)

### 1. Push to a Private GitHub Repository

1. Install **Git for Windows** if not already installed.
2. Initialize and push from the project root:
   ```bash
   git init
   git add .
   git commit -m "Initial NINE7EVEN storefront and admin CMS"
   git branch -M main
   git remote add origin https://github.com/<your-username>/nine7even.git
   git push -u origin main
   ```
   _(Verify `.env` and `.env.local` are ignored via `.gitignore` before committing.)_

### 2. Deploy Frontend on Cloudflare Pages (Free Tier)

1. In Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**, select your private `nine7even` repository.
2. Configure build settings:
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add Environment Variables under **Settings → Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SITE_URL` (your Cloudflare Pages or custom domain URL, no trailing slash)
   - `VITE_WHATSAPP_NUMBER` (optional, digits only)
   - `VITE_PHONE_NUMBER` (optional)
   - `VITE_GA4_MEASUREMENT_ID` (optional, add only when ready for live analytics)
   - `VITE_GSC_VERIFICATION` (optional)
4. `public/_redirects` (`/* /index.html 200`) is already included so deep links (`/shop`, `/products/...`, `/admin`) resolve cleanly on page reload.

### 3. Free-Tier Limits to Know Before Scaling

- **Supabase Free Tier:** Includes 500 MB database space, 1 GB file storage (product images), and 50,000 monthly active users. Free projects may pause after 7 days of inactivity (resumable from the dashboard) and limit active projects. Upgrade only when traffic, storage, or uptime SLAs require no auto-pausing.
- **Cloudflare Pages Free Tier:** Unlimited bandwidth for static sites with 500 builds/month and 1 concurrent build. Upgrade only if your team exceeds build concurrency/monthly build limits.

## Milestones

- [x] **Milestone 1:** Project setup, dependencies, tooling, folder structure, local run verification
- [x] **Milestone 2:** Design system & responsive storefront (Figma alignment)
- [x] **Milestone 3:** Search, product variants, cart, size guide, demo checkout
- [x] **Milestone 4:** Supabase schema, RLS policies, auth, and Admin CMS
- [x] **Milestone 5:** WhatsApp/call actions, GA4 readiness, SEO, accessibility & performance
- [x] **Milestone 6:** End-to-end verification & GitHub / Cloudflare Pages deployment guide
