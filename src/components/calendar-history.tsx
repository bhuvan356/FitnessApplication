"use client";

import { useEffect, useState } from "react";
import { DayPicker } from "react-day-picker";
import { format } from "date-fns";
import { Dumbbell, Loader2, Utensils } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import "react-day-picker/style.css";

interface DayFood {
  id: string;
  mealType: string;
  foodName: string;
  calories: string;
  proteinG: string;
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
}: {
  initialMonth: string;
  initialDietDates: string[];
  initialWorkoutDates: string[];
}) {
  const [selected, setSelected] = useState<Date>(new Date());
  const [month, setMonth] = useState<Date>(parseIsoDate(`${initialMonth}-01`));
  const [dietDates, setDietDates] = useState<string[]>(initialDietDates);
  const [workoutDates, setWorkoutDates] =
    useState<string[]>(initialWorkoutDates);
  const [loadingDay, setLoadingDay] = useState(false);
  const [dayFoods, setDayFoods] = useState<DayFood[]>([]);
  const [daySets, setDaySets] = useState<DaySet[]>([]);

  useEffect(() => {
    const iso = toIsoDate(selected);
    const controller = new AbortController();

    async function loadDay() {
      setLoadingDay(true);
      try {
        const [dietRes, woRes] = await Promise.all([
          fetch(`/api/diet?date=${encodeURIComponent(iso)}`, {
            signal: controller.signal,
          }),
          fetch(`/api/workouts?date=${encodeURIComponent(iso)}`, {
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
      } catch {
        // Ignore aborted fetch
      } finally {
        setLoadingDay(false);
      }
    }

    loadDay();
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
  }

  const totalCalories = dayFoods.reduce(
    (sum, f) => sum + Number(f.calories),
    0
  );
  const totalProtein = dayFoods.reduce((sum, f) => sum + Number(f.proteinG), 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>History Calendar</CardTitle>
          <CardDescription>
            Select any date to view logged meals and workouts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <DayPicker
            mode="single"
            selected={selected}
            month={month}
            onMonthChange={handleMonthChange}
            onSelect={(day) => {
              if (day) setSelected(day);
            }}
            modifiers={{
              workout: workoutDates.map(parseIsoDate),
              diet: dietDates.map(parseIsoDate),
            }}
            modifiersStyles={{
              workout: { fontWeight: 700, textDecoration: "underline" },
              diet: { backgroundColor: "var(--accent)", borderRadius: "6px" },
            }}
          />
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span>Shaded = Diet logged</span>
            <span className="underline">Underlined = Workout logged</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>{format(selected, "MMMM d, yyyy")}</span>
            {loadingDay && <Loader2 className="h-4 w-4 animate-spin" />}
          </CardTitle>
          <CardDescription>
            {Math.round(totalCalories)} kcal · {totalProtein.toFixed(1)}g
            protein · {daySets.length} workout set(s)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Utensils className="h-4 w-4 text-muted-foreground" />
              Meals
            </h3>
            {dayFoods.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No meals logged on this date.
              </p>
            ) : (
              <ul className="divide-y text-sm">
                {dayFoods.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between py-2"
                  >
                    <div>
                      <span className="font-medium">{f.foodName}</span>{" "}
                      <span className="text-xs capitalize text-muted-foreground">
                        ({f.mealType})
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {f.calories} kcal · {f.proteinG}g P
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Dumbbell className="h-4 w-4 text-muted-foreground" />
              Workout Sets
            </h3>
            {daySets.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No workouts logged on this date.
              </p>
            ) : (
              <ul className="divide-y text-sm">
                {daySets.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="font-medium">
                      {s.exerciseName} · Set {s.setNumber}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {s.reps} reps @ {s.weightKg} kg
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
