import { afterEach, describe, expect, it, vi } from "vitest";
import { resetResendClientForTests, sendTransactionalEmail } from "./resend";

const validEnv = {
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "OpenSourceApp <no-reply@opensourceapp.org>",
  SUPPORT_EMAIL: "support@opensourceapp.org",
  APP_URL: "https://opensourceapp.org",
};

describe("resend service", () => {
  afterEach(() => {
    resetResendClientForTests();
  });

  it("fails closed when env is missing", async () => {
    const result = await sendTransactionalEmail(
      {
        to: "ada@example.com",
        subject: "Hi",
        html: "<p>Hi</p>",
        text: "Hi",
        idempotencyKey: "k1",
      },
      { env: {} },
    );
    expect(result.ok).toBe(false);
  });

  it("sends with reply-to support and an idempotency key", async () => {
    const send = vi.fn().mockResolvedValue({ data: { id: "msg_1" }, error: null });
    const result = await sendTransactionalEmail(
      {
        to: "ada@example.com",
        subject: "Hi",
        html: "<p>Hi</p>",
        text: "Hi",
        idempotencyKey: "application_approved/sub-1",
      },
      {
        env: validEnv,
        client: { emails: { send } },
      },
    );
    expect(result).toEqual({ ok: true, id: "msg_1" });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        replyTo: "support@opensourceapp.org",
        from: validEnv.EMAIL_FROM,
      }),
      { idempotencyKey: "application_approved/sub-1" },
    );
  });
});
