# FadeIn

Find a barbershop, pick a time, and get on with your day.

**Live demo:** https://fade-in-dacrabs-projects.vercel.app

FadeIn is a booking site for barbershops. Customers can search by name or city, browse shops on a map, and book a service in a few steps. Shop owners get their own dashboard for the day-to-day admin.

## What you can do

- Search for a shop by name or city, then switch between list and map views
- Book step by step: service, barber, date, and an open time slot
- Reschedule an appointment, save favorites, and review a visit once it's done
- Owners can edit the shop profile, opening hours, services, barbers, and bookings
- Barbers get a schedule view and can block days off for themselves or the whole shop
- Use the site in English or Greek

## Getting started

Bun, a Convex account, and Doppler are needed for local development.

```bash
bun install
doppler setup
bunx convex dev
bun dev
```

Then open [localhost:3000](http://localhost:3000). If you'd rather not use Doppler, copy `.env.example` to `.env` and start Vite with `bunx vite dev`.

## Browser tests

The Playwright suite in `e2e/` starts the dev server itself and covers the public flows plus the signed-out guards.

```bash
bunx playwright install chromium
bun run test:e2e
```

## Odds and ends

- Booking times follow each shop's opening hours and blocked days off, and are checked again on the server.
- A paid booking holds its slot during checkout; abandoning checkout releases it.
- Booking, confirmation, and cancellation emails are sent through Resend when configured.
- You'll need your own Clerk, Convex, and Polar credentials for the full app.
- In Clerk, create a JWT template named `convex` (audience `convex`) and set `CLERK_JWT_ISSUER_DOMAIN` to your instance's issuer URL, or Convex calls stay unauthenticated.
- Reviews are only allowed after a completed appointment.

Built with TanStack Start, React, Convex, Clerk, Polar, and Tailwind CSS. MIT licensed.
