export const PRIVACY_CONSENT_VERSION = "2026-12-27";

export const GRIEVANCE_OFFICER = {
  name: "Elev8 Fitness Privacy & Grievance Desk",
  email: "support@elev8fitness.co.in",
  responseSla: "Within 7 business days (and no later than 30 days under DPDPA)",
};

const EXPORT_WINDOW_MS = 15 * 60 * 1000;
const EXPORT_MAX_REQUESTS = 5;

const exportRateMap = new Map<string, number[]>();

/**
 * Per-user sliding-window rate limiter for self-service data export.
 * Limits each authenticated user to 5 exports per 15 minutes.
 */
export function checkAccountExportRateLimit(userId: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const windowStart = now - EXPORT_WINDOW_MS;
  const recent = (exportRateMap.get(userId) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= EXPORT_MAX_REQUESTS) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + EXPORT_WINDOW_MS - now) / 1000)
    );
    exportRateMap.set(userId, recent);
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(now);
  exportRateMap.set(userId, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}
