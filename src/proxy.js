import { NextResponse } from "next/server";

export function proxy(request) {
  const { pathname, search } = request.nextUrl;

  // Fast-path Stripe Checkout redirect from /dashboard/payment-success directly to
  // /success/payment-success (preserving query params like ?session_id=...) so it does
  // not incur DashboardLayout's session/profile roundtrips before redirecting.
  if (pathname === "/dashboard/payment-success") {
    const target = new URL(`/success/payment-success${search}`, request.url);
    return NextResponse.redirect(target, 307);
  }

  // Protect /dashboard and /checkout routes with optimistic cookie check
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/checkout")) {
    const sessionCookie =
      request.cookies.get("better-auth.session_token") ||
      request.cookies.get("__Secure-better-auth.session_token");

    if (!sessionCookie) {
      const loginUrl = new URL("/auth/login", request.url);
      loginUrl.searchParams.set("redirect", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/checkout/:path*", "/checkout"],
};
