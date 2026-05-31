/**
 * Subscription derivation helpers — all live-computed from transactions.json.
 * Never persist derived values; recompute on each request.
 */

import { categorize } from './categories';

export type SubCategory = 'ai' | 'design' | 'gym' | 'entertainment' | 'cloud' | 'commerce' | 'dev' | 'misc';

export const CATEGORY_EMOJI: Record<SubCategory, string> = {
  ai: '🧠',
  design: '🎨',
  gym: '🏋️',
  entertainment: '🎬',
  cloud: '☁️',
  commerce: '🛒',
  dev: '💻',
  misc: '📱',
};

export const CATEGORY_LABEL: Record<SubCategory, string> = {
  ai: 'AI',
  design: 'Design',
  gym: 'Fitness',
  entertainment: 'Entertainment',
  cloud: 'Cloud',
  commerce: 'Commerce',
  dev: 'Developer',
  misc: 'Misc',
};

export interface Txn {
  date: string;
  description: string;
  amount: number;
}

export interface StoredSub {
  id: string;
  merchant: string;
  merchantPattern: string;
  category: SubCategory;
  keep: boolean | null;
  cancelled: boolean;
  archived: boolean;
  reminderDaysBefore: number;
  cancelUrl: string;
  budgetOverride: number | null;
  notes: string;
  cancelReminder?: boolean;
  cancelReason?: string;
}

export interface DerivedFields {
  monthlyAverage: number;
  lastChargeDate: string | null;
  lastChargeAmount: number | null;
  nextRenewal: string | 'irregular' | null;
  sparkline: { month: string; amount: number }[];
  trend: 'up' | 'down' | 'flat';
  isStale: boolean;
  daysSinceLastCharge: number | null;
  annualProjection: number;
  displayAmount: number;
  chargesInLast3Months: number;
}

export interface EnrichedSub extends StoredSub {
  derived: DerivedFields;
}

export interface DiscoveredSub {
  suggestedMerchant: string;
  suggestedPattern: string;
  suggestedCategory: SubCategory;
  monthlyAverage: number;
  chargeCount: number;
  lastChargeDate: string;
  sampleDescriptions: string[];
}

