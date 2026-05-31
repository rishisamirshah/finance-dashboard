'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import './fuel.css';
import { Ic, type IconName } from './icons';
import { useFinanceData } from '../../lib/use-finance-data';
import { APP_NAME } from '../../lib/config';

const fmt = (n: number, frac = 2) =>
  n.toLocaleString('en-US', { minimumFractionDigits: frac, maximumFractionDigits: frac });

function dashboardKicker() {
  const now = new Date();
  return now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'good night';
  if (h < 12) return 'good morning';
  if (h < 18) return 'good afternoon';
  return 'good evening';
}

function TOPBAR(): Record<string, { kicker: string; title: string; sub: string }> {
  return {
    '/': { kicker: dashboardKicker(), title: 'Overview', sub: greeting() },
    '/projections': { kicker: 'Forward-looking', title: 'Projections', sub: "where you're headed" },
    '/subscriptions': { kicker: 'Recurring charges', title: 'Subscriptions', sub: 'what renews, what bleeds' },
    '/settings': { kicker: 'System', title: 'Settings', sub: 'preferences + profile' },
  };
}

function topbarFor(pathname: string) {
  const map = TOPBAR();
  if (map[pathname]) return map[pathname];
  return { kicker: APP_NAME, title: 'Overview', sub: '' };
}

