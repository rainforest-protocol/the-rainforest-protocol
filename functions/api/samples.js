export function formatSample(r) {
  return {
    id: String(r.id).padStart(4, "0"),
    author: r.author,
    tag: r.tag,
    category: r.category,
    title: r.title,
    story: r.story,
    created_at: r.created_at,
  };
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) {
    return Response.json({ error: "D1 not bound" }, { status: 503 });
  }
  const raw = Number.parseInt(new URL(request.url).searchParams.get("limit") ?? "", 10);
  const limit = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), 200) : 200;
  const cols = "id, category, title, story, author, tag, created_at";
  const pinned = await env.DB.prepare(`SELECT ${cols} FROM samples WHERE id IN (0, 1) ORDER BY id ASC`).all();
  const rest = await env.DB.prepare(`SELECT ${cols} FROM samples WHERE id NOT IN (0, 1) ORDER BY id DESC LIMIT ?`)
    .bind(limit)
    .all();
  return Response.json([...pinned.results, ...rest.results].map(formatSample), {
    headers: { "cache-control": "no-store" },
  });
}
