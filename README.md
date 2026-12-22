# Nohy v cajku – Pedicure Booking Platform

A full production system for a home-based pedicure business: marketing site, a
no-signup client booking flow, and a mobile-first admin panel for the sole
practitioner – built end to end (schema, business logic, UI, deployment) as a
real, currently-live application, not a demo.

**Live:** [www.pedikurakralovice.cz](https://www.pedikurakralovice.cz)

## What it does

- **Marketing site** – homepage, pricing, contact, SEO (host-aware
  `robots.txt`, sitemap, LocalBusiness structured data).
- **Client booking** – solo and group (2-4 people) bookings with no account
  required, magic-link self-service cancel/reschedule, email confirmation,
  SMS reminder on the day.
- **Gift vouchers** – ordered online, paid by bank transfer (QR payment),
  delivered as a PDF by email once the payment is confirmed.
- **Admin panel** (own subdomain) – calendar, availability rules with
  one-off exceptions, client list, gift vouchers, and push notifications on
  new bookings – built mobile/tablet-first since it runs on a tablet at the
  shop.

## Screenshots

The admin panel lives on its own login-gated subdomain, so here's what it
actually looks like (sample data, tablet width unless noted):

<table>
<tr>
<td width="50%">

**Weekly calendar**
<img src="docs/screenshots/calendar.png" width="100%" alt="Weekly calendar view with bookings" />
</td>
<td width="50%">

**Availability & exceptions**
<img src="docs/screenshots/availability.png" width="100%" alt="Availability exceptions calendar" />
</td>
</tr>
<tr>
<td width="50%">

**Settings – push notifications**
<img src="docs/screenshots/settings.png" width="100%" alt="Settings page with push notification toggle" />
</td>
<td width="50%">

**Day view (mobile)**
<img src="docs/screenshots/calendar-phone.png" width="60%" alt="Day view on a phone-width viewport" />
</td>
</tr>
</table>

## Notable features

- **Group booking with race-condition-safe slots.** Solo or group (2-4
  people) bookings, no account needed. Concurrent attempts at the same slot
  are resolved by a database-level exclusion constraint on overlapping time
  ranges, so two people can't ever double-book the same time.
- **Self-service via magic link.** Clients can cancel or reschedule their
  own booking from a link in their confirmation email – no login, no app.
- **Push notifications.** The practitioner gets notified on her phone/tablet
  (installed as a PWA) for every new booking, cancellation, or reschedule,
  plus a daily schedule summary and low SMS-credit alerts.
- **SMS reminders** sent automatically on the day of the appointment through
  a real SMS gateway, with credit-balance monitoring so reminders never
  silently stop going out.
- **Gift vouchers without a payment gateway.** The bank account owner
  confirms incoming transfers on a separate page (own role, no access to the
  rest of the admin), the practitioner redeems vouchers by scanning their QR
  code in the admin panel.
- **One-way calendar sync** – bookings show up in Apple Calendar via a
  subscribed ICS feed, no manual copying.
- **Admin panel on its own subdomain**, built mobile/tablet-first since it
  runs on a tablet at the shop: calendar, availability rules with one-off
  exceptions, and a client list.
- **SEO-aware marketing site** with host-based `robots.txt`/sitemap and
  local-business structured data.

## Stack

Next.js 16 (App Router) · TypeScript · PostgreSQL + Prisma · Auth.js
(credentials + argon2, DB-revalidated JWT sessions) · Tailwind + shadcn/ui ·
Resend + react-email · Web Push (`web-push`) · Vercel (hosting + Cron) ·
Neon (branch-per-environment: dev/test/production) · Vitest (DB integration
tests against an isolated branch)

## Status

Fully built, deployed and in use. Online booking has been live since October
2026, gift vouchers since December 2026. Each can be switched off with a
single flag (`lib/booking-enabled.ts`, `lib/vouchers-enabled.ts`) that hides
the ordering pages and every link leading to them.
