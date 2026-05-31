import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const PROFILE_PATH = path.join(process.cwd(), 'src', 'data', 'profile.json');

export const dynamic = 'force-dynamic';

function readProfile() {
  return JSON.parse(fs.readFileSync(PROFILE_PATH, 'utf-8'));
}

export async function GET() {
  return NextResponse.json(readProfile());
}

export async function POST(req: Request) {
  const updates = await req.json();
  if (!updates || typeof updates !== 'object') {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const profile = readProfile();

  for (const [key, value] of Object.entries(updates)) {
    // Merge sub-keys for known nested objects rather than replacing wholesale.
    if (
      (key === 'commute' || key === 'sideIncome') &&
      value &&
      typeof value === 'object' &&
      !Array.isArray(value)
    ) {
      profile[key] = { ...(profile[key] ?? {}), ...value };
    } else {
      profile[key] = value;
    }
  }

  fs.writeFileSync(PROFILE_PATH, JSON.stringify(profile, null, 2));

  return NextResponse.json({ ok: true, profile });
}
