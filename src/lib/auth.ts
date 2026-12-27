import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, haveIBeenPwned, twoFactor } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import {
  sendPasswordResetEmail,
  sendTwoFactorOtpEmail,
  sendVerificationEmail,
} from "@/lib/email";

export const auth = betterAuth({
  appName: "Elev8 Fitness",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  user: {
    additionalFields: {
      privacyConsentAcceptedAt: {
        type: "date",
        required: false,
        input: true,
      },
      privacyConsentVersion: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (createdUser) => {
          const version =
            typeof (createdUser as Record<string, unknown>).privacyConsentVersion ===
            "string"
              ? String(
                  (createdUser as Record<string, unknown>).privacyConsentVersion
                ).trim()
              : "";
          if (version) {
            return {
              data: {
                ...createdUser,
                privacyConsentVersion: version,
                privacyConsentAcceptedAt: new Date(),
              },
            };
          }
          return { data: createdUser };
        },
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60, // 60-second signed cookie cache eliminates redundant DB session lookups
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    customRules: {
      "/sign-in/email": { window: 60, max: 8 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 5 },
      "/send-verification-email": { window: 60, max: 5 },
      "/two-factor/*": { window: 60, max: 8 },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    async sendResetPassword({ user, url }) {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        url,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        url,
      });
    },
  },
  plugins: [
    admin(),
    haveIBeenPwned(),
    twoFactor({
      issuer: "Elev8 Fitness",
      otpOptions: {
        async sendOTP({ user, otp }) {
          await sendTwoFactorOtpEmail({
            to: user.email,
            name: user.name,
            otp,
          });
        },
      },
    }),
    // nextCookies must be the last plugin in the array
    nextCookies(),
  ],
});
