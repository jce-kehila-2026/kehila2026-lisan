/**
 * Lisan — handover screenshot capture
 * ------------------------------------
 * Logs into the live site as student / teacher / admin and saves a clean
 * screenshot of every screen that goes into the nonprofit handover document.
 *
 * Run:
 *   npm i -D playwright && npx playwright install chromium
 *   node shots.mjs
 *
 * Output: ./shots/*.png
 */

import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.LISAN_BASE || 'https://lisan-238bb.web.app';
const PASS = process.env.LISAN_PASS || '123456m';
const OUT = 'shots';

const ACCOUNTS = {
  student: { email: process.env.LISAN_STUDENT || 'student1@gmail.com', password: PASS },
  teacher: { email: process.env.LISAN_TEACHER || 'teacher1@gmail.com', password: PASS },
  admin: { email: process.env.LISAN_ADMIN || 'anas@gmail.com', password: PASS },
};

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 414, height: 896 };

/** name, path, viewport, optional action(page) run before the shot */
const PLAN = [
  // ---------- public ----------
  { role: null, name: '01-login-student', path: '/login', viewport: DESKTOP },
  { role: null, name: '02-login-student-mobile', path: '/login', viewport: MOBILE },
  { role: null, name: '03-login-teacher', path: '/teacher/login', viewport: DESKTOP },

  // ---------- student ----------
  { role: 'student', name: '10-student-home', path: '/home', viewport: DESKTOP },
  { role: 'student', name: '11-student-home-mobile', path: '/home', viewport: MOBILE },
  { role: 'student', name: '12-student-games', path: '/games', viewport: DESKTOP },
  { role: 'student', name: '13-student-games-mobile', path: '/games', viewport: MOBILE },
  { role: 'student', name: '14-student-chatbot', path: '/chatbot', viewport: DESKTOP },
  {
    role: 'student',
    name: '15-student-chatbot-conversation',
    path: '/chatbot',
    viewport: DESKTOP,
    wait: 12000,
    action: async (page) => {
      const box = page.locator('textarea, input[type="text"]').last();
      await box.click({ timeout: 8000 });
      await box.fill('שלום, מה שלומך?');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(12000); // wait for the AI reply to render
    },
  },
  { role: 'student', name: '16-student-profile', path: '/profile', viewport: DESKTOP },
  { role: 'student', name: '17-student-more', path: '/more', viewport: DESKTOP },
  { role: 'student', name: '18-student-shared-chat', path: '/shared-chat', viewport: DESKTOP },
  { role: 'student', name: '19-student-links', path: '/links', viewport: DESKTOP },

  // ---------- teacher ----------
  { role: 'teacher', name: '30-teacher-dashboard', path: '/admin/dashboard', viewport: DESKTOP },
  { role: 'teacher', name: '31-teacher-reviews', path: '/teacher/reviews', viewport: DESKTOP },
  { role: 'teacher', name: '32-teacher-notifications', path: '/teacher/notifications', viewport: DESKTOP },
  { role: 'teacher', name: '33-teacher-upload-stories', path: '/teacher/stories/upload', viewport: DESKTOP },
  { role: 'teacher', name: '34-teacher-upload-games', path: '/teacher/games/upload', viewport: DESKTOP },
  { role: 'teacher', name: '35-teacher-upload-links', path: '/teacher/links/upload', viewport: DESKTOP },

  // ---------- admin (the part the nonprofit actually maintains) ----------
  { role: 'admin', name: '50-admin-dashboard', path: '/admin/dashboard', viewport: DESKTOP },
  { role: 'admin', name: '51-admin-students', path: '/admin/students', viewport: DESKTOP },
  {
    role: 'admin',
    name: '52-admin-students-add-modal',
    path: '/admin/students',
    viewport: DESKTOP,
    action: async (page) => {
      await page.getByRole('button', { name: 'הוספת תלמידה' }).first().click({ timeout: 8000 });
      await page.waitForTimeout(1200);
    },
  },
  {
    role: 'admin',
    name: '53-admin-students-edit-modal',
    path: '/admin/students',
    viewport: DESKTOP,
    action: async (page) => {
      await page.getByRole('button', { name: 'עריכת תלמידה' }).first().click({ timeout: 8000 });
      await page.waitForTimeout(1200);
    },
  },
  {
    role: 'admin',
    name: '54-admin-students-delete-modal',
    path: '/admin/students',
    viewport: DESKTOP,
    action: async (page) => {
      await page.getByRole('button', { name: 'מחיקת תלמידה' }).first().click({ timeout: 8000 });
      await page.waitForTimeout(1200);
    },
  },
  { role: 'admin', name: '55-admin-conversations', path: '/admin/conversations', viewport: DESKTOP },
  {
    role: 'admin',
    name: '56-admin-conversation-review',
    path: '/admin/conversations',
    viewport: DESKTOP,
    action: async (page) => {
      await page.getByRole('button', { name: /צפייה \/ בדיקה/ }).first().click({ timeout: 8000 });
      await page.waitForTimeout(2500);
    },
  },
  { role: 'admin', name: '57-admin-words', path: '/admin/words', viewport: DESKTOP },
  { role: 'admin', name: '58-admin-progress', path: '/admin/progress', viewport: DESKTOP },
  { role: 'admin', name: '59-admin-analytics', path: '/admin/analytics', viewport: DESKTOP },
  { role: 'admin', name: '60-admin-notifications', path: '/admin/notifications', viewport: DESKTOP },
];

