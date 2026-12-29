---
title: Maham Portfolio
emoji: ✨
colorFrom: purple
colorTo: pink
sdk: docker
app_port: 7860
---
# Dynamic Supabase-Powered Portfolio & Admin Dashboard

Your existing Flask + Aurora Studio pastel portfolio is now connected to **Supabase** with a protected **Admin Dashboard GUI** (`/admin`) so you can update projects, images, PDFs, CV links, skills, education, experience, achievements, and profile details without editing source code.

## Architecture Overview

- **Public Portfolio (`/`):** Renders with your existing Aurora Studio theme and dynamically hydrates published content from Supabase using the official **`@supabase/supabase-js@2`** client (public `anon` key only, enforced by PostgreSQL RLS). If Supabase is not configured yet, it gracefully falls back to the existing static content.
- **Private Admin Portal (`/admin/login` → `/admin`):**
  - Protected by **Supabase Auth** (email + password) **AND** membership in `public.admin_users`.
  - Server-side Flask session cookies (`HttpOnly`, `SameSite=Lax`, `Secure` in production) + **CSRF protection** on all state-changing routes.
  - **No `service_role` key is ever used or exposed** in frontend or backend code. Every admin database write and storage upload forwards the logged-in admin's own JWT access token so PostgreSQL RLS and Storage RLS remain strictly enforced.
- **Contact Form (`/contact`):** Continues using your existing Gmail SMTP settings (`MY_EMAIL` / `APP_PASSWORD`).

---

## 1. Create Your Supabase Project

1. Go to [Supabase](https://supabase.com/) and create a new project.
2. In **Project Settings → API**, copy:
   - **Project URL** (`https://YOUR_PROJECT_REF.supabase.co`)
   - **`anon` / public key** *(NEVER copy or expose the `service_role` key in frontend code!)*

---

## 2. Run the SQL Migrations (in order)

Open **Supabase Dashboard → SQL Editor** and run each file in order:

1. [`supabase/migrations/001_schema.sql`](supabase/migrations/001_schema.sql) — creates all tables (`admin_users`, `profiles`, `social_links`, `projects`, `project_images`, `skills`, `education`, `experience`, `achievements`, `documents`), constraints, indexes, and `updated_at` triggers.
2. [`supabase/migrations/002_rls_and_storage.sql`](supabase/migrations/002_rls_and_storage.sql) — enables Row Level Security (RLS) on every table, creates the `public.is_admin()` helper, creates all Storage buckets, and sets strict read/write policies.
3. [`supabase/migrations/003_seed_existing_portfolio.sql`](supabase/migrations/003_seed_existing_portfolio.sql) — migrates your existing hardcoded portfolio content (profile, social links, Highlighted Project, 6 Software Projects, 5 Hardware Projects, 2 Graphic Design entries, 10 Skills, 3 Education items, and 6 PDF Document records). Safe to run more than once (`ON CONFLICT DO NOTHING`).

---

## 3. Create Your Authorized Admin Account

Public users cannot register themselves as admins. To grant yourself admin access:

1. Go to **Supabase Dashboard → Authentication → Users → Add user**.
2. Create a user with your email and a strong password (check **Auto Confirm User**).
3. Copy the newly created user's **UUID**.
4. Open **SQL Editor** and run:

```sql
INSERT INTO public.admin_users (user_id, email, role)
VALUES ('b9ff4c20-3985-4fc0-b470-984432181da7', 'syedamahamf901@gmail.com', 'super_admin');
```

---

## 4. Storage Buckets

Created automatically by `002_rls_and_storage.sql`:

| Bucket | Visibility | Purpose | Max Size | Allowed Types |
| --- | --- | --- | --- | --- |
| `project-images` | Public read, Admin write | Project thumbnails | 5 MB | PNG, JPG, WebP, GIF |
| `project-gallery` | Public read, Admin write | Multiple project gallery images | 8 MB | PNG, JPG, WebP, GIF |
| `profile` | Public read, Admin write | Profile photograph | 5 MB | PNG, JPG, WebP |
| `documents` | Public read, Admin write | Public CV / reports / project PDFs | 20 MB | PDF |
| `certificates` | Public read, Admin write | Public certificates | 10 MB | PDF, PNG, JPG, WebP |
| `private-documents` | **Private (Admin-only signed URLs)** | Private PDFs / docs | 20 MB | PDF, PNG, JPG, WebP |

> When you uncheck **Public** on a document in the Admin Dashboard, newly uploaded files are placed inside `private-documents` and can only be previewed via short-lived signed URLs by an authenticated admin.

---

## 5. Configure Environment Variables

Copy [`.env.example`](.env.example) to `.env` and fill in your values (keep `.env` out of Git):

```env
FLASK_SECRET_KEY=replace-with-a-long-random-secret-key
MY_EMAIL=your-email@gmail.com
APP_PASSWORD=your-gmail-app-password
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

---

## 6. Run Locally

```powershell
.\env\Scripts\Activate.ps1
python app.py
```

- **Public Portfolio:** http://127.0.0.1:5000
- **Admin Login:** http://127.0.0.1:5000/admin/login
- **Admin Dashboard:** http://127.0.0.1:5000/admin

---

## 7. Admin Dashboard Capabilities

- **Overview:** Live counts of published/draft projects, public/private documents, skills, education, experience, and achievements + quick-add buttons.
- **Projects:** Add/edit/delete, upload thumbnail & multiple gallery images, technologies tags, categories (`highlighted`, `software`, `hardware`, `graphic_design`, `other`), GitHub/Live Demo/Demo Video/Demo Pictures/PDF URLs, Featured toggle, Published/Draft toggle, display order.
- **PDFs & Documents:** Upload PDFs directly to Supabase Storage **or** paste an external Google Drive sharing link, replace files, delete documents, categorize, set Public/Private, and preview private files via signed URLs.
- **Skills:** Add/edit/delete skills, categories, icons, proficiency slider (`0–100%`), order, visibility.
- **Education:** Manage institutions, degrees, start/end dates, CGPA/grades, and descriptions.
- **Experience:** Manage internships, work experience, positions, and volunteer roles.
- **Achievements:** Manage certifications, awards, and achievements with credential/certificate links.
- **Profile & Social Links:** Edit name, headline, intro, portrait photo upload, email, university, CV button & link, contact copy, and dynamic social links.

---

## 8. Deploy to Vercel

1. Push your code (making sure `.env` is ignored by `.gitignore`).
2. In your Vercel project → **Settings → Environment Variables**, add:
   - `FLASK_SECRET_KEY`
   - `MY_EMAIL`
   - `APP_PASSWORD`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
3. Deploy! Existing `vercel.json` routes all requests (including `/admin` and `/admin/api/*`) through `app.py`.

## File Structure

- `app.py` — main Flask app, public routes, contact SMTP handler, registers `admin_bp`
- `supabase_client.py` — lightweight stdlib Supabase Auth / REST / Storage client (no `service_role` key)
- `admin_routes.py` — protected `/admin` login, logout, dashboard, CRUD API, upload validation, CSRF
- `templates/admin/login.html` — Aurora-themed admin login page
- `templates/admin/dashboard.html` — full graphical Admin Dashboard
- `static/admin.css` & `static/admin.js` — Admin UI styling and client controller
- `static/supabase-portfolio.js` — official `@supabase/supabase-js@2` dynamic public portfolio loader
- `supabase/migrations/001_schema.sql` — database schema
- `supabase/migrations/002_rls_and_storage.sql` — RLS policies & storage buckets
- `supabase/migrations/003_seed_existing_portfolio.sql` — initial migration of existing hardcoded content
