/** Public support inbox. Used for contact links and Reply-To. Never used as From. */
export const DEFAULT_SUPPORT_EMAIL = "support@opensourceapp.org";

export function getSupportEmail(): string {
  const fromEnv = process.env.SUPPORT_EMAIL?.trim();
  return fromEnv || DEFAULT_SUPPORT_EMAIL;
}

export function getSupportMailto(subject?: string): string {
  const email = getSupportEmail();
  if (!subject) return `mailto:${email}`;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}`;
}
