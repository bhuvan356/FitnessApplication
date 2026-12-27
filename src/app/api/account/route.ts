import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getFreshServerSession } from "@/lib/auth-guards";

const deleteAccountSchema = z.object({
  confirmation: z.literal("DELETE", {
    message: 'Type "DELETE" to permanently delete your account.',
  }),
});

const AUTH_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
  "better-auth.session_data",
  "__Secure-better-auth.session_data",
];

export async function DELETE(req: NextRequest) {
  const session = await getFreshServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = deleteAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          'Type "DELETE" to permanently delete your account.',
      },
      { status: 400 }
    );
  }

  // Deleting the user row cascades across session, account, two_factor,
  // health_profile, food_log, workout_session, workout_set, subscription,
  // subscription_audit_log (targetUserId), trainer_client, assigned_workout,
  // assigned_diet, message, and body_weight_log.
  await db.delete(user).where(eq(user.id, session.user.id));

  const res = NextResponse.json(
    { deleted: true },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );

  for (const cookieName of AUTH_COOKIE_NAMES) {
    res.cookies.set({
      name: cookieName,
      value: "",
      maxAge: 0,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: cookieName.startsWith("__Secure-"),
    });
  }

  return res;
}
