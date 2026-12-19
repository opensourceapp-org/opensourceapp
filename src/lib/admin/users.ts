import { prisma } from "@/lib/db";
import { sessionStatusLabel } from "@/lib/auth/session-status";
import {
  countedSubmissionStatuses,
  summarizeSubmissionStatuses,
} from "@/lib/admin/submission-stats";
import { SubmissionStatus, type UserRole } from "@/generated/prisma";

export type AdminUserListFilters = {
  q?: string;
  session?: "all" | "active" | "inactive";
};

export async function getAdminUserSummary() {
  const now = new Date();
  const [totalUsers, activeSessions, submissions] = await Promise.all([
    prisma.user.count(),
    prisma.session.findMany({
      where: { expires: { gt: now } },
      distinct: ["userId"],
      select: { userId: true },
    }),
    prisma.submission.findMany({
      where: { status: { in: countedSubmissionStatuses } },
      select: { status: true },
    }),
  ]);

  const counts = summarizeSubmissionStatuses(
    submissions.map((row) => row.status),
  );

  return {
    totalUsers,
    usersWithActiveSessions: activeSessions.length,
    totalSubmissions: counts.total,
    pending: counts.pending,
    approved: counts.approved,
    rejected: counts.rejected,
  };
}

export async function listAdminUsers(filters: AdminUserListFilters) {
  const now = new Date();
  const q = filters.q?.trim();
  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      lastActivityAt: true,
      sessions: {
        where: { expires: { gt: now } },
        select: { id: true, expires: true },
      },
      submissions: {
        where: { status: { in: countedSubmissionStatuses } },
        select: { status: true },
      },
    },
  });

  const rows = users.map((user) => {
    const counts = summarizeSubmissionStatuses(
      user.submissions.map((row) => row.status),
    );
    const sessionStatus = sessionStatusLabel(user.sessions, now);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
      joinedAt: user.createdAt,
      lastActivityAt: user.lastActivityAt,
      sessionStatus,
      totalApps: counts.total,
      approved: counts.approved,
      pending: counts.pending,
      rejected: counts.rejected,
    };
  });

  if (filters.session === "active") {
    return rows.filter((row) => row.sessionStatus === "Active");
  }
  if (filters.session === "inactive") {
    return rows.filter((row) => row.sessionStatus === "Inactive");
  }
  return rows;
}

export async function getAdminUserDetail(userId: string) {
  const now = new Date();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      lastActivityAt: true,
      accounts: { select: { provider: true } },
      sessions: {
        select: { id: true, expires: true },
        orderBy: { expires: "desc" },
      },
      submissions: {
        where: { status: { not: SubmissionStatus.DELETED } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          reviewedAt: true,
          application: { select: { slug: true } },
          repositoryVerification: {
            select: { verifiedAt: true, lastCheckedAt: true, createdAt: true },
          },
        },
      },
      applicationClaims: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          verifiedAt: true,
          reviewedAt: true,
          application: { select: { name: true, slug: true } },
        },
      },
    },
  });

  if (!user) return null;

  const unexpired = user.sessions.filter((session) => session.expires > now);
  return {
    ...user,
    sessionStatus: sessionStatusLabel(unexpired, now),
    activeSessionCount: unexpired.length,
  };
}
