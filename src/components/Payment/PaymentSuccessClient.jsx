"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CheckCircle2,
  ShoppingBag,
  Home,
  Calendar,
  CreditCard,
  ShieldCheck,
  FileText,
  Loader2,
  AlertCircle,
  Clock,
  RefreshCw,
  XCircle,
  Lock,
  ArrowRight,
} from "lucide-react";
import { useCart } from "@/context/CartContext";

// Bounded exponential backoff delays (ms) for delayed webhook fulfillment
const POLL_DELAYS_MS = [1500, 2500, 4000, 6000, 8000];

export default function PaymentSuccessClient({ initialVerification }) {
  const [verification, setVerification] = useState(initialVerification);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { items: cartItems, removeFromCart } = useCart();
  const cartCleanedRef = useRef(false);

  const sessionId = verification?.sessionId || "";
  const state = verification?.state;
  const pollingExhausted = pollAttempt >= POLL_DELAYS_MS.length;
  const shouldPoll =
    (state === "awaiting_webhook" || state === "processing_payment") &&
    !pollingExhausted &&
    Boolean(sessionId);

  // Remove purchased item from cart only once payment is verified
  useEffect(() => {
    if (cartCleanedRef.current) return;
    if (
      (state === "confirmed" || state === "awaiting_webhook") &&
      verification?.productId &&
      cartItems.some((item) => item._id === verification.productId)
    ) {
      cartCleanedRef.current = true;
      removeFromCart(verification.productId);
    }
  }, [state, verification?.productId, cartItems, removeFromCart]);

  const fetchLatestVerification = useCallback(async () => {
    if (!sessionId) return null;
    const res = await fetch(
      `/api/payments/verify?session_id=${encodeURIComponent(sessionId)}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (res.status === 403 && data?.redirectUrl === "/account/blocked") {
      window.location.href = "/account/blocked";
      return null;
    }
    setVerification((prev) => ({
      ...data,
      // Preserve initial product image/details if follow-up poll omitted product lookup
      summary: data.summary
        ? {
            ...data.summary,
            productImage: data.summary.productImage || prev?.summary?.productImage || null,
          }
        : prev?.summary,
    }));
    return data;
  }, [sessionId]);

  useEffect(() => {
    if (!shouldPoll) return;

    const delay = POLL_DELAYS_MS[pollAttempt];
    let cancelled = false;
    let timerId = null;

    const runPoll = async () => {
      if (cancelled) return;
      try {
        const next = await fetchLatestVerification();
        if (!cancelled && next) {
          if (
            next.state !== "awaiting_webhook" &&
            next.state !== "processing_payment"
          ) {
            return;
          }
          setPollAttempt((prev) => prev + 1);
        }
      } catch (err) {
        console.warn("Payment verification poll notice:", err?.message || err);
        if (!cancelled) {
          setPollAttempt((prev) => prev + 1);
        }
      }
    };

    const scheduleOrWaitVisible = () => {
      if (cancelled) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        const onVisible = () => {
          if (document.visibilityState === "visible") {
            document.removeEventListener("visibilitychange", onVisible);
            if (!cancelled) {
              timerId = setTimeout(runPoll, 300);
            }
          }
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
      }
      timerId = setTimeout(runPoll, delay);
      return undefined;
    };

    const cleanupVisibility = scheduleOrWaitVisible();

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      if (cleanupVisibility) cleanupVisibility();
    };
  }, [shouldPoll, pollAttempt, fetchLatestVerification]);

  const handleManualRefresh = async () => {
    if (isRefreshing || !sessionId) return;
    setIsRefreshing(true);
    try {
      await fetchLatestVerification();
    } catch (err) {
      console.warn("Manual verification refresh error:", err?.message || err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const summary = verification?.summary || null;
  const formattedDate = summary?.paymentDate
    ? new Date(summary.paymentDate).toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "N/A";

  // ── 1. Unauthenticated ──────────────────────────────────────────────────────
  if (state === "unauthenticated") {
    const returnUrl = sessionId
      ? `/success/payment-success?session_id=${encodeURIComponent(sessionId)}`
      : "/success/payment-success";

    return (
      <main className="flex min-h-[75vh] items-center justify-center bg-slate-50/60 dark:bg-[#0b0f19] px-4 py-12">
        <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-xl space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Sign In to Verify Payment
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {verification.message}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              href={`/auth/login?redirect=${encodeURIComponent(returnUrl)}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition"
            >
              Sign In to Continue
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/products"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-6 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Browse Products
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // ── 2. Missing / Invalid / Forbidden / Transient Verification Error ─────────
  if (
    state === "missing_session" ||
    state === "invalid_session" ||
    state === "forbidden" ||
    state === "verification_error"
  ) {
    return (
      <main className="flex min-h-[75vh] items-center justify-center bg-slate-50/60 dark:bg-[#0b0f19] px-4 py-12">
        <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-xl space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/50">
            <AlertCircle className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 dark:bg-rose-950/60 px-3 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
              Payment Not Verified
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {state === "missing_session"
                ? "Missing Payment Reference"
                : state === "forbidden"
                ? "Access Denied"
                : state === "verification_error"
                ? "Verification Temporarily Unavailable"
                : "Payment Session Not Found"}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {verification.message}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            {state === "verification_error" && sessionId && (
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                {isRefreshing ? "Checking..." : "Retry Verification"}
              </button>
            )}
            <Link
              href="/dashboard/buyer/orders"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 px-5 py-3 text-sm font-semibold text-white transition"
            >
              <ShoppingBag className="h-4 w-4" />
              My Orders
            </Link>
            <Link
              href="/products"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Home className="h-4 w-4" />
              Browse Products
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // ── 3. Cancelled / Expired / Failed / Pending Open Checkout ─────────────────
  if (
    state === "cancelled" ||
    state === "failed" ||
    state === "pending_checkout"
  ) {
    const isFailed = state === "failed";
    const retryHref = verification.productId
      ? `/checkout?productId=${encodeURIComponent(verification.productId)}`
      : "/checkout";

    return (
      <main className="flex min-h-[75vh] items-center justify-center bg-slate-50/60 dark:bg-[#0b0f19] px-4 py-12">
        <div className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-xl space-y-5">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${
              isFailed
                ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                : "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800"
            }`}
          >
            {isFailed ? <XCircle className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
          </div>

          <div className="space-y-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isFailed
                  ? "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                  : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
              }`}
            >
              {isFailed
                ? "Payment Failed"
                : state === "cancelled"
                ? "Checkout Cancelled"
                : "Payment Pending"}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {isFailed
                ? "Payment Could Not Be Completed"
                : state === "cancelled"
                ? "Checkout Session Expired or Cancelled"
                : "Payment Not Yet Completed"}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {verification.message}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            {verification.checkoutUrl && (state === "pending_checkout" || isFailed) ? (
              <a
                href={verification.checkoutUrl}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition"
              >
                Complete Payment on Stripe
                <ArrowRight className="h-4 w-4" />
              </a>
            ) : (
              <Link
                href={retryHref}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition"
              >
                Try Checkout Again
              </Link>
            )}
            <Link
              href={verification.productId ? `/products/${verification.productId}` : "/products"}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Return to Marketplace
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // ── 4. Confirmed / Awaiting Webhook / Processing / Duplicate Refunded ───────
  const isConfirmed = state === "confirmed";
  const isDuplicateRefunded = state === "duplicate_refunded";
  const isWaiting = state === "awaiting_webhook" || state === "processing_payment";
  const orderStatusLabel = verification?.order?.orderStatus || (isConfirmed ? "pending" : "syncing");
  const refundStatusLabel =
    verification?.order?.refundStatus || verification?.payment?.refundStatus;

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50/60 via-white to-slate-50 dark:from-slate-950 dark:via-[#0b0f19] dark:to-slate-900 px-4 py-12 transition-colors">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-2xl">
        {/* Status Icon */}
        <div className="mb-6 flex justify-center">
          {isConfirmed ? (
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shadow-sm">
              <CheckCircle2 className="h-12 w-12" />
            </div>
          ) : isDuplicateRefunded ? (
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shadow-sm">
              <AlertCircle className="h-12 w-12" />
            </div>
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 shadow-sm">
              {pollingExhausted ? (
                <Clock className="h-11 w-11" />
              ) : (
                <Loader2 className="h-11 w-11 animate-spin" />
              )}
            </div>
          )}
        </div>

        {/* Heading */}
        <div className="space-y-2 text-center">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isDuplicateRefunded
                ? "bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300"
                : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {isConfirmed
              ? "Payment Succeeded & Order Confirmed"
              : isDuplicateRefunded
              ? `Refund ${refundStatusLabel === "refunded" ? "Completed" : "Initiated"}`
              : state === "processing_payment"
              ? "Payment Processing with Stripe"
              : "Payment Verified — Finalizing Order"}
          </span>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
            {isConfirmed
              ? "Thank You for Your Order!"
              : isDuplicateRefunded
              ? "Item Unavailable — Refund Triggered"
              : "Confirming Your Order..."}
          </h1>

          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isConfirmed ? (
              <>
                Your payment has been verified and your order is confirmed. Receipt details are associated with{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {summary?.customerEmail}
                </strong>
                .
              </>
            ) : isDuplicateRefunded ? (
              verification.message
            ) : pollingExhausted ? (
              "Stripe confirmed your payment, and your order record is still syncing via webhook. You can refresh status or check My Orders shortly."
            ) : (
              verification.message
            )}
          </p>
        </div>

        {/* Manual Refresh Notice when waiting & polling finished */}
        {isWaiting && (
          <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200">
            <span>
              {pollingExhausted
                ? "Webhook confirmation is taking longer than usual."
                : "Waiting for backend order confirmation from Stripe webhook..."}
            </span>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-3 py-1.5 transition cursor-pointer disabled:opacity-60 shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              {isRefreshing ? "Checking..." : "Check Status"}
            </button>
          </div>
        )}

        {/* Order Summary Card */}
        {summary && (
          <div className="mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3 gap-2 flex-wrap">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Purchased Item Summary
              </h2>
              <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 capitalize">
                Order Status: {orderStatusLabel}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                <Image
                  src={summary.productImage || "/placeholder.png"}
                  alt={summary.productTitle || "Product"}
                  fill
                  className="object-contain p-1"
                  sizes="80px"
                />
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-slate-900 dark:text-white text-base truncate">
                  {summary.productTitle}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Seller: {summary.sellerName}
                </p>
                <div className="mt-2 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    Qty:{" "}
                    <strong className="font-semibold text-slate-900 dark:text-white">
                      {summary.quantity}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Unit Price:{" "}
                    <strong>৳{Number(summary.unitPrice || 0).toLocaleString()}</strong>
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-xs text-slate-400 dark:text-slate-500">Total Paid</p>
                <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  ৳{Number(summary.totalPaid || 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Transaction Metadata Grid */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center gap-3">
            <Calendar className="h-5 w-5 text-slate-400 shrink-0" />
            <div>
              <p className="text-slate-400 uppercase font-medium">Payment Date</p>
              <p className="font-semibold text-slate-900 dark:text-slate-200 mt-0.5">
                {formattedDate}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex items-center gap-3">
            <CreditCard className="h-5 w-5 text-slate-400 shrink-0" />
            <div>
              <p className="text-slate-400 uppercase font-medium">Payment Gateway</p>
              <p className="font-semibold text-slate-900 dark:text-slate-200 mt-0.5">
                Stripe Card ({summary?.currency || "USD"})
              </p>
            </div>
          </div>
        </div>

        {/* Delivery Destination (if provided) */}
        {summary?.shippingAddress && (
          <div className="mt-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs">
            <p className="text-slate-400 uppercase font-medium">Delivery Address</p>
            <p className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
              {summary.shippingAddress}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/dashboard/buyer/orders"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 px-4 py-3 font-semibold text-white transition text-sm shadow-md"
          >
            <FileText className="h-4 w-4" />
            View Order Details
          </Link>

          <Link
            href="/dashboard/buyer/payment-history"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700 text-sm"
          >
            <ShoppingBag className="h-4 w-4" />
            Payment History
          </Link>

          <Link
            href="/products"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-800 text-sm"
          >
            <Home className="h-4 w-4" />
            Continue Shopping
          </Link>
        </div>

        {/* Transaction ID Footer */}
        {sessionId && (
          <div className="mt-8 border-t border-slate-100 dark:border-slate-800 pt-5 text-center text-xs text-slate-400 dark:text-slate-500">
            Stripe Checkout Session Reference
            <div className="mt-1.5 break-all rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">
              {sessionId}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
