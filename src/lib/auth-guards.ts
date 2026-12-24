import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type AppSession = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>;

export async function getServerSession(): Promise<AppSession | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session ?? null;
}

export async function requireSession(redirectTo = "/login"): Promise<AppSession> {
  const session = await getServerSession();
  if (!session) {
    redirect(redirectTo);
  }
  return session;
}

export function isAdminRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return role
    .split(",")
    .map((r) => r.trim().toLowerCase())
    .includes("admin");
}

export async function requireAdmin(): Promise<AppSession> {
  const session = await requireSession("/login");
  if (!isAdminRole(session.user.role)) {
    redirect("/");
  }
  return session;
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
