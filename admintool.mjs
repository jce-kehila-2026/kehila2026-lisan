/**
 * Lisan — user cleanup / handover admin tool
 * ------------------------------------------
 * Talks ONLY to the app's own admin API (/api/admin/users).
 * It never touches curriculum content: words, transcripts, activities,
 * rubrics and game data live in different collections and are not read,
 * written or deleted by this script.
 *
 * Requires Node 18+. No dependencies.
 *
 * Usage (run in this order):
 *
 *   node admin-tool.mjs list
 *       Log in with the CURRENT admin and print every account + role.
 *
 *   node admin-tool.mjs create-admin
 *       Create app@lissan.org as a new admin account.
 *
 *   node admin-tool.mjs verify-new-admin
 *       Confirm the new admin can log in before deleting anything.
 *
 *   node admin-tool.mjs purge
 *       DRY RUN — shows exactly which accounts would be deleted.
 *
 *   node admin-tool.mjs purge --yes
 *       Actually delete every account except app@lissan.org.
 *
 * Credentials can be overridden with env vars:
 *   LISAN_BASE, CURRENT_ADMIN_EMAIL, CURRENT_ADMIN_PASSWORD,
 *   NEW_ADMIN_EMAIL, NEW_ADMIN_PASSWORD, NEW_ADMIN_NAME
 */

const BASE = process.env.LISAN_BASE || 'https://lisan-238bb.web.app';

const CURRENT_ADMIN = {
  email: process.env.CURRENT_ADMIN_EMAIL || 'anas@gmail.com',
  password: process.env.CURRENT_ADMIN_PASSWORD || '123456m',
};

const NEW_ADMIN = {
  email: process.env.NEW_ADMIN_EMAIL || 'app@lissan.org',
  password: process.env.NEW_ADMIN_PASSWORD || 'L1ss@nApp2026',
  name: process.env.NEW_ADMIN_NAME || 'Lissan Admin',
  role: 'admin',
};

const api = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 200) };
  }
  return { ok: res.ok, status: res.status, data };
};

const login = async ({ email, password }) => {
  const { ok, status, data } = await api('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (!ok) throw new Error(`login failed for ${email} (HTTP ${status}): ${data.error || data.raw}`);
  return data; // { token, user }
};

const listUsers = async (token) => {
  const { ok, status, data } = await api('/admin/users', { token });
  if (!ok) throw new Error(`could not list users (HTTP ${status}): ${data.error || data.raw}`);
  return data.users || [];
};

const printUsers = (users) => {
  const pad = (s, n) => String(s ?? '').padEnd(n);
  console.log(`\n${pad('EMAIL', 32)}${pad('ROLE', 10)}${pad('NAME', 22)}ID`);
  console.log('-'.repeat(96));
  for (const u of [...users].sort((a, b) => (a.role || '').localeCompare(b.role || ''))) {
    console.log(`${pad(u.email, 32)}${pad(u.role, 10)}${pad(u.name, 22)}${u.id}`);
  }
  console.log(`\n${users.length} accounts total.\n`);
};

const commands = {
  async list() {
    const { token, user } = await login(CURRENT_ADMIN);
    console.log(`Signed in as ${user.email} (role: ${user.role})`);
    if (user.role !== 'admin' && user.role !== 'teacher') {
      throw new Error(`${user.email} is "${user.role}" — it cannot manage users. Try a different account.`);
    }
    printUsers(await listUsers(token));
  },

  async 'create-admin'() {
    const { token, user } = await login(CURRENT_ADMIN);
    console.log(`Signed in as ${user.email} (role: ${user.role})`);
    const { ok, status, data } = await api('/admin/users', {
      method: 'POST',
      token,
      body: NEW_ADMIN,
    });
    if (!ok) throw new Error(`create failed (HTTP ${status}): ${data.error || data.code || data.raw}`);
    console.log(`Created ${NEW_ADMIN.email} with role "admin".`);
  },

  async 'verify-new-admin'() {
    const { user } = await login(NEW_ADMIN);
    if (user.role !== 'admin') throw new Error(`${user.email} logged in but role is "${user.role}", not "admin".`);
    console.log(`OK — ${user.email} logs in and is an admin. Safe to purge.`);
  },

  async purge() {
    const confirmed = process.argv.includes('--yes');
    const { token, user } = await login(NEW_ADMIN);
    if (user.role !== 'admin') throw new Error(`${user.email} is not an admin — aborting.`);
    console.log(`Signed in as ${user.email} (role: ${user.role})`);

    const users = await listUsers(token);
    const doomed = users.filter((u) => u.id !== user.id);
    const keeper = users.find((u) => u.id === user.id);

    console.log(`\nKEEP:   ${keeper?.email} (${keeper?.role})`);
    console.log(`DELETE: ${doomed.length} accounts`);
    printUsers(doomed);

    if (!confirmed) {
      console.log('DRY RUN — nothing was deleted. Re-run with --yes to apply.');
      return;
    }

    let done = 0;
    for (const u of doomed) {
      const { ok, status, data } = await api(`/admin/users/${u.id}`, { method: 'DELETE', token });
      if (ok) {
        done += 1;
        console.log(`  deleted ${u.email}`);
      } else {
        console.log(`  FAILED  ${u.email} (HTTP ${status}): ${data.error || data.raw}`);
      }
    }
    console.log(`\nDeleted ${done}/${doomed.length}. Remaining accounts:`);
    printUsers(await listUsers(token));
  },
};

const cmd = process.argv[2];
if (!commands[cmd]) {
  console.log('Commands: list | create-admin | verify-new-admin | purge [--yes]');
  process.exit(1);
}
commands[cmd]().catch((err) => {
  console.error(`\nERROR: ${err.message}\n`);
  process.exit(1);
});
