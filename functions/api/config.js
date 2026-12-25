export async function onRequestGet({ env }) {
  return Response.json(
    { turnstileSiteKey: env.TURNSTILE_SITE_KEY || "", storageMode: env.DB ? "d1" : "static" },
    { headers: { "cache-control": "no-store" } },
  );
}
