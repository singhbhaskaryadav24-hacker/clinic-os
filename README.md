# Clinic OS — White-Label Multi-Clinic SaaS

Production-ready multi-tenant medical queue, clinic operations, GPS attendance, and UPI payroll platform built with **Next.js (App Router)**, **Tailwind CSS**, **jsPDF (Zero-Storage Client PDF)**, and **Supabase Realtime**.

## Portals & Routes
- **`/`** & **`/[clinic-slug]`**: Public Customer Screen (defaults to `dr-kanaujia`), 3-state clinic status (`open` / `delayed` + notice / `closed`), 30-min/patient wait times, family multi-token booking, circular doctor avatar, blended clinic banner, emergency call & map links.
- **`/super-admin`**: Master SaaS Control Panel (default PIN: `9999` or `NEXT_PUBLIC_SUPER_ADMIN_PIN`) to onboard clinics, toggle **Solo Mode** vs **Full Clinic OS Mode**, manage `trial` / `active` / `expired` subscriptions, and reset Doctor/Staff PINs remotely.
- **`/admin`** & **`/[clinic-slug]/admin`**:
  - **Solo Mode**: Zero-scroll single-screen dashboard with 4 live cards, 4 action controls, 30-min Hold auto-delete, QR popup modal, and full branding/photo customization.
  - **Full Clinic OS Mode**: Zero-clutter 2-button Cabin View (`Call Next`, `Clinic Status`) + 4 management tabs (`Add Staff`, `Attendance & UPI Payroll + Browser PDF Slip`, `Subscription`, `Clinic Settings & GPS Lock`).
- **`/[clinic-slug]/staff`**: Single Staff Login with automatic role routing:
  - **`counter`**: Walk-in booking, Live Cabin Call alert, 30-min Hold -> Missed History with `Re-queue after 2`, QR modal, GPS attendance, and PDF salary slip.
  - **`assistant`**: 1-tap GPS geo-fenced attendance (`100m`), monthly attendance calendar, duty/clinic status, and browser PDF salary slip.

## Supabase Setup
1. Run `supabase/migrations/20261208000003_clinic_os_multi_tenant.sql` in your Supabase SQL Editor.
2. Copy `.env.local.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   *(If unset, Clinic OS runs automatically in `localStorage` + `BroadcastChannel` demo mode with `dr-kanaujia` seeded out of the box.)*
