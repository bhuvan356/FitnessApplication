import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import {
  getUserAccessState,
  isAdminRoleString,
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

export async function requireAdmin(): Promise<AppSession> {
  const session = await requireSession("/login");
  if (!isAdminRole(session.user.role)) {
    redirect("/");
  }
  return session;
}

/**
 * Enforces paid member (or admin) access on protected pages (/workout, /diet, /calendar).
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
  const { session, status, error } = await getAuthenticatedApiSession();
  if (!session) {
    return { session: null, status, error };
  }
  if (!isAdminRole(session.user.role)) {
    return { session: null, status: 403 as const, error: "Forbidden" };
  }
  return { session, status: 200 as const, error: null };
}
