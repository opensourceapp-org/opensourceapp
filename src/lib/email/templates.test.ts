import { afterEach, describe, expect, it } from "vitest";
import {
  approvedEmail,
  changesRequestedEmail,
  newSubmissionEmail,
  rejectedEmail,
} from "./templates";

const original = { ...process.env };

afterEach(() => {
  process.env.APP_URL = original.APP_URL;
  process.env.SUPPORT_EMAIL = original.SUPPORT_EMAIL;
});

describe("email templates", () => {
  it("builds the new submission email with APP_URL review link", () => {
    process.env.APP_URL = "https://opensourceapp.org";
    process.env.SUPPORT_EMAIL = "support@opensourceapp.org";
    const email = newSubmissionEmail({
      applicationName: "Helix Notes",
      description: "A notes app",
      repositoryUrl: "https://github.com/example/helix",
      homepageUrl: "https://helix.example",
      categoryNames: ["Productivity"],
      submitterName: "Ada",
      submitterEmail: "ada@example.com",
      submittedAt: "2026-12-19",
      reviewPath: "/admin/submissions/sub_1",
    });
    expect(email.subject).toBe("New Application Submission – Helix Notes");
    expect(email.html).toContain("https://opensourceapp.org/admin/submissions/sub_1");
    expect(email.text).toContain("Review Application");
    expect(email.html).toContain("support@opensourceapp.org");
  });

  it("builds the approval email with the published APP_URL", () => {
    process.env.APP_URL = "https://opensourceapp.org";
    const email = approvedEmail({
      applicationName: "Helix Notes",
      applicationSlug: "helix-notes",
      approvedAt: "19 Dec 2026",
    });
    expect(email.subject).toBe(
      "Congratulations! Your Application Has Been Approved – Helix Notes",
    );
    expect(email.html).toContain("https://opensourceapp.org/apps/helix-notes");
    expect(email.text).toContain("19 Dec 2026");
  });

  it("includes the rejection reason and support email", () => {
    process.env.SUPPORT_EMAIL = "support@opensourceapp.org";
    const email = rejectedEmail({
      applicationName: "Helix Notes",
      reason: "The repository is missing a license file.",
    });
    expect(email.subject).toBe(
      "Update Regarding Your Application – Helix Notes",
    );
    expect(email.text).toContain("missing a license");
    expect(email.html).toContain("support@opensourceapp.org");
  });

  it("builds the changes requested email with an update link", () => {
    process.env.APP_URL = "https://opensourceapp.org";
    const email = changesRequestedEmail({
      applicationName: "Helix Notes",
      requestedChanges: "Add an SPDX identifier.",
      updatePath: "/submit/sub_1",
    });
    expect(email.html).toContain("https://opensourceapp.org/submit/sub_1");
    expect(email.text).toContain("Add an SPDX identifier.");
  });
});
