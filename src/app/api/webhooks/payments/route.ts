import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { subscription, user, webhookEvent } from "@/db/schema";
import {
  computeRenewalWindow,
  getPlanDurationDays,
  updateMembershipWithAudit,
} from "@/lib/subscriptions";

type SupportedProvider = "razorpay" | "stripe";

interface NormalizedWebhookEvent {
  provider: SupportedProvider;
  eventId: string;
  eventType: string;
  kind: "activate" | "cancel" | "refund" | "ignore";
  userId?: string;
  email?: string;
  planCode?: string;
  providerPaymentId?: string;
  providerSubscriptionId?: string;
  billingToken?: string;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyRazorpaySignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  return timingSafeHexEqual(signatureHeader.trim(), expected);
}

function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx === -1 ? [kv, ""] : [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()];
    })
  );
  const timestamp = parts["t"];
  const v1 = parts["v1"];
  if (!timestamp || !v1) return false;

  // Reject replayed timestamps older than 5 minutes
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  return timingSafeHexEqual(v1, expected);
}

function hashWebhookBody(rawBody: string): string {
  return crypto
    .createHash("sha256")
    .update(rawBody, "utf8")
    .digest("hex")
    .slice(0, 32);
}

function normalizeRazorpayEvent(
  payload: Record<string, unknown>,
  headerEventId: string | null,
  rawBody: string
): NormalizedWebhookEvent {
  const eventType = String(payload.event ?? "unknown");
  const inner = (payload.payload as Record<string, unknown> | undefined) ?? {};
  const paymentEntity = (
    (inner.payment as Record<string, unknown> | undefined)?.entity ?? {}
  ) as Record<string, unknown>;
  const subEntity = (
    (inner.subscription as Record<string, unknown> | undefined)?.entity ?? {}
  ) as Record<string, unknown>;
  const refundEntity = (
    (inner.refund as Record<string, unknown> | undefined)?.entity ?? {}
  ) as Record<string, unknown>;

  const notes = (paymentEntity.notes ??
    subEntity.notes ??
    refundEntity.notes ??
    {}) as Record<string, unknown>;

  const providerPaymentId =
    typeof paymentEntity.id === "string"
      ? paymentEntity.id
      : typeof refundEntity.payment_id === "string"
      ? refundEntity.payment_id
      : undefined;
  const providerSubscriptionId =
    typeof subEntity.id === "string" ? subEntity.id : undefined;

  const eventId =
    headerEventId ||
    `${eventType}:${providerPaymentId ?? providerSubscriptionId ?? (payload.created_at != null ? String(payload.created_at) : hashWebhookBody(rawBody))}`;

  let kind: NormalizedWebhookEvent["kind"] = "ignore";
  if (
    eventType === "payment.captured" ||
    eventType === "payment_link.paid" ||
    eventType === "subscription.authenticated" ||
    eventType === "subscription.activated" ||
    eventType === "subscription.charged"
  ) {
    kind = "activate";
  } else if (
    eventType === "subscription.cancelled" ||
    eventType === "subscription.halted"
  ) {
    kind = "cancel";
  } else if (
    eventType === "refund.created" ||
    eventType === "refund.processed"
  ) {
    kind = "refund";
  }

  return {
    provider: "razorpay",
    eventId,
    eventType,
    kind,
    userId: typeof notes.userId === "string" ? notes.userId : typeof notes.user_id === "string" ? notes.user_id : undefined,
    email:
      typeof paymentEntity.email === "string"
        ? paymentEntity.email
        : typeof notes.email === "string"
        ? notes.email
        : undefined,
    planCode:
      typeof notes.planCode === "string"
        ? notes.planCode
        : typeof notes.plan === "string"
        ? notes.plan
        : "monthly",
    providerPaymentId,
    providerSubscriptionId,
    billingToken:
      typeof paymentEntity.token_id === "string"
        ? paymentEntity.token_id
        : typeof subEntity.customer_id === "string"
        ? subEntity.customer_id
        : undefined,
  };
}

