import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AuthConfigurationError,
  hashPassword,
  isAuthJwtConfigured,
  signJwt,
  verifyJwt,
  verifyPassword,
} from './authCore';

test('dev mode uses an ephemeral fallback secret when AUTH_JWT_SECRET is unset', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.AUTH_JWT_SECRET;
  try {
    process.env.NODE_ENV = 'development';
    delete process.env.AUTH_JWT_SECRET;

    assert.equal(isAuthJwtConfigured(), true);
    const token = signJwt({
      sub: 42,
      email: 'dev@example.com',
      role: 'applicant',
      app: 'jobflow',
    });
    const verified = verifyJwt(token, 'jobflow');
    assert.ok(verified);
    assert.equal(verified.sub, 42);
    assert.equal(verifyJwt(token, 'devpulse'), null);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.AUTH_JWT_SECRET;
    else process.env.AUTH_JWT_SECRET = prevSecret;
  }
});

test('production mode requires a properly configured AUTH_JWT_SECRET (min 32 chars)', () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.AUTH_JWT_SECRET;
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.AUTH_JWT_SECRET;

    assert.equal(isAuthJwtConfigured(), false);
    assert.throws(
      () =>
        signJwt({
          sub: 1,
          email: 'prod@example.com',
          role: 'engineer',
          app: 'devpulse',
        }),
      AuthConfigurationError,
    );

    process.env.AUTH_JWT_SECRET = 'too-short-secret';
    assert.equal(isAuthJwtConfigured(), false);
    assert.throws(
      () =>
        signJwt({
          sub: 1,
          email: 'prod@example.com',
          role: 'engineer',
          app: 'devpulse',
        }),
      AuthConfigurationError,
    );

    process.env.AUTH_JWT_SECRET = 'a'.repeat(48);
    assert.equal(isAuthJwtConfigured(), true);
    const token = signJwt({
      sub: 7,
      email: 'prod@example.com',
      role: 'student',
      app: 'campusconnect',
    });
    const verified = verifyJwt(token, 'campusconnect');
    assert.ok(verified);
    assert.equal(verified.sub, 7);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret === undefined) delete process.env.AUTH_JWT_SECRET;
    else process.env.AUTH_JWT_SECRET = prevSecret;
  }
});

test('hashPassword and verifyPassword validate scrypt hashes safely', () => {
  const hashed = hashPassword('SuperSecurePass123!');
  assert.equal(verifyPassword('SuperSecurePass123!', hashed), true);
  assert.equal(verifyPassword('WrongPass123!', hashed), false);
});
