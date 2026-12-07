# Monokrom Coffee Space — POS & Command Dashboard

A modern, full-stack Point of Sale (POS) and Owner Analytics web application crafted for **Monokrom Coffee Space**, built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Prisma**, and **SQLite**, featuring an atmospheric smoked Liquid Glass UI.

---

## Previews

### Cashier POS Workspace
Fast menu exploration with category filtering, keyboard search (`/`), quick-add (`+`), variant & contextual item notes (e.g., *Sambal pisah*, *Less sugar*), and a live Bills panel.

![Cashier POS Workspace](docs/previews/pos-workspace.png)

### Owner Command Dashboard
Real-time revenue KPIs, 7/30-day revenue flow, payment method & division split, peak hour analytics, top-selling menus, live cash drawer tracking, and CSV export.

![Owner Command Dashboard](docs/previews/owner-dashboard.png)

### Shift History & Thermal Receipt Reprint
Searchable shift order history by receipt code or stand number with item notes visibility and instant reprint for Customer Receipts and Kitchen & Barista Tickets.

![Shift History & Reprint](docs/previews/pos-history.png)

---

## Key Features

### Cashier POS (`/pos`)
- **Fast Menu Explorer**: Filter by division (`Semua`, `Minuman`, `Makanan`), horizontally scrollable category strip, and instant keyboard search (`/`).
- **Flexible Variants & Contextual Notes**:
  - Supports multi-group variants (temperature `Ice/Hot`, package tiers with price override, multi-flavor picks, and paid add-ons).
  - Contextual quick-note chips tailored to each item (e.g., `Sambal pisah` / `Sambal campur` / `Tanpa sambal` for sambal dishes; `Less sugar` / `Less ice` for drinks) plus free-text custom notes.
  - Inline note editor directly inside the **Bills** panel for fast last-minute order edits.
- **Checkout & Split Payments**: Supports `Dine In` / `Takeaway`, table/stand numbering, `CASH` (with automatic change calculation) and `QRIS`, and atomic daily sequential receipt codes (`DD/MM/YY/00001`).
- **58mm / 80mm Thermal Print Support**: Dedicated print-isolated layouts for **Customer Receipt** and **Kitchen & Barista Tickets** (1x or 2x copy), plus reprint tracking.
- **Shift & Cash Drawer Management**: Open shift with starting cash, live cash/QRIS sales tracking, expected cash drawer calculation, and close-shift reconciliation.

### Owner Command Dashboard (`/owner/dashboard`)
- **Business Analytics**: Revenue KPIs with period comparison (`Today`, `7 Days`, `30 Days`), Revenue Flow bar chart, Payment & Division donut breakdown, Peak Hours chart, and Top/Slow-moving menu leaderboard.
- **Live Shift & Cash Monitoring**: Track active cashier shifts, cash-in, QRIS-in, and expected drawer totals in real time.
- **Transaction Audit & Void**: Inspect receipts, filter by status/payment method, reprint tickets, or void transactions with a recorded reason.
- **Menu & Stock Management**: Manage categories, menu items, pricing, availability toggles, and variants.
- **Staff & Shift Administration**: Create cashier accounts, toggle account status, reset passwords, and review historical shift summaries.
- **CSV Export**: One-click export of sales reports by selected date range.

### UI & Architecture Highlights
- **Smoked Liquid Glass Aesthetic**: Multi-preset switchable architectural backdrops with custom frosted glass surfaces and smooth spring-animated capsule navigation.
- **Secure Role-Based Authentication**: HTTP-only JWT sessions (`jose`) with `bcrypt` password hashing, token version invalidation, and Next.js Edge middleware route protection (`OWNER` & `CASHIER` roles).
- **PWA-Ready**: Includes web app manifest and app icons for tablet/desktop kiosk installation.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript 5 |
| Styling & Motion | Tailwind CSS 3, Framer Motion, Lucide Icons |
| State Management | Zustand |
| Charts | Recharts |
| Database & ORM | Prisma 6, SQLite |
| Authentication | `jose` (HS256 JWT), `bcryptjs` |

