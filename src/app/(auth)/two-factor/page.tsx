"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Mode = "totp" | "otp" | "backup";

export default function TwoFactorPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("totp");
  const [code, setCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSendOtp() {
    setErrorMsg(null);
    setOtpSent(false);
    const { error } = await authClient.twoFactor.sendOtp();
    if (error) {
      setErrorMsg(error.message ?? "Could not send email code.");
      return;
    }
    setOtpSent(true);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = code.trim();
    if (!trimmed) {
      setErrorMsg("Enter your verification code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        mode === "totp"
          ? await authClient.twoFactor.verifyTotp({
              code: trimmed,
              trustDevice,
            })
          : mode === "otp"
            ? await authClient.twoFactor.verifyOtp({
                code: trimmed,
                trustDevice,
              })
            : await authClient.twoFactor.verifyBackupCode({
                code: trimmed,
                trustDevice,
              });

      if (result.error) {
        setErrorMsg(result.error.message ?? "Invalid verification code.");
        return;
      }

      router.push("/");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Two-factor verification</CardTitle>
        <CardDescription>
          Enter the code from your authenticator app, email, or a backup code.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleVerify} noValidate>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button
              type="button"
              variant={mode === "totp" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setMode("totp");
                setErrorMsg(null);
              }}
            >
              Authenticator
            </Button>
            <Button
              type="button"
              variant={mode === "otp" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setMode("otp");
                setErrorMsg(null);
              }}
            >
              Email code
            </Button>
            <Button
              type="button"
              variant={mode === "backup" ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setMode("backup");
                setErrorMsg(null);
              }}
            >
              Backup code
            </Button>
          </div>

          {errorMsg && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          )}

          {mode === "otp" && (
            <div className="space-y-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleSendOtp}
              >
                Send code to my email
              </Button>
              {otpSent && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertDescription>
                    Verification code sent to your email.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="code">
              {mode === "backup" ? "Backup code" : "6-digit code"}
            </Label>
            <Input
              id="code"
              inputMode={mode === "backup" ? "text" : "numeric"}
              autoComplete="one-time-code"
              placeholder={mode === "backup" ? "xxxx-xxxx" : "123456"}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(e) => setTrustDevice(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            Trust this device for 30 days
          </label>
        </CardContent>
        <CardFooter className="pt-6">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Verify and continue
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
