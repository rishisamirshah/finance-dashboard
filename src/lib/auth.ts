import { SignJWT, jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'dev-only-insecure-secret-change-me');
// Set AUTH_PASSWORD in .env.local (run `npm run setup`). 'changeme' is only a
// last-resort fallback so a fresh clone still boots — change it before deploying.
const AUTH_PASSWORD = process.env.AUTH_PASSWORD || 'changeme';
const COOKIE_NAME = 'rf_session';
const SESSION_DURATION = 60 * 60 * 24 * 30; // 30 days

export { COOKIE_NAME };

export async function verifyPassword(password: string): Promise<boolean> {
  return password === AUTH_PASSWORD;
}

export async function createSession(): Promise<string> {
  return new SignJWT({ authenticated: true })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION}s`)
    .sign(JWT_SECRET);
}

export async function verifySession(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, JWT_SECRET);
    return true;
  } catch {
    return false;
  }
}

export function getSessionCookieOptions() {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    secure: false, // running on local network, not always HTTPS
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_DURATION,
  };
}
