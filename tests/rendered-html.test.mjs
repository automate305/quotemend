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
  assert.match(html, /33(?:<!-- -->)?%/i);
  assert.match(html, /ServiceTitan/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("ships the product interactions and branded social card", async () => {
  const [dashboard, messagesDrawer, dashboardService, packageJson, socialCard] = await Promise.all([
    readFile(new URL("../app/revenue-rescue-dashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../components/messages-drawer.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/services/dashboard.ts", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    stat(new URL("../public/og.jpg", import.meta.url)),
  ]);

  assert.match(dashboard, /setSelectedEstimate/);
  assert.match(dashboard, /Approve & queue/);
  assert.match(dashboard, /topbar-message-tab/);
  assert.match(dashboard, />Messages</);
  assert.doesNotMatch(dashboard, /Review 3 replies/);
  assert.match(dashboard, /navigateTo\("conversations"\)/);
  assert.match(dashboard, /sendConversationMessage/);
  assert.match(messagesDrawer, /Customer messages/);
  assert.match(messagesDrawer, /onSendMessage/);
  assert.match(dashboardService, /conversationMessages/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.ok(socialCard.size > 20_000);
  await assert.rejects(access(new URL("../app/_sites-preview", import.meta.url)));
});

test("ships the operational Google Sheets pilot boundaries", async () => {
  const [schema, importRoute, sendRoute, twilioWebhook, environmentExample, migration, measurementMigration, dispositionRoute, measurementService] = await Promise.all([
    readFile(new URL("../lib/db/schema.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/integrations/google-sheets/import/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/follow-ups/send/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/webhooks/twilio/inbound/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../.env.example", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0000_brave_spitfire.sql", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0002_youthful_lady_deathstrike.sql", import.meta.url), "utf8"),
    readFile(new URL("../app/api/dispositions/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../lib/services/pilot-measurement.ts", import.meta.url), "utf8"),
  ]);

  for (const tableName of ["customers", "estimates", "follow_up_sequences", "messages", "dispositions"]) {
    assert.match(schema, new RegExp(`"${tableName}"`));
    assert.match(migration, new RegExp(`"${tableName}"`));
  }
  assert.match(importRoute, /getGoogleAccessToken/);
  assert.match(importRoute, /normalizeSheetRows/);
  assert.match(sendRoute, /isWithinMessagingHours/);
  assert.match(sendRoute, /smsOptedOutAt/);
  assert.match(twilioWebhook, /verifyTwilioSignature/);
  assert.match(twilioWebhook, /OPT_OUT_KEYWORDS/);
  assert.match(environmentExample, /AUTH_GOOGLE_ID/);
  assert.match(environmentExample, /TWILIO_ACCOUNT_SID/);
  assert.match(schema, /"pilot_baselines"/);
  assert.match(schema, /"approval_events"/);
  assert.match(measurementMigration, /CREATE TABLE "pilot_baselines"/);
  assert.match(measurementMigration, /CREATE TABLE "approval_events"/);
  assert.match(dispositionRoute, /attributedToQuoteMend/);
  assert.match(dispositionRoute, /recoveredGrossProfitCents/);
  assert.match(measurementService, /ownerMinutesPerRecoveredJob/);
  assert.match(measurementService, /winsAboveBaseline/);
});
