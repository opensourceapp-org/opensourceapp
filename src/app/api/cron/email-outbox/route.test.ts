import { beforeEach, describe, expect, it, vi } from "vitest";

const processMock = vi.fn();

vi.mock("@/lib/email/outbox", () => ({
  processDueOutbox: (...args: unknown[]) => processMock(...args),
}));

describe("email outbox cron", () => {
  beforeEach(() => {
    processMock.mockReset();
    process.env.CRON_SECRET = "cron-secret";
  });

  it("rejects requests without the cron secret", async () => {
    const { GET } = await import("./route");
    const res = await GET(new Request("http://localhost/api/cron/email-outbox"));
    expect(res.status).toBe(401);
    expect(processMock).not.toHaveBeenCalled();
  });

  it("retries due outbox rows when authorized", async () => {
    processMock.mockResolvedValue({ processed: 1, sent: 1, failed: 0 });
    const { GET } = await import("./route");
    const res = await GET(
      new Request("http://localhost/api/cron/email-outbox", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );
    expect(res.status).toBe(200);
    expect(processMock).toHaveBeenCalled();
  });
});
