import { NextResponse } from "next/server";
import { getCookieCache } from "better-auth/cookies";
import { resolveUserRole, ROLE_NAV_ROUTES } from "@/lib/role-navigation";

const PROFILE_ROLE_ROUTES = [
  { prefix: "/dashboard/admin/profile", role: "admin" },
  { prefix: "/dashboard/seller/profile", role: "seller" },
  { prefix: "/dashboard/buyer/profile", role: "buyer" },
];

export async function proxy(request) {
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

    const matchedProfileRoute = PROFILE_ROLE_ROUTES.find(
      ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

    if (matchedProfileRoute) {
      try {
        const hasSecureCookie = request.cookies
          .getAll()
          .some((c) => c.name.startsWith("__Secure-better-auth.session_data"));
        const cached = await getCookieCache(request, {
          strategy: "jwt",
          isSecure: hasSecureCookie,
        });
        const actualRole = resolveUserRole(cached?.user);
        if (actualRole && actualRole !== matchedProfileRoute.role) {
          return NextResponse.redirect(
            new URL(ROLE_NAV_ROUTES[actualRole].dashboard, request.url),
            307
          );
        }
      } catch {
        // Fall back to server-side page authorization check
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/checkout/:path*", "/checkout"],
};
