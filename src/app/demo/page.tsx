'use client';

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, AnimatePresence } from "framer-motion";
import { ArrowRight, TrendingUp, TrendingDown, Wallet, Flame, CheckCircle2, ChevronLeft, ChevronRight, PiggyBank } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import Link from "next/link";
import { getCategoryInfo, type Category } from "../../lib/categories";
import { dailySpendingLast30, daysUntilPayday, getNoSpendDayStreak, getUnderBudgetWeekStreak, spendingThisWeek } from "../../lib/calculations";
import { useDemoData as useFinanceData } from "../../lib/use-demo-data";
import { type Transaction } from "../../lib/data";
import { pageContainer, fadeUp } from "../../lib/animations";
import { SankeyDiagram } from "../../components/expenses/sankey-diagram";

/* ── Animated counter ── */
function Counter({ value, prefix = "", suffix = "", decimals = 0 }: { value: number; prefix?: string; suffix?: string; decimals?: number }) {
  const mv = useMotionValue(0);
  const spring = useSpring(mv, { stiffness: 55, damping: 16 });
  const [display, setDisplay] = useState("0");
  useEffect(() => {
    mv.set(value);
    return spring.on("change", v =>
      setDisplay(v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }))
    );
  }, [value]);
  return <>{prefix}{display}{suffix}</>;
}

