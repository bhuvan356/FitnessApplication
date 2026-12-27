"use client";

import { useState } from "react";
import { sanitizeInputLive } from "@/lib/sanitize";
import { AlertCircle, CheckCircle2, Save } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

export interface HealthProfileData {
  age: number | null;
  gender: string | null;
  heightCm: string | null;
  currentWeightKg: string | null;
  targetWeightKg: string | null;
  activityLevel: string | null;
  goal: string | null;
  dailyCalorieTarget: number | null;
  dailyProteinTargetG: number | null;
  dailyCarbsTargetG: number | null;
  dailyFatTargetG: number | null;
  medicalNotes: string | null;
}

export function HealthProfileForm({
  initialProfile,
}: {
  initialProfile: HealthProfileData | null;
}) {
  const [form, setForm] = useState({
    age: initialProfile?.age?.toString() ?? "",
    gender: initialProfile?.gender ?? "",
    heightCm: initialProfile?.heightCm ?? "",
    currentWeightKg: initialProfile?.currentWeightKg ?? "",
    targetWeightKg: initialProfile?.targetWeightKg ?? "",
    activityLevel: initialProfile?.activityLevel ?? "moderate",
    goal: initialProfile?.goal ?? "recomposition",
    dailyCalorieTarget: initialProfile?.dailyCalorieTarget?.toString() ?? "",
    dailyProteinTargetG: initialProfile?.dailyProteinTargetG?.toString() ?? "",
    dailyCarbsTargetG: initialProfile?.dailyCarbsTargetG?.toString() ?? "",
    dailyFatTargetG: initialProfile?.dailyFatTargetG?.toString() ?? "",
    medicalNotes: initialProfile?.medicalNotes ?? "",
  });

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/health-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to save health details.");
        return;
      }
      setSaved(true);
      setStatusMsg("Health details saved.");
      setTimeout(() => setSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Health Details & Daily Targets</CardTitle>
        <CardDescription>
          Update your body metrics, goal, and daily calorie/macro targets.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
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

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="hp-age">Age</Label>
              <Input
                id="hp-age"
                type="number"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                placeholder="28"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-gender">Gender</Label>
              <Input
                id="hp-gender"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                placeholder="Optional"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-height">Height (cm)</Label>
              <Input
                id="hp-height"
                type="number"
                step="0.1"
                value={form.heightCm}
                onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                placeholder="175"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-weight">Current Weight (kg)</Label>
              <Input
                id="hp-weight"
                type="number"
                step="0.1"
                value={form.currentWeightKg}
                onChange={(e) =>
                  setForm({ ...form, currentWeightKg: e.target.value })
                }
                placeholder="75"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-target-weight">Target Weight (kg)</Label>
              <Input
                id="hp-target-weight"
                type="number"
                step="0.1"
                value={form.targetWeightKg}
                onChange={(e) =>
                  setForm({ ...form, targetWeightKg: e.target.value })
                }
                placeholder="70"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-activity">Activity Level</Label>
              <select
                id="hp-activity"
                value={form.activityLevel}
                onChange={(e) =>
                  setForm({ ...form, activityLevel: e.target.value })
                }
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <option value="sedentary">Sedentary</option>
                <option value="light">Lightly active</option>
                <option value="moderate">Moderately active</option>
                <option value="active">Very active</option>
                <option value="very_active">Athlete / Extra active</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-goal">Goal</Label>
              <select
                id="hp-goal"
                value={form.goal}
                onChange={(e) => setForm({ ...form, goal: e.target.value })}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <option value="cut">Fat loss (Cut)</option>
                <option value="recomposition">Body recomposition</option>
                <option value="maintain">Maintain weight</option>
                <option value="bulk">Muscle gain (Bulk)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-calories">Daily Calorie Target</Label>
              <Input
                id="hp-calories"
                type="number"
                value={form.dailyCalorieTarget}
                onChange={(e) =>
                  setForm({ ...form, dailyCalorieTarget: e.target.value })
                }
                placeholder="2000"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-protein">Daily Protein Target (g)</Label>
              <Input
                id="hp-protein"
                type="number"
                value={form.dailyProteinTargetG}
                onChange={(e) =>
                  setForm({ ...form, dailyProteinTargetG: e.target.value })
                }
                placeholder="150"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-carbs">Daily Carbs Target (g)</Label>
              <Input
                id="hp-carbs"
                type="number"
                value={form.dailyCarbsTargetG}
                onChange={(e) =>
                  setForm({ ...form, dailyCarbsTargetG: e.target.value })
                }
                placeholder="200"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hp-fat">Daily Fat Target (g)</Label>
              <Input
                id="hp-fat"
                type="number"
                value={form.dailyFatTargetG}
                onChange={(e) =>
                  setForm({ ...form, dailyFatTargetG: e.target.value })
                }
                placeholder="65"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hp-notes">Health / Medical Notes</Label>
            <textarea
              id="hp-notes"
              rows={3}
              value={form.medicalNotes}
              onChange={(e) =>
                setForm({
                  ...form,
                  medicalNotes: sanitizeInputLive(e.target.value, {
                    multiline: true,
                  }),
                })
              }
              placeholder="Optional allergies, injuries, or notes..."
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          </div>

          <SaveProgressButton
            type="submit"
            saving={saving}
            saved={saved}
            idleLabel="Save health details"
            savingLabel="Saving health details..."
            savedLabel="Health details saved"
            icon={<Save className="h-4 w-4" />}
          />
        </form>
      </CardContent>
    </Card>
  );
}
