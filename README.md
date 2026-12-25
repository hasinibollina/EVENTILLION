# Eventilion

**Full-Stack Event, Venue & Vendor Management Platform**  
**Live Application:** [https://dbms-project-blond-psi.vercel.app/](https://dbms-project-blond-psi.vercel.app/)  
**Domain:** Relational Database Management Systems (DBMS) & Full-Stack Web Engineering

---

## 1. Overview

**Eventilion** is a full-stack Event, Venue, and Vendor Management platform built to streamline how events are scheduled, hosted, booked, and reviewed.

The platform brings **event organizers, venue administrators, service vendors, and attendees** together in a single workflow—connecting normalized PostgreSQL data integrity with a responsive **React + Tailwind CSS** interface and a **Python FastAPI** backend.

From checking venue operating hours and preventing double-bookings at the database level to reserving seats atomically, generating UPI QR payments, and collecting verified attendee 1–5 star reviews with improvement feedback, Eventilion ensures every stage of an event is reliable, transparent, and data-driven.

> **Our vision:** Event management should be conflict-free for organizers, verifiable for attendees, and backed by database guarantees at every step.

---

## 2. Problem Statement

Organizers, venue managers, and attendees frequently run into operational gaps when managing events across disconnected tools:

- **Venue Double-Bookings & Timing Conflicts:** Overlapping events scheduled at the same hall or outside daily operating hours.
- **Unstructured Vendor Coordination:** Hiring multiple conflicting vendors for the same service category without centralized cost tracking.
- **Ticket Overselling Under Concurrency:** Simultaneous booking requests exceeding venue capacity when seat checks are not atomic.
- **Unverified Event Feedback:** Generic or spam reviews from users who never attended the event, with no structured way to suggest improvements to organizers.
- **Fragmented Analytics:** Difficulty tracking ticket revenue, venue utilization, and vendor engagement across multiple tables.

Traditional event listing pages often lack true relational constraints, transaction locking, and verified attendance checks. **Eventilion** solves these problems with database-enforced invariants, role-based workflows, and end-to-end attendee verification.

---

## 3. Proposed Solution

Eventilion delivers an end-to-end event lifecycle pipeline across six core stages:

1. **Venue & Operating Schedule Setup:** Admins register venues with seat capacity, hourly pricing, validated contact numbers, and 7-day schedules (`VenueOperatingHours`), enabling real-time open/closed status calculation.
2. **Conflict-Free Event Creation:** Organizers create and manage events while a PostgreSQL trigger (`trg_check_event_venue_conflict`) and availability endpoint prevent overlapping active bookings at the same venue.
3. **One-Vendor-Per-Service Assignment:** Organizers link vetted vendors from the admin-managed directory to their events, enforcing at most one vendor per service type with agreed cost tracking.
4. **Atomic Ticket Reservation & Payment:** Attendees browse events using multi-criteria filters, lock seats inside `FOR UPDATE` transactions to prevent overselling, and confirm payment via **UPI (QR Code)** or **Net Banking**.
5. **Verified Attendee Reviews & Scope for Improvement:** Users who have a confirmed, paid booking for an ended or completed event can submit a **1–5 star rating**, a **written review**, and **scope for improvement** suggestions.
6. **Executive Analytics & Organizer Insights:** Admins monitor platform-wide KPIs, 12-week registration trends, and category revenue charts, while organizers inspect attendee ratings and improvement feedback on their hosted events.

### Additional Safeguards & User Workflows
- **Pending Payment Completion:** Attendees can complete unfinished bookings directly from **My Bookings** (`/my-bookings`).
- **Organizer Event Lifecycle:** Organizers can filter, edit, or soft-cancel events (`published`, `draft`, `completed`, `cancelled`) and review assigned vendors in **Manage Events** (`/manage-events`).
- **Graceful Fallback Directory:** Public event discovery preserves browsing with client-side seed data and clear status notices if the API is temporarily unreachable.

---

## 4. Technical Architecture

### Technology Stack

| Component | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 8, React Router DOM 7, Tailwind CSS 3 |
| **UI, Icons & Charts** | Lucide React, Recharts 3, `qrcode.react` |
| **Design System** | Custom `Wine & Sand` tokens (`Archivo Black` & `Inter`) |
| **Backend API** | Python, FastAPI, Uvicorn, Pydantic (`email-validator`) |
| **ORM & Database Driver** | SQLAlchemy, `pg8000` |
| **Database** | PostgreSQL (Supabase) with PL/pgSQL triggers & constraints |
| **Authentication & RBAC** | Supabase Auth (`supabase`, `gotrue`), Bearer JWT, `public.profiles` RLS |
| **Code Quality & Hosting** | Oxlint, Vercel (`https://dbms-project-blond-psi.vercel.app/`) |

### Database-Driven Architecture

A core principle of Eventilion is enforcing business invariants **both at the API layer and directly inside PostgreSQL**:

- **Normalized Schema:** Separates concerns across `public.profiles`, `categories`, `venues`, `venueoperatinghours`, `services`, `vendors`, `events`, `event_vendors`, `ticket_type`, `bookings`, `payments`, and `reviews`.
- **Conflict Prevention Trigger:** `check_event_venue_conflict()` inspects active events on `INSERT` or `UPDATE` and raises SQLSTATE `23P01` if time ranges overlap at the same venue.
- **Composite Integrity for Vendors:** `event_vendors` uses a composite foreign key `(vendor_id, service_id)` and a unique constraint `(event_id, service_id)` so an event never books two vendors for the same service.
- **Clean Aggregation Queries:** Event listings and admin analytics use isolated SQL `GROUP BY` subqueries and `LATERAL` joins so multi-table metrics (tickets sold, revenue, average star rating, review count) never double-count rows.

---

## 5. Data Integrity, Privacy & Safety

Eventilion incorporates database and application safeguards to protect user accounts and transaction accuracy:

- **Role-Based Access Control (RBAC):** User roles (`admin`, `organizer`) are stored in `public.profiles` with Row-Level Security enabled—revoking direct `INSERT`/`UPDATE`/`DELETE` privileges from browser clients (`anon`, `authenticated`).
- **Automatic Profile Sync Trigger:** `handle_new_user()` automatically creates a `public.profiles` record on Supabase Auth signup.
- **ACID Row-Level Locking:** `POST /bookings/` locks the target `events` row (`SELECT ... FOR UPDATE`) before computing remaining capacity, preventing concurrent overbooking.
- **Verified Review Enforcement:** Reviews require a `confirmed` booking, a `paid` payment record, and an ended or `completed` event; duplicate reviews per user and event are blocked by `unique_user_event_review`.
- **Strict Input Validation:** Enforces password strength (8+ characters with uppercase, lowercase, and digit), Indian mobile phone formatting (`+91` / 10 digits) on venues, non-negative pricing, and valid `start_time < end_time` windows.

---

## 6. Expected Impact

### Operational Impact
- Eliminates manual venue scheduling clashes through database-level overlap checks.
- Simplifies multi-vendor event planning with per-service vendor tracking and agreed-cost visibility.
- Prevents ticket overselling during high-demand registrations.

### Technical Impact
- Demonstrates real-world relational DBMS design: normalization, foreign-key cascades, composite keys, PL/pgSQL triggers, row-level locks, and RLS policies.
- Bridges PostgreSQL relational integrity with modern FastAPI REST endpoints and React SPA state management.

### User & Organizer Impact
- Gives attendees a transparent view of event schedules, pricing, organizers, and verified peer ratings.
- Gives organizers actionable **Scope for Improvement** feedback tied strictly to verified attendees.

---

## 7. Future Scope

Eventilion's schema and modular API structure support straightforward expansion:

- **Multi-Tier Ticketing:** Activate the existing `ticket_type` table (`VIP`, `Early Bird`, `General`) with tier-specific pricing and quotas.
- **QR Ticket Verification at Entry:** Validate generated booking QR passes at venue check-in and record attendance timestamps.
- **Live Payment Gateway Webhooks:** Connect `payments.transaction_ref` to automated UPI/gateway webhook verification and refund workflows.
- **Automated Organizer Reports & Notifications:** Send email reminders after events end to prompt attendee ratings and summarize improvement suggestions for organizers.

---

## 8. Target Users

- **Event Organizers:** Create and manage events, assign service vendors, monitor ticket sales, and read attendee reviews and improvement suggestions.
- **Event Attendees:** Discover events by category, city, date, and price; reserve and pay for tickets; and rate attended events on a 1–5 star scale.
- **Venue & Platform Administrators:** Manage active venues, weekly operating hours, and vendor directories while tracking revenue and utilization analytics.

---

## 9. Conclusion

**Eventilion** brings structure, reliability, and transparency to event management by combining a normalized **PostgreSQL** relational core, a **FastAPI** service layer, **Supabase Auth**, and a responsive **React** interface.

From conflict-free venue booking and atomic ticket payments to verified 1–5 star attendee reviews with constructive improvement feedback, Eventilion turns every stage of hosting and attending an event into a cohesive, dependable workflow.

**Eventilion** — *Reserve. Host. Experience.*

Developed by Hasini, Sneha, and Susmita.
