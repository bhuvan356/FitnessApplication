import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { sanitizeCsvCell } from "@/lib/sanitize";
import { exerciseSchema } from "@/lib/validators/library";

const MAX_IMPORT_ROWS = 500;

const importPayloadSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(MAX_IMPORT_ROWS),
});

export async function POST(req: NextRequest) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsedBody = importPayloadSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error: `Provide between 1 and ${MAX_IMPORT_ROWS} rows to import.`,
      },
      { status: 400 }
    );
  }

  const validValues: Array<typeof exercise.$inferInsert> = [];
  const rowErrors: Array<{ row: number; message: string }> = [];

  parsedBody.data.rows.forEach((rawRow, idx) => {
    const normalized = {
      name: sanitizeCsvCell(rawRow.name, 200),
      muscleGroup: sanitizeCsvCell(rawRow.muscleGroup ?? rawRow.muscle_group, 80),
      secondaryMuscles: (rawRow.secondaryMuscles ?? rawRow.secondary_muscles)
        ? sanitizeCsvCell(rawRow.secondaryMuscles ?? rawRow.secondary_muscles, 200)
        : null,
      equipment: rawRow.equipment ? sanitizeCsvCell(rawRow.equipment, 100) : null,
      instructions: rawRow.instructions ? sanitizeCsvCell(rawRow.instructions, 2000) : null,
      isActive: true,
    };

    const parsed = exerciseSchema.safeParse(normalized);
    if (!parsed.success) {
      rowErrors.push({
        row: idx + 1,
        message: parsed.error.issues.map((i) => i.message).join(", "),
      });
      return;
    }

    const d = parsed.data;
    validValues.push({
      name: d.name,
      muscleGroup: d.muscleGroup,
      secondaryMuscles: d.secondaryMuscles || null,
      equipment: d.equipment || null,
      instructions: d.instructions || null,
      isActive: true,
      createdByUserId: adminResult.session.user.id,
    });
  });

  if (validValues.length > 0) {
    await db.insert(exercise).values(validValues);
  }

  return NextResponse.json({
    inserted: validValues.length,
    skipped: rowErrors.length,
    errors: rowErrors.slice(0, 20),
  });
}
