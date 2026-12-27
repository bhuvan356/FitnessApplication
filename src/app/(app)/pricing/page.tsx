import Link from "next/link";
import { Check, Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const PLANS = [
  {
    name: "Visitor",
    badge: "Free Account",
    price: "Free",
    description: "Explore Elev8 Fitness and set up your personal health profile.",
    features: [
      "Home dashboard preview & motivational progress overview",
      "Personal health profile, calorie & macro targets",
      "Pricing & instant upgrade checkout",
      "All logged history preserved safely if membership pauses",
    ],
    locked: ["Workout tracker", "Diet & macro logger", "Calendar history"],
    ctaLabel: "Continue as Visitor",
    href: "/",
    variant: "secondary" as const,
    highlight: false,
  },
  {
    name: "Member",
    badge: "Full Access",
    price: "Paid Membership",
    description: "Unlock every training, nutrition, and history tool with automatic renewal support.",
    features: [
      "Full Workout Tracker (sets, reps, weight, RPE, exercise search)",
      "Full Diet Tracker (breakfast, lunch, dinner, snacks & food search)",
      "Interactive Calendar History & 7-day progress charts",
      "Real-time streaks, progress rings & this week vs last week insights",
    ],
    locked: [],
    ctaLabel: "Upgrade to Member",
    href: "/payments",
    variant: "coral" as const,
    highlight: true,
  },
];

export default function PricingPage() {
  return (
    <div className="content-handoff space-y-8">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-highlight)] px-3 py-1 text-xs font-semibold text-[#111111]">
          <Sparkles className="h-3.5 w-3.5" />
          Elev8 Membership
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          Simple, transparent membership
        </h1>
        <p className="mt-2 text-muted-foreground">
          Start with a free account and upgrade whenever you&apos;re ready to unlock
          Workout, Diet, and Calendar tracking. Your history always stays safe.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {PLANS.map((plan) => (
          <Card
            key={plan.name}
            className={
              plan.highlight
                ? "flex flex-col border-2 border-[var(--brand-primary)] bg-card shadow-sm"
                : "flex flex-col border border-[var(--brand-secondary)]/70 bg-card"
            }
          >
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <span
                  className={
                    plan.highlight
                      ? "rounded-full bg-[var(--brand-primary)] px-2.5 py-0.5 text-xs font-semibold text-white"
                      : "rounded-full bg-[var(--brand-secondary-light)] px-2.5 py-0.5 text-xs font-semibold text-[#111111]"
                  }
                >
                  {plan.badge}
                </span>
              </div>
              <CardDescription className="pt-1">
                {plan.description}
              </CardDescription>
              <div className="pt-3 text-2xl font-bold text-foreground">
                {plan.price}
              </div>
            </CardHeader>
            <CardContent className="flex-1 space-y-4">
              <ul className="space-y-2.5 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-link)]" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {plan.locked.length > 0 && (
                <div className="rounded-lg border border-[var(--brand-sand)]/50 bg-[var(--brand-surface)] p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Members-only features
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                    {plan.locked.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
            <CardFooter>
              <Link href={plan.href} className="w-full">
                <Button variant={plan.variant} size="lg" className="w-full">
                  {plan.ctaLabel}
                </Button>
              </Link>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
