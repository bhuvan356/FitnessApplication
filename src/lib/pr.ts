export interface HistoricalSet {
  exerciseName: string;
  reps: number;
  weightKg: number;
}

export interface ExercisePrHistory {
  maxWeight: number;
  /** Maps canonical weight string (e.g. "120.00") to max reps achieved at that weight. */
  maxRepsByWeight: Map<string, number>;
}

export interface DetectedPr {
  exerciseName: string;
  weightKg: number;
  reps: number;
  kind: "weight" | "reps";
  label: string;
}

export function normalizeExerciseKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function toWeightKey(weightKg: number): string {
  return Number(weightKg).toFixed(2);
}

export function formatWeight(weightKg: number): string {
  const rounded = Math.round(weightKg * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Evaluates a single set against prior-session history for that exercise.
 * - First-time exercise (no prior history) is NOT a PR.
 * - Heavier weight than ever before for that exercise = weight PR.
 * - More reps than ever before at the same exact weight = reps PR.
 */
export function evaluateSetAgainstHistory(
  set: HistoricalSet,
  priorHistory: ExercisePrHistory | undefined
): DetectedPr | null {
  if (!priorHistory) return null;

  const weight = Number(set.weightKg);
  const reps = Math.round(Number(set.reps));
  if (!Number.isFinite(weight) || weight < 0 || !Number.isFinite(reps) || reps <= 0) {
    return null;
  }

  const wKey = toWeightKey(weight);
  const prevRepsAtWeight = priorHistory.maxRepsByWeight.get(wKey);

  if (weight > priorHistory.maxWeight) {
    return {
      exerciseName: set.exerciseName.trim(),
      weightKg: weight,
      reps,
      kind: "weight",
      label: `${set.exerciseName.trim()} — ${formatWeight(weight)} kg × ${reps} (heavier weight, prev ${formatWeight(priorHistory.maxWeight)} kg)`,
    };
  }

  if (prevRepsAtWeight !== undefined && reps > prevRepsAtWeight) {
    return {
      exerciseName: set.exerciseName.trim(),
      weightKg: weight,
      reps,
      kind: "reps",
      label: `${set.exerciseName.trim()} — ${formatWeight(weight)} kg × ${reps} (more reps at ${formatWeight(weight)} kg, prev ${prevRepsAtWeight})`,
    };
  }

  return null;
}

/**
 * Updates the all-time history map with a completed session's sets.
 * Call this AFTER evaluating all sets in the session so sets within the same
 * session are compared strictly against earlier sessions.
 */
export function recordSessionInHistory(
  historyMap: Map<string, ExercisePrHistory>,
  sessionSets: HistoricalSet[]
): void {
  for (const s of sessionSets) {
    const key = normalizeExerciseKey(s.exerciseName);
    const weight = Number(s.weightKg);
    const reps = Math.round(Number(s.reps));
    if (!key || !Number.isFinite(weight) || weight < 0 || !Number.isFinite(reps) || reps <= 0) {
      continue;
    }

    let entry = historyMap.get(key);
    if (!entry) {
      entry = { maxWeight: weight, maxRepsByWeight: new Map() };
      historyMap.set(key, entry);
    }

    if (weight > entry.maxWeight) {
      entry.maxWeight = weight;
    }

    const wKey = toWeightKey(weight);
    const prevReps = entry.maxRepsByWeight.get(wKey) ?? 0;
    if (reps > prevReps) {
      entry.maxRepsByWeight.set(wKey, reps);
    }
  }
}

/**
 * Evaluates all sets in a single session against all earlier sessions' history
 * and returns deduplicated PRs broken in that session.
 */
export function evaluateSessionPrs(
  sessionSets: HistoricalSet[],
  historyMap: Map<string, ExercisePrHistory>
): DetectedPr[] {
  // Keep best PR per exercise + kind/weight so multiple sets in one session don't duplicate
  const bestWeightPrByEx = new Map<string, DetectedPr>();
  const bestRepsPrByExWeight = new Map<string, DetectedPr>();

  for (const s of sessionSets) {
    const exKey = normalizeExerciseKey(s.exerciseName);
    const pr = evaluateSetAgainstHistory(s, historyMap.get(exKey));
    if (!pr) continue;

    if (pr.kind === "weight") {
      const existing = bestWeightPrByEx.get(exKey);
      if (
        !existing ||
        pr.weightKg > existing.weightKg ||
        (pr.weightKg === existing.weightKg && pr.reps > existing.reps)
      ) {
        bestWeightPrByEx.set(exKey, pr);
      }
    } else {
      const repKey = `${exKey}::${toWeightKey(pr.weightKg)}`;
      const existing = bestRepsPrByExWeight.get(repKey);
      if (!existing || pr.reps > existing.reps) {
        bestRepsPrByExWeight.set(repKey, pr);
      }
    }
  }

  return [...bestWeightPrByEx.values(), ...bestRepsPrByExWeight.values()];
}
