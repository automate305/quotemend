import { requireDatabase } from "@/lib/db";
import { approvalEvents } from "@/lib/db/schema";

const MAX_REVIEW_DURATION_SECONDS = 15 * 60;

function countCharacterChanges(originalBody: string, finalBody: string): number {
  const sharedLength = Math.min(originalBody.length, finalBody.length);
  let changedCharacters = Math.abs(originalBody.length - finalBody.length);

  for (let characterIndex = 0; characterIndex < sharedLength; characterIndex += 1) {
    if (originalBody[characterIndex] !== finalBody[characterIndex]) changedCharacters += 1;
  }

  return changedCharacters;
}

function calculateReviewDurationSeconds(reviewStartedAt: string, now: Date): number {
  const startedAt = new Date(reviewStartedAt);
  if (Number.isNaN(startedAt.getTime())) return 0;

  const elapsedSeconds = Math.max(0, Math.round((now.getTime() - startedAt.getTime()) / 1000));
  return Math.min(elapsedSeconds, MAX_REVIEW_DURATION_SECONDS);
}

export async function recordApprovalEvent(input: {
  workspaceId: string;
  estimateId: string;
  userId: string;
  action: "approved" | "saved" | "rejected";
  originalBody: string;
  finalBody: string;
  reviewStartedAt: string;
}) {
  const database = requireDatabase();
  const now = new Date();
  const [approvalEvent] = await database.insert(approvalEvents).values({
    workspaceId: input.workspaceId,
    estimateId: input.estimateId,
    userId: input.userId,
    action: input.action,
    originalBody: input.originalBody,
    finalBody: input.finalBody,
    characterChanges: countCharacterChanges(input.originalBody, input.finalBody),
    reviewDurationSeconds: calculateReviewDurationSeconds(input.reviewStartedAt, now),
    createdAt: now,
  }).returning({
    id: approvalEvents.id,
    estimateId: approvalEvents.estimateId,
    action: approvalEvents.action,
    characterChanges: approvalEvents.characterChanges,
    reviewDurationSeconds: approvalEvents.reviewDurationSeconds,
    createdAt: approvalEvents.createdAt,
  });

  return approvalEvent;
}
