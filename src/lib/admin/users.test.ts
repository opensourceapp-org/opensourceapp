import { describe, expect, it } from "vitest";
import { SubmissionStatus } from "@/generated/prisma";
import { summarizeSubmissionStatuses } from "./submission-stats";

describe("user-to-app relationships", () => {
  it("rolls a user's submissions into approved, pending, and rejected counts", () => {
    const submissions = [
      { userId: "u1", status: SubmissionStatus.APPROVED },
      { userId: "u1", status: SubmissionStatus.SUBMITTED },
      { userId: "u1", status: SubmissionStatus.REJECTED },
      { userId: "u2", status: SubmissionStatus.APPROVED },
    ];
    const forUser = submissions
      .filter((row) => row.userId === "u1")
      .map((row) => row.status);
    expect(summarizeSubmissionStatuses(forUser)).toEqual({
      total: 3,
      pending: 1,
      approved: 1,
      rejected: 1,
    });
  });
});
