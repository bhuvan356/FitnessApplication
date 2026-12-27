import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { GRIEVANCE_OFFICER, PRIVACY_CONSENT_VERSION } from "@/lib/privacy";

export const metadata: Metadata = {
  title: "Privacy Policy | Elev8 Fitness",
  description:
    "How Elev8 Fitness collects, uses, stores, and protects your personal and fitness data under India's Digital Personal Data Protection Act (DPDPA).",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <div className="space-y-2 border-b pb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
          <ShieldCheck className="h-3.5 w-3.5" />
          DPDPA-Aligned Notice · Version {PRIVACY_CONSENT_VERSION}
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground">
          Effective Date: December 27, 2026 · Applies to Elev8 Fitness (
          <span className="font-medium text-foreground">elev8fitness.co.in</span>
          )
        </p>
      </div>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          1. Overview & Data Fiduciary
        </h2>
        <p>
          Elev8 Fitness (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;)
          acts as the Data Fiduciary under India&apos;s Digital Personal Data
          Protection Act, 2023 (DPDPA) for personal data you provide while using
          our web application. This policy explains what data we collect, why we
          collect it, who processes it on our behalf, how long we retain it, and
          how you can export or permanently delete your data at any time.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          2. Personal Data We Collect
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-foreground">Account & Identity Data:</strong>{" "}
            Name, email address, hashed password, email verification status,
            optional two-factor authentication (2FA) status, and your explicit
            privacy consent timestamp and version.
          </li>
          <li>
            <strong className="text-foreground">
              Fitness & Health Profile Data:
            </strong>{" "}
            Age, gender, height, current and target body weight, activity level,
            fitness goal, daily calorie and macronutrient targets, and optional
            medical or injury notes you choose to record.
          </li>
          <li>
            <strong className="text-foreground">
              Training, Nutrition & Progress Logs:
            </strong>{" "}
            Workout sessions, exercises, sets, reps, weights, RPE, food logs,
            body-weight check-ins, and coach-assigned workout or diet plans.
          </li>
          <li>
            <strong className="text-foreground">
              Coach Messaging & Billing Metadata:
            </strong>{" "}
            Direct messages exchanged with your assigned trainer, plus
            subscription status, plan tier, renewal dates, and payment provider
            reference IDs (we never store raw card numbers or CVV).
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          3. Purpose of Processing & Consent
        </h2>
        <p>
          We process your personal data strictly on the basis of your explicit
          consent and to deliver the Elev8 Fitness service you requested:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Authenticating your account, securing sessions, and sending
            transactional emails (verification, password resets, 2FA OTPs).
          </li>
          <li>
            Calculating nutrition targets, tracking workouts and personal
            records, and displaying your progress analytics.
          </li>
          <li>
            Enabling trainer coaching workflows when you accept a trainer
            invitation. Optional medical or injury notes are{" "}
            <strong className="text-foreground">not shared</strong> with your
            trainer unless you explicitly enable medical-notes sharing in your{" "}
            <Link href="/profile" className="text-primary underline">
              Profile
            </Link>
            .
          </li>
          <li>
            Managing membership access, billing webhooks, and preventing fraud
            or abuse. We do not sell your personal data or use it for
            third-party advertising.
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          4. Trusted Data Processors
        </h2>
        <p>
          We engage vetted third-party infrastructure and service providers who
          process personal data strictly under our instructions and contractual
          confidentiality obligations, limited to the following operational
          categories:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-foreground">
              Managed Cloud Database Hosting:
            </strong>{" "}
            Encrypted storage and backup of account, workout, nutrition, and
            subscription records.
          </li>
          <li>
            <strong className="text-foreground">
              Cloud Application Hosting &amp; Content Delivery:
            </strong>{" "}
            Secure web hosting, HTTPS/TLS encryption in transit, and reliable
            application delivery.
          </li>
          <li>
            <strong className="text-foreground">
              Transactional Email Delivery:
            </strong>{" "}
            Sending account verification links, password resets, two-factor
            authentication codes, and membership notifications.
          </li>
          <li>
            <strong className="text-foreground">
              Payment Processing Services:
            </strong>{" "}
            PCI-compliant checkout and payment status notifications for paid
            memberships.
          </li>
        </ul>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          5. Retention & Security
        </h2>
        <p>
          We retain your personal data only for as long as your account remains
          active or as required by applicable accounting and tax laws (for
          example, anonymized billing audit records). All data is encrypted in
          transit via HTTPS/TLS, passwords are salted and hashed, database
          tables enforce Row Level Security (RLS), and sensitive billing tokens
          are encrypted at rest with AES-256-GCM.
        </p>
      </section>

      <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <h2 className="text-lg font-semibold text-foreground">
          6. Your Rights Under DPDPA
        </h2>
        <p>As a Data Principal, you have the right to:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-foreground">Access & Data Export:</strong>{" "}
            Download a complete machine-readable JSON copy of your personal and
            fitness data directly from{" "}
            <Link href="/profile" className="text-primary underline">
              Profile → Privacy &amp; Data
            </Link>
            .
          </li>
          <li>
            <strong className="text-foreground">Correction & Updating:</strong>{" "}
            Edit your health profile, medical notes, and sharing preferences at
            any time from your Profile page.
          </li>
          <li>
            <strong className="text-foreground">
              Consent Withdrawal & Erasure:
            </strong>{" "}
            Permanently delete your account and all associated personal data
            (workouts, meals, body-weight logs, messages, and trainer links)
            immediately from{" "}
            <Link href="/profile" className="text-primary underline">
              Profile → Privacy &amp; Data → Delete My Account
            </Link>
            .
          </li>
          <li>
            <strong className="text-foreground">Grievance Redressal:</strong>{" "}
            Contact our Grievance Officer below for any privacy concern, and
            escalate unresolved grievances to the Data Protection Board of India
            as provided under the DPDPA.
          </li>
        </ul>
      </section>

      <section className="space-y-2 rounded-lg border bg-muted/30 p-5 text-sm">
        <h2 className="text-base font-semibold text-foreground">
          7. Grievance Officer & Privacy Contact
        </h2>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Contact:</strong>{" "}
          {GRIEVANCE_OFFICER.name}
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Email:</strong>{" "}
          <a
            href={`mailto:${GRIEVANCE_OFFICER.email}`}
            className="text-primary underline"
          >
            {GRIEVANCE_OFFICER.email}
          </a>
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Response Timeline:</strong>{" "}
          {GRIEVANCE_OFFICER.responseSla}
        </p>
      </section>

      <div className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
        <Link href="/terms" className="text-primary underline">
          Read Terms of Service
        </Link>
        <Link href="/" className="hover:text-foreground">
          Back to Elev8 Fitness
        </Link>
      </div>
    </div>
  );
}
