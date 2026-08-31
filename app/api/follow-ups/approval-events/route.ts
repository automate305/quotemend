import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { requireDatabase } from "@/lib/db";
import { customers, estimates, workspaceMembers } from "@/lib/db/schema";
import { recordApprovalEvent } from "@/lib/services/approval-audit";
import { getPilotMeasurement } from "@/lib/services/pilot-measurement";

const approvalEventRequestSchema = z.object({
  estimateId: z.string().uuid(),
  action: z.enum(["saved", "rejected"]),
  originalBody: z.string().max(1200),
  finalBody: z.string().max(1200),
  reviewStartedAt: z.string().datetime(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const requestBody = approvalEventRequestSchema.parse(await request.json());
    const database = requireDatabase();
    const [record] = await database.select({
      estimateId: estimates.id,
      workspaceId: estimates.workspaceId,
      customerName: customers.name,
    }).from(estimates)
      .innerJoin(customers, eq(estimates.customerId, customers.id))
      .innerJoin(workspaceMembers, and(
        eq(workspaceMembers.workspaceId, estimates.workspaceId),
        eq(workspaceMembers.userId, session.user.id),
      ))
      .where(eq(estimates.id, requestBody.estimateId))
      .limit(1);

    if (!record) return Response.json({ error: "Estimate not found." }, { status: 404 });

    const approvalEvent = await recordApprovalEvent({
      workspaceId: record.workspaceId,
      estimateId: record.estimateId,
      userId: session.user.id,
      action: requestBody.action,
      originalBody: requestBody.originalBody,
      finalBody: requestBody.finalBody,
      reviewStartedAt: requestBody.reviewStartedAt,
    });
    const measurement = await getPilotMeasurement(record.workspaceId);

    return Response.json({
      approvalEvent: {
        ...approvalEvent,
        customerName: record.customerName,
        createdAt: approvalEvent.createdAt.toISOString(),
      },
      metrics: measurement.metrics,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The approval decision could not be recorded.";
    return Response.json({ error: message }, { status: 400 });
  }
}
