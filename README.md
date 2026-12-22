# TaskFlow

A full-stack project and task board: accounts, per-user projects, a drag-and-drop kanban line, and a dashboard of progress.

This workspace runs on TanStack Start (file routes, server functions), Better Auth, and Postgres. That is the deployable equivalent of an App Router app with route handlers, NextAuth-style sessions, and a SQL database. The same skills are on display: validated writes, scoped queries, and a typed UI.

## Run

```bash
npm run dev
```

The app listens on port 8080. No `.env` file is required in this environment.

- Preview uses an embedded Postgres (PGLite) and real sign-in.
- Deploy injects `DATABASE_URL` and auth credentials. Migrations in `migrations/` apply on build.

Email and password are enabled. Google and X require deployment OAuth credentials.

## Deploy to Netlify

The app requires a server-capable host; GitHub Pages can only serve the static
landing-page preview. Netlify builds the full app with its Nitro adapter. Set
these environment variables in the Netlify site before deploying:

- `DATABASE_URL` — a Postgres connection string (for example, from Neon).
- `BETTER_AUTH_URL` — the site's public HTTPS URL.
- `BETTER_AUTH_SECRET` — a long random secret used to sign sessions.
- `VITE_AUTH_ENABLED=true` — enables sign-in in the built client.

Email/password sign-in works without OAuth credentials. To enable Google or X,
configure the per-app `GROK_AUTH_CLIENT_ID` and `GROK_AUTH_CLIENT_SECRET`, then
set `VITE_GROK_OAUTH_ENABLED=true`; do not use the sandbox preview credentials
on a public deployment.

## Schema

`migrations/0002_taskflow.sql`

- `projects` — owned by `user_id` (text, matching auth ids).
- `tasks` — belong to a project, with status (`todo` / `doing` / `done`), priority, due date, and column position. Deleting a project cascades its tasks.
- `activity` — a short log of creates, edits, moves, and deletes.
- `profiles` — display name, role, and bio for the signed-in user.

Every server function uses auth middleware and filters by the verified user id. Clients never send a user id.

## Skills on show

Front end: responsive layout, light and dark themes, motion, accessible controls, empty and loading states, dnd-kit kanban with optimistic reorder.

Back end: relational schema, server functions for CRUD, Zod validation, session auth (email plus Google and X), and authorization scoped to the caller.
