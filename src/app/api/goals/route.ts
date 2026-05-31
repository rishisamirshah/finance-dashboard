import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const GOALS_PATH = path.join(process.cwd(), 'src', 'data', 'goals.json');

export const dynamic = 'force-dynamic';

function readGoals() {
  return JSON.parse(fs.readFileSync(GOALS_PATH, 'utf-8'));
}

export async function GET() {
  return NextResponse.json(readGoals());
}

export async function POST(req: Request) {
  const { id, updates } = await req.json();
  if (!id || !updates || typeof updates !== 'object') {
    return NextResponse.json({ error: 'Missing id or updates' }, { status: 400 });
  }

  const data = readGoals();
  const goal = (data.goals ?? []).find((g: { id: string }) => g.id === id);
  if (!goal) {
    return NextResponse.json({ error: 'Goal not found' }, { status: 404 });
  }

  Object.assign(goal, updates);
  fs.writeFileSync(GOALS_PATH, JSON.stringify(data, null, 2));

  return NextResponse.json({ ok: true });
}
