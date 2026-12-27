import { Suspense } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getServerSession } from "@/lib/auth-guards";
import { getUserAccessState } from "@/lib/subscriptions";

function getSafePaymentLink(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

async function MembershipStatusCard() {
  const session = await getServerSession();
  if (!session) {
    return (
      <Card className="border-[var(--brand-secondary)]/70">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Lock className="h-4 w-4 text-[var(--brand-primary)]" />
            Sign in first to match your payment
          </CardTitle>
          <CardDescription>
            Create an account or log in so your payment email matches your Elev8
            Fitness profile automatically.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex gap-2">
          <Link href="/signup">
            <Button variant="default" size="sm">
              Create account
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="outline" size="sm">
              Log in
            </Button>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  const access = await getUserAccessState(session.user.id);

  return (
    <Card className="border-[var(--brand-secondary)]/70">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">Your membership status</CardTitle>
          <span
            className={
              access.hasMemberAccess
                ? "inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-3 py-1 text-xs font-semibold text-white"
                : "inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-secondary-light)] px-3 py-1 text-xs font-semibold text-[#111111]"
            }
          >
            {access.hasMemberAccess ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            {access.effectiveRole === "admin"
              ? "Admin"
              : access.hasMemberAccess
              ? "Active Member"
              : "Visitor (Unpaid)"}
          </span>
        </div>
        <CardDescription>
          Signed in as <span className="font-medium text-foreground">{session.user.email}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {access.hasMemberAccess ? (
          <>
            <p className="text-foreground">
              You have full access to Workout, Diet, and Calendar tracking.
            </p>
            {access.expiresAt && (
              <p className="stat-num text-muted-foreground">
                Current access valid through{" "}
                <span className="font-semibold text-foreground">
                  {access.expiresAt.toLocaleDateString()}
                </span>
                {access.daysRemaining !== null
                  ? ` (${access.daysRemaining} day${access.daysRemaining === 1 ? "" : "s"} remaining)`
                  : ""}
                . Renewals extend from your current expiry date.
              </p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            Upgrade to unlock Workout, Diet, and Calendar tracking. Use your account
            email (<span className="font-medium text-foreground">{session.user.email}</span>) at
            checkout so our verified webhook activates your account automatically.
          </p>
        )}
      </CardContent>
      {access.hasMemberAccess && (
        <CardFooter>
          <Link href="/workout">
            <Button size="sm">Open Workout Tracker</Button>
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}

export default function PaymentsPage() {
  const paymentLink = getSafePaymentLink(process.env.NEXT_PUBLIC_PAYMENT_LINK);

  return (
    <div className="content-handoff space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-highlight)] px-3 py-1 text-xs font-semibold text-[#111111]">
          <Sparkles className="h-3.5 w-3.5" />
          Member Checkout
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">Payments</h1>
        <p className="mt-1 text-muted-foreground">
          Complete your membership securely using our verified checkout link.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Suspense fallback={<Skeleton className="h-52 w-full rounded-xl" />}>
          <MembershipStatusCard />
        </Suspense>

        <Card className="border-2 border-[var(--brand-primary)]/70">
          <CardHeader>
            <CardTitle className="text-xl">Complete payment</CardTitle>
            <CardDescription>
              You&apos;ll be directed to our configured payment provider checkout.
              We never store your card details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {paymentLink ? (
              <p className="text-sm text-muted-foreground">
                Click below to open the secure payment page. Once your payment
                completes, your membership activates automatically via a
                signature-verified server webhook—usually within seconds.
              </p>
            ) : (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Payment link is not configured yet. Add{" "}
                  <code className="rounded bg-muted px-1 py-0.5 text-xs">
                    NEXT_PUBLIC_PAYMENT_LINK
                  </code>{" "}
                  in your environment variables to enable checkout.
                </AlertDescription>
              </Alert>
            )}

            <div className="flex items-start gap-2.5 rounded-lg border border-[var(--brand-sand)]/60 bg-[var(--brand-surface)] p-3 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-earth)]" />
              <span>
                Membership activation is verified server-side only (never from
                browser redirects). If you renew early, your new days stack onto
                your current expiry date.
              </span>
            </div>
          </CardContent>
          {paymentLink && (
            <CardFooter>
              <a
                href={paymentLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full"
              >
                <Button variant="coral" size="lg" className="w-full">
                  Upgrade &amp; Proceed to Payment
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
              </a>
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  );
}
