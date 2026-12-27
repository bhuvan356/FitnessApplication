import { Suspense } from "react";
import Link from "next/link";
import { and, asc, eq, gte, lt, lte, sql } from "drizzle-orm";
import { format } from "date-fns";
import {
  Calendar,
  CreditCard,
  Dumbbell,
  Lock,
  Sparkles,
  Tag,
  User,
  Utensils,
} from "lucide-react";
import { db } from "@/db";
import {
  bodyWeightLog,
  foodLog,
  healthProfile,
  workoutSession,
  workoutSet,
} from "@/db/schema";
import { getServerSession } from "@/lib/auth-guards";
import { getUserAccessState } from "@/lib/subscriptions";
import { getPastIsoDates, getTodayIsoDate } from "@/lib/validators/tracking";
import {
  evaluateSessionPrs,
  recordSessionInHistory,
  type ExercisePrHistory,
  type HistoricalSet,
} from "@/lib/pr";
import {
  type DailyProgressPoint,
  type WorkoutDayRecord,
} from "@/components/dashboard-charts";
import { HomeDashboard } from "@/components/home-dashboard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const PUBLIC_FEATURES = [
  {
    href: "/payments",
    title: "Workout Tracker",
    description: "Log sets, reps, weights, RPE, and search curated exercises.",
    icon: Dumbbell,
    membersOnly: true,
  },
  {
    href: "/payments",
    title: "Diet & Macros",
    description: "Track breakfast, lunch, dinner, snacks, and daily targets.",
    icon: Utensils,
    membersOnly: true,
  },
  {
    href: "/payments",
    title: "Calendar History",
    description: "Review every past training day and nutrition log at a glance.",
    icon: Calendar,
    membersOnly: true,
  },
  {
    href: "/profile",
    title: "Health Profile",
    description: "Store body metrics, goals, and daily calorie targets.",
    icon: User,
    membersOnly: false,
  },
  {
    href: "/pricing",
    title: "Pricing",
    description: "Compare free Visitor access vs full Member benefits.",
    icon: Tag,
    membersOnly: false,
  },
  {
    href: "/payments",
    title: "Payments",
    description: "Upgrade securely via our verified checkout link.",
    icon: CreditCard,
    membersOnly: false,
  },
];

function computeLoggingStreak(loggedDatesSet: Set<string>, pastDatesAsc: string[]): number {
  let streak = 0;
  // Walk backward from today; if today has nothing yet, check if yesterday started an active streak
  let idx = pastDatesAsc.length - 1;
  if (idx >= 0 && !loggedDatesSet.has(pastDatesAsc[idx])) {
    idx -= 1;
  }
  while (idx >= 0 && loggedDatesSet.has(pastDatesAsc[idx])) {
    streak += 1;
    idx -= 1;
  }
  return streak;
}

