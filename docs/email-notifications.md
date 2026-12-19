# Email notifications and admin users

## Environment

Set these in Vercel (server-only). Do not prefix secrets with `NEXT_PUBLIC_`.

| Variable | Example |
| --- | --- |
| `RESEND_API_KEY` | Resend API key |
| `EMAIL_FROM` | `OpenSourceApp <no-reply@opensourceapp.org>` |
| `SUPPORT_EMAIL` | `support@opensourceapp.org` |
| `APP_URL` | `https://opensourceapp.org` |
| `CRON_SECRET` | Long random string |

`no-reply@opensourceapp.org` is only the From address. Support links and Reply-To use `SUPPORT_EMAIL`. Email links use `APP_URL`.

## Resend domain verification

1. Add `opensourceapp.org` in the Resend dashboard.
2. Create the DNS records Resend shows (SPF, DKIM, and any required MX/return-path records).
3. Wait until Resend marks the domain verified.
4. Send a test message from the verified domain before treating mail as operational.

## Deploy

```bash
npm run db:migrate:deploy
```

Vercel Cron calls `GET /api/cron/email-outbox` once a day (`0 3 * * *`) so the schedule stays valid on Hobby. On Pro, you can change it to `*/5 * * * *`. The route requires:

```http
Authorization: Bearer $CRON_SECRET
```

Failed or interrupted sends stay in `EmailOutbox` and are retried by that job. A successful submit, approve, or reject is never rolled back because email failed.

## Admin routes

- `/admin/users` and `/admin/users/[id]` — ADMIN only
- `/admin/submissions/[id]` — moderator application request detail, including internal notes
