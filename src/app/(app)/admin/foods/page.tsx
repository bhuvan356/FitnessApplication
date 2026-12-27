import { Suspense } from "react";
import Link from "next/link";
import { asc, sql } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { foodItem } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-guards";
import { FoodsManager } from "@/components/admin/foods-manager";

async function AdminFoodsContent() {
  await requireAdmin();

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: foodItem.id,
        name: foodItem.name,
        brand: foodItem.brand,
        servingSize: foodItem.servingSize,
        servingUnit: foodItem.servingUnit,
        calories: foodItem.calories,
        proteinG: foodItem.proteinG,
        carbsG: foodItem.carbsG,
        fatG: foodItem.fatG,
        fiberG: foodItem.fiberG,
        category: foodItem.category,
        isActive: foodItem.isActive,
      })
      .from(foodItem)
      .orderBy(asc(foodItem.name))
      .limit(50),
    db.select({ total: sql<number>`count(*)::int` }).from(foodItem),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Food Library</h1>
      </div>

      <FoodsManager initialItems={rows} initialTotal={total} />
    </div>
  );
}

export default function AdminFoodsPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <AdminFoodsContent />
    </Suspense>
  );
}
