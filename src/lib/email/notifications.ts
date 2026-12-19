import { EmailOutboxType } from "@/generated/prisma";
import { prisma } from "@/lib/db";
import { enqueueAndDeliver } from "@/lib/email/outbox";
import { getSupportEmail } from "@/lib/support";

function formatDate(value: Date): string {
  return value.toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
}

async function loadSubmissionForEmail(submissionId: string) {
  return prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      user: { select: { email: true, name: true } },
      categories: { include: { category: { select: { name: true } } } },
      application: { select: { id: true, slug: true, publishedAt: true } },
    },
  });
}

export function newSubmissionIdempotencyKey(
  submissionId: string,
  reviewedAt: Date | null,
): string {
  const cycle = reviewedAt ? reviewedAt.toISOString() : "initial";
  return `new_submission/${submissionId}/${cycle}`;
}

export async function notifyNewSubmission(submissionId: string): Promise<void> {
  const submission = await loadSubmissionForEmail(submissionId);
  if (!submission) return;

  await enqueueAndDeliver({
    submissionId,
    applicationId: submission.applicationId,
    type: EmailOutboxType.NEW_SUBMISSION,
    recipient: getSupportEmail(),
    idempotencyKey: newSubmissionIdempotencyKey(
      submission.id,
      submission.reviewedAt,
    ),
    payload: {
      applicationName: submission.name,
      description: submission.description,
      repositoryUrl: submission.repositoryUrl,
      homepageUrl: submission.homepageUrl,
      categoryNames: submission.categories.map((row) => row.category.name),
      submitterName: submission.user.name,
      submitterEmail: submission.user.email,
      submittedAt: formatDate(submission.updatedAt),
      reviewPath: `/admin/submissions/${submission.id}`,
    },
  });
}

export async function notifyApplicationApproved(
  submissionId: string,
): Promise<void> {
  const submission = await loadSubmissionForEmail(submissionId);
  if (!submission?.user.email) return;
  const slug = submission.application?.slug;
  if (!slug) {
    console.error("Approval email skipped: published application missing", {
      submissionId,
    });
    return;
  }

  await enqueueAndDeliver({
    submissionId,
    applicationId: submission.application?.id ?? submission.applicationId,
    type: EmailOutboxType.APPLICATION_APPROVED,
    recipient: submission.user.email,
    idempotencyKey: `application_approved/${submissionId}`,
    payload: {
      applicationName: submission.name,
      applicationSlug: slug,
      approvedAt: formatDate(submission.reviewedAt ?? new Date()),
    },
  });
}

export async function notifyApplicationRejected(
  submissionId: string,
  reason: string,
): Promise<void> {
  const submission = await loadSubmissionForEmail(submissionId);
  if (!submission?.user.email) return;
  const trimmed = reason.trim();
  if (!trimmed) return;

  await enqueueAndDeliver({
    submissionId,
    applicationId: submission.applicationId,
    type: EmailOutboxType.APPLICATION_REJECTED,
    recipient: submission.user.email,
    idempotencyKey: `application_rejected/${submissionId}`,
    payload: {
      applicationName: submission.name,
      reason: trimmed,
    },
  });
}

export async function notifyChangesRequested(
  submissionId: string,
  requestedChanges: string,
): Promise<void> {
  const submission = await loadSubmissionForEmail(submissionId);
  if (!submission?.user.email) return;
  const trimmed = requestedChanges.trim();
  if (!trimmed) return;
  const cycle = (submission.reviewedAt ?? new Date()).toISOString();

  await enqueueAndDeliver({
    submissionId,
    applicationId: submission.applicationId,
    type: EmailOutboxType.CHANGES_REQUESTED,
    recipient: submission.user.email,
    idempotencyKey: `changes_requested/${submissionId}/${cycle}`,
    payload: {
      applicationName: submission.name,
      requestedChanges: trimmed,
      updatePath: `/submit/${submissionId}`,
    },
  });
}
