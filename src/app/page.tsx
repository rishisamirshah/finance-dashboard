'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Ic, type IconName } from '../components/fuel/icons';
import { useFinanceData } from '../lib/use-finance-data';
import { dailySpendingLast30, daysUntilPayday, spendingThisWeek, currentWeekRange } from '../lib/calculations';
import { getProjectedPaycheckNet, getNextPayday } from '../lib/data';
import type { Transaction } from '../lib/data';

/* ────────────────────────────────────────────────────────────
   small helpers
   ──────────────────────────────────────────────────────────── */

function daysUntil(d: Date) {
  return Math.max(0, Math.ceil((d.getTime() - Date.now()) / 864e5));
}

function useCount(target: number, dur = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let start: number | null = null;
    let raf = 0;
    const step = (t: number) => {
      if (start === null) start = t;
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setV(target * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, dur]);
  return v;
}

const fmtMoney = (n: number, frac = 2) =>
  n.toLocaleString('en-US', { minimumFractionDigits: frac, maximumFractionDigits: frac });

/* ────────────────────────────────────────────────────────────
   3D sphere orb (ported from orbs.jsx)
   ──────────────────────────────────────────────────────────── */

type OrbitChip = { kicker: string; value: React.ReactNode; sub: string; valueColor?: string; orbit?: 'outer' | 'inner' };

const OUTER_DUR = 22;
const INNER_DUR = 28;

function OrbSphere({ chips = [] }: { chips?: OrbitChip[] }) {
  const outer = chips.filter(c => (c.orbit ?? 'outer') === 'outer');
  const inner = chips.filter(c => c.orbit === 'inner');

  const renderChip = (c: OrbitChip, i: number, total: number, isReverse: boolean, dur: number) => {
    const delay = total > 1 ? `${-(i / total) * dur}s` : '0s';
    return (
      <div
        key={`${isReverse ? 'i' : 'o'}-${i}`}
        className={isReverse ? 'orb-orbit reverse' : 'orb-orbit'}
        style={{ animationDuration: `${dur}s`, animationDelay: delay }}
      >
        <div className="orb-orbit-dock">
          <div className="orb-orbit-chip" style={{ animationDuration: `${dur}s`, animationDelay: delay }}>
            <div className="fuel-kicker" style={{ fontSize: 9 }}>{c.kicker}</div>
            <div className="money" style={{ fontSize: 17, color: c.valueColor ?? 'var(--text)', fontWeight: 500, lineHeight: 1, marginTop: 3 }}>{c.value}</div>
            <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 3 }}>{c.sub}</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="orb-wrap">
      <div className="orb-sphere">
        <div className="ring r2" />
        <div className="ring r3" />
        <div className="core" />
        <div className="ring r1"><div className="orbit-dot" /></div>
        {outer.map((c, i) => renderChip(c, i, outer.length, false, OUTER_DUR))}
        {inner.map((c, i) => renderChip(c, i, inner.length, true, INNER_DUR))}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Sparkline (hand-rolled — matches charts.jsx)
   ──────────────────────────────────────────────────────────── */

type Pt = { v: number; l: string };

function Sparkline({ data, color = 'oklch(0.86 0.21 145)', height = 190 }: { data: Pt[]; color?: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const w = 600, h = height;
  const pad = { l: 36, r: 8, t: 12, b: 22 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = Math.max(1, ...data.map(d => d.v)) * 1.1;
  const x = (i: number) => pad.l + (i / Math.max(1, data.length - 1)) * iw;
  const y = (v: number) => pad.t + ih - ((v) / (max)) * ih;
  const pts = data.map((d, i) => [x(i), y(d.v)] as const);
  const line = pts.map((p, i) => (i === 0 ? `M${p[0]},${p[1]}` : `L${p[0]},${p[1]}`)).join(' ');
  const area = `${line} L${pts[pts.length - 1][0]},${pad.t + ih} L${pts[0][0]},${pad.t + ih} Z`;
  const yTicks = [0, max * 0.5, max].map(v => Math.round(v));

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * w;
    const idx = Math.max(0, Math.min(data.length - 1, Math.round(((px - pad.l) / iw) * (data.length - 1))));
    setHover(idx);
  };

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} onMouseMove={onMove} onMouseLeave={() => setHover(null)} style={{ display: 'block' }}>
        <defs>
          <linearGradient id="fuel-sparkfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity=".35" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="fuel-sparkstroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={color} stopOpacity=".8" />
            <stop offset="100%" stopColor={color} stopOpacity="1" />
          </linearGradient>
        </defs>
        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="#23262F" strokeDasharray="2 4" />
            <text x={pad.l - 6} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#676B7A" fontFamily="Geist Mono">${t}</text>
          </g>
        ))}
        <path d={area} fill="url(#fuel-sparkfill)" />
        <path d={line} stroke="url(#fuel-sparkstroke)" strokeWidth="1.8" fill="none" style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="#A3A7B3" strokeDasharray="2 3" opacity=".4" />
            <circle cx={x(hover)} cy={y(data[hover].v)} r="4" fill={color} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
            <circle cx={x(hover)} cy={y(data[hover].v)} r="7" fill={color} opacity=".2" />
          </g>
        )}
        {data.filter((_, i) => i % Math.ceil(data.length / 6) === 0).map((d, i) => {
          const orig = data.indexOf(d);
          return <text key={i} x={x(orig)} y={h - 4} textAnchor="middle" fontSize="9" fill="#676B7A" fontFamily="Geist Mono">{d.l}</text>;
        })}
      </svg>
      {hover !== null && (
        <div style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(18,20,27,0.9)', border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px', fontSize: 11, color: 'var(--text)', pointerEvents: 'none' }}>
          <div style={{ color: 'var(--text-3)', fontSize: 9, letterSpacing: '.12em', textTransform: 'uppercase' }}>{data[hover].l}</div>
          <div className="money" style={{ color }}>${data[hover].v.toFixed(2)}</div>
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Ring progress (hand-rolled SVG)
   ──────────────────────────────────────────────────────────── */

