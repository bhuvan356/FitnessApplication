import { NextResponse } from "next/server";
import { getAuthenticatedApiSession } from "@/lib/auth-guards";
import { getUserAccessState } from "@/lib/subscriptions";

export async function GET() {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { authenticated: false, effectiveRole: "visitor", hasMemberAccess: false, postLoginPath: "/login" },
      { status: 401 }
    );
  }

  const access = await getUserAccessState(authResult.session.user.id);
  const needsMfaSetup =
    (access.isAdmin || access.isTrainer) &&
    !authResult.session.user.twoFactorEnabled;
  const postLoginPath = needsMfaSetup
    ? "/profile?mfaRequired=1"
    : access.isTrainer
    ? "/trainer"
    : access.hasMemberAccess
    ? "/workout"
    : "/pricing";

  return NextResponse.json({
    authenticated: true,
    effectiveRole: access.effectiveRole,
    isAdmin: access.isAdmin,
    isTrainer: access.isTrainer,
    hasMemberAccess: access.hasMemberAccess,
    emailVerified: Boolean(authResult.session.user.emailVerified),
    twoFactorEnabled: Boolean(authResult.session.user.twoFactorEnabled),
    needsMfaSetup,
    status: access.status,
    expiresAt: access.expiresAt?.toISOString() ?? null,
    postLoginPath,
  });
}
