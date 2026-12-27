"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { addMonths, format, isSameDay, subMonths } from "date-fns";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Loader2,
  Scale,
  Utensils,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buildCalendarMonthGrid } from "@/lib/calendar-grid";

interface DayFood {
  id: string;
  mealType: string;
  foodName: string;
  servings?: string;
  calories: string;
  proteinG: string;
  carbsG?: string;
  fatG?: string;
}

interface DaySet {
  id: string;
  exerciseName: string;
  setNumber: number;
  reps: number;
  weightKg: string;
}

function toIsoDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function toMonthKey(d: Date): string {
  return format(d, "yyyy-MM");
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function CalendarHistory({
  initialMonth,
  initialDietDates,
  initialWorkoutDates,
  initialWeightDates = [],
}: {
  initialMonth: string;
  initialDietDates: string[];
  initialWorkoutDates: string[];
  initialWeightDates?: string[];
}) {
  const [selected, setSelected] = useState<Date>(new Date());
  const [month, setMonth] = useState<Date>(parseIsoDate(`${initialMonth}-01`));
  const [dietDates, setDietDates] = useState<string[]>(initialDietDates);
  const [workoutDates, setWorkoutDates] =
    useState<string[]>(initialWorkoutDates);
  const [weightDates, setWeightDates] = useState<string[]>(initialWeightDates);
  const [loadingDay, setLoadingDay] = useState(false);
  const [dayFoods, setDayFoods] = useState<DayFood[]>([]);
  const [daySets, setDaySets] = useState<DaySet[]>([]);
  const [dayWeightKg, setDayWeightKg] = useState<number | null>(null);

  useEffect(() => {
    const iso = toIsoDate(selected);
    const controller = new AbortController();

    async function loadDay() {
      setLoadingDay(true);
      try {
        const [dietRes, woRes, bwRes] = await Promise.all([
          fetch(`/api/diet?date=${encodeURIComponent(iso)}`, {
            signal: controller.signal,
          }),
          fetch(`/api/workouts?date=${encodeURIComponent(iso)}`, {
            signal: controller.signal,
          }),
          fetch(`/api/bodyweight?days=90`, {
            signal: controller.signal,
          }),
        ]);
        if (dietRes.ok) {
          const dietJson = await dietRes.json();
          setDayFoods(dietJson.entries ?? []);
        }
        if (woRes.ok) {
          const woJson = await woRes.json();
          setDaySets(woJson.sets ?? []);
        }
        if (bwRes.ok) {
          const bwJson = await bwRes.json();
          const match = (
            bwJson.logs as Array<{ loggedDate: string; weightKg: number }> | undefined
          )?.find((l) => l.loggedDate === iso);
          setDayWeightKg(match ? Number(match.weightKg) : null);
        }
      } catch {
        // Ignore aborted fetch
      } finally {
        setLoadingDay(false);
      }
    }

    void loadDay();
    return () => controller.abort();
  }, [selected]);

  async function handleMonthChange(nextMonth: Date) {
    setMonth(nextMonth);
    const key = toMonthKey(nextMonth);
    const res = await fetch(`/api/calendar?month=${encodeURIComponent(key)}`);
    if (!res.ok) return;
    const json = await res.json();
    setDietDates(json.dietDates ?? []);
    setWorkoutDates(json.workoutDates ?? []);
    setWeightDates(json.weightDates ?? []);
  }

  function handleJumpToday() {
    const today = new Date();
    setSelected(today);
    if (toMonthKey(today) !== toMonthKey(month)) {
      void handleMonthChange(today);
    }
  }

  const totalCalories = dayFoods.reduce(
    (sum, f) => sum + Number(f.calories || 0),
    0
  );
  const totalProtein = dayFoods.reduce(
    (sum, f) => sum + Number(f.proteinG || 0),
    0
  );
  const totalCarbs = dayFoods.reduce(
    (sum, f) => sum + Number(f.carbsG || 0),
    0
  );
  const totalFat = dayFoods.reduce((sum, f) => sum + Number(f.fatG || 0), 0);
  const totalVolumeKg = daySets.reduce(
    (sum, s) => sum + Number(s.reps || 0) * Number(s.weightKg || 0),
    0
  );

  const groupedSets = useMemo(() => {
    const map = new Map<string, DaySet[]>();
    for (const s of daySets) {
      const list = map.get(s.exerciseName) ?? [];
      list.push(s);
      map.set(s.exerciseName, list);
    }
    return Array.from(map.entries());
  }, [daySets]);

  const calendarWeeks = useMemo(
    () =>
      buildCalendarMonthGrid(
        month,
        new Set(workoutDates),
        new Set(dietDates),
        new Set(weightDates)
      ),
    [month, workoutDates, dietDates, weightDates]
  );

  return (
    <div className="space-y-6">
      {/* Monthly Overview Pills */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-[var(--brand-primary)]/40">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Workout Days ({format(month, "MMM")})
              </p>
              <p className="stat-num text-2xl font-bold">
                {workoutDates.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-primary)] text-white">
              <Dumbbell className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-[var(--brand-secondary)]">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Diet Days ({format(month, "MMM")})
              </p>
              <p className="stat-num text-2xl font-bold">
                {dietDates.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-secondary)] text-[#111111]">
              <Utensils className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-[var(--brand-secondary-light)]">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Weigh-ins ({format(month, "MMM")})
              </p>
              <p className="stat-num text-2xl font-bold">
                {weightDates.length}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-secondary-light)] text-[#111111]">
              <Scale className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Split Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Calendar Picker Card */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CalendarDays className="h-5 w-5 text-primary" />
                {format(month, "MMMM yyyy")}
              </CardTitle>
              <CardDescription>
                Pick a day to inspect meals, sets, and weigh-ins
              </CardDescription>
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleJumpToday}
            >
              Today
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <div className="w-full rounded-xl border bg-background p-3">
              {/* Month navigation bar */}
              <div className="mb-3 flex items-center justify-between">
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-label="Previous month"
                  onClick={() => void handleMonthChange(subMonths(month, 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-semibold">
                  {format(month, "MMMM yyyy")}
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-label="Next month"
                  onClick={() => void handleMonthChange(addMonths(month, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              {/* Weekday headers */}
              <div
                className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-muted-foreground"
                aria-hidden="true"
              >
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                  <div key={day} className="py-1">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar week rows with continuous #517891 streak bands */}
              <div
                role="grid"
                aria-label={`${format(month, "MMMM yyyy")} activity calendar`}
                className="space-y-1.5"
              >
                {calendarWeeks.map((week, wIdx) => (
                  <div
                    key={wIdx}
                    role="row"
                    className="grid grid-cols-7 items-center"
                  >
                    {week.map((cell) => {
                      const isSelected = isSameDay(cell.date, selected);
                      const bandPositionClass =
                        cell.connectLeft && cell.connectRight
                          ? "left-0 right-0"
                          : !cell.connectLeft && cell.connectRight
                            ? "left-[calc(50%-18px)] right-0 rounded-l-full"
                            : cell.connectLeft && !cell.connectRight
                              ? "left-0 right-[calc(50%-18px)] rounded-r-full"
                              : "";

                      return (
                        <div
                          key={cell.iso}
                          role="gridcell"
                          aria-selected={isSelected}
                          className="relative flex h-10 items-center justify-center"
                        >
                          {cell.inStreak && (
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute top-1/2 h-9 -translate-y-1/2 bg-[#517891] ${bandPositionClass}`}
                            />
                          )}
                          {cell.inCurrentMonth ? (
                            <button
                              type="button"
                              onClick={() => setSelected(cell.date)}
                              aria-label={cell.ariaLabel}
                              aria-pressed={isSelected}
                              className={`stat-num relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground ${
                                cell.status === "both"
                                  ? "bg-[var(--brand-primary)] font-semibold text-white"
                                  : cell.status === "single"
                                    ? "border-2 border-[var(--brand-primary)] bg-background font-semibold text-foreground"
                                    : "text-foreground hover:bg-muted"
                              } ${
                                isSelected
                                  ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                                  : ""
                              }`}
                            >
                              <span>{cell.dayNumber}</span>
                            </button>
                          ) : (
                            <span
                              className="stat-num flex h-9 w-9 items-center justify-center text-xs text-muted-foreground/40"
                              aria-hidden="true"
                            >
                              {cell.dayNumber}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div
              className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground"
              aria-label="Calendar legend"
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-3.5 w-3.5 rounded-full bg-[#517891]"
                  aria-hidden="true"
                />
                Workout &amp; diet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-3.5 w-3.5 rounded-full border-2 border-[#517891] bg-background"
                  aria-hidden="true"
                />
                Workout or diet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-3.5 w-7 rounded-full bg-[#517891]"
                  aria-hidden="true"
                />
                Streak
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Selected Day Breakdown Card */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b pb-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <span>{format(selected, "EEEE, MMMM d, yyyy")}</span>
                {loadingDay && <Loader2 className="h-4 w-4 animate-spin" />}
              </CardTitle>
              <CardDescription>
                Daily training, nutrition, and bodyweight snapshot
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Link
                href="/workout"
                className={buttonVariants({ variant: "outline", size: "xs" })}
              >
                <Dumbbell className="mr-1 h-3.5 w-3.5" />
                Log Workout
              </Link>
              <Link
                href="/diet"
                className={buttonVariants({ variant: "outline", size: "xs" })}
              >
                <Utensils className="mr-1 h-3.5 w-3.5" />
                Log Meal
              </Link>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-5">
            {/* Day KPI Strip */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Flame className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  Calories &amp; Macros
                </p>
                <p className="stat-num mt-1 text-lg font-bold">
                  {Math.round(totalCalories).toLocaleString()} kcal
                </p>
                <p className="stat-num text-[11px] text-muted-foreground">
                  P {totalProtein.toFixed(1)}g · C {totalCarbs.toFixed(1)}g · F{" "}
                  {totalFat.toFixed(1)}g
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Dumbbell className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  Workout Volume
                </p>
                <p className="stat-num mt-1 text-lg font-bold">
                  {Math.round(totalVolumeKg).toLocaleString()} kg
                </p>
                <p className="stat-num text-[11px] text-muted-foreground">
                  {daySets.length} set{daySets.length === 1 ? "" : "s"} across{" "}
                  {groupedSets.length} exercise
                  {groupedSets.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Scale className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  Bodyweight
                </p>
                <p className="stat-num mt-1 text-lg font-bold">
                  {dayWeightKg !== null ? `${dayWeightKg} kg` : "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {dayWeightKg !== null ? "Logged weigh-in" : "No weigh-in"}
                </p>
              </div>
            </div>

            {/* Meals Section */}
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Utensils className="h-4 w-4 text-[var(--brand-primary)]" />
                Meals ({dayFoods.length})
              </h3>
              {dayFoods.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No meals logged on this date.
                </div>
              ) : (
                <ul className="divide-y rounded-lg border text-sm">
                  {dayFoods.map((f) => (
                    <li
                      key={f.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div>
                        <span className="font-medium">{f.foodName}</span>
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] capitalize text-muted-foreground">
                          {f.mealType}
                        </span>
                      </div>
                      <span className="text-xs font-medium text-muted-foreground">
                        {Math.round(Number(f.calories))} kcal · P{" "}
                        {Number(f.proteinG).toFixed(1)}g
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Workouts Section */}
            <div className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Dumbbell className="h-4 w-4 text-[var(--brand-primary)]" />
                Workouts ({daySets.length} sets)
              </h3>
              {groupedSets.length === 0 ? (
                <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No workouts logged on this date.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {groupedSets.map(([exName, sets]) => {
                    const exVol = sets.reduce(
                      (acc, s) => acc + s.reps * Number(s.weightKg || 0),
                      0
                    );
                    return (
                      <div key={exName} className="rounded-lg border p-3">
                        <div className="mb-1.5 flex items-center justify-between text-sm">
                          <span className="font-semibold">{exName}</span>
                          <span className="text-xs text-muted-foreground">
                            {Math.round(exVol).toLocaleString()} kg total
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {sets.map((s) => (
                            <span
                              key={s.id}
                              className="rounded-md bg-muted/60 px-2 py-1 text-xs"
                            >
                              Set {s.setNumber}:{" "}
                              <strong>{s.weightKg} kg</strong> × {s.reps}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
