import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { requireDatabase } from "@/lib/db";
import { dispositions, estimates, messages, workspaceMembers } from "@/lib/db/schema";
import { getPilotBaseline, getPilotMeasurement } from "@/lib/services/pilot-measurement";

const dispositionRequestSchema = z.object({
  estimateId: z.string().uuid(),
  outcome: z.enum(["won", "lost", "pending", "unreachable", "deferred"]),
  recoveredRevenue: z.number().min(0).max(10_000_000).optional(),
  grossMarginPercent: z.number().min(0).max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const requestBody = dispositionRequestSchema.parse(await request.json());
    const database = requireDatabase();
    const [record] = await database.select({
      estimateId: estimates.id,
      workspaceId: estimates.workspaceId,
      amountCents: estimates.amountCents,
    }).from(estimates)
      .innerJoin(workspaceMembers, and(
        eq(workspaceMembers.workspaceId, estimates.workspaceId),
        eq(workspaceMembers.userId, session.user.id),
      ))
      .where(eq(estimates.id, requestBody.estimateId))
      .limit(1);

    if (!record) return Response.json({ error: "Estimate not found." }, { status: 404 });

    const [baseline, firstOutboundMessage] = await Promise.all([
      getPilotBaseline(record.workspaceId),
      database.select({ sentAt: messages.sentAt, createdAt: messages.createdAt }).from(messages)
        .where(and(eq(messages.estimateId, record.estimateId), eq(messages.direction, "outbound")))
        .orderBy(desc(messages.createdAt))
        .limit(1),
    ]);
    const now = new Date();
    const isWon = requestBody.outcome === "won";
    const recoveredRevenueCents = isWon
      ? Math.round((requestBody.recoveredRevenue ?? record.amountCents / 100) * 100)
      : null;
    const grossMarginPercent = requestBody.grossMarginPercent ?? baseline?.defaultGrossMarginPercent ?? 40;
    const recoveredGrossProfitCents = recoveredRevenueCents === null
      ? null
      : Math.round(recoveredRevenueCents * (grossMarginPercent / 100));
    const attributedToQuoteMend = isWon && firstOutboundMessage.length > 0;

    const [disposition] = await database.insert(dispositions).values({
      workspaceId: record.workspaceId,
      estimateId: record.estimateId,
      recordedByUserId: session.user.id,
      outcome: requestBody.outcome,
      recoveredRevenueCents,
      recoveredGrossProfitCents,
      attributedToQuoteMend,
      notes: requestBody.notes,
    }).onConflictDoUpdate({
      target: [dispositions.workspaceId, dispositions.estimateId],
      set: {
        recordedByUserId: session.user.id,
        outcome: requestBody.outcome,
        recoveredRevenueCents,
        recoveredGrossProfitCents,
        attributedToQuoteMend,
        notes: requestBody.notes,
        updatedAt: now,
      },
    }).returning({
      outcome: dispositions.outcome,
      attributedToQuoteMend: dispositions.attributedToQuoteMend,
    });

    const estimateStatus = requestBody.outcome === "won" || requestBody.outcome === "lost"
      ? requestBody.outcome
      : "open";
    await database.update(estimates).set({ status: estimateStatus, updatedAt: now })
      .where(and(eq(estimates.id, record.estimateId), eq(estimates.workspaceId, record.workspaceId)));
    const measurement = await getPilotMeasurement(record.workspaceId);

    return Response.json({ disposition, metrics: measurement.metrics });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The estimate outcome could not be recorded.";
    return Response.json({ error: message }, { status: 400 });
  }
}
