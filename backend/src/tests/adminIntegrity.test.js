'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const { loadAppWithMemoryDb, signToken } = require('./helpers/loadAppWithMemoryDb');

const adminToken = (uid = 'admin-1') => signToken({ uid, role: 'admin' });
const teacherToken = (uid = 'teacher-1') => signToken({ uid, role: 'teacher' });

describe('conversation review is persisted', () => {
  test('PUT /api/admin/conversations/:id/approve stores the review', async () => {
    const { app, db } = loadAppWithMemoryDb();
    db.seed('chatSessions', 'c1', { userId: 's1', title: 'x', messages: [] });

    const res = await request(app)
      .put('/api/admin/conversations/c1/approve')
      .set('Authorization', `Bearer ${teacherToken()}`)
      .send({ notes: 'good' });

    assert.equal(res.status, 200, JSON.stringify(res.body));
    const stored = db._collections.get('chatSessions').get('c1');
    assert.equal(stored.adminReview.status, 'approved');
    assert.equal(stored.adminReview.notes, 'good');
    assert.equal(stored.adminReview.reviewedBy, 'teacher-1');
  });

  test('reject is stored too, unknown actions and conversations are refused', async () => {
    const { app, db } = loadAppWithMemoryDb();
    db.seed('chatSessions', 'c1', { userId: 's1', messages: [] });
    const auth = ['Authorization', `Bearer ${adminToken()}`];

    const rejected = await request(app).put('/api/admin/conversations/c1/reject').set(...auth).send({});
    assert.equal(rejected.status, 200);
    assert.equal(db._collections.get('chatSessions').get('c1').adminReview.status, 'rejected');

    const bad = await request(app).put('/api/admin/conversations/c1/delete-all').set(...auth).send({});
    assert.equal(bad.status, 400);

    const missing = await request(app).put('/api/admin/conversations/nope/approve').set(...auth).send({});
    assert.equal(missing.status, 404);
  });

  test('the list reports review status and can return only pending ones', async () => {
    const { app, db } = loadAppWithMemoryDb();
    db.seed('chatSessions', 'c1', { userId: 's1', messages: [] });
    db.seed('chatSessions', 'c2', { userId: 's1', messages: [], adminReview: { status: 'approved' } });

    const all = await request(app).get('/api/admin/conversations').set('Authorization', `Bearer ${adminToken()}`);
    assert.equal(all.status, 200);
    const byId = Object.fromEntries(all.body.conversations.map((c) => [c.id, c.reviewStatus]));
    assert.deepEqual(byId, { c1: 'pending', c2: 'approved' });

    const pending = await request(app)
      .get('/api/admin/conversations?reviewStatus=pending')
      .set('Authorization', `Bearer ${adminToken()}`);
    assert.deepEqual(pending.body.conversations.map((c) => c.id), ['c1']);
    assert.equal(pending.body.pagination.total, 1);
  });
});

describe('creating users', () => {
  const body = (role) => ({ email: `${role}@x.org`, password: 'secret12', name: 'N', role });

  test('a teacher cannot create an admin', async () => {
    const { app, authCalls } = loadAppWithMemoryDb();
    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${teacherToken()}`)
      .send(body('admin'));
    assert.equal(res.status, 403);
    assert.equal(authCalls.length, 0);
  });

  test('a teacher can still create students and teachers; an admin can create admins', async () => {
    const { app } = loadAppWithMemoryDb();
    for (const role of ['student', 'teacher']) {
      const res = await request(app)
        .post('/api/admin/users')
        .set('Authorization', `Bearer ${teacherToken()}`)
        .send(body(role));
      assert.equal(res.status, 201, `${role}: ${JSON.stringify(res.body)}`);
    }
    const asAdmin = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send(body('admin'));
    assert.equal(asAdmin.status, 201, JSON.stringify(asAdmin.body));
  });

  test('if saving the profile fails, the login identity is rolled back', async () => {
    const { app, db, authCalls } = loadAppWithMemoryDb();
    const realCollection = db.collection.bind(db);
    db.collection = (name) => {
      const col = realCollection(name);
      if (name !== 'users') return col;
      return {
        ...col,
        doc(id) {
          const ref = col.doc(id);
          return { ...ref, async set() { throw new Error('firestore down'); } };
        },
      };
    };

    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send(body('student'));

    assert.equal(res.status, 500);
    const created = authCalls.find(([op]) => op === 'createUser');
    const deleted = authCalls.find(([op]) => op === 'deleteUser');
    assert.ok(created, 'auth user was created first');
    assert.ok(deleted, 'auth user must be deleted when the profile write fails');
  });
});

describe('changing roles', () => {
  test('a teacher cannot promote a user to admin or edit an admin account', async () => {
    const { app, db } = loadAppWithMemoryDb();
    db.seed('users', 't2', { role: 'teacher', email: 't2@x.org', name: 'T2' });
    db.seed('users', 'a1', { role: 'admin', email: 'a1@x.org', name: 'A1' });
    const auth = ['Authorization', `Bearer ${teacherToken()}`];

    const promote = await request(app).put('/api/admin/users/t2').set(...auth).send({ role: 'admin' });
    assert.equal(promote.status, 403);
    assert.equal(db._collections.get('users').get('t2').role, 'teacher');

    const editAdmin = await request(app).put('/api/admin/users/a1').set(...auth).send({ name: 'hijack' });
    assert.equal(editAdmin.status, 403);

    const deleteAdmin = await request(app).delete('/api/admin/users/a1').set(...auth);
    assert.equal(deleteAdmin.status, 403);
    assert.ok(db._collections.get('users').get('a1'));
  });

  test('an admin can still change roles', async () => {
    const { app, db } = loadAppWithMemoryDb();
    db.seed('users', 't2', { role: 'teacher', email: 't2@x.org', name: 'T2' });
    const res = await request(app)
      .put('/api/admin/users/t2')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ role: 'admin' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  });
});

describe('admin rate limit is per user', () => {
  test('one user hitting the limit does not block another user', async () => {
    const { app } = loadAppWithMemoryDb({ env: { ADMIN_RATE_LIMIT_MAX: '3' } });
    const hit = (token) => request(app).get('/api/admin/users').set('Authorization', `Bearer ${token}`);

    for (let i = 0; i < 3; i += 1) assert.equal((await hit(adminToken('busy'))).status, 200);
    assert.equal((await hit(adminToken('busy'))).status, 429);
    assert.equal((await hit(adminToken('someone-else'))).status, 200);
  });

  test('unauthenticated requests are rejected before they can use up the limit', async () => {
    const { app } = loadAppWithMemoryDb({ env: { ADMIN_RATE_LIMIT_MAX: '2' } });
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await request(app).get('/api/admin/users')).status, 401);
    }
    assert.equal(
      (await request(app).get('/api/admin/users').set('Authorization', `Bearer ${adminToken()}`)).status,
      200,
    );
  });
});
