# Private sync backend · Supabase

This repository is a static GitHub Pages app. Its public JSON catalogue is not a suitable store for personal records. This integration uses Supabase Auth + PostgreSQL with row-level security.

## Security model

- Public catalogue files (data/promotions.json, data/sources.json, data/scan-results.json) remain public, read-only discovery data.
- Personal Idealista selection, price history, preferences, private promotion notes and review history belong in the authenticated user's private payload.
- The browser may contain the Supabase project URL and publishable/anon key. These are identifiers, not secrets; RLS is the security boundary.
- Never put a Supabase service-role key, database password, GitHub token or other privileged secret in HTML, JavaScript, the Chrome extension, or GitHub Pages.
- Only authenticated users can read their own state. Client writes are disabled at table level and must use the revision-checked RPC.
- Every successful save creates an immutable revision snapshot. Concurrent edits are rejected rather than silently overwriting one another.

## Database migration

Apply supabase/migrations/202612170001_private_tracker_state.sql to the Supabase project. It creates:
- vivienda_tracker_state: latest private state, one row per authenticated user.
- vivienda_tracker_revisions: append-only snapshots for recovery/audit.
- save_vivienda_tracker_state(expected_revision, payload): atomic optimistic-concurrency save.

The RPC rejects unauthenticated requests, invalid payloads, payloads over 2 MB, and stale revisions.

## Authentication and client integration

The intended sign-in is Supabase Auth email OTP / magic link, restricted to the owner's email address in the Supabase Auth configuration. Redirect URLs must include the deployed dashboard origin and the local development origin actually used.

The client integration is deliberately not enabled yet. It must not be switched on until a real Supabase project has been provisioned, the migration applied, the Auth redirect allow-list configured, and the owner has signed in successfully. At that point add only:
- Supabase project URL
- Supabase publishable/anon key
- a client-side authenticated session flow

No service-role key is needed in the browser.

## Data migration and conflict handling

1. Read and validate the existing browser-local state and preferences.
2. On first authenticated sync, offer to upload the current local state only if the remote account has no state.
3. If both local and remote state exist, do not overwrite either. Show a three-way conflict/recovery choice and retain an exportable local backup.
4. Save with the last observed remote revision. On a revision conflict, fetch the current remote state and require a merge/review; never retry the stale payload blindly.
5. Keep a last-known local cache for offline reading, but mark it as unsynced until the server confirms the revision.
6. Synchronize the Chrome Idealista import through the same save pipeline so it updates the same account state.

## Current status

Backend schema and security policies are scaffolded. No Supabase project has been provisioned or connected to this repository yet, so cross-device sync is not active. The app continues to use its existing local storage without destructive migration.
