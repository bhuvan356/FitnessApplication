import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { healthProfile } from "@/db/schema";
import {
  isAdminRole,
  isTrainerRole,
  requireSession,
} from "@/lib/auth-guards";
import { HealthProfileForm } from "@/components/health-profile-form";
import { AccountSecurityCard } from "@/components/account-security-card";

async function ProfileContent({
  searchParams,
}: {
  searchParams: Promise<{ mfaRequired?: string }>;
}) {
  const [session, resolvedParams] = await Promise.all([
    requireSession("/login"),
    searchParams,
  ]);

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

  const isPrivilegedRole =
    isAdminRole(session.user.role) || isTrainerRole(session.user.role);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Health Profile</h1>
        <p className="mt-1 text-muted-foreground">
          {session.user.name} · {session.user.email}
        </p>
      </div>

      <AccountSecurityCard
        email={session.user.email}
        emailVerified={Boolean(session.user.emailVerified)}
        initialTwoFactorEnabled={Boolean(session.user.twoFactorEnabled)}
        isPrivilegedRole={isPrivilegedRole}
        mfaRequiredBanner={resolvedParams.mfaRequired === "1"}
      />

      <HealthProfileForm initialProfile={profile ?? null} />
    </div>
  );
}

export default function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ mfaRequired?: string }>;
}) {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <ProfileContent searchParams={searchParams} />
    </Suspense>
  );
}
