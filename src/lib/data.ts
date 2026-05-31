import { categorize, getCategoryInfo, type Category } from './categories';
import { DATA_START_DATE, classifyAccount } from './config';

// Static imports kept for backwards compat with pages that call getTransactions() directly
import staticTransactionsData from '../data/transactions.json';
import staticGoalsData from '../data/goals.json';
import staticProfileData from '../data/profile.json';

export interface Transaction {
  date: string;
  description: string;
  type: string;
  amount: number;
  balance: number | null;
  pending?: boolean;
  category: Category;
  autoCategorized: boolean;
  account: string;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  icon: string;
  color: string;
  priority: number;
  deadline?: string;
  perPaycheckAllocation: number;
  notes: string;
}

export interface Profile {
  name: string;
  employer: string;
  startDate: string;
  annualSalary: number;
  hourlyRate: number;
  taxRate: number;
  lastPaycheck: { date: string; gross: number; net: number; hours: number };
  nextPayday: string;
  paySchedule: string[];
  sideIncome: { source: string; monthlyAverage: number };
  fixedExpenses: Record<string, { name: string; amount: number; frequency: string; note?: string }>;
  commute?: { from: string; to: string; roundTripMiles: number; workDaysPerWeek: number; mpg: number; gasPrice: number };
  retirement401k?: { percent: number; type: string; note?: string };
  nextPaycheckProjection?: {
    date: string;
    hourlyRate: number;
    estimatedHours: number;
    estimatedGross: number;
    estimatedNet: number;
    note?: string;
  };
  /** Extra description substrings that identify YOUR paychecks (employer name is matched automatically). */
  paycheckPatterns?: string[];
  /** Description substrings that identify side-income deposits (optional — income-category deposits count by default). */
  sideIncomePatterns?: string[];
}

// Categories to exclude from spending analysis
const EXCLUDED_FROM_SPENDING: Category[] = ['transfer', 'debt-payoff', 'income'];

// --- Runtime data processing functions (take raw data as param) ---

export interface RawAccount {
  name: string;
  currentBalance: number;
  type?: string;
  subtype?: string;
  institution?: string;
  transactions: Array<{ date: string; description: string; type: string; amount: number; balance: number | null; pending?: boolean; category?: string; auto?: boolean }>;
}

export interface RawTransactionsData {
  lastUpdated: string;
  accounts: Record<string, RawAccount>;
}

/**
 * Builds a regex that matches the user's paychecks: their employer name plus any
 * extra patterns they configured, plus common payroll keywords. Used so paycheck
 * vs. side-income detection works for anyone, not one hardcoded employer.
 */
function paycheckRegex(profile: Pick<Profile, 'employer' | 'paycheckPatterns'>): RegExp {
  const parts = [
    ...(profile.paycheckPatterns ?? []),
    profile.employer,
    'PAYROLL', 'DIRECT DEP', 'DIR DEP', 'DIRECT DEPOSIT',
  ].filter((p): p is string => Boolean(p && p.trim()));
  const escaped = parts.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(escaped.join('|'), 'i');
}

