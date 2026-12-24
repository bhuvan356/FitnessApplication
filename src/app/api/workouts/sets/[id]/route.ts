import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { workoutSet } from "@/db/schema";
import { getAuthenticatedApiSession } from "@/lib/auth-guards";
import { isValidUuid } from "@/lib/validators/library";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid set ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(workoutSet)
    .where(
      and(
        eq(workoutSet.id, id),
        eq(workoutSet.userId, authResult.session.user.id)
      )
    )
    .returning({ id: workoutSet.id });

  if (!deleted) {
    return NextResponse.json({ error: "Set not found." }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
