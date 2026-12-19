import { beforeEach, describe, expect, it, vi } from "vitest";
import { SubmissionStatus, UserRole } from "@/generated/prisma";

const requireRoleMock = vi.fn();
const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const userFindMock = vi.fn();
const publishMock = vi.fn();
const auditMock = vi.fn();
const notifyApprovedMock = vi.fn();
const notifyRejectedMock = vi.fn();
const notifyChangesMock = vi.fn();

vi.mock("@/lib/auth/session", () => ({
  requireRole: (...args: unknown[]) => requireRoleMock(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    submission: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
      update: (...args: unknown[]) => updateMock(...args),
    },
    user: {
      findUnique: (...args: unknown[]) => userFindMock(...args),
    },
  },
}));

vi.mock("@/server/applications/publish", () => ({
  publishSubmissionAsApplication: (...args: unknown[]) => publishMock(...args),
}));

vi.mock("@/server/audit", () => ({
  writeAuditLog: (...args: unknown[]) => auditMock(...args),
}));

vi.mock("@/lib/email/notifications", () => ({
  notifyApplicationApproved: (...args: unknown[]) =>
    notifyApprovedMock(...args),
  notifyApplicationRejected: (...args: unknown[]) =>
    notifyRejectedMock(...args),
  notifyChangesRequested: (...args: unknown[]) => notifyChangesMock(...args),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

describe("moderation actions", () => {
  beforeEach(() => {
    requireRoleMock.mockReset();
    findUniqueMock.mockReset();
    updateMock.mockReset();
    userFindMock.mockReset();
    publishMock.mockReset();
    auditMock.mockReset();
    notifyApprovedMock.mockReset();
    notifyRejectedMock.mockReset();
    notifyChangesMock.mockReset();
    requireRoleMock.mockResolvedValue({
      user: { id: "mod-1", role: UserRole.MODERATOR },
    });
    userFindMock.mockResolvedValue({
      email: "ada@example.com",
      name: "Ada",
    });
  });

  it("rejects unauthorized moderation", async () => {
    requireRoleMock.mockRejectedValue(new Error("NEXT_REDIRECT"));
    const { moderateSubmissionAction } = await import("./admin");
    await expect(
      moderateSubmissionAction("sub-1", SubmissionStatus.APPROVED),
    ).rejects.toThrow(/NEXT_REDIRECT/);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("requires a rejection reason", async () => {
    const { moderateSubmissionAction } = await import("./admin");
    const res = await moderateSubmissionAction(
      "sub-1",
      SubmissionStatus.REJECTED,
      "",
    );
    expect(res.error).toMatch(/at least/);
    expect(findUniqueMock).not.toHaveBeenCalled();
    expect(notifyRejectedMock).not.toHaveBeenCalled();
  });

  it("emails the registered submitter only on transition into approved", async () => {
    findUniqueMock.mockResolvedValue({
      id: "sub-1",
      userId: "user-1",
      name: "Helix",
      status: SubmissionStatus.UNDER_REVIEW,
      reviewerNotes: null,
      reviewedAt: null,
    });
    updateMock.mockResolvedValue({});
    publishMock.mockResolvedValue({ id: "app-1", slug: "helix" });
    const { moderateSubmissionAction } = await import("./admin");
    const res = await moderateSubmissionAction(
      "sub-1",
      SubmissionStatus.APPROVED,
    );
    expect(res).toEqual({ ok: true });
    expect(notifyApprovedMock).toHaveBeenCalledWith("sub-1");
  });

  it("does not re-approve or invent a new status", async () => {
    findUniqueMock.mockResolvedValue({
      id: "sub-1",
      userId: "user-1",
      name: "Helix",
      status: SubmissionStatus.APPROVED,
      reviewerNotes: null,
      reviewedAt: new Date(),
    });
    const { moderateSubmissionAction } = await import("./admin");
    const res = await moderateSubmissionAction(
      "sub-1",
      SubmissionStatus.APPROVED,
    );
    expect(res).toEqual({ ok: true });
    expect(updateMock).not.toHaveBeenCalled();
    expect(publishMock).not.toHaveBeenCalled();
  });
});
