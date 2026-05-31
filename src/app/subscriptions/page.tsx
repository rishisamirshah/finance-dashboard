'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

/**
 * Subscription scanner — live data from /api/subscriptions.
 *
 * Sections:
 *   1. Cancel Queue — subs you flagged for cancellation (cancelReminder=true)
 *   2. Active — kept subs (keep=true), monthly cost adds up to current commitment
 *   3. Undecided — keep=null, needs a decision
 *   4. Cancelled / Archived — kept in DB for history; can be permanently removed
 *   5. Discovered — patterns detected in transactions, not yet in stored list
 *
 * Per-row actions: Open cancel page · Flag for cancel · Mark cancelled · Remove.
 */

interface EnrichedSub {
  id: string;
  merchant: string;
  merchantPattern: string;
  category: string;
  keep: boolean | null;
  cancelled: boolean;
  archived: boolean;
  cancelReminder?: boolean;
  cancelReason?: string;
  cancelUrl: string;
  reminderDaysBefore: number;
  notes: string;
  derived: {
    monthlyAverage: number;
    lastChargeDate: string | null;
    lastChargeAmount: number | null;
    nextRenewal: string | 'irregular' | null;
    sparkline: { month: string; amount: number }[];
    trend: 'up' | 'down' | 'flat';
    isStale: boolean;
    daysSinceLastCharge: number | null;
    annualProjection: number;
    displayAmount: number;
    chargesInLast3Months: number;
  };
}

interface DiscoveredSub {
  suggestedMerchant: string;
  suggestedPattern: string;
  suggestedCategory: string;
  monthlyAverage: number;
  chargeCount: number;
  lastChargeDate: string;
  sampleDescriptions: string[];
}

interface ApiResponse {
  subscriptions: EnrichedSub[];
  discovered: DiscoveredSub[];
  totals: {
    keepingMonthly: number;
    undecidedMonthly: number;
    cancelMonthly: number;
    totalActiveMonthly: number;
    savingsIfUndecidedCut: number;
    annualCommitment: number;
  };
}