function Ring({ pct, size = 108, stroke = 9, label }: { pct: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const off = C - (pct / 100) * C;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} className="fuel-ring-svg">
        <defs>
          <linearGradient id="fuel-ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.86 0.21 145)" />
            <stop offset="100%" stopColor="oklch(0.7 0.19 180)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fuel-ring-track" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fuel-ring-fill"
          strokeDasharray={C} strokeDashoffset={off}
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(.22,1,.36,1)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div className="mono" style={{ fontSize: size * 0.18, fontWeight: 600, letterSpacing: '-0.03em' }}>
            {pct}<span style={{ fontSize: size * 0.1, color: 'var(--text-3)' }}>%</span>
          </div>
          {label && <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--text-3)', marginTop: -2 }}>{label}</div>}
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Hero net-worth card with orb
   ──────────────────────────────────────────────────────────── */

function HeroNetWorth({
  netWorth, deltaMonth, accounts, savingsRate, daysToGoal,
}: {
  netWorth: number;
  deltaMonth: number;
  accounts: { l: string; v: number; s: string; accent?: boolean }[];
  savingsRate: number;
  daysToGoal: number | null;
}) {
  const v = useCount(netWorth);
  const checking = accounts.find(a => a.l === 'Checking')?.v ?? 0;
  const savings = accounts.find(a => a.l === 'Savings')?.v ?? 0;
  const investments = accounts.find(a => a.l === 'Investments')?.v ?? 0;
  const deltaPositive = deltaMonth >= 0;
  const deltaColor = deltaPositive ? 'oklch(0.86 0.21 145)' : 'oklch(0.72 0.2 25)';
  return (
    <div className="fuel-card glass" style={{ padding: '34px 36px 28px', position: 'relative', overflow: 'hidden', minHeight: 360 }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at 20% 0%,rgba(120,240,170,0.08),transparent 50%),radial-gradient(circle at 110% 100%, rgba(120,150,255,0.05), transparent 50%)', pointerEvents: 'none' }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 28, alignItems: 'center', position: 'relative' }}>
        <div>
          <div className="fuel-kicker" style={{ marginBottom: 6 }}>Total Net Worth · {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
          <div className="money" style={{ fontSize: 72, fontWeight: 500, letterSpacing: '-0.04em', lineHeight: 1, display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ color: 'var(--text-3)', fontSize: 44, fontWeight: 300 }}>$</span>
            <span>{v.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
            <span style={{ fontSize: 32, color: 'var(--text-3)', fontWeight: 400 }}>.{(v - Math.floor(v)).toFixed(2).slice(2)}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 12, flexWrap: 'wrap' }}>
            <span className={`fuel-chip ${deltaPositive ? 'green' : 'red'}`}>
              {deltaPositive ? <Ic.ArrowUp style={{ width: 12, height: 12 }} /> : <Ic.ArrowDown style={{ width: 12, height: 12 }} />}
              {deltaPositive ? '+' : '−'}${fmtMoney(Math.abs(deltaMonth))} <span style={{ opacity: .7 }}>MTD</span>
            </span>
            {daysToGoal !== null && (
              <span className="fuel-chip">
                <Ic.Clock style={{ width: 12, height: 12 }} /> {daysToGoal}d to goal
              </span>
            )}
          </div>

        </div>

        <div style={{ position: 'relative', display: 'grid', placeItems: 'center', padding: '8px 0' }}>
          <div style={{ width: '100%', aspectRatio: '1/1', position: 'relative', maxWidth: 460 }}>
            <OrbSphere chips={[
              {
                kicker: 'Checking',
                value: <>${fmtMoney(checking, 0)}</>,
                sub: 'cash',
                orbit: 'outer',
              },
              {
                kicker: 'Investments',
                value: <>${fmtMoney(investments, 0)}</>,
                sub: investments > 0 ? 'invested' : 'not connected',
                valueColor: 'oklch(0.72 0.18 265)',
                orbit: 'outer',
              },
              {
                kicker: 'Savings',
                value: <>${fmtMoney(savings, 0)}</>,
                sub: 'savings',
                valueColor: 'oklch(0.86 0.21 145)',
                orbit: 'inner',
              },
              {
                kicker: 'Savings Rate',
                value: <>{savingsRate.toFixed(1)}<span style={{ fontSize: 11, opacity: .7 }}>%</span></>,
                sub: daysToGoal !== null ? `${daysToGoal}d to goal` : 'this month',
                valueColor: savingsRate >= 0 ? 'oklch(0.86 0.21 145)' : 'oklch(0.72 0.2 25)',
                orbit: 'inner',
              },
            ]} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Paycheck / Apartment / Weekly
   ──────────────────────────────────────────────────────────── */

function PaycheckCard({ nextPayday, net, delta, savingsAlloc, retirement }: { nextPayday: string; net: number; delta: number; savingsAlloc: number; retirement: number }) {
  const days = daysUntilPayday(nextPayday);
  const payDate = new Date(nextPayday + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' });
  return (
    <div className="fuel-card" style={{ padding: 22, position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 20 }}>
      <div style={{ position: 'absolute', top: -40, right: -40, width: 200, height: 200, borderRadius: 999, background: 'radial-gradient(circle,rgba(120,240,170,0.12),transparent 60%)', filter: 'blur(10px)', pointerEvents: 'none' }} />
      <div style={{ flex: '0 0 auto', display: 'grid', placeItems: 'center', width: 110, height: 110, borderRadius: 18, background: 'linear-gradient(135deg,rgba(120,240,170,0.12),rgba(120,240,170,0.02))', border: '1px solid rgba(120,240,170,0.25)', position: 'relative' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="money" style={{ fontSize: 44, fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1, color: 'oklch(0.86 0.21 145)' }}>{days}</div>
          <div style={{ fontSize: 10, color: 'var(--text-3)', letterSpacing: '.14em', textTransform: 'uppercase', marginTop: 2 }}>days</div>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="fuel-kicker">Next Paycheck</div>
        <div style={{ fontSize: 15, fontWeight: 500, marginTop: 4 }}>{payDate}</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
          <div className="money" style={{ fontSize: 24, fontWeight: 500, color: 'oklch(0.86 0.21 145)' }}>${fmtMoney(net, 0)}</div>
          <span style={{ fontSize: 11, color: 'var(--text-3)' }}>projected net{delta ? ` · ${delta >= 0 ? '+' : '−'}$${fmtMoney(Math.abs(delta), 0)}` : ''}</span>
        </div>
        <div style={{ marginTop: 10, display: 'flex', gap: 4, height: 5, borderRadius: 3, overflow: 'hidden', background: 'rgba(255,255,255,0.04)' }}>
          <div style={{ flex: Math.max(0, savingsAlloc), background: 'oklch(0.86 0.21 145)' }} />
          <div style={{ flex: Math.max(0, retirement), background: 'oklch(0.72 0.18 265)' }} />
          <div style={{ flex: Math.max(1, net - savingsAlloc - retirement), background: 'var(--line-2)' }} />
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 6, fontSize: 10, color: 'var(--text-3)' }}>
          <span>${fmtMoney(savingsAlloc, 0)} savings</span>{retirement > 0 && <span>${fmtMoney(retirement, 0)} 401k</span>}<span style={{ marginLeft: 'auto' }}>${fmtMoney(Math.max(0, net - savingsAlloc - retirement), 0)} free</span>
        </div>
      </div>
    </div>
  );
}

function SavingsGoalCard({ saved, target, perPaycheckAlloc, daysToGoal }: { saved: number; target: number; perPaycheckAlloc: number; daysToGoal: number | null }) {
  const safeTarget = target > 0 ? target : 1;
  const pct = Math.min(100, Math.round((saved / safeTarget) * 100));
  const met = saved >= target;
  return (
    <div className="fuel-card" style={{ padding: 22, position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 20 }}>
      <svg viewBox="0 0 120 120" width="110" height="110" style={{ flex: '0 0 auto' }}>
        <defs>
          <linearGradient id="fuel-aptGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.86 0.21 145)" />
            <stop offset="100%" stopColor="oklch(0.7 0.2 170)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="48" fill="none" stroke="var(--line)" strokeWidth="8" />
        <circle cx="60" cy="60" r="48" fill="none" stroke="url(#fuel-aptGrad)" strokeWidth="8" strokeLinecap="round"
          strokeDasharray={2 * Math.PI * 48} strokeDashoffset={(2 * Math.PI * 48) * (1 - pct / 100)}
          style={{ transform: 'rotate(-90deg)', transformOrigin: '60px 60px', filter: 'drop-shadow(0 0 8px rgba(120,240,170,.4))', transition: 'stroke-dashoffset 1.4s cubic-bezier(.22,1,.36,1)' }} />
        <g transform="translate(60 60)">
          <path d="M-14 6 L-14 -2 L0 -14 L14 -2 L14 6 Z M-4 6 L-4 -2 L4 -2 L4 6" fill="none" stroke="oklch(0.86 0.21 145)" strokeWidth="1.5" opacity="0.8" />
        </g>
      </svg>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="fuel-kicker">Savings</div>
          {met && <span className="fuel-chip green" style={{ padding: '2px 7px', fontSize: 10 }}><Ic.Check style={{ width: 10, height: 10 }} /> Goal met</span>}
        </div>
        <div className="money" style={{ fontSize: 26, fontWeight: 500, marginTop: 4, letterSpacing: '-0.02em' }}>${fmtMoney(saved)}</div>
        <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>
          of ${fmtMoney(target, 0)}{met && <> · <span style={{ color: 'oklch(0.86 0.21 145)' }}>+${fmtMoney(saved - target)} over</span></>}
        </div>
        <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 500 }}>${fmtMoney(perPaycheckAlloc, 0)}/paycheck → savings</div>
            <div style={{ fontSize: 10, color: 'var(--text-3)' }}>Auto-allocated each payday</div>
          </div>
          {daysToGoal !== null && (
            <div style={{ textAlign: 'right' }}>
              <div className="money" style={{ fontSize: 20, fontWeight: 500, color: 'oklch(0.86 0.21 145)', lineHeight: 1 }}>{daysToGoal}</div>
              <div style={{ fontSize: 9, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.14em' }}>days left</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type WeekCat = { name: string; v: number; pct: number; color: string; icon: IconName; txns: { t: string; d: string; amt: number; note: string }[] };

function WeeklyBudgetRing({ cats, spent, budget, weekOffset, onWeekChange, weekLabel }: { cats: WeekCat[]; spent: number; budget: number; weekOffset: number; onWeekChange: (n: number) => void; weekLabel: string }) {
  const pct = Math.min(999, Math.round((spent / Math.max(budget, 1)) * 100));
  const remaining = budget - spent;
  const [open, setOpen] = useState<number | null>(null);
  const active = open !== null ? cats[open] : null;
  const accentMap: Record<string, string> = {
    amber: 'oklch(0.78 0.16 65)',
    '': 'oklch(0.86 0.21 145)',
    violet: 'oklch(0.72 0.18 265)',
    red: 'oklch(0.72 0.2 25)',
    slate: '#9aa0b0',
  };
  const isCurrentWeek = weekOffset === 0;
  return (
    <div className="fuel-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button onClick={() => onWeekChange(weekOffset - 1)} aria-label="Previous week"
              style={{ background: 'transparent', border: '1px solid var(--line)', color: 'var(--text-2)', borderRadius: 6, width: 22, height: 22, cursor: 'pointer', display: 'grid', placeItems: 'center', fontFamily: 'inherit', flexShrink: 0 }}>
              ‹
            </button>
            <div className="fuel-kicker" style={{ flex: 1 }}>{isCurrentWeek ? 'Weekly Spend' : weekLabel}</div>
            <button onClick={() => isCurrentWeek ? null : onWeekChange(weekOffset + 1)} disabled={isCurrentWeek} aria-label="Next week"
              style={{ background: 'transparent', border: '1px solid var(--line)', color: isCurrentWeek ? 'var(--text-3)' : 'var(--text-2)', borderRadius: 6, width: 22, height: 22, cursor: isCurrentWeek ? 'default' : 'pointer', display: 'grid', placeItems: 'center', fontFamily: 'inherit', flexShrink: 0, opacity: isCurrentWeek ? 0.4 : 1 }}>
              ›
            </button>
          </div>
          <div className="money" style={{ fontSize: 32, fontWeight: 500, letterSpacing: '-0.02em', marginTop: 4, lineHeight: 1 }}>${fmtMoney(spent)}</div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>{isCurrentWeek ? `of $${fmtMoney(budget, 0)} weekly spending share · Sun–Sat` : `${weekLabel} · target $${fmtMoney(budget, 0)}`}</div>
          <div style={{ marginTop: 8, fontSize: 12, color: remaining >= 0 ? 'oklch(0.86 0.21 145)' : 'oklch(0.72 0.2 25)' }}>
            ${fmtMoney(Math.abs(remaining))} <span style={{ color: 'var(--text-3)' }}>{remaining >= 0 ? 'still in spending share' : 'over · trims into savings rate'}</span>
          </div>
        </div>
        <Ring pct={pct} label="used" />
      </div>

      <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 20, rowGap: 12, flex: 1 }}>
        {cats.map((c, i) => {
          const isOpen = open === i;
          const accent = accentMap[c.color] ?? accentMap[''];
          const Icon = Ic[c.icon];
          return (
            <button key={i}
              onClick={() => setOpen(isOpen ? null : i)}
              style={{ background: isOpen ? 'rgba(255,255,255,0.04)' : 'transparent', border: `1px solid ${isOpen ? 'var(--line-2)' : 'transparent'}`, borderRadius: 10, padding: '6px 8px', margin: '-6px -8px', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', color: 'inherit', transition: 'background .15s,border-color .15s' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, marginBottom: 6 }}>
                <span style={{ width: 22, height: 22, borderRadius: 6, background: 'rgba(255,255,255,0.03)', display: 'grid', placeItems: 'center', color: accent, flexShrink: 0 }}>
                  <Icon style={{ width: 12, height: 12 }} />
                </span>
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                <span className="money" style={{ color: 'var(--text-2)', fontSize: 11 }}>${fmtMoney(c.v)}</span>
              </div>
              <div className="catbar"><i className={c.color} style={{ width: c.pct + '%', animation: `fuel-grow 1.2s cubic-bezier(.22,1,.36,1) both ${i * .1}s` }} /></div>
            </button>
          );
        })}
      </div>

      {active && (
        <div style={{ marginTop: 16, padding: '14px 16px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)', animation: 'fuel-rise .35s cubic-bezier(.22,1,.36,1) both' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(255,255,255,0.04)', display: 'grid', placeItems: 'center', color: accentMap[active.color] ?? accentMap[''] }}>
                {(() => { const I = Ic[active.icon]; return <I style={{ width: 14, height: 14 }} />; })()}
              </span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{active.name}</div>
                <div style={{ fontSize: 10, color: 'var(--text-3)' }}>{active.txns.length} transaction{active.txns.length === 1 ? '' : 's'} · this week</div>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="money" style={{ fontSize: 15, fontWeight: 500, color: accentMap[active.color] ?? accentMap[''] }}>${fmtMoney(active.v)}</div>
              <div style={{ fontSize: 10, color: 'var(--text-3)' }}>{active.pct}% of week</div>
            </div>
            <button type="button" aria-label="Close category detail" onClick={() => setOpen(null)} style={{ background: 'transparent', border: '1px solid var(--line)', color: 'var(--text-3)', borderRadius: 6, width: 22, height: 22, cursor: 'pointer', display: 'grid', placeItems: 'center', fontFamily: 'inherit' }}>×</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, margin: '0 -4px' }}>
            {active.txns.map((t, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 8px', borderRadius: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.t}</div>
                  {t.note && <div style={{ fontSize: 10, color: 'var(--text-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.note}</div>}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'Geist Mono', letterSpacing: '.04em' }}>{t.d}</div>
                <div className="money" style={{ fontSize: 12, fontWeight: 500, minWidth: 60, textAlign: 'right' }}>−${fmtMoney(t.amt)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Spending sparkline card
   ──────────────────────────────────────────────────────────── */

function SpendingChart({ daily }: { daily: Pt[] }) {
  const total30 = daily.reduce((s, d) => s + d.v, 0);
  return (
    <div className="fuel-card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <div className="fuel-kicker">Spending · 30 days</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 4 }}>
            <div className="money" style={{ fontSize: 28, fontWeight: 500 }}>${fmtMoney(total30, 0)}</div>
            <span className="fuel-chip amber"><Ic.ArrowDown style={{ width: 11, height: 11 }} /> -12% vs prev</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, fontSize: 10 }}>
          {['7D', '30D', '90D', 'YTD'].map((t, i) => (
            <span key={t} className="fuel-chip" style={i === 1 ? { color: 'var(--text)', borderColor: 'var(--line-2)' } : {}}>{t}</span>
          ))}
        </div>
      </div>
      <Sparkline data={daily} color="oklch(0.86 0.21 145)" height={190} />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Cash flow — animated particle viz
   ──────────────────────────────────────────────────────────── */

type FlowSrc = { id: string; label: string; sub: string; v: number; color: string; icon: IconName };
type FlowDst = { id: string; label: string; sub: string; v: number; pct: number; color: string; icon: IconName; saved?: boolean };

function CashFlow({ sources, dests, inflow, outflow, saved }: { sources: FlowSrc[]; dests: FlowDst[]; inflow: number; outflow: number; saved: number }) {
  const saveRate = inflow > 0 ? (saved / inflow) * 100 : 0;
  const savedCats = dests.filter(d => d.saved).length;
  return (
    <div className="fuel-card" style={{ padding: 0, background: 'var(--card)', overflow: 'hidden' }}>
      <div style={{ padding: '22px 26px 20px', borderBottom: '1px solid var(--line)', background: 'linear-gradient(180deg, rgba(120,240,170,0.04), transparent)' }}>
        <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
          <div>
            <div className="fuel-kicker">Cash Flow · {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
              <div className="money" style={{ fontSize: 38, fontWeight: 500, letterSpacing: '-0.025em', color: 'oklch(0.86 0.21 145)' }}>
                ${fmtMoney(saved, 0)}
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-2)' }}>saved this month · {saveRate.toFixed(1)}% of income</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {[
              { l: 'Money In', v: inflow, c: 'oklch(0.86 0.21 145)', s: sources.length > 0 ? sources.map(s => s.label.split(' ')[0]).join(' + ') : 'no income yet' },
              { l: 'Spent', v: outflow, c: 'oklch(0.78 0.16 65)', s: `${dests.filter(d => !d.saved).length} categor${dests.filter(d => !d.saved).length === 1 ? 'y' : 'ies'}` },
              { l: 'Saved', v: saved, c: 'oklch(0.86 0.21 145)', s: `${savedCats} bucket${savedCats === 1 ? '' : 's'}` },
            ].map((s, i) => (
              <div key={i} style={{ padding: '10px 16px', border: '1px solid var(--line)', borderRadius: 12, minWidth: 130, background: 'rgba(255,255,255,0.02)' }}>
                <div className="fuel-kicker" style={{ fontSize: 9 }}>{s.l}</div>
                <div className="money" style={{ fontSize: 18, fontWeight: 500, color: s.c, marginTop: 2 }}>${fmtMoney(s.v, 0)}</div>
                <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 1 }}>{s.s}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding: '32px 36px 40px' }}>
        <FlowViz sources={sources} dests={dests} saved={saved} />
      </div>
    </div>
  );
}

function FlowViz({ sources, dests, saved }: { sources: FlowSrc[]; dests: FlowDst[]; saved: number }) {
  const W = 1200, H = 480;
  const hub = { x: W * 0.38, y: H / 2 };
  const srcX = 260, dstX = W - 280;

  const srcY = sources.map((_, i, a) => H / 2 + (i - (a.length - 1) / 2) * 110);
  const dstY = dests.map((_, i, a) => {
    if (a.length === 1) return H / 2;
    return 60 + i * ((H - 120) / (a.length - 1));
  });

  const buildPath = (x1: number, y1: number, x2: number, y2: number) => {
    const cx = (x1 + x2) / 2;
    return `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
  };

  const linksIn = sources.map((s, i) => ({
    id: `in-${s.id}`, d: buildPath(srcX + 44, srcY[i], hub.x - 36, hub.y),
    color: s.color, dur: 3.2 + i * 0.4, delay: i * 0.8,
  }));
  const linksOut = dests.map((d, i) => ({
    id: `out-${d.id}`, d: buildPath(hub.x + 36, hub.y, dstX - 8, dstY[i]),
    color: d.color, dur: 2.6 + i * 0.25, delay: 1.4 + i * 0.3,
  }));

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block', overflow: 'visible' }}>
        <defs>
          <radialGradient id="fv-hub" cx="50%" cy="45%">
            <stop offset="0%" stopColor="oklch(0.95 0.15 145)" stopOpacity="0.9" />
            <stop offset="55%" stopColor="oklch(0.6 0.2 150)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="oklch(0.3 0.1 150)" stopOpacity="0" />
          </radialGradient>
          {[...linksIn, ...linksOut].map(l => (
            <linearGradient key={l.id} id={`fv-g-${l.id}`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor={l.color} stopOpacity="0.55" />
              <stop offset="100%" stopColor={l.color} stopOpacity="0.15" />
            </linearGradient>
          ))}
        </defs>

        {[...linksIn, ...linksOut].map(l => (
          <g key={l.id}>
            <path d={l.d} stroke={`url(#fv-g-${l.id})`} strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {[0, 1, 2].map(n => (
              <circle key={n} r="3.2" fill={l.color} style={{ filter: `drop-shadow(0 0 6px ${l.color})` }}>
                <animateMotion dur={`${l.dur}s`} begin={`${l.delay + n * (l.dur / 3)}s`} repeatCount="indefinite" path={l.d} />
                <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.85;1" dur={`${l.dur}s`} begin={`${l.delay + n * (l.dur / 3)}s`} repeatCount="indefinite" />
              </circle>
            ))}
          </g>
        ))}

        <g>
          <circle cx={hub.x} cy={hub.y} r="60" fill="url(#fv-hub)" />
          <circle cx={hub.x} cy={hub.y} r="34" fill="rgba(10,14,18,0.9)" stroke="oklch(0.86 0.21 145)" strokeOpacity="0.5" strokeWidth="1" />
          <circle cx={hub.x} cy={hub.y} r="34" fill="none" stroke="oklch(0.86 0.21 145)" strokeOpacity="0.3" strokeWidth="1">
            <animate attributeName="r" values="34;52;34" dur="4s" repeatCount="indefinite" />
            <animate attributeName="stroke-opacity" values="0.45;0;0.45" dur="4s" repeatCount="indefinite" />
          </circle>
          <text x={hub.x} y={hub.y - 4} textAnchor="middle" fontSize="10" letterSpacing="2" fill="var(--text-3)" fontFamily="Geist" fontWeight="600">YOU</text>
          <text x={hub.x} y={hub.y + 12} textAnchor="middle" fontSize="15" fill="var(--text)" fontFamily="Geist Mono" fontWeight="500">${fmtMoney(saved, 0)}</text>
          <text x={hub.x} y={hub.y + 26} textAnchor="middle" fontSize="9" fill="oklch(0.86 0.21 145)" fontFamily="Geist" fontWeight="500">saved this month</text>
        </g>

        {sources.map((s, i) => {
          const Icon = Ic[s.icon];
          return (
            <g key={s.id}>
              <circle cx={srcX} cy={srcY[i]} r={26} fill={s.color} fillOpacity="0.12" stroke={s.color} strokeOpacity="0.55" strokeWidth="1.2" />
              <foreignObject x={srcX - 10} y={srcY[i] - 10} width="20" height="20">
                <div style={{ color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
                  <Icon style={{ width: 20, height: 20 }} />
                </div>
              </foreignObject>
              <text x={srcX - 40} y={srcY[i] - 18} textAnchor="end" fontSize="13" fill="var(--text)" fontFamily="Geist" fontWeight="600">{s.label}</text>
              <text x={srcX - 40} y={srcY[i] - 2} textAnchor="end" fontSize="10" fill="var(--text-3)" fontFamily="Geist">{s.sub}</text>
              <text x={srcX - 40} y={srcY[i] + 16} textAnchor="end" fontSize="13" fill={s.color} fontFamily="Geist Mono" fontWeight="500">+${fmtMoney(s.v, 0)}</text>
            </g>
          );
        })}

        {dests.map((d, i) => {
          const Icon = Ic[d.icon];
          const tileW = 260;
          return (
            <foreignObject key={d.id} x={dstX - 4} y={dstY[i] - 26} width={tileW} height="52">
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px 0 14px', borderRadius: 10, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)', borderLeft: `3px solid ${d.color}`, boxSizing: 'border-box' }}>
                <span style={{ color: d.color, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                  <Icon style={{ width: 18, height: 18 }} />
                </span>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.label}</span>
                    {d.saved && <span style={{ fontSize: 8, letterSpacing: '.12em', padding: '1px 5px', borderRadius: 4, background: 'rgba(120,240,170,0.1)', color: 'oklch(0.86 0.21 145)', border: '1px solid rgba(120,240,170,0.25)', flexShrink: 0 }}>SAVED</span>}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.sub}</div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="money" style={{ fontSize: 14, color: d.color, fontWeight: 600 }}>${fmtMoney(d.v, 0)}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'Geist Mono' }}>{d.pct}%</div>
                </div>
              </div>
            </foreignObject>
          );
        })}
      </svg>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Transactions list + Subscriptions
   ──────────────────────────────────────────────────────────── */

function pickTxnIcon(description: string, category: string): IconName {
  const d = description.toLowerCase();
  if (/shell|exxon|chevron|bp|qt|7-eleven|costco gas|sam'?s gas|gas\b/.test(d)) return 'Fuel';
  if (/kroger|heb|h-e-b|costco|sam's|aldi|walmart|target|trader joe|whole foods/.test(d)) return 'Cart';
  if (/starbucks|dutch|dunkin|coffee|chipotle|mcdonald|subway|taco|wendy|panera/.test(d)) return 'Coffee';
  if (/payroll|direct deposit|direct dep/.test(d)) return 'Bolt';
  if (/prime video|netflix|hulu|disney|max\b|paramount/.test(d)) return 'Film';
  if (/claude|openai|anthropic|google ai|perplexity|chatgpt/.test(d)) return 'AI';
  if (/la fitness|gym|planet fitness/.test(d)) return 'Dumbbell';
  if (/spotify|apple music|tidal/.test(d)) return 'Music';
  if (/zelle/.test(d)) return 'Bolt';
  if (category === 'income') return 'Bolt';
  if (category === 'subscriptions') return 'Spark';
  return 'Card';
}

function TransactionsCard({ transactions }: { transactions: Transaction[] }) {
  const recent = transactions.slice(0, 10);
  return (
    <div className="fuel-card">
      <div className="fuel-card-hd">
        <div>
          <div className="fuel-card-ttl">Recent Transactions</div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 3 }}>Last {recent.length} · across all accounts</div>
        </div>
        <Link href="/subscriptions" style={{ fontSize: 11, color: 'var(--text-2)', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}>View all <Ic.ArrowRight style={{ width: 11, height: 11 }} /></Link>
      </div>
      <table className="fuel-tx">
        <thead>
          <tr><th>Merchant</th><th>Category</th><th>Date</th><th style={{ textAlign: 'right' }}>Amount</th></tr>
        </thead>
        <tbody>
          {recent.map((t, i) => {
            const iconName = pickTxnIcon(t.description, t.category);
            const Icon = Ic[iconName];
            const d = new Date(t.date + 'T12:00:00');
            const dLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            const tag = t.category === 'income' ? 'Income'
              : t.category === 'subscriptions' || t.category === 'entertainment' ? 'Sub'
              : t.category === 'gas' ? 'Commute'
              : t.category === 'food-groceries' ? 'Groceries'
              : t.category.startsWith('food-') ? 'Food'
              : t.category === 'transfer' ? 'Transfer'
              : t.category === 'debt-payoff' ? 'Debt'
              : 'Spend';
            const isIncome = t.amount > 0;
            return (
              <tr key={i}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(255,255,255,0.03)', display: 'grid', placeItems: 'center', color: 'var(--text-2)' }}>
                      <Icon style={{ width: 14, height: 14 }} />
                    </span>
                    <div>
                      <div style={{ fontWeight: 500 }}>{t.description}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{tag}</div>
                    </div>
                  </div>
                </td>
                <td style={{ color: 'var(--text-2)' }}>{t.category}</td>
                <td style={{ color: 'var(--text-3)' }}>{dLabel}</td>
                <td className="money" style={{ textAlign: 'right', fontWeight: 500, color: isIncome ? 'oklch(0.86 0.21 145)' : 'var(--text)' }}>
                  {isIncome ? '+' : '−'}${fmtMoney(Math.abs(t.amount))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type Sub = { m: string; amt: number; when: string; icon: IconName; flag: 'spike' | null };

function SubsCard({ subs }: { subs: Sub[] }) {
  const subTotal = subs.reduce((s, x) => s + x.amt, 0);
  const anomalies = subs.filter(s => s.flag === 'spike').length;
  return (
    <div className="fuel-card">
      <div className="fuel-card-hd">
        <div>
          <div className="fuel-card-ttl">Upcoming Subscriptions</div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 3 }}>Next 30 days · <span className="money">${fmtMoney(subTotal)}</span> total</div>
        </div>
        {anomalies > 0 && <span className="fuel-chip red"><Ic.Flame style={{ width: 11, height: 11 }} /> {anomalies} {anomalies === 1 ? 'anomaly' : 'anomalies'}</span>}
      </div>
      {subs.length === 0 && (
        <div style={{ padding: '24px 18px', color: 'var(--text-3)', fontSize: 12 }}>No subscription charges detected in the last 90 days.</div>
      )}
      <div style={{ padding: 6 }}>
        {subs.map((s, i) => {
          const Icon = Ic[s.icon];
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10 }}>
              <span style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(255,255,255,0.04)', display: 'grid', placeItems: 'center', color: 'var(--text-2)' }}>
                <Icon style={{ width: 14, height: 14 }} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{s.m}</span>
                  {s.flag === 'spike' && <span className="fuel-chip red" style={{ padding: '2px 6px', fontSize: 9 }}>↑ spike</span>}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-3)' }}>Charges {s.when}</div>
              </div>
              <div className="money" style={{ fontSize: 13, fontWeight: 500 }}>${fmtMoney(s.amt)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Page
   ──────────────────────────────────────────────────────────── */

export default function Dashboard() {
  const { transactions, profile, balances, savingsAccountIds, investments, goals } = useFinanceData();

  // net worth (derived from real balances + investments)
  const investmentTotal = investments.reduce((s, inv) => s + inv.balance, 0);
  const netWorth = balances.total + investmentTotal;

  // savings goal — single source of truth for target + (optional) deadline
  const savingsGoal = useMemo(() => goals.find(g => g.id === 'savings') ?? goals[0], [goals]);
  const goalDeadlineDays = useMemo(() => (
    savingsGoal?.deadline ? daysUntil(new Date(savingsGoal.deadline + 'T12:00:00')) : null
  ), [savingsGoal]);

  // this-month signed net: positive = surplus, negative = overspend.
  // Don't clamp — a red month should read red.
  const deltaMonth = useMemo(() => {
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    return transactions
      .filter(t => t.date >= monthStart && t.category !== 'transfer')
      .reduce((s, t) => s + t.amount, 0);
  }, [transactions]);

  // paycheck — compute from live transaction history so it never goes stale
  const paycheckNet = getProjectedPaycheckNet(profile, transactions);
  const paycheckDelta = paycheckNet - (profile.lastPaycheck?.net ?? paycheckNet);
  const nextPayday = getNextPayday(profile);

  // per-paycheck allocation breakdown (savings goal + 401k)
  const savingsAlloc = savingsGoal?.perPaycheckAllocation ?? 0;
  const retPctTop = profile.retirement401k?.percent ?? 0;
  const grossPerPayTop = profile.nextPaycheckProjection?.estimatedGross ?? profile.lastPaycheck?.gross ?? 0;
  const retirementPerPay = Math.round(grossPerPayTop * (retPctTop / 100));

  // daily 30 / weekly spend
  const daily30: Pt[] = useMemo(() =>
    dailySpendingLast30(transactions).map(d => ({
      v: d.amount,
      l: new Date(d.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    })), [transactions]);

  const [weekOffset, setWeekOffset] = useState(0);
  const spentThisWeek = useMemo(() => spendingThisWeek(transactions, undefined, weekOffset), [transactions, weekOffset]);
  const totalGoalAlloc = goals.reduce((s, g) => s + g.perPaycheckAllocation, 0);
  // Semi-monthly pay = 24/year ÷ 52 weeks ≈ 2.167 weeks/check.
  // Subtract per-check goal allocation, then divide by weeks/check to get weekly discretionary.
  const WEEKS_PER_SEMIMONTHLY = 52 / 24;
  const weeklyBudget = Math.max(100, (paycheckNet - totalGoalAlloc) / WEEKS_PER_SEMIMONTHLY);

  const weekLabel = useMemo(() => {
    const { startStr, endStr } = currentWeekRange(new Date(), weekOffset);
    const start = new Date(startStr + 'T12:00:00');
    const end = new Date(endStr + 'T12:00:00');
    const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${fmt(start)}–${fmt(end)}`;
  }, [weekOffset]);

  // week categories — group week's txns (Sun–Sat) by the Fuel design's broad buckets
  const weekCats: WeekCat[] = useMemo(() => {
    const { startStr, endStr } = currentWeekRange(new Date(), weekOffset);
    const weekTxns = transactions.filter(t =>
      t.date >= startStr && t.date <= endStr &&
      t.amount < 0 &&
      t.category !== 'transfer' && t.category !== 'debt-payoff' && t.category !== 'income'
    );
    const buckets: Record<string, { cat: WeekCat }> = {
      'Gas & Commute': { cat: { name: 'Gas & Commute', v: 0, pct: 0, color: 'amber', icon: 'Fuel', txns: [] } },
      'Groceries': { cat: { name: 'Groceries', v: 0, pct: 0, color: '', icon: 'Cart', txns: [] } },
      'Food & Coffee': { cat: { name: 'Food & Coffee', v: 0, pct: 0, color: 'violet', icon: 'Coffee', txns: [] } },
      'Subscriptions': { cat: { name: 'Subscriptions', v: 0, pct: 0, color: 'red', icon: 'Bolt', txns: [] } },
      'Other': { cat: { name: 'Other', v: 0, pct: 0, color: 'slate', icon: 'Plus', txns: [] } },
    };
    const pick = (t: Transaction): string => {
      if (t.category === 'gas') return 'Gas & Commute';
      if (t.category === 'food-groceries') return 'Groceries';
      if (t.category.startsWith('food-')) return 'Food & Coffee';
      if (t.category === 'subscriptions' || t.category === 'entertainment') return 'Subscriptions';
      return 'Other';
    };
    for (const t of weekTxns) {
      const key = pick(t);
      const bucket = buckets[key].cat;
      const amt = Math.abs(t.amount);
      bucket.v += amt;
      bucket.txns.push({
        t: t.description,
        d: new Date(t.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        amt,
        note: '',
      });
    }
    const cats = Object.values(buckets).map(b => b.cat).filter(c => c.v > 0 || c.name === 'Other');
    const total = cats.reduce((s, c) => s + c.v, 0) || 1;
    for (const c of cats) c.pct = Math.round((c.v / total) * 100);
    return cats;
  }, [transactions, weekOffset]);

  // cash flow — this-month sources/dests, all derived from real transactions.
  const { cashSources, cashDests, cashIn, cashOut, cashSaved } = useMemo(() => {
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const monthTxns = transactions.filter(t => t.date >= monthStart && t.category !== 'transfer');
    const empEsc = (profile.employer ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const payRe = new RegExp([empEsc, 'PAYROLL', 'DIRECT DEP', 'DIR DEP', 'DIRECT DEPOSIT'].filter(Boolean).join('|'), 'i');
    const paychecks = monthTxns.filter(t => payRe.test(t.description) && t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const side = monthTxns.filter(t => t.amount > 0 && !payRe.test(t.description) && t.category === 'income').reduce((s, t) => s + t.amount, 0);
    const outflow = monthTxns.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
    const payrollSub = profile.annualSalary > 0 ? `semi-monthly · $${Math.round(profile.annualSalary / 1000)}K` : 'paycheck';
    const sources: FlowSrc[] = [];
    if (paychecks > 0) sources.push({ id: 'pay', label: profile.employer ? `${profile.employer} Payroll` : 'Payroll', sub: payrollSub, v: paychecks, color: 'oklch(0.86 0.21 145)', icon: 'Bolt' });
    if (side > 0) sources.push({ id: 'side', label: 'Side Income', sub: profile.sideIncome?.source || 'side income', v: side, color: 'oklch(0.72 0.18 265)', icon: 'Plus' });
    // No fabricated fallback — empty sources render as empty state in FlowViz.

    const catTotals: Record<string, number> = {};
    for (const t of monthTxns) {
      if (t.amount < 0) catTotals[t.category] = (catTotals[t.category] ?? 0) + Math.abs(t.amount);
    }
    // Savings contributions = positive inflows into savings-classified accounts this month
    const aptContrib = transactions
      .filter(t => t.date >= monthStart && savingsAccountIds.includes(t.account) && t.amount > 0)
      .reduce((s, t) => s + t.amount, 0);
    // 401k contribution — gross × 401k% per paycheck; count paychecks landed this month
    const paysThisMonth = (profile.paySchedule ?? []).filter(d => d >= monthStart && d <= new Date().toISOString().slice(0, 10)).length;
    const retPct = profile.retirement401k?.percent ?? 0;
    const grossPerPay = (profile.nextPaycheckProjection?.estimatedGross ?? profile.lastPaycheck?.gross ?? 0);
    const retirement = Math.round(grossPerPay * (retPct / 100) * paysThisMonth);

    const subsCount = monthTxns.filter(t => t.category === 'subscriptions').length;
    const destSeed: FlowDst[] = [
      { id: 'sav', label: 'Savings', sub: 'to savings', v: Math.round(aptContrib), pct: 0, color: 'oklch(0.86 0.21 145)', icon: 'Home', saved: true },
      ...(retirement > 0 ? [{ id: 'ret', label: '401k Pretax', sub: `${retPct}% · ${paysThisMonth} pay${paysThisMonth === 1 ? '' : 's'}`, v: retirement, pct: 0, color: 'oklch(0.72 0.18 265)', icon: 'Chart' as IconName, saved: true }] : []),
      { id: 'food', label: 'Food & Groceries', sub: 'groceries + dining', v: Math.round((catTotals['food-groceries'] ?? 0) + (catTotals['food-dining'] ?? 0) + (catTotals['food-fast-food'] ?? 0) + (catTotals['food-drinks'] ?? 0) + (catTotals['food-convenience'] ?? 0) + (catTotals['food-delivery'] ?? 0)), pct: 0, color: 'oklch(0.78 0.16 65)', icon: 'Cart' },
      { id: 'gas', label: 'Gas & Commute', sub: profile.commute?.roundTripMiles ? `${profile.commute.roundTripMiles}mi RT` : 'fuel', v: Math.round(catTotals['gas'] ?? 0), pct: 0, color: 'oklch(0.72 0.16 40)', icon: 'Fuel' },
      { id: 'subs', label: 'Subscriptions', sub: `${subsCount} charge${subsCount === 1 ? '' : 's'}`, v: Math.round((catTotals['subscriptions'] ?? 0) + (catTotals['entertainment'] ?? 0)), pct: 0, color: 'oklch(0.72 0.2 15)', icon: 'Receipt' },
    ];
    // Percentages are of total money routed (spent + saved). So %s sum to <= 100.
    const totalRouted = Math.max(1, outflow + Math.max(0, aptContrib) + Math.max(0, retirement));
    const dests: FlowDst[] = destSeed
      .filter(d => d.v > 0)
      .map(d => ({ ...d, pct: Math.min(100, Math.round((d.v / totalRouted) * 100)) }));

    const totalSaved = Math.max(0, aptContrib) + Math.max(0, retirement);
    return {
      cashSources: sources,
      cashDests: dests,
      cashIn: paychecks + side,
      cashOut: outflow,
      cashSaved: totalSaved,
    };
  }, [transactions, profile]);

  // Upcoming subscriptions — derived from subscription-category transactions in the last 90 days.
  // For each unique merchant: latest charge, amount, project next charge ~1mo after.
  // Flag "spike" when latest > 1.3× the median of prior charges.
  const subs: Sub[] = useMemo(() => {
    const today = new Date();
    const floor = new Date(today); floor.setDate(floor.getDate() - 90);
    const floorStr = `${floor.getFullYear()}-${String(floor.getMonth() + 1).padStart(2, '0')}-${String(floor.getDate()).padStart(2, '0')}`;
    // Normalize merchant key (strip trailing ids/numbers/debit codes)
    const normalize = (desc: string) => desc
      .replace(/\b(POS DEBIT|RECURRING|PAYMENT|AUTOPAY|DEBIT|SUBSCRIPTION)\b/gi, '')
      .replace(/#\d+|\*\d+|\d{4,}/g, '')
      .replace(/[^\w\s.-]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 3)
      .join(' ');
    const byMerchant = new Map<string, { desc: string; charges: { date: string; amt: number }[] }>();
    for (const t of transactions) {
      if (t.date < floorStr) continue;
      if (t.category !== 'subscriptions') continue;
      if (t.amount >= 0) continue;
      const key = normalize(t.description).toUpperCase();
      if (!key) continue;
      const entry = byMerchant.get(key) ?? { desc: t.description, charges: [] };
      entry.charges.push({ date: t.date, amt: Math.abs(t.amount) });
      byMerchant.set(key, entry);
    }
    const out: Sub[] = [];
    for (const entry of byMerchant.values()) {
      const sorted = entry.charges.sort((a, b) => (a.date < b.date ? 1 : -1));
      const latest = sorted[0];
      const next = new Date(latest.date + 'T12:00:00');
      next.setMonth(next.getMonth() + 1);
      // Spike detection
      const priors = sorted.slice(1).map(c => c.amt);
      const median = priors.length > 0 ? [...priors].sort((a, b) => a - b)[Math.floor(priors.length / 2)] : latest.amt;
      const flag: 'spike' | null = priors.length > 0 && latest.amt > median * 1.3 ? 'spike' : null;
      out.push({
        m: entry.desc.replace(/\b(POS DEBIT|RECURRING|PAYMENT|AUTOPAY|DEBIT|SUBSCRIPTION)\b/gi, '').replace(/\s+/g, ' ').trim(),
        amt: latest.amt,
        when: next.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        icon: pickTxnIcon(entry.desc, 'subscriptions'),
        flag,
      });
    }
    return out.sort((a, b) => b.amt - a.amt).slice(0, 8);
  }, [transactions]);

  // account strip (net-worth card)
  const accounts = [
    { l: 'Checking', v: balances.checking, s: 'cash' },
    { l: 'Savings', v: balances.savings, s: 'savings', accent: true },
    { l: 'Investments', v: investmentTotal, s: investments.length > 0 ? 'invested' : 'not connected' },
  ];

  // Real savings rate: (inflow − outflow) / inflow × 100. 0 when no inflow yet this month.
  const savingsRate = cashIn > 0 ? ((cashIn - cashOut) / cashIn) * 100 : 0;

  return (
    <>
      <div className="fuel-rise" style={{ animationDelay: '40ms' }}>
        <HeroNetWorth
          netWorth={netWorth}
          deltaMonth={deltaMonth}
          accounts={accounts}
          savingsRate={savingsRate}
          daysToGoal={goalDeadlineDays}
        />
      </div>
      <div className="fuel-rise" style={{ animationDelay: '120ms', display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: 16 }}>
        <div style={{ display: 'grid', gridTemplateRows: '1fr 1fr', gap: 16 }}>
          <PaycheckCard nextPayday={nextPayday} net={paycheckNet} delta={paycheckDelta} savingsAlloc={savingsAlloc} retirement={retirementPerPay} />
          <SavingsGoalCard saved={balances.savings} target={savingsGoal?.target ?? 10000} perPaycheckAlloc={savingsGoal?.perPaycheckAllocation ?? 0} daysToGoal={goalDeadlineDays} />
        </div>
        <WeeklyBudgetRing cats={weekCats} spent={spentThisWeek} budget={weeklyBudget} weekOffset={weekOffset} onWeekChange={setWeekOffset} weekLabel={weekLabel} />
      </div>
      <div className="fuel-rise" style={{ animationDelay: '200ms' }}>
        <SpendingChart daily={daily30} />
      </div>
      <div className="fuel-rise" style={{ animationDelay: '240ms' }}>
        <CashFlow sources={cashSources} dests={cashDests} inflow={cashIn} outflow={cashOut} saved={cashSaved} />
      </div>
      <div className="fuel-rise" style={{ animationDelay: '260ms', display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 16 }}>
        <TransactionsCard transactions={transactions} />
        <SubsCard subs={subs} />
      </div>
    </>
  );
}
