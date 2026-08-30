import { desc, eq } from "drizzle-orm";
import { requireDatabase } from "@/lib/db";
import { customers, estimates, messages } from "@/lib/db/schema";
import { verifyTwilioSignature } from "@/lib/services/twilio";

const OPT_OUT_KEYWORDS = new Set(["STOP", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"]);
const OPT_IN_KEYWORDS = new Set(["START", "UNSTOP"]);

function twimlResponse() {
  return new Response("<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response></Response>", {
    headers: { "Content-Type": "text/xml" },
  });
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const parameters = Object.fromEntries(
    [...formData.entries()].flatMap(([key, value]) => typeof value === "string" ? [[key, value]] : []),
  );
  const signature = request.headers.get("x-twilio-signature") ?? "";
  if (!verifyTwilioSignature(request.url, parameters, signature)) {
    return new Response("Invalid signature", { status: 403 });
  }

  const from = parameters.From;
  const body = parameters.Body?.trim() ?? "";
  const providerMessageId = parameters.MessageSid;
  if (!from || !providerMessageId) return twimlResponse();

  const database = requireDatabase();
  const [customer] = await database.select({ id: customers.id, workspaceId: customers.workspaceId })
    .from(customers)
    .where(eq(customers.phone, from))
    .limit(1);
  if (!customer) return twimlResponse();

  const normalizedBody = body.toUpperCase();
  if (OPT_OUT_KEYWORDS.has(normalizedBody)) {
    await database.update(customers).set({ smsOptedOutAt: new Date(), updatedAt: new Date() }).where(eq(customers.id, customer.id));
  } else if (OPT_IN_KEYWORDS.has(normalizedBody)) {
    await database.update(customers).set({ smsOptedOutAt: null, updatedAt: new Date() }).where(eq(customers.id, customer.id));
  }

  const [estimate] = await database.select({ id: estimates.id })
    .from(estimates)
    .where(eq(estimates.customerId, customer.id))
    .orderBy(desc(estimates.updatedAt))
    .limit(1);
  if (estimate) {
    await database.insert(messages).values({
      workspaceId: customer.workspaceId,
      estimateId: estimate.id,
      direction: "inbound",
      channel: "sms",
      body,
      status: "received",
      providerMessageId,
      sentAt: new Date(),
    }).onConflictDoNothing();
  }

  return twimlResponse();
}
