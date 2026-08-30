import { and, desc, eq, ne } from "drizzle-orm";
import { requireDatabase } from "@/lib/db";
import { customers, estimates } from "@/lib/db/schema";
import type { DashboardEstimate } from "@/lib/types";
import { toDashboardEstimate } from "./estimate-normalizer";
import { getWorkspaceForUser } from "./workspaces";

export async function getDashboardData(userId: string): Promise<{
  estimates: DashboardEstimate[];
  workspaceName: string;
}> {
  const workspace = await getWorkspaceForUser(userId);
  if (!workspace) return { estimates: [], workspaceName: "My HVAC workspace" };

  const database = requireDatabase();
  const rows = await database
    .select({
      id: estimates.id,
      customerName: customers.name,
      jobType: estimates.jobType,
      amountCents: estimates.amountCents,
      estimateDate: estimates.estimateDate,
      priority: estimates.priority,
      buyingSignal: estimates.buyingSignal,
    })
    .from(estimates)
    .innerJoin(customers, eq(estimates.customerId, customers.id))
    .where(and(eq(estimates.workspaceId, workspace.id), ne(estimates.status, "won"), ne(estimates.status, "lost")))
    .orderBy(desc(estimates.amountCents))
    .limit(50);

  return {
    estimates: rows.map((estimate, index) => toDashboardEstimate(estimate, index)),
    workspaceName: workspace.name,
  };
}
