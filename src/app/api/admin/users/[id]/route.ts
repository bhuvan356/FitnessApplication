import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";

const updateUserSchema = z.object({
  role: z.enum(["user", "admin"]).optional(),
  banned: z.boolean().optional(),
  banReason: z.string().trim().max(300).optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "User ID is required." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Prevent locking yourself out
  if (id === adminResult.session.user.id) {
    if (parsed.data.role === "user" || parsed.data.banned === true) {
      return NextResponse.json(
        { error: "You cannot demote or ban your own admin account." },
        { status: 400 }
      );
    }
  }

  const updates: {
    role?: string;
    banned?: boolean;
    banReason?: string | null;
  } = {};

  if (parsed.data.role !== undefined) updates.role = parsed.data.role;
  if (parsed.data.banned !== undefined) {
    updates.banned = parsed.data.banned;
    if (!parsed.data.banned) updates.banReason = null;
  }
  if (parsed.data.banReason !== undefined) {
    updates.banReason = parsed.data.banReason || null;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided to update." },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(user)
    .set(updates)
    .where(eq(user.id, id))
    .returning({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      banReason: user.banReason,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
      createdAt: user.createdAt,
    });

  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}
