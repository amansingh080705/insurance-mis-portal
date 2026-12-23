import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createAuthStore } from '../server/auth-store.mjs';
import { createAppServer } from '../server/index.mjs';

describe('authentication store', () => {
  it('normalizes email, stores only a password hash, and rejects duplicate registrations', async () => {
    const store = createAuthStore(':memory:');
    try {
      const account = await store.register({
        fullName: '  Ada Lovelace  ',
        email: 'ADA@example.com',
        password: 'correct-horse-1',
        confirmPassword: 'correct-horse-1',
      });
      assert.equal(account.fullName, 'Ada Lovelace');
      assert.equal(account.email, 'ada@example.com');
      assert.equal('password' in account, false);
      await assert.rejects(
        store.register({
          fullName: 'Another User',
          email: 'ada@EXAMPLE.com',
          password: 'another-pass-1',
          confirmPassword: 'another-pass-1',
        }),
        { status: 409 }
      );
    } finally {
      store.close();
    }
  });

  it('verifies credentials without revealing whether an email exists', async () => {
    const store = createAuthStore(':memory:');
    try {
      await store.register({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'correct-horse-1',
        confirmPassword: 'correct-horse-1',
      });
      assert.equal((await store.authenticate({ email: 'ADA@example.com', password: 'correct-horse-1' })).email, 'ada@example.com');
      await assert.rejects(
        store.authenticate({ email: 'ada@example.com', password: 'incorrect-pass-1' }),
        { status: 401, message: 'Email or password is incorrect.' }
      );
      await assert.rejects(
        store.authenticate({ email: 'unknown@example.com', password: 'incorrect-pass-1' }),
        { status: 401, message: 'Email or password is incorrect.' }
      );
    } finally {
      store.close();
    }
  });

  it('requires a matching confirmation and a valid password length', async () => {
    const store = createAuthStore(':memory:');
    try {
      await assert.rejects(
        store.register({
          fullName: 'Ada Lovelace',
          email: 'ada@example.com',
          password: 'short',
          confirmPassword: 'short',
        }),
        { status: 400 }
      );
      await assert.rejects(
        store.register({
          fullName: 'Ada Lovelace',
          email: 'ada@example.com',
          password: 'correct-horse-1',
          confirmPassword: 'different-pass-1',
        }),
        { status: 400, message: 'Passwords do not match.' }
      );
    } finally {
      store.close();
    }
  });

  it('persists sessions across lookups and revokes them on logout', async () => {
    const store = createAuthStore(':memory:');
    try {
      const user = await store.register({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'correct-horse-1',
        confirmPassword: 'correct-horse-1',
      });
      const token = store.createSession(user.id);
      assert.equal(store.getSession(token).email, user.email);
      store.revokeSession(token);
      assert.equal(store.getSession(token), null);
    } finally {
      store.close();
    }
  });

  it('registers over HTTP, keeps the session in a cookie, and logs out', async () => {
    const store = createAuthStore(':memory:');
    const server = createAppServer({ store, production: true });
    try {
      server.listen(0, '127.0.0.1');
      await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
      });
      const address = server.address();
      assert.ok(address && typeof address === 'object');
      const baseUrl = `http://127.0.0.1:${address.port}`;

      const registration = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Ada Lovelace',
          email: 'ada@example.com',
          password: 'correct-horse-1',
          confirmPassword: 'correct-horse-1',
        }),
      });
      assert.equal(registration.status, 201);
      const cookie = registration.headers.get('set-cookie');
      assert.match(cookie, /HttpOnly/);
      assert.match(cookie, /SameSite=Lax/);
      assert.match(cookie, /Secure/);

      const sessionCookie = cookie.split(';')[0];
      const session = await fetch(`${baseUrl}/api/auth/session`, {
        headers: { Cookie: sessionCookie },
      });
      assert.deepEqual((await session.json()).user.email, 'ada@example.com');

      const logout = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
        body: '{}',
      });
      assert.equal(logout.status, 200);
      const signedOut = await fetch(`${baseUrl}/api/auth/session`, {
        headers: { Cookie: sessionCookie },
      });
      assert.equal((await signedOut.json()).user, null);
    } finally {
      if (server.listening) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      store.close();
    }
  });
});
