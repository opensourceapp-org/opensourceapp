import Link from "next/link";
import { requireAdminUsersPage } from "@/server/actions/admin-users";
import { getAdminUserSummary, listAdminUsers } from "@/lib/admin/users";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/admin/data-table";
import { EmptyState } from "@/components/states/empty-state";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  q?: string;
  session?: string;
}>;

function formatWhen(value: Date | null) {
  if (!value) return "—";
  return value.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminUsersPage();
  const params = await searchParams;
  const sessionFilter =
    params.session === "active" || params.session === "inactive"
      ? params.session
      : "all";

  const [summary, users] = await Promise.all([
    getAdminUserSummary(),
    listAdminUsers({ q: params.q, session: sessionFilter }),
  ]);

  const cards = [
    { label: "Total users", value: summary.totalUsers },
    { label: "Active sessions", value: summary.usersWithActiveSessions },
    { label: "Total submissions", value: summary.totalSubmissions },
    { label: "Pending", value: summary.pending },
    { label: "Approved", value: summary.approved },
    { label: "Rejected", value: summary.rejected },
  ];

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Admin", href: "/admin" },
          { label: "Users" },
        ]}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-tight">
            Users
          </h1>
          <p className="text-muted-foreground">
            Registered accounts, session status, and submission activity. An
            unexpired session is not proof of real-time presence.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin">Back to moderation</Link>
        </Button>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <p className="text-sm text-muted-foreground">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold">{card.value}</p>
          </div>
        ))}
      </section>

      <form
        method="get"
        className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-surface p-4"
      >
        <div className="min-w-[12rem] flex-1 space-y-2">
          <Label htmlFor="q">Search</Label>
          <Input
            id="q"
            name="q"
            placeholder="Name or email"
            defaultValue={params.q ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="session">Session status</Label>
          <select
            id="session"
            name="session"
            defaultValue={sessionFilter}
            className="flex h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <Button type="submit" size="sm">
          Filter
        </Button>
      </form>

      {users.length === 0 ? (
        <EmptyState
          title="No users found"
          description="Try a different name, email, or session filter."
        />
      ) : (
        <DataTable
          getRowKey={(row) => row.id}
          rows={users}
          emptyMessage="No users found."
          columns={[
            {
              key: "name",
              header: "Name",
              cell: (row) => (
                <Link
                  href={`/admin/users/${row.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {row.name?.trim() || "—"}
                </Link>
              ),
            },
            {
              key: "email",
              header: "Email",
              cell: (row) => (
                <span className="font-mono text-xs">{row.email}</span>
              ),
            },
            {
              key: "joined",
              header: "Joined",
              cell: (row) => formatWhen(row.joinedAt),
              className: "whitespace-nowrap",
            },
            {
              key: "activity",
              header: "Last activity",
              cell: (row) => formatWhen(row.lastActivityAt),
              className: "whitespace-nowrap",
            },
            {
              key: "session",
              header: "Session status",
              cell: (row) => (
                <Badge
                  variant={row.sessionStatus === "Active" ? "default" : "outline"}
                >
                  {row.sessionStatus}
                </Badge>
              ),
            },
            {
              key: "total",
              header: "Total apps",
              cell: (row) => row.totalApps,
            },
            {
              key: "approved",
              header: "Approved",
              cell: (row) => row.approved,
            },
            {
              key: "pending",
              header: "Pending",
              cell: (row) => row.pending,
            },
            {
              key: "rejected",
              header: "Rejected",
              cell: (row) => row.rejected,
            },
          ]}
        />
      )}
    </div>
  );
}
