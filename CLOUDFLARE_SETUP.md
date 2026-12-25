# Cloudflare setup (≈3 minutes, all Free tier)

1. **Pages:** dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git → `rainforest-protocol/the-rainforest-protocol`. Build command: *(empty)*. Output directory: `public`.
2. **D1:** Storage & Databases → D1 → Create database (e.g. `rainforest`). In its Console, run the contents of `db/schema.sql`, then `db/seed.sql` (in that order; re-running seed is harmless).
3. **Bind:** Pages project → Settings → Bindings → Add → D1 database → Variable name `DB` → pick the database. Redeploy.
4. **Optional Turnstile (free):** Turnstile → add site → put the site key in Pages env var `TURNSTILE_SITE_KEY` and the secret in `TURNSTILE_SECRET` (encrypted).
5. **Optional GitHub backup:** fine-grained token limited to this single repo, permission *Issues: Read and write* → Pages encrypted env var `GITHUB_TOKEN`. Backup issues use a body layout that `archive-sample.yml` skips, so numbers are never duplicated.

Never commit real tokens or `database_id`. Verify: open `/api/config` (expects `"storageMode":"d1"`) and `/api/samples` (first items `0000`, `0001`).
