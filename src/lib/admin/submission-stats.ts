import { SubmissionStatus } from "@/generated/prisma";

export const pendingSubmissionStatuses: SubmissionStatus[] = [
  SubmissionStatus.SUBMITTED,
  SubmissionStatus.UNDER_REVIEW,
  SubmissionStatus.CHANGES_REQUESTED,
];

export const countedSubmissionStatuses: SubmissionStatus[] = [
  SubmissionStatus.SUBMITTED,
  SubmissionStatus.UNDER_REVIEW,
  SubmissionStatus.CHANGES_REQUESTED,
  SubmissionStatus.APPROVED,
  SubmissionStatus.REJECTED,
];

export function summarizeSubmissionStatuses(
  statuses: SubmissionStatus[],
): {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
} {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  for (const status of statuses) {
    if (pendingSubmissionStatuses.includes(status)) pending += 1;
    else if (status === SubmissionStatus.APPROVED) approved += 1;
    else if (status === SubmissionStatus.REJECTED) rejected += 1;
  }
  return {
    total: pending + approved + rejected,
    pending,
    approved,
    rejected,
  };
}

export function matchesSubmissionStatusFilter(
  status: SubmissionStatus,
  filter: string,
): boolean {
  if (!filter || filter === "all") return true;
  if (filter === "pending") return pendingSubmissionStatuses.includes(status);
  return status === filter;
}
