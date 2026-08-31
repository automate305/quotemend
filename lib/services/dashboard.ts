import { and, desc, eq, ne } from "drizzle-orm";
import { requireDatabase } from "@/lib/db";
import { customers, dispositions, estimates } from "@/lib/db/schema";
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
    };
  }

  const database = requireDatabase();
  const [rows, measurement] = await Promise.all([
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
  ]);

  return {
    estimates: rows.map((estimate, index) => toDashboardEstimate(estimate, index)),
    workspaceName: workspace.name,
    ...measurement,
  };
}
