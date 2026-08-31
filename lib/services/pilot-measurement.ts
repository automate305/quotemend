import { and, desc, eq, isNotNull } from "drizzle-orm";
import { requireDatabase } from "@/lib/db";
import {
  approvalEvents,
  customers,
  dispositions,
  estimates,
  messages,
  pilotBaselines,
} from "@/lib/db/schema";
import type { ApprovalAuditSummary, PilotBaseline, PilotMetrics } from "@/lib/types";

const BASIS_POINTS_PER_PERCENT = 100;

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function toPilotBaseline(record: typeof pilotBaselines.$inferSelect): PilotBaseline {
  return {
    baselineCloseRatePercent: record.baselineCloseRateBasisPoints / BASIS_POINTS_PER_PERCENT,
    defaultGrossMarginPercent: record.defaultGrossMarginBasisPoints / BASIS_POINTS_PER_PERCENT,
    pilotStartedAt: record.pilotStartedAt.toISOString(),
    measurementWindowDays: record.measurementWindowDays,
  };
}

export async function getPilotBaseline(workspaceId: string): Promise<PilotBaseline | null> {
  const database = requireDatabase();
  const [baseline] = await database.select().from(pilotBaselines)
    .where(eq(pilotBaselines.workspaceId, workspaceId))
    .limit(1);

  return baseline ? toPilotBaseline(baseline) : null;
}

export async function savePilotBaseline(input: {
  workspaceId: string;
  baselineCloseRatePercent: number;
  defaultGrossMarginPercent: number;
  pilotStartedAt: Date;
}): Promise<PilotBaseline> {
  const database = requireDatabase();
  const now = new Date();
  const [baseline] = await database.insert(pilotBaselines).values({
    workspaceId: input.workspaceId,
    baselineCloseRateBasisPoints: Math.round(input.baselineCloseRatePercent * BASIS_POINTS_PER_PERCENT),
    defaultGrossMarginBasisPoints: Math.round(input.defaultGrossMarginPercent * BASIS_POINTS_PER_PERCENT),
    pilotStartedAt: input.pilotStartedAt,
  }).onConflictDoUpdate({
    target: pilotBaselines.workspaceId,
    set: {
      baselineCloseRateBasisPoints: Math.round(input.baselineCloseRatePercent * BASIS_POINTS_PER_PERCENT),
      defaultGrossMarginBasisPoints: Math.round(input.defaultGrossMarginPercent * BASIS_POINTS_PER_PERCENT),
      pilotStartedAt: input.pilotStartedAt,
      updatedAt: now,
    },
  }).returning();

  return toPilotBaseline(baseline);
}

