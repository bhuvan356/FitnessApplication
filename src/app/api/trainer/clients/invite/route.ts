import { NextRequest, NextResponse } from "next/server";
import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subscriptionAuditLog, trainerClient, user } from "@/db/schema";
import { getTrainerApiSession } from "@/lib/auth-guards";
import { isAdminRoleString, isTrainerRoleString } from "@/lib/subscriptions";

// Postgres-backed sliding-window rate limiter for trainer invites (15 invites / 10 min).
// Persists across serverless instances and cold starts.
const INVITE_RATE_WINDOW_MS = 10 * 60_000;
const INVITE_RATE_MAX = 15;

async function isInviteRateLimited(trainerId: string): Promise<boolean> {
  const windowStart = new Date(Date.now() - INVITE_RATE_WINDOW_MS);
  const [row] = await db
    .select({ total: count() })
    .from(subscriptionAuditLog)
    .where(
      and(
        eq(subscriptionAuditLog.actorUserId, trainerId),
        eq(subscriptionAuditLog.action, "trainer_invite_client"),
        gte(subscriptionAuditLog.createdAt, windowStart)
      )
    );
  return (row?.total ?? 0) >= INVITE_RATE_MAX;
}

const inviteSchema = z.object({
  clientId: z.string().min(1, "Client ID is required."),
});

export async function POST(req: NextRequest) {
  const authResult = await getTrainerApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error, code: authResult.code },
      { status: authResult.status }
    );
  }

  const trainer = authResult.session.user;
  if (await isInviteRateLimited(trainer.id)) {
    return NextResponse.json(
      { error: "Too many invites sent recently. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { clientId } = parsed.data;

  if (clientId === trainer.id) {
    return NextResponse.json(
      { error: "You cannot invite yourself as a client." },
      { status: 400 }
    );
  }

  const [targetUser] = await db
    .select({
      id: user.id,
      name: user.name,
      role: user.role,
      banned: user.banned,
    })
    .from(user)
    .where(eq(user.id, clientId))
    .limit(1);

  if (!targetUser || targetUser.banned) {
    return NextResponse.json({ error: "Client not found." }, { status: 404 });
  }

  if (
    isAdminRoleString(targetUser.role) ||
    isTrainerRoleString(targetUser.role)
  ) {
    return NextResponse.json(
      { error: "Admin and trainer accounts cannot be invited as clients." },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select({
      id: trainerClient.id,
      status: trainerClient.status,
    })
    .from(trainerClient)
    .where(
      and(
        eq(trainerClient.trainerId, trainer.id),
        eq(trainerClient.clientId, clientId)
      )
    )
    .limit(1);

  if (existing && existing.status === "active") {
    return NextResponse.json(
      { error: "This client is already active in your roster." },
      { status: 409 }
    );
  }

  if (existing && existing.status === "pending") {
    return NextResponse.json(
      { error: "An invite is already pending for this client." },
      { status: 409 }
    );
  }

  const now = new Date();
  let linkId: string;

  if (existing) {
    await db
      .update(trainerClient)
      .set({
        status: "pending",
        shareMedicalNotes: false,
        shareMedicalNotesUpdatedAt: null,
        invitedAt: now,
        acceptedAt: null,
        revokedAt: null,
        revokedByUserId: null,
      })
      .where(eq(trainerClient.id, existing.id));
    linkId = existing.id;
  } else {
    const [inserted] = await db
      .insert(trainerClient)
      .values({
        trainerId: trainer.id,
        clientId,
        status: "pending",
        shareMedicalNotes: false,
        invitedAt: now,
      })
      .returning({ id: trainerClient.id });
    linkId = inserted.id;
  }

  await db.insert(subscriptionAuditLog).values({
    targetUserId: clientId,
    actorUserId: trainer.id,
    actorLabel: trainer.email,
    action: "trainer_invite_client",
    oldValue: JSON.stringify({ status: existing?.status ?? "none" }),
    newValue: JSON.stringify({ status: "pending", trainerId: trainer.id }),
    note: "Trainer sent coaching invite awaiting explicit client acceptance.",
  });

  return NextResponse.json(
    {
      link: {
        linkId,
        clientId,
        name: targetUser.name,
        status: "pending",
        shareMedicalNotes: false,
        invitedAt: now.toISOString(),
        acceptedAt: null,
      },
    },
    { status: 201 }
  );
}
