"use server";

import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/auth/rbac";
import { requireRole } from "@/lib/auth/session";
import {
  getAdminUserDetail,
  getAdminUserSummary,
  listAdminUsers,
  type AdminUserListFilters,
} from "@/lib/admin/users";
import { UserRole } from "@/generated/prisma";

function unauthorized() {
  return { error: "Admin access required" as const };
}

export async function requireAdminUsersSession() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: unauthorized().error, session: null };
  }
  const role = (session.user.role as UserRole) ?? UserRole.USER;
  if (!isAdmin(role)) {
    return { error: unauthorized().error, session: null };
  }
  return { session, error: null };
}

export async function requireAdminUsersPage() {
  return requireRole(UserRole.ADMIN, "/admin/users");
}

export async function getAdminUserSummaryAction() {
  const gate = await requireAdminUsersSession();
  if (gate.error || !gate.session) return unauthorized();
  return { data: await getAdminUserSummary() };
}

export async function listAdminUsersAction(filters: AdminUserListFilters) {
  const gate = await requireAdminUsersSession();
  if (gate.error || !gate.session) return unauthorized();
  return { data: await listAdminUsers(filters) };
}

export async function getAdminUserDetailAction(userId: string) {
  const gate = await requireAdminUsersSession();
  if (gate.error || !gate.session) return unauthorized();
  const user = await getAdminUserDetail(userId);
  if (!user) return { error: "Not found" as const };
  return { data: user };
}
