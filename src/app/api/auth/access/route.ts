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
  const postLoginPath = access.hasMemberAccess ? "/workout" : "/pricing";

  return NextResponse.json({
    authenticated: true,
    effectiveRole: access.effectiveRole,
    isAdmin: access.isAdmin,
    hasMemberAccess: access.hasMemberAccess,
    status: access.status,
    expiresAt: access.expiresAt?.toISOString() ?? null,
    postLoginPath,
  });
}
