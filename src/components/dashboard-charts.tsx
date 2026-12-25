"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
}

export function DashboardCharts({ data }: { data: DailyProgressPoint[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">7-Day Calories</CardTitle>
          <CardDescription>Daily logged calorie intake (kcal)</CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#d5cfc7"
              />
              <XAxis
                dataKey="label"
                fontSize={12}
                tickLine={false}
                stroke="#464e56"
              />
              <YAxis
                fontSize={12}
                tickLine={false}
                axisLine={false}
                stroke="#464e56"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#ad9e90",
                  borderRadius: "0.75rem",
                  color: "#111111",
                }}
              />
              <Bar
                dataKey="calories"
                name="Calories (kcal)"
                fill="#5C8DC5"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">7-Day Workout Volume</CardTitle>
          <CardDescription>Total reps × weight per day (kg)</CardDescription>
        </CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#d5cfc7"
              />
              <XAxis
                dataKey="label"
                fontSize={12}
                tickLine={false}
                stroke="#464e56"
              />
              <YAxis
                fontSize={12}
                tickLine={false}
                axisLine={false}
                stroke="#464e56"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#ad9e90",
                  borderRadius: "0.75rem",
                  color: "#111111",
                }}
              />
              <Bar
                dataKey="volumeKg"
                name="Volume (kg)"
                fill="#FF6F59"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
