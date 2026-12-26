import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subscription, subscriptionAuditLog, user } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import {
  isAdminRoleString,
  updateMembershipWithAudit,
  type SubscriptionStatus,
} from "@/lib/subscriptions";

const updateUserSchema = z.object({
  // One-click or manual membership actions
  membershipAction: z
    .enum(["make_member", "make_visitor", "edit_dates"])
    .optional(),
  startsAt: z.string().datetime().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
  status: z
    .enum(["inactive", "active", "cancelled", "expired", "refunded"])
    .optional(),
  note: z.string().trim().max(300).optional().nullable(),
  // Role / ban admin actions
  role: z.enum(["visitor", "member", "trainer", "admin"]).optional(),
  banned: z.boolean().optional(),
  banReason: z.string().trim().max(300).optional().nullable(),
});

async function fetchSerializedUserRow(userId: string) {
  const [row] = await db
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
    .where(eq(user.id, userId))
    .limit(1);

  return row ?? null;
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "User ID is required." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const adminUser = adminResult.session.user;

  // Prevent locking yourself out
  if (id === adminUser.id) {
    if (
      (data.role && data.role !== "admin") ||
      data.banned === true ||
      data.membershipAction === "make_visitor"
    ) {
      return NextResponse.json(
        { error: "You cannot demote or ban your own admin account." },
        { status: 400 }
      );
    }
  }

  const existing = await fetchSerializedUserRow(id);
  if (!existing) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  const now = new Date();
  const actorLabel = adminUser.email;

  // 1. One-click Make Member (starts today, expires in 30 days by default)
  if (data.membershipAction === "make_member") {
    const startsAt = data.startsAt ? new Date(data.startsAt) : now;
    const expiresAt = data.expiresAt
      ? new Date(data.expiresAt)
      : new Date(startsAt.getTime() + 30 * 24 * 60 * 60 * 1000);

    await updateMembershipWithAudit({
      targetUserId: id,
      targetRole: "member",
      status: "active",
      startsAt,
      expiresAt,
      source: "manual",
      planCode: "manual",
      provider: "manual",
      actorUserId: adminUser.id,
      actorLabel,
      action: "admin_make_member",
      note: data.note ?? "Granted 30-day manual membership.",
      preserveAdminRole: true,
    });
  } else if (data.membershipAction === "make_visitor") {
    // 2. One-click Make Visitor (ends access immediately, preserves history)
    await updateMembershipWithAudit({
      targetUserId: id,
      targetRole: "visitor",
      status: "expired",
      startsAt: existing.subStartsAt ?? null,
      expiresAt: now,
      source: "manual",
      provider: existing.subProvider ?? "manual",
      actorUserId: adminUser.id,
      actorLabel,
      action: "admin_make_visitor",
      note: data.note ?? "Converted to visitor; access ended immediately.",
      preserveAdminRole: true,
    });
  } else if (data.membershipAction === "edit_dates") {
    // 3. Edit start/expiry dates or manual grant
    const startsAt =
      data.startsAt !== undefined
        ? data.startsAt
          ? new Date(data.startsAt)
          : null
        : existing.subStartsAt;
    const expiresAt =
      data.expiresAt !== undefined
        ? data.expiresAt
          ? new Date(data.expiresAt)
          : null
        : existing.subExpiresAt;

    if (startsAt && expiresAt && expiresAt.getTime() < startsAt.getTime()) {
      return NextResponse.json(
        { error: "Expiry date cannot be earlier than start date." },
        { status: 400 }
      );
    }

    const isFuture = expiresAt !== null && expiresAt.getTime() > now.getTime();
    const nextStatus: SubscriptionStatus =
      data.status ?? (isFuture ? "active" : "expired");
    const targetRole =
      nextStatus === "active" && isFuture ? "member" : "visitor";

    await updateMembershipWithAudit({
      targetUserId: id,
      targetRole,
      status: nextStatus,
      startsAt,
      expiresAt,
      source: "manual",
      planCode: existing.subPlanCode ?? "manual",
      provider: existing.subProvider ?? "manual",
      actorUserId: adminUser.id,
      actorLabel,
      action: "admin_edit_dates",
      note: data.note ?? "Updated subscription dates manually.",
      preserveAdminRole: true,
    });
  } else if (data.role !== undefined || data.banned !== undefined) {
    // 4. Role promotion/demotion or ban toggle (with audit log!)
    const oldSnapshot = {
      role: existing.role ?? "visitor",
      banned: Boolean(existing.banned),
      status: existing.subStatus ?? "inactive",
    };

    const updates: {
      role?: string;
      banned?: boolean;
      banReason?: string | null;
    } = {};

    if (data.role !== undefined) updates.role = data.role;
    if (data.banned !== undefined) {
      updates.banned = data.banned;
      if (!data.banned) updates.banReason = null;
    }
    if (data.banReason !== undefined) {
      updates.banReason = data.banReason || null;
    }

    await db.update(user).set(updates).where(eq(user.id, id));

    const newRole = updates.role ?? existing.role ?? "visitor";
    const actionName =
      data.banned !== undefined
        ? data.banned
          ? "admin_ban_user"
          : "admin_unban_user"
        : isAdminRoleString(newRole)
        ? "admin_promote"
        : "admin_change_role";

    await db.insert(subscriptionAuditLog).values({
      targetUserId: id,
      actorUserId: adminUser.id,
      actorLabel,
      action: actionName,
      oldValue: JSON.stringify(oldSnapshot),
      newValue: JSON.stringify({
        role: newRole,
        banned: updates.banned ?? Boolean(existing.banned),
        status: existing.subStatus ?? "inactive",
      }),
      note: data.note ?? null,
    });
  } else {
    return NextResponse.json(
      { error: "No valid action or fields provided." },
      { status: 400 }
    );
  }

  const [updatedUser, [latestAudit]] = await Promise.all([
    fetchSerializedUserRow(id),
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
      .where(eq(subscriptionAuditLog.targetUserId, id))
      .orderBy(desc(subscriptionAuditLog.createdAt))
      .limit(1),
  ]);

  return NextResponse.json({
    user: updatedUser,
    auditLog: latestAudit ?? null,
  });
}
