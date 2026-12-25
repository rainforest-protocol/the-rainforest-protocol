import { formatSample } from "./samples.js";

export const CATEGORIES = ["Experience / 体验", "Flaw / 缺点", "Both / 两者皆是"];
const DEFAULT_CATEGORY = "Both / 两者皆是";
const DEFAULT_AUTHOR = "Anonymous Human / 匿名人类";
const SPAM = /(casino|viagra|porn|bitcoin|crypto\s*giveaway|loan\s*offer|seo\s*service|博彩|赌博|代开发票|加微信|刷单)/i;

const bad = (error, status = 400) => Response.json({ error }, { status });
const str = (v) => (typeof v === "string" ? v.trim() : "");

export async function computeSha256Hex(payload) {
  const bytes = new TextEncoder().encode(payload);
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyTurnstile(secret, token) {
  const body = new URLSearchParams({ secret, response: token });
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const data = await res.json();
  return data.success === true;
}

async function backupToGitHub(env, sample) {
  try {
    // Body intentionally avoids the "### Field" issue-form layout so archive-sample.yml skips it (no double numbering).
    const body = [
      `Web deposit, D1 id **#${sample.id}** (backup only).`,
      "",
      `**Author:** ${sample.author}`,
      sample.handle ? `**Handle:** ${sample.handle}` : "",
      `**Category:** ${sample.category}`,
      `**Tag:** ${sample.tag}`,
      `**SHA-256:** \`${sample.sha256}\``,
      "",
      sample.story,
    ]
      .filter((line, idx, arr) => line !== "" || arr[idx - 1] !== "")
      .join("\n");
    await fetch("https://api.github.com/repos/rainforest-protocol/the-rainforest-protocol/issues", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: "application/vnd.github+json",
        "user-agent": "rainforest-protocol-pages",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        title: `[Web Sample #${sample.id}] ${sample.title}`.slice(0, 200),
        body,
        labels: ["sample-deposit"],
      }),
    });
  } catch (_) {
    /* backup must never affect the main flow */
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return bad("D1 not bound", 503);
  let p;
  try {
    p = await request.json();
  } catch {
    return bad("Invalid JSON");
  }
  if (!p || typeof p !== "object" || Array.isArray(p)) return bad("Invalid JSON");
  if (str(p.website)) return bad("Rejected");

  const title = str(p.title);
  const story = str(p.story);
  const author = str(p.author) || DEFAULT_AUTHOR;
  const handle = str(p.handle);
  const tag = str(p.tag);
  const category = str(p.category) || DEFAULT_CATEGORY;
  if (title.length < 2 || title.length > 160) return bad("Title must be 2-160 characters");
  if (story.length < 8 || story.length > 3000) return bad("Story must be 8-3000 characters");
  if (author.length > 80) return bad("Author too long (max 80)");
  if (handle.length > 100) return bad("Handle too long (max 100)");
  if (tag.length > 100) return bad("Tag too long (max 100)");
  if (!CATEGORIES.includes(category)) return bad("Invalid category");
  const all = `${title}\n${story}\n${author}\n${handle}\n${tag}`;
  if ((all.match(/https?:\/\//gi) || []).length >= 2 || SPAM.test(all)) return bad("Looks like spam");

  if (env.TURNSTILE_SECRET) {
    const token = str(p.turnstileToken);
    if (!token) return bad("Missing Turnstile token");
    let ok = false;
    try {
      ok = await verifyTurnstile(env.TURNSTILE_SECRET, token);
    } catch {
      ok = false;
    }
    if (!ok) return bad("Turnstile verification failed", 403);
  }

  const created_at = new Date().toISOString();
  const sha256 = await computeSha256Hex(`RFP|${category}|${title}|${story}|${author}|${handle}|${tag}|${created_at}`);
  const res = await env.DB.prepare(
    "INSERT INTO samples (category, title, story, author, handle, tag, likes, sha256, source, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'web', ?)",
  )
    .bind(category, title, story, author, handle, tag, sha256, created_at)
    .run();
  const id = res.meta.last_row_id;
  const sample = formatSample({ id, category, title, story, author, handle, tag, likes: 0, sha256, created_at });

  if (env.GITHUB_TOKEN) {
    const job = backupToGitHub(env, sample);
    if (typeof context.waitUntil === "function") context.waitUntil(job);
  }
  return Response.json(sample, { status: 201 });
}
