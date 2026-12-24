"use client";

import { useRef, useState } from "react";
import Papa from "papaparse";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface AdminExerciseRow {
  id: string;
  name: string;
  muscleGroup: string;
  secondaryMuscles: string | null;
  equipment: string | null;
  instructions: string | null;
  isActive: boolean;
}

const EMPTY_FORM = {
  name: "",
  muscleGroup: "",
  secondaryMuscles: "",
  equipment: "",
  instructions: "",
};

export function ExercisesManager({
  initialItems,
}: {
  initialItems: AdminExerciseRow[];
}) {
  const [items, setItems] = useState<AdminExerciseRow[]>(initialItems);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function refreshList() {
    const res = await fetch("/api/admin/exercises");
    if (!res.ok) return;
    const json = await res.json();
    setItems(json.items ?? []);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/admin/exercises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to add exercise.");
        return;
      }

      setItems((prev) =>
        [...prev, json.item].sort((a, b) => a.name.localeCompare(b.name))
      );
      setForm(EMPTY_FORM);
      setStatusMsg(`Added "${json.item.name}".`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(item: AdminExerciseRow) {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/exercises/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to update exercise.");
        return;
      }
      setItems((prev) => prev.map((x) => (x.id === item.id ? json.item : x)));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: AdminExerciseRow) {
    if (!window.confirm(`Delete "${item.name}" from the exercise library?`)) {
      return;
    }
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/exercises/${item.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to delete exercise.");
        return;
      }
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setStatusMsg(`Deleted "${item.name}".`);
    } finally {
      setBusyId(null);
    }
  }

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setErrorMsg(null);
    setStatusMsg(null);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const res = await fetch("/api/admin/exercises/import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rows: results.data }),
          });
          const json = await res.json();
          if (!res.ok) {
            setErrorMsg(json.error ?? "CSV import failed.");
            return;
          }
          await refreshList();
          setStatusMsg(
            `Imported ${json.inserted} exercise(s). Skipped ${json.skipped}.`
          );
        } finally {
          setImporting(false);
          if (fileRef.current) fileRef.current.value = "";
        }
      },
      error: () => {
        setErrorMsg("Could not parse CSV file.");
        setImporting(false);
      },
    });
  }

  return (
    <div className="space-y-6">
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

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Add exercise</CardTitle>
            <CardDescription>
              CSV columns: name, muscle_group, secondary_muscles, equipment,
              instructions
            </CardDescription>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleCsvUpload}
            />
            <Button
              type="button"
              variant="outline"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
            >
              {importing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              Import CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="ex-name">Name *</Label>
              <Input
                id="ex-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Barbell Bench Press"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ex-muscle">Muscle group *</Label>
              <Input
                id="ex-muscle"
                required
                value={form.muscleGroup}
                onChange={(e) =>
                  setForm({ ...form, muscleGroup: e.target.value })
                }
                placeholder="Chest"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ex-equipment">Equipment</Label>
              <Input
                id="ex-equipment"
                value={form.equipment}
                onChange={(e) =>
                  setForm({ ...form, equipment: e.target.value })
                }
                placeholder="Barbell"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ex-secondary">Secondary muscles</Label>
              <Input
                id="ex-secondary"
                value={form.secondaryMuscles}
                onChange={(e) =>
                  setForm({ ...form, secondaryMuscles: e.target.value })
                }
                placeholder="Triceps, Anterior Delts"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="ex-instructions">Instructions</Label>
              <Input
                id="ex-instructions"
                value={form.instructions}
                onChange={(e) =>
                  setForm({ ...form, instructions: e.target.value })
                }
                placeholder="Optional form cues"
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Add exercise
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Exercise Library ({items.length})</CardTitle>
          <CardDescription>
            Active exercises are searchable by logged-in users (search-only, no
            browsing).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Name</th>
                  <th className="py-2 pr-4 font-medium">Muscle group</th>
                  <th className="py-2 pr-4 font-medium">Equipment</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No exercises yet. Add one above or import a CSV.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="border-b last:border-b-0">
                      <td className="py-3 pr-4 font-medium">{item.name}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {item.muscleGroup}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {item.equipment ?? "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-medium">
                          {item.isActive ? "Active" : "Hidden"}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === item.id}
                            onClick={() => handleToggleActive(item)}
                          >
                            {item.isActive ? "Hide" : "Show"}
                          </Button>
                          <Button
                            size="icon"
                            variant="destructive"
                            aria-label={`Delete ${item.name}`}
                            disabled={busyId === item.id}
                            onClick={() => handleDelete(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