const fmt = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmt2 = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortDate = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso + 'T12:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export default function SubscriptionsPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch('/api/subscriptions', { cache: 'no-store' });
    const json = await res.json();
    setData(json);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function refresh() {
    setRefreshing(true);
    try {
      await load();
      toast.success('Rescanned transactions');
    } finally {
      setRefreshing(false);
    }
  }

  async function postAction(action: string, body: Record<string, unknown>, successMsg: string) {
    const key = `${action}:${body.id ?? body.pattern ?? ''}`;
    setBusy(key);
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? 'Failed');
      await load();
      toast.success(successMsg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(null);
    }
  }

  async function deleteSub(sub: EnrichedSub) {
    if (!confirm(`Remove "${sub.merchant}" from tracking? This deletes it and dismisses the discovery so it won't reappear.`)) return;
    setBusy(`delete:${sub.id}`);
    try {
      await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id: sub.id }),
      });
      // Also dismiss the pattern so it doesn't get re-discovered.
      await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss-discovery', pattern: sub.merchantPattern }),
      });
      await load();
      toast.success(`${sub.merchant} removed from tracking`);
    } catch {
      toast.error('Failed to remove');
    } finally {
      setBusy(null);
    }
  }

  const groups = useMemo(() => {
    if (!data) return null;
    const active = data.subscriptions.filter(s => !s.cancelled && !s.archived && s.keep !== false);
    const reminderQueue = active.filter(s => s.cancelReminder);
    const keeping = active.filter(s => !s.cancelReminder && s.keep === true);
    const undecided = active.filter(s => !s.cancelReminder && s.keep === null);
    const cancelled = data.subscriptions.filter(s => s.cancelled || s.archived);
    return { reminderQueue, keeping, undecided, cancelled };
  }, [data]);

  if (!data || !groups) {
    return (
      <div style={{ padding: 40, color: 'var(--text-3)', fontSize: 14 }}>Loading subscription scanner…</div>
    );
  }

  const reminderMonthly = groups.reminderQueue.reduce((s, x) => s + x.derived.displayAmount, 0);
  const keepingMonthly = groups.keeping.reduce((s, x) => s + x.derived.displayAmount, 0);
  const undecidedMonthly = groups.undecided.reduce((s, x) => s + x.derived.displayAmount, 0);
  const discoveredMonthly = data.discovered.reduce((s, d) => s + d.monthlyAverage, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 80 }}>
      {/* HERO */}
      <div className="fuel-card glass fuel-rise" style={{ padding: '28px 32px' }}>
        <div className="fuel-kicker">Subscription scanner</div>
        <h1 style={{ fontSize: 28, fontWeight: 500, letterSpacing: '-0.025em', marginTop: 6 }}>
          {data.subscriptions.length} tracked · {data.discovered.length} discovered in transactions
        </h1>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginTop: 18 }}>
          <Stat label="Active monthly" value={`$${fmt(keepingMonthly + undecidedMonthly)}`} sub="What you're paying now" />
          <Stat label="Annual" value={`$${fmt((keepingMonthly + undecidedMonthly) * 12)}`} sub="If nothing changes" />
          <Stat label="Cancel queue" value={`$${fmt(reminderMonthly)}/mo`} sub={`${groups.reminderQueue.length} sub${groups.reminderQueue.length === 1 ? '' : 's'} flagged`} color="oklch(0.72 0.2 25)" />
          <Stat label="Discovered (untracked)" value={`$${fmt(discoveredMonthly)}/mo`} sub={`${data.discovered.length} found`} color="oklch(0.78 0.16 65)" />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, gap: 12 }}>
          <div style={{ fontSize: 12, color: 'var(--text-3)' }}>
            Scanner reads from /api/subscriptions which runs detectRecurring() over your live transactions. Hit Rescan after a new Teller sync.
          </div>
          <button onClick={refresh} disabled={refreshing}
            style={{ background: 'oklch(0.86 0.21 145)', color: '#07080B', border: 0, padding: '8px 16px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>
            {refreshing ? 'Scanning…' : 'Rescan transactions'}
          </button>
        </div>
      </div>

      {/* CANCEL QUEUE */}
      {groups.reminderQueue.length > 0 && (
        <Section kicker="01 · Cancel queue (action needed)"
          title={`$${fmt(reminderMonthly)}/mo at stake · $${fmt(reminderMonthly * 12)}/yr`}
          accent="red">
          {groups.reminderQueue.map(s => (
            <SubRow key={s.id} sub={s} busy={busy} accent="red"
              onCancelClick={() => postAction('mark-cancelled', { id: s.id }, `${s.merchant} marked cancelled`)}
              onClearReminder={() => postAction('set-cancel-reminder', { id: s.id, cancelReminder: false }, 'Reminder cleared')}
              onDelete={() => deleteSub(s)}
            />
          ))}
        </Section>
      )}

      {/* ACTIVE — keeping */}
      <Section kicker="02 · Active subscriptions you're keeping" title={`${groups.keeping.length} subs · $${fmt(keepingMonthly)}/mo`} accent="green">
        {groups.keeping.length === 0 ? (
          <div style={{ padding: 20, color: 'var(--text-3)', fontSize: 13, fontStyle: 'italic' }}>No subs are confirmed-keep yet.</div>
        ) : groups.keeping.map(s => (
          <SubRow key={s.id} sub={s} busy={busy}
            onCancelClick={() => postAction('mark-cancelled', { id: s.id }, `${s.merchant} marked cancelled`)}
            onFlagForCancel={() => postAction('set-cancel-reminder', { id: s.id, cancelReminder: true }, 'Flagged for cancellation')}
            onDelete={() => deleteSub(s)}
          />
        ))}
      </Section>

      {/* UNDECIDED */}
      {groups.undecided.length > 0 && (
        <Section kicker="03 · Undecided — needs a call" title={`${groups.undecided.length} subs · $${fmt(undecidedMonthly)}/mo`} accent="amber">
          {groups.undecided.map(s => (
            <SubRow key={s.id} sub={s} busy={busy} accent="amber"
              onKeep={() => postAction('update', { id: s.id, updates: { keep: true } }, `${s.merchant} → keeping`)}
              onFlagForCancel={() => postAction('set-cancel-reminder', { id: s.id, cancelReminder: true }, 'Flagged for cancellation')}
              onCancelClick={() => postAction('mark-cancelled', { id: s.id }, `${s.merchant} marked cancelled`)}
              onDelete={() => deleteSub(s)}
            />
          ))}
        </Section>
      )}

      {/* DISCOVERED */}
      {data.discovered.length > 0 && (
        <Section kicker="04 · Discovered in your transactions" title={`${data.discovered.length} merchants not yet tracked · ~$${fmt(discoveredMonthly)}/mo`} accent="violet">
          {data.discovered.map(d => (
            <DiscoveredRow key={d.suggestedPattern} item={d} busy={busy}
              onTrack={() => postAction('add', {
                merchant: d.suggestedMerchant,
                merchantPattern: d.suggestedPattern,
                category: d.suggestedCategory,
              }, `Now tracking ${d.suggestedMerchant}`)}
              onDismiss={() => postAction('dismiss-discovery', { pattern: d.suggestedPattern }, `Dismissed ${d.suggestedMerchant}`)}
            />
          ))}
        </Section>
      )}

      {/* CANCELLED / ARCHIVED */}
      {groups.cancelled.length > 0 && (
        <Section kicker="05 · Cancelled / archived (history)" title={`${groups.cancelled.length} past subs`} accent="muted">
          {groups.cancelled.map(s => (
            <SubRow key={s.id} sub={s} busy={busy} accent="muted"
              onDelete={() => deleteSub(s)}
            />
          ))}
        </Section>
      )}
    </div>
  );
}

