import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, FileText } from "lucide-react";
import { GRIEVANCE_OFFICER, PRIVACY_CONSENT_VERSION } from "@/lib/privacy";

export const metadata: Metadata = {
  title: "Terms of Service | Elev8 Fitness",
  description:
    "Terms of Service, acceptable use, billing terms, and non-medical fitness disclaimer for Elev8 Fitness.",
};

export default function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <div className="space-y-2 border-b pb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <FileText className="h-3.5 w-3.5" />
          Terms of Service · Version {PRIVACY_CONSENT_VERSION}
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="text-sm text-muted-foreground">
          Effective Date: December 27, 2026 · Applies to Elev8 Fitness (
          <span className="font-medium text-foreground">elev8fitness.co.in</span>
          )
        </p>
      </div>

      <section className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          Important Non-Medical &amp; Fitness Disclaimer
        </div>
        <p className="leading-relaxed text-muted-foreground">
          Elev8 Fitness is a workout tracking, nutrition logging, and coaching
          platform designed for general fitness and educational purposes only.{" "}
          <strong className="text-foreground">
            It is not a medical device and does not provide medical advice,
            diagnosis, or treatment.
          </strong>{" "}
          Always consult a qualified physician or registered healthcare
          professional before starting a new exercise program, making major
          dietary changes, or training with an injury or medical condition. Stop
          exercising immediately if you experience pain, dizziness, or shortness
          of breath.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          1. Acceptance of Terms
        </h2>
        <p>
          By creating an account or using Elev8 Fitness, you agree to these
          Terms of Service and our{" "}
          <Link href="/privacy" className="text-primary underline">
            Privacy Policy
          </Link>
          . You confirm that you are at least 18 years old (or have verifiable
          parental/guardian consent where permitted by law) and capable of
          entering into a binding agreement.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          2. Accounts &amp; Security
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            You are responsible for maintaining the confidentiality of your
            login credentials and any two-factor authentication (2FA) recovery
            codes.
          </li>
          <li>
            You agree to provide accurate account information and to notify us
            promptly if you suspect unauthorized access.
          </li>
          <li>
            Trainers and administrators are required to maintain active
            two-factor authentication to access client or management dashboards.
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          3. Trainer Coaching &amp; Client Responsibilities
        </h2>
        <p>
          When you link your account with a trainer on Elev8 Fitness, your
          trainer can view your workout logs, food logs, body-weight trends, and
          basic health profile to assign plans and message you. Medical notes
          remain private by default unless you explicitly enable sharing. You
          may revoke a trainer&apos;s access at any time from your Profile page.
          Trainers are independently responsible for the coaching guidance they
          provide.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          4. Memberships, Billing &amp; Cancellation
        </h2>
        <p>
          Paid membership plans unlock full access to workout logging, nutrition
          tracking, and trainer features for the selected billing period.
          Payments are processed securely by our third-party payment provider.
          Refunds or cancellations are handled in accordance with the plan terms
          displayed at checkout or by contacting{" "}
          <a
            href={`mailto:${GRIEVANCE_OFFICER.email}`}
            className="text-primary underline"
          >
            {GRIEVANCE_OFFICER.email}
          </a>
          .
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          5. Acceptable Use
        </h2>
        <p>You agree not to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Attempt to bypass authentication, access another user&apos;s data,
            scrape the service, or interfere with platform availability.
          </li>
          <li>
            Upload unlawful, abusive, or infringing content in messages, notes,
            or custom food/exercise entries.
          </li>
          <li>
            Impersonate a licensed medical professional or use Elev8 Fitness to
            prescribe medical treatments.
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          6. Account Termination &amp; Data Erasure
        </h2>
        <p>
          You may delete your account at any time from{" "}
          <Link href="/profile" className="text-primary underline">
            Profile → Privacy &amp; Data
          </Link>
          . We may suspend or terminate accounts that violate these Terms or
          pose a security risk to other users.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          7. Limitation of Liability &amp; Governing Law
        </h2>
        <p>
          To the fullest extent permitted by law, Elev8 Fitness is provided on
          an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without
          warranties of any kind, and we are not liable for any indirect,
          incidental, or physical injury damages arising from your use of
          workouts, nutrition targets, or coaching plans. These Terms are
          governed by the laws of India.
        </p>
      </section>

      <div className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
        <Link href="/privacy" className="text-primary underline">
          Read Privacy Policy
        </Link>
        <Link href="/" className="hover:text-foreground">
          Back to Elev8 Fitness
        </Link>
      </div>
    </div>
  );
}
