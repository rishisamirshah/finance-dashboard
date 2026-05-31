'use client';

import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { processTransactions, processGoals, processAccountBalances, processAccountBalance, processExpenses, processIncome, processCategoryTotals, processCashFlowData, getSavingsAccountIds, type Transaction, type Goal, type Profile, type SankeyData } from './data';

// Fallback static imports for initial render
import staticTransactions from '../data/transactions.json';
import staticGoals from '../data/goals.json';
import staticProfile from '../data/profile.json';
import staticInvestments from '../data/investments.json';

export interface InvestmentAccount {
  id: string;
  name: string;
  institution: string;
  type: string;
  balance: number;
  lastUpdated: string | null;
}

interface RawData {
  transactions: typeof staticTransactions;
  goals: typeof staticGoals;
  profile: typeof staticProfile;
  investments: typeof staticInvestments;
}

// Module-level cache shared across every useFinanceData() consumer.
// Prevents N duplicate /api/data fetches when the hook is called from multiple
// components in the same tree (FuelShell + page components).
let sharedData: RawData | null = null;
let sharedPromise: Promise<RawData | null> | null = null;
let sharedFetchedAt = 0;
const CACHE_TTL_MS = 5000;
const subscribers = new Set<(data: RawData) => void>();

async function loadShared(force = false, signal?: AbortSignal): Promise<RawData | null> {
  const fresh = Date.now() - sharedFetchedAt < CACHE_TTL_MS;
  if (!force && sharedData && fresh) return sharedData;
  if (!force && sharedPromise) return sharedPromise;

  sharedPromise = (async () => {
    try {
      const res = await fetch('/api/data', { signal });
      if (res.status === 401) {
        // Session expired — surface via error; caller can route to /login.
        throw new Error('unauthorized');
      }
      if (!res.ok) throw new Error(`api/data ${res.status}`);
      const data: RawData = await res.json();
      sharedData = data;
      sharedFetchedAt = Date.now();
      subscribers.forEach(fn => fn(data));
      return data;
    } finally {
      sharedPromise = null;
    }
  })();

  return sharedPromise;
}

export interface UseFinanceDataResult {
  transactions: Transaction[];
  goals: Goal[];
  profile: Profile;
  balances: { checking: number; savings: number; total: number };
  savingsAccountIds: string[];
  totalBalance: number;
  lastUpdated: string;
  expenses: Transaction[];
  income: Transaction[];
  categoryTotals: ReturnType<typeof processCategoryTotals>;
  cashFlowData: SankeyData;
  investments: InvestmentAccount[];
  isDemo: false;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useFinanceData(): UseFinanceDataResult {
  const [rawData, setRawData] = useState<RawData>(() => sharedData ?? {
    transactions: staticTransactions,
    goals: staticGoals,
    profile: staticProfile,
    investments: staticInvestments,
  });
  const [isLoading, setIsLoading] = useState(!sharedData);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const fetchData = useCallback(async (force = false) => {
    const ac = new AbortController();
    if (mountedRef.current) setIsLoading(true);
    try {
      const data = await loadShared(force, ac.signal);
      if (!mountedRef.current || !data) return;
      setRawData(data);
      setError(null);
    } catch (err) {
      if (!mountedRef.current) return;
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      console.error('[useFinanceData] fetch failed:', msg);
      if (msg === 'unauthorized' && typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
    return () => ac.abort();
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    // Subscribe so if a sibling consumer refreshes, we get the update too.
    const onUpdate = (data: RawData) => {
      if (mountedRef.current) setRawData(data);
    };
    subscribers.add(onUpdate);
    fetchData();
    return () => {
      mountedRef.current = false;
      subscribers.delete(onUpdate);
    };
  }, [fetchData]);

  const transactions = useMemo(() => processTransactions(rawData.transactions), [rawData.transactions]);
  const goals = useMemo(() => processGoals(rawData.goals, rawData.transactions), [rawData.goals, rawData.transactions]);
  const profile = rawData.profile as unknown as Profile;
  const balances = useMemo(() => processAccountBalances(rawData.transactions), [rawData.transactions]);
  const savingsAccountIds = useMemo(() => getSavingsAccountIds(rawData.transactions), [rawData.transactions]);
  const totalBalance = useMemo(() => processAccountBalance(rawData.transactions), [rawData.transactions]);
  const lastUpdated = rawData.transactions.lastUpdated;
  const expenses = useMemo(() => processExpenses(transactions), [transactions]);
  const income = useMemo(() => processIncome(transactions), [transactions]);
  const categoryTotals = useMemo(() => processCategoryTotals(transactions), [transactions]);
  const cashFlowData = useMemo(() => processCashFlowData(transactions, rawData.transactions), [transactions, rawData.transactions]);
  const investments = useMemo(() => (rawData.investments?.accounts ?? []) as InvestmentAccount[], [rawData.investments]);

  return {
    transactions,
    goals,
    profile,
    balances,
    savingsAccountIds,
    totalBalance,
    lastUpdated,
    expenses,
    income,
    categoryTotals,
    cashFlowData,
    investments,
    isDemo: false,
    isLoading,
    error,
    refresh: async () => { await fetchData(true); },
  };
}