function Stat({ label, value, sub, color }: { label: string; value: string; sub: string; color?: string }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 10, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)' }}>
      <div className="fuel-kicker" style={{ fontSize: 9 }}>{label}</div>
      <div className="money" style={{ fontSize: 22, fontWeight: 500, color: color ?? 'var(--text)', marginTop: 4, letterSpacing: '-0.02em' }}>{value}</div>
      <div style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 4 }}>{sub}</div>
    </div>
  );
}

const ACCENT_BG: Record<string, string> = {
  red: 'rgba(255,100,100,0.04)',
  amber: 'rgba(255,200,100,0.04)',
  green: 'rgba(120,240,170,0.04)',
  violet: 'rgba(140,150,240,0.04)',
  muted: 'rgba(255,255,255,0.015)',
};
const ACCENT_BORDER: Record<string, string> = {
  red: 'rgba(255,100,100,0.18)',
  amber: 'rgba(255,200,100,0.18)',
  green: 'rgba(120,240,170,0.18)',
  violet: 'rgba(140,150,240,0.18)',
  muted: 'var(--line)',
};
const ACCENT_TEXT: Record<string, string> = {
  red: 'oklch(0.72 0.2 25)',
  amber: 'oklch(0.78 0.16 65)',
  green: 'oklch(0.86 0.21 145)',
  violet: 'oklch(0.78 0.15 265)',
  muted: 'var(--text-3)',
};

function Section({ kicker, title, accent, children }: { kicker: string; title: string; accent: string; children: React.ReactNode }) {
  return (
    <section className="fuel-rise">
      <div className="fuel-kicker" style={{ color: ACCENT_TEXT[accent] }}>{kicker}</div>
      <div style={{ fontSize: 18, fontWeight: 500, marginTop: 4, marginBottom: 12 }}>{title}</div>
      <div className="fuel-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>{children}</div>
    </section>
  );
}

type ActionsBag = {
  onCancelClick?: () => void;
  onClearReminder?: () => void;
  onFlagForCancel?: () => void;
  onKeep?: () => void;
  onDelete?: () => void;
};

