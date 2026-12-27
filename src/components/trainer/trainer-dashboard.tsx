"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Dumbbell,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Utensils,
  XCircle,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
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
  type SearchFoodResult,
} from "@/components/library-search";
import {
  calculateMacrosForGrams,
  derivePer100gFromFoodItem,
  type MacroPer100g,
} from "@/lib/assigned-nutrition";

export interface TrainerClientSummary {
  linkId: string;
  clientId: string;
  name: string;
  email: string;
  status: "active" | "pending";
  shareMedicalNotes: boolean;
  invitedAt: string;
  acceptedAt: string | null;
  goal: string | null;
  currentWeightKg: string | null;
  targetWeightKg: string | null;
}

export interface AvailableCandidate {
  id: string;
  name: string;
}

interface ClientDetailPayload {
  days: number;
  client: {
    id: string;
    name: string;
    email: string;
    shareMedicalNotes: boolean;
    acceptedAt: string | null;
  };
  profile: {
    age: number | null;
    gender: string | null;
    heightCm: number | null;
    currentWeightKg: number | null;
    targetWeightKg: number | null;
    activityLevel: string | null;
    goal: string | null;
    dailyCalorieTarget: number | null;
    dailyProteinTargetG: number | null;
    dailyCarbsTargetG: number | null;
    dailyFatTargetG: number | null;
    medicalNotes: string | null;
  } | null;
  workouts: Array<{
    id: string;
    loggedDate: string;
    title: string | null;
    durationMinutes: number | null;
    notes: string | null;
    totalVolumeKg: number;
    sets: Array<{
      id: string;
      exerciseName: string;
      setNumber: number;
      reps: number;
      weightKg: number;
      rpe: number | null;
    }>;
  }>;
  diets: Array<{
    loggedDate: string;
    totalCalories: number;
    totalProteinG: number;
    totalCarbsG: number;
    totalFatG: number;
    items: Array<{
      id: string;
      mealType: string;
      foodName: string;
      servings: number;
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
    }>;
  }>;
  assignedWorkouts: Array<{
    id: string;
    title: string;
    scheduledDate: string | null;
    notes: string | null;
    exercises: Array<{
      exerciseId?: string | null;
      exerciseName: string;
      sets: number;
      reps: string;
      targetWeightKg?: number | null;
      notes?: string | null;
    }>;
    actualExercises?: Array<{
      exerciseId?: string | null;
      exerciseName: string;
      sets: number;
      reps: number;
      actualWeightKg: number | null;
      notes?: string | null;
    }> | null;
    isCompleted: boolean;
    createdAt: string;
  }>;
  assignedDiets: Array<{
    id: string;
    title: string;
    scheduledDate: string | null;
    notes: string | null;
    items: Array<{
      foodItemId?: string | null;
      mealType: "breakfast" | "lunch" | "dinner" | "snacks";
      foodName: string;
      assignedGrams?: number;
      per100g?: MacroPer100g;
      servings?: number;
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
    }>;
    actualItems?: Array<{
      foodItemId?: string | null;
      mealType: "breakfast" | "lunch" | "dinner" | "snacks";
      foodName: string;
      actualGrams: number;
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
    }> | null;
    isCompleted: boolean;
    createdAt: string;
  }>;
  volumeSeries: Array<{ date: string; label: string; volumeKg: number }>;
  weightSeries: Array<{ date: string; label: string; weightKg: number | null }>;
}

const RANGE_OPTIONS = [7, 14, 30, 90] as const;