function normalizeStripeEvent(
  payload: Record<string, unknown>,
  rawBody: string
): NormalizedWebhookEvent {
  const eventType = String(payload.type ?? "unknown");
  const eventId =
    typeof payload.id === "string" && payload.id.trim().length > 0
      ? payload.id
      : `stripe:${hashWebhookBody(rawBody)}`;
  const dataObj = (
    (payload.data as Record<string, unknown> | undefined)?.object ?? {}
  ) as Record<string, unknown>;
  const metadata = (dataObj.metadata ?? {}) as Record<string, unknown>;
  const customerDetails = (dataObj.customer_details ?? {}) as Record<
    string,
    unknown
  >;

  let kind: NormalizedWebhookEvent["kind"] = "ignore";
  if (
    eventType === "checkout.session.completed" ||
    eventType === "invoice.paid" ||
    eventType === "payment_intent.succeeded"
  ) {
    kind = "activate";
  } else if (eventType === "customer.subscription.deleted") {
    kind = "cancel";
  } else if (eventType === "charge.refunded") {
    kind = "refund";
  }

  return {
    provider: "stripe",
    eventId,
    eventType,
    kind,
    userId:
      typeof dataObj.client_reference_id === "string"
        ? dataObj.client_reference_id
        : typeof metadata.userId === "string"
        ? metadata.userId
        : undefined,
    email:
      typeof customerDetails.email === "string"
        ? customerDetails.email
        : typeof dataObj.customer_email === "string"
        ? dataObj.customer_email
        : typeof metadata.email === "string"
        ? metadata.email
        : undefined,
    planCode:
      typeof metadata.planCode === "string"
        ? metadata.planCode
        : typeof metadata.plan === "string"
        ? metadata.plan
        : "monthly",
    providerPaymentId:
      typeof dataObj.payment_intent === "string"
        ? dataObj.payment_intent
        : typeof dataObj.id === "string"
        ? dataObj.id
        : undefined,
    providerSubscriptionId:
      typeof dataObj.subscription === "string"
        ? dataObj.subscription
        : eventType.startsWith("customer.subscription") && typeof dataObj.id === "string"
        ? dataObj.id
        : undefined,
    billingToken:
      typeof dataObj.customer === "string" ? dataObj.customer : undefined,
  };
}

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook secret is not configured on the server." },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const configuredProvider = (
    process.env.PAYMENT_PROVIDER ?? ""
  ).trim().toLowerCase();

  const razorpaySig = req.headers.get("x-razorpay-signature");
  const stripeSig = req.headers.get("stripe-signature");

  let provider: SupportedProvider | null = null;
  let verified = false;

  if (
    (configuredProvider === "razorpay" || (!configuredProvider && razorpaySig)) &&
    razorpaySig
  ) {
    provider = "razorpay";
    verified = verifyRazorpaySignature(rawBody, razorpaySig, webhookSecret);
  } else if (
    (configuredProvider === "stripe" || (!configuredProvider && stripeSig)) &&
    stripeSig
  ) {
    provider = "stripe";
    verified = verifyStripeSignature(rawBody, stripeSig, webhookSecret);
  }

  if (!provider || !verified) {
    return NextResponse.json(
      { error: "Invalid or missing webhook signature." },
      { status: 401 }
    );
  }

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const event =
    provider === "razorpay"
      ? normalizeRazorpayEvent(
          parsedBody,
          req.headers.get("x-razorpay-event-id"),
          rawBody
        )
      : normalizeStripeEvent(parsedBody, rawBody);

  // Idempotency check: ignore already-processed events
  const [existingEvent] = await db
    .select({ id: webhookEvent.id })
    .from(webhookEvent)
    .where(eq(webhookEvent.eventId, event.eventId))
    .limit(1);

  if (existingEvent) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  if (event.kind === "ignore") {
    await db.insert(webhookEvent).values({
      provider: event.provider,
      eventId: event.eventId,
      eventType: event.eventType,
      status: "ignored",
    });
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Match payment to the correct user (by userId, email, or existing providerSubscriptionId/paymentId)
  let matchedUserId: string | null = null;

  if (event.userId) {
    const [u] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, event.userId))
      .limit(1);
    if (u) matchedUserId = u.id;
  }

  if (!matchedUserId && event.email) {
    const [u] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, event.email.trim().toLowerCase()))
      .limit(1);
    if (u) matchedUserId = u.id;
  }

  if (!matchedUserId && event.providerSubscriptionId) {
    const [sub] = await db
      .select({ userId: subscription.userId })
      .from(subscription)
      .where(eq(subscription.providerSubscriptionId, event.providerSubscriptionId))
      .limit(1);
    if (sub) matchedUserId = sub.userId;
  }

  if (!matchedUserId && event.providerPaymentId) {
    const [sub] = await db
      .select({ userId: subscription.userId })
      .from(subscription)
      .where(eq(subscription.providerPaymentId, event.providerPaymentId))
      .limit(1);
    if (sub) matchedUserId = sub.userId;
  }

  if (!matchedUserId) {
    await db.insert(webhookEvent).values({
      provider: event.provider,
      eventId: event.eventId,
      eventType: event.eventType,
      status: "failed",
    });
    return NextResponse.json(
      { error: "Unable to match payment event to a registered user." },
      { status: 422 }
    );
  }

  const [existingSub] = await db
    .select({
      startsAt: subscription.startsAt,
      expiresAt: subscription.expiresAt,
      planCode: subscription.planCode,
    })
    .from(subscription)
    .where(eq(subscription.userId, matchedUserId))
    .limit(1);

  const now = new Date();

  if (event.kind === "activate") {
    const durationDays = getPlanDurationDays(event.planCode);
    const { startsAt, expiresAt } = computeRenewalWindow(
      existingSub?.startsAt,
      existingSub?.expiresAt,
      durationDays,
      now
    );

    const isRenewal =
      Boolean(existingSub?.expiresAt) &&
      existingSub!.expiresAt!.getTime() > now.getTime();

    await updateMembershipWithAudit({
      targetUserId: matchedUserId,
      targetRole: "member",
      status: "active",
      startsAt,
      expiresAt,
      source: "payment",
      planCode: event.planCode ?? "monthly",
      provider: event.provider,
      providerPaymentId: event.providerPaymentId ?? null,
      providerSubscriptionId: event.providerSubscriptionId ?? null,
      billingTokenPlain: event.billingToken ?? undefined,
      actorUserId: null,
      actorLabel: `webhook:${event.provider}`,
      action: isRenewal ? "webhook_renew" : "webhook_activate",
      note: `Verified ${event.eventType} (${durationDays} days).`,
      preserveAdminRole: true,
    });
  } else if (event.kind === "cancel") {
    const currentExpiry = existingSub?.expiresAt ?? now;
    const stillValid = currentExpiry.getTime() > now.getTime();

    await updateMembershipWithAudit({
      targetUserId: matchedUserId,
      targetRole: stillValid ? "member" : "visitor",
      status: "cancelled",
      startsAt: existingSub?.startsAt ?? null,
      expiresAt: currentExpiry,
      source: "payment",
      provider: event.provider,
      providerSubscriptionId: event.providerSubscriptionId ?? undefined,
      actorUserId: null,
      actorLabel: `webhook:${event.provider}`,
      action: "webhook_cancel",
      note: `Verified ${event.eventType}. Access retained until expiry.`,
      preserveAdminRole: true,
    });
  } else if (event.kind === "refund") {
    await updateMembershipWithAudit({
      targetUserId: matchedUserId,
      targetRole: "visitor",
      status: "refunded",
      startsAt: existingSub?.startsAt ?? null,
      expiresAt: now,
      source: "payment",
      provider: event.provider,
      providerPaymentId: event.providerPaymentId ?? undefined,
      actorUserId: null,
      actorLabel: `webhook:${event.provider}`,
      action: "webhook_refund",
      note: `Verified ${event.eventType}. Membership ended immediately; history retained.`,
      preserveAdminRole: true,
    });
  }

  await db.insert(webhookEvent).values({
    provider: event.provider,
    eventId: event.eventId,
    eventType: event.eventType,
    userId: matchedUserId,
    status: "processed",
  });

  return NextResponse.json({ ok: true, eventId: event.eventId });
}
