import { Suspense } from "react";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { healthProfile, trainerClient, user } from "@/db/schema";
import {
  isAdminRole,
  isTrainerRole,
  requireSession,
} from "@/lib/auth-guards";
import { HealthProfileForm } from "@/components/health-profile-form";
import { AccountSecurityCard } from "@/components/account-security-card";
import { ClientTrainerCard } from "@/components/client-trainer-card";
import { PrivacyDataCard } from "@/components/privacy-data-card";

async function ProfileContent({
  searchParams,
}: {
  searchParams: Promise<{ mfaRequired?: string }>;
}) {
  const [session, resolvedParams] = await Promise.all([
    requireSession("/login"),
    searchParams,
  ]);

  const [[profile], trainerLinks, [consentRow]] = await Promise.all([
    db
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
      .limit(1),
    db
      .select({
        linkId: trainerClient.id,
        trainerId: trainerClient.trainerId,
        status: trainerClient.status,
        shareMedicalNotes: trainerClient.shareMedicalNotes,
        shareMedicalNotesUpdatedAt: trainerClient.shareMedicalNotesUpdatedAt,
        invitedAt: trainerClient.invitedAt,
        acceptedAt: trainerClient.acceptedAt,
        trainerName: user.name,
        trainerEmail: user.email,
      })
      .from(trainerClient)
      .innerJoin(user, eq(trainerClient.trainerId, user.id))
      .where(
        and(
          eq(trainerClient.clientId, session.user.id),
          inArray(trainerClient.status, ["active", "pending"])
        )
      )
      .orderBy(desc(trainerClient.acceptedAt), desc(trainerClient.invitedAt)),
    db
      .select({
        privacyConsentAcceptedAt: user.privacyConsentAcceptedAt,
        privacyConsentVersion: user.privacyConsentVersion,
      })
      .from(user)
      .where(eq(user.id, session.user.id))
      .limit(1),
  ]);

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

      <ClientTrainerCard
        initialLinks={trainerLinks.map((l) => ({
          linkId: l.linkId,
          trainerId: l.trainerId,
          trainerName: l.trainerName,
          trainerEmail: l.trainerEmail,
          status: l.status as "active" | "pending",
          shareMedicalNotes: l.shareMedicalNotes,
          shareMedicalNotesUpdatedAt:
            l.shareMedicalNotesUpdatedAt?.toISOString() ?? null,
          invitedAt: l.invitedAt.toISOString(),
          acceptedAt: l.acceptedAt?.toISOString() ?? null,
        }))}
      />

      <HealthProfileForm initialProfile={profile ?? null} />

      <PrivacyDataCard
        consentAcceptedAt={
          consentRow?.privacyConsentAcceptedAt?.toISOString() ?? null
        }
        consentVersion={consentRow?.privacyConsentVersion ?? null}
      />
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
