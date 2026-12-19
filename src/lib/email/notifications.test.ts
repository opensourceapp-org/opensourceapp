import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmailOutboxType } from "@/generated/prisma";

const findUniqueMock = vi.fn();
const enqueueMock = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    submission: {
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
    },
  },
}));

vi.mock("@/lib/email/outbox", () => ({
  enqueueAndDeliver: (...args: unknown[]) => enqueueMock(...args),
}));

describe("submission notifications", () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
    enqueueMock.mockReset();
    enqueueMock.mockResolvedValue(undefined);
    process.env.SUPPORT_EMAIL = "support@opensourceapp.org";
  });

  it("emails support after a new submission using the registered submitter", async () => {
    findUniqueMock.mockResolvedValue({
      id: "sub-1",
      name: "Helix",
      description: "Notes",
      repositoryUrl: "https://github.com/example/helix",
      homepageUrl: null,
      applicationId: null,
      reviewedAt: null,
      updatedAt: new Date("2026-12-19T10:00:00.000Z"),
      user: { email: "ada@example.com", name: "Ada" },
      categories: [{ category: { name: "Productivity" } }],
      application: null,
    });
    const { notifyNewSubmission } = await import("./notifications");
    await notifyNewSubmission("sub-1");
    expect(enqueueMock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EmailOutboxType.NEW_SUBMISSION,
        recipient: "support@opensourceapp.org",
        idempotencyKey: "new_submission/sub-1/initial",
      }),
    );
  });

  it("sends approval mail to the registered user email", async () => {
    findUniqueMock.mockResolvedValue({
      id: "sub-1",
      name: "Helix",
      applicationId: "app-1",
      reviewedAt: new Date("2026-12-19T10:00:00.000Z"),
      user: { email: "ada@example.com", name: "Ada" },
      categories: [],
      application: { id: "app-1", slug: "helix", publishedAt: new Date() },
    });
    const { notifyApplicationApproved } = await import("./notifications");
    await notifyApplicationApproved("sub-1");
    expect(enqueueMock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EmailOutboxType.APPLICATION_APPROVED,
        recipient: "ada@example.com",
        idempotencyKey: "application_approved/sub-1",
      }),
    );
  });

  it("does not send a rejection email without a reason", async () => {
    findUniqueMock.mockResolvedValue({
      id: "sub-1",
      name: "Helix",
      applicationId: null,
      user: { email: "ada@example.com", name: "Ada" },
      categories: [],
      application: null,
    });
    const { notifyApplicationRejected } = await import("./notifications");
    await notifyApplicationRejected("sub-1", "   ");
    expect(enqueueMock).not.toHaveBeenCalled();
  });
});
