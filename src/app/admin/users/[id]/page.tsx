import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminUsersPage } from "@/server/actions/admin-users";
import { getAdminUserDetail } from "@/lib/admin/users";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import { SubmissionStatusBadge } from "@/components/submission-status-badge";
import { DataTable } from "@/components/admin/data-table";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

function formatWhen(value: Date | null | undefined) {
  if (!value) return "—";
  return value.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function AdminUserDetailPage({
  params,
}: {
  params: Params;
}) {
  await requireAdminUsersPage();
  const { id } = await params;
  const user = await getAdminUserDetail(id);
  if (!user) notFound();

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Admin", href: "/admin" },
          { label: "Users", href: "/admin/users" },
          { label: user.name?.trim() || user.email },
        ]}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex gap-4">
          <UserAvatar
            name={user.name}
            email={user.email}
            image={user.image}
            size="md"
          />
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-normal tracking-tight">
              {user.name?.trim() || "Unnamed user"}
            </h1>
            <p className="font-mono text-sm text-muted-foreground">{user.email}</p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{user.role}</Badge>
              <Badge
                variant={user.sessionStatus === "Active" ? "default" : "outline"}
              >
                {user.sessionStatus} session
              </Badge>
            </div>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/users">Back to users</Link>
        </Button>
      </div>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-medium">Profile</h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Email verified</dt>
              <dd>{formatWhen(user.emailVerified)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last activity</dt>
              <dd>{formatWhen(user.lastActivityAt)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Active sessions</dt>
              <dd>{user.activeSessionCount}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Sign-in providers</dt>
              <dd>
                {user.accounts.map((account) => account.provider).join(", ") ||
                  "—"}
              </dd>
            </div>
          </dl>
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-medium">Registration</h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Joined</dt>
              <dd>{formatWhen(user.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Profile updated</dt>
              <dd>{formatWhen(user.updatedAt)}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Submitted apps</h2>
        <DataTable
          getRowKey={(row) => row.id}
          rows={user.submissions}
          emptyMessage="This user has not submitted any apps."
          columns={[
            {
              key: "name",
              header: "App",
              cell: (row) => (
                <Link
                  href={`/admin/submissions/${row.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {row.name}
                </Link>
              ),
            },
            {
              key: "status",
              header: "Status",
              cell: (row) => <SubmissionStatusBadge status={row.status} />,
            },
            {
              key: "submitted",
              header: "Submitted",
              cell: (row) => formatWhen(row.createdAt),
            },
            {
              key: "verification",
              header: "Verification",
              cell: (row) =>
                row.repositoryVerification?.verifiedAt
                  ? `Verified ${formatWhen(row.repositoryVerification.verifiedAt)}`
                  : "Unverified",
            },
          ]}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Verification history</h2>
        <DataTable
          getRowKey={(row) => row.id}
          rows={[
            ...user.submissions
              .filter((row) => row.repositoryVerification)
              .map((row) => ({
                id: `repo-${row.id}`,
                kind: "Repository ownership",
                subject: row.name,
                status: row.repositoryVerification?.verifiedAt
                  ? "Verified"
                  : "Pending",
                when:
                  row.repositoryVerification?.verifiedAt ??
                  row.repositoryVerification?.createdAt ??
                  null,
              })),
            ...user.applicationClaims.map((claim) => ({
              id: `claim-${claim.id}`,
              kind: "Maintainer claim",
              subject: claim.application.name,
              status: claim.status,
              when: claim.verifiedAt ?? claim.reviewedAt ?? claim.createdAt,
            })),
          ]}
          emptyMessage="No verification history yet."
          columns={[
            { key: "kind", header: "Type", cell: (row) => row.kind },
            { key: "subject", header: "App", cell: (row) => row.subject },
            { key: "status", header: "Status", cell: (row) => row.status },
            {
              key: "when",
              header: "When",
              cell: (row) => formatWhen(row.when),
            },
          ]}
        />
      </section>
    </div>
  );
}
