import type { Profile, Goal, Transaction } from './data';
import type { Category } from './categories';
import { DATA_START_DATE } from './config';

// Categories excluded from "spending" when computing no-spend days
const NO_SPEND_EXCLUDED: Category[] = ['transfer', 'debt-payoff', 'income', 'subscriptions'];

// Categories excluded from week/day spending totals (transfers + debt aren't "spend")
const SPEND_EXCLUDED: Category[] = ['transfer', 'debt-payoff', 'income'];

// Only count data from this date onward (matches data.ts / config)
const DATA_START = DATA_START_DATE;

// Local-date ISO string (YYYY-MM-DD) — avoids UTC skew from toISOString()
function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Start of current week — Monday (getMondayOfWeek is defined below and used here too).
// Weeks are Mon–Sun inclusive.
function startOfWeek(d: Date): Date {
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diff = day === 0 ? 6 : day - 1; // back up to Monday
  const mon = new Date(d);
  mon.setHours(0, 0, 0, 0);
  mon.setDate(mon.getDate() - diff);
  return mon;
}

export interface NoSpendStreak {
  current: number;
  best: number;
  todayIsNoSpend: boolean;
  last30: boolean[];
}

export interface UnderBudgetWeekStreak {
  current: number;
  best: number;
  weekHistory: { label: string; spent: number; underBudget: boolean }[];
}

export interface MilestoneInfo {
  goalName: string;
  milestone: number;
  saved: number;
  remaining: number;
  percent: number;
}

export interface Badge {
  id: string;
  name: string;
  icon: string;
  description: string;
  earned: boolean;
}

export function estimatePaycheck(hours: number, profile: Profile): { gross: number; net: number } {
  const gross = hours * profile.hourlyRate;
  const pretax401k = profile.retirement401k ? gross * (profile.retirement401k.percent / 100) : 0;
  const taxable = gross - pretax401k;
  const net = taxable * (1 - profile.taxRate);
  return { gross, net };
}

