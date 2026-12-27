import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, inArray, ne, notInArray, or } from "drizzle-orm";
import { db } from "@/db";
import { healthProfile, trainerClient, user } from "@/db/schema";
import { getTrainerApiSession } from "@/lib/auth-guards";

export async function GET(req: NextRequest) {
  const authResult = await getTrainerApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error, code: authResult.code },
      { status: authResult.status }
    );
  }

  const trainerId = authResult.session.user.id;
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";

  // Fetch all active and pending links for this trainer
  const links = await db
    .select({
      linkId: trainerClient.id,
      clientId: trainerClient.clientId,
      status: trainerClient.status,
      shareMedicalNotes: trainerClient.shareMedicalNotes,
      invitedAt: trainerClient.invitedAt,
      acceptedAt: trainerClient.acceptedAt,
      clientName: user.name,
      clientEmail: user.email,
      goal: healthProfile.goal,
      currentWeightKg: healthProfile.currentWeightKg,
      targetWeightKg: healthProfile.targetWeightKg,
    })
    .from(trainerClient)
    .innerJoin(user, eq(trainerClient.clientId, user.id))
    .leftJoin(healthProfile, eq(healthProfile.userId, user.id))
    .where(
      and(
        eq(trainerClient.trainerId, trainerId),
        inArray(trainerClient.status, ["active", "pending"])
      )
    )
    .orderBy(desc(trainerClient.acceptedAt), desc(trainerClient.invitedAt));

  const linkedIds = links.map((l) => l.clientId);

  // Privacy-first search: trainers cannot browse/list all users (visitors or members).
  // They must enter a name search query (>= 2 characters) to find someone to invite.
  let availableUsers: Array<{ id: string; name: string }> = [];

  if (q.length >= 2) {
    const searchConditions = [
      ne(user.id, trainerId),
      or(eq(user.banned, false), eq(user.banned, null as unknown as boolean)),
      ilike(user.name, `%${q}%`),
    ];

    if (linkedIds.length > 0) {
      searchConditions.push(notInArray(user.id, linkedIds));
    }

    const rawCandidates = await db
      .select({
        id: user.id,
        name: user.name,
        role: user.role,
      })
      .from(user)
      .where(and(...searchConditions))
      .limit(15);

    availableUsers = rawCandidates
      .filter((u) => {
        const tokens = (u.role ?? "")
          .split(",")
          .map((r) => r.trim().toLowerCase());
        return !tokens.includes("admin") && !tokens.includes("trainer");
      })
      .map(({ id, name }) => ({ id, name }));
  }

  return NextResponse.json({
    clients: links.map((l) => {
      const isActive = l.status === "active";
      return {
        linkId: l.linkId,
        clientId: l.clientId,
        name: l.clientName,
        email: isActive ? l.clientEmail : "Pending client acceptance",
        status: l.status,
        shareMedicalNotes: l.shareMedicalNotes,
        invitedAt: l.invitedAt.toISOString(),
        acceptedAt: l.acceptedAt?.toISOString() ?? null,
        goal: isActive ? l.goal ?? null : null,
        currentWeightKg: isActive ? l.currentWeightKg ?? null : null,
        targetWeightKg: isActive ? l.targetWeightKg ?? null : null,
      };
    }),
    availableUsers,
  });
}
