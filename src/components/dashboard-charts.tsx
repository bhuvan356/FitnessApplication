"use client";

import { useMemo, useState } from "react";
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Loader2,
  Medal,
  Scale,
  Sparkles,
  Trophy,
  X,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface DailyProgressPoint {
  date: string;
  label: string;
  calories: number;
  volumeKg: number;
  weightKg: number | null;
}

export interface WorkoutDayRecord {
  date: string;
  label: string;
  totalVolumeKg: number;
  totalSets: number;
  heaviestWeightKg: number;
  heaviestExercise: string;
  topVolumeExercise: string;
  topVolumeKg: number;
  prCount: number;
  prHighlights: string[];
}

interface WeightWonderTier {
  name: string;
  kg: number;
  line: string;
}

const WONDER_TIERS: WeightWonderTier[] = [
  { name: "Grand Piano", kg: 400, line: "You moved a grand piano." },
  { name: "Compact Car", kg: 1500, line: "You moved a whole hatchback." },
  { name: "African Elephant", kg: 6000, line: "You moved an African elephant." },
  { name: "City Bus", kg: 14000, line: "You moved a full city bus." },
  {
    name: "Commercial Airliner",
    kg: 75000,
    line: "You moved a commercial airliner.",
  },
  { name: "Blue Whale", kg: 150000, line: "You moved a blue whale." },
];

function getWonderForVolume(dayVolumeKg: number): {
  tier: WeightWonderTier | null;
  sentence: string;
} {
  let achieved: WeightWonderTier | null = null;
  for (const tier of WONDER_TIERS) {
    if (dayVolumeKg >= tier.kg) {
      achieved = tier;
    } else {
      break;
    }
  }
  if (achieved) {
    return {
      tier: achieved,
      sentence: `Total volume: ${dayVolumeKg.toLocaleString()} kg. ${achieved.line}`,
    };
  }
  return {
    tier: null,
    sentence: `Total volume: ${dayVolumeKg.toLocaleString()} kg. Strong session—every rep builds momentum.`,
  };
}

const RANGE_OPTIONS = [7, 14, 30, 90] as const;

