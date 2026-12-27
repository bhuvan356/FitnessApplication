import { NextRequest, NextResponse } from "next/server";
import { and, asc, count, eq, gte, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { message } from "@/db/schema";
import {
  getActiveTrainerClientLink,
  getFreshServerSession,
} from "@/lib/auth-guards";
import { sanitizeText } from "@/lib/sanitize";

// Postgres-backed sliding-window rate limiter for chat sends (T14: 20 msgs / 60s).
// Persists across serverless instances and cold starts.
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_MESSAGES = 20;

async function isRateLimited(userId: string): Promise<boolean> {
  const windowStart = new Date(Date.now() - RATE_WINDOW_MS);
  const [row] = await db
    .select({ total: count() })
    .from(message)
    .where(
      and(
        eq(message.senderUserId, userId),
        gte(message.createdAt, windowStart)
      )
    );
  return (row?.total ?? 0) >= RATE_MAX_MESSAGES;
}

const sendMessageSchema = z.object({
  trainerId: z.string().min(1),
  clientId: z.string().min(1),
  body: z
    .string()
    .transform((v) => sanitizeText(v, { multiline: true }))
    .refine((v) => v.length >= 1, "Message cannot be empty.")
    .refine((v) => v.length <= 1000, "Message must be 1000 characters or fewer."),
});

export async function GET(req: NextRequest) {
  const session = await getFreshServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const trainerId = req.nextUrl.searchParams.get("trainerId")?.trim() ?? "";
  const clientId = req.nextUrl.searchParams.get("clientId")?.trim() ?? "";

  if (!trainerId || !clientId) {
    return NextResponse.json(
      { error: "trainerId and clientId are required." },
      { status: 400 }
    );
  }

  const currentUserId = session.user.id;
  // Strict participant check (T03)
  if (currentUserId !== trainerId && currentUserId !== clientId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Strict active assignment check (T04/T05)
  const link = await getActiveTrainerClientLink(trainerId, clientId);
  if (!link) {
    return NextResponse.json(
      { error: "No active trainer-client relationship found." },
      { status: 403 }
    );
  }

  const [rows] = await Promise.all([
    db
      .select({
        id: message.id,
        trainerId: message.trainerId,
        clientId: message.clientId,
        senderUserId: message.senderUserId,
        body: message.body,
        readAt: message.readAt,
        createdAt: message.createdAt,
      })
      .from(message)
      .where(
        and(eq(message.trainerId, trainerId), eq(message.clientId, clientId))
      )
      .orderBy(asc(message.createdAt))
      .limit(100),
    db
      .update(message)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(message.trainerId, trainerId),
          eq(message.clientId, clientId),
          ne(message.senderUserId, currentUserId),
          isNull(message.readAt)
        )
      ),
  ]);

  return NextResponse.json({
    currentUserId,
    messages: rows.map((m) => ({
      id: m.id,
      senderUserId: m.senderUserId,
      body: m.body,
      readAt: m.readAt?.toISOString() ?? null,
      createdAt: m.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getFreshServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentUserId = session.user.id;
  if (await isRateLimited(currentUserId)) {
    return NextResponse.json(
      { error: "You are sending messages too quickly. Please wait a moment." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = sendMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid message payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { trainerId, clientId, body } = parsed.data;

  // Strict participant check (T03)
  if (currentUserId !== trainerId && currentUserId !== clientId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Strict active assignment check (T04/T05)
  const link = await getActiveTrainerClientLink(trainerId, clientId);
  if (!link) {
    return NextResponse.json(
      { error: "Messaging is only allowed between an active trainer and client." },
      { status: 403 }
    );
  }

  const [created] = await db
    .insert(message)
    .values({
      trainerId,
      clientId,
      senderUserId: currentUserId,
      body,
    })
    .returning();

  return NextResponse.json(
    {
      message: {
        id: created.id,
        senderUserId: created.senderUserId,
        body: created.body,
        readAt: created.readAt?.toISOString() ?? null,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
