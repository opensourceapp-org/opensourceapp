# OpenSourceApp.org

Modern directory and discovery platform for open-source software.

## Stack

Next.js (App Router), TypeScript, PostgreSQL, Prisma, Tailwind CSS, shadcn/ui, Auth.js, Zod.

## Getting started

1. Copy `.env.example` to `.env` and fill in values.
2. Start PostgreSQL: `docker compose up -d db`
3. Apply schema: see [docs/database-migrations.md](docs/database-migrations.md). Existing DBs: `npx prisma migrate resolve --applied 20251023000000_init` then `npm run db:migrate:deploy`. Fresh DBs: `npm run db:migrate:deploy`. Local prototyping: `npm run db:push`.
4. Seed reference data: `npm run db:seed`
5. Run dev server: `npm run dev`

## Scripts

- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript
- `npm run test` — Vitest unit tests

## Newsletter sign-ups

Footer subscriptions are stored in PostgreSQL (`NewsletterSubscriber`). Newsletter campaigns are not sent from this app.

Submission and moderation emails use Resend. See [docs/email-notifications.md](docs/email-notifications.md) for environment variables, domain verification, the outbox cron, and the production migrate command. Email is not operational until the sending domain is verified and a real send succeeds.

Architecture overview for the MVP lives in the project docs (`mvp-architecture.md`).
