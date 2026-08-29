import assert from "node:assert/strict";
import { access, readFile, stat } from "node:fs/promises";
import test from "node:test";

test("statically renders the QuoteMend command center", async () => {
  const html = await readFile(
    new URL("../.next/server/app/index.html", import.meta.url),
    "utf8",
  );

  assert.match(html, /<title>QuoteMend — HVAC revenue recovery<\/title>/i);
  assert.match(html, /quotemend/i);
  assert.match(html, /Revenue rescue queue/);
  assert.match(html, /Recoverable pipeline/i);
  assert.match(html, /33%/i);
  assert.match(html, /ServiceTitan/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("ships the product interactions and branded social card", async () => {
  const [dashboard, packageJson, socialCard] = await Promise.all([
    readFile(new URL("../app/revenue-rescue-dashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    stat(new URL("../public/og.jpg", import.meta.url)),
  ]);

  assert.match(dashboard, /setSelectedEstimate/);
  assert.match(dashboard, /Approve & queue/);
  assert.match(dashboard, /Review 3 replies/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.ok(socialCard.size > 20_000);
  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
});
