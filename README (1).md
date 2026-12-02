# Lisan handover — run these two scripts locally

Both scripts run against the **live site** (`https://lisan-238bb.web.app`).
They have to run on your machine, not in the Claude sandbox, because that
sandbox can't reach the Firebase Hosting domain.

## 0. Setup (once)

```bash
mkdir lisan-handover && cd lisan-handover
# copy shots.mjs and admin-tool.mjs into this folder
npm init -y
npm i -D playwright
npx playwright install chromium
```

Node 18 or newer is required.

## 1. Screenshots — do this BEFORE any cleanup

The screenshots need the current fake users and their data. Once the database
is purged the admin screens will be empty and useless for the document.

```bash
node shots.mjs
```

It logs in as student / teacher / admin, forces the Hebrew UI, and writes about
30 PNGs into `./shots/`. Every failure is printed at the end — some are
expected (a modal with no rows to click, a page with no data).

If `anas@gmail.com` is not the admin account, run:

```bash
LISAN_ADMIN=admin2@gmail.com node shots.mjs
```

Then zip `shots/` and upload it back to the chat.

## 2. Cleanup — only after the screenshots are uploaded and approved

Run in this exact order and read the output at each step.

```bash
# a. see who exists and which account is really an admin
node admin-tool.mjs list

# b. create the nonprofit's permanent admin
node admin-tool.mjs create-admin

# c. prove it works BEFORE deleting anything
node admin-tool.mjs verify-new-admin

# d. dry run — prints exactly what would be deleted, deletes nothing
node admin-tool.mjs purge

# e. apply
node admin-tool.mjs purge --yes
```

If the current admin is not `anas@gmail.com`:

```bash
CURRENT_ADMIN_EMAIL=admin2@gmail.com node admin-tool.mjs list
```

### What purge touches

Only the `users` collection and the matching Firebase Authentication
identities, through the app's own `DELETE /api/admin/users/:id` endpoint.

**Not touched:** `words`, `transcripts`, `activities`, `rubrics`, the game
content under `content/`, Firestore rules and indexes. The curriculum survives
the purge intact.

Orphaned rows (old chat sessions, progress records belonging to deleted
students) stay in the database and are harmless — no screen reads them once
their owner is gone.
