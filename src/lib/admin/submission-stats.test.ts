import { describe, expect, it } from "vitest";
import { SubmissionStatus } from "@/generated/prisma";
import {
  matchesSubmissionStatusFilter,
  summarizeSubmissionStatuses,
} from "./submission-stats";

describe("submission status summaries and filters", () => {
  it("counts pending, approved, and rejected without drafts", () => {
    expect(
      summarizeSubmissionStatuses([
        SubmissionStatus.DRAFT,
        SubmissionStatus.SUBMITTED,
        SubmissionStatus.UNDER_REVIEW,
        SubmissionStatus.CHANGES_REQUESTED,
        SubmissionStatus.APPROVED,
        SubmissionStatus.REJECTED,
        SubmissionStatus.DELETED,
      ]),
    ).toEqual({ total: 5, pending: 3, approved: 1, rejected: 1 });
  });

  it("filters pending as submitted, under review, and changes requested", () => {
    expect(
      matchesSubmissionStatusFilter(SubmissionStatus.SUBMITTED, "pending"),
    ).toBe(true);
    expect(
      matchesSubmissionStatusFilter(SubmissionStatus.APPROVED, "pending"),
    ).toBe(false);
    expect(
      matchesSubmissionStatusFilter(SubmissionStatus.REJECTED, "REJECTED"),
    ).toBe(true);
  });
});
