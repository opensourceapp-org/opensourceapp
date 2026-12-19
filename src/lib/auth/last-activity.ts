import { prisma } from "@/lib/db";

const ACTIVITY_THROTTLE_MS = 5 * 60 * 1000;

export { isSessionActive, sessionStatusLabel } from "@/lib/auth/session-status";

/** Best-effort last-activity stamp. A live session is not treated as real-time presence. */
export async function touchLastActivity(userId: string): Promise<void> {
  if (!userId) return;
  const cutoff = new Date(Date.now() - ACTIVITY_THROTTLE_MS);
  try {
    await prisma.user.updateMany({
      where: {
        id: userId,
        OR: [{ lastActivityAt: null }, { lastActivityAt: { lt: cutoff } }],
      },
      data: { lastActivityAt: new Date() },
    });
  } catch (error) {
    console.error("Failed to update last activity", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}
