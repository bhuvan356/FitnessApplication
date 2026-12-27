"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Plus } from "lucide-react";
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
  type SearchFoodResult,
} from "@/components/library-search";

export type MealType = "breakfast" | "lunch" | "dinner" | "snacks";

export interface FoodLogRow {
  id: string;
  loggedDate: string;
  mealType: MealType;
  foodName: string;
  servings: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export interface MacroTargets {
  dailyCalorieTarget: number | null;
  dailyProteinTargetG: number | null;
  dailyCarbsTargetG: number | null;
  dailyFatTargetG: number | null;
}

const MEALS: Array<{ key: MealType; label: string }> = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snacks", label: "Snacks" },
];

export function DietTracker({
  initialDate,
  initialEntries,
  targets,
}: {
  initialDate: string;
  initialEntries: FoodLogRow[];
  targets: MacroTargets | null;
}) {
  const [date, setDate] = useState(initialDate);
  const [entries, setEntries] = useState<FoodLogRow[]>(initialEntries);
  const [loadingDate, setLoadingDate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCustomFood, setShowCustomFood] = useState(false);
  const [customFoodName, setCustomFoodName] = useState("");
  const [customFoodCal, setCustomFoodCal] = useState("");
  const [customFoodProt, setCustomFoodProt] = useState("0");
  const [customFoodCarbs, setCustomFoodCarbs] = useState("0");
  const [customFoodFat, setCustomFoodFat] = useState("0");
  const [savingCustomFood, setSavingCustomFood] = useState(false);
  const [customFoodSavedMsg, setCustomFoodSavedMsg] = useState<string | null>(
    null
  );

  const [selectedFood, setSelectedFood] = useState<SearchFoodResult | null>(
    null
  );
  const [form, setForm] = useState({
    mealType: "breakfast" as MealType,
    foodName: "",
    servings: "1",
    calories: "",
    proteinG: "0",
    carbsG: "0",
    fatG: "0",
  });

  async function handleDateChange(nextDate: string) {
    setDate(nextDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
    setLoadingDate(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/diet?date=${encodeURIComponent(nextDate)}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to load entries.");
        return;
      }
      setEntries(json.entries ?? []);
    } finally {
      setLoadingDate(false);
    }
  }

  function applyFoodSelection(item: SearchFoodResult) {
    setSelectedFood(item);
    setForm((prev) => ({
      ...prev,
      foodName: item.name,
      servings: "1",
      calories: item.calories,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
    }));
  }

  function handleServingsChange(nextServings: string) {
    const mult = Number(nextServings);
    if (selectedFood && Number.isFinite(mult) && mult > 0) {
      setForm((prev) => ({
        ...prev,
        servings: nextServings,
        calories: (Number(selectedFood.calories) * mult).toFixed(1),
        proteinG: (Number(selectedFood.proteinG) * mult).toFixed(1),
        carbsG: (Number(selectedFood.carbsG) * mult).toFixed(1),
        fatG: (Number(selectedFood.fatG) * mult).toFixed(1),
      }));
      return;
    }
    setForm((prev) => ({ ...prev, servings: nextServings }));
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/diet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate: date,
          mealType: form.mealType,
          foodItemId: selectedFood?.id ?? null,
          foodName: form.foodName,
          servings: Number(form.servings) || 1,
          calories: Number(form.calories) || 0,
          proteinG: Number(form.proteinG) || 0,
          carbsG: Number(form.carbsG) || 0,
          fatG: Number(form.fatG) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to log food.");
        return;
      }

      setEntries((prev) => [...prev, json.entry]);
      setSelectedFood(null);
      setForm((prev) => ({
        ...prev,
        foodName: "",
        servings: "1",
        calories: "",
        proteinG: "0",
        carbsG: "0",
        fatG: "0",
      }));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/diet/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setErrorMsg(json.error ?? "Failed to delete entry.");
        return;
      }
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveCustomFood() {
    const trimmed = customFoodName.trim();
    if (!trimmed) {
      setErrorMsg("Enter a custom food name first.");
      return;
    }
    setSavingCustomFood(true);
    setErrorMsg(null);
    setCustomFoodSavedMsg(null);
    try {
      const res = await fetch("/api/custom/foods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          calories: Number(customFoodCal) || 0,
          proteinG: Number(customFoodProt) || 0,
          carbsG: Number(customFoodCarbs) || 0,
          fatG: Number(customFoodFat) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to save custom food.");
        return;
      }
      setSelectedFood({
        id: json.item.id,
        name: json.item.name,
        brand: json.item.brand,
        servingSize: String(json.item.servingSize),
        servingUnit: json.item.servingUnit,
        calories: String(json.item.calories),
        proteinG: String(json.item.proteinG),
        carbsG: String(json.item.carbsG),
        fatG: String(json.item.fatG),
      });
      setForm((prev) => ({
        ...prev,
        foodName: json.item.name,
        servings: "1",
        calories: String(json.item.calories),
        proteinG: String(json.item.proteinG),
        carbsG: String(json.item.carbsG),
        fatG: String(json.item.fatG),
      }));
      setCustomFoodSavedMsg(
        `Saved "${json.item.name}" to library and loaded into the form.`
      );
      setCustomFoodName("");
      setCustomFoodCal("");
      setCustomFoodProt("0");
      setCustomFoodCarbs("0");
      setCustomFoodFat("0");
      setShowCustomFood(false);
    } finally {
      setSavingCustomFood(false);
    }
  }

  const totals = entries.reduce(
    (acc, e) => ({
      calories: acc.calories + Number(e.calories),
      protein: acc.protein + Number(e.proteinG),
      carbs: acc.carbs + Number(e.carbsG),
      fat: acc.fat + Number(e.fatG),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Diet</h1>
          <p className="mt-1 text-muted-foreground">
            Search the food library or enter a quick meal entry.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="diet-date" className="text-sm text-muted-foreground">
            Date
          </Label>
          <Input
            id="diet-date"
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Calories</CardDescription>
            <CardTitle className="stat-num text-2xl">
              {Math.round(totals.calories)}
              {targets?.dailyCalorieTarget
                ? ` / ${targets.dailyCalorieTarget}`
                : ""}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                kcal
              </span>
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Protein</CardDescription>
            <CardTitle className="stat-num text-2xl">
              {totals.protein.toFixed(1)}
              {targets?.dailyProteinTargetG
                ? ` / ${targets.dailyProteinTargetG}`
                : ""}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                g
              </span>
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Carbs</CardDescription>
            <CardTitle className="stat-num text-2xl">
              {totals.carbs.toFixed(1)}
              {targets?.dailyCarbsTargetG
                ? ` / ${targets.dailyCarbsTargetG}`
                : ""}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                g
              </span>
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Fat</CardDescription>
            <CardTitle className="stat-num text-2xl">
              {totals.fat.toFixed(1)}
              {targets?.dailyFatTargetG ? ` / ${targets.dailyFatTargetG}` : ""}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                g
              </span>
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Log food</CardTitle>
          <CardDescription>
            Search the food library (2+ characters) to auto-fill macros, or type
            an entry manually.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <LibrarySearch type="foods" onSelect={applyFoodSelection} />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setShowCustomFood((v) => !v);
                setCustomFoodSavedMsg(null);
              }}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Custom Food
            </Button>
          </div>

          {showCustomFood && (
            <div className="grid gap-2 rounded-lg border border-dashed border-[var(--brand-primary)]/50 bg-[var(--brand-surface)]/60 p-3 sm:grid-cols-12 sm:items-end">
              <div className="space-y-1 sm:col-span-4">
                <Label htmlFor="custom-food-name" className="text-xs">
                  New Custom Food Name
                </Label>
                <Input
                  id="custom-food-name"
                  value={customFoodName}
                  onChange={(e) => setCustomFoodName(e.target.value)}
                  placeholder="e.g. Homemade Paneer Bowl"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="custom-food-cal" className="text-xs">
                  kcal
                </Label>
                <Input
                  id="custom-food-cal"
                  type="number"
                  min={0}
                  value={customFoodCal}
                  onChange={(e) => setCustomFoodCal(e.target.value)}
                  placeholder="320"
                />
              </div>
              <div className="space-y-1 sm:col-span-1">
                <Label htmlFor="custom-food-p" className="text-xs">
                  P (g)
                </Label>
                <Input
                  id="custom-food-p"
                  type="number"
                  min={0}
                  value={customFoodProt}
                  onChange={(e) => setCustomFoodProt(e.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-1">
                <Label htmlFor="custom-food-c" className="text-xs">
                  C (g)
                </Label>
                <Input
                  id="custom-food-c"
                  type="number"
                  min={0}
                  value={customFoodCarbs}
                  onChange={(e) => setCustomFoodCarbs(e.target.value)}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="custom-food-f" className="text-xs">
                  F (g)
                </Label>
                <Input
                  id="custom-food-f"
                  type="number"
                  min={0}
                  value={customFoodFat}
                  onChange={(e) => setCustomFoodFat(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={savingCustomFood}
                  onClick={handleSaveCustomFood}
                >
                  {savingCustomFood && (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  )}
                  Save &amp; Use
                </Button>
              </div>
            </div>
          )}

          {customFoodSavedMsg && (
            <p className="text-xs font-medium text-emerald-700">
              {customFoodSavedMsg}
            </p>
          )}

          <form
            onSubmit={handleAdd}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="log-meal">Meal</Label>
              <select
                id="log-meal"
                value={form.mealType}
                onChange={(e) =>
                  setForm({ ...form, mealType: e.target.value as MealType })
                }
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {MEALS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="log-name">Food name *</Label>
              <Input
                id="log-name"
                required
                value={form.foodName}
                onChange={(e) => {
                  setSelectedFood(null);
                  setForm({ ...form, foodName: e.target.value });
                }}
                placeholder="e.g. Grilled Chicken Breast"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-servings">Servings *</Label>
              <Input
                id="log-servings"
                type="number"
                step="0.25"
                min="0.25"
                required
                value={form.servings}
                onChange={(e) => handleServingsChange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-cal">Calories *</Label>
              <Input
                id="log-cal"
                type="number"
                step="0.1"
                required
                value={form.calories}
                onChange={(e) => setForm({ ...form, calories: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-p">Protein (g)</Label>
              <Input
                id="log-p"
                type="number"
                step="0.1"
                value={form.proteinG}
                onChange={(e) => setForm({ ...form, proteinG: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-c">Carbs (g)</Label>
              <Input
                id="log-c"
                type="number"
                step="0.1"
                value={form.carbsG}
                onChange={(e) => setForm({ ...form, carbsG: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="log-f">Fat (g)</Label>
              <Input
                id="log-f"
                type="number"
                step="0.1"
                value={form.fatG}
                onChange={(e) => setForm({ ...form, fatG: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <SaveProgressButton
                type="submit"
                saving={submitting}
                idleLabel={`Add to ${MEALS.find((m) => m.key === form.mealType)?.label}`}
                savingLabel="Logging food..."
                icon={<Plus className="h-4 w-4" />}
              />
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {MEALS.map((meal) => {
          const mealEntries = entries.filter((e) => e.mealType === meal.key);
          const mealCalories = mealEntries.reduce(
            (sum, e) => sum + Number(e.calories),
            0
          );

          return (
            <Card key={meal.key}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  <span>{meal.label}</span>
                  <span className="stat-num text-sm font-normal text-muted-foreground">
                    {Math.round(mealCalories)} kcal
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {mealEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No foods logged yet.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {mealEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 py-2.5 text-sm"
                      >
                        <div>
                          <div className="font-medium">{entry.foodName}</div>
                          <div className="stat-num text-xs text-muted-foreground">
                            {entry.servings} srv · {entry.calories} kcal · P{" "}
                            {entry.proteinG}g · C {entry.carbsG}g · F{" "}
                            {entry.fatG}g
                          </div>
                        </div>
                        <HoldToConfirmButton
                          size="xs"
                          label="Hold"
                          holdingLabel="Deleting..."
                          ariaLabel={`Hold to remove ${entry.foodName}`}
                          disabled={busyId === entry.id}
                          onConfirm={() => handleDelete(entry.id)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
