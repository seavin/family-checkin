# Family Check-in MVP

A deployable V1 for family daily task check-ins with approval workflow, points, badges, and perfect-day streaks.

## Stack

- Next.js 16 App Router
- TypeScript
- PostgreSQL
- Prisma
- NextAuth with Google OAuth
- Vercel deployment target

## MVP Features

- Profile-based daily task assignments for adults and children
- RRULE-backed recurring schedules
- Child check-in submission with minutes and reflection
- Parent or authorized editor review flow
- Approved-only scoring, badges, and streak calculations
- Seed data for Leona, Leon, Iris, and Ilan

## Repository Structure

```text
.
├── app
│   ├── api
│   │   ├── auth/[...nextauth]/route.ts
│   │   ├── checkins/route.ts
│   │   ├── review/[checkinId]/route.ts
│   │   └── today/route.ts
│   ├── kid/today
│   │   ├── page.tsx
│   │   └── today-client.tsx
│   ├── parent/review
│   │   ├── page.tsx
│   │   └── review-client.tsx
│   ├── sign-in/page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components
│   ├── google-sign-in-button.tsx
│   └── sign-out-button.tsx
├── lib
│   ├── auth.ts
│   ├── authz.ts
│   ├── badges.ts
│   ├── constants.ts
│   ├── date.ts
│   ├── prisma.ts
│   └── tasks.ts
├── prisma
│   ├── schema.prisma
│   └── seed.ts
├── types
│   └── next-auth.d.ts
└── .env.example
```

## Core API

- `GET /api/today?date=YYYY-MM-DD&profileId=...`
  - Generates missing task instances for the requested date from assignments + RRULE rules
  - CHILD users default to their own profile
  - OWNER and ADMIN can inspect any profile
- `POST /api/checkins`
  - Body: `{ taskInstanceId, minutes, reflection }`
  - Upserts a check-in as `SUBMITTED` and sets the task instance to `SUBMITTED`
- `POST /api/review/[checkinId]`
  - Body: `{ action: "APPROVE" | "REJECT", reviewNote? }`
  - Approval grants base task points and runs badge evaluation

## Prisma Models

The schema includes:

- `User`, `Account`, `Session`, `VerificationToken` for auth
- `Profile` for the generic check-in subject abstraction
- `TaskTemplate`, `Assignment`, `TaskInstance`, `Checkin`
- `PointEvent`, `Badge`, `ProfileBadge`

See `prisma/schema.prisma` for the full runnable schema.

## Seed Data

`prisma/seed.ts` seeds:

- Users and profiles for Leona, Leon, Iris, Ilan
- Badges: `PERFECT_DAY`, `STREAK_7`, `PIANO_10`
- Daily Piano and Reading templates for Iris and Ilan
- Assignments starting on `2026-01-01`

The seeded user emails come from environment variables, so your Google login emails must match:

- `LEONA_EMAIL`
- `LEON_EMAIL`
- `IRIS_EMAIL`
- `ILAN_EMAIL`

## Environment Variables

Required:

- `DATABASE_URL`: Postgres connection string
- `NEXTAUTH_URL`: local or production base URL
- `NEXTAUTH_SECRET`: random secret for session encryption
- `GOOGLE_CLIENT_ID`: Google OAuth client ID
- `GOOGLE_CLIENT_SECRET`: Google OAuth client secret
- `LEONA_EMAIL`: seeded OWNER login email
- `LEON_EMAIL`: seeded ADMIN login email
- `IRIS_EMAIL`: seeded CHILD login email
- `ILAN_EMAIL`: seeded CHILD login email

Recommended:

- `APP_TIMEZONE`: local family timezone for due-date defaults, for example `America/Los_Angeles`

Optional editor authorization:

- `PIANO_REVIEWER_EMAILS`
- `READING_REVIEWER_EMAILS`
- `EXERCISE_REVIEWER_EMAILS`
- `CHORE_REVIEWER_EMAILS`

Use `.env.example` as the template.

## Local Run

1. Install dependencies.

```bash
npm install
```

2. Create `.env.local` from `.env.example` and fill in the values.

3. Push the schema to your Postgres database.

```bash
npm run db:push
```

4. Seed the initial family data.

```bash
npm run db:seed
```

5. Start the app.

```bash
npm run dev
```

6. Visit `http://localhost:3000` and sign in with one of the seeded Google accounts.

## Vercel Deployment Steps

1. Create a Postgres database on Neon or Supabase and copy `DATABASE_URL`.
2. Create a Google OAuth client in Google Cloud Console.
3. Add these authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://your-vercel-domain.vercel.app/api/auth/callback/google`
4. Push this repo to GitHub.
5. Import the repo into Vercel.
6. Add all environment variables from `.env.example` in Vercel Project Settings.
7. Set `NEXTAUTH_URL` to your production URL.
8. Trigger a deploy.
9. After the first deploy, open a terminal connected to the production database and run:

```bash
npx prisma db push
npx prisma db seed
```

10. Sign in with one of the seeded Google emails and verify the flow:
    - child opens `/kid/today`
    - submits a check-in
    - parent opens `/parent/review`
    - approves it
    - child page reflects approved state, points, and badge progress

## Badge Rules Implemented

- `PERFECT_DAY`: every required task on that date is `APPROVED`
- `STREAK_7`: the last 7 dates each have `PERFECT_DAY`
- `PIANO_10`: at least 10 approved `piano` task instances

All points, badges, and streak logic only count `APPROVED` task instances.

## Authorization Rules Implemented

- `canViewProfile(user, profileId)`
- `canSubmitCheckin(user, profileId, taskInstanceId)`
- `canReviewCheckin(user, profileId, categoryKey)`

Rules:

- OWNER and ADMIN can do everything
- CHILD can only submit for their own profile and cannot review
- EDITOR can review only categories whose email allowlist contains their account

## Validation

These commands pass in the current workspace:

```bash
npx tsc --noEmit
npm run lint
npm run build
```
