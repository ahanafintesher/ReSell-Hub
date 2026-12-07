export const AUTHENTICATED_ROLES = new Set(["admin", "seller", "buyer"]);

export const ROLE_NAV_ROUTES = {
  admin: {
    dashboard: "/dashboard/admin/overview",
    orders: "/dashboard/admin/orders",
    profile: "/dashboard/admin/profile",
    settings: "/dashboard/settings",
  },
  seller: {
    dashboard: "/dashboard/seller/overview",
    orders: "/dashboard/seller/orders",
    profile: "/dashboard/seller/profile",
    settings: "/dashboard/settings",
  },
  buyer: {
    dashboard: "/dashboard/buyer/overview",
    orders: "/dashboard/buyer/orders",
    profile: "/dashboard/buyer/profile",
    settings: "/dashboard/settings",
  },
};

/**
 * Resolves and validates an authenticated user's role against the three
 * supported roles ("admin", "seller", "buyer"). Returns null if unavailable.
 */
export function resolveUserRole(user) {
  const rawRole = user?.role;
  if (typeof rawRole !== "string") return null;
  const normalized = rawRole.trim().toLowerCase();
  return AUTHENTICATED_ROLES.has(normalized) ? normalized : null;
}

/**
 * Returns Navbar UserMenu dropdown destinations for the authenticated user's
 * role, avoiding hardcoded Buyer fallbacks when a role is unknown/loading.
 */
export function getNavbarDropdownRoutes(user) {
  const role = resolveUserRole(user);

  if (!role) {
    return {
      role: null,
      dashboard: "/dashboard",
      orders: "/dashboard",
      profile: "/dashboard",
      settings: "/dashboard/settings",
      cart: "/cart",
    };
  }

  return {
    role,
    ...ROLE_NAV_ROUTES[role],
    cart: "/cart",
  };
}
