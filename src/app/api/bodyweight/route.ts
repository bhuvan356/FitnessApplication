import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bodyWeightLog, healthProfile } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import { sanitizedOptionalString } from "@/lib/sanitize";
import { dateStringSchema, getTodayIsoDate } from "@/lib/validators/tracking";

const ALLOWED_DAYS = new Set([7, 14, 30, 90]);

const createBodyWeightSchema = z.object({
  loggedDate: dateStringSchema.default(getTodayIsoDate()),
  weightKg: z.coerce
    .number()
    .min(20, "Weight must be at least 20 kg.")
    .max(350, "Weight must be 350 kg or less."),
  notes: sanitizedOptionalString(200),
});

export async function GET(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const rawDays = Number(req.nextUrl.searchParams.get("days") ?? "90");
  const days = ALLOWED_DAYS.has(rawDays) ? rawDays : 90;
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - (days - 1));
  const startIso = start.toISOString().slice(0, 10);

  const rows = await db
    .select({
      id: bodyWeightLog.id,
      loggedDate: bodyWeightLog.loggedDate,
      weightKg: bodyWeightLog.weightKg,
      notes: bodyWeightLog.notes,
    })
    .from(bodyWeightLog)
    .where(
      and(
        eq(bodyWeightLog.userId, authResult.session.user.id),
        gte(bodyWeightLog.loggedDate, startIso)
      )
    )
    .orderBy(asc(bodyWeightLog.loggedDate));

  return NextResponse.json({
    days,
    entries: rows.map((r) => ({
      id: r.id,
      loggedDate: r.loggedDate,
      weightKg: Number(r.weightKg),
      notes: r.notes,
    })),
  });
}

export async function POST(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = createBodyWeightSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bodyweight entry.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const userId = authResult.session.user.id;
  const { loggedDate, weightKg, notes } = parsed.data;

  const [created] = await db
    .insert(bodyWeightLog)
    .values({
      userId,
      loggedDate,
      weightKg: weightKg.toFixed(2),
      notes: notes || null,
    })
    .returning();

  // Keep health_profile.currentWeightKg in sync when logging today's weight
  if (loggedDate === getTodayIsoDate()) {
    await db
      .update(healthProfile)
      .set({ currentWeightKg: weightKg.toFixed(2) })
      .where(eq(healthProfile.userId, userId));
  }

  return NextResponse.json(
    {
      entry: {
        id: created.id,
        loggedDate: created.loggedDate,
        weightKg: Number(created.weightKg),
        notes: created.notes,
      },
    },
    { status: 201 }
  );
}
