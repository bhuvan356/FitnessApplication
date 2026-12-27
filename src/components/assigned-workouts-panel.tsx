"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  ClipboardList,
  Loader2,
  Save,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface PrescribedWorkoutExercise {
  exerciseId?: string | null;
  exerciseName: string;
  sets: number;
  reps: string;
  targetWeightKg?: number | null;
  notes?: string | null;
}

export interface ActualWorkoutExercise {
  exerciseId?: string | null;
  exerciseName: string;
  sets: number;
  reps: number;
  actualWeightKg: number | null;
  notes?: string | null;
}

export interface ClientAssignedWorkout {
  id: string;
  trainerName: string;
  title: string;
  scheduledDate: string | null;
  notes: string | null;
  exercises: PrescribedWorkoutExercise[];
  actualExercises?: ActualWorkoutExercise[] | null;
  isCompleted: boolean;
}

interface EditableExerciseDraft {
  reps: string;
  actualWeightKg: string;
}

function parseDefaultReps(repsText: string | number): string {
  const match = String(repsText ?? "").match(/\d+/);
  return match ? match[0] : "10";
}

function buildInitialDrafts(
  workouts: ClientAssignedWorkout[]
): Record<string, EditableExerciseDraft[]> {
  const map: Record<string, EditableExerciseDraft[]> = {};
  for (const w of workouts) {
    map[w.id] = w.exercises.map((ex, idx) => {
      const actual = w.actualExercises?.[idx];
      return {
        reps: actual ? String(actual.reps) : parseDefaultReps(ex.reps),
        actualWeightKg:
          actual && actual.actualWeightKg !== null
            ? String(actual.actualWeightKg)
            : ex.targetWeightKg !== null && ex.targetWeightKg !== undefined
              ? String(ex.targetWeightKg)
              : "",
      };
    });
  }
  return map;
}

export function AssignedWorkoutsPanel({
  initialWorkouts,
}: {
  initialWorkouts: ClientAssignedWorkout[];
}) {
  const [workouts, setWorkouts] =
    useState<ClientAssignedWorkout[]>(initialWorkouts);
  const [drafts, setDrafts] = useState<Record<string, EditableExerciseDraft[]>>(
    () => buildInitialDrafts(initialWorkouts)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredWorkouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return workouts;
    return workouts.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        (w.scheduledDate ?? "").toLowerCase().includes(q) ||
        w.exercises.some((ex) => ex.exerciseName.toLowerCase().includes(q))
    );
  }, [workouts, searchQuery]);

  if (workouts.length === 0) return null;

  function updateDraft(
    workoutId: string,
    exIdx: number,
    patch: Partial<EditableExerciseDraft>
  ) {
    setDrafts((prev) => ({
      ...prev,
      [workoutId]: (prev[workoutId] ?? []).map((row, idx) =>
        idx === exIdx ? { ...row, ...patch } : row
      ),
    }));
  }

  async function submitWorkoutState(
    w: ClientAssignedWorkout,
    nextCompleted: boolean
  ) {
    setBusyId(w.id);
    try {
      const exDrafts = drafts[w.id] ?? [];
      const actualExercises = w.exercises.map((ex, idx) => {
        const d = exDrafts[idx];
        const parsedWeight =
          d && d.actualWeightKg.trim() !== ""
            ? Number(d.actualWeightKg)
            : null;
        return {
          exerciseId: ex.exerciseId ?? null,
          exerciseName: ex.exerciseName,
          sets: ex.sets,
          reps: d?.reps?.trim() || parseDefaultReps(ex.reps),
          actualWeightKg:
            parsedWeight !== null &&
            Number.isFinite(parsedWeight) &&
            parsedWeight >= 0
              ? parsedWeight
              : null,
          notes: ex.notes ?? null,
        };
      });

      const res = await fetch(`/api/workouts/assigned/${w.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isCompleted: nextCompleted,
          actualExercises,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setWorkouts((prev) =>
          prev.map((item) =>
            item.id === w.id
              ? {
                  ...item,
                  isCompleted: nextCompleted,
                  actualExercises: json.workout?.actualExercises ?? null,
                }
              : item
          )
        );
        // Reload so WorkoutTracker immediately reflects the synced sets without duplicates
        window.location.reload();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="mb-6 border-[var(--brand-primary)]/40">
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ClipboardList className="h-5 w-5 text-primary" />
              Assigned by Your Trainer ({workouts.length})
            </CardTitle>
            <CardDescription>
              Enter your actual weight and reps below, then mark completed to
              sync once into your workout log, volume, PRs, and calendar.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assigned workouts..."
              className="h-8 pl-8 text-xs"
              aria-label="Search assigned workouts"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {filteredWorkouts.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No assigned workouts match &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
        ) : (
          filteredWorkouts.map((w) => {
            const exDrafts = drafts[w.id] ?? [];
            return (
              <div
                key={w.id}
                className={`space-y-3 rounded-lg border p-3.5 transition ${
                  w.isCompleted ? "bg-muted/30" : "bg-card"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">{w.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Assigned by {w.trainerName}
                      {w.scheduledDate ? ` · Scheduled: ${w.scheduledDate}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {w.isCompleted && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={busyId === w.id}
                        onClick={() => submitWorkoutState(w, true)}
                      >
                        {busyId === w.id ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="mr-1 h-3.5 w-3.5" />
                        )}
                        Update Actuals
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="xs"
                      variant={w.isCompleted ? "secondary" : "default"}
                      disabled={busyId === w.id}
                      onClick={() => submitWorkoutState(w, !w.isCompleted)}
                    >
                      {busyId === w.id ? (
                        <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                      ) : w.isCompleted ? (
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      ) : (
                        <Circle className="mr-1 h-3.5 w-3.5" />
                      )}
                      {w.isCompleted ? "Completed" : "Mark Completed"}
                    </Button>
                  </div>
                </div>
                {w.notes && (
                  <p className="text-xs text-muted-foreground">{w.notes}</p>
                )}

                <div className="space-y-2 border-t pt-2">
                  {w.exercises.map((ex, idx) => {
                    const draft = exDrafts[idx] ?? {
                      reps: parseDefaultReps(ex.reps),
                      actualWeightKg: "",
                    };
                    return (
                      <div
                        key={idx}
                        className="grid gap-2 rounded-md border bg-background/60 p-2.5 text-xs sm:grid-cols-12 sm:items-center"
                      >
                        <div className="sm:col-span-5">
                          <p className="font-medium text-foreground">
                            {ex.exerciseName}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Assigned: {ex.sets} × {ex.reps}
                            {ex.targetWeightKg !== null &&
                            ex.targetWeightKg !== undefined
                              ? ` @ ${ex.targetWeightKg} kg`
                              : " (weight optional)"}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:col-span-7">
                          <label className="space-y-1">
                            <span className="block text-[11px] text-muted-foreground">
                              Actual Weight (kg)
                            </span>
                            <Input
                              type="number"
                              min={0}
                              step="0.5"
                              placeholder="Optional kg"
                              value={draft.actualWeightKg}
                              onChange={(e) =>
                                updateDraft(w.id, idx, {
                                  actualWeightKg: e.target.value,
                                })
                              }
                              className="h-8 text-xs"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="block text-[11px] text-muted-foreground">
                              Actual Reps
                            </span>
                            <Input
                              type="number"
                              min={1}
                              max={500}
                              placeholder="Reps"
                              value={draft.reps}
                              onChange={(e) =>
                                updateDraft(w.id, idx, { reps: e.target.value })
                              }
                              className="h-8 text-xs"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
