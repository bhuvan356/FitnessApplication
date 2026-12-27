"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Dumbbell,
  Flame,
  Lock,
  Minus,
  Sparkles,
  Trophy,
  Utensils,
} from "lucide-react";
import type {
  DailyProgressPoint,
  WorkoutDayRecord,
} from "@/components/dashboard-charts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const DashboardCharts = dynamic(
  () =>
    import("@/components/dashboard-charts").then((m) => m.DashboardCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    ),
  }
);

export interface WeeklyComparison {
  thisWeekCalories: number;
  lastWeekCalories: number;
  thisWeekWorkouts: number;
  lastWeekWorkouts: number;
  thisWeekVolumeKg: number;
  lastWeekVolumeKg: number;
}

export interface HomeDashboardProps {
  userName: string;
  hasMemberAccess: boolean;
  effectiveRole: "visitor" | "member" | "trainer" | "admin";
  daysRemaining: number | null;
  todayCalories: number;
  calorieTarget: number | null;
  todayProtein: number;
  proteinTarget: number | null;
  todayCarbs: number;
  carbsTarget: number | null;
  todayFat: number;
  fatTarget: number | null;
  todaySets: number;
  todayVolumeKg: number;
  loggingStreakDays: number;
  weeklyWorkoutTarget: number;
  comparison: WeeklyComparison;
  chartData: DailyProgressPoint[];
  workoutRecords: WorkoutDayRecord[];
  todayIso: string;
  hasAnyHistory: boolean;
}

function MacroProgressBar({
  label,
  value,
  target,
  unit,
}: {
  label: string;
  value: number;
  target: number | null;
  unit: string;
}) {
  const hasTarget = target !== null && target > 0;
  const rawPct = hasTarget ? Math.round((value / target) * 100) : 0;
  const fillPct = Math.min(100, rawPct);
  const atOrOverLimit = hasTarget && value >= target;
  const isOver = hasTarget && value > target;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium">{label}</span>
        <div className="flex items-center gap-2">
          <span className="stat-num text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">
              {Number.isInteger(value) ? value.toLocaleString() : value.toFixed(1)}
            </span>
            {hasTarget ? ` / ${target.toLocaleString()} ${unit}` : ` ${unit}`}
          </span>
          {atOrOverLimit && (
            <span className="rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-[11px] font-semibold text-[#111111]">
              {isOver ? "Over limit" : "Limit reached"}
            </span>
          )}
        </div>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} progress`}
        aria-valuenow={hasTarget ? fillPct : 0}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--brand-secondary-light)] bg-[var(--brand-surface)]"
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${hasTarget ? fillPct : 0}%`,
            backgroundColor: atOrOverLimit
              ? "var(--brand-highlight)"
              : "var(--brand-primary)",
          }}
        />
      </div>
      <div className="stat-num flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          {hasTarget ? `${rawPct}% of daily limit` : "Set target in Profile"}
        </span>
        {hasTarget && (
          <span>
            {isOver
              ? `+${(value - target).toFixed(unit === "kcal" ? 0 : 1)} ${unit} over`
              : `${Math.max(0, target - value).toFixed(unit === "kcal" ? 0 : 1)} ${unit} left`}
          </span>
        )}
      </div>
    </div>
  );
}

const MOTIVATIONAL_LINES = [
  "Consistency beats intensity — one logged meal or set keeps the chain alive.",
  "Small daily wins compound into unmistakable results.",
  "You don't need a perfect day; you just need a tracked day.",
  "Every rep and every gram of protein is a vote for your stronger self.",
  "Show up, log the work, and let the data prove your progress.",
];

function subscribeNoop() {
  return () => {};
}

function getClientGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function useTimeGreeting(): string {
  return useSyncExternalStore(
    subscribeNoop,
    getClientGreeting,
    () => "Welcome back"
  );
}

function CountUpNumber({
  value,
  decimals = 0,
  suffix = "",
}: {
  value: number;
  decimals?: number;
  suffix?: string;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || value === 0) {
      return;
    }

    let frame = 0;
    const duration = 650;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      } else {
        setDisplay(value);
      }
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const shown = value === 0 ? 0 : display;
  const formatted =
    decimals > 0
      ? shown.toFixed(decimals)
      : Math.round(shown).toLocaleString();

  return (
    <span>
      {formatted}
      {suffix}
    </span>
  );
}

function ProgressRing({
  label,
  valueLabel,
  subLabel,
  percent,
  strokeColor,
}: {
  label: string;
  valueLabel: string;
  subLabel: string;
  percent: number;
  strokeColor: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-24 w-24 shrink-0">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#d6eeff"
            strokeWidth="10"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="stat-num text-sm font-bold text-foreground">{clamped}%</span>
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="stat-num mt-0.5 text-xl font-bold text-foreground">{valueLabel}</p>
        <p className="text-xs text-muted-foreground">{subLabel}</p>
      </div>
    </div>
  );
}

