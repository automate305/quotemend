import { z } from "zod";
import { auth } from "@/auth";
import { isPilotConfigured } from "@/lib/config";
import { getDashboardData } from "@/lib/services/dashboard";
import { importEstimatesIntoWorkspace } from "@/lib/services/estimate-import";
import { normalizeSheetRows } from "@/lib/services/estimate-normalizer";
import { extractSpreadsheetId, getGoogleAccessToken, readGoogleSheet } from "@/lib/services/google-sheets";
import { getOrCreateWorkspace } from "@/lib/services/workspaces";

const importRequestSchema = z.object({
  spreadsheetUrl: z.string().url(),
  sheetName: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  if (!isPilotConfigured()) return Response.json({ error: "The operational pilot is not configured." }, { status: 503 });
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const requestBody = importRequestSchema.parse(await request.json());
    const spreadsheetId = extractSpreadsheetId(requestBody.spreadsheetUrl);
    const accessToken = await getGoogleAccessToken(session.user.id);
    const sheet = await readGoogleSheet(spreadsheetId, accessToken, requestBody.sheetName);
    const normalizedEstimates = normalizeSheetRows(sheet.rows, `${spreadsheetId}:${sheet.sheetName}`);
    const workspace = await getOrCreateWorkspace(session.user.id, session.user.name);

    const importResult = await importEstimatesIntoWorkspace({
      workspaceId: workspace.id,
      spreadsheetId,
      spreadsheetName: sheet.spreadsheetName,
      sheetName: sheet.sheetName,
      estimatesToImport: normalizedEstimates,
    });
    const dashboardData = await getDashboardData(session.user.id);

    return Response.json({
      importedCount: importResult.importedCount,
      spreadsheetName: sheet.spreadsheetName,
      sheetName: sheet.sheetName,
      estimates: dashboardData.estimates,
      metrics: dashboardData.metrics,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The sheet could not be imported.";
    return Response.json({ error: message }, { status: 400 });
  }
}
