import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";

export type DayLogStatus = "both" | "single" | "none";

export interface CalendarCellMeta {
  date: Date;
  iso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  status: DayLogStatus;
  hasWorkout: boolean;
  hasDiet: boolean;
  hasWeight: boolean;
  connectLeft: boolean;
  connectRight: boolean;
  inStreak: boolean;
  ariaLabel: string;
}

/**
 * Builds a 7-column (Sun–Sat) month grid with per-day log status and
 * row-scoped streak connectivity so consecutive logged days join into
 * continuous rounded bands that round off at week and month breaks.
 */
export function buildCalendarMonthGrid(
  month: Date,
  workoutDates: Set<string>,
  dietDates: Set<string>,
  weightDates: Set<string>
): CalendarCellMeta[][] {
  const monthStart = startOfMonth(month);
  const monthEnd = endOfMonth(month);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  const allDays = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const weeks: CalendarCellMeta[][] = [];

  for (let i = 0; i < allDays.length; i += 7) {
    const rowDays = allDays.slice(i, i + 7);
    const rowStates = rowDays.map((d) => {
      const iso = format(d, "yyyy-MM-dd");
      const inCurrentMonth = isSameMonth(d, month);
      const hasWorkout = inCurrentMonth && workoutDates.has(iso);
      const hasDiet = inCurrentMonth && dietDates.has(iso);
      const hasWeight = inCurrentMonth && weightDates.has(iso);
      const status: DayLogStatus =
        hasWorkout && hasDiet
          ? "both"
          : hasWorkout || hasDiet
            ? "single"
            : "none";
      return {
        date: d,
        iso,
        dayNumber: d.getDate(),
        inCurrentMonth,
        status,
        hasWorkout,
        hasDiet,
        hasWeight,
      };
    });

    const rowCells: CalendarCellMeta[] = rowStates.map((cell, colIdx) => {
      const isLogged = cell.inCurrentMonth && cell.status !== "none";
      const prev = colIdx > 0 ? rowStates[colIdx - 1] : null;
      const next = colIdx < 6 ? rowStates[colIdx + 1] : null;

      const connectLeft =
        isLogged && Boolean(prev && prev.inCurrentMonth && prev.status !== "none");
      const connectRight =
        isLogged && Boolean(next && next.inCurrentMonth && next.status !== "none");
      const inStreak = connectLeft || connectRight;

      const dateLabel = format(cell.date, "MMMM d, yyyy");
      const statusText =
        cell.status === "both"
          ? "workout and diet logged"
          : cell.hasWorkout
            ? "workout logged"
            : cell.hasDiet
              ? "diet logged"
              : "nothing logged";
      const streakText = inStreak ? ", part of streak" : "";
      const weightText = cell.hasWeight ? ", weigh-in recorded" : "";

      return {
        ...cell,
        connectLeft,
        connectRight,
        inStreak,
        ariaLabel: `${dateLabel} — ${statusText}${streakText}${weightText}`,
      };
    });

    weeks.push(rowCells);
  }

  return weeks;
}
