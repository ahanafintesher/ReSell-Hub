# ReSell Hub — Focused Frontend Bug Fix & UI Cleanup Report

**Date:** 2026-12-04  
**Scope:** ReSell Hub Next.js 16 frontend (`l:\resell-hub`) — Stripe payment redirect & verification stability, Homepage selling CTA removal, Add Product image selection fix, and Profile image upload & synchronization audit.

---

## 1. Root Causes & Exact Fixes Implemented

### TASK 1: Slow and Unstable Stripe Payment Success Redirect

#### Root Causes Identified
1. **Multi-hop redirect through `DashboardLayout`:** The backend (`POST /api/create-checkout-session`) sets Stripe's `success_url` to `${origin}/dashboard/payment-success?session_id={CHECKOUT_SESSION_ID}`. Because `/dashboard/payment-success` is nested inside `src/app/dashboard/layout.jsx`, every Stripe return triggered `proxy.js` → `DashboardLayout` (`auth.api.getSession` + `serverFetch("/api/users/profile")` over HTTP) → `DashboardPaymentSuccessRedirect` (`redirect("/success/payment-success?session_id=...")`) → `/success/payment-success`.
2. **Broken `referer` origin fallback & missing `Origin` forwarding:** In `src/app/api/payments/route.js`, when the `origin` header was missing, `headersList.get('referer')?.replace(/\/[^/]*$/, '')` stripped only the final path segment (e.g., turning `http://localhost:3000/products/123` into `http://localhost:3000/products`), producing invalid redirect URLs (`/products/success/payment-success?...` → **404**). Additionally, `serverFetch('/api/create-checkout-session')` did not forward the request `Origin` header to the backend.
3. **Query string dropped on auth redirect:** `src/proxy.js` redirected unauthenticated `/dashboard` or `/checkout` requests to `/auth/login?redirect=${pathname}`, stripping query parameters (`?session_id=...`, `?productId=...`).
4. **Premature cart clearing on checkout submit:** `src/app/checkout/page.jsx` called `clearCart()` before redirecting to Stripe, wiping the buyer's cart even if they cancelled on Stripe.
5. **Broken synchronous writes & missing verification states on `/success/payment-success`:** `src/app/success/payment-success/page.jsx`:
   - Synchronously blocked SSR on `stripe.checkout.sessions.retrieve` + `getSingleProduct` + `postPaymentHistory` + `postOrder`.
   - Uncaught Stripe retrieval errors (e.g., invalid `session_id`) crashed into `src/app/error.jsx`.
   - Rendered `"Payment Succeeded & Verified"` even for `expired` or `unpaid` Stripe sessions (only `status === "open"` redirected to `/`).
   - Wrote an incomplete payment document via `postPaymentHistory` (missing `paymentStatus: "paid"`, `amount`, and `transactionId`) before the Stripe webhook could run, causing backend `orders.routes.js` to downgrade `paymentStatus` to `"pending"` and causing `webhook.routes.js` (`if (!existingPayment)`) to skip creating the full payment record.

