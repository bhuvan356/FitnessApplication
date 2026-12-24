import { Suspense } from "react";
import Link from "next/link";
import { and, eq, gte, lte } from "drizzle-orm";
import { format } from "date-fns";
import { Calendar, CreditCard, Dumbbell, Tag, User, Utensils } from "lucide-react";
import { db } from "@/db";
import { foodLog, healthProfile, workoutSession, workoutSet } from "@/db/schema";
import { getServerSession } from "@/lib/auth-guards";
import { getPastIsoDates, getTodayIsoDate } from "@/lib/validators/tracking";
import {
  DashboardCharts,
  type DailyProgressPoint,
} from "@/components/dashboard-charts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const QUICK_LINKS = [
  {
    href: "/workout",
    title: "Workout",
    description: "Log exercises, sets, reps, and weights.",
    icon: Dumbbell,
  },
  {
    href: "/diet",
    title: "Diet",
    description: "Log breakfast, lunch, dinner, and snacks.",
    icon: Utensils,
  },
  {
    href: "/calendar",
    title: "Calendar",
    description: "Review your workout and diet history by date.",
    icon: Calendar,
  },
  {
    href: "/profile",
    title: "Profile",
    description: "Update health details and daily targets.",
    icon: User,
  },
  {
    href: "/pricing",
    title: "Pricing",
    description: "Compare available plans and features.",
    icon: Tag,
  },
  {
    href: "/payments",
    title: "Payments",
    description: "Complete your payment securely.",
    icon: CreditCard,
  },
];

async function HomeWelcome() {
  const session = await getServerSession();

  if (!session) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              Track your training and nutrition
            </h1>
            <p className="mt-1 text-muted-foreground">
              Log workouts, track daily meals, and view your full calendar
              history in one place.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/login">
              <Button variant="outline">Log in</Button>
            </Link>
            <Link href="/signup">
              <Button>Get started</Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="group">
                <Card className="h-full transition-colors group-hover:border-foreground/30">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      {item.title}
                    </CardTitle>
                    <CardDescription>{item.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <span className="text-sm font-medium text-foreground underline-offset-4 group-hover:underline">
                      Open {item.title}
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
  const pastDates = getPastIsoDates(7);
  const startDate = pastDates[0];
  const endDate = getTodayIsoDate();

  const [foodRows, sessionRows, [profile]] = await Promise.all([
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
          gte(foodLog.loggedDate, startDate),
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
          gte(workoutSession.loggedDate, startDate),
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

  const setRows =
    sessionRows.length > 0
      ? await db
          .select({
            workoutSessionId: workoutSet.workoutSessionId,
            reps: workoutSet.reps,
            weightKg: workoutSet.weightKg,
          })
          .from(workoutSet)
          .where(eq(workoutSet.userId, userId))
      : [];

  const calorieByDate = new Map<string, number>();
  const proteinByDate = new Map<string, number>();
  for (const row of foodRows) {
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
  let todaySets = 0;
  for (const s of setRows) {
    const loggedDate = sessionDateById.get(s.workoutSessionId);
    if (!loggedDate) continue;
    const vol = s.reps * Number(s.weightKg);
    volumeByDate.set(loggedDate, (volumeByDate.get(loggedDate) ?? 0) + vol);
    if (loggedDate === endDate) todaySets += 1;
  }

  const chartData: DailyProgressPoint[] = pastDates.map((iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return {
      date: iso,
      label: format(new Date(y, m - 1, d), "EEE"),
      calories: Math.round(calorieByDate.get(iso) ?? 0),
      volumeKg: Math.round(volumeByDate.get(iso) ?? 0),
    };
  });

  const todayCalories = Math.round(calorieByDate.get(endDate) ?? 0);
  const todayProtein = Number((proteinByDate.get(endDate) ?? 0).toFixed(1));
  const todayVolume = Math.round(volumeByDate.get(endDate) ?? 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Welcome back, {session.user.name}
          </h1>
          <p className="mt-1 text-muted-foreground">
            Here is your summary for today and the past 7 days.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/diet">
            <Button variant="outline" size="sm">
              Log meal
            </Button>
          </Link>
          <Link href="/workout">
            <Button size="sm">Log workout</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Today&apos;s Calories</CardDescription>
            <CardTitle className="text-2xl">
              {todayCalories}
              {profile?.dailyCalorieTarget
                ? ` / ${profile.dailyCalorieTarget}`
                : ""}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                kcal
              </span>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Today&apos;s Protein</CardDescription>
            <CardTitle className="text-2xl">
              {todayProtein}
              {profile?.dailyProteinTargetG
                ? ` / ${profile.dailyProteinTargetG}`
                : ""}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                g
              </span>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Today&apos;s Workout</CardDescription>
            <CardTitle className="text-2xl">
              {todaySets} sets{" "}
              <span className="text-sm font-normal text-muted-foreground">
                ({todayVolume} kg)
              </span>
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <DashboardCharts data={chartData} />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <h1 className="text-3xl font-bold tracking-tight">
            Fitness Application
          </h1>
          <p className="text-muted-foreground">Loading your dashboard...</p>
        </div>
      }
    >
      <HomeWelcome />
    </Suspense>
  );
}
