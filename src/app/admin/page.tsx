import Link from "next/link";
import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/auth/rbac";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { UserRole, SubmissionStatus, ApplicationClaimStatus } from "@/generated/prisma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminSubmissionRow } from "@/components/admin-submission-row";
import { DataTable } from "@/components/admin/data-table";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/states/empty-state";
import {
  auditStatusDetail,
  parseAuditMetadata,
} from "@/lib/admin/audit-display";
import { pendingSubmissionStatuses } from "@/lib/admin/submission-stats";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  q?: string;
  status?: string;
}>;

const queueStatusOptions = [
  "all",
  "pending",
  SubmissionStatus.SUBMITTED,
  SubmissionStatus.UNDER_REVIEW,
  SubmissionStatus.CHANGES_REQUESTED,
  SubmissionStatus.APPROVED,
  SubmissionStatus.REJECTED,
] as const;

export default async function AdminPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireRole(UserRole.MODERATOR, "/admin");
  const session = await auth();
  const showAdminTools = isAdmin(
    (session?.user?.role as UserRole) ?? UserRole.USER,
  );
  const params = await searchParams;
  const statusFilter = queueStatusOptions.includes(
    params.status as (typeof queueStatusOptions)[number],
  )
    ? (params.status as (typeof queueStatusOptions)[number])
    : "pending";
  const q = params.q?.trim();

  const statusWhere =
    statusFilter === "all"
      ? {
          in: [
            ...pendingSubmissionStatuses,
            SubmissionStatus.APPROVED,
            SubmissionStatus.REJECTED,
          ],
        }
      : statusFilter === "pending"
        ? { in: pendingSubmissionStatuses }
        : statusFilter;

  const [queue, licenses, pendingClaimsCount] = await Promise.all([
    prisma.submission.findMany({
      where: {
        status: statusWhere,
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { repositoryUrl: { contains: q, mode: "insensitive" } },
                { user: { email: { contains: q, mode: "insensitive" } } },
                { user: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "asc" },
      omit: { internalNotes: true },
      include: {
        user: { select: { id: true, email: true, name: true } },
        categories: { include: { category: { select: { name: true } } } },
        repositoryVerification: {
          select: { logoSvgSanitized: true, verifiedAt: true },
        },
      },
    }),
    prisma.license.findMany({
      select: { slug: true, name: true, spdxId: true },
      orderBy: { name: "asc" },
    }),
    prisma.applicationClaim.count({
      where: { status: ApplicationClaimStatus.PENDING },
    }),
  ]);

  const recentAudit = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
    include: { actor: { select: { email: true, name: true } } },
  });

  const submissionIds = recentAudit
    .filter((log) => log.entityType === "Submission")
    .map((log) => log.entityId);

  const submissions =
    submissionIds.length > 0
      ? await prisma.submission.findMany({
          where: { id: { in: submissionIds } },
          select: {
            id: true,
            name: true,
            user: { select: { email: true, name: true } },
          },
        })
      : [];

  const submissionById = new Map(submissions.map((s) => [s.id, s]));

  type AuditRow = (typeof recentAudit)[number] & {
    submissionName: string | null;
    submitterEmail: string | null;
    submitterName: string | null;
  };

  const auditRows: AuditRow[] = recentAudit.map((log) => {
    const meta = parseAuditMetadata(log.metadata);
    const sub =
      log.entityType === "Submission"
        ? submissionById.get(log.entityId)
        : undefined;
    return {
      ...log,
      submissionName: meta.submissionName ?? sub?.name ?? null,
      submitterEmail: meta.submitterEmail ?? sub?.user.email ?? null,
      submitterName: meta.submitterName ?? sub?.user.name ?? null,
    };
  });

  return (
    <div className="space-y-10">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Admin" },
        ]}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-tight">
            Moderation
          </h1>
          <p className="text-muted-foreground">
            Review application requests, verification, and approval separately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/claims">
              Maintainer claims ({pendingClaimsCount})
            </Link>
          </Button>
          {showAdminTools && (
            <>
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/users">Manage users</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/admin/applications">Manage applications</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/admin/bulk-import">Bulk import apps</Link>
              </Button>
            </>
          )}
        </div>
      </div>

      <form
        method="get"
        className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface p-4"
      >
        <div className="min-w-[12rem] flex-1 space-y-2">
          <Label htmlFor="q">Search</Label>
          <Input
            id="q"
            name="q"
            placeholder="App, repository, or submitter"
            defaultValue={params.q ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <select
            id="status"
            name="status"
            defaultValue={statusFilter}
            className="flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="pending">Pending</option>
            <option value="all">All reviewed</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="UNDER_REVIEW">Under review</option>
            <option value="CHANGES_REQUESTED">Changes requested</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
        <Button type="submit" size="sm">
          Filter
        </Button>
      </form>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">
          Application requests ({queue.length})
        </h2>
        {queue.length === 0 ? (
          <EmptyState
            title="No matching requests"
            description="The queue is empty for this filter."
          />
        ) : (
          <ul className="space-y-3">
            {queue.map((s) => (
              <AdminSubmissionRow
                key={s.id}
                submission={s}
                licenses={licenses}
                showSubmitterProfileLink={showAdminTools}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Recent audit log</h2>
        <DataTable
          getRowKey={(row) => row.id}
          rows={auditRows}
          emptyMessage="No audit entries yet."
          columns={[
            {
              key: "action",
              header: "Action",
              cell: (log) => (
                <span className="font-medium">{log.action}</span>
              ),
            },
            {
              key: "submission",
              header: "Submission",
              cell: (log) =>
                log.submissionName ?? (
                  <span className="font-mono text-xs text-muted-foreground">
                    {log.entityType}:{log.entityId.slice(0, 8)}…
                  </span>
                ),
            },
            {
              key: "submitter",
              header: "Requestor",
              cell: (log) => {
                if (!log.submitterEmail) {
                  return <span className="text-muted-foreground">—</span>;
                }
                return (
                  <div className="min-w-[10rem]">
                    {log.submitterName && (
                      <p className="text-sm">{log.submitterName}</p>
                    )}
                    <p className="font-mono text-xs text-muted-foreground">
                      {log.submitterEmail}
                    </p>
                  </div>
                );
              },
            },
            {
              key: "detail",
              header: "Detail",
              cell: (log) => {
                const status = auditStatusDetail(log.metadata);
                const snippet = parseAuditMetadata(log.metadata).messageSnippet;
                return (
                  <div className="max-w-xs text-sm text-muted-foreground">
                    {status && <p>{status}</p>}
                    {snippet && (
                      <p className="mt-1 line-clamp-2 italic">
                        &ldquo;{snippet}&rdquo;
                      </p>
                    )}
                    {!status && !snippet && "—"}
                  </div>
                );
              },
            },
            {
              key: "actor",
              header: "Moderator",
              cell: (log) => log.actor?.email ?? "system",
            },
            {
              key: "when",
              header: "When",
              cell: (log) =>
                log.createdAt.toLocaleString(undefined, {
                  dateStyle: "short",
                  timeStyle: "short",
                }),
              className: "whitespace-nowrap",
            },
          ]}
        />
      </section>
    </div>
  );
}