#### Fixes Implemented
- **[`src/proxy.js`](file:///L:/resell-hub/src/proxy.js):**
  - Added an immediate edge/proxy redirect for `/dashboard/payment-success` → `/success/payment-success` preserving `request.nextUrl.search` (`?session_id=...`), bypassing `DashboardLayout` roundtrips.
  - Preserved `pathname + search` in the `redirect` query param for unauthenticated `/dashboard` and `/checkout` redirects.
- **[`src/app/dashboard/payment-success/page.jsx`](file:///L:/resell-hub/src/app/dashboard/payment-success/page.jsx):**
  - Updated fallback redirect to always route to `/success/payment-success` (with `session_id` when present).
- **[`src/app/api/payments/route.js`](file:///L:/resell-hub/src/app/api/payments/route.js):**
  - Fixed `origin` calculation using `new URL(referer).origin` and `request.nextUrl?.origin`.
  - Forwarded `Origin: origin` in `serverFetch('/api/create-checkout-session')`.
- **[`src/app/checkout/page.jsx`](file:///L:/resell-hub/src/app/checkout/page.jsx):**
  - Removed premature `clearCart()` before Stripe redirect so cancelled checkouts preserve cart items.
- **[`src/lib/payment-verification.js`](file:///L:/resell-hub/src/lib/payment-verification.js) (new):**
  - Implemented read-only, idempotent `verifyPaymentSession(sessionId)` that checks authenticated session ownership, retrieves Stripe Checkout Session (`expand: ["payment_intent"]`), handles missing/invalid/forbidden/cancelled/expired/failed/open/processing states safely, and verifies backend webhook fulfillment via `GET /api/payments` and `GET /api/buyer/orders` (gracefully skipping `/api/buyer/orders` for seller roles).
- **[`src/app/api/payments/verify/route.js`](file:///L:/resell-hub/src/app/api/payments/verify/route.js) (new):**
  - Added `GET /api/payments/verify?session_id=...` with `Cache-Control: no-store` for bounded client status checks.
- **[`src/components/Payment/PaymentSuccessClient.jsx`](file:///L:/resell-hub/src/components/Payment/PaymentSuccessClient.jsx) (new) & [`src/app/success/payment-success/page.jsx`](file:///L:/resell-hub/src/app/success/payment-success/page.jsx):**
  - Wrapped server verification in `<Suspense>` for immediate loading feedback.
  - Removed premature `postPaymentHistory` / `postOrder` writes so Stripe webhook & backend remain the authoritative source of truth and refreshes are 100% idempotent.
  - Added bounded exponential backoff polling (`[1500, 2500, 4000, 6000, 8000]` ms, max 5 attempts, pausing when tab is hidden) for `awaiting_webhook` / `processing_payment`, plus manual "Check Status" button.
  - Removes the purchased item from cart only once payment is verified.

---

### TASK 2: Remove Two Homepage Selling Buttons

#### Root Causes Identified
- `src/components/Banner/Banner.jsx` rendered a secondary **"Start Selling"** CTA linking to `/dashboard/seller/products/add-products`.
- `src/components/Home/CallToAction.jsx` (heading: `"Ready to Give Quality Items a Second Life?"`) rendered a secondary **"List Item for Sale"** CTA linking to `/dashboard/seller/products/add-products`.

#### Fixes Implemented
- **[`src/components/Banner/Banner.jsx`](file:///L:/resell-hub/src/components/Banner/Banner.jsx):** Removed only the `"Start Selling"` `<Link>`/button and unused `PlusCircle` icon import; adjusted the CTA flex container spacing while keeping `"Explore Marketplace"`, headline, description, trust proof points, and 3D scene intact.
- **[`src/components/Home/CallToAction.jsx`](file:///L:/resell-hub/src/components/Home/CallToAction.jsx):** Removed only the `"List Item for Sale"` CTA and unused `PlusCircle` import; kept `"Explore Marketplace"`, heading, description, and decorative layout intact.
- Verified `"Start Selling"` on `src/app/about/page.jsx` and all dashboard seller navigation were preserved untouched.

---

### TASK 3: Fix Add Product Image Selection Requiring Two Attempts

#### Root Causes Identified
- In `src/app/dashboard/seller/products/add-products/page.jsx`, `<Input type="file">` (`@heroui/react` / `react-aria-components`) was wrapped inside `<TextField name="image">`.
- `react-aria`'s `useTextField` manages controlled string text state (`let [value, setValue] = useControlledState(props.value, props.defaultValue || '', props.onChange)`) and injects `value: ""` and `onChange: (e) => setValue(e.target.value)` via `InputContext` onto `<input type="file">`.
- Additionally, there was no image preview, no file type/size validation, no `errors.image` UI display, no `e.target.value` reset for re-selecting the same file, and no submit button disable guard during upload (`isLoading`).

#### Fixes Implemented
- **[`src/app/dashboard/seller/products/add-products/page.jsx`](file:///L:/resell-hub/src/app/dashboard/seller/products/add-products/page.jsx):**
  - Replaced `<TextField name="image"><Input type="file" ... /></TextField>` with a native `<input ref={fileInputRef} id="product-image-input" type="file" accept="image/*" onChange={handleImageChange} />` outside `TextField`.
  - Added immediate `URL.createObjectURL(file)` preview with `URL.revokeObjectURL` cleanup, filename/size display, and "Change Image" / "Remove" actions.
  - Added image validation (`file.type.startsWith("image/")` and `5MB` limit) and rendered visible `errors.image` (and `errors.condition`) feedback.
  - Cleared `e.target.value = ""` after reading the selected file so re-selecting the same file always triggers `onChange`.
  - Preserved ImgBB upload (`uploadImageToImgbb`) with `res.ok` / API key checks, prevented double submission via `isLoading` guard and `isDisabled={isLoading}`, and reset form + image preview cleanly after submission.

---

### TASK 4: Audit and Fix Profile Image Selection and Upload

#### Root Causes Identified
1. **Missing `<Avatar.Image>` on Profile page:** `src/app/dashboard/buyer/profile/page.jsx` passed `src={user.image || undefined}` directly on HeroUI `<Avatar>` (`@radix-ui/react-avatar` Root), which ignores `src` unless `<Avatar.Image>` is rendered as a child. As a result, the profile page never displayed the uploaded image (only `<Avatar.Fallback>`).
2. **No immediate local preview & stale error/input state:** No `previewUrl` existed during upload; invalid/oversized files returned early without resetting `fileInputRef.current.value`; duplicate concurrent uploads were not guarded in `handleImageChange`.
3. **Empty string `src` on Avatar.Image in Navbar:** `src/components/Navbar/Navbar.jsx` passed `src={user?.image || ""}`, whereas `undefined` avoids empty `src` attribute warnings.
4. **Session & Server Component sync:** Added explicit `refetch?.()` and `router.refresh()` after `authClient.updateUser({ image: imageUrl })` so both client hooks (`Navbar`, `DashboardNavbar`, `DashboardSidebar`, `ProfilePage`) and Server Component layouts (`DashboardLayout`) stay synchronized.

#### Fixes Implemented
- **[`src/app/dashboard/buyer/profile/page.jsx`](file:///L:/resell-hub/src/app/dashboard/buyer/profile/page.jsx):**
  - Added `<Avatar.Image src={previewUrl || user.image || undefined} alt={user.name || "Profile photo"} className="object-cover" />` inside `<Avatar>`.
  - Added `previewUrl` (`URL.createObjectURL(file)` with cleanup) for instant preview on selection and automatic revert on upload/update failure.
  - Added `uploadError` state, loading spinner on camera button, `isUploading` duplicate-submission guard, and `e.target.value = ""` reset across all code paths.
  - Preserved existing `handleSaveProfile` (`name`, `location`) functionality.
- **[`src/components/Navbar/Navbar.jsx`](file:///L:/resell-hub/src/components/Navbar/Navbar.jsx) & [`src/components/Dashboard/DashboardSidebar.jsx`](file:///L:/resell-hub/src/components/Dashboard/DashboardSidebar.jsx):**
  - Normalized `<Avatar.Image src={user?.image || undefined} ... />`.

---

## 2. Files Changed

| File | Action | Purpose |
| --- | --- | --- |
| `src/proxy.js` | Modified | Direct `/dashboard/payment-success` → `/success/payment-success` redirect preserving query params; preserve query params on auth redirects |
| `src/app/api/payments/route.js` | Modified | Fix `origin` resolution from `referer`/`nextUrl`; forward `Origin` header to backend `/api/create-checkout-session` |
| `src/app/dashboard/payment-success/page.jsx` | Modified | Fallback redirect to `/success/payment-success` |
| `src/app/success/payment-success/page.jsx` | Modified | Suspense-wrapped server verification + `PaymentSuccessClient` |
| `src/lib/payment-verification.js` | Created | Authoritative Stripe + backend payment/order verification helper |
| `src/app/api/payments/verify/route.js` | Created | Verification API route for bounded delayed-webhook polling |
| `src/components/Payment/PaymentSuccessClient.jsx` | Created | Status-aware success/pending/cancelled/failed/error UI + bounded polling |
| `src/app/checkout/page.jsx` | Modified | Avoid premature `clearCart()` before Stripe redirect |
| `src/components/Banner/Banner.jsx` | Modified | Remove "Start Selling" button |
| `src/components/Home/CallToAction.jsx` | Modified | Remove "List Item for Sale" button |
| `src/app/dashboard/seller/products/add-products/page.jsx` | Modified | Native file input outside `TextField`, preview, validation, re-select fix |
| `src/app/dashboard/buyer/profile/page.jsx` | Modified | `<Avatar.Image>`, instant preview, error revert, duplicate guard, session sync |
| `src/components/Navbar/Navbar.jsx` | Modified | Pass `undefined` instead of `""` to `<Avatar.Image>` |
| `src/components/Dashboard/DashboardSidebar.jsx` | Modified | Pass `undefined` instead of `""` to `<Avatar.Image>` |

---

## 3. Build & Lint Results

| Command | Result | Details |
| --- | --- | --- |
| `npm run lint` (`eslint`) | **PASS** | 0 errors, 0 warnings |
| `npm run build` (`next build` 16.2.9 Turbopack) | **PASS** | Compiled cleanly; 41/41 static/dynamic routes built without errors |

---

## 4. Feature Verification Matrix (Executed vs. Inspected/Blocked)

### Stripe Payment
| Test Case | Status | Verification Type & Notes |
| --- | --- | --- |
| Successful Checkout redirect (`/dashboard/payment-success` → `/success/payment-success`, no 404) | **PASS** | **Executed** via Playwright (`307` → `200`, zero `404` responses). |
| `POST /api/payments` test-mode Checkout Session creation | **PASS** | **Executed** via Playwright against live backend & Stripe test mode (`checkout.stripe.com` URL returned, temp product cleaned up). |
| Cancelled / Expired Checkout (`expired` Stripe session & `/checkout?cancelled=true`) | **PASS** | **Executed** via Playwright with real Stripe test-mode sessions. |
| Pending / Open Checkout (`open` Stripe session) | **PASS** | **Executed** via Playwright with real Stripe test-mode session; confirms payment is never shown as succeeded. |
| Directly opening success URL without verified payment (missing `session_id`, invalid `session_id`, wrong user) | **PASS** | **Executed** via Playwright (`Missing Payment Reference`, `Payment Session Not Found`, `Access Denied`). |
| Refreshing success page / Idempotency (no duplicate orders/payments) | **PASS** | **Executed** via Playwright; verified backend order count (`8`) and payment count (`5`) remained unchanged after reload. |
| Existing order and payment history behavior | **PASS** | **Executed** via Playwright on `/dashboard/buyer/orders` and `/dashboard/buyer/payment-history`. |
| Live card payment completion on `checkout.stripe.com` & delayed webhook transition (`awaiting_webhook` → `confirmed`) | **BLOCKED** | Stripe CLI webhook forwarding to `localhost:5000` is not active and headless automation does not submit card forms inside Stripe's hosted checkout UI. Code paths in `verifyPaymentSession`, `/api/payments/verify`, and `PaymentSuccessClient` were **inspected** and verified by `next build` & `eslint`. |
| Failed payment (`requires_payment_method` / `last_payment_error`) | **BLOCKED** | Requires completing a declined test-card submission in hosted Stripe Checkout UI; handling **inspected** in `src/lib/payment-verification.js` and `src/components/Payment/PaymentSuccessClient.jsx`. |

### Homepage
| Test Case | Status | Verification Type & Notes |
| --- | --- | --- |
| Both requested buttons removed ("Start Selling" in Banner, "List Item for Sale" in CTA) | **PASS** | **Executed** via Playwright; also verified `/about` keeps its own "Start Selling" link. |
| Both surrounding sections intact | **PASS** | **Executed** via Playwright (`Explore Marketplace` and headings/sections verified). |
| Homepage responsive (1280×800 desktop & 375×812 mobile, no horizontal overflow) | **PASS** | **Executed** via Playwright (`scrollWidth <= innerWidth`, 0 runtime errors). |

### Add Product
| Test Case | Status | Verification Type & Notes |
| --- | --- | --- |
| First image selection | **PASS** | **Executed** via Playwright (`img[alt="first.png"]` visible on 1st selection). |
| Selecting the same image again | **PASS** | **Executed** via Playwright (after clicking `Remove` and re-selecting `first.png`). |
| Selecting another image | **PASS** | **Executed** via Playwright (`second.png` updates preview). |
| Invalid file type (`text/plain`) | **PASS** | **Executed** via Playwright (error alert displayed, no preview). |
| Oversized file (>5MB) | **PASS** | **Executed** via Playwright (`Image size must be less than 5MB` alert displayed). |
| Image preview (`blob:` URL) | **PASS** | **Executed** via Playwright. |
| Successful upload & Product submission with image | **PASS** | **Executed** via Playwright (ImgBB upload intercepted with valid PNG data URL; real backend product created & cleaned up). |

### Profile
| Test Case | Status | Verification Type & Notes |
| --- | --- | --- |
| First image selection | **PASS** | **Executed** via Playwright. |
| Preview update (`<Avatar.Image>`) | **PASS** | **Executed** via Playwright. |
| Successful upload & Profile update persistence | **PASS** | **Executed** via Playwright (ImgBB intercepted with PNG data URL; Better Auth `updateUser` persisted to MongoDB & session restored afterward). |
| Navbar and dashboard image synchronization | **PASS** | **Executed** via Playwright (`ProfilePage`, `DashboardSidebar`, `DashboardNavbar`, and public `Navbar` all updated). |
| Refresh after update | **PASS** | **Executed** via Playwright (`page.reload()` preserved updated image). |
| Upload failure handling | **PASS** | **Executed** via Playwright (simulated HTTP 500 from ImgBB displayed error message and reverted preview to previously saved image). |

---

## 5. Regression Test Results

| Suite / Check | Result | Details |
| --- | --- | --- |
| Playwright E2E Regression (`public`, `/products/[id]`, `/cart`, Buyer Dashboard, Admin Dashboard, Add Product, Profile text edit) | **PASS** | All routes returned `< 400` with 0 `pageerror` exceptions. |
| `npm test` (`categories-api.test.mjs`, `frontend-requirements.test.mjs`, `api-compatibility.test.mjs`) | **FAIL (1 pre-existing env failure)** | **29/30 passed.** `API Integration: Seller Product Lifecycle` failed with `Login failed for e2e_seller@resellhub.test: 401` because `e2e_seller@resellhub.test` does not exist in the current MongoDB `user` collection (verified via `GET /api/admin/users`). |
| `npm run test:blocked` (`test/blocked-user-frontend-access.test.mjs`) | **FAIL (pre-existing env failure)** | Failed in `test.before` at `getAuthContext(TEST_SELLER_EMAIL)` (`401`) for the same missing `e2e_seller@resellhub.test` user. |
| `npm run test:dashboard` (`test/dashboard-sidebar-scroll-and-responsive.test.mjs`) | **BLOCKED** | Depends on `TEST_SELLER_EMAIL` (`e2e_seller@resellhub.test`), which returns `401` in the current database. |

---

## 6. Remaining Limitations / Notes
- Existing repository test suites `api-compatibility.test.mjs`, `blocked-user-frontend-access.test.mjs`, and `dashboard-sidebar-scroll-and-responsive.test.mjs` require `e2e_seller@resellhub.test` to exist in MongoDB (`user` collection) with `TEST_ACCOUNT_PASSWORD`.
- Full end-to-end live Stripe webhook delivery (`awaiting_webhook` → `confirmed`) requires a Stripe CLI tunnel (`stripe listen --forward-to localhost:5000/api/stripe/webhook`) and a live test-card checkout submission in Stripe's hosted UI.
