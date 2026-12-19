import { beforeEach, describe, expect, it, vi } from "vitest";
import { EmailOutboxStatus, EmailOutboxType } from "@/generated/prisma";

const createMock = vi.fn();
const findUniqueMock = vi.fn();
const updateMock = vi.fn();
const updateManyMock = vi.fn();
const findManyMock = vi.fn();
const sendMock = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    emailOutbox: {
      create: (...args: unknown[]) => createMock(...args),
      findUnique: (...args: unknown[]) => findUniqueMock(...args),
      update: (...args: unknown[]) => updateMock(...args),
      updateMany: (...args: unknown[]) => updateManyMock(...args),
      findMany: (...args: unknown[]) => findManyMock(...args),
    },
  },
}));

vi.mock("@/lib/email/resend", () => ({
  sendTransactionalEmail: (...args: unknown[]) => sendMock(...args),
}));

vi.mock("@/generated/prisma", async () => {
  const actual = await vi.importActual<typeof import("@/generated/prisma")>(
    "@/generated/prisma",
  );
  return {
    ...actual,
    Prisma: {
      ...actual.Prisma,
      PrismaClientKnownRequestError: class extends Error {
        code: string;
        constructor(message: string, { code }: { code: string }) {
          super(message);
          this.code = code;
        }
      },
    },
  };
});

const payload = {
  applicationName: "Helix",
  applicationSlug: "helix",
  approvedAt: "19 Dec 2026",
};

describe("email outbox", () => {
  beforeEach(() => {
    createMock.mockReset();
    findUniqueMock.mockReset();
    updateMock.mockReset();
    updateManyMock.mockReset();
    findManyMock.mockReset();
    sendMock.mockReset();
    process.env.APP_URL = "https://opensourceapp.org";
    process.env.SUPPORT_EMAIL = "support@opensourceapp.org";
  });

  it("does not send a duplicate after a row is already sent", async () => {
    findUniqueMock.mockResolvedValue({
      id: "out-1",
      status: EmailOutboxStatus.SENT,
    });
    const { deliverOutboxRow } = await import("./outbox");
    const result = await deliverOutboxRow("out-1");
    expect(result).toEqual({ sent: true, skipped: true });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it("retries a failed send with the same idempotency key", async () => {
    findUniqueMock.mockResolvedValue({
      id: "out-1",
      status: EmailOutboxStatus.FAILED,
      attemptCount: 1,
      type: EmailOutboxType.APPLICATION_APPROVED,
      recipient: "ada@example.com",
      idempotencyKey: "application_approved/sub-1",
      payloadJson: payload,
    });
    updateManyMock.mockResolvedValue({ count: 1 });
    sendMock.mockResolvedValue({ ok: true, id: "msg_123" });
    updateMock.mockResolvedValue({});
    const { deliverOutboxRow } = await import("./outbox");
    const result = await deliverOutboxRow("out-1");
    expect(result.sent).toBe(true);
    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "ada@example.com",
        idempotencyKey: "application_approved/sub-1",
      }),
    );
  });

  it("records provider failure without throwing", async () => {
    findUniqueMock.mockResolvedValue({
      id: "out-1",
      status: EmailOutboxStatus.PENDING,
      attemptCount: 0,
      type: EmailOutboxType.APPLICATION_REJECTED,
      recipient: "ada@example.com",
      idempotencyKey: "application_rejected/sub-1",
      payloadJson: { applicationName: "Helix", reason: "Missing license file." },
    });
    updateManyMock.mockResolvedValue({ count: 1 });
    sendMock.mockResolvedValue({
      ok: false,
      error: "provider unavailable",
      retryable: true,
    });
    updateMock.mockResolvedValue({});
    const { deliverOutboxRow } = await import("./outbox");
    const result = await deliverOutboxRow("out-1");
    expect(result).toEqual({ sent: false, skipped: false });
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: EmailOutboxStatus.FAILED,
          lastError: "provider unavailable",
        }),
      }),
    );
  });

  it("returns the existing row when the idempotency key already exists", async () => {
    const { Prisma } = await import("@/generated/prisma");
    createMock.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("dup", {
        code: "P2002",
        clientVersion: "test",
      }),
    );
    findUniqueMock.mockResolvedValue({ id: "out-existing" });
    const { enqueueEmail } = await import("./outbox");
    const row = await enqueueEmail({
      submissionId: "sub-1",
      type: EmailOutboxType.APPLICATION_APPROVED,
      recipient: "ada@example.com",
      idempotencyKey: "application_approved/sub-1",
      payload,
    });
    expect(row).toEqual({ id: "out-existing", created: false });
  });
});
