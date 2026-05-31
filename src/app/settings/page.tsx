'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Button } from '../../components/ui/button';
import { Save, TrendingUp, Check, Sparkles } from 'lucide-react';
import { pageContainer, fadeUp, hoverLift } from '../../lib/animations';
import { totalFixedExpenses } from '../../lib/calculations';
import type { Profile, Goal } from '../../lib/data';
import TellerConnect from '../../components/settings/TellerConnect';

function Section({ title, desc, children, delay = 0 }: { title: string; desc: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.div
      className="grid grid-cols-1 md:grid-cols-3 gap-8"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="md:col-span-1 space-y-2">
        <h3 className="font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{desc}</p>
      </div>
      <motion.div
        className="rounded-xl border border-border bg-card overflow-hidden md:col-span-2"
        {...hoverLift}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function InvestmentEditor() {
  const [accounts, setAccounts] = useState<Array<{ id: string; name: string; institution: string; balance: number; lastUpdated: string | null }>>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/investments').then(r => r.json()).then(data => setAccounts(data.accounts ?? []));
  }, []);

  const handleSave = async (accountId: string, balance: number) => {
    setSaving(accountId);
    setSaved(null);
    const res = await fetch('/api/investments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, balance }),
    });
    if (res.ok) {
      setSaved(accountId);
      const updated = await fetch('/api/investments').then(r => r.json());
      setAccounts(updated.accounts ?? []);
      setTimeout(() => setSaved(null), 2000);
    }
    setSaving(null);
  };

  return (
    <div className="p-6 space-y-4">
      {accounts.map(acc => (
        <div key={acc.id} className="space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-blue-600" />
            <div>
              <p className="text-sm font-medium text-foreground">{acc.name}</p>
              <p className="text-[10px] text-muted-foreground">{acc.institution}</p>
            </div>
          </div>
          <div className="flex gap-3 items-end">
            <div className="flex-1 space-y-1">
              <Label>Current Balance</Label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                <Input
                  type="number"
                  step="0.01"
                  defaultValue={acc.balance}
                  id={`inv-${acc.id}`}
                  className="pl-7 font-mono"
                />
              </div>
            </div>
            <Button
              onClick={() => {
                const input = document.getElementById(`inv-${acc.id}`) as HTMLInputElement;
                handleSave(acc.id, parseFloat(input.value) || 0);
              }}
              disabled={saving === acc.id}
              className="shrink-0"
            >
              {saved === acc.id ? <Check className="h-4 w-4" /> : saving === acc.id ? 'Saving...' : <><Save className="mr-2 h-4 w-4" /> Update</>}
            </Button>
          </div>
          {acc.lastUpdated && (
            <p className="text-[10px] text-muted-foreground">
              Last updated: {new Date(acc.lastUpdated).toLocaleString()}
            </p>
          )}
        </div>
      ))}
      {accounts.length === 0 && (
        <p className="text-xs text-muted-foreground">No investment accounts configured.</p>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [hasBank, setHasBank] = useState(true); // assume true until checked, so the note only appears for genuinely-new setups

  // Controlled form fields
  const [name, setName] = useState('');
  const [employer, setEmployer] = useState('');
  const [commuteFrom, setCommuteFrom] = useState('');
  const [commuteTo, setCommuteTo] = useState('');
  const [annualSalary, setAnnualSalary] = useState('');
  const [taxRatePct, setTaxRatePct] = useState('');
  const [sideIncome, setSideIncome] = useState('');
  const [savingsTarget, setSavingsTarget] = useState('');
  const [savingsAlloc, setSavingsAlloc] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savedProfile, setSavedProfile] = useState(false);
  const [savingFinancials, setSavingFinancials] = useState(false);
  const [savedFinancials, setSavedFinancials] = useState(false);

  const savingsGoal = goals.find(g => g.id === 'savings') ?? goals[0];

  // Load current values from the API on mount.
  useEffect(() => {
    fetch('/api/profile')
      .then(r => r.json())
      .then((p: Profile) => {
        setProfile(p);
        setName(p.name ?? '');
        setEmployer(p.employer ?? '');
        setCommuteFrom(p.commute?.from ?? '');
        setCommuteTo(p.commute?.to ?? '');
        setAnnualSalary(String(p.annualSalary ?? 0));
        setTaxRatePct(String(Math.round((p.taxRate ?? 0) * 100)));
        setSideIncome(String(p.sideIncome?.monthlyAverage ?? 0));
      })
      .catch(() => {});

    fetch('/api/goals')
      .then(r => r.json())
      .then((data: { goals: Goal[] }) => {
        const list = data.goals ?? [];
        setGoals(list);
        const g = list.find(x => x.id === 'savings') ?? list[0];
        if (g) {
          setSavingsTarget(String(g.target ?? 0));
          setSavingsAlloc(String(g.perPaycheckAllocation ?? 0));
        }
      })
      .catch(() => {});

    fetch('/api/teller/sync')
      .then(r => r.json())
      .then(data => setHasBank(!!data.connected))
      .catch(() => {});
  }, []);

  const paycheckNet = profile?.lastPaycheck?.net ?? 0;
  const totalGoalAlloc = goals.reduce((s, g) => s + (g.perPaycheckAllocation ?? 0), 0);
  const fixedPerPaycheck = profile ? totalFixedExpenses(profile) / 2 : 0;
  const weeklyBudget = (paycheckNet - totalGoalAlloc - fixedPerPaycheck) / 2;

  const showWelcome = profile != null && (profile.name === 'Your Name' || !hasBank);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setSavedProfile(false);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          employer,
          commute: { from: commuteFrom, to: commuteTo },
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setProfile(data.profile);
        setSavedProfile(true);
        toast.success('Profile saved');
        setTimeout(() => setSavedProfile(false), 2000);
      } else {
        toast.error('Failed to save profile');
      }
    } catch {
      toast.error('Failed to save profile');
    }
    setSavingProfile(false);
  };

  const handleSaveFinancials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFinancials(true);
    setSavedFinancials(false);
    try {
      const profileRes = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          annualSalary: parseFloat(annualSalary) || 0,
          taxRate: (parseFloat(taxRatePct) || 0) / 100,
          sideIncome: { monthlyAverage: parseFloat(sideIncome) || 0 },
        }),
      });
      const profileData = await profileRes.json();
      let ok = profileRes.ok && profileData.ok;
      if (profileData.profile) setProfile(profileData.profile);

      if (savingsGoal) {
        const goalRes = await fetch('/api/goals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: 'savings',
            updates: {
              target: parseFloat(savingsTarget) || 0,
              perPaycheckAllocation: parseFloat(savingsAlloc) || 0,
            },
          }),
        });
        ok = ok && goalRes.ok;
        if (goalRes.ok) {
          setGoals(prev => prev.map(g => g.id === savingsGoal.id
            ? { ...g, target: parseFloat(savingsTarget) || 0, perPaycheckAllocation: parseFloat(savingsAlloc) || 0 }
            : g));
        }
      }

      if (ok) {
        setSavedFinancials(true);
        toast.success('Financials saved');
        setTimeout(() => setSavedFinancials(false), 2000);
      } else {
        toast.error('Failed to save financials');
      }
    } catch {
      toast.error('Failed to save financials');
    }
    setSavingFinancials(false);
  };

  return (
    <motion.div className="max-w-4xl space-y-8" variants={pageContainer} initial="hidden" animate="show">
      <motion.div variants={fadeUp}>
        <h1 className="text-3xl font-bold font-display text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your account and financial parameters.</p>
      </motion.div>

      {showWelcome && (
        <motion.div
          variants={fadeUp}
          className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/[0.06] p-4"
        >
          <Sparkles className="h-5 w-5 shrink-0 text-primary" />
          <div className="space-y-1 text-sm">
            <p className="font-medium text-foreground">👋 Get started</p>
            <p className="text-muted-foreground">
              Set your profile below, then connect your bank in Bank Connections — or explore the{' '}
              <a href="/demo" className="font-medium text-primary underline-offset-2 hover:underline">demo</a>.
            </p>
          </div>
        </motion.div>
      )}

      <Section title="Profile Information" desc="Your personal details and contact information." delay={0.1}>
        <form onSubmit={handleSaveProfile}>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input id="name" value={name} onChange={e => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company">Company</Label>
                <Input id="company" value={employer} onChange={e => setEmployer(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="location">Commute From</Label>
                <Input id="location" value={commuteFrom} onChange={e => setCommuteFrom(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="commuteTo">Commute To</Label>
                <Input id="commuteTo" value={commuteTo} onChange={e => setCommuteTo(e.target.value)} />
              </div>
            </div>
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
              <Button type="submit" className="mt-2" disabled={savingProfile}>
                {savedProfile ? (
                  <><Check className="mr-2 h-4 w-4" /> Saved ✓</>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> {savingProfile ? 'Saving...' : 'Save Profile'}</>
                )}
              </Button>
            </motion.div>
          </div>
        </form>
      </Section>

      <motion.div className="h-px bg-border/50" variants={fadeUp} />

      <Section title="Bank Connections" desc="Securely link your accounts via Teller API." delay={0.2}>
        <div className="p-6">
          <TellerConnect />
        </div>
      </Section>

      <motion.div className="h-px bg-border/50" variants={fadeUp} />

      <Section title="Investments" desc="Manually track investment accounts not available via Teller." delay={0.25}>
        <InvestmentEditor />
      </Section>

      <motion.div className="h-px bg-border/50" variants={fadeUp} />

      <Section title="Financial Parameters" desc="Adjust your budget and income expectations." delay={0.3}>
        <form onSubmit={handleSaveFinancials}>
          <div className="p-6 space-y-6">
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-foreground uppercase tracking-wider">Income</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="annualSalary">Annual Salary</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                    <Input id="annualSalary" type="number" value={annualSalary}
                      onChange={e => setAnnualSalary(e.target.value)} className="pl-7 font-mono" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="taxRate">Tax Rate (%)</Label>
                  <div className="relative">
                    <Input id="taxRate" type="number" step="0.1" value={taxRatePct}
                      onChange={e => setTaxRatePct(e.target.value)} className="pr-7 font-mono" />
                    <span className="absolute right-3 top-2.5 text-muted-foreground">%</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sideIncome">Side Income (Monthly)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                    <Input id="sideIncome" type="number" value={sideIncome}
                      onChange={e => setSideIncome(e.target.value)} className="pl-7 font-mono" />
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-4 pt-4 border-t border-border/50">
              <h4 className="text-sm font-medium text-foreground uppercase tracking-wider">Goals & Budget</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Weekly Budget</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                    <Input type="number" value={Math.round(weeklyBudget)} readOnly
                      className="pl-7 font-mono text-primary" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="savingsTarget">Savings Goal Target</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                    <Input id="savingsTarget" type="number" value={savingsTarget}
                      onChange={e => setSavingsTarget(e.target.value)} className="pl-7 font-mono" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="savingsAlloc">Savings / paycheck</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                    <Input id="savingsAlloc" type="number" value={savingsAlloc}
                      onChange={e => setSavingsAlloc(e.target.value)} className="pl-7 font-mono" />
                  </div>
                </div>
              </div>
            </div>
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}>
              <Button type="submit" className="mt-2" disabled={savingFinancials}>
                {savedFinancials ? (
                  <><Check className="mr-2 h-4 w-4" /> Saved ✓</>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> {savingFinancials ? 'Saving...' : 'Save Financials'}</>
                )}
              </Button>
            </motion.div>
          </div>
        </form>
      </Section>
    </motion.div>
  );
}
