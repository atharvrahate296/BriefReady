import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/index.js';
import { resetMemoryDb } from '../server/db.js';
import { resetRateLimits } from '../server/inputGuard.js';

describe('User Authentication & Case-Specific Brief Persistence', () => {
  let app;

  beforeEach(() => {
    resetMemoryDb();
    resetRateLimits();
    app = createApp();
  });

  it('registers, logs in, and accesses /api/auth/me with JWT', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'John Doe',
      email: 'john@example.com',
      password: 'password123'
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();
    expect(reg.body.user.email).toBe('john@example.com');

    // Duplicate registration rejected
    const dup = await request(app).post('/api/auth/register').send({
      name: 'John',
      email: 'john@example.com',
      password: 'password123'
    });
    expect(dup.status).toBe(409);

    // Login succeeds
    const login = await request(app).post('/api/auth/login').send({
      email: 'john@example.com',
      password: 'password123'
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    // Protected route requires token
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe('John Doe');
  });

  it('saves, lists, and enforces ownership when deleting briefs', async () => {
    const u1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'u1@example.com',
      password: 'password123'
    });
    const u2 = await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'u2@example.com',
      password: 'password123'
    });

    const saveRes = await request(app)
      .post('/api/briefs')
      .set('Authorization', `Bearer ${u1.body.token}`)
      .send({
        projectTitle: 'WEB — New build Project Brief',
        rawPrompt: 'Build a bakery website with Home and Menu pages. Budget is 20,000.',
        domains: ['web'],
        targetDeadline: 'To be confirmed',
        budget: '20,000',
        counts: { confirmed: 2, unclear: 1, missing: 4, userConfirmed: 0 },
        confirmedSummary: ['Home and Menu pages', 'Budget: 20,000'],
        questions: ['What exact target date do you need this delivered by?']
      });

    expect(saveRes.status).toBe(201);
    expect(saveRes.body.brief.rawPrompt).toContain('bakery website');
    expect(saveRes.body.brief.budget).toBe('20,000');

    // User 1 sees their saved brief
    const list1 = await request(app)
      .get('/api/briefs')
      .set('Authorization', `Bearer ${u1.body.token}`);
    expect(list1.status).toBe(200);
    expect(list1.body.briefs.length).toBe(1);

    // User 2 cannot see or delete User 1's brief
    const list2 = await request(app)
      .get('/api/briefs')
      .set('Authorization', `Bearer ${u2.body.token}`);
    expect(list2.body.briefs.length).toBe(0);

    const delOther = await request(app)
      .delete(`/api/briefs/${saveRes.body.brief._id}`)
      .set('Authorization', `Bearer ${u2.body.token}`);
    expect(delOther.status).toBe(404);

    // User 1 can delete their own brief
    const delOwn = await request(app)
      .delete(`/api/briefs/${saveRes.body.brief._id}`)
      .set('Authorization', `Bearer ${u1.body.token}`);
    expect(delOwn.status).toBe(200);
  });
});