async function login(context, { email, password }) {
  const page = await context.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.fill('#student-email', email);
  await page.fill('#student-password', password);
  await page.getByRole('button', { name: /כניסה|دخول|login/i }).last().click();
  await page.waitForTimeout(6000);
  const token = await page.evaluate(() => localStorage.getItem('lisan-token'));
  if (!token) throw new Error(`login failed for ${email} — check the password / account`);
  const user = await page.evaluate(() => localStorage.getItem('lisan-user'));
  console.log(`  logged in: ${email} -> ${JSON.parse(user).role}`);
  await page.close();
}

async function run() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const results = [];

  for (const role of [null, 'student', 'teacher', 'admin']) {
    const shots = PLAN.filter((s) => s.role === role);
    if (!shots.length) continue;
    console.log(`\n== ${role ?? 'public'} ==`);

    const context = await browser.newContext({
      viewport: DESKTOP,
      deviceScaleFactor: 2,
      locale: 'he-IL',
      permissions: [],
    });
    // force the Hebrew UI so the screenshots match the Hebrew document
    await context.addInitScript(() => {
      try {
        localStorage.setItem('lisan-language', 'he');
      } catch {}
    });

    try {
      if (role) await login(context, ACCOUNTS[role]);

      for (const shot of shots) {
        const page = await context.newPage();
        try {
          await page.setViewportSize(shot.viewport);
          await page.goto(`${BASE}${shot.path}`, { waitUntil: 'domcontentloaded' });
          await page.waitForTimeout(shot.wait ?? 5000);
          if (shot.action) await shot.action(page);
          await page.screenshot({ path: `${OUT}/${shot.name}.png` });
          console.log(`  OK   ${shot.name}  (${page.url().replace(BASE, '')})`);
          results.push({ shot: shot.name, ok: true });
        } catch (err) {
          // still save whatever is on screen — a partial shot beats none
          try {
            await page.screenshot({ path: `${OUT}/${shot.name}.png` });
          } catch {}
          console.log(`  WARN ${shot.name}: ${err.message.split('\n')[0]}`);
          results.push({ shot: shot.name, ok: false, error: err.message.split('\n')[0] });
        }
        await page.close();
      }
    } catch (err) {
      console.log(`  FAIL ${role}: ${err.message}`);
      results.push({ shot: `${role} (all)`, ok: false, error: err.message });
    }
    await context.close();
  }

  await browser.close();
  const bad = results.filter((r) => !r.ok);
  console.log(`\nDone. ${results.length - bad.length}/${results.length} clean.`);
  if (bad.length) console.log('Needs a look:\n' + bad.map((b) => `  - ${b.shot}: ${b.error}`).join('\n'));
  console.log(`\nScreenshots are in ./${OUT}/ — zip that folder and upload it.`);
}

run();
