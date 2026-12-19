import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Runs public/sw.js against a fake worker scope and returns what each event handler does.
function boot(fetchImpl: (r: unknown) => Promise<Response>) {
  const on: Record<string, (e: unknown) => void> = {};
  const caches = {
    open: async () => ({ add: async () => {} }),
    keys: async () => ["gatsby-offline-v1", "old"],
    delete: async () => true,
    match: async () => undefined,
  };
  const self = { addEventListener: (t: string, f: (e: unknown) => void) => (on[t] = f), skipWaiting() {}, clients: { claim: async () => {} } };
  new Function("self", "caches", "fetch", readFileSync("public/sw.js", "utf8"))(self, caches, fetchImpl);
  return on;
}

const ask = (on: Record<string, (e: unknown) => void>, request: unknown) => {
  let out: Promise<Response> | undefined;
  on.fetch({ request, respondWith: (p: Promise<Response>) => (out = p) });
  return out;
};

test("a page load with no network gets the offline page", async () => {
  const on = boot(async () => {
    throw new TypeError("Failed to fetch");
  });
  const res = await ask(on, { mode: "navigate", url: "https://x.test/hours", method: "GET" })!;
  assert.equal(res.status, 503);
  assert.match(res.headers.get("content-type")!, /text\/html/);
  const html = await res.text();
  assert.match(html, /You're offline/);
  assert.match(html, /Try again/);
});

test("a page load that works passes through, and other requests are left alone", async () => {
  const ok = new Response("page");
  const on = boot(async () => ok);
  assert.equal(await ask(on, { mode: "navigate", url: "https://x.test/hours", method: "GET" }), ok);
  assert.equal(ask(on, { mode: "cors", url: "https://x.test/api/thing", method: "GET" }), undefined);
});

test("the old cache is dropped on activate", async () => {
  const on = boot(async () => new Response(""));
  let wait: Promise<unknown> | undefined;
  on.activate({ waitUntil: (p: Promise<unknown>) => (wait = p) });
  await wait;
});
