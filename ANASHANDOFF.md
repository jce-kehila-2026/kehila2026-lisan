# Lisan → ליסאן handover: state of play, and what's left

**From:** Abdullah · **To:** Anas
**Branch:** `docs/handover-lissan` (pushed, not merged)

Everything below is already done and pushed unless it says otherwise. Start by
reading the PDF — it's the deliverable.

---

## 1. What to look at first

```bash
git fetch origin
git checkout docs/handover-lissan
```

| File | What it is |
|---|---|
| `docs/handover/Lisan-Handover-He.pdf` | **The deliverable.** 12 pages, Hebrew, screenshots. Read this first. |
| `docs/handover/Lisan-Handover-He.md` | Source of the PDF |
| `docs/handover/images/` | 16 annotated screenshots |
| `docs/wiki/` | Publish-ready wiki pages (`Home.md`, `Handover-Guide.md`, `images/`) |
| `purge-user-data.mjs` | Database cleanup script (committed) |

The document covers the assignment's six required sections. It is deliberately
short and screenshot-heavy — the lecturer's complaint was that other teams
submitted documents that read like books.

---

## 2. Current state of the live system

**Site:** https://lisan-238bb.web.app

**Accounts — exactly two:**

| Email | Role | Note |
|---|---|---|
| `app@lissan.org` | admin | The nonprofit's handover account. First and only admin. |
| `demo@lissan.org` | student | Created through the UI to prove the admin account works and to give the students-list screenshot something to show. Delete whenever. |

Passwords are **not in this file or in the repo** — Abdullah will send them to
you directly. They are also deliberately absent from the document, the PDF and
the wiki; section 4.1 says the password is handed over in person.

**Database — cleaned.** All 11 original accounts deleted (Auth identity +
Firestore profile), plus one orphan Auth identity (`anas@gmail.com`) that
existed in Firebase Auth with no Firestore profile — which is also why it could
never log in.

Learner data wiped, ~2,449 documents total across two passes:

```
chatSessions 157 · tokenUsage 294 · notifications 49 · sharedChats 15 (+29 messages)
chatReviews 7 · gameProgress 6 · studentAttempts 4
chatConversations 5 (+9 messages) · vocabProgress 1,873 · test 1
```

Curriculum untouched and verified: `words` 5 · `transcripts` 134 ·
`activities` 1 (+`turns` 1) · `rubrics` 1.

**Smoke-tested after the wipe:** admin login, student login, word games load,
chatbot replies in Hebrew, quiz progress saves. All pass.

### The one thing worth knowing about the cleanup

The first cleanup pass was built from a delete-list derived by grepping the code
for `collection('...')`. It missed 1,888 documents, because:

- `vocabProgress` is written via a constant (`VOCAB_PROGRESS_COLLECTION` in
  `vocabController.js`), not a string literal — invisible to grep
- `chatConversations` is a dead schema that appears nowhere in the code at all

The script was rewritten to enumerate live collections with
`db.listCollections()` and delete everything *not* on a keep-list. If you ever
clean this database again, use that script — a delete-list can only remove what
someone remembered to write down.

---

## 3. What's left

### a. Four document fixes (not yet applied)

1. **Firebase project ownership is not addressed anywhere.** The project sits in
   a team member's Google account on Blaze billing. When that account closes or
   the card expires, Lissan's system stops. Needs a plain-language note in
   section 6 and concrete transfer steps in the technical appendix.
2. **Section 4.2 says there's no password recovery — but there is.** The project
   owner can trigger a reset from the Firebase console, which emails the admin
   address. Add it, with the caveat that it only works if Lissan can actually
   receive mail at `app@lissan.org`.
3. **Remove the admin email from the wiki copy only** (page 3 credentials box).
   Fine in the PDF handed to Lissan; on a public wiki it names the exact account
   to attack on a live system.
4. **Blur "Layan"** in the edit-student and delete-confirmation screenshots
   (pages 5–6). Minor.

Then regenerate the PDF and wiki so all three artifacts stay in sync.

### b. Publish the wiki — this is the graded requirement

The wiki is a separate git repo:

```bash
git clone https://github.com/jce-kehila-2026/kehila2026-lisan.wiki.git /tmp/lisan-wiki
cp -r docs/wiki/* /tmp/lisan-wiki/
cd /tmp/lisan-wiki && git add . && git commit -m "Add client handover guide" && git push
```

Open it afterwards and confirm the images render — that's the thing that
silently breaks.

### c. Merge and submit

Merge `docs/handover-lissan` into `main`, then hand in the three links:
the wiki handover page, the repo, and https://lisan-238bb.web.app.

### d. Before the meeting with ליסאן

- **Check `app@lissan.org` is a mailbox Lissan can actually read.** If not, a
  lost password means a permanently lost system.
- **Rotate the Firebase, Gemini and Azure keys** — `DEPLOY.md` says they were
  shared in chat and are compromised.
- **Transfer the Firebase project** to Lissan, or agree explicitly who pays for
  and owns it.
- Hand the admin password over verbally and have the coordinator change it on
  the spot using section 4.2.

### e. Optional

The assignment allows a video walkthrough linked from the wiki. Five minutes of
the admin flow — login, add a student, change a password — is probably the
highest-value thing left, and the lecturer explicitly invited it.

---

## 4. Things that are NOT committed, on purpose

| File | Why |
|---|---|
| `admintool.mjs` | Contains the handover password in plaintext |
| `shots.mjs` | Contains the old shared password `123456m` |
| `backup-pre-wipe-*.json` | Real learner chat transcripts. Gitignored; delete it once you're satisfied nothing was lost. |

The repo is **public**. Every commit on the branch was scanned for the
credentials before pushing. Keep it that way — if you want those scripts
versioned, move the values to environment variables first.

---

## 5. Two known quirks, both documented, neither a bug to fix now

- **Access code `0000`** gates the ניהול מורות card on the dashboard. It's
  hardcoded in `Dashboard.jsx` and is not real security — the מורות tab in the
  top nav reaches the same screen with no prompt. Both facts are in the FAQ and
  the appendix.
- **`teacher` and `admin` have identical permissions.** Both are allowed by
  `requireRole('admin','teacher')` on every `/api/admin/*` route, and there's no
  role-based branching in the UI. The document states this plainly rather than
  pretending there's a hierarchy.
