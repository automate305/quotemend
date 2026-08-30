import { isTwilioConfigured } from "@/lib/config";
import { createHmac, timingSafeEqual } from "node:crypto";

export function isWithinMessagingHours(timeZone: string, now = new Date()): boolean {
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hour12: false,
    timeZone,
  }).format(now));
  return hour >= 8 && hour < 20;
}

export async function sendTwilioMessage(to: string, body: string) {
  if (!isTwilioConfigured()) throw new Error("Twilio is not configured.");

  const accountSid = process.env.TWILIO_ACCOUNT_SID as string;
  const authToken = process.env.TWILIO_AUTH_TOKEN as string;
  const from = process.env.TWILIO_PHONE_NUMBER as string;
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
    cache: "no-store",
  });

  const payload = await response.json() as { sid?: string; status?: string; message?: string };
  if (!response.ok || !payload.sid) throw new Error(payload.message || "Twilio could not send the message.");
  return { providerMessageId: payload.sid, status: payload.status || "queued" };
}

export function verifyTwilioSignature(url: string, parameters: Record<string, string>, signature: string): boolean {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken || !signature) return false;

  const signedPayload = Object.keys(parameters).sort().reduce(
    (payload, key) => `${payload}${key}${parameters[key]}`,
    url,
  );
  const expectedSignature = createHmac("sha1", authToken).update(signedPayload).digest("base64");
  const expectedBuffer = Buffer.from(expectedSignature);
  const suppliedBuffer = Buffer.from(signature);
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}
