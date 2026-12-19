import { describe, expect, it } from "vitest";
import { readEmailEnv } from "./env";

const valid = {
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "OpenSourceApp <no-reply@opensourceapp.org>",
  SUPPORT_EMAIL: "support@opensourceapp.org",
  APP_URL: "https://opensourceapp.org",
};

describe("email env validation", () => {
  it("accepts a complete server-only configuration", () => {
    const result = readEmailEnv(valid);
    expect(result.ok).toBe(true);
  });

  it("rejects a missing API key", () => {
    const result = readEmailEnv({ ...valid, RESEND_API_KEY: "" });
    expect(result.ok).toBe(false);
  });

  it("rejects an invalid APP_URL", () => {
    const result = readEmailEnv({ ...valid, APP_URL: "not-a-url" });
    expect(result.ok).toBe(false);
  });

  it("rejects a missing SUPPORT_EMAIL", () => {
    const result = readEmailEnv({ ...valid, SUPPORT_EMAIL: "" });
    expect(result.ok).toBe(false);
  });
});
