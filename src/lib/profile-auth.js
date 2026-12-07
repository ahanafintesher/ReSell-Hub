import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveUserRole, ROLE_NAV_ROUTES } from "@/lib/role-navigation";

/**
 * Server-side authorization guard for role-specific Profile pages.
 * Ensures unauthenticated users go to /auth/login and users whose role
 * does not match `requiredRole` are redirected to their own role dashboard.
 */
export async function requireProfileRole(requiredRole) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    redirect("/auth/login");
  }

  const actualRole = resolveUserRole(session.user);
  if (!actualRole) {
    redirect("/auth/login");
  }

  if (actualRole !== requiredRole) {
    redirect(ROLE_NAV_ROUTES[actualRole].dashboard);
  }

  return session.user;
}
