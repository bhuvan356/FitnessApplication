import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { foodItem } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { sanitizeCsvCell } from "@/lib/sanitize";
import { foodItemSchema } from "@/lib/validators/library";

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

  const validValues: Array<typeof foodItem.$inferInsert> = [];
  const rowErrors: Array<{ row: number; message: string }> = [];

  parsedBody.data.rows.forEach((rawRow, idx) => {
    const normalized = {
      name: sanitizeCsvCell(rawRow.name, 200),
      brand: rawRow.brand ? sanitizeCsvCell(rawRow.brand, 120) : null,
      servingSize: rawRow.servingSize ?? rawRow.serving_size ?? 100,
      servingUnit: sanitizeCsvCell(rawRow.servingUnit ?? rawRow.serving_unit ?? "g", 32) || "g",
      calories: rawRow.calories,
      proteinG: rawRow.proteinG ?? rawRow.protein_g ?? rawRow.protein ?? 0,
      carbsG: rawRow.carbsG ?? rawRow.carbs_g ?? rawRow.carbs ?? 0,
      fatG: rawRow.fatG ?? rawRow.fat_g ?? rawRow.fat ?? 0,
      fiberG: rawRow.fiberG ?? rawRow.fiber_g ?? rawRow.fiber ?? 0,
      category: rawRow.category ? sanitizeCsvCell(rawRow.category, 80) : null,
      isActive: true,
    };

    const parsed = foodItemSchema.safeParse(normalized);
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
      brand: d.brand || null,
      servingSize: String(d.servingSize),
      servingUnit: d.servingUnit,
      calories: String(d.calories),
      proteinG: String(d.proteinG),
      carbsG: String(d.carbsG),
      fatG: String(d.fatG),
      fiberG: String(d.fiberG),
      category: d.category || null,
      isActive: true,
      createdByUserId: adminResult.session.user.id,
    });
  });

  if (validValues.length > 0) {
    await db.insert(foodItem).values(validValues);
  }

  return NextResponse.json({
    inserted: validValues.length,
    skipped: rowErrors.length,
    errors: rowErrors.slice(0, 20),
  });
}
