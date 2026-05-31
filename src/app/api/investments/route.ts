import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const INVESTMENTS_PATH = path.join(process.cwd(), 'src', 'data', 'investments.json');

export const dynamic = 'force-dynamic';

export async function GET() {
  const data = JSON.parse(fs.readFileSync(INVESTMENTS_PATH, 'utf-8'));
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const { accountId, balance } = await req.json();
  if (typeof balance !== 'number') {
    return NextResponse.json({ error: 'Balance must be a number' }, { status: 400 });
  }

  const data = JSON.parse(fs.readFileSync(INVESTMENTS_PATH, 'utf-8'));
  const account = data.accounts.find((a: { id: string }) => a.id === accountId);
  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 });
  }

  account.balance = balance;
  account.lastUpdated = new Date().toISOString();
  fs.writeFileSync(INVESTMENTS_PATH, JSON.stringify(data, null, 2));

  return NextResponse.json({ ok: true, account });
}