export function DashboardCharts({
  data,
  workoutRecords,
  hasMemberAccess,
  todayIso,
}: {
  data: DailyProgressPoint[];
  workoutRecords: WorkoutDayRecord[];
  hasMemberAccess: boolean;
  todayIso: string;
}) {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30 | 90>(30);
  const [points, setPoints] = useState<DailyProgressPoint[]>(data);
  const [weightInput, setWeightInput] = useState("");
  const [savingWeight, setSavingWeight] = useState(false);
  const [weightStatus, setWeightStatus] = useState<string | null>(null);

  // Workout Record List + Carousel Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRecordDate, setSelectedRecordDate] = useState<string | null>(
    null
  );
  const [slideIdx, setSlideIdx] = useState(0);

  const visiblePoints = useMemo(
    () => points.slice(-rangeDays),
    [points, rangeDays]
  );

  const visibleRecords = useMemo(() => {
    const startDate = visiblePoints[0]?.date ?? "";
    return workoutRecords
      .filter((r) => r.date >= startDate)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [workoutRecords, visiblePoints]);

  const totalPeriodVolumeKg = useMemo(
    () => visibleRecords.reduce((sum, r) => sum + r.totalVolumeKg, 0),
    [visibleRecords]
  );

  const activeRecord = useMemo(() => {
    if (visibleRecords.length === 0) return null;
    if (selectedRecordDate) {
      const found = visibleRecords.find((r) => r.date === selectedRecordDate);
      if (found) return found;
    }
    return visibleRecords[0];
  }, [visibleRecords, selectedRecordDate]);

  function openWorkoutModal(date?: string) {
    if (date) {
      setSelectedRecordDate(date);
    } else if (visibleRecords[0]) {
      setSelectedRecordDate(visibleRecords[0].date);
    }
    setSlideIdx(0);
    setModalOpen(true);
  }

  async function handleLogBodyWeight(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(weightInput);
    if (!Number.isFinite(numeric) || numeric < 20 || numeric > 350) {
      setWeightStatus("Enter a valid weight between 20 and 350 kg.");
      return;
    }
    setSavingWeight(true);
    setWeightStatus(null);
    try {
      const res = await fetch("/api/bodyweight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loggedDate: todayIso,
          weightKg: numeric,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWeightStatus(json.error ?? "Failed to save weight.");
        return;
      }
      setPoints((prev) =>
        prev.map((p) =>
          p.date === todayIso ? { ...p, weightKg: numeric } : p
        )
      );
      setWeightInput("");
      setWeightStatus(`Saved ${numeric} kg for today.`);
    } finally {
      setSavingWeight(false);
    }
  }

  const dayWonder = getWonderForVolume(activeRecord?.totalVolumeKg ?? 0);

  return (
    <div className="space-y-4">
      {/* Range Selector Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold tracking-tight">
            Progress Trends
          </h2>
          <p className="text-xs text-muted-foreground">
            Switch between 7, 14, 30, and 90-day line plots. Click the workout
            graph to open your PR &amp; milestone carousel.
          </p>
        </div>
        <div className="flex rounded-full border border-[var(--brand-secondary)] bg-[var(--brand-surface)] p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={rangeDays === opt}
              onClick={() => setRangeDays(opt)}
              className={`stat-num rounded-full px-3 py-1 text-xs font-semibold transition ${
                rangeDays === opt
                  ? "bg-[var(--brand-primary)] text-white"
                  : "text-[#2d3e4c] hover:text-foreground"
              }`}
            >
              {opt}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Bodyweight Line Plot + Quick Log */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Scale className="h-4 w-4 text-[var(--brand-link)]" />
                  Bodyweight ({rangeDays} Days)
                </CardTitle>
                <CardDescription>Daily logged bodyweight (kg)</CardDescription>
              </div>
              {hasMemberAccess && (
                <form
                  onSubmit={handleLogBodyWeight}
                  className="flex items-center gap-1.5"
                >
                  <Input
                    type="number"
                    step="0.1"
                    min="20"
                    max="350"
                    placeholder="Today kg"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="h-8 w-24 text-xs"
                  />
                  <Button type="submit" size="xs" disabled={savingWeight}>
                    {savingWeight ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      "Log"
                    )}
                  </Button>
                </form>
              )}
            </div>
            {weightStatus && (
              <p className="text-xs text-muted-foreground">{weightStatus}</p>
            )}
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={visiblePoints}>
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
                  minTickGap={16}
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
                  name="Bodyweight (kg)"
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

        {/* Clickable Workout Volume Line Plot */}
        <Card className="transition-colors hover:border-[var(--brand-primary)]">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Dumbbell className="h-4 w-4 text-[var(--brand-earth)]" />
                  Workout Volume ({rangeDays} Days)
                </CardTitle>
                <CardDescription>
                  Click graph to open Workout Records, PRs &amp; Wonders
                </CardDescription>
              </div>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => openWorkoutModal()}
              >
                <Trophy className="mr-1 h-3.5 w-3.5" />
                Records
              </Button>
            </div>
          </CardHeader>
          <CardContent
            className="h-64 cursor-pointer"
            onClick={() => openWorkoutModal()}
            role="button"
            tabIndex={0}
            aria-label="Open workout records and PR carousel"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openWorkoutModal();
              }
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={visiblePoints}
                onClick={(state) => {
                  const clickedLabel = state?.activeLabel;
                  if (clickedLabel) {
                    const matched = visiblePoints.find(
                      (p) => p.label === clickedLabel
                    );
                    if (matched) openWorkoutModal(matched.date);
                  }
                }}
              >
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
                  minTickGap={16}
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
                  dot={{ r: 3, fill: "#517891" }}
                  activeDot={{ r: 6, fill: "#57B9FF", stroke: "#517891" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Workout Record List + Interactive Carousel Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--brand-secondary)] bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b bg-[var(--brand-surface)] px-5 py-4">
              <div>
                <h3 className="font-heading text-xl font-bold">
                  Workout Records &amp; Wonders ({rangeDays} Days)
                </h3>
                <p className="stat-num text-xs text-muted-foreground">
                  Total lifted in this window:{" "}
                  <strong>{totalPeriodVolumeKg.toLocaleString()} kg</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 hover:bg-muted"
                aria-label="Close workout records"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {visibleRecords.length === 0 || !activeRecord ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No workouts logged in the last {rangeDays} days yet. Log a
                session on the Workout page to unlock your PRs &amp; Wonders
                carousel!
              </div>
            ) : (
              <div className="grid flex-1 overflow-y-auto md:grid-cols-12">
                {/* Workout Record List */}
                <div className="border-b p-4 md:col-span-4 md:border-r md:border-b-0">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Workout Days ({visibleRecords.length})
                  </p>
                  <div className="max-h-72 space-y-1.5 overflow-y-auto md:max-h-[420px]">
                    {visibleRecords.map((rec) => {
                      const selected = rec.date === activeRecord.date;
                      return (
                        <button
                          key={rec.date}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setSelectedRecordDate(rec.date);
                            setSlideIdx(0);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg border p-2.5 text-left text-xs transition ${
                            selected
                              ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                              : "border-border hover:bg-muted/50"
                          }`}
                        >
                          <div>
                            <p
                              className={`stat-num font-semibold ${
                                selected ? "text-white" : "text-foreground"
                              }`}
                            >
                              {rec.date}
                              {selected && (
                                <span className="ml-1.5 text-[10px] font-medium uppercase tracking-wide text-white/90">
                                  (Selected)
                                </span>
                              )}
                            </p>
                            <p
                              className={`stat-num ${
                                selected ? "text-white/90" : "text-muted-foreground"
                              }`}
                            >
                              {rec.totalVolumeKg.toLocaleString()} kg ·{" "}
                              {rec.totalSets} sets
                            </p>
                          </div>
                          {rec.prCount > 0 && (
                            <span className="stat-num inline-flex items-center gap-1 rounded-full bg-[var(--brand-highlight)] px-2 py-0.5 text-[10px] font-bold text-[#111111]">
                              <Medal className="h-3 w-3" />
                              {rec.prCount} PR
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Carousel */}
                <div className="flex flex-col justify-between p-6 md:col-span-8">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Session Highlight · {activeRecord.date}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => setSlideIdx((prev) => (prev + 3) % 4)}
                        aria-label="Previous highlight"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => setSlideIdx((prev) => (prev + 1) % 4)}
                        aria-label="Next highlight"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Carousel Slide Content */}
                  <div className="my-5 flex min-h-56 flex-col items-center justify-center rounded-2xl border border-[var(--brand-secondary)] bg-[var(--brand-surface)] p-6 text-center">
                    {slideIdx === 0 && (
                      <div className="space-y-2">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-primary)] text-white">
                          <Dumbbell className="h-6 w-6" />
                        </div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Heaviest Weight That Day
                        </p>
                        <p className="stat-num text-4xl font-bold">
                          {activeRecord.heaviestWeightKg} kg
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {activeRecord.heaviestExercise}
                        </p>
                      </div>
                    )}

                    {slideIdx === 1 && (
                      <div className="space-y-2">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-secondary)] text-[#111111]">
                          <Award className="h-6 w-6" />
                        </div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Greatest Volume That Day
                        </p>
                        <p className="stat-num text-4xl font-bold">
                          {activeRecord.totalVolumeKg.toLocaleString()} kg
                        </p>
                        <p className="stat-num text-sm text-muted-foreground">
                          Top exercise: {activeRecord.topVolumeExercise} (
                          {activeRecord.topVolumeKg.toLocaleString()} kg)
                        </p>
                      </div>
                    )}

                    {slideIdx === 2 && (
                      <div className="w-full max-w-md space-y-2.5">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-highlight)] text-[#111111]">
                          <Medal className="h-6 w-6" />
                        </div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          PR
                        </p>
                        {activeRecord.prCount > 0 ? (
                          <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-left">
                            {activeRecord.prHighlights.map((h, i) => (
                              <li
                                key={i}
                                className="stat-num flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-xs font-medium shadow-xs"
                              >
                                <Medal
                                  className="h-4 w-4 shrink-0 text-amber-500"
                                  aria-hidden="true"
                                />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="pt-1 text-sm font-medium text-muted-foreground">
                            No new PRs this session
                          </p>
                        )}
                      </div>
                    )}

                    {slideIdx === 3 && (
                      <div className="w-full max-w-md space-y-3">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-highlight)] text-[#111111]">
                          <Sparkles className="h-6 w-6" />
                        </div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Wonders
                        </p>
                        {dayWonder.tier && (
                          <p className="font-heading text-3xl font-bold">
                            {dayWonder.tier.name}
                          </p>
                        )}
                        <p className="stat-num text-sm font-medium text-foreground">
                          {dayWonder.sentence}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Slide Dots */}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {[
                      "Heaviest Lift",
                      "Greatest Volume",
                      "PR",
                      "Wonders",
                    ].map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={slideIdx === idx}
                        onClick={() => setSlideIdx(idx)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                          slideIdx === idx
                            ? "bg-[var(--brand-primary)] text-white"
                            : "bg-muted text-[#2d3e4c] hover:text-foreground"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