export function FuelSidebar({ netWorth, deltaMonth, onNavigate }: { netWorth: number; deltaMonth: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items: Array<{ href: string; label: string; icon: IconName; group: string }> = [
    { href: '/', label: 'Dashboard', icon: 'Dashboard', group: 'Overview' },
    { href: '/projections', label: 'Projections', icon: 'Chart', group: 'Planning' },
    { href: '/subscriptions', label: 'Subscriptions', icon: 'Receipt', group: 'Tracking' },
    { href: '/settings', label: 'Settings', icon: 'Gear', group: 'Tracking' },
  ];
  const groups = Array.from(new Set(items.map(i => i.group)));
  return (
    <aside className="fuel-sidebar-desktop" style={{ width: 236, padding: '22px 16px', borderRight: '1px solid var(--line)', background: 'linear-gradient(180deg,rgba(12,14,19,0.6),rgba(7,8,11,0.4))', position: 'sticky', top: 0, height: '100vh', display: 'flex', flexDirection: 'column', gap: 18, flexShrink: 0, zIndex: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingLeft: 6 }}>
        <div style={{ width: 30, height: 30, borderRadius: 9, background: 'linear-gradient(135deg, oklch(0.9 0.2 145), oklch(0.55 0.17 180))', display: 'grid', placeItems: 'center', boxShadow: '0 0 20px rgba(100,240,170,.25)' }}>
          <Ic.Bolt style={{ width: 15, height: 15, color: '#07080B' }} />
        </div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, letterSpacing: '-0.01em' }}>{APP_NAME}</div>
          <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: -1 }}>Personal finance</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'rgba(255,255,255,0.025)', border: '1px solid var(--line)', borderRadius: 10 }}>
        <Ic.Search style={{ width: 13, height: 13, color: 'var(--text-3)' }} />
        <span style={{ fontSize: 12, color: 'var(--text-3)', flex: 1 }}>Search</span>
        <span className="fuel-kbd">⌘K</span>
      </div>

      <nav className="fuel-nav" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {groups.map(g => (
          <div key={g}>
            <div className="fuel-kicker" style={{ padding: '6px 10px 2px' }}>{g}</div>
            {items.filter(i => i.group === g).map(it => {
              const Icon = Ic[it.icon];
              const active = pathname === it.href;
              return (
                <Link key={it.href} href={it.href} className={active ? 'active' : ''} onClick={onNavigate}>
                  <Icon className="ic" />
                  <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div style={{ marginTop: 'auto', padding: 12, border: '1px solid var(--line)', borderRadius: 12, background: 'rgba(255,255,255,0.02)' }}>
        <div className="fuel-kicker" style={{ marginBottom: 4 }}>Net Worth</div>
        <div className="money" style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em' }}>${fmt(netWorth)}</div>
        <div style={{ fontSize: 11, color: 'oklch(0.86 0.21 145)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
          <Ic.ArrowUp style={{ width: 10, height: 10 }} /> +${fmt(deltaMonth)} this month
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 4px' }}>
        <div style={{ width: 32, height: 32, borderRadius: 999, background: 'linear-gradient(135deg,oklch(0.7 0.15 30),oklch(0.55 0.18 60))', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600, position: 'relative' }}>
          AC
          <span style={{ position: 'absolute', bottom: -1, right: -1, width: 10, height: 10, borderRadius: 999, background: 'oklch(0.86 0.21 145)', border: '2px solid var(--bg)' }} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600 }}>Account</div>
          <div style={{ fontSize: 10, color: 'var(--text-3)' }}>Personal</div>
        </div>
      </div>
    </aside>
  );
}

function syncLabel(lastTxDate?: string): string {
  if (!lastTxDate) return 'today';
  const last = new Date(lastTxDate);
  const today = new Date();
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.floor((midnight.getTime() - last.getTime()) / 86400000);
  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return last.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function FuelTopbar({ kicker, title, sub, onMenu, syncedAt }: { kicker: string; title: string; sub: string; onMenu?: () => void; syncedAt?: string }) {
  return (
    <div className="fuel-topbar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 32px', borderBottom: '1px solid var(--line)', position: 'sticky', top: 0, background: 'rgba(7,8,11,0.7)', backdropFilter: 'blur(14px)', zIndex: 5, gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <button
          className="fuel-hamburger"
          onClick={onMenu}
          aria-label="Open menu"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)', color: 'var(--text-2)', borderRadius: 10, width: 36, height: 36, placeItems: 'center', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
        </button>
        <div style={{ minWidth: 0 }}>
          <div className="fuel-kicker">{kicker}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em' }}>{title}</h1>
            {sub && <span className="serif" style={{ fontSize: 22, color: 'var(--text-2)' }}>{sub}</span>}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <span className="fuel-chip green fuel-topbar-sync"><span className="fuel-dot fuel-pulse" style={{ color: 'oklch(0.86 0.21 145)' }} />All accounts synced · {syncLabel(syncedAt)}</span>
        <button style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)', color: 'var(--text-2)', borderRadius: 10, padding: '8px 10px', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
          <Ic.Bell style={{ width: 15, height: 15 }} />
        </button>
      </div>
    </div>
  );
}

export function FuelTicker() {
  const items: [string, number, number][] = [
    ['AAPL', 182.43, 1.2], ['TSLA', 251.88, -2.4], ['VTI', 278.14, 0.8], ['S&P 500', 5124.77, 0.4],
    ['BTC', 67284, -1.8], ['Portfolio', 14233, 5.2], ['401k', 1847.33, 3.1],
  ];
  const stream = [...items, ...items, ...items];
  return (
    <div style={{ border: '1px solid var(--line)', borderLeft: 0, borderRight: 0, padding: '10px 0', overflow: 'hidden', background: 'rgba(255,255,255,0.01)' }}>
      <div className="fuel-ticker">
        {stream.map((t, i) => (
          <div key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-2)' }}>
            <span style={{ color: 'var(--text-3)', letterSpacing: '.1em' }}>{t[0]}</span>
            <span className="money">${t[1].toLocaleString()}</span>
            <span className="money" style={{ color: t[2] > 0 ? 'oklch(0.86 0.21 145)' : 'oklch(0.72 0.2 25)' }}>
              {t[2] > 0 ? '+' : ''}{t[2]}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FuelShell({
  children, netWorth, deltaMonth, topbar,
}: {
  children: ReactNode;
  netWorth?: number;
  deltaMonth?: number;
  topbar?: { kicker: string; title: string; sub: string };
}) {
  const pathname = usePathname();
  const { transactions, balances, investments, lastUpdated } = useFinanceData();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const derived = useMemo(() => {
    const investmentTotal = investments.reduce((s, inv) => s + inv.balance, 0);
    const nw = balances.total + investmentTotal;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const delta = transactions
      .filter(t => t.date >= monthStart && t.category !== 'transfer')
      .reduce((s, t) => s + t.amount, 0);
    const latestTx = transactions.reduce((max, t) => (t.date > max ? t.date : max), '');
    return { nw, delta: Math.max(0, delta), latestTx };
  }, [transactions, balances, investments]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [drawerOpen]);

  const effectiveNW = netWorth ?? derived.nw;
  const effectiveDelta = deltaMonth ?? derived.delta;
  const effectiveTopbar = topbar ?? topbarFor(pathname);

  return (
    <div className={`fuel-root${drawerOpen ? ' fuel-drawer-open' : ''}`}>
      <div className="fuel-bg" />
      <div style={{ display: 'flex', minHeight: '100vh', position: 'relative', zIndex: 1 }}>
        <FuelSidebar netWorth={effectiveNW} deltaMonth={effectiveDelta} onNavigate={() => setDrawerOpen(false)} />
        {drawerOpen && <div className="fuel-drawer-backdrop" onClick={() => setDrawerOpen(false)} />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <FuelTopbar {...effectiveTopbar} onMenu={() => setDrawerOpen(true)} syncedAt={lastUpdated || derived.latestTx || undefined} />
          <FuelTicker />
          <main className="fuel-main" style={{ padding: '36px 40px 80px', display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 1480, width: '100%', margin: '0 auto' }}>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
