import { beforeEach, describe, expect, it, vi } from "vitest";
import { SubmissionStatus } from "@/generated/prisma";

const authMock = vi.fn();
const findFirstMock = vi.fn();
const updateMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    submission: {
      findFirst: (...args: unknown[]) => findFirstMock(...args),
      update: (...args: unknown[]) => updateMock(...args),
    },
  },
}));

vi.mock("@/lib/email/notifications", () => ({
  notifyNewSubmission: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/applications/repo-metadata", () => ({
  fetchRepositoryMetadata: vi.fn().mockResolvedValue(null),
}));

describe("submitters cannot change approval status", () => {
  beforeEach(() => {
    authMock.mockReset();
    findFirstMock.mockReset();
    updateMock.mockReset();
    authMock.mockResolvedValue({ user: { id: "user-1" } });
  });

  it("rejects edits to an approved submission", async () => {
    findFirstMock.mockResolvedValue({
      id: "sub-1",
      userId: "user-1",
      status: SubmissionStatus.APPROVED,
    });
    const { saveSubmissionAction } = await import("./submissions");
    const res = await saveSubmissionAction(
      {
        name: "Helix",
        description: "A long enough description for validation rules here.",
        repositoryUrl: "https://github.com/example/helix",
        categoryIds: ["cat-1"],
        submit: false,
      },
      "sub-1",
    );
    expect(res).toEqual({
      error: "Submission cannot be edited in current status",
    });
    expect(updateMock).not.toHaveBeenCalled();
  });
});
