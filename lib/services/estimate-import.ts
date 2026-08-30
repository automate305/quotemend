import { GOOGLE_SHEETS_PROVIDER } from "@/lib/constants";
import { requireDatabase } from "@/lib/db";
import { customers, estimates, integrations } from "@/lib/db/schema";
import type { ImportedEstimate } from "@/lib/types";
import { buildBuyingSignal, calculateEstimatePriority } from "./estimate-normalizer";

function customerExternalId(estimate: ImportedEstimate): string {
  return (estimate.phone || estimate.email || estimate.customerName).trim().toLowerCase();
}

export async function importEstimatesIntoWorkspace(input: {
  workspaceId: string;
  spreadsheetId: string;
  spreadsheetName: string;
  sheetName: string;
  estimatesToImport: ImportedEstimate[];
}) {
  const database = requireDatabase();
  const now = new Date();
  const [integration] = await database.insert(integrations).values({
    workspaceId: input.workspaceId,
    provider: GOOGLE_SHEETS_PROVIDER,
    externalId: input.spreadsheetId,
    name: input.spreadsheetName,
    settings: { sheetName: input.sheetName },
    lastSyncedAt: now,
  }).onConflictDoUpdate({
    target: [integrations.workspaceId, integrations.provider, integrations.externalId],
    set: { name: input.spreadsheetName, settings: { sheetName: input.sheetName }, lastSyncedAt: now, updatedAt: now },
  }).returning({ id: integrations.id });

  let importedCount = 0;

  for (const estimate of input.estimatesToImport) {
    const externalCustomerId = customerExternalId(estimate);
    const [customer] = await database.insert(customers).values({
      workspaceId: input.workspaceId,
      externalId: externalCustomerId,
      name: estimate.customerName,
      phone: estimate.phone,
      email: estimate.email,
    }).onConflictDoUpdate({
      target: [customers.workspaceId, customers.externalId],
      set: { name: estimate.customerName, phone: estimate.phone, email: estimate.email, updatedAt: now },
    }).returning({ id: customers.id });

    const priority = calculateEstimatePriority(estimate.amountCents, estimate.estimateDate, estimate.financingInterest, now);
    const buyingSignal = buildBuyingSignal(estimate.financingInterest, estimate.lastContactedAt, estimate.estimateDate, now);

    await database.insert(estimates).values({
      workspaceId: input.workspaceId,
      customerId: customer.id,
      integrationId: integration.id,
      externalId: estimate.externalId,
      jobType: estimate.jobType,
      amountCents: estimate.amountCents,
      estimateDate: estimate.estimateDate,
      status: estimate.status,
      lastContactedAt: estimate.lastContactedAt,
      financingInterest: estimate.financingInterest,
      salesperson: estimate.salesperson,
      sourceRow: estimate.sourceRow,
      priority,
      buyingSignal,
    }).onConflictDoUpdate({
      target: [estimates.workspaceId, estimates.externalId],
      set: {
        customerId: customer.id,
        integrationId: integration.id,
        jobType: estimate.jobType,
        amountCents: estimate.amountCents,
        estimateDate: estimate.estimateDate,
        status: estimate.status,
        lastContactedAt: estimate.lastContactedAt,
        financingInterest: estimate.financingInterest,
        salesperson: estimate.salesperson,
        sourceRow: estimate.sourceRow,
        priority,
        buyingSignal,
        updatedAt: now,
      },
    });
    importedCount += 1;
  }

  return { importedCount, integrationId: integration.id };
}