function SubRow({ sub, busy, accent, ...actions }: { sub: EnrichedSub; busy: string | null; accent?: string } & ActionsBag) {
  const accentKey = accent ?? 'green';
  const days = sub.derived.daysSinceLastCharge;
  return (
    <div style={{ padding: '14px 16px', borderRadius: 10, background: ACCENT_BG[accentKey], border: `1px solid ${ACCENT_BORDER[accentKey]}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{sub.merchant}</span>
            {sub.cancelled && <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '.1em' }}>cancelled</span>}
            {sub.derived.isStale && <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 4, background: 'rgba(255,200,100,0.1)', color: 'oklch(0.78 0.16 65)', textTransform: 'uppercase', letterSpacing: '.1em' }}>stale</span>}
            <span style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'capitalize' }}>{sub.category}</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
            Last charge: {shortDate(sub.derived.lastChargeDate)}{days !== null && ` (${days}d ago)`}
            {sub.derived.nextRenewal && sub.derived.nextRenewal !== 'irregular' && ` · Next: ${shortDate(sub.derived.nextRenewal)}`}
            {' · '}{sub.derived.chargesInLast3Months} charges in 3mo
          </div>
          {sub.cancelReason && <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4, fontStyle: 'italic' }}>{sub.cancelReason}</div>}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="money" style={{ fontSize: 18, fontWeight: 500, color: ACCENT_TEXT[accentKey] }}>${fmt2(sub.derived.displayAmount)}/mo</div>
          <div style={{ fontSize: 10, color: 'var(--text-3)' }}>${fmt(sub.derived.annualProjection)}/yr</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        {sub.cancelUrl && (
          <a href={sub.cancelUrl} target="_blank" rel="noopener noreferrer"
            style={{ background: 'oklch(0.72 0.2 25)', color: '#07080B', padding: '5px 10px', borderRadius: 5, fontSize: 11, fontWeight: 600, textDecoration: 'none', fontFamily: 'inherit' }}>
            Open cancel page ↗
          </a>
        )}
        {actions.onKeep && (
          <ActionButton onClick={actions.onKeep} busy={busy?.includes(sub.id) ?? false} variant="green">Keep</ActionButton>
        )}
        {actions.onFlagForCancel && (
          <ActionButton onClick={actions.onFlagForCancel} busy={busy?.includes(sub.id) ?? false} variant="amber">Flag to cancel</ActionButton>
        )}
        {actions.onClearReminder && (
          <ActionButton onClick={actions.onClearReminder} busy={busy?.includes(sub.id) ?? false} variant="muted">Clear flag</ActionButton>
        )}
        {actions.onCancelClick && !sub.cancelled && (
          <ActionButton onClick={actions.onCancelClick} busy={busy?.includes(sub.id) ?? false} variant="green">Mark cancelled ✓</ActionButton>
        )}
        {actions.onDelete && (
          <ActionButton onClick={actions.onDelete} busy={busy?.includes(sub.id) ?? false} variant="danger">Remove from tracking</ActionButton>
        )}
      </div>
    </div>
  );
}

function DiscoveredRow({ item, busy, onTrack, onDismiss }: { item: DiscoveredSub; busy: string | null; onTrack: () => void; onDismiss: () => void }) {
  return (
    <div style={{ padding: '14px 16px', borderRadius: 10, background: ACCENT_BG.violet, border: `1px solid ${ACCENT_BORDER.violet}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>{item.suggestedMerchant}</span>
            <span style={{ fontSize: 9, padding: '2px 6px', borderRadius: 4, background: 'rgba(140,150,240,0.1)', color: 'oklch(0.78 0.15 265)', textTransform: 'uppercase', letterSpacing: '.1em' }}>{item.suggestedCategory}</span>
            <span style={{ fontSize: 10, color: 'var(--text-3)' }}>{item.chargeCount}× in 3mo · last {shortDate(item.lastChargeDate)}</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 6, fontFamily: 'Geist Mono', wordBreak: 'break-all' }}>
            {item.sampleDescriptions[0]}
          </div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="money" style={{ fontSize: 18, fontWeight: 500, color: ACCENT_TEXT.violet }}>${fmt2(item.monthlyAverage)}/mo</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        <ActionButton onClick={onTrack} busy={busy?.includes(item.suggestedPattern) ?? false} variant="green">Track this</ActionButton>
        <ActionButton onClick={onDismiss} busy={busy?.includes(item.suggestedPattern) ?? false} variant="muted">Dismiss</ActionButton>
      </div>
    </div>
  );
}

const BUTTON_VARIANTS: Record<string, { bg: string; color: string; border: string }> = {
  green: { bg: 'rgba(120,240,170,0.1)', color: 'oklch(0.86 0.21 145)', border: '1px solid rgba(120,240,170,0.3)' },
  amber: { bg: 'rgba(255,200,100,0.1)', color: 'oklch(0.78 0.16 65)', border: '1px solid rgba(255,200,100,0.3)' },
  danger: { bg: 'rgba(255,100,100,0.1)', color: 'oklch(0.72 0.2 25)', border: '1px solid rgba(255,100,100,0.3)' },
  muted: { bg: 'transparent', color: 'var(--text-3)', border: '1px solid var(--line)' },
};

function ActionButton({ children, onClick, busy, variant }: { children: React.ReactNode; onClick: () => void; busy: boolean; variant: keyof typeof BUTTON_VARIANTS }) {
  const v = BUTTON_VARIANTS[variant];
  return (
    <button onClick={onClick} disabled={busy}
      style={{
        background: v.bg, color: v.color, border: v.border,
        padding: '5px 10px', borderRadius: 5, fontSize: 11, fontWeight: 600,
        cursor: busy ? 'wait' : 'pointer', fontFamily: 'inherit', opacity: busy ? 0.6 : 1,
      }}>
      {busy ? '…' : children}
    </button>
  );
}
