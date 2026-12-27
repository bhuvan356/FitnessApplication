import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { subscriptionAuditLog, trainerClient, user } from "@/db/schema";
import { getAuthenticatedApiSession } from "@/lib/auth-guards";

export async function GET() {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const clientId = authResult.session.user.id;

  const links = await db
    .select({
      linkId: trainerClient.id,
      trainerId: trainerClient.trainerId,
      status: trainerClient.status,
      shareMedicalNotes: trainerClient.shareMedicalNotes,
      shareMedicalNotesUpdatedAt: trainerClient.shareMedicalNotesUpdatedAt,
      invitedAt: trainerClient.invitedAt,
      acceptedAt: trainerClient.acceptedAt,
      trainerName: user.name,
      trainerEmail: user.email,
    })
    .from(trainerClient)
    .innerJoin(user, eq(trainerClient.trainerId, user.id))
    .where(
      and(
        eq(trainerClient.clientId, clientId),
        inArray(trainerClient.status, ["active", "pending"])
      )
    )
    .orderBy(desc(trainerClient.acceptedAt), desc(trainerClient.invitedAt));

  return NextResponse.json({
    links: links.map((l) => ({
      linkId: l.linkId,
      trainerId: l.trainerId,
      trainerName: l.trainerName,
      trainerEmail: l.trainerEmail,
      status: l.status,
      shareMedicalNotes: l.shareMedicalNotes,
      shareMedicalNotesUpdatedAt:
        l.shareMedicalNotesUpdatedAt?.toISOString() ?? null,
      invitedAt: l.invitedAt.toISOString(),
      acceptedAt: l.acceptedAt?.toISOString() ?? null,
    })),
  });
}

const clientTrainerActionSchema = z.discriminatedUnion("action", [
  z.object({
    linkId: z.string().uuid(),
    action: z.literal("accept"),
    // Explicit boolean required (no silent default)
    shareMedicalNotes: z.boolean(),
  }),
  z.object({
    linkId: z.string().uuid(),
    action: z.literal("decline"),
  }),
  z.object({
    linkId: z.string().uuid(),
    action: z.literal("revoke"),
  }),
  z.object({
    linkId: z.string().uuid(),
    action: z.literal("toggle_medical_notes"),
    shareMedicalNotes: z.boolean(),
  }),
]);

export async function PATCH(req: NextRequest) {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = clientTrainerActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const clientUser = authResult.session.user;
  const data = parsed.data;

  const [existing] = await db
    .select({
      id: trainerClient.id,
      trainerId: trainerClient.trainerId,
      status: trainerClient.status,
      shareMedicalNotes: trainerClient.shareMedicalNotes,
    })
    .from(trainerClient)
    .where(
      and(
        eq(trainerClient.id, data.linkId),
        eq(trainerClient.clientId, clientUser.id)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { error: "Trainer link not found." },
      { status: 404 }
    );
  }

  const now = new Date();

  if (data.action === "accept") {
    if (existing.status !== "pending") {
      return NextResponse.json(
        { error: "This invite is no longer pending." },
        { status: 400 }
      );
    }

    await db
      .update(trainerClient)
      .set({
        status: "active",
        acceptedAt: now,
        shareMedicalNotes: data.shareMedicalNotes,
        shareMedicalNotesUpdatedAt: now,
      })
      .where(eq(trainerClient.id, existing.id));

    await db.insert(subscriptionAuditLog).values({
      targetUserId: clientUser.id,
      actorUserId: clientUser.id,
      actorLabel: clientUser.email,
      action: "client_accept_trainer",
      oldValue: JSON.stringify({
        status: existing.status,
        shareMedicalNotes: existing.shareMedicalNotes,
      }),
      newValue: JSON.stringify({
        status: "active",
        trainerId: existing.trainerId,
        shareMedicalNotes: data.shareMedicalNotes,
      }),
      note: data.shareMedicalNotes
        ? "Client accepted trainer invite and opted in to share medical notes."
        : "Client accepted trainer invite and chose not to share medical notes.",
    });

    return NextResponse.json({
      status: "active",
      shareMedicalNotes: data.shareMedicalNotes,
    });
  }

  if (data.action === "decline" || data.action === "revoke") {
    await db
      .update(trainerClient)
      .set({
        status: "revoked",
        shareMedicalNotes: false,
        revokedAt: now,
        revokedByUserId: clientUser.id,
      })
      .where(eq(trainerClient.id, existing.id));

    await db.insert(subscriptionAuditLog).values({
      targetUserId: clientUser.id,
      actorUserId: clientUser.id,
      actorLabel: clientUser.email,
      action:
        data.action === "decline"
          ? "client_decline_trainer"
          : "client_revoke_trainer",
      oldValue: JSON.stringify({ status: existing.status }),
      newValue: JSON.stringify({ status: "revoked" }),
      note:
        data.action === "decline"
          ? "Client declined trainer invite."
          : "Client disconnected trainer access.",
    });

    return NextResponse.json({ status: "revoked" });
  }

  // toggle_medical_notes
  if (existing.status !== "active") {
    return NextResponse.json(
      { error: "Medical notes sharing can only be changed for an active trainer." },
      { status: 400 }
    );
  }

  await db
    .update(trainerClient)
    .set({
      shareMedicalNotes: data.shareMedicalNotes,
      shareMedicalNotesUpdatedAt: now,
    })
    .where(eq(trainerClient.id, existing.id));

  await db.insert(subscriptionAuditLog).values({
    targetUserId: clientUser.id,
    actorUserId: clientUser.id,
    actorLabel: clientUser.email,
    action: "client_toggle_medical_notes",
    oldValue: JSON.stringify({ shareMedicalNotes: existing.shareMedicalNotes }),
    newValue: JSON.stringify({ shareMedicalNotes: data.shareMedicalNotes }),
    note: data.shareMedicalNotes
      ? "Client enabled medical notes sharing with trainer."
      : "Client revoked medical notes sharing with trainer.",
  });

  return NextResponse.json({
    shareMedicalNotes: data.shareMedicalNotes,
    shareMedicalNotesUpdatedAt: now.toISOString(),
  });
}
