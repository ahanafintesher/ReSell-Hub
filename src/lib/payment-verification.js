import "server-only";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { serverFetch } from "@/lib/api-client";
import { getSingleProduct } from "@/lib/actions/getSingleProduct";

function serializeDoc(doc) {
  if (!doc) return null;
  return JSON.parse(JSON.stringify(doc));
}

function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/**
 * Authoritatively verifies a Stripe Checkout Session against Stripe and the
 * backend database (payments & orders created by the Stripe webhook).
 * Read-only and idempotent: safe on refreshes and polling.
 */
export async function verifyPaymentSession(sessionId, { includeProduct = true } = {}) {
  const cleanSessionId = typeof sessionId === "string" ? sessionId.trim() : "";

  if (!cleanSessionId) {
    return {
      state: "missing_session",
      message: "No payment session reference was provided in the URL.",
    };
  }

  if (!cleanSessionId.startsWith("cs_")) {
    return {
      state: "invalid_session",
      sessionId: cleanSessionId,
      message: "The payment session reference format is invalid.",
    };
  }

  const incomingHeaders = await headers();
  const userSession = await auth.api.getSession({
    headers: incomingHeaders,
  });

  if (!userSession?.user) {
    return {
      state: "unauthenticated",
      sessionId: cleanSessionId,
      message: "Please sign in to verify your payment and view your order summary.",
    };
  }

  let stripeSession;
  try {
    stripeSession = await stripe.checkout.sessions.retrieve(cleanSessionId, {
      expand: ["payment_intent"],
    });
  } catch (err) {
    if (
      err?.code === "resource_missing" ||
      err?.statusCode === 404 ||
      err?.type === "StripeInvalidRequestError"
    ) {
      return {
        state: "invalid_session",
        sessionId: cleanSessionId,
        message: "We could not find a matching Stripe checkout session.",
      };
    }
    console.error("Stripe session retrieval error:", err?.message || err);
    return {
      state: "verification_error",
      sessionId: cleanSessionId,
      message: "Unable to verify payment status with Stripe right now. Please try again.",
    };
  }

  const metadata = stripeSession.metadata || {};
  const userEmail = normalizeEmail(userSession.user.email);
  const candidateEmails = [
    metadata.userEmail,
    stripeSession.customer_email,
    stripeSession.customer_details?.email,
  ]
    .map(normalizeEmail)
    .filter(Boolean);

  if (
    userSession.user.role !== "admin" &&
    candidateEmails.length > 0 &&
    !candidateEmails.includes(userEmail)
  ) {
    return {
      state: "forbidden",
      sessionId: cleanSessionId,
      message: "You do not have permission to view this payment session.",
    };
  }

  const paymentIntent =
    typeof stripeSession.payment_intent === "object" &&
    stripeSession.payment_intent !== null
      ? stripeSession.payment_intent
      : null;
  const paymentIntentId =
    paymentIntent?.id ||
    (typeof stripeSession.payment_intent === "string"
      ? stripeSession.payment_intent
      : null);
  const intentStatus = paymentIntent?.status || null;
  const lastPaymentError = paymentIntent?.last_payment_error?.message || null;

  const productId = metadata.productId || null;
  const quantity = Math.max(1, Number(metadata.quantity || 1));
  const unitPrice = Number(
    metadata.price ||
      (stripeSession.amount_total != null ? stripeSession.amount_total / 100 : 0)
  );
  const totalPaid =
    stripeSession.amount_total != null
      ? stripeSession.amount_total / 100
      : unitPrice * quantity;

  const customerEmail =
    stripeSession.customer_details?.email ||
    metadata.userEmail ||
    stripeSession.customer_email ||
    userSession.user.email ||
    "Customer";

  const paymentDate = stripeSession.created
    ? new Date(stripeSession.created * 1000).toISOString()
    : new Date().toISOString();

  let product = null;
  if (includeProduct && productId) {
    try {
      product = await getSingleProduct(productId);
    } catch (err) {
      if (typeof err?.digest === "string" && err.digest.startsWith("NEXT_REDIRECT")) {
        throw err;
      }
      console.warn("Product lookup notice on payment verification:", err?.message || err);
    }
  }

  const summary = {
    productId,
    productTitle: product?.title || metadata.title || "Marketplace Product",
    productImage: product?.image || null,
    sellerName: product?.sellerName || metadata.sellerName || "Verified Community Seller",
    unitPrice,
    quantity,
    totalPaid,
    currency: String(stripeSession.currency || "usd").toUpperCase(),
    customerEmail,
    paymentDate,
    shippingAddress: metadata.shippingAddress || "",
  };

  if (stripeSession.status === "expired" || intentStatus === "canceled") {
    return {
      state: "cancelled",
      sessionId: cleanSessionId,
      productId,
      summary,
      message: "This checkout session expired or was cancelled before payment completed.",
    };
  }

  if (
    stripeSession.status === "open" &&
    (intentStatus === "requires_payment_method" || Boolean(lastPaymentError))
  ) {
    return {
      state: "failed",
      sessionId: cleanSessionId,
      productId,
      checkoutUrl: stripeSession.url || null,
      summary,
      message: lastPaymentError || "Your payment could not be completed. Please try again.",
    };
  }

  if (stripeSession.status === "open") {
    return {
      state: "pending_checkout",
      sessionId: cleanSessionId,
      productId,
      checkoutUrl: stripeSession.url || null,
      summary,
      message: "Your checkout session is still open and awaiting payment completion.",
    };
  }

  if (
    stripeSession.status === "complete" &&
    stripeSession.payment_status !== "paid" &&
    stripeSession.payment_status !== "no_payment_required"
  ) {
    return {
      state: "processing_payment",
      sessionId: cleanSessionId,
      productId,
      summary,
      message: "Stripe is processing your payment. Confirmation will update automatically once settled.",
    };
  }

  // Stripe confirms checkout session is complete & paid.
  // Verify backend webhook fulfillment (payment + order records) as source of truth.
  let payments = [];
  let orders = [];

  try {
    const canQueryBuyerOrders = userSession.user.role !== "seller";
    const [paymentsRes, ordersRes] = await Promise.all([
      serverFetch("/api/payments", { cache: "no-store" }),
      canQueryBuyerOrders
        ? serverFetch("/api/buyer/orders", { cache: "no-store" })
        : Promise.resolve(null),
    ]);

    if (paymentsRes?.ok) {
      const pData = await paymentsRes.json().catch(() => []);
      payments = Array.isArray(pData) ? pData : pData?.payments || [];
    }

    if (ordersRes?.ok) {
      const oData = await ordersRes.json().catch(() => []);
      orders = Array.isArray(oData) ? oData : oData?.orders || [];
    }
  } catch (err) {
    if (typeof err?.digest === "string" && err.digest.startsWith("NEXT_REDIRECT")) {
      throw err;
    }
    console.warn("Backend payment verification lookup notice:", err?.message || err);
  }

  const paymentRecord = payments.find(
    (p) =>
      p.session_id === cleanSessionId ||
      (paymentIntentId && p.transactionId === paymentIntentId) ||
      p.transactionId === cleanSessionId
  );

  const orderRecord = orders.find(
    (o) =>
      o.paymentId === cleanSessionId ||
      (paymentIntentId &&
        (o.transactionId === paymentIntentId || o.paymentId === paymentIntentId))
  );

  const hasPaidPayment = Boolean(
    paymentRecord && paymentRecord.paymentStatus === "paid"
  );
  const hasPaidOrder = Boolean(
    orderRecord && orderRecord.paymentStatus === "paid"
  );

  if (hasPaidPayment || hasPaidOrder) {
    const isDuplicateOrRefunded =
      orderRecord?.orderStatus === "rejected" ||
      orderRecord?.orderStatus === "cancelled" ||
      paymentRecord?.fulfillmentStatus === "failed_duplicate_purchase" ||
      Boolean(orderRecord?.refundStatus || paymentRecord?.refundStatus);

    if (isDuplicateOrRefunded) {
      return {
        state: "duplicate_refunded",
        webhookVerified: true,
        sessionId: cleanSessionId,
        productId,
        summary,
        payment: serializeDoc(paymentRecord),
        order: serializeDoc(orderRecord),
        message:
          orderRecord?.rejectionReason ||
          "This item was already purchased or cancelled. An automatic refund is being processed.",
      };
    }

    return {
      state: "confirmed",
      webhookVerified: true,
      sessionId: cleanSessionId,
      productId,
      summary,
      payment: serializeDoc(paymentRecord),
      order: serializeDoc(orderRecord),
    };
  }

  return {
    state: "awaiting_webhook",
    webhookVerified: false,
    sessionId: cleanSessionId,
    productId,
    summary,
    message:
      "Your payment was authorized by Stripe. We are finalizing your order confirmation.",
  };
}
