import { cache } from "react";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { subscription, subscriptionAuditLog, user } from "@/db/schema";

export type EffectiveRole = "visitor" | "member" | "trainer" | "admin";
export type SubscriptionStatus =
  | "inactive"
  | "active"
  | "cancelled"
  | "expired"
  | "refunded";
export type SubscriptionSource = "payment" | "manual";

export interface UserAccessState {
  userId: string;
  storedRole: string | null;
  effectiveRole: EffectiveRole;
  isAdmin: boolean;
  isTrainer: boolean;
  hasMemberAccess: boolean;
  status: SubscriptionStatus;
  startsAt: Date | null;
  expiresAt: Date | null;
  source: SubscriptionSource | null;
  planCode: string | null;
  provider: string | null;
  daysRemaining: number | null;
}

const PLAN_DAYS: Record<string, number> = {
  monthly: 30,
  month: 30,
  pro_monthly: 30,
  quarterly: 90,
  quarter: 90,
  pro_quarterly: 90,
  annual: 365,
  yearly: 365,
  pro_annual: 365,
  manual: 30,
};

export function getPlanDurationDays(planCode?: string | null): number {
  if (!planCode) return 30;
  const key = planCode.trim().toLowerCase();
  return PLAN_DAYS[key] ?? 30;
}

export function isAdminRoleString(role: string | null | undefined): boolean {
  if (!role) return false;
  return role
    .split(",")
    .map((r) => r.trim().toLowerCase())
    .includes("admin");
}

export function isTrainerRoleString(role: string | null | undefined): boolean {
  if (!role) return false;
  return role
    .split(",")
    .map((r) => r.trim().toLowerCase())
    .includes("trainer");
}

export function normalizeDisplayRole(
  storedRole: string | null | undefined,
  hasActiveSub: boolean
): EffectiveRole {
  if (isAdminRoleString(storedRole)) return "admin";
  if (isTrainerRoleString(storedRole)) return "trainer";
  if (hasActiveSub) return "member";
  return "visitor";
}

/**
 * Encrypts sensitive billing/customer tokens server-side with AES-256-GCM.
 * Never log the input token or return it to the client.
 */
