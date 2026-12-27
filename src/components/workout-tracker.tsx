"use client";

import { useEffect, useState } from "react";
import { AlertCircle, History, Loader2, Medal, Plus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";
import { SaveProgressButton } from "@/components/ui/save-progress-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  LibrarySearch,
  type SearchExerciseResult,
} from "@/components/library-search";

export interface WorkoutSetRow {
  id: string;
  exerciseName: string;
  setNumber: number;
  reps: number;
  weightKg: string;
  rpe: string | null;
  isPR?: boolean;
  prReason?: string | null;
}

interface PreviousRecord {
  lastDate: string;
  lastWeightKg: number;
  lastReps: number;
  bestWeightKg: number;
  bestRepsAtMaxWeight: number;
  bestVolumeKg: number;
}

export function WorkoutTracker({
  initialDate,
  initialSets,
}: {
  initialDate: string;
  initialSets: WorkoutSetRow[];
}) {
  const [date, setDate] = useState(initialDate);
  const [sets, setSets] = useState<WorkoutSetRow[]>(initialSets);
  const [loadingDate, setLoadingDate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCustomEx, setShowCustomEx] = useState(false);
  const [customExName, setCustomExName] = useState("");
  const [customExMuscle, setCustomExMuscle] = useState("Full Body");
  const [savingCustomEx, setSavingCustomEx] = useState(false);
  const [customExSavedMsg, setCustomExSavedMsg] = useState<string | null>(null);

  const [selectedExercise, setSelectedExercise] =
    useState<SearchExerciseResult | null>(null);
  const [form, setForm] = useState({
    exerciseName: "",
    reps: "10",
    weightKg: "0",
    rpe: "",
  });
  const [prevRecord, setPrevRecord] = useState<PreviousRecord | null>(null);
  const [loadingPrev, setLoadingPrev] = useState(false);
  const [prBanner, setPrBanner] = useState<string | null>(null);

  useEffect(() => {
    const name = form.exerciseName.trim();
    if (name.length < 2) {
      const clearTimer = setTimeout(() => setPrevRecord(null), 0);
      return () => clearTimeout(clearTimer);
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingPrev(true);
      try {
        const res = await fetch(
          `/api/workouts/previous?exerciseName=${encodeURIComponent(
            name
          )}&beforeDate=${encodeURIComponent(date)}`
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          previous: PreviousRecord | null;
        };
        if (!cancelled) setPrevRecord(json.previous ?? null);
      } catch {
        // ignore transient lookup error
      } finally {
        if (!cancelled) setLoadingPrev(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [form.exerciseName, date]);

  async function handleDateChange(nextDate: string) {
    setDate(nextDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    setLoadingDate(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/workouts?date=${encodeURIComponent(nextDate)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to load workout.");
        return;
      }
      setSets(json.sets ?? []);
    } finally {
      setLoadingDate(false);
    }
  }

  function applyExerciseSelection(item: SearchExerciseResult) {
    setSelectedExercise(item);
    setForm((prev) => ({
      ...prev,
      exerciseName: item.name,
    }));
  }

  async function handleAddSet(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate: date,
          exerciseId: selectedExercise?.id ?? null,
          exerciseName: form.exerciseName,
          reps: Number(form.reps),
          weightKg: Number(form.weightKg) || 0,
          rpe: form.rpe ? Number(form.rpe) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to log set.");
        return;
      }

      if (json.set?.isPR) {
        setPrBanner(
          `Personal Record on ${json.set.exerciseName}! ${json.set.prReason ?? ""}`
        );
      } else {
        setPrBanner(null);
      }
      setSets((prev) => [...prev, json.set]);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteSet(id: string) {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/workouts/sets/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setErrorMsg(json.error ?? "Failed to delete set.");
        return;
      }
      setSets((prev) => prev.filter((s) => s.id !== id));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCustomExercise() {
    const trimmed = customExName.trim();
    if (!trimmed) {
      setErrorMsg("Enter a custom exercise name first.");
      return;
    }
    setSavingCustomEx(true);
    setErrorMsg(null);
    setCustomExSavedMsg(null);
    try {
      const res = await fetch("/api/custom/exercises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          muscleGroup: customExMuscle.trim() || "Custom",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to save custom exercise.");
        return;
      }
      setSelectedExercise({
        id: json.item.id,
        name: json.item.name,
        muscleGroup: json.item.muscleGroup,
        equipment: json.item.equipment,
      });
      setForm((prev) => ({ ...prev, exerciseName: json.item.name }));
      setCustomExSavedMsg(`Saved "${json.item.name}" to library and selected it.`);
      setCustomExName("");
      setShowCustomEx(false);
    } finally {
      setSavingCustomEx(false);
    }
  }

  const grouped = sets.reduce<Record<string, WorkoutSetRow[]>>((acc, s) => {
    if (!acc[s.exerciseName]) acc[s.exerciseName] = [];
    acc[s.exerciseName].push(s);
    return acc;
  }, {});

  const totalVolume = sets.reduce(
    (sum, s) => sum + s.reps * Number(s.weightKg),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Workout</h1>
          <p className="stat-num mt-1 text-muted-foreground">
            {sets.length} set(s) logged · {Math.round(totalVolume)} kg total
            volume
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="wo-date" className="text-sm text-muted-foreground">
            Date
          </Label>
          <Input
            id="wo-date"
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="w-40"
          />
          {loadingDate && <Loader2 className="h-4 w-4 animate-spin" />}
        </div>
      </div>

      {errorMsg && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      )}
      {prBanner && (
        <Alert className="border-[var(--brand-highlight)] bg-[var(--brand-highlight)]/25">
          <Medal className="h-4 w-4 text-[#111111]" />
          <AlertDescription className="stat-num font-semibold text-[#111111]">
            {prBanner}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Log set</CardTitle>
          <CardDescription>
            Search the exercise library (2+ characters) or enter an exercise
            name directly.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <LibrarySearch type="exercises" onSelect={applyExerciseSelection} />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setShowCustomEx((v) => !v);
                setCustomExSavedMsg(null);
              }}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Custom Exercise
            </Button>
          </div>

          {showCustomEx && (
            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-[var(--brand-primary)]/50 bg-[var(--brand-surface)]/60 p-3">
              <div className="min-w-44 flex-1 space-y-1">
                <Label htmlFor="custom-ex-name" className="text-xs">
                  New Custom Exercise Name
                </Label>
                <Input
                  id="custom-ex-name"
                  value={customExName}
                  onChange={(e) => setCustomExName(e.target.value)}
                  placeholder="e.g. Cable Lateral Raise"
                />
              </div>
              <div className="w-36 space-y-1">
                <Label htmlFor="custom-ex-muscle" className="text-xs">
                  Muscle Group
                </Label>
                <Input
                  id="custom-ex-muscle"
                  value={customExMuscle}
                  onChange={(e) => setCustomExMuscle(e.target.value)}
                  placeholder="Shoulders"
                />
              </div>
              <Button
                type="button"
                size="sm"
                disabled={savingCustomEx}
                onClick={handleSaveCustomExercise}
              >
                {savingCustomEx && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
                Save &amp; Use
              </Button>
            </div>
          )}

          {customExSavedMsg && (
            <p className="text-xs font-medium text-emerald-700">
              {customExSavedMsg}
            </p>
          )}

          {(loadingPrev || prevRecord) && (
            <div className="stat-num flex flex-wrap items-center gap-2 rounded-lg border border-[var(--brand-secondary)]/70 bg-[var(--brand-surface)] px-3 py-2 text-xs">
              <History className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              {loadingPrev ? (
                <span className="text-muted-foreground">
                  Checking previous record...
                </span>
              ) : prevRecord ? (
                <span>
                  <strong>Last time ({prevRecord.lastDate}):</strong>{" "}
                  {prevRecord.lastWeightKg} kg × {prevRecord.lastReps} reps ·{" "}
                  <strong>Best:</strong> {prevRecord.bestWeightKg} kg ×{" "}
                  {prevRecord.bestRepsAtMaxWeight} reps — beat it for a{" "}
                  <strong>PR</strong>!
                </span>
              ) : null}
            </div>
          )}

          <form
            onSubmit={handleAddSet}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="set-exercise">Exercise *</Label>
              <Input
                id="set-exercise"
                required
                value={form.exerciseName}
                onChange={(e) => {
                  setSelectedExercise(null);
                  setForm({ ...form, exerciseName: e.target.value });
                }}
                placeholder="e.g. Barbell Bench Press"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-reps">Reps *</Label>
              <Input
                id="set-reps"
                type="number"
                min="1"
                required
                value={form.reps}
                onChange={(e) => setForm({ ...form, reps: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-weight">Weight (kg) *</Label>
              <Input
                id="set-weight"
                type="number"
                step="0.5"
                min="0"
                required
                value={form.weightKg}
                onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-rpe">RPE (1–10)</Label>
              <Input
                id="set-rpe"
                type="number"
                step="0.5"
                min="1"
                max="10"
                value={form.rpe}
                onChange={(e) => setForm({ ...form, rpe: e.target.value })}
                placeholder="Optional"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-5">
              <SaveProgressButton
                type="submit"
                saving={submitting}
                idleLabel="Add set"
                savingLabel="Logging set..."
                icon={<Plus className="h-4 w-4" />}
              />
            </div>
          </form>
        </CardContent>
      </Card>

      {Object.keys(grouped).length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No workout sets logged for {date}. Add your first set above.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([exerciseName, exSets]) => (
            <Card key={exerciseName}>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">{exerciseName}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="py-2 pr-4 font-medium">Set</th>
                        <th className="py-2 pr-4 font-medium">Reps</th>
                        <th className="py-2 pr-4 font-medium">Weight (kg)</th>
                        <th className="py-2 pr-4 font-medium">RPE</th>
                        <th className="py-2 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exSets.map((s) => (
                        <tr key={s.id} className="border-b last:border-b-0">
                          <td className="stat-num py-2.5 pr-4 font-medium">
                            <span className="inline-flex items-center gap-1.5">
                              {s.setNumber}
                              {s.isPR && (
                                <span
                                  title={s.prReason ?? "Personal Record"}
                                  className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-[10px] font-bold text-[#111111]"
                                >
                                  <Medal className="h-3 w-3" />
                                  PR
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="stat-num py-2.5 pr-4">{s.reps}</td>
                          <td className="stat-num py-2.5 pr-4">{s.weightKg}</td>
                          <td className="stat-num py-2.5 pr-4 text-muted-foreground">
                            {s.rpe ?? "—"}
                          </td>
                          <td className="py-2.5 text-right">
                            <HoldToConfirmButton
                              size="xs"
                              label="Hold"
                              holdingLabel="Deleting..."
                              ariaLabel={`Hold to remove set ${s.setNumber}`}
                              disabled={busyId === s.id}
                              onConfirm={() => handleDeleteSet(s.id)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
