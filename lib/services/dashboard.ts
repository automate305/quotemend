import { and, desc, eq, ne } from "drizzle-orm";
import { requireDatabase } from "@/lib/db";
import { customers, dispositions, estimates, messages } from "@/lib/db/schema";
import type { PilotDashboardData } from "@/lib/types";
import { toDashboardEstimate } from "./estimate-normalizer";
import { getPilotMeasurement } from "./pilot-measurement";
import { getWorkspaceForUser } from "./workspaces";

const EMPTY_METRICS: PilotDashboardData["metrics"] = {
  totalImportedEstimates: 0,
  contactedEstimates: 0,
  messagesSent: 0,
  customerReplies: 0,
  recoveredEstimateCount: 0,
  recoveredRevenue: 0,
  recoveredGrossProfit: 0,
  expectedWinsAtBaseline: 0,
  winsAboveBaseline: 0,
  optOutRatePercent: 0,
  averageTimeToFirstFollowUpHours: null,
  ownerMinutesPerRecoveredJob: null,
  approvalEditRatePercent: 0,
  approvalDecisionCount: 0,
};

export async function getDashboardData(userId: string): Promise<PilotDashboardData> {
  const workspace = await getWorkspaceForUser(userId);
  if (!workspace) {
    return {
      estimates: [],
      workspaceName: "My HVAC workspace",
      baseline: null,
      metrics: EMPTY_METRICS,
      recentApprovalEvents: [],
      conversationMessages: [],
    };
  }

  const database = requireDatabase();
  const [rows, measurement, conversationRows] = await Promise.all([
    database
      .select({
        id: estimates.id,
        customerName: customers.name,
        jobType: estimates.jobType,
        amountCents: estimates.amountCents,
        estimateDate: estimates.estimateDate,
        priority: estimates.priority,
        buyingSignal: estimates.buyingSignal,
        lastContactedAt: estimates.lastContactedAt,
        outcome: dispositions.outcome,
      })
      .from(estimates)
      .innerJoin(customers, eq(estimates.customerId, customers.id))
      .leftJoin(dispositions, eq(estimates.id, dispositions.estimateId))
      .where(and(eq(estimates.workspaceId, workspace.id), ne(estimates.status, "won"), ne(estimates.status, "lost")))
      .orderBy(desc(estimates.amountCents))
      .limit(50),
    getPilotMeasurement(workspace.id),
    database.select({
      id: messages.id,
      estimateId: messages.estimateId,
      customerName: customers.name,
      direction: messages.direction,
      body: messages.body,
      status: messages.status,
      sentAt: messages.sentAt,
      createdAt: messages.createdAt,
    }).from(messages)
      .innerJoin(estimates, eq(messages.estimateId, estimates.id))
      .innerJoin(customers, eq(estimates.customerId, customers.id))
      .where(and(eq(messages.workspaceId, workspace.id), eq(estimates.workspaceId, workspace.id)))
      .orderBy(desc(messages.createdAt))
      .limit(100),
  ]);

  return {
    estimates: rows.map((estimate, index) => toDashboardEstimate(estimate, index)),
    workspaceName: workspace.name,
    ...measurement,
    conversationMessages: conversationRows.map((message) => ({
      id: message.id,
      estimateId: message.estimateId,
      customerName: message.customerName,
      direction: message.direction === "inbound" ? "inbound" : "outbound",
      body: message.body,
      status: message.status,
      sentAt: (message.sentAt ?? message.createdAt).toISOString(),
    })),
  };
}
