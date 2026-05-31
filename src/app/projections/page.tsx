'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Ic, type IconName } from '../../components/fuel/icons';
import { useFinanceData } from '../../lib/use-finance-data';
import { getProjectedPaycheckNet } from '../../lib/data';
import { moveOutSimulation } from '../../lib/calculations';

/* ────────────────────────────────────────────────────────────
   helpers
   ──────────────────────────────────────────────────────────── */

const ACCENT = 'oklch(0.86 0.21 145)';

function buildPayDates(n: number) {
  const out: Date[] = [];
  const today = new Date();
  let y = today.getFullYear(), m = today.getMonth();
  while (out.length < n) {
    const mid = new Date(y, m, 15);
    const eom = new Date(y, m + 1, 0);
    if (mid > today) out.push(mid);
    if (eom > today && out.length < n) out.push(eom);
    m++;
    if (m > 11) { m = 0; y++; }
  }
  return out;
}

type Forecast = { i: number; date: Date; deposit: number; bal: number; monthLabel: string };

function buildForecast(startingBalance: number, perPaycheck: number, rate: number, n = 18): Forecast[] {
  const dates = buildPayDates(n);
  const monthlyRate = rate / 100 / 12;
  const daysPerPay = 15;
  let bal = startingBalance;
  return dates.map((d, i) => {
    bal = bal * (1 + monthlyRate * (daysPerPay / 30.44)) + perPaycheck;
    return { i, date: d, deposit: perPaycheck, bal, monthLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };
  });
}

const fmt = (n: number, frac = 0) =>
  (Number.isFinite(n) ? n : 0).toLocaleString('en-US', { minimumFractionDigits: frac, maximumFractionDigits: frac });

/* ────────────────────────────────────────────────────────────
   LiquidSavings jar — animated sine-wave fill
   ──────────────────────────────────────────────────────────── */

