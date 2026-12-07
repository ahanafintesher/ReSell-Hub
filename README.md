# 🛍️ ReSell Hub

**ReSell Hub** is a full-stack online resale marketplace where users can buy and sell pre-owned and refurbished products through a secure, responsive, and user-friendly web application.

The platform connects **Buyers**, **Sellers**, and **Administrators** in one unified marketplace—making it easier and more accessible to discover affordable quality items, list pre-owned goods, manage orders, and complete secure online transactions while promoting sustainable consumption by giving products a second life.

---

## 📑 Table of Contents

- [Project Overview](#-project-overview)
- [Screenshots](#-screenshots)
- [Live URLs](#-live-urls)
- [Demo Admin Credentials](#demo-admin-credentials)
- [Key Features](#-key-features)
- [NPM Packages Used](#-npm-packages-used)
- [Project Structure](#-project-structure)
- [Installation & Setup](#-installation--setup)
- [Available Scripts](#-available-scripts)
- [Security](#-security)
- [Developer](#-developer)

---

## 🚀 Project Overview

ReSell Hub streamlines buying and selling pre-owned and refurbished items across three role-based experiences:

- **Buyer:** Browse and filter verified listings, save items to a wishlist, manage a shopping cart, pay securely via Stripe, track order delivery, submit product reviews, and file order disputes if needed.
- **Seller:** List pre-owned or refurbished products with images and condition tags, edit or remove inventory, accept or reject incoming orders, update delivery statuses, and monitor store performance with interactive analytics.
- **Admin:** Moderate product listings (approve, reject, hide, or remove), manage users (block, unblock, or delete accounts), review reported listings, adjudicate buyer-seller disputes, oversee platform orders and payments, and view platform-wide analytics.

The frontend is built with **Next.js (App Router)** and **React 19**, communicating with a separate Express.js + MongoDB backend service.

---

## 📸 Screenshots

<img width="1859" height="883" alt="ReSell Hub Marketplace Preview" src="https://github.com/user-attachments/assets/d0027584-5b2c-496f-85d2-1c1898e2c26e" />

---

## 🔗 Live URLs

- **Frontend Live URL:** [https://resell-hub-five.vercel.app/](https://resell-hub-five.vercel.app/)
- **Backend Live URL:** [https://resellhub-server-brown.vercel.app/](https://resellhub-server-brown.vercel.app/)
- **Frontend GitHub Repository:** [https://github.com/ahanafintesher/ReSell-Hub](https://github.com/ahanafintesher/ReSell-Hub)
- **Backend GitHub Repository:** [https://github.com/ahanafintesher/ReSell-Hub-Server](https://github.com/ahanafintesher/ReSell-Hub-Server)

---

## Demo Admin Credentials

Use the following **demo admin login credentials** to explore the Admin Dashboard and platform moderation features:

- **Email:** `admin@admin.com`
- **Password:** `Admin123`

> **Note:** These credentials are provided strictly for project demonstration and evaluation purposes.

---

## ✨ Key Features

### 🔐 Authentication & Authorization
- Email and password sign-in and registration powered by **Better Auth** with JWT session caching and a MongoDB adapter.
- **Google OAuth** sign-in support (`Continue with Google`) when configured on the server.
- Role selection during registration (**Buyer** or **Seller**) with role-based access control (**Buyer**, **Seller**, **Admin**).
- Protected dashboard routes, safe redirect validation, and suspended/blocked user detection (`/account/blocked`).

### 🛒 Marketplace & Product Discovery
- **Landing Showcase:** Interactive 3D hero scene (`Three.js`), popular categories, featured products, platform statistics, success stories, sustainability section, and a **Top-Rated Trusted Sellers** showcase with category filtering.
- **Catalog Search & Filtering:** Search products by title, filter by category, condition (**Used**, **Like New**, **Refurbished**), and min/max price range (in BDT `৳`), sort by newest or price (Low to High / High to Low), and navigate paginated results.
- **Product Details & Safety:** Detailed product pages displaying images, category, condition badge, stock availability, seller information, BDT pricing with transparent Stripe USD checkout notice, `Buy Now`, `Add to Cart`, wishlist toggle, and listing reporting (`ReportProductModal`).
- **Reviews & Ratings:** Average product rating display, customer review feed, and interactive star rating and review submission for authenticated users.

### 🛍️ Shopping Cart & Stripe Payment Integration
- Persistent **Shopping Cart** (`CartContext`) with item quantity controls, item removal, cart clearing, and order summary.
- **Checkout Flow:** Supports both direct `Buy Now` and cart checkout with delivery form validation.
- **Stripe Payments:** Server-side Stripe Checkout session creation (`/api/payments`), payment verification (`/api/payments/verify`), and dedicated payment confirmation pages (`/success/payment-success`, `/dashboard/payment-success`).

### 👤 Buyer Dashboard
- **Overview:** Quick summary of total orders, delivered orders, wishlist count, payment count, and recent orders.
- **My Orders:** Track order statuses (`Pending`, `Accepted`, `Processing`, `Shipped`, `Delivered`, `Rejected`, `Cancelled`), cancel eligible orders, and open disputes for delivered/active orders.
- **Wishlist:** View and manage saved products.
- **Payment History:** Inspect completed Stripe transactions and payment records.
- **Profile & Settings:** Manage profile details, display preferences, and theme mode.

### 🏪 Seller Dashboard
- **Overview & Analytics:** Sales KPIs and interactive **Recharts** visualizations (order timelines, order status breakdown, top products, and inventory distribution).
- **Add Product:** Submit new listings with image upload (via ImgBB), dynamic categories, condition options (**Used**, **Like New**, **Refurbished**), price, and stock; new submissions enter `Pending` moderation status for admin review.
- **My Store Products:** Search, filter (by category, condition, status, and stock), paginate, edit (`EditProductModal`), and delete (`DeleteModal`) listings.
- **Manage Orders:** Accept or reject incoming orders and update fulfillment progression (`Accepted` → `Processing` → `Shipped` → `Delivered`).

### 🛡️ Admin Dashboard
- **Overview & Analytics:** Platform-wide KPIs and **Recharts** charts covering order timelines, order status distribution, category distribution, and user role breakdown.
- **Manage Users:** Search and filter users by role and status, block/unblock user accounts with confirmation dialogs, and delete accounts.
- **Manage Products:** Review pending submissions, approve or reject listings, toggle listing visibility (`Available` / `Hidden`), filter catalog items, and remove listings.
- **Reported Items & Disputes:** Review buyer-submitted product reports (`Resolved` / `Dismissed`) and adjudicate order disputes (`Refund Buyer`, `Favor Seller`, or `Dismiss`).
- **Manage Orders & Payments:** Monitor and manage platform-wide orders and Stripe payment records.

### 🎨 UI/UX & Theme Support
- Responsive layouts tailored for desktop, tablet, and mobile screens.
- **Light, Dark, and System** theme support persisted in `localStorage`.
- Built with **HeroUI v3**, **Tailwind CSS v4**, **Motion** animations, **react-hot-toast** notifications, skeleton loaders, and custom `loading.jsx`, `error.jsx`, and `not-found.jsx` views.

---

## 📦 NPM Packages Used

All packages listed below are taken directly from the frontend [`package.json`](./package.json).

### Core Framework
| Package | Version | Purpose |
|:---|:---|:---|
| `next` | `16.2.9` | React full-stack framework with App Router, SSR, and API routes |
| `react` | `19.2.4` | Core UI library for building component-based interfaces |
| `react-dom` | `19.2.4` | React DOM renderer for browser and server rendering |

### UI and Styling
| Package | Version | Purpose |
|:---|:---|:---|
| `@heroui/react` | `^3.2.1` | Accessible React UI component library (buttons, cards, forms, modals, selects) |
| `@heroui/styles` | `^3.2.1` | Base styling tokens and theme styles for HeroUI components |
| `tailwindcss` *(dev)* | `^4` | Utility-first CSS framework for responsive styling and dark mode |
| `@tailwindcss/postcss` *(dev)* | `^4` | PostCSS plugin for compiling Tailwind CSS v4 |
| `motion` | `^12.40.0` | Declarative animations and smooth UI transitions |
| `three` | `^0.186.1` | WebGL 3D graphics library powering the interactive hero scene |

### Authentication & Database
| Package | Version | Purpose |
|:---|:---|:---|
| `better-auth` | `^1.6.19` | Authentication framework handling email/password, Google OAuth, and JWT sessions |
| `@better-auth/mongo-adapter` | `^1.6.19` | MongoDB adapter connecting Better Auth to the authentication database |
| `mongodb` | `^7.3.0` | Official MongoDB Node.js driver for database connections |

### Payment Integration
| Package | Version | Purpose |
|:---|:---|:---|
| `stripe` | `^22.3.1` | Stripe server SDK for creating and verifying checkout payment sessions |

### Data Visualization, Ratings & Notifications
| Package | Version | Purpose |
|:---|:---|:---|
| `recharts` | `^3.10.1` | Charting library used for Seller and Admin dashboard analytics |
| `react-simple-star-rating` | `^5.1.7` | Interactive and read-only star rating component for product reviews |
| `react-hot-toast` | `^2.6.0` | Lightweight toast notifications for user actions and feedback |

### Icons
| Package | Version | Purpose |
|:---|:---|:---|
| `lucide-react` | `^1.21.0` | Clean vector icon set used across navigation, cards, and dashboards |
| `react-icons` | `^5.6.0` | Icon pack used for Google branding, ratings, and showcase badges |
| `@gravity-ui/icons` *(dev)* | `^2.18.0` | Gravity UI icon library included in development dependencies |

### Development & Build Tools
| Package | Version | Purpose |
|:---|:---|:---|
| `eslint` | `^9` | JavaScript/JSX linter for maintaining code quality |
| `eslint-config-next` | `16.2.9` | Next.js ESLint configuration with React and Core Web Vitals rules |
| `babel-plugin-react-compiler` | `1.0.0` | React Compiler Babel plugin for automatic component memoization |

---

## 📁 Project Structure

```text
ReSell-Hub/
├── public/                     # Static public assets
├── src/
│   ├── app/                    # Next.js App Router pages, layouts & API routes
│   │   ├── api/                # Auth ([...all]) & Stripe payment API routes
│   │   ├── auth/               # Login and Registration pages
│   │   ├── cart/               # Shopping cart page
│   │   ├── categories/         # Category directory page
│   │   ├── checkout/           # Checkout page
│   │   ├── dashboard/          # Role-based Buyer, Seller & Admin dashboards
│   │   ├── products/           # Marketplace catalog & product detail pages
│   │   ├── success/            # Payment success confirmation page
│   │   ├── about/              # About page
│   │   ├── contact/            # Contact page
│   │   └── account/blocked/    # Blocked account notice page
│   ├── components/             # Reusable UI, 3D scene, modals, charts & layout components
│   ├── context/                # React context providers (CartContext)
│   └── lib/                    # Auth config, API client, Stripe helper & server actions
├── eslint.config.mjs
├── jsconfig.json
├── next.config.mjs
├── package.json
└── postcss.config.mjs
```

---

## ⚙️ Installation & Setup

### Prerequisites
- **Node.js** (v20 or later recommended)
- **npm**
- **MongoDB** database instance
- Running **ReSell Hub Backend** ([ReSell-Hub-Server](https://github.com/ahanafintesher/ReSell-Hub-Server))

### 1. Clone the Repository

```bash
git clone https://github.com/ahanafintesher/ReSell-Hub.git
cd ReSell-Hub
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the root directory using `.env.example` as a reference and supply your own values:

```env
BETTER_AUTH_SECRET=your_better_auth_secret
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000

MONGODB_URI=your_mongodb_connection_string
AUTH_DB_NAME=resell_hub

RESELL_SERVER_URL=http://localhost:5000
NEXT_PUBLIC_RESELL_SERVER_URL=http://localhost:5000

NEXT_PUBLIC_IMGBB_API_KEY=your_imgbb_api_key

NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_SECRET_KEY=your_stripe_secret_key
```

> **Note:** Never commit `.env` or `.env.local` files containing real credentials or API keys to version control.

### 4. Start the Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

---

## 🧪 Available Scripts

- `npm run dev` — Start the Next.js development server.
- `npm run build` — Build the production application.
- `npm run start` — Start the production Next.js server.
- `npm run lint` — Run ESLint checks across the frontend codebase.

---

## 🔒 Security

- Sensitive keys and database connection strings are stored in environment variables and excluded from source control.
- Authenticated backend requests are verified via Better Auth JWT sessions.
- Role-based access control restricts Buyer, Seller, and Admin dashboard capabilities.
- Stripe handles encrypted card checkout processing and server-side session verification.
- Redirect targets on authentication pages are sanitized to prevent open-redirect vulnerabilities.

---

## 👨‍💻 Developer

**Ahanaf Intesher** — Full-Stack MERN Stack Developer

- **GitHub:** [ahanafintesher](https://github.com/ahanafintesher)
- **LinkedIn:** [Ahanaf Intesher](https://www.linkedin.com/in/ahanafintesher/)
- **Portfolio:** [Visit Portfolio](https://portfolio-eight-black-76g2a6w3zj.vercel.app/)

---

⭐ If you find this project helpful, feel free to explore both repositories and leave a star!
