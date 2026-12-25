export function formatSample(r) {
  return {
    id: String(r.id),
    author: r.author,
    handle: r.handle ?? "",
    tag: r.tag ?? "",
    category: r.category,
    title: r.title,
    story: r.story,
    likes: Number(r.likes ?? 0),
    sha256: r.sha256 ?? "",
    created_at: r.created_at,
  };
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) {
    return Response.json({ error: "D1 not bound" }, { status: 503 });
  }
  const url = new URL(request.url);
  const sort = url.searchParams.get("sort") === "hot" ? "hot" : "chrono";
  const raw = Number.parseInt(url.searchParams.get("limit") ?? "", 10);
  const limit = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), 200) : 200;
  const cols = "id, category, title, story, author, handle, tag, likes, sha256, created_at";
  const orderBy = sort === "hot" ? "likes DESC, id ASC" : "id ASC";
  const res = await env.DB.prepare(`SELECT ${cols} FROM samples ORDER BY ${orderBy} LIMIT ?`)
    .bind(limit)
    .all();
  return Response.json(res.results.map(formatSample), {
    headers: { "cache-control": "no-store" },
  });
}