export function flattenTransactions(raw: { accounts: Record<string, { transactions: Txn[] }> }): Txn[] {
  const out: Txn[] = [];
  for (const acct of Object.values(raw.accounts)) {
    for (const t of acct.transactions || []) out.push(t);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

function monthKey(date: string): string {
  return date.slice(0, 7);
}

function monthsAgoKey(monthsBack: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsBack);
  return d.toISOString().slice(0, 7);
}

function lastNMonthKeys(n: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

function matchingCharges(txs: Txn[], pattern: string): Txn[] {
  let re: RegExp;
  try {
    re = new RegExp(pattern, 'i');
  } catch {
    return [];
  }
  return txs.filter(t => t.amount < 0 && re.test(t.description));
}

export function computeMonthlyAverage(txs: Txn[], pattern: string, monthsBack = 3): number {
  const since = monthsAgoKey(monthsBack - 1);
  const charges = matchingCharges(txs, pattern).filter(t => monthKey(t.date) >= since);
  if (!charges.length) return 0;
  const totalsByMonth: Record<string, number> = {};
  for (const c of charges) {
    const k = monthKey(c.date);
    totalsByMonth[k] = (totalsByMonth[k] || 0) + Math.abs(c.amount);
  }
  const months = Object.keys(totalsByMonth);
  const sum = Object.values(totalsByMonth).reduce((s, v) => s + v, 0);
  return sum / Math.max(1, months.length);
}

export function computeMonthlySeries(txs: Txn[], pattern: string, monthsBack = 6): { month: string; amount: number }[] {
  const keys = lastNMonthKeys(monthsBack);
  const charges = matchingCharges(txs, pattern);
  const totals: Record<string, number> = Object.fromEntries(keys.map(k => [k, 0]));
  for (const c of charges) {
    const k = monthKey(c.date);
    if (k in totals) totals[k] += Math.abs(c.amount);
  }
  return keys.map(month => ({ month, amount: totals[month] }));
}

export function trendDirection(series: { amount: number }[]): 'up' | 'down' | 'flat' {
  const nonzero = series.filter(s => s.amount > 0);
  if (nonzero.length < 2) return 'flat';
  const first = nonzero[0].amount;
  const last = nonzero[nonzero.length - 1].amount;
  const pctChange = (last - first) / Math.max(1, first);
  if (pctChange > 0.1) return 'up';
  if (pctChange < -0.1) return 'down';
  return 'flat';
}

function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + 'T12:00:00');
  const targetMonth = d.getMonth() + months;
  const targetYear = d.getFullYear() + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const day = Math.min(d.getDate(), lastDay);
  const mm = String(normalizedMonth + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

/**
 * Predict next renewal date based on the last 3+ charges.
 * Detects cadence by looking at median gap in days between consecutive charges.
 */
export function predictNextRenewal(txs: Txn[], pattern: string): string | 'irregular' | null {
  const charges = matchingCharges(txs, pattern).slice().sort((a, b) => a.date.localeCompare(b.date));
  if (charges.length === 0) return null;
  if (charges.length === 1) {
    // assume monthly
    return addMonths(charges[0].date, 1);
  }

  const gaps: number[] = [];
  for (let i = 1; i < charges.length; i++) {
    const a = new Date(charges[i - 1].date).getTime();
    const b = new Date(charges[i].date).getTime();
    gaps.push(Math.round((b - a) / (1000 * 60 * 60 * 24)));
  }
  gaps.sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];

  // classify cadence
  let monthsToAdd: number;
  if (median >= 25 && median <= 35) monthsToAdd = 1;        // monthly
  else if (median >= 55 && median <= 70) monthsToAdd = 2;   // bi-monthly
  else if (median >= 350 && median <= 380) monthsToAdd = 12; // yearly
  else {
    // check if consistent enough to call something
    const consistent = gaps.every(g => Math.abs(g - median) <= 5);
    if (!consistent) return 'irregular';
    // fall back to median days
    const last = charges[charges.length - 1].date;
    const d = new Date(last + 'T12:00:00');
    d.setDate(d.getDate() + median);
    return d.toISOString().slice(0, 10);
  }

  const last = charges[charges.length - 1].date;
  return addMonths(last, monthsToAdd);
}

export function enrichSubscription(sub: StoredSub, txs: Txn[]): EnrichedSub {
  const monthlyAverage = computeMonthlyAverage(txs, sub.merchantPattern, 3);
  const sparkline = computeMonthlySeries(txs, sub.merchantPattern, 6);
  const trend = trendDirection(sparkline);
  const nextRenewal = predictNextRenewal(txs, sub.merchantPattern);
  const charges = matchingCharges(txs, sub.merchantPattern);
  const last = charges[0] ?? null;
  const lastChargeDate = last?.date ?? null;
  const lastChargeAmount = last ? Math.abs(last.amount) : null;
  const daysSinceLastCharge = lastChargeDate
    ? Math.floor((Date.now() - new Date(lastChargeDate + 'T12:00:00').getTime()) / (1000 * 60 * 60 * 24))
    : null;

  // Stale detection: no charge in > 2× expected cadence (default 60 days)
  const isStale = daysSinceLastCharge !== null && daysSinceLastCharge > 60 && !sub.cancelled;

  const chargesInLast3Months = charges.filter(c => monthKey(c.date) >= monthsAgoKey(2)).length;

  const displayAmount = sub.budgetOverride ?? monthlyAverage;
  const annualProjection = displayAmount * 12;

  return {
    ...sub,
    derived: {
      monthlyAverage,
      lastChargeDate,
      lastChargeAmount,
      nextRenewal,
      sparkline,
      trend,
      isStale,
      daysSinceLastCharge,
      annualProjection,
      displayAmount,
      chargesInLast3Months,
    },
  };
}

/**
 * Find recurring charge patterns in transactions that aren't already mapped
 * to a stored subscription. A candidate is recurring if:
 * - ≥ 2 matching merchant-name charges in the last 3 months
 * - amounts within 20% of each other
 * - NOT matched by any existing sub.merchantPattern
 */
export function detectRecurring(txs: Txn[], stored: StoredSub[]): DiscoveredSub[] {
  const existingPatterns = stored.map(s => new RegExp(s.merchantPattern, 'i'));

  const isAlreadyMapped = (desc: string) => existingPatterns.some(r => r.test(desc));

  // Normalize merchant name to its first significant word (strip payment-method
  // boilerplate, digits, corporate suffixes, URLs, locations).
  const STRIP_PREFIX = /^(POS DEBIT|ACH|SQ \*|ORIG CO NAME:|CHECKCARD)\s+/i;
  const STRIP_WORDS = /\b(INC|LLC|CO|CORP|COM|LTD|GMBH|HTTPSLLC|HTTPSINC|CA|NY|TX|PA|NJ|FL|SUBSCRIPTI|SUBSCRIPTION)\b/gi;
  const normalize = (desc: string): string => {
    let s = desc.toUpperCase();
    s = s.replace(STRIP_PREFIX, '');
    // drop digits / ids / dates
    s = s.replace(/\b\d{2}\/\d{2}\b/g, '');
    s = s.replace(/#\s?\d+/g, '');
    s = s.replace(/TRANSACTION#:\s*\d+/g, '');
    s = s.replace(/\b\d{3,}\b/g, '');
    s = s.replace(/PPD ID:\s*\d+/g, '');
    s = s.replace(/\+\d+/g, '');
    // Drop URLs / domains
    s = s.replace(/\b[A-Z]+\.COM\b/g, '');
    // Drop corporate suffixes that obscure the core merchant
    s = s.replace(STRIP_WORDS, '');
    // Drop punctuation except spaces
    s = s.replace(/[^A-Z\s]/g, ' ');
    // Collapse whitespace, take first significant word
    const words = s.trim().split(/\s+/).filter(w => w.length >= 3);
    return words.slice(0, 1).join(' ').trim();
  };

  // Only consider transactions that were either categorized as subscriptions
  // already OR left uncategorized ('other') — anything else is a known
  // non-sub (food, gas, retail, Zelle, personal, etc.) and must be skipped.
  const SUB_CANDIDATE_CATEGORIES = new Set(['subscriptions', 'other']);

  // Additional high-precision denylist for things categorize() might miss
  const HARD_SKIP = /PAYPAL INST XFER|PAYPAL TRANSFER|DISCOVER E-PAYMENT|CREDIT ONE|CHASE EPAY|CAPITAL ONE CRCARDPMT|JIJO|WHOP\*METAFY PURCHASE/i;

  const cutoff = monthsAgoKey(2); // last 3 months
  const groups: Record<string, { descriptions: Set<string>; charges: Txn[]; fullPattern: string }> = {};

  for (const t of txs) {
    if (t.amount >= 0) continue;
    if (monthKey(t.date) < cutoff) continue;
    if (HARD_SKIP.test(t.description)) continue;
    const { category } = categorize(t.description, t.amount);
    if (!SUB_CANDIDATE_CATEGORIES.has(category)) continue;
    if (isAlreadyMapped(t.description)) continue;

    const key = normalize(t.description);
    if (!key || key.length < 3) continue;

    if (!groups[key]) {
      groups[key] = {
        descriptions: new Set(),
        charges: [],
        fullPattern: key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      };
    }
    groups[key].descriptions.add(t.description);
    groups[key].charges.push(t);
  }

  const discovered: DiscoveredSub[] = [];
  for (const [key, g] of Object.entries(groups)) {
    const amounts = g.charges.map(c => Math.abs(c.amount));
    const uniqueMonths = new Set(g.charges.map(c => monthKey(c.date)));

    // Stronger pattern: recurring across 2+ months (high-confidence sub).
    // Weaker pattern: single charge categorized AS subscriptions by categorize() —
    //   surface it too so the deep scan covers annual subs / new-this-month subs.
    const isHighConfidence = g.charges.length >= 2 && uniqueMonths.size >= 2;
    const allInSubCategory = g.charges.every(c => categorize(c.description, c.amount).category === 'subscriptions');
    const isWeakConfidence = !isHighConfidence && g.charges.length >= 1 && allInSubCategory;

    if (!isHighConfidence && !isWeakConfidence) continue;

    const divisor = uniqueMonths.size >= 1 ? uniqueMonths.size : 1;
    const monthly = amounts.reduce((s, v) => s + v, 0) / divisor;
    const category = guessCategory(key);
    const last = g.charges.sort((a, b) => b.date.localeCompare(a.date))[0];

    discovered.push({
      suggestedMerchant: titleCase(key),
      suggestedPattern: key, // the normalized merchant word — e.g., "REPLIT" — which matches both forms
      suggestedCategory: category,
      monthlyAverage: monthly,
      chargeCount: g.charges.length,
      lastChargeDate: last.date,
      sampleDescriptions: Array.from(g.descriptions).slice(0, 3),
    });
  }

  return discovered.sort((a, b) => b.monthlyAverage - a.monthlyAverage);
}

function titleCase(s: string): string {
  return s.toLowerCase().split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function guessCategory(merchant: string): SubCategory {
  const m = merchant.toUpperCase();
  if (/OPENAI|ANTHROPIC|CLAUDE|REPLIT|MIDJOURNEY|CURSOR|PERPLEXITY|GOOGLE AI|GEMINI/i.test(m)) return 'ai';
  if (/FIGMA|CANVA|ADOBE|SKETCH/i.test(m)) return 'design';
  if (/FITNESS|GYM|PELOTON|EQUINOX/i.test(m)) return 'gym';
  if (/NETFLIX|HULU|SPOTIFY|PRIME VIDEO|DISNEY|HBO|MAX|YOUTUBE|APPLE MUSIC|PATREON/i.test(m)) return 'entertainment';
  if (/CLOUDFLARE|AWS|HEROKU|VERCEL|NAMECHEAP|DIGITAL OCEAN/i.test(m)) return 'cloud';
  if (/GITHUB|GITLAB|REPLIT|LINEAR|NOTION|SLACK|JETBRAINS|WISPR/i.test(m)) return 'dev';
  if (/WHOP|ETSY|SHOPIFY/i.test(m)) return 'commerce';
  return 'misc';
}
