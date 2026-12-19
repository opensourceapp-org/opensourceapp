# Admin user management

Admins can review registered users at **`/admin/users`**.

## Access

- Requires **ADMIN**. Moderators keep the submission queue at `/admin`.
- Server actions in `src/server/actions/admin-users.ts` reject non-admins.

## What the pages show

- Summary counts: users, users with an unexpired Auth.js session, submissions, pending, approved, rejected.
- Search by name or email, and filter by session status.
- User detail: profile, registration, submitted apps, and verification history.

Session status **Active** means the user has at least one Auth.js session whose `expires` is in the future. Last activity is a separate timestamp and is not inferred from the session alone.
