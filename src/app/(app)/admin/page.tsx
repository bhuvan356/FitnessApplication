import { Suspense } from "react";
import Link from "next/link";
import { count } from "drizzle-orm";
import { Dumbbell, Shield, Users, Utensils } from "lucide-react";
import { db } from "@/db";
import { exercise, foodItem, user } from "@/db/schema";
import { requireAdmin } from "@/lib/auth-guards";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

async function AdminContent() {
  const session = await requireAdmin();

  const [[userCount], [foodCount], [exerciseCount]] = await Promise.all([
    db.select({ total: count() }).from(user),
    db.select({ total: count() }).from(foodItem),
    db.select({ total: count() }).from(exercise),
  ]);

  const sections = [
    {
      href: "/admin/users",
      title: "Users",
      total: userCount?.total ?? 0,
      description: "View accounts, manage admin roles, and ban/unban users.",
      icon: Users,
    },
    {
      href: "/admin/foods",
      title: "Food Library",
      total: foodCount?.total ?? 0,
      description: "Create, hide, delete, and bulk import foods via CSV.",
      icon: Utensils,
    },
    {
      href: "/admin/exercises",
      title: "Exercise Library",
      total: exerciseCount?.total ?? 0,
      description: "Create, hide, delete, and bulk import exercises via CSV.",
      icon: Dumbbell,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
          <Shield className="h-7 w-7" />
          Admin Console
        </h1>
        <p className="mt-1 text-muted-foreground">
          Signed in as admin ({session.user.email}). Server-side role checks are
          enforced on all admin pages and API routes.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.href} href={section.href} className="group">
              <Card className="h-full transition-colors group-hover:border-[var(--brand-primary)]">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-lg">
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-[var(--brand-primary)]" />
                      {section.title}
                    </span>
                    <span className="stat-num text-2xl font-bold">{section.total}</span>
                  </CardTitle>
                  <CardDescription>{section.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <span className="text-sm font-semibold text-[var(--brand-link)] underline-offset-4 group-hover:underline">
                    Manage {section.title}
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <AdminContent />
    </Suspense>
  );
}
