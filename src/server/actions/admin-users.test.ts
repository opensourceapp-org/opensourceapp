import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole } from "@/generated/prisma";

vi.mock("@/lib/db", () => ({
  prisma: {},
}));

const authMock = vi.fn();
const summaryMock = vi.fn();
const listMock = vi.fn();
const detailMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/admin/users", () => ({
  getAdminUserSummary: (...args: unknown[]) => summaryMock(...args),
  listAdminUsers: (...args: unknown[]) => listMock(...args),
  getAdminUserDetail: (...args: unknown[]) => detailMock(...args),
}));

describe("admin user management auth", () => {
  beforeEach(() => {
    authMock.mockReset();
    summaryMock.mockReset();
    listMock.mockReset();
    detailMock.mockReset();
  });

  it("rejects user summary for moderators", async () => {
    authMock.mockResolvedValue({
      user: { id: "u1", role: UserRole.MODERATOR },
    });
    const { getAdminUserSummaryAction } = await import("./admin-users");
    const res = await getAdminUserSummaryAction();
    expect(res).toEqual({ error: "Admin access required" });
    expect(summaryMock).not.toHaveBeenCalled();
  });

  it("rejects user list when unauthenticated", async () => {
    authMock.mockResolvedValue(null);
    const { listAdminUsersAction } = await import("./admin-users");
    const res = await listAdminUsersAction({});
    expect(res).toEqual({ error: "Admin access required" });
    expect(listMock).not.toHaveBeenCalled();
  });

  it("returns users for admins", async () => {
    authMock.mockResolvedValue({
      user: { id: "admin-1", role: UserRole.ADMIN },
    });
    listMock.mockResolvedValue([{ id: "user-1", email: "ada@example.com" }]);
    const { listAdminUsersAction } = await import("./admin-users");
    const res = await listAdminUsersAction({ q: "ada" });
    expect(res).toEqual({
      data: [{ id: "user-1", email: "ada@example.com" }],
    });
    expect(listMock).toHaveBeenCalledWith({ q: "ada" });
  });
});
