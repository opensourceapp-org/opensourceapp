import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/auth/rbac";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { UserRole } from "@/generated/prisma";
import { AdminSubmissionRow } from "@/components/admin-submission-row";
import { InternalNotesForm } from "@/components/admin/internal-notes-form";
import { DataTable } from "@/components/admin/data-table";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  auditStatusDetail,
  parseAuditMetadata,
} from "@/lib/admin/audit-display";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export default async function AdminSubmissionDetailPage({
  params,
}: {
  params: Params;
}) {
  await requireRole(UserRole.MODERATOR, "/admin");
  const session = await auth();
  const admin = isAdmin((session?.user?.role as UserRole) ?? UserRole.USER);
  const { id } = await params;

  const [submission, licenses, history] = await Promise.all([
    prisma.submission.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, name: true } },
        categories: { include: { category: { select: { name: true } } } },
        repositoryVerification: {
          select: {
            logoSvgSanitized: true,
            verifiedAt: true,
            lastCheckedAt: true,
            createdAt: true,
          },
        },
        application: { select: { id: true, slug: true, publishedAt: true } },
      },
    }),
    prisma.license.findMany({
      select: { slug: true, name: true, spdxId: true },
      orderBy: { name: "asc" },
    }),
    prisma.auditLog.findMany({
      where: { entityType: "Submission", entityId: id },
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { email: true, name: true } } },
    }),
  ]);

  if (!submission) notFound();

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Admin", href: "/admin" },
          { label: submission.name },
        ]}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-normal tracking-tight">
            {submission.name}
          </h1>
          <p className="text-muted-foreground">
            Approval status and repository verification are tracked separately.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin">Back to moderation</Link>
        </Button>
      </div>

      <ul>
        <AdminSubmissionRow
          submission={{
            id: submission.id,
            name: submission.name,
            tagline: submission.tagline,
            description: submission.description,
            status: submission.status,
            homepageUrl: submission.homepageUrl,
            repositoryUrl: submission.repositoryUrl,
            repositoryHost: submission.repositoryHost,
            stars: submission.stars,
            forks: submission.forks,
            primaryLanguage: submission.primaryLanguage,
            repoMetadataJson: submission.repoMetadataJson,
            createdAt: submission.createdAt,
            repositoryVerification: submission.repositoryVerification,
            categories: submission.categories,
            user: submission.user,
          }}
          licenses={licenses}
          showSubmitterProfileLink={admin}
        />
      </ul>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-medium">Submitter</h2>
          <p className="text-sm">
            {submission.user.name?.trim() || "—"}
            <span className="mt-1 block font-mono text-xs text-muted-foreground">
              {submission.user.email}
            </span>
          </p>
          {admin && (
            <Link
              href={`/admin/users/${submission.user.id}`}
              className="text-sm font-medium text-primary hover:underline"
            >
              Open submitter profile
            </Link>
          )}
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-medium">Verification</h2>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">Approval: {submission.status}</Badge>
            <Badge variant="outline">
              {submission.repositoryVerification?.verifiedAt
                ? "Ownership verified"
                : "Ownership unverified"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Verified at:{" "}
            {submission.repositoryVerification?.verifiedAt
              ? submission.repositoryVerification.verifiedAt.toLocaleString()
              : "—"}
          </p>
          {submission.application?.slug && (
            <Link
              href={`/apps/${submission.application.slug}`}
              className="text-sm font-medium text-primary hover:underline"
            >
              View published listing
            </Link>
          )}
        </div>
      </section>

      {submission.reviewerNotes && (
        <section className="space-y-2 rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-medium">Message to submitter</h2>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">
            {submission.reviewerNotes}
          </p>
        </section>
      )}

      <section className="rounded-xl border border-border bg-surface p-6">
        <InternalNotesForm
          submissionId={submission.id}
          initialNotes={submission.internalNotes}
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Moderation history</h2>
        <DataTable
          getRowKey={(row) => row.id}
          rows={history}
          emptyMessage="No moderation history yet."
          columns={[
            {
              key: "action",
              header: "Action",
              cell: (row) => row.action,
            },
            {
              key: "detail",
              header: "Detail",
              cell: (row) => auditStatusDetail(row.metadata) ?? "—",
            },
            {
              key: "actor",
              header: "Moderator",
              cell: (row) => row.actor?.email ?? "system",
            },
            {
              key: "when",
              header: "When",
              cell: (row) =>
                row.createdAt.toLocaleString(undefined, {
                  dateStyle: "short",
                  timeStyle: "short",
                }),
            },
          ]}
        />
        {history.some((row) => parseAuditMetadata(row.metadata).messageSnippet) && (
          <p className="text-xs text-muted-foreground">
            Audit snippets may include a short excerpt of submitter-facing
            feedback. Internal notes are stored separately and are not listed
            here.
          </p>
        )}
      </section>
    </div>
  );
}
