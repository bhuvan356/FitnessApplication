import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { foodLog } from "@/db/schema";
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
    return NextResponse.json({ error: "Invalid entry ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(foodLog)
    .where(
      and(eq(foodLog.id, id), eq(foodLog.userId, authResult.session.user.id))
    )
    .returning({ id: foodLog.id });

  if (!deleted) {
    return NextResponse.json({ error: "Entry not found." }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
