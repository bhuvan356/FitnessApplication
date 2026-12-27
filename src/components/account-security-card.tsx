"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface AccountSecurityCardProps {
  email: string;
  emailVerified: boolean;
  initialTwoFactorEnabled: boolean;
  isPrivilegedRole: boolean;
  mfaRequiredBanner?: boolean;
}

export function AccountSecurityCard({
  email,
  emailVerified,
  initialTwoFactorEnabled,
  isPrivilegedRole,
  mfaRequiredBanner = false,
}: AccountSecurityCardProps) {
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(
    initialTwoFactorEnabled
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [verifyCode, setVerifyCode] = useState("");
  const [step, setStep] = useState<"idle" | "enabling" | "verify" | "disabling">(
    "idle"
  );
  const [busy, setBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  function extractSecretFromUri(uri: string): string | null {
    try {
      const parsed = new URL(uri);
      return parsed.searchParams.get("secret");
    } catch {
      return null;
    }
  }

  async function handleResendVerification() {
    setResendBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/profile",
      });
      if (error) {
        setErrorMsg(error.message ?? "Could not send verification email.");
      } else {
        setStatusMsg(`Verification link sent to ${email}.`);
      }
    } finally {
      setResendBusy(false);
    }
  }

  async function handleStartEnable(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMsg("Enter your current password to enable 2FA.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { data, error } = await authClient.twoFactor.enable({
        password,
      });
      if (error || !data) {
        console.error("[2FA enable error]", error);
        const detail =
          error?.message ||
          error?.code ||
          error?.statusText ||
          (error?.status ? `HTTP ${error.status}` : null);
        setErrorMsg(
          detail
            ? `Unable to start two-factor setup: ${detail}`
            : "Unable to start two-factor setup. Check the server terminal for details."
        );
        return;
      }
      if ("totpURI" in data) {
        setTotpUri(data.totpURI ?? null);
        setBackupCodes(Array.isArray(data.backupCodes) ? data.backupCodes : []);
      } else {
        setTotpUri(null);
        setBackupCodes([]);
      }
      setPassword("");
      setStep("verify");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyTotp(e: React.FormEvent) {
    e.preventDefault();
    if (verifyCode.trim().length < 6) {
      setErrorMsg("Enter the 6-digit code from your authenticator app.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const { error } = await authClient.twoFactor.verifyTotp({
        code: verifyCode.trim(),
      });
      if (error) {
        setErrorMsg(error.message ?? "Invalid verification code.");
        return;
      }
      setTwoFactorEnabled(true);
      setStep("idle");
      setVerifyCode("");
      setTotpUri(null);
      setStatusMsg(
        "Two-factor authentication is now enabled. Save your backup codes in a safe place."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable(e: React.FormEvent) {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMsg("Enter your current password to disable 2FA.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { error } = await authClient.twoFactor.disable({
        password,
      });
      if (error) {
        setErrorMsg(error.message ?? "Unable to disable two-factor authentication.");
        return;
      }
      setTwoFactorEnabled(false);
      setPassword("");
      setBackupCodes([]);
      setStep("idle");
      setStatusMsg("Two-factor authentication has been disabled.");
    } finally {
      setBusy(false);
    }
  }

  const manualSecret = totpUri ? extractSecretFromUri(totpUri) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          Account Security &amp; MFA
        </CardTitle>
        <CardDescription>
          Manage email verification, two-factor authentication (2FA), and password
          recovery.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {mfaRequiredBanner && !twoFactorEnabled && (
          <Alert variant="destructive">
            <ShieldAlert className="h-4 w-4" />
            <AlertDescription>
              Admin and Trainer accounts require two-factor authentication (MFA)
              before accessing privileged dashboards. Enable 2FA below to continue.
            </AlertDescription>
          </Alert>
        )}

        {errorMsg && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        )}

        {statusMsg && (
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>{statusMsg}</AlertDescription>
          </Alert>
        )}

        {/* Email Verification Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
          <div className="space-y-0.5">
            <p className="flex items-center gap-2 text-sm font-medium">
              <MailCheck className="h-4 w-4 text-muted-foreground" />
              Email Verification
            </p>
            <p className="text-xs text-muted-foreground">
              {email} ·{" "}
              {emailVerified ? (
                <span className="font-medium text-emerald-700">Verified</span>
              ) : (
                <span className="font-medium text-amber-700">Not verified</span>
              )}
            </p>
          </div>
          {!emailVerified && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={resendBusy}
              onClick={handleResendVerification}
            >
              {resendBusy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Resend link
            </Button>
          )}
        </div>

        {/* Two-Factor Authentication */}
        <div className="space-y-4 rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">
                Two-Factor Authentication (MFA)
              </p>
              <p className="text-xs text-muted-foreground">
                Status:{" "}
                {twoFactorEnabled ? (
                  <span className="font-medium text-emerald-700">Enabled</span>
                ) : (
                  <span className="font-medium text-amber-700">Disabled</span>
                )}
                {isPrivilegedRole && " · Required for Admin & Trainer roles"}
              </p>
            </div>
            {step === "idle" &&
              (twoFactorEnabled ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setErrorMsg(null);
                    setStatusMsg(null);
                    setStep("disabling");
                  }}
                >
                  Disable 2FA
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setErrorMsg(null);
                    setStatusMsg(null);
                    setStep("enabling");
                  }}
                >
                  Enable 2FA
                </Button>
              ))}
          </div>

          {step === "enabling" && (
            <form onSubmit={handleStartEnable} className="space-y-3 border-t pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="mfa-enable-password">
                  Confirm password for <span className="font-mono text-xs">{email}</span>
                </Label>
                <div className="relative">
                  <Input
                    id="mfa-enable-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="off"
                    className="pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter current password"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-2 flex items-center text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={busy}>
                  {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                  Continue
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStep("idle");
                    setPassword("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {step === "verify" && (
            <form onSubmit={handleVerifyTotp} className="space-y-4 border-t pt-3">
              <div className="space-y-2 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  1. Add Elev8 Fitness to your authenticator app (Google
                  Authenticator, Authy, 1Password):
                </p>
                {manualSecret && (
                  <div className="rounded-md bg-muted p-2.5 font-mono text-xs text-foreground break-all">
                    Setup key: {manualSecret}
                  </div>
                )}
                {totpUri && (
                  <p className="break-all text-[11px]">
                    OTPAuth URI: <code>{totpUri}</code>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mfa-verify-code">
                  2. Enter the 6-digit code from your app
                </Label>
                <Input
                  id="mfa-verify-code"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={busy}>
                  {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                  Verify &amp; Activate
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStep("idle");
                    setVerifyCode("");
                    setTotpUri(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {step === "disabling" && (
            <form onSubmit={handleDisable} className="space-y-3 border-t pt-3">
              {isPrivilegedRole && (
                <p className="text-xs text-amber-700">
                  Warning: Disabling 2FA will block access to Admin and Trainer
                  dashboards until re-enabled.
                </p>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="mfa-disable-password">
                  Confirm password for <span className="font-mono text-xs">{email}</span>
                </Label>
                <div className="relative">
                  <Input
                    id="mfa-disable-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="off"
                    className="pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter current password"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-2 flex items-center text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  disabled={busy}
                >
                  {busy && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                  Confirm Disable
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStep("idle");
                    setPassword("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {backupCodes.length > 0 && (
            <div className="space-y-1.5 rounded-md border bg-muted/40 p-3">
              <p className="text-xs font-medium">
                Backup recovery codes (store these securely—shown once):
              </p>
              <div className="grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-3">
                {backupCodes.map((code) => (
                  <span key={code} className="rounded bg-background px-2 py-1">
                    {code}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Password Reset Shortcut */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
          <div className="space-y-0.5">
            <p className="flex items-center gap-2 text-sm font-medium">
              <KeyRound className="h-4 w-4 text-muted-foreground" />
              Password Reset
            </p>
            <p className="text-xs text-muted-foreground">
              Send a password reset link to your email and revoke all other active
              sessions.
            </p>
          </div>
          <Link
            href="/forgot-password"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Reset password
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
