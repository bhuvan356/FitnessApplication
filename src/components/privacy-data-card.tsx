"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Shield,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface PrivacyDataCardProps {
  consentAcceptedAt: string | null;
  consentVersion: string | null;
}

export function PrivacyDataCard({
  consentAcceptedAt,
  consentVersion,
}: PrivacyDataCardProps) {
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  async function handleExportData() {
    setExporting(true);
    setError(null);
    setExportMessage(null);
    try {
      const res = await fetch("/api/account/export", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not export your data. Please try again.");
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename =
        match?.[1] ??
        `elev8-fitness-data-export-${new Date().toISOString().slice(0, 10)}.json`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      setExportMessage("Your personal data export has been downloaded.");
    } catch {
      setError("Network error while exporting your data. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount() {
    setError(null);
    setExportMessage(null);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: confirmText.trim() }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not delete your account.");
        return;
      }

      window.location.assign(
        new URL("/login?deleted=1", window.location.origin).toString()
      );
    } catch {
      setError("Network error while deleting your account. Please try again.");
    }
  }

  const formattedConsentDate = consentAcceptedAt
    ? new Date(consentAcceptedAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Shield className="h-5 w-5 text-primary" />
          Privacy &amp; Data
        </CardTitle>
        <CardDescription>
          Review your DPDPA consent record, download a copy of your data, or
          permanently erase your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {exportMessage && (
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>{exportMessage}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col justify-between gap-3 rounded-lg border bg-muted/30 p-4 sm:flex-row sm:items-center">
          <div className="space-y-1 text-sm">
            <p className="font-medium text-foreground">
              Privacy &amp; Terms Consent
            </p>
            <p className="text-xs text-muted-foreground">
              {formattedConsentDate
                ? `Accepted on ${formattedConsentDate}${
                    consentVersion ? ` (Policy v${consentVersion})` : ""
                  }`
                : "Account created prior to consent versioning. Continued use is governed by our current policies."}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/privacy"
              className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4"
            >
              <FileText className="h-3.5 w-3.5" />
              Privacy Policy
            </Link>
            <Link
              href="/terms"
              className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4"
            >
              <FileText className="h-3.5 w-3.5" />
              Terms
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <p className="text-sm font-medium">Export My Data</p>
            <p className="text-xs text-muted-foreground">
              Download a JSON archive of your profile, health metrics, workouts,
              food logs, weight history, assigned plans, and coach messages.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={exporting}
            onClick={handleExportData}
            className="shrink-0"
          >
            {exporting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            {exporting ? "Preparing..." : "Export My Data"}
          </Button>
        </div>

        <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-sm font-medium text-destructive">
                Delete My Account
              </p>
              <p className="text-xs text-muted-foreground">
                Permanently erase your account, health profile, workouts, food
                logs, messages, and active sessions. This action cannot be
                undone.
              </p>
            </div>
            {!showDeletePanel && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setShowDeletePanel(true)}
                className="shrink-0"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Account
              </Button>
            )}
          </div>

          {showDeletePanel && (
            <div className="space-y-3 border-t border-destructive/20 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="delete-confirm" className="text-xs font-medium">
                  Type <span className="font-mono font-bold">DELETE</span> to
                  unlock permanent account erasure
                </Label>
                <Input
                  id="delete-confirm"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  autoComplete="off"
                  className="max-w-xs bg-background"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <HoldToConfirmButton
                  onConfirm={handleDeleteAccount}
                  disabled={confirmText.trim() !== "DELETE"}
                  label="Hold to permanently delete"
                  holdingLabel="Keep holding to delete..."
                  holdDurationMs={1200}
                  size="sm"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowDeletePanel(false);
                    setConfirmText("");
                    setError(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
