import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");
const { onRequestGet: getSamples } = await import(path.join(root, "functions/api/samples.js"));
const { onRequestPost: deposit } = await import(path.join(root, "functions/api/deposit.js"));
const { onRequestGet: getConfig } = await import(path.join(root, "functions/api/config.js"));
const { onRequestPost: like } = await import(path.join(root, "functions/api/like.js"));

// Minimal real-SQLite adapter mimicking Cloudflare D1 prepare/bind/run/all surface.
function wrapDB(db) {
  return {
    prepare(sql) {
      return {
        args: [],
        bind(...a) { this.args = a; return this; },
        async run() {
          const r = db.prepare(sql).run(...this.args);
          return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } };
        },
        async all() { return { results: db.prepare(sql).all(...this.args).map((x) => ({ ...x })) }; },
      };
    },
    raw: db,
  };
}

function makeDB() {
  const db = new DatabaseSync(":memory:");
  db.exec(read("db/schema.sql"));
  db.exec(read("db/seed.sql"));
  return wrapDB(db);
}

const good = {
  title: "My flaw",
  story: "I always get lost on purpose.",
  category: "Flaw / 缺点",
  author: "Ana",
  handle: "@ana_earth",
  tag: "Lima",
};
const post = (env, body, extra = {}) =>
  deposit({
    request: new Request("https://x/api/deposit", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
    ...extra,
  });
const postLike = (env, body) =>
  like({
    request: new Request("https://x/api/like", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
  });
const list = async (env, query = "") =>
  (await getSamples({ request: new Request(`https://x/api/samples${query}`), env })).json();

test("initial schema+seed has only natural id '1' matching sample-1-founder.json", async () => {
  const env = { DB: makeDB() };
  const rows = await list(env);
  assert.deepEqual(rows.map((r) => r.id), ["1"]);
  const founder = JSON.parse(read("samples/sample-1-founder.json"));
  assert.equal(rows[0].title, founder.title);
  assert.equal(rows[0].story, founder.story);
  assert.equal(rows[0].author, "胡睿炎 (Hu Ruiyan)");
  assert.equal(rows[0].handle, "@huruiyan258-design");
  assert.equal(rows[0].likes, 0);
  assert.match(rows[0].sha256, /^[0-9a-f]{64}$/);
  assert.equal(rows[0].sha256, founder.sha256);
});

test("reset_to_v2.sql upgrades legacy #0000/#0001 DB cleanly to only id '1'", async () => {
  const db = new DatabaseSync(":memory:");
  // Simulate legacy v1 schema with #0000 and #0001
  db.exec(`
    CREATE TABLE samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      story TEXT NOT NULL,
      author TEXT NOT NULL,
      tag TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'web',
      created_at TEXT NOT NULL
    );
    INSERT INTO samples (id, category, title, story, author, tag, source, created_at)
      VALUES (0, 'Both / 两者皆是', 'Old genesis', 'old story', 'old', '', 'seed', '2026-01-01T00:00:00Z');
    INSERT INTO samples (id, category, title, story, author, tag, source, created_at)
      VALUES (1, 'Both / 两者皆是', 'Old founder', 'old story', 'old', '', 'seed', '2026-01-01T00:00:00Z');
  `);
  db.exec(read("db/reset_to_v2.sql"));
  const env = { DB: wrapDB(db) };
  const rows = await list(env);
  assert.deepEqual(rows.map((r) => r.id), ["1"]);
  assert.equal(rows[0].handle, "@huruiyan258-design");
  assert.match(rows[0].sha256, /^[0-9a-f]{64}$/);

  // Next deposit must naturally increment to "2"
  const dep = await post(env, good);
  assert.equal(dep.status, 201);
  assert.equal((await dep.json()).id, "2");
});

test("deposits allocate '2' then '3' with 64-char sha256, handle, likes=0; chrono vs hot sorting", async () => {
  const env = { DB: makeDB() };
  const r1 = await post(env, good);
  assert.equal(r1.status, 201);
  const s1 = await r1.json();
  assert.equal(s1.id, "2");
  assert.equal(s1.handle, "@ana_earth");
  assert.equal(s1.likes, 0);
  assert.match(s1.sha256, /^[0-9a-f]{64}$/);

  const r2 = await post(env, { ...good, author: "", handle: "" });
  assert.equal(r2.status, 201);
  const s2 = await r2.json();
  assert.equal(s2.id, "3");
  assert.equal(s2.author, "Anonymous Human / 匿名人类");
  assert.equal(s2.handle, "");
  assert.match(s2.sha256, /^[0-9a-f]{64}$/);

  // Chronological order: 1, 2, 3
  assert.deepEqual((await list(env, "?sort=chrono")).map((r) => r.id), ["1", "2", "3"]);
  assert.deepEqual((await list(env)).map((r) => r.id), ["1", "2", "3"]);

  // Like "2" twice, "1" once -> hot order must be "2", "1", "3"
  assert.equal((await (await postLike(env, { id: "2" })).json()).likes, 1);
  assert.equal((await (await postLike(env, { id: 2 })).json()).likes, 2);
  assert.equal((await (await postLike(env, { id: 1 })).json()).likes, 1);
  assert.deepEqual((await list(env, "?sort=hot")).map((r) => r.id), ["2", "1", "3"]);
});

test("like endpoint validation: 400 invalid id, 404 nonexistent, 503 unbound DB", async () => {
  const env = { DB: makeDB() };
  for (const badId of [0, -1, "0", "01", "abc", null, 1.5, {}]) {
    assert.equal((await postLike(env, { id: badId })).status, 400, String(badId));
  }
  assert.equal((await postLike(env, "not json")).status, 400);
  assert.equal((await postLike(env, { id: 999 })).status, 404);
  assert.equal((await postLike({}, { id: 1 })).status, 503);
});

test("default category when omitted; invalid category rejected", async () => {
  const env = { DB: makeDB() };
  const { category, ...rest } = good;
  assert.equal((await (await post(env, rest)).json()).category, "Both / 两者皆是");
  assert.equal((await post(env, { ...good, category: "Nope" })).status, 400);
});

test("validation failures return 400 and write nothing", async () => {
  const env = { DB: makeDB() };
  const cases = [
    { ...good, title: "x" },
    { ...good, title: "x".repeat(161) },
    { ...good, story: "short" },
    { ...good, story: "y".repeat(3001) },
    { ...good, author: "a".repeat(81) },
    { ...good, handle: "h".repeat(101) },
    { ...good, tag: "t".repeat(101) },
    { ...good, website: "http://bot" },
    { ...good, story: "see http://a.com and https://b.com now" },
    { ...good, story: "best casino deals here for you" },
    "not json",
    "[1,2]",
  ];
  for (const c of cases) assert.equal((await post(env, c)).status, 400, JSON.stringify(c).slice(0, 60));
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM samples").get().n, 1);
});

test("Turnstile: missing token 400, fake token 403, valid token 201", async () => {
  const env = { DB: makeDB(), TURNSTILE_SECRET: "test-secret" };
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push(String(url));
    const ok = new URLSearchParams(init.body).get("response") === "valid";
    return Response.json({ success: ok });
  };
  try {
    assert.equal((await post(env, good)).status, 400);
    assert.equal(calls.length, 0);
    assert.equal((await post(env, { ...good, turnstileToken: "fake" })).status, 403);
    assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM samples").get().n, 1);
    assert.equal((await post(env, { ...good, turnstileToken: "valid" })).status, 201);
    assert.ok(calls.every((u) => u.includes("challenges.cloudflare.com/turnstile/v0/siteverify")));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("no DB binding: samples 503, deposit 503, like 503, config static", async () => {
  assert.equal((await getSamples({ request: new Request("https://x/api/samples"), env: {} })).status, 503);
  assert.equal((await post({}, good)).status, 503);
  assert.equal((await postLike({}, { id: 1 })).status, 503);
  const c = await (await getConfig({ env: {} })).json();
  assert.deepEqual(c, { turnstileSiteKey: "", storageMode: "static" });
  const c2 = await (await getConfig({ env: { DB: {}, TURNSTILE_SITE_KEY: "pub" } })).json();
  assert.deepEqual(c2, { turnstileSiteKey: "pub", storageMode: "d1" });
});

test("GitHub backup failure does not break the deposit (201, row persisted)", async () => {
  const env = { DB: makeDB(), GITHUB_TOKEN: "dummy-not-real" };
  const realFetch = globalThis.fetch;
  let attempted = 0;
  globalThis.fetch = async () => { attempted++; throw new Error("network down"); };
  const jobs = [];
  try {
    const res = await post(env, good, { waitUntil: (p) => jobs.push(p) });
    assert.equal(res.status, 201);
    await Promise.all(jobs);
  } finally { globalThis.fetch = realFetch; }
  assert.equal(jobs.length, 1);
  assert.equal(attempted, 1);
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM samples WHERE id=2").get().n, 1);
});

test("limit param caps returned rows", async () => {
  const env = { DB: makeDB() };
  for (let i = 0; i < 3; i++) await post(env, good);
  const res = await list(env, "?limit=2");
  assert.deepEqual(res.map((r) => r.id), ["1", "2"]);
});

test("static gates: zero em/en dashes, wrangler.toml unlocked, 8 langs and 7 rounds present", () => {
  const dashTargets = [
    "public/index.html",
    "docs/GENESIS_DIALOGUE.md",
    "README.md",
    "README.zh-CN.md",
    "docs/ORG_PROFILE_README.md",
  ];
  for (const rel of dashTargets) {
    const text = read(rel);
    assert.equal((text.match(/\u2014/g) || []).length, 0, `${rel} contains em dash U+2014`);
    assert.equal((text.match(/\u2013/g) || []).length, 0, `${rel} contains en dash U+2013`);
  }
  assert.equal(existsSync(path.join(root, "wrangler.toml")), false, "wrangler.toml must be removed");
  assert.equal(existsSync(path.join(root, "wrangler.toml.example")), true, "wrangler.toml.example must exist");

  const indexHtml = read("public/index.html");
  for (const lang of ["'zh-CN':", "'en':", "'ja':", "'ko':", "'es':", "'fr':", "'de':", "'ar':"]) {
    assert.ok(indexHtml.includes(lang), `missing language key ${lang}`);
  }
  for (let i = 1; i <= 7; i++) {
    assert.ok(indexHtml.includes(`ROUND 0${i}`), `missing ROUND 0${i}`);
  }
  for (const forbidden of ["1200×1500", "1200x1500", "高清", "自然递增"]) {
    assert.equal(indexHtml.includes(forbidden), false, `public/index.html still contains ${forbidden}`);
  }
  assert.ok(indexHtml.includes("downloadPngBtn: '保存引用卡'"), "zh-CN downloadPngBtn mismatch");
  assert.ok(indexHtml.includes("downloadPngBtn: 'Save Citation Card'"), "en downloadPngBtn mismatch");
  assert.ok(indexHtml.includes("const W = 1200;"), "canvas width 1200 must stay intact");
  assert.ok(indexHtml.includes("const H = 1500;"), "canvas height 1500 must stay intact");
});
