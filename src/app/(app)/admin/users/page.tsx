import { Suspense } from "react";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { subscription, subscriptionAuditLog, user } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-guards";
import { UsersManager } from "@/components/admin/users-manager";
import { Skeleton } from "@/components/ui/skeleton";

async function AdminUsersContent() {
  const session = await requireAdmin();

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
      .orderBy(desc(user.createdAt))
      .limit(50),
    db.select({ total: sql<number>`count(*)::int` }).from(user),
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

  const serializedUsers = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    subStartsAt: r.subStartsAt ? r.subStartsAt.toISOString() : null,
    subExpiresAt: r.subExpiresAt ? r.subExpiresAt.toISOString() : null,
  }));

  const serializedAudits = auditRows.map((a) => ({
    ...a,
    targetEmail: a.targetEmail ?? a.targetUserId,
    createdAt: a.createdAt.toISOString(),
  }));

  return (
    <div className="content-handoff space-y-6">
      <div className="space-y-2">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">
          Users &amp; Memberships
        </h1>
        <p className="text-sm text-muted-foreground">
          Toggle paid member access in one click, edit start and expiry dates,
          and inspect the immutable change log.
        </p>
      </div>

      <UsersManager
        initialUsers={serializedUsers}
        initialTotal={total}
        initialAuditLogs={serializedAudits}
        currentAdminId={session.user.id}
      />
    </div>
  );
}

function AdminUsersSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-80 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminUsersSkeleton />}>
      <AdminUsersContent />
    </Suspense>
  );
}