/* ── Animated fill bar ── */
function FillBar({ pct, color = "hsl(var(--primary))", delay = 0.4 }: { pct: number; color?: string; delay?: number }) {
  return (
    <div className="h-1 bg-black/5 rounded-full overflow-hidden">
      <motion.div className="h-full rounded-full" style={{ backgroundColor: color }}
        initial={{ width: 0 }} animate={{ width: `${pct}%` }}
        transition={{ duration: 1.1, delay, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/* ── Premium card wrapper ── */
function PCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      variants={fadeUp}
      whileHover={{ y: -3, boxShadow: "0 16px 40px rgba(0,0,0,0.10)", transition: { duration: 0.18 } }}
      className={`card-premium bg-card ${className}`}
    >
      {children}
    </motion.div>
  );
}

/* ── Week helpers ── */
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getWeekEnd(weekStart: Date): Date {
  const d = new Date(weekStart);
  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);
  return d;
}

function formatWeekLabel(weekStart: Date): string {
  const weekEnd = getWeekEnd(weekStart);
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
  return `${weekStart.toLocaleDateString('en-US', opts)} – ${weekEnd.toLocaleDateString('en-US', opts)}`;
}

function getWeekNumber(weekStart: Date): string {
  const now = new Date();
  const currentWeekStart = getWeekStart(now);
  const diff = Math.round((currentWeekStart.getTime() - weekStart.getTime()) / (7 * 24 * 60 * 60 * 1000));
  if (diff === 0) return "This Week";
  if (diff === 1) return "Last Week";
  return `${diff} Weeks Ago`;
}

/* ── Weekly Expense Browser ── */
function WeeklyExpenseBrowser({ transactions, weeklyBudget }: { transactions: Transaction[]; weeklyBudget: number }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [expandedCat, setExpandedCat] = useState<string | null>(null);

  const currentWeekStart = useMemo(() => getWeekStart(new Date()), []);

  const weekStart = useMemo(() => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() - weekOffset * 7);
    return d;
  }, [currentWeekStart, weekOffset]);

  const weekEnd = useMemo(() => getWeekEnd(weekStart), [weekStart]);

  const weekTransactions = useMemo(() => {
    const startStr = weekStart.toISOString().split('T')[0];
    const endStr = weekEnd.toISOString().split('T')[0];
    return transactions.filter(t => {
      if (t.amount >= 0) return false;
      if (t.category === 'transfer' || t.category === 'debt-payoff' || t.category === 'income') return false;
      return t.date >= startStr && t.date <= endStr;
    });
  }, [transactions, weekStart, weekEnd]);

  const categoryBreakdown = useMemo(() => {
    const cats: Record<string, { info: ReturnType<typeof getCategoryInfo>; total: number; transactions: Transaction[] }> = {};
    for (const t of weekTransactions) {
      const info = getCategoryInfo(t.category);
      if (!cats[t.category]) cats[t.category] = { info, total: 0, transactions: [] };
      cats[t.category].total += Math.abs(t.amount);
      cats[t.category].transactions.push(t);
    }
    return Object.entries(cats).sort((a, b) => b[1].total - a[1].total);
  }, [weekTransactions]);

  const weekTotal = weekTransactions.reduce((s, t) => s + Math.abs(t.amount), 0);
  const budgetPct = Math.min(100, Math.round((weekTotal / weeklyBudget) * 100));
  const isOverBudget = weekTotal > weeklyBudget;

  // Don't let them go into the future
  const canGoForward = weekOffset > 0;
  // Don't go before Feb 16 2026
  const minDate = new Date('2026-02-16');
  const canGoBack = weekStart > minDate;

  return (
    <PCard className="lg:col-span-2">
      <div className="p-5">
        {/* Header with nav */}
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-semibold text-foreground">Weekly Expenses</h2>
          <div className="flex items-center gap-1">
            <button onClick={() => canGoBack && setWeekOffset(o => o + 1)} disabled={!canGoBack}
              className="p-1 rounded hover:bg-secondary disabled:opacity-30 transition-colors">
              <ChevronLeft className="h-4 w-4 text-muted-foreground" />
            </button>
            <button onClick={() => canGoForward && setWeekOffset(o => o - 1)} disabled={!canGoForward}
              className="p-1 rounded hover:bg-secondary disabled:opacity-30 transition-colors">
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold mb-1">{getWeekNumber(weekStart)}</p>
        <p className="text-xs text-muted-foreground mb-4">{formatWeekLabel(weekStart)}</p>

        {/* Budget bar */}
        <div className="flex justify-between text-[10px] text-muted-foreground mb-1.5">
          <span className="font-mono">${Math.round(weekTotal)} spent</span>
          <span className="font-mono">${Math.round(weeklyBudget)} budget</span>
        </div>
        <FillBar pct={budgetPct} color={isOverBudget ? '#ef4444' : 'hsl(var(--primary))'} delay={0.2} />
        <p className={`text-[11px] font-medium mt-1.5 mb-4 ${isOverBudget ? 'text-red-500' : 'text-emerald-600'}`}>
          {isOverBudget
            ? `$${Math.round(weekTotal - weeklyBudget)} over budget`
            : `$${Math.round(weeklyBudget - weekTotal)} remaining`}
        </p>

        {/* Category list */}
        <AnimatePresence mode="wait">
          <motion.div key={weekOffset} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.2 }}>
            {categoryBreakdown.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No expenses this week</p>
            ) : (
              <div className="space-y-1">
                {categoryBreakdown.map(([catId, data]) => {
                  const isExpanded = expandedCat === catId;
                  const catPct = weekTotal > 0 ? (data.total / weekTotal) * 100 : 0;
                  return (
                    <div key={catId}>
                      <button
                        onClick={() => setExpandedCat(isExpanded ? null : catId)}
                        className="w-full flex items-center gap-2.5 py-2 px-2 rounded-lg hover:bg-secondary/50 transition-colors"
                      >
                        <span className="text-sm w-5 shrink-0">{data.info.emoji}</span>
                        <div className="flex-1 min-w-0 text-left">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-medium text-foreground">{data.info.label}</span>
                            <span className="text-xs font-mono text-muted-foreground">${data.total.toFixed(2)}</span>
                          </div>
                          <div className="mt-1 h-0.5 bg-black/5 rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${catPct}%`, backgroundColor: data.info.color }} />
                          </div>
                        </div>
                        <span className="text-[10px] text-muted-foreground shrink-0">{data.transactions.length}</span>
                      </button>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="pl-9 pr-2 pb-2 space-y-1">
                              {data.transactions.map((t, i) => (
                                <div key={`${t.date}-${t.description}-${i}`} className="flex justify-between items-center py-1 text-[11px]">
                                  <div className="min-w-0 flex-1">
                                    <p className="text-foreground truncate">{t.description}</p>
                                    <p className="text-muted-foreground text-[10px]">{new Date(t.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                                  </div>
                                  <span className="text-xs font-mono text-red-500 shrink-0 ml-2">-${Math.abs(t.amount).toFixed(2)}</span>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </PCard>
  );
}

export default function Dashboard() {
  const { transactions, goals, profile, balances, expenses: allExpenses, income: allIncome, categoryTotals: categoryTotalsMap, cashFlowData, investments, isDemo } = useFinanceData();

  const totalSpent = allExpenses.reduce((s, t) => s + Math.abs(t.amount), 0);
  const totalEarned = allIncome.reduce((s, t) => s + t.amount, 0);
  const savingsRate = totalEarned > 0 ? Math.round((totalEarned - totalSpent) / totalEarned * 100) : 0;
  const dailySpending = useMemo(() => dailySpendingLast30(transactions), [transactions]);

  const paycheckNet = profile.lastPaycheck.net;
  const totalGoalAlloc = goals.reduce((s, g) => s + g.perPaycheckAllocation, 0);
  const weeklyBudget = (paycheckNet - totalGoalAlloc) / 2;

  const goal1 = goals[0]; // Apartment

  const nextPaycheckDays = daysUntilPayday(profile.nextPayday);
  const noSpendStreak = useMemo(() => getNoSpendDayStreak(transactions), [transactions]);
  const underBudgetStreak = useMemo(() => getUnderBudgetWeekStreak(transactions, weeklyBudget), [transactions, weeklyBudget]);

  const spentThisWeek = useMemo(() => spendingThisWeek(transactions), [transactions]);
  const weekBudgetPct = Math.min(100, Math.round((spentThisWeek / weeklyBudget) * 100));
  const weekRemaining = weeklyBudget - spentThisWeek;

  // Savings + Investments combined
  const investmentTotal = investments.reduce((s, inv) => s + inv.balance, 0);
  const totalSavings = balances.savings + investmentTotal;

  // Build sorted category totals array for display
  const categoryTotalsArr = useMemo(() => {
    return Object.entries(categoryTotalsMap)
      .map(([cat, amount]) => {
        const info = getCategoryInfo(cat as Category);
        return { name: `${info.emoji} ${info.label}`, amount, color: info.color, txns: 0 };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [categoryTotalsMap]);

  // Date range label
  const startLabel = "Feb 16";
  const now = new Date();
  const endLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const periodLabel = `${startLabel} – ${endLabel}, 2026`;

  // Next paycheck info
  const nextPayDate = new Date(profile.nextPayday);
  const nextPayLabel = nextPayDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <motion.div className="space-y-5 md:space-y-7 pb-8 md:pb-12" variants={pageContainer} initial="hidden" animate="show">

      {/* ── Page header ── */}
      <motion.div variants={fadeUp} className="flex items-end justify-between">
        <div>
          <p className="text-[10px] md:text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">{periodLabel}</p>
          <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground leading-none">Overview</h1>
        </div>
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-card border border-border text-xs text-muted-foreground">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          All accounts synced
        </div>
      </motion.div>

      {/* ── Hero metric strip ── */}
      <motion.div variants={fadeUp}
        className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-border border border-border rounded-xl bg-card overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.06)] [&>*:nth-child(n+3)]:border-t [&>*:nth-child(n+3)]:border-border lg:[&>*:nth-child(n+3)]:border-t-0"
      >
        {[
          {
            label: "Income", value: Math.round(totalEarned), prefix: "$", color: "text-emerald-600",
            icon: <TrendingUp className="h-3.5 w-3.5" />, iconBg: "bg-emerald-500/10 text-emerald-600",
            sub: `Since ${startLabel}`, trend: `${allIncome.length} deposits`,
          },
          {
            label: "Expenses", value: Math.round(totalSpent), prefix: "$", color: "text-red-500",
            icon: <TrendingDown className="h-3.5 w-3.5" />, iconBg: "bg-red-500/10 text-red-500",
            sub: `${allExpenses.length} transactions`, trend: `~$${Math.round(totalSpent / 4)}/wk avg`,
          },
          {
            label: "Savings Rate", value: savingsRate, suffix: "%", color: "text-primary",
            icon: <span className="text-[10px] font-bold">%</span>, iconBg: "bg-primary/10 text-primary",
            sub: "Of gross income", trend: "Target: 40%",
          },
          {
            label: "Next Paycheck", value: nextPaycheckDays, suffix: "d", color: "text-foreground",
            icon: <span className="text-[10px] font-bold">{'\u23F1'}</span>, iconBg: "bg-secondary text-foreground",
            sub: `${nextPayLabel} · $${(paycheckNet / 1000).toFixed(1)}k`, trend: "Semi-monthly",
          },
        ].map((m, i) => (
          <motion.div key={m.label}
            className="flex flex-col p-3 md:p-5 gap-2 md:gap-3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 + i * 0.07, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{m.label}</span>
              <span className={`w-6 h-6 rounded-md flex items-center justify-center text-xs ${m.iconBg}`}>{m.icon}</span>
            </div>
            <div className={`text-xl md:text-[2rem] leading-none font-bold font-mono ${m.color}`}>
              <Counter value={m.value} prefix={m.prefix} suffix={m.suffix} decimals={0} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">{m.sub}</span>
              <span className="text-[10px] text-muted-foreground/60">{m.trend}</span>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* ── Accounts grid ── */}
      <div>
        <motion.p variants={fadeUp} className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Accounts</motion.p>
        <motion.div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" variants={pageContainer}>
          {/* Savings + Investments combined */}
          <PCard>
            <div className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <span className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <PiggyBank className="h-4 w-4 text-emerald-600" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground truncate">Savings & Investments</div>
                  <div className="text-[10px] text-muted-foreground truncate">Chase Savings + Self-Directed</div>
                </div>
              </div>
              <div className="text-xl font-bold font-mono text-foreground mb-2">
                <Counter value={totalSavings} prefix="$" decimals={2} />
              </div>
              <div className="flex gap-3 text-[10px] text-muted-foreground">
                <span>Savings: <span className="font-mono">${balances.savings.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span></span>
                {investmentTotal > 0 && <span>Invested: <span className="font-mono">${investmentTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span></span>}
              </div>
            </div>
          </PCard>

          {/* Spending */}
          <PCard>
            <div className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <span className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                  <Wallet className="h-4 w-4 text-emerald-600" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground truncate">Spending</div>
                  <div className="text-[10px] text-muted-foreground truncate">{isDemo ? "Checking Account" : "Chase Checking"}</div>
                </div>
              </div>
              <div className="text-xl font-bold font-mono text-foreground mb-2">
                <Counter value={balances.checking} prefix="$" decimals={2} />
              </div>
            </div>
          </PCard>

          {/* Net Worth */}
          <PCard>
            <div className="p-4">
              <div className="flex items-center gap-2 mb-4">
                <span className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <TrendingUp className="h-4 w-4 text-primary" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-foreground truncate">Net Worth</div>
                  <div className="text-[10px] text-muted-foreground truncate">All accounts combined</div>
                </div>
              </div>
              <div className="text-xl font-bold font-mono text-foreground mb-2">
                <Counter value={balances.checking + totalSavings} prefix="$" decimals={2} />
              </div>
            </div>
          </PCard>
        </motion.div>
      </div>

      {/* ── Cash Flow ── */}
      <PCard>
        <div className="p-4 md:p-5 pb-3 flex flex-col sm:flex-row sm:items-start justify-between border-b border-border/60 gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Cash Flow</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{periodLabel} · Where your money moved</p>
          </div>
          <div className="flex gap-4 md:gap-5 text-right">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">In</div>
              <div className="text-sm font-bold font-mono text-emerald-600">${Math.round(totalEarned).toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Out</div>
              <div className="text-sm font-bold font-mono text-red-500">${Math.round(totalSpent).toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Saved</div>
              <div className="text-sm font-bold font-mono text-foreground">{savingsRate}%</div>
            </div>
          </div>
        </div>
        <div className="overflow-hidden" style={{ padding: "12px 0" }}>
          <SankeyDiagram data={cashFlowData ?? undefined} />
        </div>
      </PCard>

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 md:gap-4">
        {/* Spending chart */}
        <PCard className="lg:col-span-3">
          <div className="p-5">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-sm font-semibold text-foreground">Spending</h2>
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">30 days</span>
            </div>
            <p className="text-xs text-muted-foreground mb-4">Daily outflow — ${Math.round(weeklyBudget)}/wk budget</p>
            <div className="h-[150px] md:h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySpending} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f97316" stopOpacity={0.12} />
                      <stop offset="100%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 4" stroke="#f1f1f1" vertical={false} />
                  <XAxis dataKey="date" fontSize={9} tickLine={false} axisLine={false} tick={{ fill: '#9ca3af' }} minTickGap={32} />
                  <YAxis fontSize={9} tickLine={false} axisLine={false} tick={{ fill: '#9ca3af' }} tickFormatter={v => `$${v}`} />
                  <Tooltip
                    contentStyle={{ background: '#fff', border: '1px solid #f1f1f1', borderRadius: '8px', fontSize: '11px', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}
                    formatter={(v) => [`$${Number(v)}`, 'Spent']}
                  />
                  <Area type="monotone" dataKey="amount" stroke="#f97316" strokeWidth={1.5} fill="url(#spendGrad)" dot={false} activeDot={{ r: 3, fill: '#f97316', strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </PCard>

        {/* Paycheck breakdown */}
        <PCard className="lg:col-span-2">
          <div className="p-5">
            <h2 className="text-sm font-semibold text-foreground mb-0.5">Per Paycheck</h2>
            <p className="text-xs text-muted-foreground mb-5">Every ${paycheckNet.toLocaleString()} take-home</p>
            <div className="space-y-3.5">
              {[
                { label: "Gross take-home", amount: `+$${paycheckNet.toLocaleString()}`, green: true, bold: false },
                ...goals.map(g => ({
                  label: g.name,
                  amount: `−$${g.perPaycheckAllocation}`,
                  red: true,
                })),
                { label: "Free to spend", amount: `$${Math.round(paycheckNet - totalGoalAlloc)}`, primary: true, bold: true, divider: false },
              ].map((row: any, i, arr) => {
                const isLastGoal = i === arr.length - 2;
                return (
                  <motion.div key={row.label}
                    className={`flex items-center justify-between ${isLastGoal ? 'pb-3.5 border-b border-border' : ''}`}
                    initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + i * 0.07 }}
                  >
                    <span className="text-xs text-muted-foreground">{row.label}</span>
                    <span className={`text-xs font-mono font-semibold ${row.green ? 'text-emerald-600' : row.red ? 'text-red-500' : row.primary ? 'text-primary' : 'text-foreground'}`}>
                      {row.amount}
                    </span>
                  </motion.div>
                );
              })}
            </div>
            <div className="mt-5 pt-4 border-t border-border">
              <div className="flex justify-between text-[10px] text-muted-foreground mb-1.5">
                <span>${Math.round(spentThisWeek)} used this week</span>
                <span>${Math.round(weeklyBudget)} limit</span>
              </div>
              <FillBar pct={weekBudgetPct} delay={0.6} />
              {weekRemaining > 0 ? (
                <p className="text-[11px] text-emerald-600 font-medium mt-2">${Math.round(weekRemaining)} under budget this week {'\u2713'}</p>
              ) : (
                <p className="text-[11px] text-red-500 font-medium mt-2">${Math.round(Math.abs(weekRemaining))} over budget this week</p>
              )}
            </div>
          </div>
        </PCard>
      </div>

      {/* ── Weekly browser + streaks row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 md:gap-4">
        {/* Weekly expense browser */}
        <WeeklyExpenseBrowser transactions={transactions} weeklyBudget={weeklyBudget} />

        {/* Streak cards — side by side on mobile */}
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-3 lg:contents">
          <PCard>
            <div className="p-4 md:p-5 flex flex-col items-center justify-center text-center h-full gap-1.5 md:gap-2">
              <motion.div
                animate={{ scale: [1, 1.12, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              >
                <Flame className="h-5 w-5 md:h-6 md:w-6 text-orange-500" />
              </motion.div>
              <div className="text-3xl md:text-4xl font-bold font-mono text-foreground">
                <Counter value={noSpendStreak.current} />
              </div>
              <div className="text-[11px] md:text-xs font-medium text-foreground">No-Spend Streak</div>
              <div className="text-[10px] text-muted-foreground">Best: {noSpendStreak.best} days</div>
            </div>
          </PCard>

          <PCard>
            <div className="p-4 md:p-5 flex flex-col items-center justify-center text-center h-full gap-1.5 md:gap-2">
              <CheckCircle2 className="h-5 w-5 md:h-6 md:w-6 text-emerald-500" />
              <div className="text-3xl md:text-4xl font-bold font-mono text-foreground">
                <Counter value={underBudgetStreak.current} />
              </div>
              <div className="text-[11px] md:text-xs font-medium text-foreground">Under Budget</div>
              <div className="text-[10px] text-muted-foreground">Best: {underBudgetStreak.best} wks</div>
            </div>
          </PCard>
        </div>
      </div>

    </motion.div>
  );
}
