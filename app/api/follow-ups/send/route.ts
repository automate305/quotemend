import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { requireDatabase } from "@/lib/db";
import { customers, estimates, messages, workspaceMembers, workspaces } from "@/lib/db/schema";
import { recordApprovalEvent } from "@/lib/services/approval-audit";
import { getPilotMeasurement } from "@/lib/services/pilot-measurement";
import { isWithinMessagingHours, sendTwilioMessage } from "@/lib/services/twilio";

const sendRequestSchema = z.object({
  estimateId: z.string().uuid(),
  body: z.string().trim().min(10).max(1200),
  originalBody: z.string().max(1200),
  reviewStartedAt: z.string().datetime(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const requestBody = sendRequestSchema.parse(await request.json());
    const database = requireDatabase();
    const [record] = await database.select({
      estimateId: estimates.id,
      workspaceId: estimates.workspaceId,
      phone: customers.phone,
      optedOutAt: customers.smsOptedOutAt,
      timeZone: workspaces.timeZone,
      customerName: customers.name,
    }).from(estimates)
      .innerJoin(customers, eq(estimates.customerId, customers.id))
      .innerJoin(workspaces, eq(estimates.workspaceId, workspaces.id))
      .innerJoin(workspaceMembers, and(
        eq(workspaceMembers.workspaceId, estimates.workspaceId),
        eq(workspaceMembers.userId, session.user.id),
      ))
      .where(eq(estimates.id, requestBody.estimateId))
      .limit(1);

    if (!record) return Response.json({ error: "Estimate not found." }, { status: 404 });
    if (!record.phone) return Response.json({ error: "This customer does not have a phone number." }, { status: 400 });
    if (record.optedOutAt) return Response.json({ error: "This customer opted out of SMS." }, { status: 409 });
    if (!isWithinMessagingHours(record.timeZone)) {
      return Response.json({ error: `Messages can only be sent from 8 AM to 8 PM in ${record.timeZone}.` }, { status: 409 });
    }

    const approvalEvent = await recordApprovalEvent({
      workspaceId: record.workspaceId,
      estimateId: record.estimateId,
      userId: session.user.id,
      action: "approved",
      originalBody: requestBody.originalBody,
      finalBody: requestBody.body,
      reviewStartedAt: requestBody.reviewStartedAt,
    });
    const delivery = await sendTwilioMessage(record.phone, requestBody.body);
    const now = new Date();
    const [savedMessage] = await database.insert(messages).values({
      workspaceId: record.workspaceId,
      estimateId: record.estimateId,
      direction: "outbound",
      channel: "sms",
      body: requestBody.body,
      status: delivery.status,
      providerMessageId: delivery.providerMessageId,
      sentAt: now,
    }).returning({
      id: messages.id,
      estimateId: messages.estimateId,
      direction: messages.direction,
      body: messages.body,
      status: messages.status,
      sentAt: messages.sentAt,
    });
    await database.update(estimates).set({ status: "contacted", lastContactedAt: now, updatedAt: now }).where(eq(estimates.id, record.estimateId));
    const measurement = await getPilotMeasurement(record.workspaceId);

    return Response.json({
      status: delivery.status,
      sentAt: now.toISOString(),
      message: {
        ...savedMessage,
        customerName: record.customerName,
        direction: "outbound",
        sentAt: (savedMessage.sentAt ?? now).toISOString(),
      },
      approvalEvent: {
        ...approvalEvent,
        customerName: record.customerName,
        createdAt: approvalEvent.createdAt.toISOString(),
      },
      metrics: measurement.metrics,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The follow-up could not be sent.";
    return Response.json({ error: message }, { status: 400 });
  }
}
