import assert from "node:assert/strict";
import { access, readFile, stat } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the AfterQuote command center", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>AfterQuote — HVAC revenue recovery<\/title>/i);
  assert.match(html, /afterquote/i);
  assert.match(html, /Revenue rescue queue/);
  assert.match(html, /Recoverable pipeline/i);
  assert.match(html, /ServiceTitan/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("ships the product interactions and branded social card", async () => {
  const [dashboard, packageJson, socialCard] = await Promise.all([
    readFile(new URL("../app/revenue-rescue-dashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    stat(new URL("../public/og.png", import.meta.url)),
  ]);

  assert.match(dashboard, /setSelectedEstimate/);
  assert.match(dashboard, /Approve & queue/);
  assert.match(dashboard, /Review 3 replies/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.ok(socialCard.size > 20_000);
  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
});
