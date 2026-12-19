import { describe, expect, it } from "vitest";
import { isSessionActive, sessionStatusLabel } from "./session-status";

describe("active session identification", () => {
  const now = new Date("2026-12-19T12:00:00.000Z");

  it("treats a future expiry as active", () => {
    expect(isSessionActive(new Date("2026-12-19T13:00:00.000Z"), now)).toBe(
      true,
    );
  });

  it("treats an expired session as inactive", () => {
    expect(isSessionActive(new Date("2026-12-19T11:59:59.000Z"), now)).toBe(
      false,
    );
  });

  it("marks a user active when any session is unexpired", () => {
    expect(
      sessionStatusLabel(
        [
          { expires: new Date("2026-12-18T12:00:00.000Z") },
          { expires: new Date("2026-12-20T12:00:00.000Z") },
        ],
        now,
      ),
    ).toBe("Active");
  });

  it("marks a user inactive when every session is expired", () => {
    expect(
      sessionStatusLabel(
        [{ expires: new Date("2026-12-18T12:00:00.000Z") }],
        now,
      ),
    ).toBe("Inactive");
  });
});
