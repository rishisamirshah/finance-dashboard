import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const TRANSACTIONS_PATH = path.join(process.cwd(), 'src', 'data', 'transactions.json');
const GOALS_PATH = path.join(process.cwd(), 'src', 'data', 'goals.json');
const PROFILE_PATH = path.join(process.cwd(), 'src', 'data', 'profile.json');
const INVESTMENTS_PATH = path.join(process.cwd(), 'src', 'data', 'investments.json');

export const dynamic = 'force-dynamic';

export async function GET() {
  const transactions = JSON.parse(fs.readFileSync(TRANSACTIONS_PATH, 'utf-8'));
  const goals = JSON.parse(fs.readFileSync(GOALS_PATH, 'utf-8'));
  const profile = JSON.parse(fs.readFileSync(PROFILE_PATH, 'utf-8'));
  const investments = JSON.parse(fs.readFileSync(INVESTMENTS_PATH, 'utf-8'));

  return NextResponse.json({ transactions, goals, profile, investments });
}
