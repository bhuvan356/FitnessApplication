import { Suspense } from "react";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { healthProfile, trainerClient, user } from "@/db/schema";
import { requireTrainer } from "@/lib/auth-guards";
import { TrainerDashboard } from "@/components/trainer/trainer-dashboard";
import { Skeleton } from "@/components/ui/skeleton";

async function TrainerContent() {
  const session = await requireTrainer();
  const trainerId = session.user.id;

  const links = await db
    .select({
      linkId: trainerClient.id,
      clientId: trainerClient.clientId,
      status: trainerClient.status,
      shareMedicalNotes: trainerClient.shareMedicalNotes,
      invitedAt: trainerClient.invitedAt,
      acceptedAt: trainerClient.acceptedAt,
      clientName: user.name,
      clientEmail: user.email,
      goal: healthProfile.goal,
      currentWeightKg: healthProfile.currentWeightKg,
      targetWeightKg: healthProfile.targetWeightKg,
    })
    .from(trainerClient)
    .innerJoin(user, eq(trainerClient.clientId, user.id))
    .leftJoin(healthProfile, eq(healthProfile.userId, user.id))
    .where(
      and(
        eq(trainerClient.trainerId, trainerId),
        inArray(trainerClient.status, ["active", "pending"])
      )
    )
    .orderBy(desc(trainerClient.acceptedAt), desc(trainerClient.invitedAt));

  // Privacy-first: do NOT pre-list all users (visitors or members); trainer must search by name.
  const initialCandidates: Array<{ id: string; name: string }> = [];

  const initialClients = links.map((l) => {
    const isActive = l.status === "active";
    return {
      linkId: l.linkId,
      clientId: l.clientId,
      name: l.clientName,
      email: isActive ? l.clientEmail : "Pending client acceptance",
      status: l.status as "active" | "pending",
      shareMedicalNotes: l.shareMedicalNotes,
      invitedAt: l.invitedAt.toISOString(),
      acceptedAt: l.acceptedAt?.toISOString() ?? null,
      goal: isActive ? l.goal ?? null : null,
      currentWeightKg: isActive ? l.currentWeightKg ?? null : null,
      targetWeightKg: isActive ? l.targetWeightKg ?? null : null,
    };
  });

  return (
    <TrainerDashboard
      initialClients={initialClients}
      initialCandidates={initialCandidates}
    />
  );
}

function TrainerSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-80 rounded-xl lg:col-span-4" />
        <Skeleton className="h-80 rounded-xl lg:col-span-8" />
      </div>
    </div>
  );
}

export default function TrainerPage() {
  return (
    <Suspense fallback={<TrainerSkeleton />}>
      <TrainerContent />
    </Suspense>
  );
}
