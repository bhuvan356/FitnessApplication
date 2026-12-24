import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { healthProfile } from "@/db/schema";
import { requireSession } from "@/lib/auth-guards";
import { HealthProfileForm } from "@/components/health-profile-form";

async function ProfileContent() {
  const session = await requireSession("/login");

  const [profile] = await db
    .select({
      age: healthProfile.age,
      gender: healthProfile.gender,
      heightCm: healthProfile.heightCm,
      currentWeightKg: healthProfile.currentWeightKg,
      targetWeightKg: healthProfile.targetWeightKg,
      activityLevel: healthProfile.activityLevel,
      goal: healthProfile.goal,
      dailyCalorieTarget: healthProfile.dailyCalorieTarget,
      dailyProteinTargetG: healthProfile.dailyProteinTargetG,
      dailyCarbsTargetG: healthProfile.dailyCarbsTargetG,
      dailyFatTargetG: healthProfile.dailyFatTargetG,
      medicalNotes: healthProfile.medicalNotes,
    })
    .from(healthProfile)
    .where(eq(healthProfile.userId, session.user.id))
    .limit(1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Health Profile</h1>
        <p className="mt-1 text-muted-foreground">
          {session.user.name} · {session.user.email}
        </p>
      </div>

      <HealthProfileForm initialProfile={profile ?? null} />
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <ProfileContent />
    </Suspense>
  );
}
