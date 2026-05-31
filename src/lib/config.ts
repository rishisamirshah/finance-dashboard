/**
 * Central template configuration.
 *
 * Everything that used to be hardcoded to one person's bank/employer lives here
 * so a new user only edits config + their own data files — never the app logic.
 */

// ── Branding ───────────────────────────────────────────────────────────────
// Override via NEXT_PUBLIC_APP_NAME (set in .env.local). Falls back to a
// neutral default so a fresh clone still looks finished.
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'Finance Dashboard';

// Short tag shown in the sidebar logo chip. Auto-derived from APP_NAME initials
// (max 2 chars) unless NEXT_PUBLIC_APP_SHORT is set.
export const APP_SHORT =
  process.env.NEXT_PUBLIC_APP_SHORT ||
  APP_NAME.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() ||
  'FD';

// ── Data window ──────────────────────────────────────────────────────────────
// Transactions before this date are ignored everywhere (spending, streaks,
// cash-flow). Default '2000-01-01' = effectively no floor, so a new user sees
// every transaction Teller returns. Set NEXT_PUBLIC_DATA_START_DATE (YYYY-MM-DD)
// to clip noisy pre-history (e.g. the day you opened the account).
export const DATA_START_DATE =
  process.env.NEXT_PUBLIC_DATA_START_DATE || '2000-01-01';

// ── Account classification ───────────────────────────────────────────────────
// The app buckets every linked account into one of these roles. Net worth =
// checking + savings; the savings bucket also drives the savings-goal progress.
export type AccountClass = 'checking' | 'savings' | 'credit' | 'investment';

export interface ClassifiableAccount {
  name?: string;
  type?: string;
  subtype?: string;
}

/**
 * Decide an account's role. Prefers an explicit `type`/`subtype` (Teller sends
 * these), then falls back to keyword heuristics on the id/name so demo data and
 * CSV imports without a type still classify correctly.
 */
export function classifyAccount(id: string, account: ClassifiableAccount = {}): AccountClass {
  const explicit = (account.type || '').toLowerCase();
  if (explicit === 'checking' || explicit === 'savings' || explicit === 'credit' || explicit === 'investment') {
    return explicit as AccountClass;
  }

  const hay = `${id} ${account.subtype ?? ''} ${account.type ?? ''} ${account.name ?? ''}`.toLowerCase();
  if (/sav|money[\s_-]?market|hysa/.test(hay)) return 'savings';
  if (/credit|card|visa|mastercard|amex/.test(hay)) return 'credit';
  if (/invest|brokerage|401|ira|roth|fund/.test(hay)) return 'investment';
  return 'checking';
}
