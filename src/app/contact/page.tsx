import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getSupportEmail, getSupportMailto } from "@/lib/support";

export const metadata = {
  title: "Contact",
};

export default function ContactPage() {
  const supportEmail = getSupportEmail();

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Contact" },
        ]}
      />
      <div className="space-y-3">
        <h1 className="font-display text-3xl font-normal tracking-tight">
          Contact support
        </h1>
        <p className="text-muted-foreground">
          Questions about a submission, listing, or account can be sent to our
          support team.
        </p>
      </div>
      <div className="rounded-xl border border-border bg-surface p-6">
        <p className="text-sm text-muted-foreground">Support email</p>
        <a
          href={getSupportMailto("OpenSourceApp support")}
          className="mt-2 inline-flex text-lg font-medium text-primary hover:underline"
        >
          {supportEmail}
        </a>
      </div>
    </div>
  );
}
