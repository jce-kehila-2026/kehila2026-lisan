# Brief for Claude Code — Lisan handover document for עמותת ליסאן

You are working in the `kehila2026-lisan` repository. Produce the final
client-handover documentation package for the nonprofit **ליסאן (Lissan)**.

Read this whole brief before starting. Do not skip the constraints section —
it is the part that decides the grade.

---

## 0. Context you need

This is a university capstone ("הנדסת תוכנה בשירות הקהילה"). The course is
over; the product is being handed to the nonprofit that will operate it after
the student team leaves. The final assignment is a handover document.

The lecturer's explicit feedback on other teams' submissions:

> "המסמך חייב להיות קריא ושברור למישהו שלא ממחשבים. ראיתי כמה עבודות שנראות
> כמו ספרים — זה לא טוב, לא קריא ולא ברור. תוסיפו תמונות מסך ושיהיה ברור איפה
> לוחצים ומה עושים. תזכרו — זה מה שישאר לעמותה אחרי שתלכו."

Translation of intent: **short, visual, non-technical**. A long thorough
document scores *worse* than a short one with screenshots.

Required deliverables (from the assignment):

1. A summary + installation document for the client, added to the GitHub Wiki.
2. A link to the wiki/code.
3. An external link to the live application as it will be handed over.

Optional bonus: a video walkthrough, linked from the wiki.

---

## 1. Facts already verified — do not re-derive these

Live site: **https://lisan-238bb.web.app**

**Roles:** `student`, `teacher`, `admin` (Firestore `users.role`).

**Login:** one form at `/login` for everyone (`/teacher/login` is a second
skin of the same API). Input IDs are `#student-email` / `#student-password`.
`POST /api/auth/login` verifies the password against Firebase Authentication,
then loads the profile from the Firestore `users` collection keyed by the Auth
uid. Both must exist or login fails.

**Landing:** `getLandingPathForRole` sends `teacher` → `/admin/dashboard`,
everyone else → `/home`. Admins land on `/home` and navigate to `/admin/*`
manually — mention this in the doc as a navigation note, do not "fix" it.

**Routes:**

| Area | Routes |
|---|---|
| Student | `/home` `/games` `/chatbot` `/scenario/:id` `/shared-chat` `/profile` `/more` `/links` |
| Teacher | `/admin/dashboard` `/teacher/reviews` `/teacher/notifications` `/teacher/{stories,games,links,dialog}/upload` |
| Admin | `/admin/dashboard` `/admin/students` `/admin/conversations` `/admin/words` `/admin/progress` `/admin/analytics` `/admin/notifications` |

`/admin/*` is guarded by `ProtectedRoute role={['admin','teacher']}` — teachers
and admins see the same admin screens.

**UI language:** i18n defaults to Arabic (`ar`); the toggle writes
`localStorage['lisan-language']`. Hebrew strings live in
`frontend/src/i18n/he.json` and use **feminine forms** (תלמידה, מורה, מנהלת)
because Lissan's learners are women. The document must use feminine forms too.

**Admin API** (`backend/src/routes/admin.js`, all `requireRole('admin','teacher')`):

- `GET /api/admin/users` — list
- `POST /api/admin/users` — create; body `{email, password, name, role, level?}`;
  creates the Firebase Auth identity **and** the Firestore profile
- `PUT /api/admin/users/:id` — update (including `role`)
- `DELETE /api/admin/users/:id` — deletes Auth identity **and** Firestore doc

**Firestore collections:** `users`, `chatSessions`, `messages`, `turns`,
`notifications`, `studentAttempts`, `sharedChats`, `pendingWords`,
`audioRecordings`, `chatReviews`, `transcripts`, `gameProgress`, `words`,
`tokenUsage`, `activities`, `rubrics`.
Curriculum content lives in `words` / `transcripts` / `activities` / `rubrics`
and the repo's `content/` folder — **deleting users does not touch any of it.**

**Architecture** (one sentence for the doc, no more): React frontend →
Express gateway (auth + Firestore) → FastAPI AI service (LLM chain
Gemini→Anthropic→OpenAI, RAG over A1/A2 transcripts, guardrails, Whisper STT,
optional Azure pronunciation).

---

## 2. Task A — capture the screenshots

Use the `shots.mjs` script in this folder (Playwright, already written and
syntax-checked). Setup:

```bash
npm i -D playwright && npx playwright install chromium
node shots.mjs
```

It logs in as student / teacher / admin, forces the Hebrew UI, and writes ~30
PNGs to `./shots/`.

**Do this before any database cleanup** — the admin screens need real rows to
look meaningful.

Accounts: all current accounts use password `123456m`. If `anas@gmail.com`
turns out not to be the admin, rerun with `LISAN_ADMIN=admin2@gmail.com`.

After the run, **look at every PNG**. Delete or re-take any that are blank,
mid-loading, or show a spinner. Crop out anything containing a real person's
email if it looks sensitive. Quality over quantity — 15 good screenshots beat
30 mediocre ones.

---

## 3. Task B — write the document

**File:** `docs/handover/Lisan-Handover-He.md` (Hebrew, RTL).
**Images:** `docs/handover/images/` (copy the chosen shots there).

### Hard constraints

