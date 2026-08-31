import { z } from "zod";
import { auth } from "@/auth";
import { getPilotMeasurement, savePilotBaseline } from "@/lib/services/pilot-measurement";
import { getOrCreateWorkspace } from "@/lib/services/workspaces";

const baselineRequestSchema = z.object({
  baselineCloseRatePercent: z.number().min(0).max(100),
  defaultGrossMarginPercent: z.number().min(0).max(100),
  pilotStartedAt: z.string().date(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const requestBody = baselineRequestSchema.parse(await request.json());
    const pilotStartedAt = new Date(`${requestBody.pilotStartedAt}T00:00:00.000Z`);
    const workspace = await getOrCreateWorkspace(session.user.id, session.user.name);
    const baseline = await savePilotBaseline({
      workspaceId: workspace.id,
      baselineCloseRatePercent: requestBody.baselineCloseRatePercent,
      defaultGrossMarginPercent: requestBody.defaultGrossMarginPercent,
      pilotStartedAt,
    });
    const measurement = await getPilotMeasurement(workspace.id);

    return Response.json({ baseline, metrics: measurement.metrics });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The pilot baseline could not be saved.";
    return Response.json({ error: message }, { status: 400 });
  }
}
