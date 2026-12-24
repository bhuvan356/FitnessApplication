import { Suspense } from "react";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-guards";
import { ExercisesManager } from "@/components/admin/exercises-manager";

async function AdminExercisesContent() {
  await requireAdmin();

  const rows = await db
    .select({
      id: exercise.id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup,
      secondaryMuscles: exercise.secondaryMuscles,
      equipment: exercise.equipment,
      instructions: exercise.instructions,
      isActive: exercise.isActive,
    })
    .from(exercise)
    .orderBy(asc(exercise.name));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Exercise Library</h1>
      </div>

      <ExercisesManager initialItems={rows} />
    </div>
  );
}

export default function AdminExercisesPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <AdminExercisesContent />
    </Suspense>
  );
}
