# Eventilion — Event & Venue Management System

**Live Site:** [https://dbms-project-blond-psi.vercel.app/](https://dbms-project-blond-psi.vercel.app/)  
**Domain:** Relational Database Management Systems (DBMS) & Full-Stack Web Engineering

**Eventilion** is a full-stack Event, Venue, and Vendor Management platform built with PostgreSQL, SQLAlchemy, FastAPI, Supabase Auth, and React. Organizers create events and pick venues and vendors, attendees book and pay for tickets and submit verified 1–5 star reviews, and admins monitor analytics across every event, venue, and vendor.

---

## 1. Overview & Problem Solved

Managing events across disconnected tools often leads to **venue double-bookings**, **scheduling outside operating hours**, **conflicting vendor assignments**, **ticket overselling under concurrent requests**, and **unverified event reviews**.

Eventilion addresses these gaps by enforcing critical business invariants both in the **FastAPI** layer and directly inside **PostgreSQL** (triggers, row-level locks, composite keys, and Row-Level Security):

- **Conflict-Free Scheduling:** Database trigger `trg_check_event_venue_conflict` prevents overlapping active events at the same venue (`ERRCODE = '23P01'`), paired with venue availability checks and 7-day operating hours.
- **One Vendor per Service:** Organizers select at most one vendor per service category (`catering`, `decoration`, `photography`, etc.) per event with agreed cost tracking.
- **Atomic Bookings & Payments:** Row-level locking (`SELECT ... FOR UPDATE`) prevents overbooking beyond capacity, followed by UPI (QR code) or Net Banking payment confirmation.
- **Verified Attendee Reviews:** Only users with a confirmed, paid booking for an ended or completed event can submit a **1–5 star rating**, a **written review**, and **scope for improvement** suggestions.

---

## 2. Tech Stack & Hosting

| Layer | Technology | Hosted on |
|-------|------------|-----------|
| **Database** | PostgreSQL (PL/pgSQL triggers, constraints, RLS) | Supabase |
| **Authentication** | Supabase Auth (email + password, email confirmation, JWT) | Supabase |
| **Backend** | Python, FastAPI, Uvicorn, SQLAlchemy, `pg8000`, Pydantic | Render |
| **Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS 3, Recharts, `qrcode.react` | Vercel |

---

## 3. Features by Role

**Everyone (Public)**
- Browse and search events and venues; filter events by category, city, date range, and price
- Inspect event details (`/events/:id`), organizer attribution, average star rating, 5★–1★ rating distribution, and verified attendee reviews
- Inspect venue details (`/venues/:id`) with 7-day weekly operating hours and real-time open/closed status
- Sign up (with email confirmation and password strength checks) and log in

**Attendees & Organizers**
- **Book & Pay (`/events`):** Reserve tickets atomically and pay via **UPI (QR code)** or **Net Banking** (`PaymentModal`)
- **My Bookings (`/my-bookings`):** View upcoming, pending-payment, and attended bookings; complete pending payments; and submit, edit, or delete **1–5 star reviews** and **Scope for Improvement** feedback for attended events
- **Manage Events (`/manage-events`):** Create, edit, and cancel your own events, assign one vendor per service, view sold/capacity counts, and inspect attendee reviews and improvement suggestions

**Admins**
- **Admin Panel (`/admin`):** View platform KPIs (events, registrations, revenue, venues, vendors, average rating), 12-week registration velocity chart, revenue-by-category chart, and sortable/searchable ledgers
- **Manage Venues (`/admin/venues`) & Manage Vendors (`/admin/vendors`):** Full CRUD for venues (including 7-day operating hours and Indian mobile phone validation) and service vendors

> Roles are stored in `public.profiles`. New signups default to `organizer` via the `handle_new_user()` trigger; an admin is promoted by updating their role to `admin` in Supabase.

---

## 4. Project Structure

```text
dbms_project/
├── backend/
│   ├── main.py              FastAPI app, CORS, SQLAlchemyError handler, lookup endpoints
│   ├── database.py          SQLAlchemy engine and get_db() (.env loader)
│   ├── supabase_client.py   Supabase client initialization
│   ├── routes/auth.py       /api/auth login, signup, get_current_user
│   ├── events.py            /api/events CRUD, /mine, and event-vendor assignment
│   ├── venues.py            /api/venues CRUD, operating hours, availability check
│   ├── vendors.py           /api/vendors CRUD
│   ├── bookings.py          /bookings (create booking, pay, /mine)
│   ├── reviews.py           /api/reviews CRUD, event summary, eligibility, organizer summary
│   ├── admin.py             /api/admin analytics (admin only)
│   └── test_connection.py   PostgreSQL connectivity verification script
├── database/                SQL scripts (tables, constraints, seeds, triggers, migrations)
├── frontend/
│   ├── src/pages/           Home, Events, EventDetail, MyBookings, Venues, VenueDetail,
│   │                        VenueForm, ManageEvents, ManageVenues, ManageVendors, AdminPanel,
│   │                        Login, Register, NotFound
│   ├── src/components/      Navbar, Footer, EventCard, VenueCard, PaymentModal, StarRating,
│   │                        ReviewForm, ReviewModal, ReviewCard, HoursEditor, ConfirmModal, etc.
│   ├── src/api.js           Centralized Fetch API client
│   └── vercel.json          SPA rewrite so page refresh works on Vercel
└── requirements             Python dependencies
```

---

## 5. Database Design & Integrity Safeguards

**Main Tables:** `public.profiles`, `categories`, `venues`, `venueoperatinghours`, `services`, `vendors`, `events`, `event_vendors`, `ticket_type`, `bookings`, `payments`, `reviews`.

- **Auth & RBAC:** `events.organizer_id`, `bookings.user_id`, and `reviews.user_id` reference `auth.users(id)`. `public.profiles` enables Row-Level Security and revokes direct writes from `anon`/`authenticated` clients.
- **Venue Clash Trigger:** `check_event_venue_conflict()` (`database/venue_hours_and_conflict_trigger.sql`) blocks overlapping non-cancelled events at the same venue.
- **Composite Vendor Integrity:** `event_vendors` enforces one vendor per service per event (`UNIQUE (event_id, service_id)` and composite FK to `vendors(vendor_id, service_id)`).
- **Statuses:**
  - Events: `draft`, `published`, `cancelled`, `completed`
  - Bookings: `pending`, `confirmed`, `cancelled`
  - Payments: `pending`, `paid`, `failed`, `refunded`
- **Unique Review Constraint:** `unique_user_event_review` ensures one review per `(user_id, event_id)`, storing `rating` (`1–5`), `comment`, and `improvement_scope`.

Run the scripts in `database/` in the Supabase SQL Editor (tables first, then constraints, seed data, triggers, and `reviews_improvement_scope.sql`).

---

## 6. API Overview

| Area | Endpoints |
|------|-----------|
| **Auth** | `POST /api/auth/signup`, `POST /api/auth/login` |
| **Events** | `GET /api/events`, `GET /api/events/mine`, `GET /api/events/{id}`, `POST /api/events`, `PUT/DELETE /api/events/{id}` |
| **Event Vendors** | `GET/POST /api/events/{id}/vendors`, `DELETE /api/events/{id}/vendors/{vendor_id}` |
| **Venues** | `GET/POST /api/venues/`, `GET/PUT/DELETE /api/venues/{id}`, `GET /api/venues/{id}/availability`, `/api/venues/{id}/operating-hours`, `/api/venues/operating-hours/{hours_id}` |
| **Vendors** | `GET/POST /api/vendors`, `PUT/DELETE /api/vendors/{id}` |
| **Bookings** | `POST /bookings/`, `POST /bookings/pay`, `GET /bookings/mine` |
| **Reviews** | `GET /api/reviews/event/{id}`, `GET /api/reviews/eligibility/{id}`, `GET /api/reviews/mine`, `GET /api/reviews/organizer/summary`, `POST /api/reviews/`, `PUT/DELETE /api/reviews/{id}` |
| **Admin** | `GET /api/admin/stats`, `/api/admin/events`, `/api/admin/venues`, `/api/admin/vendors` (admin only) |
| **Lookups** | `GET /api/categories`, `GET /api/services`, `GET /api/venue-hours` |

Protected endpoints require `Authorization: Bearer <access token>`. Expired tokens return `401` and redirect the user to `/login`.

---

## 7. Run Locally

Requires **Python 3.10+**, **Node.js 18+**, and Supabase project credentials.

### 1. Backend

Create `backend/.env` (git-ignored — never commit it):

```env
DATABASE_URL=postgresql+pg8000://USER:PASSWORD@HOST:6543/postgres
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_KEY=YOUR_ANON_PUBLIC_KEY
```

`DATABASE_URL` uses the Supabase **Session pooler** string prefixed with `postgresql+pg8000://`. Always use the anon/publishable key for `SUPABASE_KEY` (never `service_role`).

```bash
cd backend
pip install -r ../requirements
python -m uvicorn main:app --reload
```

Interactive API docs open at `http://localhost:8000/docs`.

### 2. Frontend

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`. Start the backend first so API requests succeed.

---

## 8. Deployment

- **Backend (Render):** Set `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_KEY`. Note that Render's free tier sleeps when idle, so the first request after inactivity may take up to a minute.
- **Frontend (Vercel):** Set root directory to `frontend` and configure `VITE_API_URL` to your Render backend URL (no trailing slash). Redeploy without build cache after updating `VITE_API_URL` since Vite bakes env vars at build time.
- **Supabase Auth URL Configuration:** Set **Site URL** to your Vercel URL and add `https://YOUR-SITE.vercel.app/**` (and `http://localhost:5173/**` for local dev) under **Redirect URLs** so email confirmation links work properly.

---

## 9. Common Problems & Security Notes

| Message / Issue | Cause and Fix |
|-----------------|---------------|
| `Cannot connect to backend server` | Backend is not running, Render is waking up, or `VITE_API_URL` is misconfigured on Vercel |
| `uvicorn is not recognized` | Run `python -m uvicorn main:app --reload` |
| `Missing SUPABASE_URL or SUPABASE_KEY` | `backend/.env` (or Render env vars) is missing or incomplete |
| `Invalid or expired authentication token` | Session token expired (~1 hr); log in again |
| Confirmation email link fails | Update Supabase **Site URL** and **Redirect URLs** (see Deployment) |
| `Invalid email or password` on live site only | Render's Supabase env keys differ from local `.env` |
| Page refresh returns 404 on Vercel | Ensure `frontend/vercel.json` is present in the deployed `frontend` root |

**Security:** `.env` files are git-ignored; never commit credentials or use `service_role` keys in client/repo configs. Admin endpoints verify `public.profiles.role = 'admin'` on every request.

---

## 10. Future Scope

- Multi-tier ticket inventory (`VIP`, `Early Bird`, `General`) using the `ticket_type` table
- QR code ticket scanning at venue entry to mark physical check-in attendance
- Live payment gateway webhook verification via `payments.transaction_ref`
- Automated post-event review reminders and organizer feedback summaries

---

**Eventilion** — *Reserve. Host. Experience.*

Developed by Hasini, Sneha, and Susmita.
