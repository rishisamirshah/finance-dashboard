import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getAccounts, getBalances, getAllTransactions } from '../../../../lib/teller';
import { categorize } from '../../../../lib/categories';
import { readEnrollments } from '../../../../lib/teller-tokens';

const TRANSACTIONS_PATH = path.join(process.cwd(), 'src', 'data', 'transactions.json');
const GOALS_PATH = path.join(process.cwd(), 'src', 'data', 'goals.json');

// Bucket a Teller account into one of our internal account classes from its
// type ("depository", "credit", …) + subtype ("checking", "savings", …).
function classifyType(type: string, subtype: string): 'checking' | 'savings' | 'credit' | 'investment' {
  const s = `${type} ${subtype}`.toLowerCase();
  if (/sav|money[\s_-]?market|hysa/.test(s)) return 'savings';
  if (/credit|card/.test(s)) return 'credit';
  if (/invest|brokerage|ira|401/.test(s)) return 'investment';
  return 'checking';
}

function accountLabel(name: string, lastFour: string): string {
  return `${name} (...${lastFour})`;
}

type AccountResult = {
  name: string;
  currentBalance: number;
  institution: string;
  type: string;
  transactions: {
    date: string;
    description: string;
    type: string;
    amount: number;
    balance: number | null;
    pending: boolean;
    category: string;
    auto: boolean;
  }[];
};

export async function POST() {
  const enrollments = readEnrollments();
  if (enrollments.length === 0) {
    return NextResponse.json({ error: 'Not connected. Link a bank first via /api/teller/connect.' }, { status: 400 });
  }

  try {
    // Load existing transactions for incremental merge
    const existing: Record<string, AccountResult> = fs.existsSync(TRANSACTIONS_PATH)
      ? JSON.parse(fs.readFileSync(TRANSACTIONS_PATH, 'utf-8')).accounts || {}
      : {};

    const result: Record<string, AccountResult> = {};
    const incrementalStart = new Date();
    incrementalStart.setDate(incrementalStart.getDate() - 14);
    const startDate = incrementalStart.toISOString().split('T')[0];

    const errors: { institution: string; error: string }[] = [];

    // Iterate every linked enrollment (any supported institution) and merge results
    for (const enrollment of enrollments) {
      try {
        const accounts = await getAccounts(enrollment.accessToken);

        for (const acct of accounts) {
          const key = acct.id;

          const [balances, newTransactions] = await Promise.all([
            getBalances(enrollment.accessToken, acct.id),
            getAllTransactions(enrollment.accessToken, acct.id, startDate),
          ]);

          const currentBalance = balances.available
            ? parseFloat(balances.available)
            : balances.ledger
              ? parseFloat(balances.ledger)
              : 0;

          const newTxs = newTransactions.map(t => {
            const amount = parseFloat(t.amount);
            const { category, auto } = categorize(t.description, amount);
            return {
              date: t.date,
              description: t.description,
              type: t.type,
              amount,
              balance: t.running_balance ? parseFloat(t.running_balance) : null,
              pending: t.status === 'pending',
              category,
              auto,
            };
          });

          const oldTxs = (existing[key]?.transactions || []).filter(t => t.date < startDate);
          const merged = [...newTxs, ...oldTxs].sort((a, b) => b.date.localeCompare(a.date));

          result[key] = {
            name: accountLabel(acct.name, acct.last_four),
            currentBalance,
            institution: enrollment.institution,
            type: classifyType(acct.type, acct.subtype),
            transactions: merged,
          };
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push({ institution: enrollment.institution, error: message });
      }
    }

    // Preserve accounts from `existing` that weren't refreshed this run (e.g.
    // enrollment failed mid-sync, or institution was removed). Don't drop user data.
    for (const [key, value] of Object.entries(existing)) {
      if (!result[key]) result[key] = value;
    }

    const data = {
      lastUpdated: new Date().toISOString().split('T')[0],
      source: 'teller',
      enrollments: enrollments.map(e => e.institution),
      accounts: result,
    };

    fs.writeFileSync(TRANSACTIONS_PATH, JSON.stringify(data, null, 2));

    // Update the savings goal's saved amount from the combined balance of all
    // accounts classified as savings (across every linked institution).
    const savingsBalance = Object.values(result)
      .filter(a => a.type === 'savings')
      .reduce((sum, a) => sum + a.currentBalance, 0);
    if (savingsBalance > 0 && fs.existsSync(GOALS_PATH)) {
      const goalsData = JSON.parse(fs.readFileSync(GOALS_PATH, 'utf-8'));
      const savingsGoal = goalsData.goals.find((g: { id: string }) => g.id === 'savings');
      if (savingsGoal) {
        savingsGoal.saved = savingsBalance;
        fs.writeFileSync(GOALS_PATH, JSON.stringify(goalsData, null, 2));
      }
    }

    const totalTx = Object.values(result).reduce((s, a) => s + a.transactions.length, 0);
    return NextResponse.json({
      ok: errors.length === 0,
      accounts: Object.keys(result).length,
      transactions: totalTx,
      enrollments: enrollments.length,
      institutions: enrollments.map(e => e.institution),
      errors: errors.length > 0 ? errors : undefined,
      lastUpdated: data.lastUpdated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// GET — lightweight connection health probe. Calls Teller getAccounts per
// enrollment (no writes) so the settings UI can show an honest status
// instead of a green dot for a dead enrollment.
export async function GET() {
  const enrollments = readEnrollments();
  if (enrollments.length === 0) {
    return NextResponse.json({ connected: false, enrollments: [] });
  }

  let lastUpdated: string | null = null;
  try {
    if (fs.existsSync(TRANSACTIONS_PATH)) {
      lastUpdated = JSON.parse(fs.readFileSync(TRANSACTIONS_PATH, 'utf-8')).lastUpdated ?? null;
    }
  } catch {
    lastUpdated = null;
  }

  const health = await Promise.all(
    enrollments.map(async (e) => {
      try {
        const accounts = await getAccounts(e.accessToken);
        return {
          institution: e.institution,
          healthy: true,
          accounts: accounts.map(a => ({ name: a.name, last_four: a.last_four })),
        };
      } catch (err) {
        return {
          institution: e.institution,
          healthy: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    })
  );

  return NextResponse.json({ connected: true, enrollments: health, lastUpdated });
}
