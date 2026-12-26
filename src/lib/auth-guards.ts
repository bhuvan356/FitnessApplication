import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { trainerClient } from "@/db/schema";
import { auth } from "@/lib/auth";
import {
  getUserAccessState,
  isAdminRoleString,
  isTrainerRoleString,
  type UserAccessState,
} from "@/lib/subscriptions";

export type AppSession = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>;

// Deduplicate session lookups across AppHeader and page components within a single request.
export const getServerSession = cache(async (): Promise<AppSession | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session ?? null;
});

/**
 * Bypasses Better Auth's 60-second signed cookie cache and verifies session,
 * role, ban, and MFA status directly against the database (Threat Model T02).
 * Used for all admin, trainer, and privileged API/page checks.
 */
export const getFreshServerSession = cache(
  async (): Promise<AppSession | null> => {
    const session = await auth.api.getSession({
      headers: await headers(),
      query: { disableCookieCache: true },
    });
    return session ?? null;
  }
);

export async function requireSession(redirectTo = "/login"): Promise<AppSession> {
  const session = await getServerSession();
  if (!session) {
    redirect(redirectTo);
  }
  return session;
}

export function isAdminRole(role: string | null | undefined): boolean {
  return isAdminRoleString(role);
}

export function isTrainerRole(role: string | null | undefined): boolean {
  return isTrainerRoleString(role);
}

export async function requireAdmin(): Promise<AppSession> {
  const session = await getFreshServerSession();
  if (!session) {
    redirect("/login");
  }
  if (!isAdminRole(session.user.role)) {
    redirect("/");
  }
  if (!session.user.twoFactorEnabled) {
    redirect("/profile?mfaRequired=1");
  }
  return session;
}

/**
 * Enforces trainer (or admin) access on trainer dashboard routes.
 * Uses fresh DB-backed session check and enforces mandatory MFA (T01/T02/T07).
 */
export async function requireTrainer(): Promise<AppSession> {
  const session = await getFreshServerSession();
  if (!session) {
    redirect("/login");
  }
  if (!isTrainerRole(session.user.role) && !isAdminRole(session.user.role)) {
    redirect("/");
  }
  if (!session.user.twoFactorEnabled) {
    redirect("/profile?mfaRequired=1");
  }
  return session;
}

/**
 * Enforces paid member (or trainer/admin) access on protected pages (/workout, /diet, /calendar).
 * Automatically checks subscription expiry on every request and redirects unpaid visitors
 * to /payments.
 */
export async function requireMember(
  redirectTo = "/payments"
): Promise<{ session: AppSession; access: UserAccessState }> {
  const session = await requireSession("/login");
  const access = await getUserAccessState(session.user.id);
  if (!access.hasMemberAccess) {
    redirect(redirectTo);
  }
  return { session, access };
}

/**
 * Helper for API Route Handlers and Server Actions that need JSON-safe
 * 401/403 checks rather than redirects.
 */
export async function getAuthenticatedApiSession() {
  const session = await getServerSession();
  if (!session) {
    return { session: null, status: 401 as const, error: "Unauthorized" };
  }
  return { session, status: 200 as const, error: null };
}

export async function getMemberApiSession() {
  const { session, status, error } = await getAuthenticatedApiSession();
  if (!session) {
    return { session: null, access: null, status, error };
  }
  const access = await getUserAccessState(session.user.id);
  if (!access.hasMemberAccess) {
    return {
      session: null,
      access,
      status: 403 as const,
      error: "Active membership required. Upgrade on /payments to continue.",
    };
  }
  return { session, access, status: 200 as const, error: null };
}

export async function getAdminApiSession() {
  const session = await getFreshServerSession();
  if (!session) {
    return {
      session: null,
      status: 401 as const,
      error: "Unauthorized",
      code: "UNAUTHORIZED" as const,
    };
  }
  if (!isAdminRole(session.user.role)) {
    return {
      session: null,
      status: 403 as const,
      error: "Forbidden",
      code: "FORBIDDEN" as const,
    };
  }
  if (!session.user.twoFactorEnabled) {
    return {
      session: null,
      status: 403 as const,
      error:
        "Two-factor authentication (MFA) is required for admin accounts. Enable it on /profile.",
      code: "MFA_REQUIRED" as const,
    };
  }
  return { session, status: 200 as const, error: null, code: null };
}

export async function getTrainerApiSession() {
  const session = await getFreshServerSession();
  if (!session) {
    return {
      session: null,
      status: 401 as const,
      error: "Unauthorized",
      code: "UNAUTHORIZED" as const,
    };
  }
  if (!isTrainerRole(session.user.role) && !isAdminRole(session.user.role)) {
    return {
      session: null,
      status: 403 as const,
      error: "Trainer access required.",
      code: "FORBIDDEN" as const,
    };
  }
  if (!session.user.twoFactorEnabled) {
    return {
      session: null,
      status: 403 as const,
      error:
        "Two-factor authentication (MFA) is required for trainer accounts. Enable it on /profile.",
      code: "MFA_REQUIRED" as const,
    };
  }
  return { session, status: 200 as const, error: null, code: null };
}

/**
 * Verifies an active, client-accepted trainer-client link on every request (T04/T05).
 */
export async function getActiveTrainerClientLink(
  trainerId: string,
  clientId: string
) {
  const [link] = await db
    .select({
      id: trainerClient.id,
      trainerId: trainerClient.trainerId,
      clientId: trainerClient.clientId,
      status: trainerClient.status,
      shareMedicalNotes: trainerClient.shareMedicalNotes,
      acceptedAt: trainerClient.acceptedAt,
    })
    .from(trainerClient)
    .where(
      and(
        eq(trainerClient.trainerId, trainerId),
        eq(trainerClient.clientId, clientId),
        eq(trainerClient.status, "active")
      )
    )
    .limit(1);

  return link ?? null;
}
