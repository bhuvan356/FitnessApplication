"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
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

export interface TrainerWeightPoint {
  date: string;
  label: string;
  weightKg: number | null;
}

export interface TrainerVolumePoint {
  date: string;
  label: string;
  volumeKg: number;
}

export function TrainerClientCharts({
  days,
  weightSeries,
  volumeSeries,
}: {
  days: number;
  weightSeries: TrainerWeightPoint[];
  volumeSeries: TrainerVolumePoint[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Bodyweight ({days} Days)</CardTitle>
          <CardDescription>Logged weight in kg</CardDescription>
        </CardHeader>
        <CardContent className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weightSeries}>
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
                name="Weight (kg)"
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

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Workout Volume ({days} Days)
          </CardTitle>
          <CardDescription>Total daily volume (reps × kg)</CardDescription>
        </CardHeader>
        <CardContent className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={volumeSeries}>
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
                dot={{ r: 2.5, fill: "#517891" }}
                activeDot={{ r: 5, fill: "#57B9FF", stroke: "#517891" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
