import { NextRequest, NextResponse } from "next/server";
import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { subscription, subscriptionAuditLog, user } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

function escapeIlike(q: string): string {
  return q.replace(/[%_\\]/g, "\\$&");
}

export async function GET(req: NextRequest) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const pageRaw = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const limitRaw = Number.parseInt(
    searchParams.get("limit") ?? String(DEFAULT_LIMIT),
    10
  );
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0
      ? Math.min(limitRaw, MAX_LIMIT)
      : DEFAULT_LIMIT;
  const offset = (page - 1) * limit;

  const whereClause = q
    ? or(
        ilike(user.name, `%${escapeIlike(q)}%`),
        ilike(user.email, `%${escapeIlike(q)}%`)
      )
    : undefined;

  const [rows, [{ total }], auditRows] = await Promise.all([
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
      .where(whereClause)
      .orderBy(desc(user.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(user)
      .where(whereClause),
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

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return NextResponse.json({
    users: rows,
    total,
    page,
    limit,
    totalPages,
    auditLogs: auditRows,
  });
}
