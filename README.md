# Eventilion: Event & Venue Management System

A DBMS course project. Organizers create events, pick venues and vendors, and attendees book tickets and pay. Admins see analytics across every event, venue and vendor.

| Layer | Technology | Hosted on |
|-------|------------|-----------|
| Database | PostgreSQL | Supabase |
| Authentication | Supabase Auth (email + password, email confirmation) | Supabase |
| Backend | FastAPI, SQLAlchemy, pg8000 | Render |
| Frontend | React, Vite, Tailwind CSS, Recharts | Vercel |

Live site: https://dbms-project-blond-psi.vercel.app/

---

## Features

**Everyone**
- Browse events and venues, filter by category, city, date and price
- Create an account (email confirmation) and log in

**Attendees / organizers**
- Book tickets: a payment popup shows the total and offers UPI, credit card, debit card, net banking and wallet
- Create, edit and cancel your own events (Manage Events shows only your events)
- Choose a venue and one vendor per service (catering, decoration, photography...) while creating an event
- See booked vendors and the sold / capacity count for each of your events

**Admins**
- Admin Panel with analytics: registrations per week, revenue by category, all-events ledger
- Manage venues (with weekly operating hours) and vendors

Roles are stored in `public.profiles`. New accounts are `organizer`; an admin is created by changing that row to `admin` in Supabase.

---

## Project structure

```
dbms_project/
├── backend/
│   ├── main.py              FastAPI app, CORS, router wiring, lookup endpoints
│   ├── database.py          SQLAlchemy engine and get_db()
│   ├── supabase_client.py   Supabase client (loads backend/.env)
│   ├── routes/auth.py       /api/auth login, signup, get_current_user
│   ├── events.py            /api/events (+ vendors per event, /mine)
│   ├── venues.py            /api/venues (+ operating hours, availability)
│   ├── vendors.py           /api/vendors
│   ├── bookings.py          /bookings (create booking, pay)
│   ├── reviews.py           /api/reviews
│   └── admin.py             /api/admin analytics (admin only)
├── database/                SQL scripts (tables, constraints, seed data, triggers)
├── frontend/
│   ├── src/pages/           Home, Events, Venues, ManageEvents, AdminPanel, ...
│   ├── src/components/      Navbar, PaymentModal, EventCard, ...
│   ├── src/api.js           All backend calls in one place
│   └── vercel.json          SPA rewrite so page refresh works
└── requirements             Python packages
```

---

## Database

Main tables: `profiles`, `categories`, `venues`, `venueoperatinghours`, `events`, `ticket_types`, `services`, `vendors`, `event_vendors`, `bookings`, `payments`, `reviews`.

- `events.organizer_id` and `bookings.user_id` point to Supabase `auth.users` (uuid)
- `event_vendors` links an event to a vendor for a service; one vendor per service per event
- Event status: `draft`, `published`, `cancelled`, `completed`
- Booking status: `pending`, `confirmed`, `cancelled`. Payment status: `pending`, `paid`, `failed`, `refunded`
- A trigger prevents overlapping events at the same venue (`database/venue_hours_and_conflict_trigger.sql`)

Run the scripts in `database/` in the Supabase SQL Editor (tables first, then constraints, seed data and triggers).

---

## Run it locally

You need Python 3.10+, Node 18+, and the project's Supabase credentials.

### 1. Backend

Create `backend/.env` (this file is git-ignored; never commit it):

```
DATABASE_URL=postgresql+pg8000://USER:PASSWORD@HOST:6543/postgres
SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_KEY=YOUR_ANON_PUBLIC_KEY
# optional: where the signup confirmation email sends people
FRONTEND_URL=http://localhost:5173/login
```

`DATABASE_URL` is the Supabase **Session pooler** connection string with `postgresql+pg8000://` at the start. Use the anon/public key for `SUPABASE_KEY`, never the `service_role` key.

```
cd backend
pip install -r ../requirements
python -m uvicorn main:app --reload
```

API docs open at http://localhost:8000/docs

### 2. Frontend

Create `frontend/.env`:

```
VITE_API_URL=http://localhost:8000
```

```
cd frontend
npm install
npm run dev
```

The site opens at http://localhost:5173. Start the backend first, otherwise pages show "Cannot connect to backend server".

---

## Deployment

**Backend on Render**
- Add the environment variables `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_KEY` (and optionally `FRONTEND_URL`)
- The free plan sleeps when idle; the first request after a pause can take up to a minute

**Frontend on Vercel**
- Root directory: `frontend`
- Environment variable `VITE_API_URL` = your Render URL, with no trailing slash
- Vite bakes this value in at build time, so redeploy (without build cache) after changing it

**Supabase, Authentication, URL Configuration**
- **Site URL**: your Vercel URL
- **Redirect URLs**: `https://YOUR-SITE.vercel.app/**` and `http://localhost:5173/**`
- Without this, the "Confirm your email" link points at `localhost:3000` and fails

---

## API overview

| Area | Endpoints |
|------|-----------|
| Auth | `POST /api/auth/signup`, `POST /api/auth/login` |
| Events | `GET /api/events`, `GET /api/events/mine`, `GET/PUT/DELETE /api/events/{id}`, `POST /api/events` |
| Event vendors | `GET/POST /api/events/{id}/vendors`, `DELETE /api/events/{id}/vendors/{vendor_id}` |
| Venues | `GET/POST /api/venues/`, `GET/PUT/DELETE /api/venues/{id}`, `GET /api/venues/{id}/availability`, operating hours endpoints |
| Vendors | `GET/POST /api/vendors`, `PUT/DELETE /api/vendors/{id}` |
| Bookings | `POST /bookings/`, `POST /bookings/pay`, `GET /bookings/mine` |
| Reviews | `/api/reviews/...` |
| Admin | `GET /api/admin/stats`, `/events`, `/venues`, `/vendors` (admin role required) |
| Lookups | `GET /api/categories`, `/api/services`, `/api/venue-hours` |

Protected endpoints expect `Authorization: Bearer <access token>` from login. Tokens expire after about an hour; the frontend sends the user back to the login page when that happens.

---

## Common problems

| Message | Cause and fix |
|---------|---------------|
| `Cannot connect to backend server at http://localhost:8000` | The backend isn't running (or `VITE_API_URL` is wrong on Vercel) |
| `uvicorn is not recognized` | Use `python -m uvicorn main:app --reload` |
| `Missing SUPABASE_URL or SUPABASE_KEY` | `backend/.env` is missing or incomplete |
| `Invalid or expired authentication token` | Your login expired; log in again |
| Confirmation email link shows an error | Fix the Supabase Site URL and Redirect URLs (see Deployment) |
| `Invalid email or password` on the live site only | Render's Supabase keys differ from your local ones |
| Page refresh gives 404 on Vercel | Make sure `frontend/vercel.json` is deployed |

---

## Security notes

- `.env` files are git-ignored. Never commit them or paste keys in chat
- Only the anon/public Supabase key belongs in this project
- Admin-only endpoints check the role in `public.profiles` on every request
