import { NextResponse } from "next/server";
import { verifyPaymentSession } from "@/lib/payment-verification";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");

    const result = await verifyPaymentSession(sessionId, {
      includeProduct: false,
    });

    const statusCode =
      result.state === "unauthenticated"
        ? 401
        : result.state === "forbidden"
        ? 403
        : result.state === "missing_session" || result.state === "invalid_session"
        ? 400
        : result.state === "verification_error"
        ? 502
        : 200;

    return NextResponse.json(result, {
      status: statusCode,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (
      (typeof err?.digest === "string" && err.digest.startsWith("NEXT_REDIRECT")) ||
      err?.message?.includes("/account/blocked")
    ) {
      return NextResponse.json(
        {
          state: "blocked",
          redirectUrl: "/account/blocked",
          message: "Your account has been blocked by an administrator.",
        },
        { status: 403 }
      );
    }

    console.error("Payment verification API error:", err);
    return NextResponse.json(
      {
        state: "verification_error",
        message: "Failed to verify payment status.",
      },
      { status: 500 }
    );
  }
}
