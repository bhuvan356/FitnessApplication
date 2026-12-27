import { NextResponse } from "next/server";
import { and, desc, eq, isNull, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { message, trainerClient, user } from "@/db/schema";
import { getFreshServerSession } from "@/lib/auth-guards";

export async function GET() {
  const session = await getFreshServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUserId = session.user.id;

  // Only active, client-accepted trainer-client links can exchange messages (T04/T05)
  const activeLinks = await db
    .select({
      linkId: trainerClient.id,
      trainerId: trainerClient.trainerId,
      clientId: trainerClient.clientId,
      acceptedAt: trainerClient.acceptedAt,
    })
    .from(trainerClient)
    .where(
      and(
        eq(trainerClient.status, "active"),
        or(
          eq(trainerClient.trainerId, currentUserId),
          eq(trainerClient.clientId, currentUserId)
        )
      )
    )
    .orderBy(desc(trainerClient.acceptedAt));

  if (activeLinks.length === 0) {
    return NextResponse.json({
      currentUserId,
      threads: [],
    });
  }

  const threads = await Promise.all(
    activeLinks.map(async (link) => {
      const isUserTrainer = link.trainerId === currentUserId;
      const partnerId = isUserTrainer ? link.clientId : link.trainerId;

      const [[partner], [lastMsg], unreadRows] = await Promise.all([
        db
          .select({ id: user.id, name: user.name, email: user.email })
          .from(user)
          .where(eq(user.id, partnerId))
          .limit(1),
        db
          .select({
            body: message.body,
            createdAt: message.createdAt,
            senderUserId: message.senderUserId,
          })
          .from(message)
          .where(
            and(
              eq(message.trainerId, link.trainerId),
              eq(message.clientId, link.clientId)
            )
          )
          .orderBy(desc(message.createdAt))
          .limit(1),
        db
          .select({ id: message.id })
          .from(message)
          .where(
            and(
              eq(message.trainerId, link.trainerId),
              eq(message.clientId, link.clientId),
              ne(message.senderUserId, currentUserId),
              isNull(message.readAt)
            )
          ),
      ]);

      return {
        linkId: link.linkId,
        trainerId: link.trainerId,
        clientId: link.clientId,
        partnerId,
        partnerName: partner?.name ?? "User",
        partnerEmail: partner?.email ?? "",
        partnerRole: isUserTrainer ? ("client" as const) : ("trainer" as const),
        unreadCount: unreadRows.length,
        lastMessageBody: lastMsg?.body ?? null,
        lastMessageAt: lastMsg?.createdAt.toISOString() ?? null,
      };
    })
  );

  // Sort threads with most recent message first
  threads.sort((a, b) => {
    const tA = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const tB = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    return tB - tA;
  });

  return NextResponse.json({
    currentUserId,
    threads,
  });
}
