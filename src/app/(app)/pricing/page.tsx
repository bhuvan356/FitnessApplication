import Link from "next/link";
import { Check } from "lucide-react";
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
    name: "Starter",
    price: "Free",
    description: "Core workout and meal tracking to get started.",
    features: [
      "Daily food log (breakfast, lunch, dinner, snacks)",
      "Workout log (sets, reps, weight)",
      "Calendar history view",
    ],
    ctaLabel: "Create free account",
    href: "/signup",
    variant: "outline" as const,
  },
  {
    name: "Pro",
    price: "Paid Plan",
    description: "Full access with payment handled via your direct link.",
    features: [
      "Everything in Starter",
      "Full nutrition & exercise search access",
      "Priority updates and coaching add-ons",
    ],
    ctaLabel: "Go to Payments",
    href: "/payments",
    variant: "default" as const,
  },
];

export default function PricingPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Pricing</h1>
        <p className="mt-1 text-muted-foreground">
          Choose the plan that fits your training. Update tier names and prices
          here anytime.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {PLANS.map((plan) => (
          <Card key={plan.name} className="flex flex-col">
            <CardHeader>
              <CardTitle>{plan.name}</CardTitle>
              <CardDescription>{plan.description}</CardDescription>
              <div className="pt-2 text-2xl font-bold">{plan.price}</div>
            </CardHeader>
            <CardContent className="flex-1">
              <ul className="space-y-2 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              <Link href={plan.href} className="w-full">
                <Button variant={plan.variant} className="w-full">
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
