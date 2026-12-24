import { ExternalLink, AlertCircle } from "lucide-react";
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

export default function PaymentsPage() {
  const paymentLink = getSafePaymentLink(process.env.NEXT_PUBLIC_PAYMENT_LINK);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Payments</h1>
        <p className="mt-1 text-muted-foreground">
          Complete your payment securely using the external payment link.
        </p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Complete payment</CardTitle>
          <CardDescription>
            You&apos;ll be redirected to our configured checkout page to finish
            your transaction.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {paymentLink ? (
            <p className="text-sm text-muted-foreground">
              Click the button below to open the payment page in a new tab.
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
        </CardContent>
        {paymentLink && (
          <CardFooter>
            <a
              href={paymentLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full"
            >
              <Button className="w-full">
                Proceed to payment
                <ExternalLink className="ml-2 h-4 w-4" />
              </Button>
            </a>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