export function processTransactions(rawData: RawTransactionsData): Transaction[] {
  const allTx: Transaction[] = [];
  for (const [accountId, account] of Object.entries(rawData.accounts)) {
    for (const tx of account.transactions) {
      if (tx.date < DATA_START_DATE) continue;
      const cat = categorize(tx.description, tx.amount);
      allTx.push({
        ...tx,
        category: cat.category,
        autoCategorized: cat.auto,
        account: accountId,
      });
    }
  }
  return allTx.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/** Account ids classified as savings — drives the savings goal + cash-flow "saved" bucket. */
export function getSavingsAccountIds(rawData: RawTransactionsData): string[] {
  return Object.entries(rawData.accounts ?? {})
    .filter(([id, acct]) => classifyAccount(id, acct) === 'savings')
    .map(([id]) => id);
}

export function processGoals(
  rawGoals: { goals: Goal[] },
  rawTransactions: RawTransactionsData,
): Goal[] {
  const goals = structuredClone(rawGoals.goals) as Goal[];
  const { savings } = processAccountBalances(rawTransactions);
  // The primary savings goal tracks the live savings-account balance.
  const savingsGoal = goals.find(g => g.id === 'savings') ?? goals[0];
  if (savingsGoal && savings > 0) {
    savingsGoal.saved = savings;
  }
  return goals;
}

export function processAccountBalance(rawData: RawTransactionsData): number {
  const { total } = processAccountBalances(rawData);
  return total;
}

export function processAccountBalances(
  rawData: RawTransactionsData,
): { checking: number; savings: number; total: number } {
  const accounts = rawData.accounts ?? {};
  let checking = 0;
  let savings = 0;
  for (const [id, acct] of Object.entries(accounts)) {
    const cls = classifyAccount(id, acct);
    if (cls === 'savings') savings += acct.currentBalance;
    else if (cls === 'checking') checking += acct.currentBalance;
    // credit / investment are excluded from the cash net-worth total
  }
  return { checking, savings, total: checking + savings };
}

export function processExpenses(transactions: Transaction[]): Transaction[] {
  return transactions.filter(t => t.amount < 0 && !EXCLUDED_FROM_SPENDING.includes(t.category));
}

export function processIncome(transactions: Transaction[]): Transaction[] {
  return transactions.filter(t => t.amount > 0 && t.category === 'income');
}

export function processCategoryTotals(transactions: Transaction[]): Record<Category, number> {
  const totals = {} as Record<Category, number>;
  for (const t of transactions) {
    if (t.amount < 0 && !EXCLUDED_FROM_SPENDING.includes(t.category)) {
      totals[t.category] = (totals[t.category] || 0) + Math.abs(t.amount);
    }
  }
  return totals;
}

export function processCashFlowData(transactions: Transaction[], rawData: RawTransactionsData): SankeyData {
  const profile = staticProfileData as unknown as Profile;
  const isPaycheck = paycheckRegex(profile);

  const incomeSources: Record<string, { label: string; emoji: string; total: number }> = {};
  for (const t of transactions) {
    if (t.amount <= 0) continue;
    let source: string;
    let emoji: string;
    if (isPaycheck.test(t.description)) { source = 'Paychecks'; emoji = '\u{1F4BC}'; }
    else if (t.category === 'income') { source = 'Side Income'; emoji = '\u{1F310}'; }
    else if (t.category === 'zelle') { source = 'Transfers In'; emoji = '\u{1F4B8}'; }
    else continue;

    if (!incomeSources[source]) incomeSources[source] = { label: source, emoji, total: 0 };
    incomeSources[source].total += t.amount;
  }

  const groupTotals: Record<string, number> = {};
  const catTotals: Record<string, { amount: number; group: string }> = {};
  for (const t of transactions) {
    if (t.amount >= 0 || EXCLUDED_FROM_SPENDING.includes(t.category)) continue;
    const info = getCategoryInfo(t.category);
    const amount = Math.abs(t.amount);
    groupTotals[info.group] = (groupTotals[info.group] || 0) + amount;
    if (!catTotals[t.category]) catTotals[t.category] = { amount: 0, group: info.group };
    catTotals[t.category].amount += amount;
  }

  const totalIncome = Object.values(incomeSources).reduce((s, v) => s + v.total, 0);
  const totalSpending = Object.values(groupTotals).reduce((s, v) => s + v, 0);
  const { savings: actualSavings } = processAccountBalances(rawData);
  const savings = actualSavings > 0 ? actualSavings : Math.max(0, totalIncome - totalSpending);

  const nodes: SankeyData['nodes'] = [];
  const links: SankeyData['links'] = [];

  const sortedSources = Object.entries(incomeSources).sort((a, b) => b[1].total - a[1].total);
  for (const [, src] of sortedSources) {
    nodes.push({ name: `${src.emoji} ${src.label}`, color: '#00FF41' });
  }

  const incomeIdx = nodes.length;
  nodes.push({ name: 'Income', color: '#00FF41' });

  for (let i = 0; i < sortedSources.length; i++) {
    links.push({ source: i, target: incomeIdx, value: sortedSources[i][1].total, color: '#00FF41' });
  }

  if (savings > 0) {
    const savingsIdx = nodes.length;
    nodes.push({ name: '\u{1F4B0} Savings', color: '#00FF41' });
    links.push({ source: incomeIdx, target: savingsIdx, value: savings, color: '#00FF41' });
  }

  const sortedGroups = Object.entries(groupTotals).sort((a, b) => b[1] - a[1]);
  const groupIndexMap: Record<string, number> = {};
  for (const [group, total] of sortedGroups) {
    const idx = nodes.length;
    groupIndexMap[group] = idx;
    nodes.push({ name: group, color: '#8a8a8a' });
    links.push({ source: incomeIdx, target: idx, value: total });
  }

  const sortedCats = Object.entries(catTotals).sort((a, b) => b[1].amount - a[1].amount);
  for (const [cat, data] of sortedCats) {
    const info = getCategoryInfo(cat as Category);
    const catIdx = nodes.length;
    nodes.push({ name: `${info.emoji} ${info.label}`, color: info.color });
    const groupIdx = groupIndexMap[data.group];
    if (groupIdx !== undefined) {
      links.push({ source: groupIdx, target: catIdx, value: data.amount, color: info.color });
    }
  }

  return { nodes, links };
}

// --- Legacy static functions (for pages that import directly) ---

export function getTransactions(): Transaction[] {
  return processTransactions(staticTransactionsData as unknown as RawTransactionsData);
}

export function getGoals(): Goal[] {
  return processGoals(staticGoalsData as { goals: Goal[] }, staticTransactionsData as unknown as RawTransactionsData);
}

export function getProfile(): Profile {
  return staticProfileData as unknown as Profile;
}

export function getLastUpdated(): string {
  return staticTransactionsData.lastUpdated;
}

export function getAccountBalance(): number {
  return processAccountBalance(staticTransactionsData as unknown as RawTransactionsData);
}

export function getAccountBalances(): { checking: number; savings: number; total: number } {
  return processAccountBalances(staticTransactionsData as unknown as RawTransactionsData);
}

export function getExpenses(transactions: Transaction[]): Transaction[] {
  return processExpenses(transactions);
}

export function getIncome(transactions: Transaction[]): Transaction[] {
  return processIncome(transactions);
}

/**
 * Best net-paycheck estimate for the NEXT paycheck.
 * Strategy (newest data wins): average the last 2 real paycheck deposits, else
 * fall back to profile.nextPaycheckProjection, else profile.lastPaycheck.net.
 */
export function getProjectedPaycheckNet(profile: Profile, transactions?: Transaction[]): number {
  if (transactions?.length) {
    const isPaycheck = paycheckRegex(profile);
    const recent = transactions
      .filter(t => t.amount > 0 && isPaycheck.test(t.description))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 2);
    if (recent.length >= 1) {
      const avg = recent.reduce((s, t) => s + t.amount, 0) / recent.length;
      if (avg > 0) return avg;
    }
  }
  const proj = profile.nextPaycheckProjection;
  if (proj?.estimatedNet && proj.date) {
    const projDate = new Date(proj.date + 'T12:00:00').getTime();
    if (projDate >= Date.now()) return proj.estimatedNet;
  }
  return profile.lastPaycheck?.net ?? 0;
}

