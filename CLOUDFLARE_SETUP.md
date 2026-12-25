# Cloudflare Pages + D1 Setup (Free Tier, ~3 Minutes)

This repository keeps **`wrangler.toml.example`** instead of `wrangler.toml` so Cloudflare Pages Dashboard Bindings (`Settings > Bindings > Add`) stay unlocked and no real `database_id` is ever committed to a public repo.

## 1. Create the Cloudflare Pages Project

1. Open `dash.cloudflare.com` > **Workers & Pages** > **Create** > **Pages** > **Connect to Git**.
2. Select `rainforest-protocol/the-rainforest-protocol`.
3. Build command: *(leave empty)*.
4. Output directory: `public`.

## 2. Create or Upgrade the D1 Database

- **Fresh database:**
  1. Go to **Storage & Databases** > **D1** > **Create database** (e.g., `rainforest-db`).
  2. In the D1 Console, run `db/schema.sql`, then `db/seed.sql` (in that order).
- **Upgrading an existing public-beta `rainforest-db` to v2:**
  1. Open the D1 Console for `rainforest-db`.
  2. Paste and execute **`db/reset_to_v2.sql`** once.
  3. This drops the legacy table, resets `AUTOINCREMENT`, creates the v2 schema (`handle`, `likes`, `sha256`, zero PII), and seeds Founder `#1` so the next real submission receives `#2`.

## 3. Bind D1 in Cloudflare Dashboard

1. Open your Pages project > **Settings** > **Bindings** > **Add** > **D1 database**.
2. Variable name: **`DB`**.
3. Select your database (`rainforest-db`) and save.
4. Trigger a redeploy so Functions pick up the `DB` binding.

Because the repo only contains `wrangler.toml.example`, dashboard bindings are never locked or overwritten by Git deployments.

## 4. Optional Environment Variables

- **Turnstile (optional bot protection, free):**
  - `TURNSTILE_SITE_KEY` (plain text)
  - `TURNSTILE_SECRET` (encrypted secret)
- **GitHub Issue Backup (optional, non-blocking):**
  - `GITHUB_TOKEN` (encrypted secret, fine-grained token scoped to this single repo with *Issues: Read and write*)

## 5. Verify Deployment

1. Open `/api/config` and confirm `{"turnstileSiteKey":"...","storageMode":"d1"}`.
2. Open `/api/samples?sort=chrono` and confirm `#1` is returned as `"id": "1"` with `likes: 0`, `handle: "@huruiyan258-design"`, and a 64-char `sha256`.
3. Open [https://the-rainforest-protocol.pages.dev](https://the-rainforest-protocol.pages.dev) and verify the museum UI loads cleanly.

Never rename `wrangler.toml.example` back to `wrangler.toml` on the public branch, and never commit real tokens or `database_id`.
