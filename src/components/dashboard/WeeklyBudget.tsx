'use client';

import { useState, useMemo } from 'react';
import type { Transaction, Profile } from '../../lib/data';
import { getCategoryInfo, type Category } from '../../lib/categories';

interface WeeklyProjectionProps {
  transactions: Transaction[];
  paySchedule: string[];
  underBudgetStreak?: number;
}

const EXCLUDED: Category[] = ['transfer', 'debt-payoff', 'income'];

function getWeekRange(offset: number): { start: Date; end: Date; label: string } {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1) + offset * 7);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { start: monday, end: sunday, label: `${fmt(monday)} – ${fmt(sunday)}` };
}

function dateStr(d: Date) {
  return d.toISOString().split('T')[0];
}

function getPaydayInWeek(weekStart: Date, weekEnd: Date, paySchedule: string[]): string | null {
  const startStr = dateStr(weekStart);
  const endStr = dateStr(weekEnd);
  return paySchedule.find(d => d >= startStr && d <= endStr) || null;
}

export default function WeeklyBudget({ transactions, paySchedule, underBudgetStreak }: WeeklyProjectionProps) {
  const [tab, setTab] = useState<'this' | 'next'>('this');
  const [expandedCategory, setExpandedCategory] = useState<Category | null>(null);

  const thisWeek = useMemo(() => getWeekRange(0), []);
  const nextWeek = useMemo(() => getWeekRange(1), []);
  const week = tab === 'this' ? thisWeek : nextWeek;

  const today = new Date();
  const dayOfWeek = today.getDay() === 0 ? 7 : today.getDay();
  const daysLeft = tab === 'this' ? 7 - dayOfWeek : 7;

  // Payday info for the displayed week
  const paydayInWeek = useMemo(
    () => getPaydayInWeek(week.start, week.end, paySchedule),
    [week, paySchedule]
  );

  // Transactions for the displayed week
  // Include transactions up to 1 day past the week end to capture next-day Chase posts
  const weekTx = useMemo(() => {
    const startStr = dateStr(week.start);
    const dayAfterEnd = new Date(week.end);
    dayAfterEnd.setDate(dayAfterEnd.getDate() + 1);
    const endStr = dateStr(dayAfterEnd);
    return transactions.filter(t =>
      t.date >= startStr && t.date <= endStr && t.amount < 0 && !EXCLUDED.includes(t.category)
    );
  }, [transactions, week]);

  const spentSoFar = weekTx.reduce((s, t) => s + Math.abs(t.amount), 0);

  // Past completed weeks for average
  const pastWeeks = useMemo(() => {
    const weeks: number[] = [];
    for (let w = 1; w <= 3; w++) {
      const wk = getWeekRange(-w);
      const startStr = dateStr(wk.start);
      const endStr = dateStr(wk.end);
      const total = transactions
        .filter(t => t.date >= startStr && t.date <= endStr && t.amount < 0 && !EXCLUDED.includes(t.category))
        .reduce((s, t) => s + Math.abs(t.amount), 0);
      if (total > 0) weeks.push(total);
    }
    return weeks;
  }, [transactions]);

  const avgWeeklySpend = pastWeeks.length > 0
    ? pastWeeks.reduce((a, b) => a + b, 0) / pastWeeks.length
    : spentSoFar || 500;

  const avgDailySpend = avgWeeklySpend / 7;

  // For this week: project remaining. For next week: project full week.
  const projectedRemaining = tab === 'this' ? avgDailySpend * daysLeft : 0;
  const projectedTotal = tab === 'this'
    ? spentSoFar + projectedRemaining
    : avgWeeklySpend; // next week = full avg projection

  // Category breakdown for this week (actual), or avg breakdown for next week
  const categorySpent = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const t of weekTx) {
      totals[t.category] = (totals[t.category] || 0) + Math.abs(t.amount);
    }
    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, amount]) => ({ category: cat as Category, amount }));
  }, [weekTx]);

  // Average category breakdown from past weeks for next week projection
  const avgCategoryBreakdown = useMemo(() => {
    const totals: Record<string, number> = {};
    let weekCount = 0;
    for (let w = 1; w <= 3; w++) {
      const wk = getWeekRange(-w);
      const startStr = dateStr(wk.start);
      const endStr = dateStr(wk.end);
      const weekTxs = transactions.filter(t =>
        t.date >= startStr && t.date <= endStr && t.amount < 0 && !EXCLUDED.includes(t.category)
      );
      if (weekTxs.length > 0) {
        weekCount++;
        for (const t of weekTxs) {
          totals[t.category] = (totals[t.category] || 0) + Math.abs(t.amount);
        }
      }
    }
    if (weekCount === 0) return [];
    return Object.entries(totals)
      .map(([cat, total]) => ({ category: cat as Category, amount: total / weekCount }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions]);

  const displayCategories = tab === 'this' ? categorySpent : avgCategoryBreakdown;

  // Tips for this week
  const tips = useMemo(() => {
    if (tab === 'next') return [];
    const recs: string[] = [];
    const fastFood = categorySpent.find(c => c.category === 'food-fast-food');
    if (fastFood && fastFood.amount > 30) {
      recs.push(`Already $${fastFood.amount.toFixed(0)} on fast food — cook or skip Taco Bell the rest of the week`);
    }
    const gas = categorySpent.find(c => c.category === 'gas');
    if (gas && gas.amount > 50) {
      recs.push(`$${gas.amount.toFixed(0)} on gas already — you're covered for the week`);
    } else if (!gas && dayOfWeek >= 3) {
      recs.push('No gas fill yet — you might need one before the weekend');
    }
    const delivery = categorySpent.find(c => c.category === 'food-delivery');
    if (delivery) {
      recs.push(`$${delivery.amount.toFixed(0)} on delivery — pick up instead to save`);
    }
    const groceries = categorySpent.find(c => c.category === 'food-groceries');
    if (groceries && groceries.amount > 50) {
      recs.push('Big grocery run done — you should be set on food');
    }
    if (daysLeft <= 2 && spentSoFar < avgWeeklySpend * 0.7) {
      recs.push('Under your usual pace — good week!');
    }
    if (projectedTotal > avgWeeklySpend * 1.2) {
      recs.push(`Tracking ${((projectedTotal / avgWeeklySpend - 1) * 100).toFixed(0)}% above your average — try to hold off on non-essentials`);
    }
    if (recs.length === 0) recs.push('On track — keep it up');
    return recs;
  }, [tab, categorySpent, dayOfWeek, daysLeft, spentSoFar, projectedTotal, avgWeeklySpend]);

  // Next week recommendations
  const nextWeekTips = useMemo(() => {
    if (tab !== 'next') return [];
    const recs: string[] = [];
    recs.push(`Based on your average, expect to spend ~$${avgWeeklySpend.toFixed(0)} this week`);
    const gasAvg = avgCategoryBreakdown.find(c => c.category === 'gas');
    if (gasAvg && gasAvg.amount > 30) {
      recs.push(`You typically spend ~$${gasAvg.amount.toFixed(0)}/wk on gas for the commute`);
    }
    const foodTotal = avgCategoryBreakdown
      .filter(c => c.category.startsWith('food-'))
      .reduce((s, c) => s + c.amount, 0);
    if (foodTotal > 0) {
      recs.push(`Food usually runs ~$${foodTotal.toFixed(0)}/wk — meal prep could cut this`);
    }
    return recs;
  }, [tab, avgWeeklySpend, avgCategoryBreakdown]);

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const isNext = tab === 'next';

  return (
    <div className="card">
      {/* Tabs */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex bg-[rgba(0,255,65,0.04)] rounded-sm p-0.5">
          <button
            onClick={() => setTab('this')}
            className={`px-3 py-1.5 text-xs rounded-md transition-all duration-200 ${tab === 'this' ? 'bg-[#00CC33] text-white font-medium' : 'text-[#555] hover:text-[#8a8a8a]'}`}
          >
            This Week
            {underBudgetStreak && underBudgetStreak > 0 && tab === 'this' && (
              <span className="ml-1.5 badge-pill badge-success text-[9px] font-mono">
                {underBudgetStreak}w streak
              </span>
            )}
          </button>
          <button
            onClick={() => setTab('next')}
            className={`px-3 py-1.5 text-xs rounded-md transition-all duration-200 ${tab === 'next' ? 'bg-[#00CC33] text-white font-medium' : 'text-[#555] hover:text-[#8a8a8a]'}`}
          >
            Next Week
          </button>
        </div>
        <span className="text-[10px] text-[#555]">{week.label}</span>
      </div>

      {/* Day indicator */}
      {!isNext && (
        <p className="text-[10px] text-[#555] mb-4">
          {dayNames[dayOfWeek - 1]} — {daysLeft} day{daysLeft !== 1 ? 's' : ''} left
        </p>
      )}
      {isNext && <div className="mb-4" />}

      {/* Payday banner */}
      {paydayInWeek && (
        <div className="mb-4 p-3 bg-[rgba(0,255,65,0.06)] border border-[rgba(0,255,65,0.3)] rounded-sm">
          <div className="flex items-center gap-2">
            <span className="text-[#00FF41] text-sm font-bold">$</span>
            <div>
              <p className="text-xs text-[#00FF41] font-medium">
                Payday {isNext ? '' : 'this week '}— {new Date(paydayInWeek).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
              </p>
              <p className="text-[10px] text-[#555]">~$2,713 take-home hitting your account</p>
            </div>
          </div>
        </div>
      )}

      {/* Spent / Projected */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {!isNext ? (
          <>
            <div className="bg-[rgba(0,255,65,0.04)] rounded-sm p-3 border border-[rgba(0,255,65,0.15)]">
              <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider">Spent so far</p>
              <p className="text-2xl font-bold font-mono text-[#FF0033]">${spentSoFar.toFixed(0)}</p>
              <p className="text-[10px] text-[#555] mt-0.5">{weekTx.length} transactions</p>
            </div>
            <div className="bg-[rgba(0,255,65,0.04)] rounded-sm p-3 border border-[rgba(0,255,65,0.15)]">
              <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider">Projected total</p>
              <p className="text-2xl font-bold font-mono text-[#FFB800]">${projectedTotal.toFixed(0)}</p>
              <p className="text-[10px] text-[#555] mt-0.5">~${projectedRemaining.toFixed(0)} more expected</p>
            </div>
          </>
        ) : (
          <>
            <div className="bg-[rgba(0,255,65,0.04)] rounded-sm p-3 border border-[rgba(0,255,65,0.15)]">
              <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider">Projected spend</p>
              <p className="text-2xl font-bold font-mono text-[#FFB800]">${avgWeeklySpend.toFixed(0)}</p>
              <p className="text-[10px] text-[#555] mt-0.5">Based on your avg week</p>
            </div>
            <div className="bg-[rgba(0,255,65,0.04)] rounded-sm p-3 border border-[rgba(0,255,65,0.15)]">
              <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider">Daily average</p>
              <p className="text-2xl font-bold font-mono text-[#8a8a8a]">${avgDailySpend.toFixed(0)}</p>
              <p className="text-[10px] text-[#555] mt-0.5">per day typical</p>
            </div>
          </>
        )}
      </div>

      {/* Average context bar (this week only) */}
      {!isNext && (
        <div className="mb-4 p-2.5 bg-[rgba(0,255,65,0.04)] rounded-sm border border-[rgba(0,255,65,0.15)]">
          <div className="flex justify-between items-center">
            <span className="text-[10px] text-[#555]">Your avg week</span>
            <span className="text-xs font-mono text-[#8a8a8a]">${avgWeeklySpend.toFixed(0)}</span>
          </div>
          <div className="h-1.5 bg-[#111] rounded-full overflow-hidden mt-1.5">
            <div
              className={`h-full rounded-full transition-all ${
                spentSoFar > avgWeeklySpend ? 'bg-[#FF0033]' : spentSoFar > avgWeeklySpend * 0.7 ? 'bg-[#FFB800]' : 'bg-[#00FF41]'
              }`}
              style={{ width: `${Math.min(100, (spentSoFar / avgWeeklySpend) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Category breakdown */}
      {displayCategories.length > 0 && (
        <div className="mb-4">
          <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider mb-2">
            {isNext ? 'Expected breakdown' : 'Where it went'}
          </p>
          <div className="space-y-0.5">
            {displayCategories.slice(0, 6).map(({ category, amount }) => {
              const info = getCategoryInfo(category);
              const isExpanded = expandedCategory === category && !isNext;
              const categoryTxs = weekTx.filter(t => t.category === category);
              return (
                <div key={category}>
                  <button
                    onClick={() => !isNext && setExpandedCategory(isExpanded ? null : category)}
                    className={`w-full flex items-center justify-between py-1.5 px-1 rounded-md transition-colors ${!isNext ? 'hover:bg-[rgba(0,255,65,0.06)] cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: info.color }} />
                      <span className="text-xs text-[#8a8a8a]">{info.label}</span>
                      {!isNext && categoryTxs.length > 1 && (
                        <span className="text-[9px] text-[#555]">({categoryTxs.length})</span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-[#8a8a8a]">
                      {isNext ? '~' : ''}${amount.toFixed(0)}
                    </span>
                  </button>
                  {isExpanded && (
                    <div className="ml-5 mb-1.5 space-y-1 border-l border-[rgba(0,255,65,0.15)] pl-3">
                      {categoryTxs.map((t, i) => (
                        <div key={i} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#555]">{new Date(t.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                            <span className="text-[11px] text-[#999] truncate max-w-[140px]">{t.description}</span>
                          </div>
                          <span className="text-[11px] font-mono text-[#8a8a8a]">${Math.abs(t.amount).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tips */}
      {(tips.length > 0 || nextWeekTips.length > 0) && (
        <div className="space-y-2">
          <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider">
            {isNext ? 'What to expect' : 'Tips for the rest of the week'}
          </p>
          {(isNext ? nextWeekTips : tips).map((tip, i) => (
            <div key={i} className="flex gap-2 items-start">
              <span className={`text-xs mt-0.5 ${isNext ? 'text-[#33FF66]' : 'text-[#FFB800]'}`}>*</span>
              <p className="text-xs text-[#8a8a8a]">{tip}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
