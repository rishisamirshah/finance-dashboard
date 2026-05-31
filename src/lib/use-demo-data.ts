'use client';

import { useMemo, useState, useEffect, useCallback } from 'react';
import { processTransactions, processGoals, processAccountBalances, processAccountBalance, processExpenses, processIncome, processCategoryTotals, processCashFlowData, getSavingsAccountIds, type Transaction, type Goal, type Profile, type SankeyData } from './data';
import type { InvestmentAccount } from './use-finance-data';

// Use same static imports as fallback
import staticTransactions from '../data/demo-transactions.json';
import staticGoals from '../data/goals.json';
import staticProfile from '../data/profile.json';
import staticInvestments from '../data/investments.json';

export function useDemoData() {
  const [rawData, setRawData] = useState<any>({
    transactions: staticTransactions,
    goals: staticGoals,
    profile: staticProfile,
    investments: staticInvestments,
  });

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/demo');
      if (res.ok) setRawData(await res.json());
    } catch {}
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const transactions = useMemo(() => processTransactions(rawData.transactions), [rawData.transactions]);
  const goals = useMemo(() => processGoals(rawData.goals, rawData.transactions), [rawData.goals, rawData.transactions]);
  const profile = useMemo(() => rawData.profile as unknown as Profile, [rawData.profile]);
  const balances = useMemo(() => processAccountBalances(rawData.transactions), [rawData.transactions]);
  const savingsAccountIds = useMemo(() => getSavingsAccountIds(rawData.transactions), [rawData.transactions]);
  const totalBalance = useMemo(() => processAccountBalance(rawData.transactions), [rawData.transactions]);
  const lastUpdated = useMemo(() => rawData.transactions.lastUpdated, [rawData.transactions]);
  const expenses = useMemo(() => processExpenses(transactions), [transactions]);
  const income = useMemo(() => processIncome(transactions), [transactions]);
  const categoryTotals = useMemo(() => processCategoryTotals(transactions), [transactions]);
  const cashFlowData = useMemo(() => processCashFlowData(transactions, rawData.transactions), [transactions, rawData.transactions]);
  const investments = useMemo(() => (rawData.investments?.accounts ?? []) as InvestmentAccount[], [rawData.investments]);

  return {
    transactions, goals, profile, balances, savingsAccountIds, totalBalance, lastUpdated,
    expenses, income, categoryTotals, cashFlowData, investments,
    isDemo: true, refresh: fetchData,
  };
}