export async function getPilotMeasurement(workspaceId: string): Promise<{
  baseline: PilotBaseline | null;
  metrics: PilotMetrics;
  recentApprovalEvents: ApprovalAuditSummary[];
}> {
  const database = requireDatabase();
  const [baselineRecord, estimateRecords, messageRecords, dispositionRecords, approvalRecords] = await Promise.all([
    database.select().from(pilotBaselines).where(eq(pilotBaselines.workspaceId, workspaceId)).limit(1),
    database.select({
      id: estimates.id,
      customerId: estimates.customerId,
      amountCents: estimates.amountCents,
      estimateDate: estimates.estimateDate,
    }).from(estimates).where(eq(estimates.workspaceId, workspaceId)),
    database.select({
      estimateId: messages.estimateId,
      direction: messages.direction,
      sentAt: messages.sentAt,
      createdAt: messages.createdAt,
    }).from(messages).where(eq(messages.workspaceId, workspaceId)),
    database.select({
      estimateId: dispositions.estimateId,
      outcome: dispositions.outcome,
      recoveredRevenueCents: dispositions.recoveredRevenueCents,
      recoveredGrossProfitCents: dispositions.recoveredGrossProfitCents,
      attributedToQuoteMend: dispositions.attributedToQuoteMend,
      measuredAt: dispositions.updatedAt,
    }).from(dispositions).where(eq(dispositions.workspaceId, workspaceId)),
    database.select({
      id: approvalEvents.id,
      estimateId: approvalEvents.estimateId,
      customerName: customers.name,
      action: approvalEvents.action,
      characterChanges: approvalEvents.characterChanges,
      reviewDurationSeconds: approvalEvents.reviewDurationSeconds,
      createdAt: approvalEvents.createdAt,
    }).from(approvalEvents)
      .innerJoin(estimates, eq(approvalEvents.estimateId, estimates.id))
      .innerJoin(customers, eq(estimates.customerId, customers.id))
      .where(and(eq(approvalEvents.workspaceId, workspaceId), eq(estimates.workspaceId, workspaceId)))
      .orderBy(desc(approvalEvents.createdAt)),
  ]);

  const baseline = baselineRecord[0] ? toPilotBaseline(baselineRecord[0]) : null;
  const pilotStartedAt = baselineRecord[0]?.pilotStartedAt ?? new Date(0);
  const pilotEndsAt = baselineRecord[0]
    ? new Date(pilotStartedAt.getTime() + baselineRecord[0].measurementWindowDays * 86_400_000)
    : new Date(8_640_000_000_000_000);
  const isInsideMeasurementWindow = (date: Date) => date >= pilotStartedAt && date < pilotEndsAt;
  const measuredMessages = messageRecords.filter((message) => isInsideMeasurementWindow(message.createdAt));
  const measuredApprovals = approvalRecords.filter((approval) => isInsideMeasurementWindow(approval.createdAt));
  const measuredDispositions = dispositionRecords.filter((disposition) => isInsideMeasurementWindow(disposition.measuredAt));

  const firstOutboundByEstimate = new Map<string, Date>();
  for (const message of measuredMessages) {
    if (message.direction !== "outbound") continue;
    const sentAt = message.sentAt ?? message.createdAt;
    const existingSentAt = firstOutboundByEstimate.get(message.estimateId);
    if (!existingSentAt || sentAt < existingSentAt) firstOutboundByEstimate.set(message.estimateId, sentAt);
  }

  const estimateById = new Map(estimateRecords.map((estimate) => [estimate.id, estimate]));
  const contactedCustomerIds = new Set<string>();
  const followUpDelaysInHours: number[] = [];
  for (const [estimateId, firstSentAt] of firstOutboundByEstimate) {
    const estimate = estimateById.get(estimateId);
    if (!estimate) continue;
    contactedCustomerIds.add(estimate.customerId);
    followUpDelaysInHours.push(Math.max(0, (firstSentAt.getTime() - estimate.estimateDate.getTime()) / 3_600_000));
  }

  const optedOutCustomers = contactedCustomerIds.size === 0
    ? []
    : await database.select({ id: customers.id }).from(customers)
      .where(and(eq(customers.workspaceId, workspaceId), isNotNull(customers.smsOptedOutAt)));
  const optedOutContactedCount = optedOutCustomers.filter((customer) => contactedCustomerIds.has(customer.id)).length;

  const recoveredDispositions = measuredDispositions.filter(
    (disposition) => disposition.outcome === "won" && disposition.attributedToQuoteMend,
  );
  const recoveredEstimateCount = recoveredDispositions.length;
  const recoveredRevenueCents = recoveredDispositions.reduce(
    (total, disposition) => total + (disposition.recoveredRevenueCents ?? 0),
    0,
  );
  const recoveredGrossProfitCents = recoveredDispositions.reduce(
    (total, disposition) => total + (disposition.recoveredGrossProfitCents ?? 0),
    0,
  );
  const approvedEvents = measuredApprovals.filter((approval) => approval.action === "approved");
  const editedApprovalCount = approvedEvents.filter((approval) => approval.characterChanges > 0).length;
  const totalReviewDurationSeconds = measuredApprovals.reduce(
    (total, approval) => total + approval.reviewDurationSeconds,
    0,
  );
  const baselineCloseRate = (baseline?.baselineCloseRatePercent ?? 0) / 100;
  const expectedWinsAtBaseline = firstOutboundByEstimate.size * baselineCloseRate;

  return {
    baseline,
    metrics: {
      totalImportedEstimates: estimateRecords.length,
      contactedEstimates: firstOutboundByEstimate.size,
      messagesSent: measuredMessages.filter((message) => message.direction === "outbound").length,
      customerReplies: measuredMessages.filter((message) => message.direction === "inbound").length,
      recoveredEstimateCount,
      recoveredRevenue: recoveredRevenueCents / 100,
      recoveredGrossProfit: recoveredGrossProfitCents / 100,
      expectedWinsAtBaseline: roundToOneDecimal(expectedWinsAtBaseline),
      winsAboveBaseline: roundToOneDecimal(Math.max(0, recoveredEstimateCount - expectedWinsAtBaseline)),
      optOutRatePercent: contactedCustomerIds.size > 0
        ? roundToOneDecimal((optedOutContactedCount / contactedCustomerIds.size) * 100)
        : 0,
      averageTimeToFirstFollowUpHours: followUpDelaysInHours.length > 0
        ? roundToOneDecimal(followUpDelaysInHours.reduce((total, delay) => total + delay, 0) / followUpDelaysInHours.length)
        : null,
      ownerMinutesPerRecoveredJob: recoveredEstimateCount > 0
        ? roundToOneDecimal(totalReviewDurationSeconds / 60 / recoveredEstimateCount)
        : null,
      approvalEditRatePercent: approvedEvents.length > 0
        ? roundToOneDecimal((editedApprovalCount / approvedEvents.length) * 100)
        : 0,
      approvalDecisionCount: measuredApprovals.length,
    },
    recentApprovalEvents: approvalRecords.slice(0, 8).map((approval) => ({
      id: approval.id,
      estimateId: approval.estimateId,
      customerName: approval.customerName,
      action: approval.action as ApprovalAuditSummary["action"],
      characterChanges: approval.characterChanges,
      reviewDurationSeconds: approval.reviewDurationSeconds,
      createdAt: approval.createdAt.toISOString(),
    })),
  };
}
