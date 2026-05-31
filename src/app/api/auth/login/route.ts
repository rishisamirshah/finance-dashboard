import { NextResponse } from 'next/server';
import { verifyPassword, createSession, getSessionCookieOptions, COOKIE_NAME } from '../../../../lib/auth';

export async function POST(req: Request) {
  const { password } = await req.json();

  if (!password) {
    return NextResponse.json({ error: 'Password required' }, { status: 400 });
  }

  const valid = await verifyPassword(password);
  if (!valid) {
    return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
  }

  const token = await createSession();
  const cookieOpts = getSessionCookieOptions();

  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, token, cookieOpts);

  return response;
}