/**
 * Next future paycheck date by walking profile.paySchedule, falling back to
 * profile.nextPayday. Never goes stale as long as paySchedule has future dates.
 */
export function getNextPayday(profile: Profile, now: Date = new Date()): string {
  const todayStr = now.toISOString().slice(0, 10);
  if (profile.paySchedule?.length) {
    const next = profile.paySchedule.find(d => d >= todayStr);
    if (next) return next;
  }
  return profile.nextPayday;
}

/**
 * Side income from the last 90 days of transactions: income-category deposits
 * that aren't paychecks (plus any configured sideIncomePatterns). Returns the
 * higher of (rolling 3-mo avg, profile.sideIncome.monthlyAverage).
 */
export function getSideIncomeMonthly(profile: Profile, transactions?: Transaction[]): number {
  const stated = profile.sideIncome?.monthlyAverage ?? 0;
  if (!transactions?.length) return stated;

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 90);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  const isPaycheck = paycheckRegex(profile);
  const sidePatterns = profile.sideIncomePatterns?.length
    ? new RegExp(profile.sideIncomePatterns.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i')
    : null;

  const sideTxns = transactions.filter(t => {
    if (t.amount <= 0) return false;
    if (t.date < cutoffStr) return false;
    if (isPaycheck.test(t.description)) return false;       // salary, not side income
    if (/INTEREST PAYMENT/i.test(t.description)) return false;
    if (t.amount < 50) return false;                         // filter noise
    return sidePatterns ? sidePatterns.test(t.description) : t.category === 'income';
  });

  if (!sideTxns.length) return stated;

  const total = sideTxns.reduce((s, t) => s + t.amount, 0);
  const rollingMonthly = total / 3; // 90 days ≈ 3 months
  return Math.max(rollingMonthly, stated);
}

export function getTransactionsInRange(transactions: Transaction[], startDate: string, endDate: string): Transaction[] {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  return transactions.filter(t => {
    const d = new Date(t.date).getTime();
    return d >= start && d <= end;
  });
}

export function getThisMonthTransactions(transactions: Transaction[]): Transaction[] {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
  return getTransactionsInRange(transactions, start, end);
}

export function getCategoryTotals(transactions: Transaction[]): Record<Category, number> {
  return processCategoryTotals(transactions);
}

export interface SankeyData {
  nodes: { name: string; emoji?: string; color?: string }[];
  links: { source: number; target: number; value: number; color?: string }[];
}

export function getCashFlowData(transactions: Transaction[]): SankeyData {
  return processCashFlowData(transactions, staticTransactionsData as unknown as RawTransactionsData);
}
