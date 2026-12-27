"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { PRIVACY_CONSENT_VERSION } from "@/lib/privacy";
import { Button, buttonVariants } from "@/components/ui/button";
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

const signupSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name."),
    email: z.string().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    acceptPrivacy: z.boolean().refine((val) => val === true, {
      message:
        "You must accept the Privacy Policy and Terms of Service to create an account.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

type SignupValues = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptPrivacy: false,
    },
  });

  async function onSubmit(values: SignupValues) {
    setFormError(null);
    const { error } = await authClient.signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
      callbackURL: "/pricing",
      privacyConsentVersion: PRIVACY_CONSENT_VERSION,
      privacyConsentAcceptedAt: new Date(),
    });

    if (error) {
      setFormError(
        error.message ?? "Unable to create your account. Please try again."
      );
      return;
    }

    setPendingEmail(values.email);
  }

  async function handleResend() {
    if (!pendingEmail) return;
    setResendBusy(true);
    setFormError(null);
    setResendMsg(null);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: pendingEmail,
        callbackURL: "/pricing",
      });
      if (error) {
        setFormError(error.message ?? "Could not resend verification email.");
      } else {
        setResendMsg("A fresh verification link has been sent.");
      }
    } finally {
      setResendBusy(false);
    }
  }

  if (pendingEmail) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MailCheck className="h-5 w-5 text-primary" />
            Verify your email
          </CardTitle>
          <CardDescription>
            We sent a verification link to <strong>{pendingEmail}</strong>.
            Click the link in your inbox to activate your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {formError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          {resendMsg && (
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>{resendMsg}</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={resendBusy}
            onClick={handleResend}
          >
            {resendBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Resend verification email
          </Button>
          <Link href="/login" className={buttonVariants({ className: "w-full" })}>
            Go to Log in
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>
          Sign up to log your workouts, meals, and progress.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {formError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              autoComplete="name"
              placeholder="Your name"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="acceptPrivacy"
              className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground"
            >
              <input
                id="acceptPrivacy"
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                {...register("acceptPrivacy")}
              />
              <span>
                I have read and agree to the{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Privacy Policy
                </Link>{" "}
                and{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Terms of Service
                </Link>
                , and I consent to Elev8 Fitness processing my personal and
                fitness data as described.
              </span>
            </label>
            {errors.acceptPrivacy && (
              <p className="text-xs text-destructive">
                {errors.acceptPrivacy.message}
              </p>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-4 pt-6">
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create account
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              Log in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