function DeltaBadge({
  current,
  previous,
  unit = "",
}: {
  current: number;
  previous: number;
  unit?: string;
}) {
  const diff = current - previous;
  if (diff === 0) {
    return (
      <span className="stat-num inline-flex items-center gap-1 rounded-full bg-[var(--brand-surface)] border border-[var(--brand-secondary)] px-2 py-0.5 text-xs font-semibold text-[#111111]">
        <Minus className="h-3 w-3" />
        Same as last week
      </span>
    );
  }
  const positive = diff > 0;
  return (
    <span
      className={
        positive
          ? "stat-num inline-flex items-center gap-1 rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-xs font-semibold text-[#111111]"
          : "stat-num inline-flex items-center gap-1 rounded-full bg-[var(--brand-secondary-light)] px-2 py-0.5 text-xs font-semibold text-[#111111]"
      }
    >
      {positive ? (
        <ArrowUpRight className="h-3.5 w-3.5" />
      ) : (
        <ArrowDownRight className="h-3.5 w-3.5" />
      )}
      {positive ? "+" : ""}
      {Math.round(diff).toLocaleString()}
      {unit} vs last week
    </span>
  );
}

export function HomeDashboard(props: HomeDashboardProps) {
  const greeting = useTimeGreeting();
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setLineIdx((prev) => (prev + 1) % MOTIVATIONAL_LINES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  const caloriePct =
    props.calorieTarget && props.calorieTarget > 0
      ? (props.todayCalories / props.calorieTarget) * 100
      : props.todayCalories > 0
      ? 100
      : 0;

  const workoutPct =
    props.weeklyWorkoutTarget > 0
      ? (props.comparison.thisWeekWorkouts / props.weeklyWorkoutTarget) * 100
      : 0;

  return (
    <div className="content-handoff space-y-6">
      {/* Greeting & Streak Hero */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--brand-primary-hover)] bg-[var(--brand-primary)] p-6 text-white shadow-xs sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-coral)] px-3 py-1 text-xs font-semibold text-[#111111]">
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span className="stat-num">
                <CountUpNumber value={props.loggingStreakDays} />-day logging streak
              </span>
            </span>
            {props.hasMemberAccess && props.daysRemaining !== null && (
              <span className="stat-num inline-flex items-center gap-1 rounded-full bg-[var(--brand-secondary-light)] px-2.5 py-1 text-xs font-semibold text-[#111111]">
                <Trophy className="h-3.5 w-3.5 text-[#111111]" />
                {props.daysRemaining}d left in membership
              </span>
            )}
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {greeting}, {props.userName}
          </h1>

          <button
            type="button"
            onClick={() =>
              setLineIdx((prev) => (prev + 1) % MOTIVATIONAL_LINES.length)
            }
            className="text-left text-sm text-white/90 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            title="Click for another motivational line"
          >
            &ldquo;{MOTIVATIONAL_LINES[lineIdx]}&rdquo;
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {props.hasMemberAccess ? (
            <>
              <Link href="/diet">
                <Button variant="slate" size="sm">
                  <Utensils className="h-4 w-4" />
                  Log meal
                </Button>
              </Link>
              <Link href="/workout">
                <Button variant="hero" size="sm">
                  <Dumbbell className="h-4 w-4" />
                  Log workout
                </Button>
              </Link>
            </>
          ) : (
            <Link href="/payments">
              <Button variant="coral" size="default">
                <Sparkles className="h-4 w-4" />
                Upgrade to Member
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Visitor Upgrade Prompt */}
      {!props.hasMemberAccess && (
        <Card className="border-2 border-[var(--brand-secondary)] bg-card">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Lock className="h-4 w-4 text-[var(--brand-primary)]" />
                Unlock Workout, Diet &amp; Calendar Tracking
              </CardTitle>
              <CardDescription>
                You&apos;re currently on a free Visitor account. Upgrade to Member
                for full logging access—any previous history is safely preserved.
              </CardDescription>
            </div>
            <div className="flex shrink-0 gap-2">
              <Link href="/pricing">
                <Button variant="outline" size="sm">
                  View Pricing
                </Button>
              </Link>
              <Link href="/payments">
                <Button variant="coral" size="sm">
                  Upgrade now
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>
      )}

      {/* Friendly Empty State when no real logs exist yet */}
      {!props.hasAnyHistory ? (
        <Card className="border-dashed border-[var(--brand-sand)] bg-card">
          <CardContent className="flex flex-col items-center py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-slate-soft)] text-[var(--brand-earth)]">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-2xl font-bold">Your canvas is ready</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Once you log your first meal or workout set, your live streaks,
              progress rings, and weekly comparisons will appear here automatically.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {props.hasMemberAccess ? (
                <>
                  <Link href="/workout">
                    <Button>Log first workout</Button>
                  </Link>
                  <Link href="/diet">
                    <Button variant="secondary">Log first meal</Button>
                  </Link>
                </>
              ) : (
                <Link href="/payments">
                  <Button variant="coral">Unlock Member Tracking</Button>
                </Link>
              )}
              <Link href="/profile">
                <Button variant="outline">Set daily targets</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Count-up Stat Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Today&apos;s Calories</CardDescription>
                <CardTitle className="stat-num text-3xl font-bold">
                  <CountUpNumber value={props.todayCalories} />
                  {props.calorieTarget ? (
                    <span className="text-base font-normal text-muted-foreground">
                      {" "}
                      / {props.calorieTarget.toLocaleString()} kcal
                    </span>
                  ) : (
                    <span className="text-base font-normal text-muted-foreground">
                      {" "}
                      kcal
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Today&apos;s Protein</CardDescription>
                <CardTitle className="stat-num text-3xl font-bold">
                  <CountUpNumber value={props.todayProtein} decimals={1} />
                  {props.proteinTarget ? (
                    <span className="text-base font-normal text-muted-foreground">
                      {" "}
                      / {props.proteinTarget} g
                    </span>
                  ) : (
                    <span className="text-base font-normal text-muted-foreground">
                      {" "}
                      g
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Today&apos;s Workout</CardDescription>
                <CardTitle className="stat-num text-3xl font-bold">
                  <CountUpNumber value={props.todaySets} />{" "}
                  <span className="text-base font-normal text-muted-foreground">
                    sets ({Math.round(props.todayVolumeKg).toLocaleString()} kg)
                  </span>
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {/* Progress Rings + This Week vs Last Week */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Progress Rings</CardTitle>
                <CardDescription>
                  Live daily calorie target &amp; weekly workout consistency
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6 sm:grid-cols-2">
                <ProgressRing
                  label="Daily Calories"
                  valueLabel={`${Math.round(props.todayCalories).toLocaleString()} kcal`}
                  subLabel={
                    props.calorieTarget
                      ? props.todayCalories > props.calorieTarget
                        ? `Over target (${props.calorieTarget.toLocaleString()} kcal)`
                        : props.todayCalories === props.calorieTarget
                        ? `Target reached (${props.calorieTarget.toLocaleString()} kcal)`
                        : `Target: ${props.calorieTarget.toLocaleString()} kcal`
                      : "Set target in Profile"
                  }
                  percent={caloriePct}
                  strokeColor={
                    props.calorieTarget && props.todayCalories >= props.calorieTarget
                      ? "#57B9FF"
                      : "#517891"
                  }
                />
                <ProgressRing
                  label="Weekly Workouts"
                  valueLabel={`${props.comparison.thisWeekWorkouts} / ${props.weeklyWorkoutTarget}`}
                  subLabel={
                    workoutPct >= 100
                      ? "Weekly goal reached"
                      : "Sessions logged this week"
                  }
                  percent={workoutPct}
                  strokeColor={workoutPct >= 100 ? "#57B9FF" : "#517891"}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-xl">This Week vs Last Week</CardTitle>
                <CardDescription>
                  Rolling 7-day totals compared with the previous 7 days
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Total Calories (7d)
                    </p>
                    <p className="stat-num text-lg font-bold">
                      {Math.round(props.comparison.thisWeekCalories).toLocaleString()}{" "}
                      kcal
                    </p>
                  </div>
                  <DeltaBadge
                    current={props.comparison.thisWeekCalories}
                    previous={props.comparison.lastWeekCalories}
                    unit=" kcal"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Workout Sessions (7d)
                    </p>
                    <p className="stat-num text-lg font-bold">
                      {props.comparison.thisWeekWorkouts} session
                      {props.comparison.thisWeekWorkouts === 1 ? "" : "s"}
                    </p>
                  </div>
                  <DeltaBadge
                    current={props.comparison.thisWeekWorkouts}
                    previous={props.comparison.lastWeekWorkouts}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Lifted Volume (7d)
                    </p>
                    <p className="stat-num text-lg font-bold">
                      {Math.round(props.comparison.thisWeekVolumeKg).toLocaleString()}{" "}
                      kg
                    </p>
                  </div>
                  <DeltaBadge
                    current={props.comparison.thisWeekVolumeKg}
                    previous={props.comparison.lastWeekVolumeKg}
                    unit=" kg"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Color-Adaptive Calorie & Macro Progress Bars */}
          <Card>
            <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-xl">
                  Today&apos;s Diet &amp; Macro Progress
                </CardTitle>
                <CardDescription>
                  Bars highlight in bright blue with a status badge when you reach or exceed your daily limit
                </CardDescription>
              </div>
              <Link
                href="/profile"
                className="text-xs font-medium text-[var(--brand-link)] underline-offset-4 hover:underline"
              >
                Edit targets
              </Link>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <MacroProgressBar
                label="Calories"
                value={props.todayCalories}
                target={props.calorieTarget}
                unit="kcal"
              />
              <MacroProgressBar
                label="Protein"
                value={props.todayProtein}
                target={props.proteinTarget}
                unit="g"
              />
              <MacroProgressBar
                label="Carbs"
                value={props.todayCarbs}
                target={props.carbsTarget}
                unit="g"
              />
              <MacroProgressBar
                label="Fat"
                value={props.todayFat}
                target={props.fatTarget}
                unit="g"
              />
            </CardContent>
          </Card>

          <DashboardCharts
            data={props.chartData}
            workoutRecords={props.workoutRecords}
            hasMemberAccess={props.hasMemberAccess}
            todayIso={props.todayIso}
          />
        </>
      )}
    </div>
  );
}