- **Maximum 10 pages** when rendered. If a section runs long, cut it.
- **Every procedure is a numbered list where each step is one short line**,
  followed by the screenshot for that step. Never two paragraphs in a row.
- **No technical jargon in the body.** No React, Express, FastAPI, Firestore,
  JWT, RAG, or endpoint paths anywhere in sections 1–6. If something technical
  is unavoidable, it goes in a short appendix at the end labeled
  "נספח טכני — למפתחים בלבד".
- **Feminine Hebrew forms** throughout (המנהלת לוחצת, התלמידה נכנסת).
- Screenshots get a red arrow or box marking the exact button to click —
  use an image annotation step, do not just paste raw screenshots.
- Write for a nonprofit coordinator who has never seen a terminal.

### Structure — follow the assignment's numbering exactly

**1. הקדמה**
- מטרה: 1–2 sentences only. What Lisan is and what it does.
- קהל היעד: the learners, the teachers, the nonprofit's coordinator.

**2. דרישות מערכת**
Only what is actually special. Keep to a short table:
- Any modern browser (Chrome / Edge / Safari), no installation
- Internet connection
- Microphone permission required for voice practice
- Interface languages: Hebrew and Arabic
- Works on phone and computer

**3. הוראות התקנה**
- There is nothing to install. The link: https://lisan-238bb.web.app
- How to add it to a phone home screen (2–3 steps + screenshot).
- Who hands out accounts (the admin — no self-registration).

**4. הוראות למשתמש** — this is the heart of the document, give it the most space

- **4.1 מנהלת המערכת** (highest priority — this is who maintains the system):
  logging in; where the admin screens are; adding a new student
  (`/admin/students` → הוספת תלמידה); editing a student; suspending vs
  deleting; assigning a student to a teacher; approving new words
  (`/admin/words`); viewing progress (`/admin/progress`); reviewing
  conversations (`/admin/conversations`). One screenshot per action.
- **4.2 ניהול הרשאות**: the three account types and what each can do — a
  simple 3-row table. Then: how to change someone's permission level, and the
  explicit note that an **admin account can only be created by another admin**,
  so at least one admin password must never be lost.
- **4.3 מורה**: dashboard, reviewing student conversations, uploading content.
- **4.4 תלמידה**: login, home, word games, chat with the AI tutor, voice
  practice, scenarios. Brief — the learner journey is self-explanatory and the
  nonprofit does not maintain it.

**5. שאלות נפוצות ופתרון בעיות**
Question + answer, 6–8 items max, only real problems. Draw from
`docs/known-limitations.md`. Candidates:
- A student cannot log in → check the account exists and is not suspended
- The chatbot answers slowly or apologizes instead of answering → free-tier
  quota; wait and retry
- The chatbot refuses a question as "out of level" → it is deliberately locked
  to beginner vocabulary
- Voice recording does nothing → microphone permission was denied in the browser
- Pronunciation feedback missing → requires a paid Azure key
- A student's progress does not appear → she has not finished a level's quiz

**6. תמיכה**
- אנס עכארי — `Anasakkari04@gmail.com` — `+972 52-595-7712`
- The team, and where the code and wiki live.

**Appendix (technical, clearly separated):** repo link, the three services in
three lines, where secrets are configured, pointer to `DEPLOY.md`. Half a page.

---

## 4. Task C — build the outputs

1. **PDF** — `docs/handover/Lisan-Handover-He.pdf`, RTL, embedded screenshots,
   a cover page with the Lisan logo and the nonprofit's name. Use a Hebrew
   font that actually renders (Noto Sans Hebrew / David). Verify the PDF opens
   and the Hebrew is not reversed or boxed — open it and check.
2. **Wiki pages** — markdown files ready to paste into the GitHub Wiki, with
   images referenced by relative path. Add a wiki `Home.md` entry linking to
   the handover page. `docs/wiki_templates/` already has the existing wiki
   pages — match their style.
3. Commit on a branch named `docs/handover-lissan`, do not push to `main`
   without asking.

---

## 5. Task D — database cleanup (ONLY after the document is approved)

Use `admin-tool.mjs` in this folder. Run in this order, reading each output:

```bash
node admin-tool.mjs list             # who exists, which account is really admin
node admin-tool.mjs create-admin     # creates app@lissan.org / L1ss@nApp2026 as admin
node admin-tool.mjs verify-new-admin # prove it logs in BEFORE deleting anything
node admin-tool.mjs purge            # dry run — deletes nothing
node admin-tool.mjs purge --yes      # apply
```

It only calls `/api/admin/users`. It never touches curriculum collections.

**Stop and ask the human before running `purge --yes`.**

After the purge: take one fresh screenshot of the clean `/admin/students`
screen, and update section 4.1 of the document with the real handover
credentials.

---

## 6. Definition of done

- [ ] Every screenshot in the document is legible and annotated
- [ ] Rendered PDF is ≤ 10 pages
- [ ] No jargon outside the appendix
- [ ] Someone non-technical could add a new student using only section 4.1
- [ ] Hebrew renders correctly in the PDF (opened and visually verified)
- [ ] Wiki markdown renders on GitHub with working image paths
- [ ] The live link and the support contact appear in the document

Report back with: the list of screenshots captured, the page count, and
anything in this brief you could not do.
