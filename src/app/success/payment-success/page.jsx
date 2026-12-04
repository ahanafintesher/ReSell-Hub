import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { verifyPaymentSession } from "@/lib/payment-verification";
import PaymentSuccessClient from "@/components/Payment/PaymentSuccessClient";

async function VerifiedPaymentContent({ sessionId }) {
  const initialVerification = await verifyPaymentSession(sessionId, {
    includeProduct: true,
  });

  return <PaymentSuccessClient initialVerification={initialVerification} />;
}

export default async function Success({ searchParams }) {
  const resolvedSearchParams = await searchParams;
  const session_id = resolvedSearchParams?.session_id;

  return (
    <Suspense
      fallback={
        <main className="flex min-h-[75vh] items-center justify-center bg-slate-50/60 dark:bg-[#0b0f19] px-4 py-12">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center shadow-xl space-y-4">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-emerald-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Verifying Your Payment...
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Checking your transaction securely with Stripe. Please wait a moment.
            </p>
          </div>
        </main>
      }
    >
      <VerifiedPaymentContent sessionId={session_id} />
    </Suspense>
  );
}
