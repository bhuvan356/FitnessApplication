"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Papa from "papaparse";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
  Upload,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface AdminFoodRow {
  id: string;
  name: string;
  brand: string | null;
  servingSize: string;
  servingUnit: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  fiberG: string | null;
  category: string | null;
  isActive: boolean;
}

const EMPTY_FORM = {
  name: "",
  brand: "",
  servingSize: "100",
  servingUnit: "g",
  calories: "",
  proteinG: "0",
  carbsG: "0",
  fatG: "0",
  fiberG: "0",
  category: "",
};

const PAGE_SIZE = 50;

export function FoodsManager({
  initialItems,
  initialTotal,
}: {
  initialItems: AdminFoodRow[];
  initialTotal?: number;
}) {
  const [items, setItems] = useState<AdminFoodRow[]>(initialItems);
  const [total, setTotal] = useState<number>(initialTotal ?? initialItems.length);
  const [page, setPage] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const isFirstRender = useRef(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchList = useCallback(async (q: string, targetPage: number) => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: String(PAGE_SIZE),
      });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/foods?${params.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      setItems(json.items ?? []);
      setTotal(typeof json.total === "number" ? json.total : (json.items ?? []).length);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void fetchList(searchQuery, page);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, page, fetchList]);

  async function refreshList() {
    await fetchList(searchQuery, page);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/admin/foods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to add food item.");
        return;
      }

      setForm(EMPTY_FORM);
      await fetchList(searchQuery, page);
      setStatusMsg(`Added "${json.item.name}".`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(item: AdminFoodRow) {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/foods/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to update food item.");
        return;
      }
      setItems((prev) => prev.map((x) => (x.id === item.id ? json.item : x)));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: AdminFoodRow) {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/foods/${item.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Failed to delete food item.");
        return;
      }
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setTotal((t) => Math.max(0, t - 1));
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
          const res = await fetch("/api/admin/foods/import", {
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
            `Imported ${json.inserted} food item(s). Skipped ${json.skipped}.`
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
            <CardTitle>Add food item</CardTitle>
            <CardDescription>
              CSV columns: name, brand, serving_size, serving_unit, calories,
              protein_g, carbs_g, fat_g, fiber_g, category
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
          <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="food-name">Name *</Label>
              <Input
                id="food-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Chicken Breast (cooked)"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-brand">Brand</Label>
              <Input
                id="food-brand"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="Optional"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-serving">Serving *</Label>
              <Input
                id="food-serving"
                type="number"
                step="0.01"
                required
                value={form.servingSize}
                onChange={(e) =>
                  setForm({ ...form, servingSize: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-unit">Unit *</Label>
              <Input
                id="food-unit"
                required
                value={form.servingUnit}
                onChange={(e) =>
                  setForm({ ...form, servingUnit: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-cal">Calories *</Label>
              <Input
                id="food-cal"
                type="number"
                step="0.01"
                required
                value={form.calories}
                onChange={(e) => setForm({ ...form, calories: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-p">Protein (g)</Label>
              <Input
                id="food-p"
                type="number"
                step="0.01"
                value={form.proteinG}
                onChange={(e) => setForm({ ...form, proteinG: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-c">Carbs (g)</Label>
              <Input
                id="food-c"
                type="number"
                step="0.01"
                value={form.carbsG}
                onChange={(e) => setForm({ ...form, carbsG: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="food-f">Fat (g)</Label>
              <Input
                id="food-f"
                type="number"
                step="0.01"
                value={form.fatG}
                onChange={(e) => setForm({ ...form, fatG: e.target.value })}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Add food
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Food Library ({total})</CardTitle>
              <CardDescription>
                Active items are searchable by logged-in users (search-only, no
                browsing).
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, brand, category..."
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Name</th>
                  <th className="py-2 pr-4 font-medium">Serving</th>
                  <th className="py-2 pr-4 font-medium">kcal</th>
                  <th className="py-2 pr-4 font-medium">P / C / F (g)</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No food items yet. Add one above or import a CSV.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="border-b last:border-b-0">
                      <td className="py-3 pr-4">
                        <div className="font-medium">{item.name}</div>
                        {item.brand && (
                          <div className="text-xs text-muted-foreground">
                            {item.brand}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {item.servingSize} {item.servingUnit}
                      </td>
                      <td className="py-3 pr-4">{item.calories}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {item.proteinG} / {item.carbsG} / {item.fatG}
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
                          <HoldToConfirmButton
                            size="xs"
                            label="Hold"
                            holdingLabel="Deleting..."
                            ariaLabel={`Hold to delete ${item.name}`}
                            disabled={busyId === item.id}
                            onConfirm={() => handleDelete(item)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              {loadingList && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Page {page} of {totalPages} · {total} total
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="xs"
                variant="outline"
                disabled={page <= 1 || loadingList}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={page >= totalPages || loadingList}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
