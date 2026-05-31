import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import {
  enrichSubscription,
  detectRecurring,
  flattenTransactions,
  CATEGORY_EMOJI,
  type StoredSub,
  type SubCategory,
} from '../../../lib/subscriptions';

const SUBS_PATH = path.join(process.cwd(), 'src', 'data', 'subscriptions.json');
const TXS_PATH = path.join(process.cwd(), 'src', 'data', 'transactions.json');

export const dynamic = 'force-dynamic';

function readSubs(): { subscriptions: StoredSub[]; lastUpdated: string; dismissedDiscoveries?: string[] } {
  return JSON.parse(fs.readFileSync(SUBS_PATH, 'utf-8'));
}

function readTxs() {
  return JSON.parse(fs.readFileSync(TXS_PATH, 'utf-8'));
}

function writeSubs(data: { subscriptions: StoredSub[]; lastUpdated: string; dismissedDiscoveries?: string[] }) {
  data.lastUpdated = new Date().toISOString().split('T')[0];
  fs.writeFileSync(SUBS_PATH, JSON.stringify(data, null, 2));
}

export async function GET() {
  const stored = readSubs();
  const txs = flattenTransactions(readTxs());

  const enriched = stored.subscriptions.map(s => enrichSubscription(s, txs));
  const dismissed = new Set(stored.dismissedDiscoveries ?? []);
  const discovered = detectRecurring(txs, stored.subscriptions).filter(d => !dismissed.has(d.suggestedPattern));

  // Totals — only active (not archived) subs count
  const active = enriched.filter(e => !e.archived);
  const sum = (arr: typeof active, pred: (s: typeof active[number]) => boolean) =>
    arr.filter(pred).reduce((s, v) => s + v.derived.displayAmount, 0);

  const keepingMonthly = sum(active, s => s.keep === true && !s.cancelled);
  const undecidedMonthly = sum(active, s => s.keep === null && !s.cancelled);
  const cancelMonthly = sum(active, s => s.cancelled || s.keep === false);
  const totalActive = keepingMonthly + undecidedMonthly;

  return NextResponse.json({
    subscriptions: enriched,
    discovered,
    totals: {
      keepingMonthly,
      undecidedMonthly,
      cancelMonthly,
      totalActiveMonthly: totalActive,
      savingsIfUndecidedCut: undecidedMonthly,
      annualCommitment: totalActive * 12,
    },
    categoryEmoji: CATEGORY_EMOJI,
  });
}

interface UpdateBody {
  action?: 'update' | 'add' | 'archive' | 'delete' | 'dismiss-discovery' | 'set-cancel-reminder' | 'mark-cancelled';
  id?: string;
  updates?: Partial<StoredSub>;
  merchant?: string;
  merchantPattern?: string;
  category?: SubCategory;
  pattern?: string; // for dismiss-discovery
  cancelReminder?: boolean;
  cancelReason?: string;
}

export async function POST(req: Request) {
  const body = (await req.json()) as UpdateBody;
  const data = readSubs();
  const action = body.action ?? 'update';

  if (action === 'update') {
    if (!body.id || !body.updates) {
      return NextResponse.json({ error: 'id and updates required' }, { status: 400 });
    }
    const sub = data.subscriptions.find(s => s.id === body.id);
    if (!sub) return NextResponse.json({ error: 'not found' }, { status: 404 });
    Object.assign(sub, body.updates);
    writeSubs(data);
    return NextResponse.json({ ok: true, subscription: sub });
  }

  if (action === 'add') {
    const { merchant, merchantPattern, category } = body;
    if (!merchant || !merchantPattern) {
      return NextResponse.json({ error: 'merchant and merchantPattern required' }, { status: 400 });
    }
    const id = merchant.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    if (data.subscriptions.find(s => s.id === id)) {
      return NextResponse.json({ error: 'already exists' }, { status: 409 });
    }
    const sub: StoredSub = {
      id,
      merchant,
      merchantPattern,
      category: category ?? 'misc',
      keep: null,
      cancelled: false,
      archived: false,
      reminderDaysBefore: 3,
      cancelUrl: '',
      budgetOverride: null,
      notes: 'Auto-discovered from transactions.',
    };
    data.subscriptions.push(sub);
    writeSubs(data);
    return NextResponse.json({ ok: true, subscription: sub });
  }

  if (action === 'archive') {
    if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const sub = data.subscriptions.find(s => s.id === body.id);
    if (!sub) return NextResponse.json({ error: 'not found' }, { status: 404 });
    sub.archived = true;
    sub.cancelled = true;
    sub.keep = false;
    writeSubs(data);
    return NextResponse.json({ ok: true, subscription: sub });
  }

  if (action === 'delete') {
    if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const before = data.subscriptions.length;
    data.subscriptions = data.subscriptions.filter(s => s.id !== body.id);
    if (data.subscriptions.length === before) {
      return NextResponse.json({ error: 'not found' }, { status: 404 });
    }
    writeSubs(data);
    return NextResponse.json({ ok: true });
  }

  if (action === 'dismiss-discovery') {
    if (!body.pattern) return NextResponse.json({ error: 'pattern required' }, { status: 400 });
    data.dismissedDiscoveries = Array.from(new Set([...(data.dismissedDiscoveries ?? []), body.pattern]));
    writeSubs(data);
    return NextResponse.json({ ok: true });
  }

  if (action === 'set-cancel-reminder') {
    if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const sub = data.subscriptions.find(s => s.id === body.id);
    if (!sub) return NextResponse.json({ error: 'not found' }, { status: 404 });
    sub.cancelReminder = body.cancelReminder !== false;
    if (typeof body.cancelReason === 'string') sub.cancelReason = body.cancelReason;
    writeSubs(data);
    return NextResponse.json({ ok: true, subscription: sub });
  }

  if (action === 'mark-cancelled') {
    if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });
    const sub = data.subscriptions.find(s => s.id === body.id);
    if (!sub) return NextResponse.json({ error: 'not found' }, { status: 404 });
    sub.cancelled = true;
    sub.keep = false;
    sub.cancelReminder = false;
    writeSubs(data);
    return NextResponse.json({ ok: true, subscription: sub });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
