import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");
const { onRequestGet: getSamples } = await import(path.join(root, "functions/api/samples.js"));
const { onRequestPost: deposit } = await import(path.join(root, "functions/api/deposit.js"));
const { onRequestGet: getConfig } = await import(path.join(root, "functions/api/config.js"));

// Minimal real-SQLite adapter mimicking the D1 prepare/bind/run/all surface.
function makeDB() {
  const db = new DatabaseSync(":memory:");
  db.exec(read("db/schema.sql"));
  db.exec(read("db/seed.sql"));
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

const good = { title: "My flaw", story: "I always get lost on purpose.", category: "Flaw / 缺点", author: "Ana", tag: "Lima" };
const post = (env, body, extra = {}) =>
  deposit({ request: new Request("https://x/api/deposit", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }), env, ...extra });
const list = async (env) => (await getSamples({ request: new Request("https://x/api/samples"), env })).json();

test("initial list has only 0000 and 0001; 0001 matches founder file byte-for-byte", async () => {
  const env = { DB: makeDB() };
  const rows = await list(env);
  assert.deepEqual(rows.map((r) => r.id), ["0000", "0001"]);
  const founder = JSON.parse(read("samples/sample-0001-founder.json"));
  assert.equal(rows[1].story, founder.story);
  assert.equal(rows[1].title, founder.title);
  assert.equal(rows[1].author, founder.author);
  const genesis = JSON.parse(read("samples/sample-0000-genesis.json"));
  assert.equal(rows[0].story, genesis.story);
});

test("deposits allocate 0002 then 0003; order is 0000,0001,0003,0002", async () => {
  const env = { DB: makeDB() };
  const r1 = await post(env, good);
  assert.equal(r1.status, 201);
  const s1 = await r1.json();
  assert.equal(s1.id, "0002");
  assert.equal(s1.title, "My flaw");
  const r2 = await post(env, { ...good, author: "" });
  const s2 = await r2.json();
  assert.equal(s2.id, "0003");
  assert.equal(s2.author, "Anonymous Human / 匿名人类");
  assert.equal(s2.category, "Flaw / 缺点");
  assert.deepEqual((await list(env)).map((r) => r.id), ["0000", "0001", "0003", "0002"]);
  const one = env.DB.raw.prepare("SELECT story FROM samples WHERE id=1").get();
  assert.equal(one.story, JSON.parse(read("samples/sample-0001-founder.json")).story);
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
    { ...good, tag: "t".repeat(101) },
    { ...good, website: "http://bot" },
    { ...good, story: "see http://a.com and https://b.com now" },
    { ...good, story: "best casino deals here for you" },
    "not json",
    "[1,2]",
  ];
  for (const c of cases) assert.equal((await post(env, c)).status, 400, JSON.stringify(c).slice(0, 60));
  assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM samples").get().n, 2);
});

test("a single link is allowed", async () => {
  const env = { DB: makeDB() };
  assert.equal((await post(env, { ...good, story: "my page https://example.org is where I keep it" })).status, 201);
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
    assert.equal(env.DB.raw.prepare("SELECT COUNT(*) n FROM samples").get().n, 2);
    assert.equal((await post(env, { ...good, turnstileToken: "valid" })).status, 201);
    assert.ok(calls.every((u) => u.includes("challenges.cloudflare.com/turnstile/v0/siteverify")));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("without TURNSTILE_SECRET no verification fetch happens", async () => {
  const env = { DB: makeDB() };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("fetch must not be called"); };
  try { assert.equal((await post(env, good)).status, 201); } finally { globalThis.fetch = realFetch; }
});

test("no DB binding: samples 503, deposit 503, config static", async () => {
  assert.equal((await getSamples({ request: new Request("https://x/api/samples"), env: {} })).status, 503);
  assert.equal((await post({}, good)).status, 503);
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

test("limit param is capped; samples keep pinned items", async () => {
  const env = { DB: makeDB() };
  for (let i = 0; i < 3; i++) await post(env, good);
  const res = await (await getSamples({ request: new Request("https://x/api/samples?limit=1"), env })).json();
  assert.deepEqual(res.map((r) => r.id), ["0000", "0001", "0004"]);
});