async function HomeWelcome() {
  const session = await getServerSession();

  if (!session) {
    return (
      <div className="content-handoff space-y-8">
        <div className="flex flex-col gap-5 rounded-2xl border border-[var(--brand-primary-hover)] bg-[var(--brand-primary)] p-6 text-white shadow-xs sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="max-w-xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-highlight)] px-3 py-1 text-xs font-semibold text-[#111111]">
              <Sparkles className="h-3.5 w-3.5" />
              Elev8 Fitness
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Track your training and nutrition with clarity
            </h1>
            <p className="text-white/90">
              Build unstoppable streaks with real-data progress rings, weekly
              comparisons, and a distraction-free workout and diet log.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/login">
              <Button variant="slate">Log in</Button>
            </Link>
            <Link href="/signup">
              <Button variant="hero">Get started</Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PUBLIC_FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.title} href={item.href} className="group">
                <Card className="h-full transition-colors group-hover:border-[var(--brand-primary)]">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-lg">
                        <Icon className="h-4 w-4 text-[var(--brand-link)]" />
                        {item.title}
                      </CardTitle>
                      {item.membersOnly && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-secondary-light)] px-2 py-0.5 text-[11px] font-semibold text-[#111111]">
                          <Lock className="h-3 w-3" />
                          Member
                        </span>
                      )}
                    </div>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <span className="text-sm font-semibold text-[var(--brand-link)] underline-offset-4 group-hover:underline">
                      {item.membersOnly ? "Upgrade to unlock" : `Open ${item.title}`}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  const userId = session.user.id;
  const past90Dates = getPastIsoDates(90);
  const start90 = past90Dates[0];
  const endDate = getTodayIsoDate();
  const thisWeekDates = past90Dates.slice(-7);
  const lastWeekDates = past90Dates.slice(-14, -7);
  const thisWeekSet = new Set(thisWeekDates);
  const lastWeekSet = new Set(lastWeekDates);

  const access = await getUserAccessState(userId);
  const [foodRows, workoutRows, priorPrRows, [profile], weightRows] = await Promise.all([
    db
      .select({
        loggedDate: foodLog.loggedDate,
        calories: foodLog.calories,
        proteinG: foodLog.proteinG,
        carbsG: foodLog.carbsG,
        fatG: foodLog.fatG,
      })
      .from(foodLog)
      .where(
        and(
          eq(foodLog.userId, userId),
          gte(foodLog.loggedDate, start90),
          lte(foodLog.loggedDate, endDate)
        )
      ),
    db
      .select({
        sessionId: workoutSession.id,
        loggedDate: workoutSession.loggedDate,
        setId: workoutSet.id,
        exerciseName: workoutSet.exerciseName,
        reps: workoutSet.reps,
        weightKg: workoutSet.weightKg,
      })
      .from(workoutSession)
      .leftJoin(workoutSet, eq(workoutSet.workoutSessionId, workoutSession.id))
      .where(
        and(
          eq(workoutSession.userId, userId),
          gte(workoutSession.loggedDate, start90),
          lte(workoutSession.loggedDate, endDate)
        )
      )
      .orderBy(asc(workoutSession.loggedDate)),
    db
      .select({
        exerciseName: workoutSet.exerciseName,
        weightKg: workoutSet.weightKg,
        maxReps: sql<number>`max(${workoutSet.reps})`,
      })
      .from(workoutSet)
      .innerJoin(workoutSession, eq(workoutSet.workoutSessionId, workoutSession.id))
      .where(
        and(
          eq(workoutSession.userId, userId),
          lt(workoutSession.loggedDate, start90)
        )
      )
      .groupBy(workoutSet.exerciseName, workoutSet.weightKg),
    db
      .select({
        dailyCalorieTarget: healthProfile.dailyCalorieTarget,
        dailyProteinTargetG: healthProfile.dailyProteinTargetG,
        dailyCarbsTargetG: healthProfile.dailyCarbsTargetG,
        dailyFatTargetG: healthProfile.dailyFatTargetG,
      })
      .from(healthProfile)
      .where(eq(healthProfile.userId, userId))
      .limit(1),
    db
      .select({
        loggedDate: bodyWeightLog.loggedDate,
        weightKg: bodyWeightLog.weightKg,
      })
      .from(bodyWeightLog)
      .where(
        and(
          eq(bodyWeightLog.userId, userId),
          gte(bodyWeightLog.loggedDate, start90),
          lte(bodyWeightLog.loggedDate, endDate)
        )
      ),
  ]);

  const calorieByDate = new Map<string, number>();
  const proteinByDate = new Map<string, number>();
  const carbsByDate = new Map<string, number>();
  const fatByDate = new Map<string, number>();
  const weightByDate = new Map<string, number>();
  const loggedDatesSet = new Set<string>();

  for (const row of foodRows) {
    loggedDatesSet.add(row.loggedDate);
    calorieByDate.set(
      row.loggedDate,
      (calorieByDate.get(row.loggedDate) ?? 0) + Number(row.calories)
    );
    proteinByDate.set(
      row.loggedDate,
      (proteinByDate.get(row.loggedDate) ?? 0) + Number(row.proteinG)
    );
    carbsByDate.set(
      row.loggedDate,
      (carbsByDate.get(row.loggedDate) ?? 0) + Number(row.carbsG)
    );
    fatByDate.set(
      row.loggedDate,
      (fatByDate.get(row.loggedDate) ?? 0) + Number(row.fatG)
    );
  }

  for (const row of weightRows) {
    loggedDatesSet.add(row.loggedDate);
    weightByDate.set(row.loggedDate, Number(row.weightKg));
  }

  const volumeByDate = new Map<string, number>();
  const workoutDatesSet = new Set<string>();
  const setsByDate = new Map<string, HistoricalSet[]>();
  let todaySets = 0;

  for (const row of workoutRows) {
    loggedDatesSet.add(row.loggedDate);
    workoutDatesSet.add(row.loggedDate);
    if (row.setId && row.reps !== null && row.weightKg !== null) {
      const weightKg = Number(row.weightKg);
      const setEntry: HistoricalSet = {
        exerciseName: row.exerciseName ?? "Exercise",
        reps: row.reps,
        weightKg,
      };
      const vol = row.reps * weightKg;
      volumeByDate.set(
        row.loggedDate,
        (volumeByDate.get(row.loggedDate) ?? 0) + vol
      );
      const list = setsByDate.get(row.loggedDate) ?? [];
      list.push(setEntry);
      setsByDate.set(row.loggedDate, list);
      if (row.loggedDate === endDate) todaySets += 1;
    }
  }

  const chartData: DailyProgressPoint[] = past90Dates.map((iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return {
      date: iso,
      label: format(new Date(y, m - 1, d), "MMM d"),
      calories: Math.round(calorieByDate.get(iso) ?? 0),
      volumeKg: Math.round(volumeByDate.get(iso) ?? 0),
      weightKg: weightByDate.has(iso) ? (weightByDate.get(iso) ?? null) : null,
    };
  });

  // Seed all-time PR history from the compact pre-90-day SQL aggregate
  const prHistory = new Map<string, ExercisePrHistory>();
  if (priorPrRows.length > 0) {
    recordSessionInHistory(
      prHistory,
      priorPrRows
        .filter((r) => r.weightKg !== null && r.maxReps !== null)
        .map((r) => ({
          exerciseName: r.exerciseName,
          weightKg: Number(r.weightKg),
          reps: Number(r.maxReps),
        }))
    );
  }

  // Build per-day WorkoutDayRecord list chronologically comparing each session against all earlier sessions.
  const workoutRecords: WorkoutDayRecord[] = [];

  for (const iso of past90Dates) {
    const daySets = setsByDate.get(iso);
    if (!daySets || daySets.length === 0) continue;

    let totalVolumeKg = 0;
    let heaviestWeightKg = 0;
    let heaviestExercise = daySets[0].exerciseName;
    const exerciseVolume = new Map<string, { name: string; vol: number }>();

    for (const s of daySets) {
      const setVol = s.reps * s.weightKg;
      totalVolumeKg += setVol;
      if (s.weightKg > heaviestWeightKg) {
        heaviestWeightKg = s.weightKg;
        heaviestExercise = s.exerciseName;
      }
      const key = s.exerciseName.trim().toLowerCase();
      const existingVol = exerciseVolume.get(key);
      exerciseVolume.set(key, {
        name: s.exerciseName,
        vol: (existingVol?.vol ?? 0) + setVol,
      });
    }

    const sessionPrs = evaluateSessionPrs(daySets, prHistory);
    const prHighlights = sessionPrs.map((p) => p.label);
    recordSessionInHistory(prHistory, daySets);

    let topVolumeExercise = daySets[0].exerciseName;
    let topVolumeKg = 0;
    for (const entry of exerciseVolume.values()) {
      if (entry.vol > topVolumeKg) {
        topVolumeKg = entry.vol;
        topVolumeExercise = entry.name;
      }
    }

    const [y, m, d] = iso.split("-").map(Number);
    workoutRecords.push({
      date: iso,
      label: format(new Date(y, m - 1, d), "MMM d, yyyy"),
      totalVolumeKg: Math.round(totalVolumeKg),
      totalSets: daySets.length,
      heaviestWeightKg,
      heaviestExercise,
      topVolumeExercise,
      topVolumeKg: Math.round(topVolumeKg),
      prCount: prHighlights.length,
      prHighlights,
    });
  }

  const sumCalories = (dates: string[]) =>
    dates.reduce((acc, d) => acc + (calorieByDate.get(d) ?? 0), 0);
  const sumVolume = (dates: string[]) =>
    dates.reduce((acc, d) => acc + (volumeByDate.get(d) ?? 0), 0);

  let thisWeekWorkouts = 0;
  let lastWeekWorkouts = 0;
  for (const d of workoutDatesSet) {
    if (thisWeekSet.has(d)) thisWeekWorkouts += 1;
    if (lastWeekSet.has(d)) lastWeekWorkouts += 1;
  }

  const loggingStreakDays = computeLoggingStreak(loggedDatesSet, past90Dates);
  const hasAnyHistory =
    foodRows.length > 0 || workoutRows.length > 0 || weightRows.length > 0;

  return (
    <HomeDashboard
      userName={session.user.name}
      hasMemberAccess={access.hasMemberAccess}
      effectiveRole={access.effectiveRole}
      daysRemaining={access.daysRemaining}
      todayCalories={Math.round(calorieByDate.get(endDate) ?? 0)}
      calorieTarget={profile?.dailyCalorieTarget ?? null}
      todayProtein={Number((proteinByDate.get(endDate) ?? 0).toFixed(1))}
      proteinTarget={profile?.dailyProteinTargetG ?? null}
      todayCarbs={Number((carbsByDate.get(endDate) ?? 0).toFixed(1))}
      carbsTarget={profile?.dailyCarbsTargetG ?? null}
      todayFat={Number((fatByDate.get(endDate) ?? 0).toFixed(1))}
      fatTarget={profile?.dailyFatTargetG ?? null}
      todaySets={todaySets}
      todayVolumeKg={Math.round(volumeByDate.get(endDate) ?? 0)}
      loggingStreakDays={loggingStreakDays}
      weeklyWorkoutTarget={4}
      comparison={{
        thisWeekCalories: sumCalories(thisWeekDates),
        lastWeekCalories: sumCalories(lastWeekDates),
        thisWeekWorkouts,
        lastWeekWorkouts,
        thisWeekVolumeKg: sumVolume(thisWeekDates),
        lastWeekVolumeKg: sumVolume(lastWeekDates),
      }}
      chartData={chartData}
      workoutRecords={workoutRecords}
      todayIso={endDate}
      hasAnyHistory={hasAnyHistory}
    />
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-36 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeWelcome />
    </Suspense>
  );
}
