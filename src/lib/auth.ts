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
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60, // 60-second signed cookie cache eliminates redundant DB session lookups
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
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
    sendOnSignUp: false,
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
      issuer: "Fitness Application",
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
