import { NextResponse } from 'next/server';
import demoTransactions from '../../../data/demo-transactions.json';

export const dynamic = 'force-dynamic';

export async function GET() {
  const demoProfile = {
    name: "Alex Chen",
    employer: "Acme Corp",
    startDate: "2025-09-15",
    annualSalary: 95000,
    hourlyRate: 45.67,
    taxRate: 0.165,
    payFrequency: "semi-monthly",
    lastPaycheck: { date: "2026-04-02", gross: 3958, net: 3450.00, hours: 86.7 },
    nextPayday: "2026-04-15",
    paySchedule: ["2026-02-15","2026-02-28","2026-03-15","2026-03-31","2026-04-15","2026-04-30","2026-05-15","2026-05-31","2026-06-15","2026-06-30","2026-07-15","2026-07-31","2026-08-15","2026-08-31","2026-09-15","2026-09-30","2026-10-15","2026-10-31","2026-11-15","2026-11-30","2026-12-15","2026-12-31"],
    sideIncome: { source: "Freelance Dev", monthlyAverage: 700, recentPayments: [
      { date: "2026-03-29", amount: 750 },
      { date: "2026-03-15", amount: 620 },
      { date: "2026-03-05", amount: 340 },
    ]},
    fixedExpenses: {
      spotify: { name: "Spotify", amount: 11.99, frequency: "monthly" },
      netflix: { name: "Netflix", amount: 15.49, frequency: "monthly" },
      adobe: { name: "Adobe CC", amount: 54.99, frequency: "monthly" },
      gym: { name: "Planet Fitness", amount: 24.99, frequency: "monthly" },
      apple: { name: "Apple iCloud+", amount: 10.99, frequency: "monthly" },
      youtube: { name: "YouTube Premium", amount: 13.99, frequency: "monthly" },
    },
    commute: { from: "North Austin, TX", to: "Downtown Austin, TX", roundTripMiles: 30, workDaysPerWeek: 5, mpg: 28, gasPrice: 2.95 },
  };

  const demoGoals = {
    goals: [{
      id: "savings",
      name: "Emergency Fund",
      target: 15000,
      saved: 8450,
      icon: "shield",
      color: "#22c55e",
      priority: 1,
      deadline: "2026-12-31",
      perPaycheckAllocation: 1500,
      notes: "Building 6 months of expenses as emergency fund."
    }]
  };

  const demoInvestments = {
    accounts: [{
      id: "chase_sdi",
      name: "Self-Directed (...4827)",
      institution: "Chase",
      type: "brokerage",
      balance: 2450.00,
      lastUpdated: new Date().toISOString()
    }]
  };

  return NextResponse.json({
    transactions: demoTransactions,
    goals: demoGoals,
    profile: demoProfile,
    investments: demoInvestments,
  });
}
