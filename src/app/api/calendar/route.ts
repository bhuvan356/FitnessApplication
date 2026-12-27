import { NextRequest, NextResponse } from "next/server";
import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { bodyWeightLog, foodLog, workoutSession } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import { monthStringSchema } from "@/lib/validators/tracking";

export async function GET(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const rawMonth = req.nextUrl.searchParams.get("month") ?? defaultMonth;
  const parsed = monthStringSchema.safeParse(rawMonth);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid month format. Use YYYY-MM." },
      { status: 400 }
    );
  }

  const [yearStr, monthStr] = parsed.data.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const lastDay = new Date(year, month, 0).getDate();
  const startDate = `${parsed.data}-01`;
  const endDate = `${parsed.data}-${String(lastDay).padStart(2, "0")}`;
  const userId = authResult.session.user.id;

  const [foodRows, workoutRows, weightRows] = await Promise.all([
    db
      .select({ loggedDate: foodLog.loggedDate })
      .from(foodLog)
      .where(
        and(
          eq(foodLog.userId, userId),
          gte(foodLog.loggedDate, startDate),
          lte(foodLog.loggedDate, endDate)
        )
      ),
    db
      .select({ loggedDate: workoutSession.loggedDate })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, userId),
          gte(workoutSession.loggedDate, startDate),
          lte(workoutSession.loggedDate, endDate)
        )
      ),
    db
      .select({ loggedDate: bodyWeightLog.loggedDate })
      .from(bodyWeightLog)
      .where(
        and(
          eq(bodyWeightLog.userId, userId),
          gte(bodyWeightLog.loggedDate, startDate),
          lte(bodyWeightLog.loggedDate, endDate)
        )
      ),
  ]);

  const dietDates = Array.from(new Set(foodRows.map((r) => r.loggedDate))).sort();
  const workoutDates = Array.from(
    new Set(workoutRows.map((r) => r.loggedDate))
  ).sort();
  const weightDates = Array.from(
    new Set(weightRows.map((r) => r.loggedDate))
  ).sort();

  return NextResponse.json({
    month: parsed.data,
    dietDates,
    workoutDates,
    weightDates,
  });
}