---

## Project Structure

```text
kasir-monokrom/
├── docs/                   # PRD, DB architecture, UI/UX specs, menu seed JSON & previews
├── prisma/
│   ├── schema.prisma       # SQLite data models (User, Shift, Category, MenuItem, Order, etc.)
│   └── seed.ts             # Database seeder (users, full cafe menu, sample shifts & orders)
├── public/                 # Brand logos, PWA icons, and backdrop textures
└── src/
    ├── app/
    │   ├── api/            # REST API routes (auth, menu, categories, orders, shifts, owner, users)
    │   ├── login/          # Login screen
    │   ├── pos/            # Cashier POS workspace page
    │   └── owner/          # Owner Command Dashboard page
    ├── components/
    │   ├── layout/         # Shared glass top navigation bar
    │   ├── owner/          # Analytics, transactions, menu, and shift/user management views
    │   ├── pos/            # POS workspace, variant/payment/shift/thermal receipt modals
    │   └── ui/             # Liquid glass capsule, category strip, dialogs, backdrop switcher
    ├── lib/                # Prisma client, JWT auth, formatters, menu notes, liquid glass helpers
    ├── store/              # Zustand cart store
    ├── types/              # Shared DTO TypeScript interfaces
    └── middleware.ts       # Route protection & role-based access control
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20`
- **npm** `>= 10`

### 1. Clone the Repository
```bash
git clone https://github.com/abdulazis06/kasir-monokrom.git
cd kasir-monokrom
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy the example environment file and set a strong `JWT_SECRET` (minimum 32 characters):

```bash
cp .env.example .env
```

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-random-string-of-at-least-32-characters"
```

### 4. Initialize & Seed the Database
```bash
npm run db:setup
```
This runs `prisma generate`, pushes the schema to SQLite (`prisma/dev.db`), and seeds the default accounts, cafe menu catalog, and sample shift/order data.

### 5. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint checks |
| `npm run db:push` | Sync Prisma schema to SQLite database |
| `npm run db:seed` | Run database seed script (`prisma/seed.ts`) |
| `npm run db:setup` | Generate Prisma client, push schema, and seed data |

---

## API Overview

| Endpoint | Methods | Description |
|---|---|---|
| `/api/auth/login`, `/logout`, `/me` | `POST`, `GET` | Session authentication & current user info |
| `/api/menu`, `/api/menu/[id]` | `GET`, `POST`, `PATCH`, `DELETE` | Menu catalog & stock availability management |
| `/api/categories`, `/api/categories/[id]` | `GET`, `POST`, `PATCH`, `DELETE` | Menu category management |
| `/api/orders` | `GET`, `POST` | List shift/all orders & create validated transactions |
| `/api/orders/[id]/reprint`, `/void` | `PATCH` | Increment reprint counter or void an order |
| `/api/shifts`, `/current`, `/open`, `/close` | `GET`, `POST` | Cashier shift lifecycle & cash drawer reconciliation |
| `/api/owner/analytics`, `/export` | `GET` | Aggregated business metrics & CSV report export |
| `/api/users`, `/api/users/[id]` | `GET`, `POST`, `PATCH` | Staff account management (Owner only) |

---

## Documentation

Additional design and technical specification documents are available in [`docs/`](docs/):
- [`docs/01-PRD.md`](docs/01-PRD.md) — Product Requirements Document
- [`docs/02-ARCHITECTURE-DB.md`](docs/02-ARCHITECTURE-DB.md) — System Architecture & Database Design
- [`docs/03-UI-UX-DESIGN.md`](docs/03-UI-UX-DESIGN.md) — UI/UX Design Specification

---

## License

This project is open-source and available for educational and commercial customization.
