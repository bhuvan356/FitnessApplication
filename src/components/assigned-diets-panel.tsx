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
import {
  calculateMacrosForGrams,
  derivePer100gFromFoodItem,
  type MacroPer100g,
} from "@/lib/assigned-nutrition";

export interface PrescribedDietItem {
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
}

export interface ActualDietItem {
  foodItemId?: string | null;
  mealType: "breakfast" | "lunch" | "dinner" | "snacks";
  foodName: string;
  actualGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface ClientAssignedDiet {
  id: string;
  trainerName: string;
  title: string;
  scheduledDate: string | null;
  notes: string | null;
  items: PrescribedDietItem[];
  actualItems?: ActualDietItem[] | null;
  isCompleted: boolean;
}

function getAssignedGrams(item: PrescribedDietItem): number {
  if (item.assignedGrams && item.assignedGrams > 0) {
    return item.assignedGrams;
  }
  return Math.round(Number(item.servings || 1) * 100);
}

function getItemPer100g(item: PrescribedDietItem): MacroPer100g {
  if (item.per100g) return item.per100g;
  return derivePer100gFromFoodItem({
    servingSize: getAssignedGrams(item) || 100,
    calories: item.calories,
    proteinG: item.proteinG,
    carbsG: item.carbsG,
    fatG: item.fatG,
  });
}

function buildInitialGramDrafts(
  diets: ClientAssignedDiet[]
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const d of diets) {
    map[d.id] = d.items.map((it, idx) => {
      const actual = d.actualItems?.[idx];
      return String(actual ? actual.actualGrams : getAssignedGrams(it));
    });
  }
  return map;
}

export function AssignedDietsPanel({
  initialDiets,
}: {
  initialDiets: ClientAssignedDiet[];
}) {
  const [diets, setDiets] = useState<ClientAssignedDiet[]>(initialDiets);
  const [gramDrafts, setGramDrafts] = useState<Record<string, string[]>>(() =>
    buildInitialGramDrafts(initialDiets)
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredDiets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return diets;
    return diets.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.scheduledDate ?? "").toLowerCase().includes(q) ||
        d.items.some((it) => it.foodName.toLowerCase().includes(q))
    );
  }, [diets, searchQuery]);

  if (diets.length === 0) return null;

  function updateGram(dietId: string, itemIdx: number, value: string) {
    setGramDrafts((prev) => ({
      ...prev,
      [dietId]: (prev[dietId] ?? []).map((g, idx) =>
        idx === itemIdx ? value : g
      ),
    }));
  }

  async function submitDietState(d: ClientAssignedDiet, nextCompleted: boolean) {
    setBusyId(d.id);
    try {
      const drafts = gramDrafts[d.id] ?? [];
      const actualItems = d.items.map((it, idx) => {
        const parsed = Number(drafts[idx]);
        const grams =
          Number.isFinite(parsed) && parsed >= 0
            ? parsed
            : getAssignedGrams(it);
        return { actualGrams: grams };
      });

      const res = await fetch(`/api/diets/assigned/${d.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isCompleted: nextCompleted,
          actualItems,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setDiets((prev) =>
          prev.map((item) =>
            item.id === d.id
              ? {
                  ...item,
                  isCompleted: nextCompleted,
                  actualItems: json.diet?.actualItems ?? null,
                }
              : item
          )
        );
        // Reload so DietTracker immediately reflects the synced food logs without duplicates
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
              Assigned Diet Plans ({diets.length})
            </CardTitle>
            <CardDescription>
              Edit your actual weight in grams—calories and macros recalculate
              automatically and log once when completed.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assigned diets..."
              className="h-8 pl-8 text-xs"
              aria-label="Search assigned diets"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {filteredDiets.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No assigned diets match &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
        ) : (
          filteredDiets.map((d) => {
            const drafts = gramDrafts[d.id] ?? [];
            const liveRows = d.items.map((it, idx) => {
              const assignedG = getAssignedGrams(it);
              const parsedActual = Number(drafts[idx]);
              const actualG =
                Number.isFinite(parsedActual) && parsedActual >= 0
                  ? parsedActual
                  : assignedG;
              const macros = calculateMacrosForGrams(
                actualG,
                getItemPer100g(it)
              );
              return { it, assignedG, actualG, macros };
            });

            const totalCals = Math.round(
              liveRows.reduce((s, r) => s + r.macros.calories, 0)
            );
            const totalProt = liveRows
              .reduce((s, r) => s + r.macros.proteinG, 0)
              .toFixed(1);

            return (
              <div
                key={d.id}
                className={`space-y-3 rounded-lg border p-3.5 transition ${
                  d.isCompleted ? "bg-muted/30" : "bg-card"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-foreground">{d.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Assigned by {d.trainerName}
                      {d.scheduledDate ? ` · Scheduled: ${d.scheduledDate}` : ""}
                      {` · Actual total: ${totalCals} kcal · P ${totalProt}g`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {d.isCompleted && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={busyId === d.id}
                        onClick={() => submitDietState(d, true)}
                      >
                        {busyId === d.id ? (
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
                      variant={d.isCompleted ? "secondary" : "default"}
                      disabled={busyId === d.id}
                      onClick={() => submitDietState(d, !d.isCompleted)}
                    >
                      {busyId === d.id ? (
                        <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                      ) : d.isCompleted ? (
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      ) : (
                        <Circle className="mr-1 h-3.5 w-3.5" />
                      )}
                      {d.isCompleted ? "Completed & Logged" : "Mark Completed"}
                    </Button>
                  </div>
                </div>
                {d.notes && (
                  <p className="text-xs text-muted-foreground">{d.notes}</p>
                )}

                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b bg-muted/40 text-[11px] text-muted-foreground">
                      <tr>
                        <th className="px-2.5 py-2 font-medium">Meal / Food</th>
                        <th className="px-2.5 py-2 font-medium">Assigned (g)</th>
                        <th className="px-2.5 py-2 font-medium">Actual (g)</th>
                        <th className="px-2.5 py-2 text-right font-medium">
                          Actual Nutrition
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {liveRows.map(({ it, assignedG, macros }, idx) => (
                        <tr key={idx}>
                          <td className="px-2.5 py-2">
                            <span className="mr-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground">
                              {it.mealType}
                            </span>
                            <span className="font-medium text-foreground">
                              {it.foodName}
                            </span>
                          </td>
                          <td className="px-2.5 py-2 text-muted-foreground">
                            {assignedG} g
                          </td>
                          <td className="px-2.5 py-2">
                            <Input
                              type="number"
                              min={0}
                              max={5000}
                              step="1"
                              value={drafts[idx] ?? String(assignedG)}
                              onChange={(e) =>
                                updateGram(d.id, idx, e.target.value)
                              }
                              aria-label={`Actual grams for ${it.foodName}`}
                              className="h-7 w-20 text-xs"
                            />
                          </td>
                          <td className="px-2.5 py-2 text-right font-medium">
                            {Math.round(macros.calories)} kcal · P{" "}
                            {macros.proteinG}g · C {macros.carbsG}g · F{" "}
                            {macros.fatG}g
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
