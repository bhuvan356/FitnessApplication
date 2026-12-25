import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { subscription, subscriptionAuditLog, user } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";

export async function GET() {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const [rows, auditRows] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        banned: user.banned,
        banReason: user.banReason,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        createdAt: user.createdAt,
        subStatus: subscription.status,
        subStartsAt: subscription.startsAt,
        subExpiresAt: subscription.expiresAt,
        subSource: subscription.source,
        subPlanCode: subscription.planCode,
        subProvider: subscription.provider,
      })
      .from(user)
      .leftJoin(subscription, eq(subscription.userId, user.id))
      .orderBy(desc(user.createdAt)),
    db
      .select({
        id: subscriptionAuditLog.id,
        targetUserId: subscriptionAuditLog.targetUserId,
        targetEmail: user.email,
        actorLabel: subscriptionAuditLog.actorLabel,
        action: subscriptionAuditLog.action,
        oldValue: subscriptionAuditLog.oldValue,
        newValue: subscriptionAuditLog.newValue,
        note: subscriptionAuditLog.note,
        createdAt: subscriptionAuditLog.createdAt,
      })
      .from(subscriptionAuditLog)
      .leftJoin(user, eq(user.id, subscriptionAuditLog.targetUserId))
      .orderBy(desc(subscriptionAuditLog.createdAt))
      .limit(50),
  ]);

  return NextResponse.json({ users: rows, auditLogs: auditRows });
}
