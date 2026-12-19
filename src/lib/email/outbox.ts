import {
  EmailOutboxStatus,
  EmailOutboxType,
  Prisma,
} from "@/generated/prisma";
import { prisma } from "@/lib/db";
import { sendTransactionalEmail } from "@/lib/email/resend";
import {
  approvedEmail,
  changesRequestedEmail,
  newSubmissionEmail,
  rejectedEmail,
  type ApprovedPayload,
  type ChangesRequestedPayload,
  type EmailTemplate,
  type NewSubmissionPayload,
  type RejectedPayload,
} from "@/lib/email/templates";

export const MAX_EMAIL_ATTEMPTS = 8;
const STALE_SENDING_MS = 2 * 60 * 1000;

export type OutboxPayload =
  | NewSubmissionPayload
  | ApprovedPayload
  | RejectedPayload
  | ChangesRequestedPayload;

function renderTemplate(
  type: EmailOutboxType,
  payload: OutboxPayload,
): EmailTemplate {
  switch (type) {
    case EmailOutboxType.NEW_SUBMISSION:
      return newSubmissionEmail(payload as NewSubmissionPayload);
    case EmailOutboxType.APPLICATION_APPROVED:
      return approvedEmail(payload as ApprovedPayload);
    case EmailOutboxType.APPLICATION_REJECTED:
      return rejectedEmail(payload as RejectedPayload);
    case EmailOutboxType.CHANGES_REQUESTED:
      return changesRequestedEmail(payload as ChangesRequestedPayload);
    default:
      throw new Error(`Unsupported email type: ${type}`);
  }
}

function nextAttemptAt(attemptCount: number): Date {
  const delayMs = Math.min(60 * 60 * 1000, 30_000 * 2 ** Math.max(0, attemptCount - 1));
  return new Date(Date.now() + delayMs);
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function enqueueEmail(params: {
  submissionId: string;
  applicationId?: string | null;
  type: EmailOutboxType;
  recipient: string;
  idempotencyKey: string;
  payload: OutboxPayload;
}): Promise<{ id: string; created: boolean }> {
  try {
    const row = await prisma.emailOutbox.create({
      data: {
        submissionId: params.submissionId,
        applicationId: params.applicationId ?? null,
        type: params.type,
        recipient: params.recipient,
        idempotencyKey: params.idempotencyKey,
        payloadJson: params.payload as Prisma.InputJsonValue,
        status: EmailOutboxStatus.PENDING,
      },
      select: { id: true },
    });
    return { id: row.id, created: true };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await prisma.emailOutbox.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
      select: { id: true },
    });
    if (!existing) throw error;
    return { id: existing.id, created: false };
  }
}

export async function deliverOutboxRow(id: string): Promise<{
  sent: boolean;
  skipped: boolean;
}> {
  const row = await prisma.emailOutbox.findUnique({ where: { id } });
  if (!row) return { sent: false, skipped: true };
  if (row.status === EmailOutboxStatus.SENT) {
    return { sent: true, skipped: true };
  }
  if (row.attemptCount >= MAX_EMAIL_ATTEMPTS && row.status === EmailOutboxStatus.FAILED) {
    return { sent: false, skipped: true };
  }

  const claimed = await prisma.emailOutbox.updateMany({
    where: {
      id,
      status: { in: [EmailOutboxStatus.PENDING, EmailOutboxStatus.FAILED, EmailOutboxStatus.SENDING] },
      NOT: { status: EmailOutboxStatus.SENT },
    },
    data: {
      status: EmailOutboxStatus.SENDING,
      attemptCount: { increment: 1 },
    },
  });
  if (claimed.count === 0) {
    return { sent: false, skipped: true };
  }

  const template = renderTemplate(row.type, row.payloadJson as OutboxPayload);
  const result = await sendTransactionalEmail({
    to: row.recipient,
    subject: template.subject,
    html: template.html,
    text: template.text,
    idempotencyKey: row.idempotencyKey,
  });

  if (result.ok) {
    await prisma.emailOutbox.update({
      where: { id },
      data: {
        status: EmailOutboxStatus.SENT,
        providerMessageId: result.id,
        lastError: null,
        sentAt: new Date(),
      },
    });
    return { sent: true, skipped: false };
  }

  const attempts = row.attemptCount + 1;
  await prisma.emailOutbox.update({
    where: { id },
    data: {
      status: EmailOutboxStatus.FAILED,
      lastError: result.error.slice(0, 500),
      nextAttemptAt: nextAttemptAt(attempts),
    },
  });
  console.error("Email outbox delivery failed", {
    outboxId: id,
    type: row.type,
    attemptCount: attempts,
    error: result.error.slice(0, 200),
  });
  return { sent: false, skipped: false };
}

export async function enqueueAndDeliver(
  params: Parameters<typeof enqueueEmail>[0],
): Promise<void> {
  try {
    const row = await enqueueEmail(params);
    await deliverOutboxRow(row.id);
  } catch (error) {
    console.error("Email notification failed after commit", {
      type: params.type,
      submissionId: params.submissionId,
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}

export async function processDueOutbox(limit = 20): Promise<{
  processed: number;
  sent: number;
  failed: number;
}> {
  const now = new Date();
  const staleBefore = new Date(Date.now() - STALE_SENDING_MS);
  const due = await prisma.emailOutbox.findMany({
    where: {
      attemptCount: { lt: MAX_EMAIL_ATTEMPTS },
      OR: [
        {
          status: { in: [EmailOutboxStatus.PENDING, EmailOutboxStatus.FAILED] },
          nextAttemptAt: { lte: now },
        },
        {
          status: EmailOutboxStatus.SENDING,
          updatedAt: { lte: staleBefore },
        },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });

  let sent = 0;
  let failed = 0;
  for (const row of due) {
    const result = await deliverOutboxRow(row.id);
    if (result.sent && !result.skipped) sent += 1;
    else if (!result.sent && !result.skipped) failed += 1;
  }
  return { processed: due.length, sent, failed };
}