export function encryptBillingToken(plainToken: string | null | undefined): string | null {
  if (!plainToken || !plainToken.trim()) return null;
  const secret =
    process.env.BILLING_TOKEN_ENCRYPTION_KEY || process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "Missing BILLING_TOKEN_ENCRYPTION_KEY (or BETTER_AUTH_SECRET) for billing token encryption."
    );
  }
  const key = crypto.createHash("sha256").update(secret).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainToken.trim(), "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${authTag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptBillingToken(
  ciphertext: string | null | undefined
): string | null {
  if (!ciphertext) return null;
  const secret =
    process.env.BILLING_TOKEN_ENCRYPTION_KEY || process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  const parts = ciphertext.split(".");
  if (parts.length !== 3) return null;
  try {
    const key = crypto.createHash("sha256").update(secret).digest();
    const iv = Buffer.from(parts[0], "base64url");
    const authTag = Buffer.from(parts[1], "base64url");
    const encrypted = Buffer.from(parts[2], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Computes renewal start and expiry dates.
 * Renewals extend from the later of currentExpiresAt or now.
 */
export function computeRenewalWindow(
  currentStartsAt: Date | null | undefined,
  currentExpiresAt: Date | null | undefined,
  durationDays: number,
  now = new Date()
): { startsAt: Date; expiresAt: Date } {
  const hasFutureExpiry =
    currentExpiresAt && currentExpiresAt.getTime() > now.getTime();
  const baseDate = hasFutureExpiry ? currentExpiresAt : now;
  const expiresAt = new Date(
    baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000
  );
  const startsAt =
    hasFutureExpiry && currentStartsAt ? currentStartsAt : now;
  return { startsAt, expiresAt };
}

/**
 * Checks the user's current membership in a single LEFT JOIN query and
 * automatically expires overdue subscriptions on every protected request.
 * Deduplicated per request via React cache() so AppHeader and pages share 1 DB call.
 */
export const getUserAccessState = cache(
  async (userId: string): Promise<UserAccessState> => {
    const [joined] = await db
      .select({
        role: user.role,
        subId: subscription.id,
        status: subscription.status,
        startsAt: subscription.startsAt,
        expiresAt: subscription.expiresAt,
        source: subscription.source,
        planCode: subscription.planCode,
        provider: subscription.provider,
      })
      .from(user)
      .leftJoin(subscription, eq(subscription.userId, user.id))
      .where(eq(user.id, userId))
      .limit(1);

    const subRow = joined?.subId
      ? {
          id: joined.subId,
          status: joined.status!,
          startsAt: joined.startsAt,
          expiresAt: joined.expiresAt,
          source: joined.source!,
          planCode: joined.planCode,
          provider: joined.provider,
        }
      : null;

    const storedRole = joined?.role ?? "visitor";
    const isAdmin = isAdminRoleString(storedRole);
    const isTrainer = isTrainerRoleString(storedRole);
    const now = new Date();

    let status: SubscriptionStatus = subRow?.status ?? "inactive";
    const startsAt = subRow?.startsAt ?? null;
    const expiresAt = subRow?.expiresAt ?? null;
    const source: SubscriptionSource | null = subRow?.source ?? null;

  // Automatic expiry enforcement on every protected request
  const isWindowValid =
    (status === "active" || status === "cancelled") &&
    expiresAt !== null &&
    expiresAt.getTime() > now.getTime();

  if (
    subRow &&
    (status === "active" || status === "cancelled") &&
    expiresAt !== null &&
    expiresAt.getTime() <= now.getTime()
  ) {
    const oldSnapshot = {
      role: storedRole,
      status,
      startsAt: startsAt?.toISOString() ?? null,
      expiresAt: expiresAt.toISOString(),
      source,
    };

    status = "expired";
    const preservePrivileged = isAdmin || isTrainer;
    const newRole = preservePrivileged ? storedRole : "visitor";

    await Promise.all([
      db
        .update(subscription)
        .set({ status: "expired" })
        .where(eq(subscription.id, subRow.id)),
      !preservePrivileged && storedRole !== "visitor"
        ? db.update(user).set({ role: "visitor" }).where(eq(user.id, userId))
        : Promise.resolve(),
      db.insert(subscriptionAuditLog).values({
        targetUserId: userId,
        actorUserId: null,
        actorLabel: "system:expiry",
        action: "auto_expire",
        oldValue: JSON.stringify(oldSnapshot),
        newValue: JSON.stringify({
          role: newRole,
          status: "expired",
          startsAt: startsAt?.toISOString() ?? null,
          expiresAt: expiresAt.toISOString(),
          source,
        }),
        note: "Membership expired automatically on protected request check.",
      }),
    ]);
  }

  const hasMemberAccess = isAdmin || isTrainer || isWindowValid;
  const effectiveRole: EffectiveRole = isAdmin
    ? "admin"
    : isTrainer
    ? "trainer"
    : isWindowValid
    ? "member"
    : "visitor";

  const daysRemaining =
    isWindowValid && expiresAt
      ? Math.max(
          0,
          Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        )
      : null;

  return {
    userId,
    storedRole,
    effectiveRole,
    isAdmin,
    isTrainer,
    hasMemberAccess,
    status,
    startsAt,
    expiresAt,
    source,
    planCode: subRow?.planCode ?? null,
    provider: subRow?.provider ?? null,
    daysRemaining,
  };
});

export interface UpdateMembershipInput {
  targetUserId: string;
  targetRole: "visitor" | "member" | "trainer" | "admin";
  status: SubscriptionStatus;
  startsAt: Date | null;
  expiresAt: Date | null;
  source: SubscriptionSource;
  planCode?: string | null;
  provider?: string | null;
  providerPaymentId?: string | null;
  providerSubscriptionId?: string | null;
  billingTokenPlain?: string | null;
  actorUserId: string | null;
  actorLabel: string;
  action: string;
  note?: string | null;
  preserveAdminRole?: boolean;
}

/**
 * Updates a user's role + subscription record and writes an immutable audit log entry.
 * Billing tokens are encrypted server-side and never included in audit logs.
 */
export async function updateMembershipWithAudit(input: UpdateMembershipInput) {
  const [[existingUser], [existingSub]] = await Promise.all([
    db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.id, input.targetUserId))
      .limit(1),
    db
      .select({
        id: subscription.id,
        status: subscription.status,
        startsAt: subscription.startsAt,
        expiresAt: subscription.expiresAt,
        source: subscription.source,
        planCode: subscription.planCode,
        provider: subscription.provider,
        providerPaymentId: subscription.providerPaymentId,
        providerSubscriptionId: subscription.providerSubscriptionId,
      })
      .from(subscription)
      .where(eq(subscription.userId, input.targetUserId))
      .limit(1),
  ]);

  if (!existingUser) {
    throw new Error("Target user not found.");
  }

  const nextRole =
    input.preserveAdminRole &&
    (isAdminRoleString(existingUser.role) ||
      isTrainerRoleString(existingUser.role))
      ? existingUser.role!
      : input.targetRole;

  const oldSnapshot = {
    role: existingUser.role ?? "visitor",
    status: existingSub?.status ?? "inactive",
    startsAt: existingSub?.startsAt?.toISOString() ?? null,
    expiresAt: existingSub?.expiresAt?.toISOString() ?? null,
    source: existingSub?.source ?? null,
  };

  const newSnapshot = {
    role: nextRole,
    status: input.status,
    startsAt: input.startsAt?.toISOString() ?? null,
    expiresAt: input.expiresAt?.toISOString() ?? null,
    source: input.source,
  };

  const encryptedToken =
    input.billingTokenPlain !== undefined
      ? encryptBillingToken(input.billingTokenPlain)
      : undefined;

  await db
    .update(user)
    .set({ role: nextRole })
    .where(eq(user.id, input.targetUserId));

  if (existingSub) {
    await db
      .update(subscription)
      .set({
        status: input.status,
        startsAt: input.startsAt,
        expiresAt: input.expiresAt,
        source: input.source,
        planCode:
          input.planCode !== undefined ? input.planCode : existingSub.planCode,
        provider:
          input.provider !== undefined ? input.provider : existingSub.provider,
        providerPaymentId:
          input.providerPaymentId !== undefined
            ? input.providerPaymentId
            : existingSub.providerPaymentId,
        providerSubscriptionId:
          input.providerSubscriptionId !== undefined
            ? input.providerSubscriptionId
            : existingSub.providerSubscriptionId,
        ...(encryptedToken !== undefined
          ? { billingTokenEncrypted: encryptedToken }
          : {}),
      })
      .where(eq(subscription.id, existingSub.id));
  } else {
    await db.insert(subscription).values({
      userId: input.targetUserId,
      status: input.status,
      startsAt: input.startsAt,
      expiresAt: input.expiresAt,
      source: input.source,
      planCode: input.planCode ?? null,
      provider: input.provider ?? null,
      providerPaymentId: input.providerPaymentId ?? null,
      providerSubscriptionId: input.providerSubscriptionId ?? null,
      billingTokenEncrypted: encryptedToken ?? null,
    });
  }

  await db.insert(subscriptionAuditLog).values({
    targetUserId: input.targetUserId,
    actorUserId: input.actorUserId,
    actorLabel: input.actorLabel,
    action: input.action,
    oldValue: JSON.stringify(oldSnapshot),
    newValue: JSON.stringify(newSnapshot),
    note: input.note ?? null,
  });

  return { oldSnapshot, newSnapshot };
}