export function TrainerDashboard({
  initialClients,
  initialCandidates,
}: {
  initialClients: TrainerClientSummary[];
  initialCandidates: AvailableCandidate[];
}) {
  const [clients, setClients] = useState<TrainerClientSummary[]>(initialClients);
  const [candidates, setCandidates] =
    useState<AvailableCandidate[]>(initialCandidates);
  const [searchQuery, setSearchQuery] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null);

  const firstActive = initialClients.find((c) => c.status === "active");
  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    firstActive?.clientId ?? null
  );
  const [days, setDays] = useState<number>(30);
  const [detail, setDetail] = useState<ClientDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState<"workouts" | "diets" | "assign">(
    "workouts"
  );

  // Search filter for existing assigned workouts & diets
  const [assignedSearch, setAssignedSearch] = useState("");

  // Assign workout form state (populated via exercise library search; weight optional)
  const [assignTitle, setAssignTitle] = useState("");
  const [assignDate, setAssignDate] = useState("");
  const [assignNotes, setAssignNotes] = useState("");
  const [assignExercises, setAssignExercises] = useState<
    Array<{
      exerciseId: string | null;
      exerciseName: string;
      sets: string;
      reps: string;
      targetWeightKg: string;
    }>
  >([]);
  const [assignBusy, setAssignBusy] = useState(false);

  // Assign diet form state (populated via food library search; weight in grams)
  const [dietTitle, setDietTitle] = useState("");
  const [dietDate, setDietDate] = useState("");
  const [dietNotes, setDietNotes] = useState("");
  const [dietMealType, setDietMealType] = useState<
    "breakfast" | "lunch" | "dinner" | "snacks"
  >("lunch");
  const [dietItems, setDietItems] = useState<
    Array<{
      foodItemId: string | null;
      mealType: "breakfast" | "lunch" | "dinner" | "snacks";
      foodName: string;
      assignedGrams: string;
      per100g: MacroPer100g;
    }>
  >([]);
  const [assignDietBusy, setAssignDietBusy] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fetchClientDetail = useCallback(
    async (clientId: string, rangeDays: number, isCancelled: () => boolean) => {
      try {
        const res = await fetch(
          `/api/trainer/clients/${clientId}?days=${rangeDays}`
        );
        const json = await res.json();
        if (isCancelled()) return;
        if (!res.ok) {
          setErrorMsg(json.error ?? "Failed to load client details.");
          setDetail(null);
          return;
        }
        setErrorMsg(null);
        setDetail(json as ClientDetailPayload);
      } catch {
        if (!isCancelled()) {
          setErrorMsg("Network error loading client details.");
        }
      } finally {
        if (!isCancelled()) {
          setLoadingDetail(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!selectedClientId) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setLoadingDetail(true);
      void fetchClientDetail(selectedClientId, days, () => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedClientId, days, fetchClientDetail]);

  async function handleSearchCandidates(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setCandidates([]);
      setHasSearched(false);
      setErrorMsg("Enter at least 2 characters of the member's name to search.");
      return;
    }
    setSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/trainer/clients?q=${encodeURIComponent(trimmed)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Search failed.");
        return;
      }
      setClients(json.clients ?? []);
      setCandidates(json.availableUsers ?? []);
      setHasSearched(true);
    } finally {
      setSearching(false);
    }
  }

  async function handleInvite(candidate: AvailableCandidate) {
    setInviteBusyId(candidate.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/trainer/clients/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: candidate.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Could not send invite.");
        return;
      }
      setClients((prev) => [
        {
          linkId: json.link.linkId,
          clientId: candidate.id,
          name: candidate.name,
          email: "Pending client acceptance",
          status: "pending",
          shareMedicalNotes: false,
          invitedAt: json.link.invitedAt,
          acceptedAt: null,
          goal: null,
          currentWeightKg: null,
          targetWeightKg: null,
        },
        ...prev,
      ]);
      setCandidates((prev) => prev.filter((c) => c.id !== candidate.id));
      setStatusMsg(
        `Invite sent to ${candidate.name}. They will appear as Active once they accept on their Profile page.`
      );
    } finally {
      setInviteBusyId(null);
    }
  }

  async function handleRevokeClient(clientId: string, name: string) {
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch(`/api/trainer/clients/${clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke" }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error ?? "Failed to remove client.");
      return;
    }
    setClients((prev) => prev.filter((c) => c.clientId !== clientId));
    if (selectedClientId === clientId) {
      setSelectedClientId(null);
      setDetail(null);
    }
    setStatusMsg(`Ended coaching relationship with ${name}.`);
  }

  function handleSelectLibraryExercise(ex: SearchExerciseResult) {
    setAssignExercises((prev) => [
      ...prev,
      {
        exerciseId: ex.id,
        exerciseName: ex.name,
        sets: "3",
        reps: "10",
        targetWeightKg: "",
      },
    ]);
  }

  function handleSelectLibraryFood(food: SearchFoodResult) {
    const per100g = derivePer100gFromFoodItem(food);
    const defaultGrams = Number(food.servingSize);
    setDietItems((prev) => [
      ...prev,
      {
        foodItemId: food.id,
        mealType: dietMealType,
        foodName: food.name,
        assignedGrams:
          Number.isFinite(defaultGrams) && defaultGrams > 0
            ? String(Math.round(defaultGrams))
            : "100",
        per100g,
      },
    ]);
  }

  async function handleAssignWorkout(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClientId) return;
    const validExercises = assignExercises
      .filter((ex) => ex.exerciseName.trim().length > 0)
      .map((ex) => ({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName.trim(),
        sets: Number(ex.sets) || 3,
        reps: ex.reps.trim() || "10",
        targetWeightKg:
          ex.targetWeightKg.trim() !== "" ? Number(ex.targetWeightKg) : null,
      }));

    if (!assignTitle.trim() || validExercises.length === 0) {
      setErrorMsg(
        "Enter a workout title and add at least one exercise from the library."
      );
      return;
    }

    setAssignBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/trainer/clients/${selectedClientId}/workouts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: assignTitle.trim(),
            scheduledDate: assignDate || null,
            notes: assignNotes.trim() || null,
            exercises: validExercises,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to assign workout.");
        return;
      }
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              assignedWorkouts: [
                { ...json.workout, actualExercises: null },
                ...prev.assignedWorkouts,
              ],
            }
          : prev
      );
      setAssignTitle("");
      setAssignDate("");
      setAssignNotes("");
      setAssignExercises([]);
      setStatusMsg("Assigned workout saved to client's plan.");
    } finally {
      setAssignBusy(false);
    }
  }

  async function handleDeleteAssignedWorkout(workoutId: string) {
    if (!selectedClientId) return;
    const res = await fetch(
      `/api/trainer/clients/${selectedClientId}/workouts?id=${encodeURIComponent(
        workoutId
      )}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      setErrorMsg("Failed to delete assigned workout.");
      return;
    }
    setDetail((prev) =>
      prev
        ? {
            ...prev,
            assignedWorkouts: prev.assignedWorkouts.filter(
              (w) => w.id !== workoutId
            ),
          }
        : prev
    );
  }

  async function handleAssignDiet(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClientId) return;
    const validItems = dietItems
      .filter((it) => it.foodName.trim().length > 0)
      .map((it) => {
        const grams = Number(it.assignedGrams);
        return {
          foodItemId: it.foodItemId,
          mealType: it.mealType,
          foodName: it.foodName.trim(),
          assignedGrams: Number.isFinite(grams) && grams > 0 ? grams : 100,
          per100g: it.per100g,
        };
      });

    if (!dietTitle.trim() || validItems.length === 0) {
      setErrorMsg(
        "Enter a diet plan title and add at least one food item from the library."
      );
      return;
    }

    setAssignDietBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/trainer/clients/${selectedClientId}/diets`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: dietTitle.trim(),
            scheduledDate: dietDate || null,
            notes: dietNotes.trim() || null,
            items: validItems,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to assign diet plan.");
        return;
      }
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              assignedDiets: [json.assignedDiet, ...(prev.assignedDiets ?? [])],
            }
          : prev
      );
      setDietTitle("");
      setDietDate("");
      setDietNotes("");
      setDietItems([]);
      setStatusMsg("Assigned diet plan saved to client's Diet page.");
    } finally {
      setAssignDietBusy(false);
    }
  }

  async function handleDeleteAssignedDiet(dietId: string) {
    if (!selectedClientId) return;
    const res = await fetch(
      `/api/trainer/clients/${selectedClientId}/diets?id=${encodeURIComponent(
        dietId
      )}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      setErrorMsg("Failed to delete assigned diet plan.");
      return;
    }
    setDetail((prev) =>
      prev
        ? {
            ...prev,
            assignedDiets: (prev.assignedDiets ?? []).filter(
              (d) => d.id !== dietId
            ),
          }
        : prev
    );
  }

  const activeClients = clients.filter((c) => c.status === "active");
  const pendingClients = clients.filter((c) => c.status === "pending");

  return (
    <div className="space-y-6">
      {/* Header + Quick links to Trainer's own Workout & Diet logs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight">
            Trainer Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your roster, review client workouts, diets, and progress
            graphs, and assign training plans.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/workout"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Dumbbell className="mr-1.5 h-4 w-4" />
            My Own Workouts
          </Link>
          <Link
            href="/diet"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Utensils className="mr-1.5 h-4 w-4" />
            My Own Diet
          </Link>
        </div>
      </div>

      {errorMsg && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      )}
      {statusMsg && (
        <Alert>
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription>{statusMsg}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Active Clients + Pending Invites + Invite Search */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-primary" />
                Active Clients ({activeClients.length})
              </CardTitle>
              <CardDescription>
                Select a client to view their workouts, diet logs, and trends.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {activeClients.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active clients yet. Send an invite below—once the client
                  accepts, they will appear here.
                </p>
              ) : (
                activeClients.map((c, idx) => {
                  const isSelected = selectedClientId === c.clientId;
                  return (
                    <button
                      key={c.linkId}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedClientId(c.clientId)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        isSelected
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-medium ${
                            isSelected ? "text-white" : "text-foreground"
                          }`}
                        >
                          {idx + 1}. {c.name}
                        </span>
                        <span
                          className={
                            isSelected
                              ? "rounded-full bg-[var(--brand-secondary-light)] px-2 py-0.5 text-[11px] font-semibold text-[#111111]"
                              : "rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-[11px] font-semibold text-[#111111]"
                          }
                        >
                          {isSelected ? "Selected" : "Active"}
                        </span>
                      </div>
                      <p
                        className={`truncate text-xs ${
                          isSelected ? "text-white/90" : "text-muted-foreground"
                        }`}
                      >
                        {c.email}
                      </p>
                      {c.goal && (
                        <p
                          className={`mt-1 text-xs capitalize ${
                            isSelected ? "text-white/90" : "text-muted-foreground"
                          }`}
                        >
                          Goal: {c.goal.replaceAll("_", " ")}
                        </p>
                      )}
                    </button>
                  );
                })
              )}

              {pendingClients.length > 0 && (
                <div className="mt-4 space-y-2 border-t pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Pending Client Acceptance ({pendingClients.length})
                  </p>
                  {pendingClients.map((c) => (
                    <div
                      key={c.linkId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-dashed p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="truncate text-muted-foreground">
                          {c.email}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => handleRevokeClient(c.clientId, c.name)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Invite Clients Card */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserPlus className="h-5 w-5 text-primary" />
                Invite a Client
              </CardTitle>
              <CardDescription>
                Search by exact or partial name to invite a client. Client data
                unlocks only after they accept.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleSearchCandidates} className="flex gap-2">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name (min 2 chars)..."
                />
                <Button type="submit" size="sm" disabled={searching}>
                  {searching ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                </Button>
              </form>

              <div className="max-h-60 space-y-2 overflow-y-auto">
                {!hasSearched ? (
                  <p className="text-xs text-muted-foreground">
                    Type a member&apos;s name and click Search to find them.
                  </p>
                ) : candidates.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No matching users found for &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                ) : (
                  candidates.map((cand) => (
                    <div
                      key={cand.id}
                      className="flex items-center justify-between gap-2 rounded-md border p-2.5 text-xs"
                    >
                      <p className="min-w-0 truncate font-medium">
                        {cand.name}
                      </p>
                      <Button
                        type="button"
                        size="xs"
                        disabled={inviteBusyId === cand.id}
                        onClick={() => handleInvite(cand)}
                      >
                        {inviteBusyId === cand.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Invite"
                        )}
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Detail Panel */}
        <div className="space-y-6 lg:col-span-8">
          {!selectedClientId ? (
            <Card>
              <CardContent className="flex min-h-64 flex-col items-center justify-center p-8 text-center text-muted-foreground">
                <Users className="mb-3 h-10 w-10 opacity-40" />
                <p className="font-medium text-foreground">
                  Select an active client
                </p>
                <p className="mt-1 max-w-sm text-sm">
                  Click any active client on the left to inspect their workouts,
                  diets, bodyweight &amp; volume line plots, and assign workouts.
                </p>
              </CardContent>
            </Card>
          ) : loadingDetail ? (
            <Card>
              <CardContent className="flex min-h-64 items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : detail ? (
            <>
              {/* Client Summary & Range Controls */}
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-2xl">
                      {detail.client.name}
                    </CardTitle>
                    <CardDescription>
                      {detail.client.email}
                      {detail.profile?.goal
                        ? ` · Goal: ${detail.profile.goal.replaceAll("_", " ")}`
                        : ""}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-lg border border-[var(--brand-secondary)] bg-[var(--brand-surface)] p-0.5">
                      {RANGE_OPTIONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          aria-pressed={days === opt}
                          onClick={() => setDays(opt)}
                          className={`stat-num rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                            days === opt
                              ? "bg-[var(--brand-primary)] text-white"
                              : "text-[#2d3e4c] hover:text-foreground"
                          }`}
                        >
                          {opt}d
                        </button>
                      ))}
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        handleRevokeClient(detail.client.id, detail.client.name)
                      }
                    >
                      <XCircle className="mr-1 h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">
                        Current Weight
                      </p>
                      <p className="stat-num text-lg font-semibold">
                        {detail.profile?.currentWeightKg
                          ? `${detail.profile.currentWeightKg} kg`
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">
                        Target Weight
                      </p>
                      <p className="stat-num text-lg font-semibold">
                        {detail.profile?.targetWeightKg
                          ? `${detail.profile.targetWeightKg} kg`
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">
                        Calorie Target
                      </p>
                      <p className="stat-num text-lg font-semibold">
                        {detail.profile?.dailyCalorieTarget
                          ? `${detail.profile.dailyCalorieTarget} kcal`
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">
                        Protein Target
                      </p>
                      <p className="stat-num text-lg font-semibold">
                        {detail.profile?.dailyProteinTargetG
                          ? `${detail.profile.dailyProteinTargetG} g`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Granular Medical Notes Consent Display */}
                  <div className="rounded-lg border p-3 text-sm">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Medical Notes
                    </p>
                    {detail.client.shareMedicalNotes ? (
                      <p className="mt-1 text-foreground">
                        {detail.profile?.medicalNotes?.trim() ||
                          "No medical notes entered by client."}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Client chose not to share medical notes.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Line Plots: Bodyweight & Workout Volume */}
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Bodyweight ({days} Days)
                    </CardTitle>
                    <CardDescription>Logged weight in kg</CardDescription>
                  </CardHeader>
                  <CardContent className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={detail.weightSeries}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#b6d8ee"
                        />
                        <XAxis
                          dataKey="label"
                          fontSize={11}
                          tickLine={false}
                          stroke="#3b4d5c"
                        />
                        <YAxis
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          stroke="#3b4d5c"
                          domain={["auto", "auto"]}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#ffffff",
                            borderColor: "#77b1d4",
                            borderRadius: "0.75rem",
                            color: "#111111",
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="weightKg"
                          name="Weight (kg)"
                          stroke="#517891"
                          strokeWidth={2.5}
                          dot={{ r: 3, fill: "#517891" }}
                          activeDot={{ r: 5, fill: "#57B9FF", stroke: "#517891" }}
                          connectNulls
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Workout Volume ({days} Days)
                    </CardTitle>
                    <CardDescription>
                      Total daily volume (reps × kg)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={detail.volumeSeries}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#b6d8ee"
                        />
                        <XAxis
                          dataKey="label"
                          fontSize={11}
                          tickLine={false}
                          stroke="#3b4d5c"
                        />
                        <YAxis
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          stroke="#3b4d5c"
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#ffffff",
                            borderColor: "#77b1d4",
                            borderRadius: "0.75rem",
                            color: "#111111",
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="volumeKg"
                          name="Volume (kg)"
                          stroke="#517891"
                          strokeWidth={2.5}
                          dot={{ r: 2.5, fill: "#517891" }}
                          activeDot={{ r: 5, fill: "#57B9FF", stroke: "#517891" }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              {/* Detail Tabs: Workouts / Diets / Assign Workouts */}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={activeTab === "workouts" ? "default" : "outline"}
                  onClick={() => setActiveTab("workouts")}
                >
                  <Dumbbell className="mr-1.5 h-4 w-4" />
                  Workouts ({detail.workouts.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activeTab === "diets" ? "default" : "outline"}
                  onClick={() => setActiveTab("diets")}
                >
                  <Utensils className="mr-1.5 h-4 w-4" />
                  Diets ({detail.diets.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={activeTab === "assign" ? "default" : "outline"}
                  onClick={() => setActiveTab("assign")}
                >
                  <ClipboardList className="mr-1.5 h-4 w-4" />
                  Assigned Plans ({" "}
                  {detail.assignedWorkouts.length +
                    (detail.assignedDiets?.length ?? 0)}
                  )
                </Button>
              </div>

              {activeTab === "workouts" && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">
                      Client Workouts (Last {days} Days)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {detail.workouts.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No workouts logged in the last {days} days.
                      </p>
                    ) : (
                      detail.workouts.map((w, idx) => (
                        <div
                          key={w.id}
                          className="space-y-2 rounded-lg border p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-medium">
                              Workout {idx + 1} · {w.title || w.loggedDate}
                            </p>
                            <span className="text-xs text-muted-foreground">
                              {w.loggedDate} · Volume: {w.totalVolumeKg} kg
                            </span>
                          </div>
                          <div className="space-y-1 text-xs text-muted-foreground">
                            {w.sets.map((s) => (
                              <div
                                key={s.id}
                                className="flex justify-between border-t pt-1"
                              >
                                <span>
                                  {s.exerciseName} (Set {s.setNumber})
                                </span>
                                <span className="font-medium text-foreground">
                                  {s.weightKg} kg × {s.reps} reps
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {activeTab === "diets" && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">
                      Client Diet Logs (Last {days} Days)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {detail.diets.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No diet entries logged in the last {days} days.
                      </p>
                    ) : (
                      detail.diets.map((d, idx) => (
                        <div
                          key={d.loggedDate}
                          className="space-y-2 rounded-lg border p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-medium">
                              Diet {idx + 1} · {d.loggedDate}
                            </p>
                            <span className="text-xs font-medium text-foreground">
                              {d.totalCalories} kcal · P {d.totalProteinG}g · C{" "}
                              {d.totalCarbsG}g · F {d.totalFatG}g
                            </span>
                          </div>
                          <div className="space-y-1 text-xs text-muted-foreground">
                            {d.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between border-t pt-1"
                              >
                                <span className="capitalize">
                                  [{item.mealType}] {item.foodName} (×
                                  {item.servings})
                                </span>
                                <span>{item.calories} kcal</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              )}

              {activeTab === "assign" && (() => {
                const q = assignedSearch.trim().toLowerCase();
                const filteredAssignedWorkouts = !q
                  ? detail.assignedWorkouts
                  : detail.assignedWorkouts.filter(
                      (aw) =>
                        aw.title.toLowerCase().includes(q) ||
                        (aw.scheduledDate ?? "").toLowerCase().includes(q) ||
                        aw.exercises.some((ex) =>
                          ex.exerciseName.toLowerCase().includes(q)
                        )
                    );
                const filteredAssignedDiets = !q
                  ? (detail.assignedDiets ?? [])
                  : (detail.assignedDiets ?? []).filter(
                      (ad) =>
                        ad.title.toLowerCase().includes(q) ||
                        (ad.scheduledDate ?? "").toLowerCase().includes(q) ||
                        ad.items.some((it) =>
                          it.foodName.toLowerCase().includes(q)
                        )
                    );

                return (
                <div className="space-y-4">
                  {/* Search bar across Assigned Workouts & Diets */}
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={assignedSearch}
                      onChange={(e) => setAssignedSearch(e.target.value)}
                      placeholder="Search assigned workouts and diets by title, exercise, food, or date..."
                      className="pl-9"
                      aria-label="Search assigned workouts and diets"
                    />
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Assign a New Workout
                      </CardTitle>
                      <CardDescription>
                        Search the exercise library to add exercises for{" "}
                        {detail.client.name}. Target weight is optional—the
                        client can enter actual weight and reps when completing.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleAssignWorkout} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="assign-title">Workout Title</Label>
                            <Input
                              id="assign-title"
                              value={assignTitle}
                              onChange={(e) => setAssignTitle(e.target.value)}
                              placeholder="e.g., Upper Body Hypertrophy"
                              required
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="assign-date">
                              Scheduled Date (optional)
                            </Label>
                            <Input
                              id="assign-date"
                              type="date"
                              value={assignDate}
                              onChange={(e) => setAssignDate(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="assign-notes">
                            Coaching Notes (optional)
                          </Label>
                          <Input
                            id="assign-notes"
                            value={assignNotes}
                            onChange={(e) => setAssignNotes(e.target.value)}
                            placeholder="Rest 90s between sets, focus on slow eccentric"
                          />
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label>Exercises (Search Library or Type Manually)</Label>
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                setAssignExercises((prev) => [
                                  ...prev,
                                  {
                                    exerciseId: null,
                                    exerciseName: "",
                                    sets: "3",
                                    reps: "10",
                                    targetWeightKg: "",
                                  },
                                ])
                              }
                            >
                              <Plus className="mr-1 h-3.5 w-3.5" />
                              Type Exercise
                            </Button>
                          </div>
                          <LibrarySearch
                            type="exercises"
                            onSelect={handleSelectLibraryExercise}
                            placeholder="Search exercise library (min 2 chars) to add..."
                          />

                          {assignExercises.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Search and select an exercise above, or click
                              &ldquo;Type Exercise&rdquo; to enter one manually
                              with sets and reps.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {assignExercises.map((ex, idx) => (
                                <div
                                  key={idx}
                                  className="grid gap-2 rounded-md border p-2.5 sm:grid-cols-12 sm:items-center"
                                >
                                  <Input
                                    className="sm:col-span-5"
                                    placeholder="Exercise name"
                                    aria-label={`Exercise name ${idx + 1}`}
                                    value={ex.exerciseName}
                                    onChange={(e) =>
                                      setAssignExercises((prev) =>
                                        prev.map((row, i) =>
                                          i === idx
                                            ? {
                                                ...row,
                                                exerciseId: null,
                                                exerciseName: e.target.value,
                                              }
                                            : row
                                        )
                                      )
                                    }
                                  />
                                  <Input
                                    className="sm:col-span-2"
                                    type="number"
                                    min={1}
                                    placeholder="Sets"
                                    aria-label={`Sets for ${ex.exerciseName || `exercise ${idx + 1}`}`}
                                    value={ex.sets}
                                    onChange={(e) =>
                                      setAssignExercises((prev) =>
                                        prev.map((row, i) =>
                                          i === idx
                                            ? { ...row, sets: e.target.value }
                                            : row
                                        )
                                      )
                                    }
                                  />
                                  <Input
                                    className="sm:col-span-2"
                                    placeholder="Reps"
                                    aria-label={`Reps for ${ex.exerciseName}`}
                                    value={ex.reps}
                                    onChange={(e) =>
                                      setAssignExercises((prev) =>
                                        prev.map((row, i) =>
                                          i === idx
                                            ? { ...row, reps: e.target.value }
                                            : row
                                        )
                                      )
                                    }
                                  />
                                  <Input
                                    className="sm:col-span-2"
                                    type="number"
                                    min={0}
                                    step="0.5"
                                    placeholder="Weight kg (opt)"
                                    aria-label={`Optional target weight for ${ex.exerciseName}`}
                                    value={ex.targetWeightKg}
                                    onChange={(e) =>
                                      setAssignExercises((prev) =>
                                        prev.map((row, i) =>
                                          i === idx
                                            ? {
                                                ...row,
                                                targetWeightKg: e.target.value,
                                              }
                                            : row
                                        )
                                      )
                                    }
                                  />
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    className="sm:col-span-1"
                                    aria-label={`Remove ${ex.exerciseName}`}
                                    onClick={() =>
                                      setAssignExercises((prev) =>
                                        prev.filter((_, i) => i !== idx)
                                      )
                                    }
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <Button type="submit" disabled={assignBusy}>
                          {assignBusy && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          )}
                          Assign Workout
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Assigned Workouts ({filteredAssignedWorkouts.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {filteredAssignedWorkouts.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {q
                            ? `No assigned workouts match "${assignedSearch.trim()}".`
                            : "No workouts assigned yet."}
                        </p>
                      ) : (
                        filteredAssignedWorkouts.map((aw) => (
                          <div
                            key={aw.id}
                            className="space-y-2 rounded-lg border p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-medium">
                                  {aw.title}{" "}
                                  {aw.isCompleted && (
                                    <span className="ml-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                                      Completed
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {aw.scheduledDate
                                    ? `Scheduled: ${aw.scheduledDate}`
                                    : "Unscheduled"}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={() => handleDeleteAssignedWorkout(aw.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            {aw.notes && (
                              <p className="text-xs text-muted-foreground">
                                {aw.notes}
                              </p>
                            )}
                            <ul className="space-y-1 text-xs">
                              {aw.exercises.map((ex, i) => {
                                const actual = aw.actualExercises?.[i];
                                return (
                                  <li
                                    key={i}
                                    className="flex flex-wrap items-center justify-between gap-1 border-t pt-1.5"
                                  >
                                    <span className="font-medium">
                                      {ex.exerciseName}
                                    </span>
                                    <div className="flex flex-wrap gap-3 text-right">
                                      <span className="text-muted-foreground">
                                        Assigned: {ex.sets} × {ex.reps}
                                        {ex.targetWeightKg !== null &&
                                        ex.targetWeightKg !== undefined
                                          ? ` @ ${ex.targetWeightKg} kg`
                                          : " (weight optional)"}
                                      </span>
                                      {actual && (
                                        <span className="font-medium text-emerald-700">
                                          Actual: {actual.sets} × {actual.reps}
                                          {actual.actualWeightKg !== null
                                            ? ` @ ${actual.actualWeightKg} kg`
                                            : ""}
                                        </span>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>

                  {/* Assign a New Diet Plan */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Assign a New Diet Plan
                      </CardTitle>
                      <CardDescription>
                        Search the food library and set weight in grams for{" "}
                        {detail.client.name}. Calories and macros calculate from
                        weight automatically.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleAssignDiet} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1.5">
                            <Label htmlFor="assign-diet-title">
                              Diet Plan Title
                            </Label>
                            <Input
                              id="assign-diet-title"
                              value={dietTitle}
                              onChange={(e) => setDietTitle(e.target.value)}
                              placeholder="e.g., High-Protein Cutting Day"
                              required
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="assign-diet-date">
                              Scheduled Date (optional)
                            </Label>
                            <Input
                              id="assign-diet-date"
                              type="date"
                              value={dietDate}
                              onChange={(e) => setDietDate(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="assign-diet-notes">
                            Nutrition Notes (optional)
                          </Label>
                          <Input
                            id="assign-diet-notes"
                            value={dietNotes}
                            onChange={(e) => setDietNotes(e.target.value)}
                            placeholder="Drink 3L water, hit protein target before dinner"
                          />
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label>Search Food Library</Label>
                            <select
                              aria-label="Default meal slot for added food"
                              value={dietMealType}
                              onChange={(e) =>
                                setDietMealType(
                                  e.target.value as
                                    | "breakfast"
                                    | "lunch"
                                    | "dinner"
                                    | "snacks"
                                )
                              }
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                            >
                              <option value="breakfast">Add to: Breakfast</option>
                              <option value="lunch">Add to: Lunch</option>
                              <option value="dinner">Add to: Dinner</option>
                              <option value="snacks">Add to: Snacks</option>
                            </select>
                          </div>

                          <LibrarySearch
                            type="foods"
                            onSelect={handleSelectLibraryFood}
                            placeholder="Search food library (min 2 chars) to add..."
                          />

                          {dietItems.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                              Search and select foods above, then set their
                              weight in grams.
                            </p>
                          ) : (
                            <div className="overflow-x-auto rounded-md border">
                              <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40 text-[11px] text-muted-foreground">
                                  <tr>
                                    <th className="px-2.5 py-2 font-medium">
                                      Meal
                                    </th>
                                    <th className="px-2.5 py-2 font-medium">
                                      Food
                                    </th>
                                    <th className="px-2.5 py-2 font-medium">
                                      Weight (g)
                                    </th>
                                    <th className="px-2.5 py-2 text-right font-medium">
                                      Nutrition
                                    </th>
                                    <th className="px-2 py-2" />
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {dietItems.map((it, idx) => {
                                    const grams = Number(it.assignedGrams) || 0;
                                    const macros = calculateMacrosForGrams(
                                      grams,
                                      it.per100g
                                    );
                                    return (
                                      <tr key={idx}>
                                        <td className="px-2.5 py-2">
                                          <select
                                            aria-label={`Meal type for ${it.foodName}`}
                                            value={it.mealType}
                                            onChange={(e) =>
                                              setDietItems((prev) =>
                                                prev.map((row, i) =>
                                                  i === idx
                                                    ? {
                                                        ...row,
                                                        mealType: e.target
                                                          .value as
                                                          | "breakfast"
                                                          | "lunch"
                                                          | "dinner"
                                                          | "snacks",
                                                      }
                                                    : row
                                                )
                                              )
                                            }
                                            className="h-7 rounded border border-input bg-background px-1.5 text-xs"
                                          >
                                            <option value="breakfast">
                                              Breakfast
                                            </option>
                                            <option value="lunch">Lunch</option>
                                            <option value="dinner">
                                              Dinner
                                            </option>
                                            <option value="snacks">
                                              Snacks
                                            </option>
                                          </select>
                                        </td>
                                        <td className="px-2.5 py-2 font-medium">
                                          {it.foodName}
                                        </td>
                                        <td className="px-2.5 py-2">
                                          <Input
                                            type="number"
                                            min={1}
                                            max={5000}
                                            step="1"
                                            value={it.assignedGrams}
                                            aria-label={`Assigned grams for ${it.foodName}`}
                                            onChange={(e) =>
                                              setDietItems((prev) =>
                                                prev.map((row, i) =>
                                                  i === idx
                                                    ? {
                                                        ...row,
                                                        assignedGrams:
                                                          e.target.value,
                                                      }
                                                    : row
                                                )
                                              )
                                            }
                                            className="h-7 w-20 text-xs"
                                          />
                                        </td>
                                        <td className="px-2.5 py-2 text-right font-medium">
                                          {Math.round(macros.calories)} kcal · P{" "}
                                          {macros.proteinG}g · C {macros.carbsG}g
                                          {" "}· F {macros.fatG}g
                                        </td>
                                        <td className="px-2 py-2 text-right">
                                          <Button
                                            type="button"
                                            size="xs"
                                            variant="ghost"
                                            aria-label={`Remove ${it.foodName}`}
                                            onClick={() =>
                                              setDietItems((prev) =>
                                                prev.filter((_, i) => i !== idx)
                                              )
                                            }
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </Button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>

                        <Button type="submit" disabled={assignDietBusy}>
                          {assignDietBusy && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          )}
                          Assign Diet Plan
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Assigned Diet Plans ({filteredAssignedDiets.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {filteredAssignedDiets.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {q
                            ? `No assigned diets match "${assignedSearch.trim()}".`
                            : "No diet plans assigned yet."}
                        </p>
                      ) : (
                        filteredAssignedDiets.map((ad) => (
                          <div
                            key={ad.id}
                            className="space-y-2 rounded-lg border p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-medium">
                                  {ad.title}{" "}
                                  {ad.isCompleted && (
                                    <span className="ml-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                                      Completed
                                    </span>
                                  )}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {ad.scheduledDate
                                    ? `Scheduled: ${ad.scheduledDate}`
                                    : "Unscheduled"}
                                </p>
                              </div>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                onClick={() => handleDeleteAssignedDiet(ad.id)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            {ad.notes && (
                              <p className="text-xs text-muted-foreground">
                                {ad.notes}
                              </p>
                            )}
                            <div className="overflow-x-auto rounded-md border">
                              <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40 text-[11px] text-muted-foreground">
                                  <tr>
                                    <th className="px-2.5 py-1.5 font-medium">
                                      Meal / Food
                                    </th>
                                    <th className="px-2.5 py-1.5 font-medium">
                                      Assigned (g)
                                    </th>
                                    <th className="px-2.5 py-1.5 font-medium">
                                      Actual (g)
                                    </th>
                                    <th className="px-2.5 py-1.5 text-right font-medium">
                                      Nutrition
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {ad.items.map((it, i) => {
                                    const actual = ad.actualItems?.[i];
                                    const assignedG =
                                      it.assignedGrams ??
                                      Math.round(Number(it.servings || 1) * 100);
                                    const displayMacros = actual ?? it;
                                    return (
                                      <tr key={i}>
                                        <td className="px-2.5 py-1.5">
                                          <span className="mr-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground">
                                            {it.mealType}
                                          </span>
                                          <span className="font-medium">
                                            {it.foodName}
                                          </span>
                                        </td>
                                        <td className="px-2.5 py-1.5 text-muted-foreground">
                                          {assignedG} g
                                        </td>
                                        <td className="px-2.5 py-1.5 font-medium text-emerald-700">
                                          {actual ? `${actual.actualGrams} g` : "—"}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-right font-medium">
                                          {Math.round(displayMacros.calories)} kcal
                                          {" "}· P {displayMacros.proteinG}g · C{" "}
                                          {displayMacros.carbsG}g · F{" "}
                                          {displayMacros.fatG}g
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </div>
                );
              })()}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
