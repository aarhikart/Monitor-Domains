# Sitevo — Domain & Website Uptime Monitoring

**Sitevo** is a mobile-first, installable PWA built with **Next.js (App Router)** and **MongoDB Atlas** to monitor domain expiration dates, send 3-day renewal reminders, and continuously check website uptime with outage and recovery alerts.

## Key Features

- **Authentication & Security**:
  - Registration with name, phone number, email, and password (`bcryptjs` hashing).
  - Login using email **or** phone number, plus "Remember me" HTTP-only JWT sessions.
  - Forgot password & reset via 6-digit email OTP or verification link.
  - Profile management, password change, rate limiting, and user-isolated records.
- **Domain Management**:
  - Automatic expiration detection via **RDAP** (IANA bootstrap + `rdap.org`) and **WHOIS** fallback.
  - Clear manual entry fallback when a registrar/TLD does not publish automatic expiration data.
  - Search, status filters (`Active`, `Expiring Soon`, `Expired`, `Manual Date`), custom labels, notes, and historical lookup records.
- **3-Day Domain Expiration Alerts**:
  - Sends an alert **exactly 3 days before** each domain's expiration date across In-App, Email (SMTP), and Web Push (where supported).
  - Deduplicated per domain and expiration date, and automatically resets if the expiration date is updated.
- **Website Uptime Monitoring & Outage Alerts**:
  - Configurable monitoring intervals (default: 5 minutes) and slow-response threshold.
  - SSRF protection blocking localhost, private IPv4/IPv6 ranges, link-local metadata endpoints, and unsafe redirects.
  - Two-stage retry/confirmation mechanism to avoid false downtime alerts from transient network glitches.
  - Outage tracking (start time, end time, duration) with single-alert deduplication and recovery notifications.
- **Installable PWA**:
  - Web App Manifest, Service Worker (`public/sw.js`) with offline page and Web Push handlers, custom PNG icons, and platform-aware install instructions for Android, iPhone (Safari Add to Home Screen), and Desktop.

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

```env
MONGODB_URI=your-mongodb-atlas-uri
MONGODB_DB_NAME=sitevo
JWT_SECRET=a-strong-random-secret-at-least-32-chars
CRON_SECRET=a-strong-random-cron-secret
NEXT_PUBLIC_APP_URL=https://your-domain.com

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@example.com
SMTP_PASS=your-app-password
SMTP_FROM="Sitevo Alerts <alerts@example.com>"

NEXT_PUBLIC_VAPID_PUBLIC_KEY=your-vapid-public-key
VAPID_PRIVATE_KEY=your-vapid-private-key
VAPID_SUBJECT=mailto:alerts@example.com

ENABLE_INTERNAL_SCHEDULER=true
```

Generate VAPID keys anytime with:

```bash
npx web-push generate-vapid-keys
```

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Background Monitoring Architecture

Sitevo continues monitoring websites and sending domain reminders even when no browser is open:

1. **Persistent Node.js Server (`npm run start` / Docker / VPS)**:
   - `src/instrumentation.ts` starts an in-process server scheduler protected by MongoDB distributed locks (`SchedulerLock` collection) when `ENABLE_INTERNAL_SCHEDULER=true`.
2. **Serverless Hosting (Vercel)**:
   - Set `ENABLE_INTERNAL_SCHEDULER=false` in Vercel environment variables.
   - `vercel.json` includes daily cron jobs (`/api/cron/uptime` at `0 0 * * *` and `/api/cron/domains` at `0 1 * * *`), which is compatible with the **Vercel Hobby** plan (Hobby limits cron jobs to once per day).
   - Set `CRON_SECRET` in Vercel so requests to `/api/cron/*` are authenticated via `Authorization: Bearer <CRON_SECRET>`.
   - **For 1–5 minute uptime checks on Vercel Hobby**: either upgrade to Vercel Pro (and change `/api/cron/uptime` schedule to `*/5 * * * *`) or configure a free external cron service (e.g. `cron-job.org`, Upstash QStash, or GitHub Actions) to call `GET https://your-app.vercel.app/api/cron/uptime` every 1–5 minutes with header `Authorization: Bearer <CRON_SECRET>`.

## Production Build

```bash
npm run build
npm run start
```
