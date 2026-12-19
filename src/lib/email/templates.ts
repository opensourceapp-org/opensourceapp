import { appUrl } from "@/lib/app-url";
import { getSupportEmail } from "@/lib/support";

export type EmailTemplate = {
  subject: string;
  html: string;
  text: string;
};

export type NewSubmissionPayload = {
  applicationName: string;
  description: string;
  repositoryUrl: string;
  homepageUrl: string | null;
  categoryNames: string[];
  submitterName: string | null;
  submitterEmail: string;
  submittedAt: string;
  reviewPath: string;
};

export type ApprovedPayload = {
  applicationName: string;
  applicationSlug: string;
  approvedAt: string;
};

export type RejectedPayload = {
  applicationName: string;
  reason: string;
};

export type ChangesRequestedPayload = {
  applicationName: string;
  requestedChanges: string;
  updatePath: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(params: {
  title: string;
  bodyHtml: string;
  bodyText: string;
}): EmailTemplate {
  const support = getSupportEmail();
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background:#ffffff;color:#0f172a;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#ffffff;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
          <tr>
            <td style="padding:20px 24px;border-bottom:4px solid #2563eb;">
              <p style="margin:0;font-size:18px;font-weight:700;color:#1e3a8a;">OpenSourceApp</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-size:15px;line-height:1.6;color:#0f172a;">
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;border-top:1px solid #e2e8f0;font-size:13px;line-height:1.5;color:#475569;">
              Need help? Contact <a href="mailto:${escapeHtml(support)}" style="color:#2563eb;">${escapeHtml(support)}</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${params.bodyText}

Need help? Contact ${support}.`;

  return { subject: params.title, html, text };
}

function button(href: string, label: string): string {
  return `<p style="margin:24px 0 8px;"><a href="${escapeHtml(href)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600;">${escapeHtml(label)}</a></p>`;
}

export function newSubmissionEmail(
  payload: NewSubmissionPayload,
): EmailTemplate {
  const reviewUrl = appUrl(payload.reviewPath);
  const subject = `New Application Submission – ${payload.applicationName}`;
  const categories = payload.categoryNames.join(", ") || "—";
  const homepage = payload.homepageUrl || "—";
  const submitter = payload.submitterName
    ? `${payload.submitterName} (${payload.submitterEmail})`
    : payload.submitterEmail;

  return {
    ...layout({
      title: subject,
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:22px;color:#1e3a8a;">New application submission</h1>
        <p style="margin:0 0 16px;">A new application is waiting for review.</p>
        <p style="margin:0 0 8px;"><strong>Name:</strong> ${escapeHtml(payload.applicationName)}</p>
        <p style="margin:0 0 8px;"><strong>Description:</strong> ${escapeHtml(payload.description)}</p>
        <p style="margin:0 0 8px;"><strong>Repository:</strong> <a href="${escapeHtml(payload.repositoryUrl)}" style="color:#2563eb;">${escapeHtml(payload.repositoryUrl)}</a></p>
        <p style="margin:0 0 8px;"><strong>Website:</strong> ${escapeHtml(homepage)}</p>
        <p style="margin:0 0 8px;"><strong>Category:</strong> ${escapeHtml(categories)}</p>
        <p style="margin:0 0 8px;"><strong>Submitter:</strong> ${escapeHtml(submitter)}</p>
        <p style="margin:0 0 8px;"><strong>Submitted:</strong> ${escapeHtml(payload.submittedAt)}</p>
        ${button(reviewUrl, "Review Application")}
      `,
      bodyText: [
        "New application submission",
        "",
        `Name: ${payload.applicationName}`,
        `Description: ${payload.description}`,
        `Repository: ${payload.repositoryUrl}`,
        `Website: ${homepage}`,
        `Category: ${categories}`,
        `Submitter: ${submitter}`,
        `Submitted: ${payload.submittedAt}`,
        "",
        `Review Application: ${reviewUrl}`,
      ].join("\n"),
    }),
    subject,
  };
}

export function approvedEmail(payload: ApprovedPayload): EmailTemplate {
  const listingUrl = appUrl(`/apps/${payload.applicationSlug}`);
  const subject = `Congratulations! Your Application Has Been Approved – ${payload.applicationName}`;
  return {
    ...layout({
      title: subject,
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:22px;color:#1e3a8a;">Your application was approved</h1>
        <p style="margin:0 0 16px;"><strong>${escapeHtml(payload.applicationName)}</strong> is now listed on OpenSourceApp.</p>
        <p style="margin:0 0 8px;"><strong>Approved on:</strong> ${escapeHtml(payload.approvedAt)}</p>
        <p style="margin:0 0 8px;"><strong>Published listing:</strong> <a href="${escapeHtml(listingUrl)}" style="color:#2563eb;">${escapeHtml(listingUrl)}</a></p>
        ${button(listingUrl, "View your application")}
      `,
      bodyText: [
        `Congratulations! ${payload.applicationName} was approved.`,
        `Approved on: ${payload.approvedAt}`,
        `Published listing: ${listingUrl}`,
      ].join("\n"),
    }),
    subject,
  };
}

export function rejectedEmail(payload: RejectedPayload): EmailTemplate {
  const support = getSupportEmail();
  const subject = `Update Regarding Your Application – ${payload.applicationName}`;
  return {
    ...layout({
      title: subject,
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:22px;color:#1e3a8a;">Update on your application</h1>
        <p style="margin:0 0 16px;">We reviewed <strong>${escapeHtml(payload.applicationName)}</strong> and could not approve it at this time.</p>
        <p style="margin:0 0 8px;"><strong>Reason:</strong></p>
        <p style="margin:0 0 16px;white-space:pre-wrap;">${escapeHtml(payload.reason)}</p>
        <p style="margin:0;">If you have questions, contact <a href="mailto:${escapeHtml(support)}" style="color:#2563eb;">${escapeHtml(support)}</a>.</p>
      `,
      bodyText: [
        `Update regarding ${payload.applicationName}.`,
        "",
        "Reason:",
        payload.reason,
        "",
        `Support: ${support}`,
      ].join("\n"),
    }),
    subject,
  };
}

export function changesRequestedEmail(
  payload: ChangesRequestedPayload,
): EmailTemplate {
  const updateUrl = appUrl(payload.updatePath);
  const subject = `Changes Requested for Your Application – ${payload.applicationName}`;
  return {
    ...layout({
      title: subject,
      bodyHtml: `
        <h1 style="margin:0 0 12px;font-size:22px;color:#1e3a8a;">Changes requested</h1>
        <p style="margin:0 0 16px;">Please update <strong>${escapeHtml(payload.applicationName)}</strong> and resubmit it for review.</p>
        <p style="margin:0 0 8px;"><strong>Requested changes:</strong></p>
        <p style="margin:0 0 16px;white-space:pre-wrap;">${escapeHtml(payload.requestedChanges)}</p>
        ${button(updateUrl, "Update application")}
      `,
      bodyText: [
        `Changes requested for ${payload.applicationName}.`,
        "",
        payload.requestedChanges,
        "",
        `Update application: ${updateUrl}`,
      ].join("\n"),
    }),
    subject,
  };
}
