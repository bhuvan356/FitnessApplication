"use client";

import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { Loader2, Search } from "lucide-react";

export interface SearchFoodResult {
  id: string;
  name: string;
  brand: string | null;
  servingSize: string;
  servingUnit: string;
  calories: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export interface SearchExerciseResult {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string | null;
}

type SearchProps =
  | {
      type: "foods";
      onSelect: (item: SearchFoodResult) => void;
      placeholder?: string;
    }
  | {
      type: "exercises";
      onSelect: (item: SearchExerciseResult) => void;
      placeholder?: string;
    };

export function LibrarySearch(props: SearchProps) {
  const { type, placeholder } = props;
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [foods, setFoods] = useState<SearchFoodResult[]>([]);
  const [exercises, setExercises] = useState<SearchExerciseResult[]>([]);

  function handleQueryChange(next: string) {
    setQuery(next);
    if (next.trim().length < 2) {
      setFoods([]);
      setExercises([]);
      setLoading(false);
    }
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search/${type}?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (type === "foods") {
          setFoods(json.items ?? []);
        } else {
          setExercises(json.items ?? []);
        }
      } catch {
        // Ignore aborted requests
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, type]);

  const trimmedLen = query.trim().length;
  const count = type === "foods" ? foods.length : exercises.length;

  return (
    <Command
      shouldFilter={false}
      className="rounded-lg border bg-popover text-popover-foreground"
    >
      <div className="flex items-center border-b px-3">
        <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
        <Command.Input
          value={query}
          onValueChange={handleQueryChange}
          placeholder={
            placeholder ??
            (type === "foods"
              ? "Search foods (type at least 2 characters)..."
              : "Search exercises (type at least 2 characters)...")
          }
          className="flex h-10 w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
        />
        {loading && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
        )}
      </div>

      <Command.List className="max-h-60 overflow-y-auto p-1">
        {trimmedLen < 2 ? (
          <div className="px-3 py-4 text-center text-xs text-muted-foreground">
            Type at least 2 characters to search.
          </div>
        ) : !loading && count === 0 ? (
          <Command.Empty className="px-3 py-4 text-center text-xs text-muted-foreground">
            No matching {type} found.
          </Command.Empty>
        ) : type === "foods" ? (
          foods.map((item) => (
            <Command.Item
              key={item.id}
              value={item.id}
              onSelect={() => {
                if (props.type === "foods") props.onSelect(item);
                handleQueryChange("");
              }}
              className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm aria-selected:bg-accent"
            >
              <div>
                <div className="font-medium">{item.name}</div>
                <div className="text-xs text-muted-foreground">
                  {item.servingSize} {item.servingUnit}
                  {item.brand ? ` · ${item.brand}` : ""}
                </div>
              </div>
              <div className="text-right text-xs text-muted-foreground">
                <div className="font-medium text-foreground">
                  {item.calories} kcal
                </div>
                <div>
                  P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                </div>
              </div>
            </Command.Item>
          ))
        ) : (
          exercises.map((item) => (
            <Command.Item
              key={item.id}
              value={item.id}
              onSelect={() => {
                if (props.type === "exercises") props.onSelect(item);
                handleQueryChange("");
              }}
              className="flex cursor-pointer items-center justify-between rounded-md px-3 py-2 text-sm aria-selected:bg-accent"
            >
              <div className="font-medium">{item.name}</div>
              <div className="text-xs text-muted-foreground">
                {item.muscleGroup}
                {item.equipment ? ` · ${item.equipment}` : ""}
              </div>
            </Command.Item>
          ))
        )}
      </Command.List>
    </Command>
  );
}
