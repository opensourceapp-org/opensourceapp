const PRODUCTION_APP_URL = "https://opensourceapp.org";

/**
 * Canonical app origin for transactional email links.
 * Prefer APP_URL; do not use NEXT_PUBLIC_APP_URL.
 */
export function getAppUrl(): string {
  const fromEnv = process.env.APP_URL?.trim();
  if (fromEnv) {
    return fromEnv.replace(/\/$/, "");
  }
  if (process.env.NODE_ENV === "production") {
    return PRODUCTION_APP_URL;
  }
  return "http://localhost:3000";
}

export function appUrl(path: string): string {
  const base = getAppUrl();
  if (!path) return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
