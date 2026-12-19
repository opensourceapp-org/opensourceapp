export function isSessionActive(expires: Date, now = new Date()): boolean {
  return expires.getTime() > now.getTime();
}

export function sessionStatusLabel(
  sessions: { expires: Date }[],
  now = new Date(),
): "Active" | "Inactive" {
  return sessions.some((session) => isSessionActive(session.expires, now))
    ? "Active"
    : "Inactive";
}
