"use server";

import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import {
  assertSubmissionTransition,
  moderatorTransitions,
  type SubmissionStatus as SubmissionStatusType,
} from "@/lib/applications/submission-status";
import { publishSubmissionAsApplication } from "@/server/applications/publish";
import { writeAuditLog } from "@/server/audit";
import { parseModeratorFeedback } from "@/lib/validation/moderation";
import {
  notifyApplicationApproved,
  notifyApplicationRejected,
  notifyChangesRequested,
} from "@/lib/email/notifications";
import { SubmissionStatus, UserRole } from "@/generated/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const internalNotesSchema = z
  .string()
  .trim()
  .max(4000, "Internal notes must be at most 4000 characters");

function revalidateModerationPaths(submissionId: string, userId?: string) {
  revalidatePath("/admin");
  revalidatePath(`/admin/submissions/${submissionId}`);
  revalidatePath("/dashboard");
  revalidatePath("/apps");
  if (userId) revalidatePath(`/admin/users/${userId}`);
}

async function sendModerationEmail(
  nextStatus: SubmissionStatus,
  submissionId: string,
  feedback: string | null,
) {
  if (nextStatus === SubmissionStatus.APPROVED) {
    await notifyApplicationApproved(submissionId);
    return;
  }
  if (nextStatus === SubmissionStatus.REJECTED && feedback) {
    await notifyApplicationRejected(submissionId, feedback);
    return;
  }
  if (nextStatus === SubmissionStatus.CHANGES_REQUESTED && feedback) {
    await notifyChangesRequested(submissionId, feedback);
  }
}

export async function moderateSubmissionAction(
  submissionId: string,
  nextStatus: SubmissionStatus,
  reviewerNotes?: string,
) {
  const session = await requireRole(UserRole.MODERATOR);
  if (!moderatorTransitions.includes(nextStatus)) {
    return { error: "Invalid target status" };
  }

  const feedback = parseModeratorFeedback(
    nextStatus as SubmissionStatusType,
    reviewerNotes,
  );
  if (!feedback.ok) {
    return { error: feedback.error };
  }

  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
  });
  if (!submission) return { error: "Not found" };

  if (submission.status === nextStatus) {
    await sendModerationEmail(nextStatus, submissionId, feedback.value);
    return { ok: true };
  }

  try {
    assertSubmissionTransition(
      submission.status as SubmissionStatusType,
      nextStatus as SubmissionStatusType,
    );
  } catch (e) {
    return { error: (e as Error).message };
  }

  const terminalReview =
    nextStatus === SubmissionStatus.APPROVED ||
    nextStatus === SubmissionStatus.REJECTED ||
    nextStatus === SubmissionStatus.CHANGES_REQUESTED;

  await prisma.submission.update({
    where: { id: submissionId },
    data: {
      status: nextStatus,
      reviewerNotes:
        feedback.value ??
        (terminalReview ? null : submission.reviewerNotes),
      reviewedAt: terminalReview ? new Date() : submission.reviewedAt,
    },
  });

  if (nextStatus === SubmissionStatus.APPROVED) {
    await publishSubmissionAsApplication(submission);
  }

  const submitter = await prisma.user.findUnique({
    where: { id: submission.userId },
    select: { email: true, name: true },
  });

  await writeAuditLog({
    actorId: session.user.id,
    action: `submission.${nextStatus.toLowerCase()}`,
    entityType: "Submission",
    entityId: submissionId,
    metadata: {
      from: submission.status,
      to: nextStatus,
      submissionName: submission.name,
      submitterEmail: submitter?.email,
      submitterName: submitter?.name,
      ...(feedback.value
        ? { messageSnippet: feedback.value.slice(0, 120) }
        : {}),
    },
  });

  await sendModerationEmail(nextStatus, submissionId, feedback.value);

  revalidateModerationPaths(submissionId, submission.userId);
  return { ok: true };
}

export async function saveInternalNotesAction(
  submissionId: string,
  internalNotes: string,
) {
  const session = await requireRole(UserRole.MODERATOR);
  const parsed = internalNotesSchema.safeParse(internalNotes);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid notes" };
  }

  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    select: { id: true, userId: true },
  });
  if (!submission) return { error: "Not found" };

  await prisma.submission.update({
    where: { id: submissionId },
    data: { internalNotes: parsed.data || null },
  });

  await writeAuditLog({
    actorId: session.user.id,
    action: "submission.internal_notes",
    entityType: "Submission",
    entityId: submissionId,
    metadata: { updated: true },
  });

  revalidateModerationPaths(submissionId, submission.userId);
  return { ok: true };
}
