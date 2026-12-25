const bad = (error, status = 400) => Response.json({ error }, { status });

export async function onRequestPost({ request, env }) {
  if (!env.DB) return bad("D1 not bound", 503);
  let p;
  try {
    p = await request.json();
  } catch {
    return bad("Invalid JSON");
  }
  if (!p || typeof p !== "object" || Array.isArray(p)) return bad("Invalid JSON");

  const rawId = p.id;
  let numId = NaN;
  if (typeof rawId === "number" && Number.isInteger(rawId)) {
    numId = rawId;
  } else if (typeof rawId === "string" && /^[1-9]\d*$/.test(rawId.trim())) {
    numId = Number.parseInt(rawId.trim(), 10);
  }
  if (!Number.isSafeInteger(numId) || numId < 1) {
    return bad("Invalid sample id");
  }

  const updateRes = await env.DB.prepare("UPDATE samples SET likes = likes + 1 WHERE id = ?")
    .bind(numId)
    .run();
  if (!updateRes.meta || updateRes.meta.changes === 0) {
    return bad("Sample not found", 404);
  }
  const rowRes = await env.DB.prepare("SELECT likes FROM samples WHERE id = ?")
    .bind(numId)
    .all();
  const likes = Number(rowRes.results?.[0]?.likes ?? 0);
  return Response.json({ id: String(numId), likes }, { status: 200 });
}