export function daysUntilPayday(nextPayday: string): number {
  const now = new Date();
  // Anchor to local noon so UTC parsing + TZ offsets don't off-by-one
  const payday = new Date(nextPayday + 'T12:00:00');
  const diff = payday.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function monthlyTakeHome(profile: Profile): number {
  // Semi-monthly = exactly 2 paychecks/month (15th + last day)
  const paycheck = estimatePaycheck(80, profile);
  return paycheck.net * 2;
}

export function totalMonthlyIncome(profile: Profile): number {
  return monthlyTakeHome(profile) + profile.sideIncome.monthlyAverage;
}

export function totalFixedExpenses(profile: Profile): number {
  return Object.values(profile.fixedExpenses).reduce((sum, e) => sum + e.amount, 0);
}

export function monthlySurplus(profile: Profile, monthlySpending: number): number {
  return totalMonthlyIncome(profile) - monthlySpending;
}

export function goalProjection(goal: Goal, monthlySavings: number): Date | null {
  if (monthlySavings <= 0) return null;
  const remaining = goal.target - goal.saved;
  if (remaining <= 0) return new Date();
  const months = remaining / monthlySavings;
  const projected = new Date();
  projected.setMonth(projected.getMonth() + Math.ceil(months));
  return projected;
}

export function goalPerPaycheckToDate(goal: Goal, deadline: string, paySchedule?: string[]): number {
  const remaining = goal.target - goal.saved;
  if (remaining <= 0) return 0;
  const todayStr = toLocalDateStr(new Date());
  // Prefer the actual pay schedule — count future paydays on or before deadline
  if (paySchedule && paySchedule.length > 0) {
    const paychecksLeft = paySchedule.filter(d => d > todayStr && d <= deadline).length;
    if (paychecksLeft <= 0) return remaining;
    return Math.ceil(remaining / paychecksLeft);
  }
  // Fallback: semi-monthly = 2/month
  const end = new Date(deadline + 'T12:00:00');
  const now = new Date();
  const monthsLeft = (end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
  const paychecksLeft = monthsLeft * 2;
  if (paychecksLeft <= 0) return remaining;
  return Math.ceil(remaining / paychecksLeft);
}

export function commuteMonthlyGasCost(profile: Profile): number {
  const c = profile.commute;
  if (!c || !c.mpg) return 0;
  const dailyCost = (c.roundTripMiles / c.mpg) * c.gasPrice;
  return dailyCost * c.workDaysPerWeek * 4.33;
}

/**
 * Days until a goal's deadline. Returns null when no goal has a deadline, so the
 * UI can hide the countdown rather than invent a date.
 */
export function daysUntilDeadline(goals: Goal[]): number | null {
  const dated = goals.find(g => g.deadline);
  if (!dated?.deadline) return null;
  const now = new Date();
  const target = new Date(dated.deadline + 'T12:00:00');
  const diff = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function daysSinceLastPurchase(transactions: Transaction[], merchantPattern: RegExp): number | null {
  const match = transactions.find(t => merchantPattern.test(t.description) && t.amount < 0);
  if (!match) return null;
  const now = new Date();
  const last = new Date(match.date);
  return Math.floor((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
}

// Mon–Sun range for a given date (default today). Returns YYYY-MM-DD strings.
// offsetWeeks: 0 = this week, -1 = last week, -2 = two weeks ago, etc.
export function currentWeekRange(d: Date = new Date(), offsetWeeks: number = 0): { startStr: string; endStr: string } {
  const base = new Date(d);
  base.setDate(base.getDate() + offsetWeeks * 7);
  const monday = startOfWeek(base);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  return { startStr: toLocalDateStr(monday), endStr: toLocalDateStr(sunday) };
}

// Mon–Sun week spend. Excludes transfers/debt/income — those aren't "spend".
export function spendingThisWeek(transactions: Transaction[], merchantPattern?: RegExp, offsetWeeks: number = 0): number {
  const { startStr, endStr } = currentWeekRange(new Date(), offsetWeeks);
  return transactions
    .filter(t => {
      if (t.date < startStr || t.date > endStr) return false;
      if (t.amount >= 0) return false;
      if (SPEND_EXCLUDED.includes(t.category)) return false;
      if (merchantPattern) return merchantPattern.test(t.description);
      return true;
    })
    .reduce((sum, t) => sum + Math.abs(t.amount), 0);
}

export function dailySpendingLast30(transactions: Transaction[]): { date: string; amount: number }[] {
  const now = new Date();
  const days: { date: string; amount: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = toLocalDateStr(d);
    const dayTotal = transactions
      .filter(t => t.date === dateStr && t.amount < 0 && !SPEND_EXCLUDED.includes(t.category))
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
    days.push({ date: dateStr, amount: parseFloat(dayTotal.toFixed(2)) });
  }
  return days;
}

// Mon–Sun weeks, most recent `weeks` weeks ending with current week.
export function weeklySpending(transactions: Transaction[], weeks: number = 4): { week: string; amount: number }[] {
  const currentMon = startOfWeek(new Date());
  const result: { week: string; amount: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = new Date(currentMon);
    weekStart.setDate(weekStart.getDate() - i * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    const startStr = toLocalDateStr(weekStart);
    const endStr = toLocalDateStr(weekEnd);
    const total = transactions
      .filter(t => t.date >= startStr && t.date <= endStr && t.amount < 0 && !SPEND_EXCLUDED.includes(t.category))
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const label = `${weekStart.getMonth() + 1}/${weekStart.getDate()}`;
    result.push({ week: label, amount: parseFloat(total.toFixed(2)) });
  }
  return result;
}

// ────────────────────────────────────
// Streaks, milestones & badges
// ────────────────────────────────────

function toDateStr(d: Date): string {
  return toLocalDateStr(d);
}

function isNoSpendDay(dateStr: string, transactions: Transaction[]): boolean {
  return !transactions.some(
    t => t.date === dateStr && t.amount < 0 && !NO_SPEND_EXCLUDED.includes(t.category)
  );
}

export function getNoSpendDayStreak(transactions: Transaction[]): NoSpendStreak {
  const today = new Date();
  const todayStr = toDateStr(today);
  const todayIsNoSpend = isNoSpendDay(todayStr, transactions);

  // last 30 days heatmap (true = no-spend, but days before DATA_START are not counted)
  const last30: boolean[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = toDateStr(d);
    // Days before data starts: show as "spent" (no false positives)
    last30.push(ds >= DATA_START ? isNoSpendDay(ds, transactions) : false);
  }

  // Walk backward for current streak — stop at DATA_START boundary
  let current = 0;
  for (let i = 0; i <= 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = toDateStr(d);
    if (ds < DATA_START) break;
    if (isNoSpendDay(ds, transactions)) {
      current++;
    } else {
      break;
    }
  }

  // Best streak since DATA_START
  let best = 0;
  let run = 0;
  const startD = new Date(DATA_START + 'T00:00:00');
  const totalDays = Math.ceil((today.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24));
  for (let i = totalDays; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const ds = toDateStr(d);
    if (ds < DATA_START) continue;
    if (isNoSpendDay(ds, transactions)) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }

  return { current, best, todayIsNoSpend, last30 };
}

function getMondayOfWeek(d: Date): Date {
  const day = d.getDay(); // 0=Sun
  const diff = day === 0 ? 6 : day - 1;
  const mon = new Date(d);
  mon.setDate(mon.getDate() - diff);
  mon.setHours(0, 0, 0, 0);
  return mon;
}

export function getUnderBudgetWeekStreak(
  transactions: Transaction[],
  weeklyBudget: number
): UnderBudgetWeekStreak {
  const today = new Date();
  const currentMonday = getMondayOfWeek(today);

  const weekHistory: { label: string; spent: number; underBudget: boolean }[] = [];

  // Go back 8 completed weeks (skip current incomplete week)
  // Only include weeks that start on or after DATA_START
  for (let w = 8; w >= 1; w--) {
    const weekStart = new Date(currentMonday);
    weekStart.setDate(weekStart.getDate() - w * 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    const startStr = toDateStr(weekStart);
    const endStr = toDateStr(weekEnd);

    // Skip weeks entirely before data started
    if (endStr < DATA_START) continue;

    const spent = transactions
      .filter(t => t.date >= startStr && t.date <= endStr && t.amount < 0 && !NO_SPEND_EXCLUDED.includes(t.category))
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);

    const label = `${weekStart.getMonth() + 1}/${weekStart.getDate()}`;
    weekHistory.push({ label, spent: parseFloat(spent.toFixed(2)), underBudget: spent <= weeklyBudget });
  }

  // Current streak: walk backward from most recent completed week
  let current = 0;
  for (let i = weekHistory.length - 1; i >= 0; i--) {
    if (weekHistory[i].underBudget) current++;
    else break;
  }

  // Best streak
  let best = 0;
  let run = 0;
  for (const wk of weekHistory) {
    if (wk.underBudget) { run++; best = Math.max(best, run); }
    else run = 0;
  }

  return { current, best, weekHistory };
}

const MILESTONES = [1000, 2000, 5000, 10000];

export function getNextMilestone(goals: Goal[]): MilestoneInfo | null {
  let nearest: MilestoneInfo | null = null;

  for (const goal of goals) {
    for (const ms of MILESTONES) {
      if (ms > goal.target) break;
      if (goal.saved >= ms) continue;
      const remaining = ms - goal.saved;
      if (!nearest || remaining < nearest.remaining) {
        nearest = {
          goalName: goal.name,
          milestone: ms,
          saved: goal.saved,
          remaining,
          percent: (goal.saved / ms) * 100,
        };
      }
      break; // only check the next unmet milestone per goal
    }
  }

  return nearest;
}

export function getBadges(
  transactions: Transaction[],
  goals: Goal[],
  weeklyBudget: number
): Badge[] {
  const noSpend = getNoSpendDayStreak(transactions);
  const underBudget = getUnderBudgetWeekStreak(transactions, weeklyBudget);

  const totalNoSpendDays = noSpend.last30.filter(Boolean).length;
  const hasUnderBudgetWeek = underBudget.weekHistory.some(w => w.underBudget);
  const has4ConsecUnderBudget = underBudget.best >= 4;
  const hasGoal1K = goals.some(g => g.saved >= 1000);
  const hasGoalHalfway = goals.some(g => g.saved >= g.target * 0.5);

  return [
    {
      id: 'first-no-spend',
      name: 'First No-Spend Day',
      icon: '🌱',
      description: 'Had at least 1 no-spend day',
      earned: totalNoSpendDays >= 1,
    },
    {
      id: 'week-warrior',
      name: 'Week Warrior',
      icon: '⚔️',
      description: '1 full week under budget',
      earned: hasUnderBudgetWeek,
    },
    {
      id: 'streak-master',
      name: 'Streak Master',
      icon: '🔥',
      description: '7-day no-spend streak',
      earned: noSpend.best >= 7,
    },
    {
      id: 'budget-boss',
      name: 'Budget Boss',
      icon: '👑',
      description: '4 consecutive under-budget weeks',
      earned: has4ConsecUnderBudget,
    },
    {
      id: 'first-1k',
      name: 'First $1K',
      icon: '💰',
      description: 'Any goal reaches $1,000 saved',
      earned: hasGoal1K,
    },
    {
      id: 'halfway-there',
      name: 'Halfway There',
      icon: '🏔️',
      description: 'Any goal reaches 50% of target',
      earned: hasGoalHalfway,
    },
  ];
}

export function moveOutSimulation(
  profile: Profile,
  rent: number,
  utilities: number,
  groceries: number,
  closerCommuteMiles: number
) {
  const currentSurplus = totalMonthlyIncome(profile) - totalFixedExpenses(profile);
  const currentGas = commuteMonthlyGasCost(profile);
  const mpg = profile.commute?.mpg || 28;
  const gasPrice = profile.commute?.gasPrice ?? 3.2;
  const workDays = profile.commute?.workDaysPerWeek ?? 5;
  const newGas = (closerCommuteMiles / mpg) * gasPrice * workDays * 4.33;
  const newExpenses = rent + utilities + groceries + totalFixedExpenses(profile) + newGas;
  const newSurplus = totalMonthlyIncome(profile) - newExpenses;
  return {
    currentMonthlySurplus: currentSurplus,
    currentGasCost: currentGas,
    newGasCost: newGas,
    newMonthlyExpenses: newExpenses,
    newMonthlySurplus: newSurplus,
    surplusDrop: currentSurplus - newSurplus,
  };
}
