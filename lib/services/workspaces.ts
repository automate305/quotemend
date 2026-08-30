import { eq } from "drizzle-orm";
import { requireDatabase } from "@/lib/db";
import { workspaceMembers, workspaces } from "@/lib/db/schema";

export async function getWorkspaceForUser(userId: string) {
  const database = requireDatabase();
  const [workspace] = await database
    .select({ id: workspaces.id, name: workspaces.name, timeZone: workspaces.timeZone })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .limit(1);

  return workspace ?? null;
}

export async function getOrCreateWorkspace(userId: string, userName: string | null | undefined) {
  const existingWorkspace = await getWorkspaceForUser(userId);
  if (existingWorkspace) return existingWorkspace;

  const database = requireDatabase();
  const workspaceName = userName?.trim() ? `${userName.trim()}'s HVAC workspace` : "My HVAC workspace";
  const [workspace] = await database.insert(workspaces).values({ name: workspaceName }).returning({
    id: workspaces.id,
    name: workspaces.name,
    timeZone: workspaces.timeZone,
  });

  await database.insert(workspaceMembers).values({ workspaceId: workspace.id, userId, role: "owner" });
  return workspace;
}
