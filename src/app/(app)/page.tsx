import { Suspense } from "react";
import Link from "next/link";
import { and, eq, gte, inArray, lte } from "drizzle-orm";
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
import { foodLog, healthProfile, workoutSession, workoutSet } from "@/db/schema";
import { getServerSession } from "@/lib/auth-guards";
import { getUserAccessState } from "@/lib/subscriptions";
import { getPastIsoDates, getTodayIsoDate } from "@/lib/validators/tracking";
import { type DailyProgressPoint } from "@/components/dashboard-charts";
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
        <div className="flex flex-col gap-5 rounded-2xl border border-[var(--brand-sand)]/60 bg-card p-6 shadow-xs sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="max-w-xl space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-coral)] px-3 py-1 text-xs font-semibold text-[#111111]">
              <Sparkles className="h-3.5 w-3.5" />
              Elev8 Fitness
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Track your training and nutrition with clarity
            </h1>
            <p className="text-muted-foreground">
              Build unstoppable streaks with real-data progress rings, weekly
              comparisons, and a distraction-free workout and diet log.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/login">
              <Button variant="outline">Log in</Button>
            </Link>
            <Link href="/signup">
              <Button variant="coral">Get started</Button>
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
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-slate-soft)] px-2 py-0.5 text-[11px] font-semibold text-[#111111]">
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
  const past30Dates = getPastIsoDates(30);
  const start30 = past30Dates[0];
  const endDate = getTodayIsoDate();
  const thisWeekDates = past30Dates.slice(-7);
  const lastWeekDates = past30Dates.slice(-14, -7);
  const thisWeekSet = new Set(thisWeekDates);
  const lastWeekSet = new Set(lastWeekDates);

  const [access, foodRows, sessionRows, [profile]] = await Promise.all([
    getUserAccessState(userId),
    db
      .select({
        loggedDate: foodLog.loggedDate,
        calories: foodLog.calories,
        proteinG: foodLog.proteinG,
      })
      .from(foodLog)
      .where(
        and(
          eq(foodLog.userId, userId),
          gte(foodLog.loggedDate, start30),
          lte(foodLog.loggedDate, endDate)
        )
      ),
    db
      .select({
        id: workoutSession.id,
        loggedDate: workoutSession.loggedDate,
      })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, userId),
          gte(workoutSession.loggedDate, start30),
          lte(workoutSession.loggedDate, endDate)
        )
      ),
    db
      .select({
        dailyCalorieTarget: healthProfile.dailyCalorieTarget,
        dailyProteinTargetG: healthProfile.dailyProteinTargetG,
      })
      .from(healthProfile)
      .where(eq(healthProfile.userId, userId))
      .limit(1),
  ]);

  const sessionDateById = new Map(sessionRows.map((s) => [s.id, s.loggedDate]));
  const sessionIds = sessionRows.map((s) => s.id);

  const setRows =
    sessionIds.length > 0
      ? await db
          .select({
            workoutSessionId: workoutSet.workoutSessionId,
            reps: workoutSet.reps,
            weightKg: workoutSet.weightKg,
          })
          .from(workoutSet)
          .where(
            and(
              eq(workoutSet.userId, userId),
              inArray(workoutSet.workoutSessionId, sessionIds)
            )
          )
      : [];

  const calorieByDate = new Map<string, number>();
  const proteinByDate = new Map<string, number>();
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
  }

  const volumeByDate = new Map<string, number>();
  const workoutDatesSet = new Set<string>();
  let todaySets = 0;

  for (const s of sessionRows) {
    loggedDatesSet.add(s.loggedDate);
    workoutDatesSet.add(s.loggedDate);
  }

  for (const s of setRows) {
    const loggedDate = sessionDateById.get(s.workoutSessionId);
    if (!loggedDate) continue;
    const vol = s.reps * Number(s.weightKg);
    volumeByDate.set(loggedDate, (volumeByDate.get(loggedDate) ?? 0) + vol);
    if (loggedDate === endDate) todaySets += 1;
  }

  const chartData: DailyProgressPoint[] = thisWeekDates.map((iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return {
      date: iso,
      label: format(new Date(y, m - 1, d), "EEE"),
      calories: Math.round(calorieByDate.get(iso) ?? 0),
      volumeKg: Math.round(volumeByDate.get(iso) ?? 0),
    };
  });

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

  const loggingStreakDays = computeLoggingStreak(loggedDatesSet, past30Dates);
  const hasAnyHistory = foodRows.length > 0 || sessionRows.length > 0;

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
