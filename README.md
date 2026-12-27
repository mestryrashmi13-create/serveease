ServeEase — Local Service Booking Platform

**ServeEase** is a full-stack local service booking web application built for Indian households. It connects homeowners with verified electricians, plumbers, home cleaners, and appliance technicians through transparent **₹ (INR)** pricing, fixed 2-hour appointment slots, conflict-free scheduling, and **Pay after service (UPI / Cash)**.

## Key Features

### Three Role-Based Workspaces
- **Customer**: Browse and search services by trade or neighborhood, compare approved providers, book fixed 2-hour slots, track booking status timelines, cancel eligible bookings, leave one verified review per completed job, view in-app updates, and report issues.
- **Service Provider**: Manage service listings, pricing (₹), coverage areas, and working days/slots. Accept or reject requests with automatic overlap protection and move jobs from **Accepted → In Progress → Completed**.
- **Admin**: Review and approve/suspend providers, manage user accounts and service categories, monitor platform-wide bookings and status breakdowns, and resolve customer complaints with documented notes.

### Pages & Navigation
- `/` — Home overview with featured services and top-rated specialists
- `/services` — Searchable, filterable, sortable, and paginated service directory
- `/providers` — Approved local service providers directory
- `/how-it-works` — Role overview, booking lifecycle, and conflict-prevention rules
- `/login`, `/register`, `/admin-login` — Dedicated authentication pages (with one-click Customer/Provider sample previews and first-run Admin setup)
- `/dashboard` — Protected role-based workspace (redirects to `/login` when signed out)

### Booking Lifecycle & Conflict Prevention
- Enforced status transitions: `Requested` → `Accepted` → `In Progress` → `Completed` (plus role-checked `Rejected` and `Cancelled` states).
- Server-side concurrency locking ensures two simultaneous acceptance requests for the same provider, date, and 2-hour slot can never double-book an appointment.
- Full status history timeline and automatic in-app notifications on every state change.
- One verified review allowed per completed booking by its owning customer.

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js, Express, TypeScript (`tsx`)
- **Security**: Salted `scrypt` password hashing, HMAC-SHA256 JWT tokens held in memory (`Authorization: Bearer`), server-side role & ownership checks
- **Persistence**: Atomic server-side JSON data store (`data/serveease-db.json`), pre-seeded with realistic Indian service providers, neighborhoods, and INR pricing

## Getting Started

```bash
# Install dependencies
npm install

# Run in development mode (Express API + Vite frontend on port 3000)
npm run dev

# Build for production
npm run build