function LiquidSavings({ current, target, scenarioColor }: { current: number; target: number; scenarioColor: string }) {
  const safeTarget = Math.max(target, 1);
  const pct = Math.max(0, Math.min(100, (current / safeTarget) * 100));
  const targetFillY = 180 - (pct / 100) * 148;

  const [fillY, setFillY] = useState(180);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    let raf = 0, start: number | null = null;
    const duration = 1800;
    const from = 180;
    const to = targetFillY;
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    const step = (ts: number) => {
      if (start === null) start = ts;
      const t = Math.min(1, (ts - start) / duration);
      setFillY(from + (to - from) * ease(t));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [targetFillY]);

  useEffect(() => {
    let raf = 0;
    const loop = (ts: number) => { setPhase(ts / 1000); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const buildWave = (amp: number, freq: number, offs: number, phaseMul: number) => {
    const segs = 24;
    let d = '';
    for (let i = 0; i <= segs; i++) {
      const x = 55 + (90 * i / segs);
      const y = fillY + offs + Math.sin(x * freq + phase * phaseMul) * amp;
      d += (i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`);
    }
    d += ' L 145 188 L 55 188 Z';
    return d;
  };

  const targetK = (safeTarget / 1000).toFixed(0);

  return (
    <div style={{ position: 'relative', width: 220, height: 220, flexShrink: 0 }}>
      <svg viewBox="0 0 200 200" style={{ width: '100%', height: '100%' }}>
        <defs>
          <linearGradient id="proj-liquidGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={scenarioColor} stopOpacity="0.75" />
            <stop offset="100%" stopColor={scenarioColor} stopOpacity="0.25" />
          </linearGradient>
          <clipPath id="proj-jarClip">
            <path d="M55 30 L55 40 Q55 45 58 47 L60 50 L60 180 Q60 188 68 188 L132 188 Q140 188 140 180 L140 50 L142 47 Q145 45 145 40 L145 30 Z" />
          </clipPath>
        </defs>
        <path d="M55 30 L55 40 Q55 45 58 47 L60 50 L60 180 Q60 188 68 188 L132 188 Q140 188 140 180 L140 50 L142 47 Q145 45 145 40 L145 30 Z"
          fill="rgba(255,255,255,0.02)" stroke="var(--line-2)" strokeWidth="1.5" />
        <rect x="50" y="22" width="100" height="10" rx="2" fill="rgba(255,255,255,0.04)" stroke="var(--line-2)" strokeWidth="1" />

        <g clipPath="url(#proj-jarClip)">
          <path d={buildWave(1.6, 0.22, 1, -2.4)} fill={scenarioColor} opacity="0.35" />
          <path d={buildWave(2.2, 0.18, 0, 1.6)} fill="url(#proj-liquidGrad)" />
          <path d={buildWave(2.2, 0.18, 0, 1.6)} fill="none" stroke={scenarioColor} strokeWidth="1" opacity="0.9"
            style={{ filter: `drop-shadow(0 0 3px ${scenarioColor})` }} />

          {fillY < 170 && [0, 1, 2, 3].map(i => {
            const bx = 70 + i * 18;
            const cycle = 2.8 + i * 0.4;
            const t = ((phase + i * 0.7) % cycle) / cycle;
            const by = 180 - t * (180 - fillY - 4);
            const op = t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1;
            return (
              <circle key={i} cx={bx + Math.sin(phase * 2 + i) * 1.2} cy={by}
                r={1.2 + (i % 3) * 0.4} fill="rgba(255,255,255,0.5)" opacity={op * 0.7} />
            );
          })}
        </g>

        <line x1="50" y1="32" x2="150" y2="32" stroke={scenarioColor} strokeWidth="1" strokeDasharray="3 2" opacity="0.5" />
        <text x="148" y="28" textAnchor="end" fontSize="8" fill={scenarioColor} fontFamily="Geist Mono" letterSpacing=".08em">${targetK}K GOAL</text>

        <text x="100" y="106" textAnchor="middle" fontSize="28" fontWeight="500" fill="var(--text)" fontFamily="Geist">{Math.round(pct)}%</text>
        <text x="100" y="122" textAnchor="middle" fontSize="9" fill="var(--text-3)" fontFamily="Geist" letterSpacing=".14em">OF ${targetK}K</text>
        <text x="100" y="138" textAnchor="middle" fontSize="8" fill="var(--text-3)" fontFamily="Geist Mono" opacity="0.7">${current.toLocaleString('en-US', { maximumFractionDigits: 0 })} saved</text>
      </svg>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   DepositStream — paycheck → savings particle flow
   ──────────────────────────────────────────────────────────── */

function DepositStream({ color, per, intensity, label }: { color: string; per: number; intensity: number; label: string }) {
  const count = Math.round(6 + intensity * 8);
  const speed = 4 - intensity * 2;
  const [phase, setPhase] = useState(0);
  const rafRef = useRef(0);
  useEffect(() => {
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      setPhase(p => (p + dt) % 10000);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const particles: { x: number; y: number; op: number; r: number; i: number }[] = [];
  for (let i = 0; i < count; i++) {
    const t = ((phase / speed) + i / count) % 1;
    const x = 80 + t * 300;
    const wave = Math.sin(t * Math.PI * 3 + i) * 3;
    const y = 34 + wave;
    const fadeIn = t < 0.08 ? t / 0.08 : 1;
    const fadeOut = t > 0.92 ? (1 - t) / 0.08 : 1;
    const op = fadeIn * fadeOut;
    const r = 1.8 + (i % 3) * 0.6;
    particles.push({ x, y, op, r, i });
  }

  const uniq = label.replace(/\s+/g, '-');

  return (
    <svg viewBox="0 0 400 68" style={{ width: '100%', height: 68, overflow: 'visible' }}>
      <defs>
        <linearGradient id={`proj-stream-${uniq}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={color} stopOpacity="0" />
          <stop offset="50%" stopColor={color} stopOpacity="0.45" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`proj-glow-${uniq}`} cx="50%" cy="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.4" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <filter id={`proj-blur-${uniq}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="0.6" />
        </filter>
      </defs>

      <g transform="translate(40 34)">
        <circle r="18" fill={`url(#proj-glow-${uniq})`} />
        <circle r="11" fill="rgba(255,255,255,0.03)" stroke={color} strokeOpacity="0.6" strokeWidth="1" />
        <circle r="4" fill={color} style={{ filter: `drop-shadow(0 0 4px ${color})` }}>
          <animate attributeName="r" values="4;6;4" dur="2s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;0.7;1" dur="2s" repeatCount="indefinite" />
        </circle>
        <text x="0" y="-22" textAnchor="middle" fontSize="9" fill="var(--text-2)" fontFamily="Geist" fontWeight="500">PAYCHECK</text>
        <text x="0" y="28" textAnchor="middle" fontSize="8" fill={color} fontFamily="Geist Mono">+${fmt(per)}</text>
      </g>

      <line x1="58" y1="34" x2="380" y2="34" stroke={`url(#proj-stream-${uniq})`} strokeWidth="2" />
      <line x1="58" y1="34" x2="380" y2="34" stroke={color} strokeOpacity="0.1" strokeWidth="1" strokeDasharray="2 3" />

      <g filter={`url(#proj-blur-${uniq})`} opacity="0.5">
        {particles.map(p => (
          <circle key={`b${p.i}`} cx={p.x} cy={p.y} r={p.r * 1.8} fill={color} opacity={p.op * 0.6} />
        ))}
      </g>
      {particles.map(p => (
        <circle key={p.i} cx={p.x} cy={p.y} r={p.r} fill={color} opacity={p.op}
          style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
      ))}

      <g transform="translate(380 34)">
        <circle r="20" fill={`url(#proj-glow-${uniq})`}>
          <animate attributeName="r" values="20;26;20" dur={`${speed}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;0.4;1" dur={`${speed}s`} repeatCount="indefinite" />
        </circle>
        <circle r="11" fill="rgba(255,255,255,0.03)" stroke={color} strokeOpacity="0.8" strokeWidth="1.2" />
        <path d="M-5 -5 L-5 -3 Q-5 -1 -4 0 L-4 5 Q-4 6 -3 6 L3 6 Q4 6 4 5 L4 0 Q5 -1 5 -3 L5 -5 Z"
          fill="none" stroke={color} strokeWidth="1.2" />
        <rect x="-4" y="2" width="8" height="3.5" fill={color} opacity="0.5" />
        <text x="0" y="-22" textAnchor="middle" fontSize="9" fill="var(--text-2)" fontFamily="Geist" fontWeight="500">SAVINGS</text>
        <text x="0" y="28" textAnchor="middle" fontSize="8" fill={color} fontFamily="Geist Mono">{label}</text>
      </g>
    </svg>
  );
}

/* ────────────────────────────────────────────────────────────
   Forecast bars
   ──────────────────────────────────────────────────────────── */

function ForecastBars({ data, target, scenarioColor }: { data: Forecast[]; target: number; scenarioColor: string }) {
  const H = 200, W = 760;
  const max = Math.max(...data.map(d => d.bal), target, 1) * 1.05;
  const barW = Math.max(2, (W - 40) / Math.max(data.length, 1) - 4);
  const goalY = H - 20 - (target / max) * (H - 40);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 220 }}>
      <defs>
        <linearGradient id="proj-barGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={scenarioColor} stopOpacity="0.9" />
          <stop offset="100%" stopColor={scenarioColor} stopOpacity="0.15" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((t, i) => {
        const y = H - 20 - t * (H - 40);
        return <g key={i}>
          <line x1="20" y1={y} x2={W - 10} y2={y} stroke="var(--line)" strokeDasharray="2 4" />
          <text x="16" y={y + 3} textAnchor="end" fontSize="9" fill="var(--text-3)" fontFamily="Geist Mono">${Math.round(max * t / 1000)}k</text>
        </g>;
      })}
      {data.map((d, i) => {
        const x = 20 + i * ((W - 40) / Math.max(data.length, 1)) + 2;
        const h = (d.bal / max) * (H - 40);
        const y = H - 20 - h;
        return (
          <g key={i}>
            <rect x={x} y={H - 20} width={barW} height={0} rx="2" fill="url(#proj-barGrad)">
              <animate attributeName="height" from="0" to={h} dur="0.6s" begin={`${i * 0.05}s`} fill="freeze" />
              <animate attributeName="y" from={H - 20} to={y} dur="0.6s" begin={`${i * 0.05}s`} fill="freeze" />
            </rect>
            {i % 2 === 0 && <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize="8" fill="var(--text-3)" fontFamily="Geist Mono">{d.monthLabel}</text>}
          </g>
        );
      })}
      <line x1="20" y1={goalY} x2={W - 10} y2={goalY} stroke={scenarioColor} strokeWidth="1.5" strokeDasharray="6 3" opacity="0.8" />
      <text x={W - 14} y={goalY - 4} textAnchor="end" fontSize="10" fill={scenarioColor} fontFamily="Geist Mono" fontWeight="500">GOAL ${Math.round(target).toLocaleString()}</text>
    </svg>
  );
}

/* ────────────────────────────────────────────────────────────
   Shared stat chip
   ──────────────────────────────────────────────────────────── */

function Stat({ label, value, color, big }: { label: string; value: string; color?: string; big?: boolean }) {
  return (
    <div style={big ? { padding: '14px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)', borderRadius: 10 } : {}}>
      <div className="fuel-kicker" style={{ fontSize: 9 }}>{label}</div>
      <div className="money" style={{ fontSize: big ? 20 : 16, fontWeight: 500, color: color || 'var(--text)', marginTop: big ? 4 : 2, letterSpacing: '-0.01em' }}>{value}</div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Empty-state hint
   ──────────────────────────────────────────────────────────── */

function EmptyHint({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ marginTop: 16, padding: '14px 18px', borderRadius: 10, background: 'rgba(255,255,255,0.015)', border: '1px dashed var(--line-2)', fontSize: 12, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 10, lineHeight: 1.5 }}>
      <Ic.Spark style={{ width: 14, height: 14, color: ACCENT, flexShrink: 0 }} />
      <span>{children}</span>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Savings Forecast tool
   ──────────────────────────────────────────────────────────── */

const thStyle: React.CSSProperties = { textAlign: 'left', padding: '10px 16px', fontSize: 10, fontWeight: 500, color: 'var(--text-3)', letterSpacing: '.14em', textTransform: 'uppercase', background: 'rgba(255,255,255,0.015)', borderBottom: '1px solid var(--line)' };
const tdStyle: React.CSSProperties = { padding: '12px 16px', color: 'var(--text)' };

const APY = 4.0; // assumed high-yield savings APY for compounding projection

function SavingsForecastTab({
  startingBalance,
  goalTarget,
  goalName,
  suggestedPerPaycheck,
  hasData,
}: {
  startingBalance: number;
  goalTarget: number;
  goalName: string;
  suggestedPerPaycheck: number;
  hasData: boolean;
}) {
  // Monthly savings the user can tweak. Seed from suggested allocation (2 paychecks/mo),
  // guarded so we never start at an unusable 0 when data is present.
  const seedMonthly = Math.max(0, Math.round(suggestedPerPaycheck * 2));
  const [monthly, setMonthly] = useState<number>(seedMonthly > 0 ? seedMonthly : 500);
  useEffect(() => {
    if (seedMonthly > 0) setMonthly(seedMonthly);
  }, [seedMonthly]);

  const perPaycheck = monthly / 2;
  const forecast = useMemo(
    () => buildForecast(startingBalance, perPaycheck, APY, 18),
    [startingBalance, perPaycheck]
  );
  const yearEnd = forecast[forecast.length - 1];

  const hitIdx = forecast.findIndex(f => f.bal >= goalTarget);
  const alreadyHit = startingBalance >= goalTarget;
  const reachable = alreadyHit || hitIdx >= 0;
  const hitDate = alreadyHit ? new Date() : hitIdx >= 0 ? forecast[hitIdx].date : null;
  const monthsToGoal = alreadyHit
    ? 0
    : hitIdx >= 0
      ? Math.max(1, Math.round((hitDate!.getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30.44)))
      : null;

  const remaining = Math.max(0, goalTarget - startingBalance);
  const sliderMax = Math.max(2000, Math.ceil((seedMonthly || 500) * 2 / 100) * 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="fuel-card" style={{ padding: 28, position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -60, right: -60, width: 260, height: 260, borderRadius: 999, background: 'radial-gradient(circle,rgba(120,240,170,0.08),transparent 65%)', filter: 'blur(12px)', pointerEvents: 'none' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 32, alignItems: 'center' }}>
          <LiquidSavings current={startingBalance} target={goalTarget} scenarioColor={ACCENT} />
          <div>
            <div className="fuel-kicker">{goalName} · projected balance</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6 }}>
              <div className="money" style={{ fontSize: 56, fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1 }}>${fmt(yearEnd.bal)}</div>
              <span style={{ fontSize: 13, color: 'var(--text-3)' }}>in 18 paychecks ({yearEnd.monthLabel} {yearEnd.date.getFullYear()})</span>
            </div>
            <div style={{ marginTop: 14, display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <Stat label="Per month" value={`$${fmt(monthly)}`} color={ACCENT} />
              <Stat label="Per paycheck" value={`$${fmt(perPaycheck)}`} />
              <Stat label="Assumed APY" value={`${APY}%`} />
              <Stat
                label="Reach goal"
                value={alreadyHit ? 'Reached' : reachable ? `${monthsToGoal} mo` : '—'}
                color={ACCENT}
              />
            </div>

            {/* Monthly savings control */}
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <span style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '.14em', textTransform: 'uppercase' }}>Monthly savings</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)', borderRadius: 8, padding: '4px 10px' }}>
                  <span style={{ color: 'var(--text-3)' }}>$</span>
                  <input
                    type="number"
                    min={0}
                    step={25}
                    value={monthly}
                    onChange={e => setMonthly(Math.max(0, +e.target.value || 0))}
                    style={{ width: 84, background: 'transparent', border: 0, color: 'var(--text)', fontFamily: 'Geist Mono', fontSize: 14, fontWeight: 500, outline: 'none' }}
                  />
                  <span style={{ fontSize: 11, color: 'var(--text-3)' }}>/mo</span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={sliderMax}
                step={25}
                value={Math.min(monthly, sliderMax)}
                onChange={e => setMonthly(+e.target.value)}
                style={{ width: '100%', accentColor: ACCENT, height: 4 }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'var(--text-3)', marginTop: 4, fontFamily: 'Geist Mono' }}>
                <span>$0</span><span>${sliderMax.toLocaleString()}/mo</span>
              </div>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 22 }}>
          <DepositStream color={ACCENT} per={perPaycheck} intensity={Math.min(1, monthly / Math.max(sliderMax, 1))} label={`$${fmt(perPaycheck)}/pay`} />
        </div>

        {!hasData && (
          <EmptyHint>
            Connect a bank or set a savings goal to project with your real balance and paychecks. These numbers use the default goal until then.
          </EmptyHint>
        )}
      </div>

      <div className="fuel-card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div className="fuel-kicker">Savings Trajectory</div>
            <div style={{ fontSize: 15, fontWeight: 500, marginTop: 4 }}>18 paydays ahead · ${fmt(monthly)}/mo</div>
          </div>
          <span className="fuel-chip green">
            <Ic.Spark style={{ width: 11, height: 11 }} />
            {alreadyHit ? 'Goal reached' : reachable ? `Goal in ${monthsToGoal} mo` : 'Increase savings to reach goal'}
          </span>
        </div>
        <ForecastBars data={forecast} target={goalTarget} scenarioColor={ACCENT} />
      </div>

      <div className="fuel-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div className="fuel-kicker">Payday by Payday</div>
            <div style={{ fontSize: 15, fontWeight: 500, marginTop: 4 }}>Deposit schedule</div>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
            Starting ${startingBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })} · ${remaining.toLocaleString()} to go
          </span>
        </div>
        <div style={{ maxHeight: 320, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--card)', zIndex: 1 }}>
              <tr>
                <th style={thStyle}>#</th>
                <th style={thStyle}>Pay date</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Deposit</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Balance</th>
                <th style={{ ...thStyle, textAlign: 'right', paddingRight: 24 }}>Milestone</th>
              </tr>
            </thead>
            <tbody>
              {forecast.slice(0, 12).map((f, i) => {
                const crossedGoal = i === hitIdx;
                const prevBal = forecast[i - 1]?.bal ?? startingBalance;
                const quarter = goalTarget * 0.75;
                const half = goalTarget * 0.5;
                const milestone = crossedGoal
                  ? `${goalName} ✓`
                  : f.bal >= quarter && prevBal < quarter
                    ? '75% of goal'
                    : f.bal >= half && prevBal < half
                      ? 'Halfway there'
                      : null;
                return (
                  <tr key={i} style={{ borderTop: '1px solid var(--line)', background: milestone ? 'rgba(120,240,170,0.04)' : 'transparent' }}>
                    <td style={{ ...tdStyle, color: 'var(--text-3)' }}>{i + 1}</td>
                    <td style={tdStyle}><Ic.Clock style={{ width: 11, height: 11, display: 'inline', marginRight: 6, opacity: .6 }} />{f.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: ACCENT, fontFamily: 'Geist Mono' }}>+${fmt(f.deposit)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontFamily: 'Geist Mono', fontWeight: 500 }}>${fmt(f.bal)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', paddingRight: 24 }}>
                      {milestone && <span style={{ fontSize: 10, color: ACCENT, letterSpacing: '.08em', textTransform: 'uppercase', fontWeight: 500 }}>{milestone}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Move-Out / Cost-of-Living simulator
   ──────────────────────────────────────────────────────────── */

function MoveOutTab({
  sim,
  rent, setRent,
  util, setUtil,
  groc, setGroc,
  miles, setMiles,
  hasData,
}: {
  sim: ReturnType<typeof moveOutSimulation>;
  rent: number; setRent: (n: number) => void;
  util: number; setUtil: (n: number) => void;
  groc: number; setGroc: (n: number) => void;
  miles: number; setMiles: (n: number) => void;
  hasData: boolean;
}) {
  const surplus = sim.newMonthlySurplus;
  const positive = surplus >= 0;
  const surplusColor = positive ? ACCENT : 'oklch(0.72 0.2 25)';

  const lines: { k: string; v: number; set: (n: number) => void; max: number; step: number; unit: string; color: string; icon: IconName }[] = [
    { k: 'Rent', v: rent, set: setRent, max: 4000, step: 25, unit: '/mo', color: 'oklch(0.78 0.16 65)', icon: 'Home' },
    { k: 'Utilities', v: util, set: setUtil, max: 600, step: 5, unit: '/mo', color: 'oklch(0.72 0.18 265)', icon: 'Bolt' },
    { k: 'Groceries', v: groc, set: setGroc, max: 1200, step: 5, unit: '/mo', color: ACCENT, icon: 'Cart' },
    { k: 'New commute', v: miles, set: setMiles, max: 120, step: 1, unit: 'mi round trip', color: 'oklch(0.88 0.2 85)', icon: 'Fuel' },
  ];

  const fixedCarryOver = Math.max(0, sim.newMonthlyExpenses - rent - util - groc - sim.newGasCost);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="fuel-card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <div className="fuel-kicker">Cost-of-Living Simulator</div>
            <div style={{ fontSize: 15, fontWeight: 500, marginTop: 4 }}>Model a move · drag sliders to see your monthly surplus</div>
          </div>
          <span className="fuel-chip" style={{ background: positive ? 'rgba(120,240,170,0.08)' : 'rgba(255,100,100,0.08)', color: surplusColor, borderColor: positive ? 'rgba(120,240,170,0.3)' : 'rgba(255,100,100,0.3)' }}>
            {positive ? 'Within budget' : 'Over budget'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 32, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {lines.map(l => {
              const Icon = Ic[l.icon];
              return (
                <div key={l.k}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <span style={{ width: 26, height: 26, borderRadius: 7, background: 'rgba(255,255,255,0.03)', display: 'grid', placeItems: 'center', color: l.color }}>
                      <Icon style={{ width: 13, height: 13 }} />
                    </span>
                    <span style={{ flex: 1, fontSize: 13, fontWeight: 500 }}>{l.k}</span>
                    <span className="money" style={{ fontSize: 16, color: l.color, fontWeight: 500 }}>{l.k === 'New commute' ? l.v : `$${l.v}`}</span>
                    <span style={{ fontSize: 10, color: 'var(--text-3)' }}>{l.unit}</span>
                  </div>
                  <input type="range" min="0" max={l.max} step={l.step} value={l.v} onChange={e => l.set(+e.target.value)}
                    style={{ width: '100%', accentColor: l.color, height: 4 }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'var(--text-3)', marginTop: 4, fontFamily: 'Geist Mono' }}>
                    <span>0</span><span>{l.max}</span>
                  </div>
                </div>
              );
            })}
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'rgba(255,255,255,0.015)', border: '1px solid var(--line)', marginTop: 4, fontSize: 11, color: 'var(--text-3)', lineHeight: 1.5 }}>
              + Your existing fixed expenses ${fmt(fixedCarryOver)}/mo and estimated gas ${fmt(sim.newGasCost)}/mo <span style={{ color: 'var(--text-2)' }}>(carried over from your profile)</span>
            </div>
          </div>

          <div>
            <div className="fuel-kicker" style={{ marginBottom: 12 }}>New monthly expenses · ${fmt(sim.newMonthlyExpenses)}/mo</div>
            <div style={{ display: 'flex', height: 22, borderRadius: 10, overflow: 'hidden', border: '1px solid var(--line)' }}>
              {([
                { k: 'Rent', v: rent, c: 'oklch(0.78 0.16 65)' },
                { k: 'Utilities', v: util, c: 'oklch(0.72 0.18 265)' },
                { k: 'Groceries', v: groc, c: ACCENT },
                { k: 'Gas', v: sim.newGasCost, c: 'oklch(0.88 0.2 85)' },
                { k: 'Other fixed', v: fixedCarryOver, c: '#5B6170' },
              ]).map((s, i) => (
                <div key={i} style={{ flex: Math.max(0, s.v), background: s.c, transition: 'flex 0.4s cubic-bezier(.22,1,.36,1)' }} title={`${s.k}: $${fmt(s.v)}`} />
              ))}
            </div>
            <div style={{ marginTop: 16, padding: '18px 20px', borderRadius: 12, background: positive ? 'linear-gradient(145deg,rgba(120,240,170,0.1),rgba(120,240,170,0.02))' : 'linear-gradient(145deg,rgba(255,100,100,0.08),rgba(255,100,100,0.02))', border: `1px solid ${positive ? 'rgba(120,240,170,0.25)' : 'rgba(255,100,100,0.25)'}` }}>
              <div className="fuel-kicker" style={{ color: surplusColor }}>Monthly surplus after the move</div>
              <div className="money" style={{ fontSize: 36, fontWeight: 500, marginTop: 4, letterSpacing: '-0.02em', color: surplusColor }}>
                {surplus >= 0 ? '+' : '−'}${fmt(Math.abs(surplus))}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>vs ${fmt(sim.currentMonthlySurplus)} surplus today</div>
              <div style={{ marginTop: 14, display: 'flex', gap: 16, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)', letterSpacing: '.1em', textTransform: 'uppercase' }}>Surplus change</div>
                  <div className="money" style={{ fontSize: 14, fontWeight: 500, color: sim.surplusDrop > 0 ? 'oklch(0.72 0.2 25)' : ACCENT }}>
                    {sim.surplusDrop > 0 ? '−' : '+'}${fmt(Math.abs(sim.surplusDrop))}/mo
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-3)', letterSpacing: '.1em', textTransform: 'uppercase' }}>New gas</div>
                  <div className="money" style={{ fontSize: 14, fontWeight: 500 }}>${fmt(sim.newGasCost)}/mo</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {!hasData && (
          <EmptyHint>
            Connect a bank or fill in your income and expenses in Settings so this simulator uses your real numbers. Right now it assumes a $0 baseline.
          </EmptyHint>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Page
   ──────────────────────────────────────────────────────────── */

export default function ProjectionsPage() {
  const { transactions, profile, balances, goals } = useFinanceData();

  // Savings goal: prefer the dedicated 'savings' goal, else the first goal.
  const savingsGoal = useMemo(
    () => goals.find(g => g.id === 'savings') ?? goals[0],
    [goals]
  );
  const goalTarget = Math.max(savingsGoal?.target ?? 0, 1);
  const goalName = savingsGoal?.name ?? 'Savings Goal';
  const suggestedPerPaycheck = Math.max(0, savingsGoal?.perPaycheckAllocation ?? 0);

  const perPaycheckNet = getProjectedPaycheckNet(profile, transactions);

  // "Has data" = there's something real to project from (a connected balance,
  // real transactions, or a non-default goal). Drives the empty-state hint.
  const hasData = balances.savings > 0 || transactions.length > 0 || perPaycheckNet > 0;

  // ── Cost-of-living simulator state (lives at page level so it persists
  //    across tab switches). Defaults are neutral placeholders, not personal. ──
  const [rent, setRent] = useState(1200);
  const [util, setUtil] = useState(150);
  const [groc, setGroc] = useState(350);
  const [miles, setMiles] = useState(profile.commute?.roundTripMiles || 20);
  const sim = useMemo(
    () => moveOutSimulation(profile, rent, util, groc, miles),
    [profile, rent, util, groc, miles]
  );

  const [tab, setTab] = useState<'savings' | 'moveout'>(() => {
    if (typeof window === 'undefined') return 'savings';
    try { return (localStorage.getItem('proj-tab') as 'savings' | 'moveout') || 'savings'; } catch { return 'savings'; }
  });
  const pickTab = (t: 'savings' | 'moveout') => {
    setTab(t);
    try { localStorage.setItem('proj-tab', t); } catch {}
  };

  const tabs: { id: 'savings' | 'moveout'; label: string; icon: IconName }[] = [
    { id: 'savings', label: 'Savings Forecast', icon: 'Chart' },
    { id: 'moveout', label: 'Cost of Living', icon: 'Home' },
  ];

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 20 }}>
        <div style={{ fontSize: 13, color: 'var(--text-3)' }}>Savings forecast · Cost-of-living simulator</div>
        <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)', borderRadius: 12, padding: 4 }}>
          {tabs.map(t => {
            const Icon = Ic[t.icon];
            const on = tab === t.id;
            return (
              <button key={t.id} onClick={() => pickTab(t.id)}
                style={{ background: on ? 'rgba(255,255,255,0.05)' : 'transparent', border: 0, color: on ? 'var(--text)' : 'var(--text-2)', padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: on ? 600 : 500, cursor: 'pointer', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 7, transition: 'all .15s' }}>
                <Icon style={{ width: 13, height: 13 }} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: 0.04 }}
      >
        {tab === 'savings' && (
          <SavingsForecastTab
            startingBalance={balances.savings}
            goalTarget={goalTarget}
            goalName={goalName}
            suggestedPerPaycheck={suggestedPerPaycheck}
            hasData={hasData}
          />
        )}
        {tab === 'moveout' && (
          <MoveOutTab
            sim={sim}
            rent={rent} setRent={setRent}
            util={util} setUtil={setUtil}
            groc={groc} setGroc={setGroc}
            miles={miles} setMiles={setMiles}
            hasData={hasData}
          />
        )}
      </motion.div>
    </>
  );
}
