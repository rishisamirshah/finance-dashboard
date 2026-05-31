'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Building2, RefreshCw, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';

declare global {
  interface Window {
    TellerConnect: {
      setup: (config: {
        applicationId: string;
        environment: string;
        products: string[];
        onSuccess: (enrollment: TellerEnrollment) => void;
        onExit?: () => void;
      }) => { open: () => void };
    };
  }
}

interface TellerEnrollment {
  accessToken: string;
  user: { id: string };
  enrollment: { id: string; institution: { name: string } };
}

interface EnrollmentHealth {
  institution: string;
  healthy: boolean;
  error?: string;
  accounts?: { name: string; last_four: string }[];
}

// Teller error strings that mean the enrollment must be re-authenticated.
const RECONNECT_HINTS = ['enrollment.disconnected', 'enrollment_inactive', 'not healthy', 'mfa', 'disconnected'];

function isReconnectError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return RECONNECT_HINTS.some(h => lower.includes(h));
}

function friendlyError(msg: string): string {
  if (isReconnectError(msg)) {
    return 'The bank ended this connection. Reconnect to re-authenticate and resume syncing.';
  }
  return msg;
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function TellerConnect() {
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [enrollments, setEnrollments] = useState<EnrollmentHealth[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  const appId = process.env.NEXT_PUBLIC_TELLER_APP_ID;

  const refresh = useCallback(async () => {
    try {
      const data = await fetch('/api/teller/sync').then(r => r.json());
      setConnected(!!data.connected);
      setEnrollments(Array.isArray(data.enrollments) ? data.enrollments : []);
      setLastUpdated(data.lastUpdated ?? null);
    } catch {
      // keep last known state
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();

    // Load Teller Connect script
    if (!document.querySelector('script[src*="teller.io"]')) {
      const script = document.createElement('script');
      script.src = 'https://cdn.teller.io/connect/connect.js';
      script.onload = () => setScriptLoaded(true);
      document.body.appendChild(script);
    } else {
      setScriptLoaded(true);
    }
  }, [refresh]);

  const handleSync = useCallback(async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch('/api/teller/sync', { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        setSyncMsg({ ok: true, text: `Synced ${data.transactions} transactions across ${data.accounts} accounts.` });
      } else {
        const raw = Array.isArray(data.errors) && data.errors.length
          ? data.errors.map((e: { institution: string; error: string }) => e.error).join('; ')
          : (data.error || 'Unknown error');
        setSyncMsg({ ok: false, text: friendlyError(raw) });
      }
    } catch (err) {
      setSyncMsg({ ok: false, text: err instanceof Error ? err.message : 'Sync request failed' });
    }
    setSyncing(false);
    refresh();
  }, [refresh]);

  const handleConnect = useCallback(() => {
    if (!window.TellerConnect || !appId) return;

    const teller = window.TellerConnect.setup({
      applicationId: appId,
      environment: process.env.NEXT_PUBLIC_TELLER_ENV || 'development',
      products: ['transactions'],
      onSuccess: async (enrollment: TellerEnrollment) => {
        await fetch('/api/teller/connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken: enrollment.accessToken,
            enrollmentId: enrollment.enrollment.id,
            institution: enrollment.enrollment.institution.name,
          }),
        });
        setSyncMsg(null);
        await refresh();
        handleSync();
      },
      onExit: () => {},
    });

    teller.open();
  }, [appId, refresh, handleSync]);

  const anyUnhealthy = enrollments.some(e => !e.healthy);
  const lastSyncLabel = formatDate(lastUpdated);

  // ── Loading skeleton ───────────────────────────────────────────
  if (loading) {
    return (
      <div className="animate-pulse space-y-3">
        <div className="h-[72px] rounded-lg bg-muted/40" />
        <div className="flex gap-3">
          <div className="h-9 flex-1 rounded-md bg-muted/30" />
          <div className="h-9 flex-1 rounded-md bg-muted/30" />
        </div>
      </div>
    );
  }

  // ── Not connected — empty state ────────────────────────────────
  if (!connected) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <Building2 className="h-6 w-6 text-muted-foreground" />
        </div>
        <div className="space-y-1">
          <p className="font-medium text-foreground">No bank linked</p>
          <p className="text-sm text-muted-foreground">
            Connect your bank to automatically sync transactions and balances.
          </p>
        </div>
        {appId ? (
          <Button onClick={handleConnect} disabled={!scriptLoaded}>
            <Building2 className="h-4 w-4" />
            {scriptLoaded ? 'Connect Bank Account' : 'Loading…'}
          </Button>
        ) : (
          <div className="rounded-md bg-amber-500/10 px-3 py-2 text-xs text-amber-500">
            Teller not configured — set <code className="font-mono">NEXT_PUBLIC_TELLER_APP_ID</code>.
          </div>
        )}
      </div>
    );
  }

  // ── Connected — one card per enrollment ────────────────────────
  return (
    <div className="space-y-4">
      {enrollments.map((e, i) => (
        <motion.div
          key={e.institution}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06, duration: 0.3 }}
          className={`flex items-start justify-between gap-4 rounded-lg border p-4 ${
            e.healthy ? 'border-border/60 bg-muted/20' : 'border-amber-500/30 bg-amber-500/[0.06]'
          }`}
        >
          <div className="flex items-start gap-3">
            <motion.div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${
                e.healthy ? 'bg-blue-600' : 'bg-amber-500'
              }`}
              whileHover={{ rotate: 8, scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 300 }}
            >
              <Building2 className="h-5 w-5" />
            </motion.div>
            <div className="space-y-1.5">
              <p className="font-semibold leading-tight text-foreground">{e.institution}</p>
              {e.healthy ? (
                <div className="flex flex-wrap gap-1.5">
                  {(e.accounts ?? []).map(a => (
                    <span
                      key={a.last_four}
                      className="rounded bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                    >
                      {a.name} ··{a.last_four}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-amber-500/90">
                  Connection ended by the bank — re-authentication required.
                </p>
              )}
            </div>
          </div>

          {e.healthy ? (
            <motion.span
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-green-500/20 bg-green-500/10 px-2.5 py-1 text-xs font-medium text-green-600"
              animate={{ opacity: [1, 0.6, 1] }}
              transition={{ duration: 2.5, repeat: Infinity }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
              Connected
            </motion.span>
          ) : (
            <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-500">
              <AlertTriangle className="h-3 w-3" />
              Reconnect
            </span>
          )}
        </motion.div>
      ))}

      {/* Actions — Reconnect is the primary action when something is broken */}
      <div className="flex flex-wrap gap-3">
        <Button
          variant={anyUnhealthy ? 'outline' : 'default'}
          onClick={handleSync}
          disabled={syncing}
          className="min-w-[140px] flex-1"
        >
          {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {syncing ? 'Syncing…' : 'Sync Now'}
        </Button>
        <Button
          variant={anyUnhealthy ? 'default' : 'outline'}
          onClick={handleConnect}
          disabled={!scriptLoaded || !appId}
          className="min-w-[140px] flex-1"
        >
          <RefreshCw className="h-4 w-4" />
          {anyUnhealthy ? 'Reconnect Bank' : 'Reconnect / Add Bank'}
        </Button>
      </div>

      {lastSyncLabel && (
        <p className="text-[11px] text-muted-foreground">Last synced {lastSyncLabel}</p>
      )}

      {!appId && (
        <p className="text-[11px] text-amber-500">
          Reconnect disabled — <code className="font-mono">NEXT_PUBLIC_TELLER_APP_ID</code> not set.
        </p>
      )}

      <AnimatePresence>
        {syncMsg && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
              syncMsg.ok
                ? 'border-green-500/20 bg-green-500/10 text-green-600'
                : 'border-amber-500/20 bg-amber-500/10 text-amber-500'
            }`}
          >
            {syncMsg.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{syncMsg.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
