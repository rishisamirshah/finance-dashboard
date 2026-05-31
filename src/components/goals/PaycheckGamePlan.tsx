'use client';

import type { Profile, Goal } from '../../lib/data';
import { goalProjection } from '../../lib/calculations';

interface PaycheckGamePlanProps {
  profile: Profile;
  goals: Goal[];
}

export default function PaycheckGamePlan({ profile, goals }: PaycheckGamePlanProps) {
  const paycheckNet = profile.lastPaycheck.net;
  const totalGoalAlloc = goals.reduce((s, g) => s + g.perPaycheckAllocation, 0);
  const leftover = paycheckNet - totalGoalAlloc;
  const perWeek = leftover / 2;

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-[#8a8a8a]">Paycheck Breakdown</h3>
        <span className="badge-pill badge-primary text-[10px] font-medium">15th & Last Day</span>
      </div>

      {/* Take-home */}
      <div className="flex justify-between items-center py-2">
        <span className="text-sm text-[#8a8a8a] font-medium">Take-home ({profile.lastPaycheck.hours}hrs)</span>
        <span className="font-mono text-sm text-[#00FF41] font-bold">${paycheckNet.toFixed(0)}</span>
      </div>

      {/* Goal deductions */}
      <div className="border-t border-[rgba(0,255,65,0.1)] pt-1">
        {goals.map(g => {
          const monthlySavings = g.perPaycheckAllocation * 2;
          const proj = goalProjection(g, monthlySavings);
          const months = monthlySavings > 0 ? Math.ceil((g.target - g.saved) / monthlySavings) : 0;
          return (
            <div key={g.id} className="flex justify-between items-center py-1.5 pl-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: g.color }} />
                <span className="text-sm text-[#555]">{g.name}</span>
                <span className="text-[10px] text-[#555]">
                  {months}mo → {proj ? proj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—'}
                </span>
              </div>
              <span className="font-mono text-sm text-[#33FF66]">-${g.perPaycheckAllocation}</span>
            </div>
          );
        })}
      </div>

      {/* Result */}
      <div className="border-t border-dashed border-[rgba(0,255,65,0.15)] mt-2 pt-3">
        <div className="flex justify-between items-center">
          <span className="text-sm text-[#8a8a8a] font-medium">Left to spend (per pay period)</span>
          <span className="font-mono text-sm text-[#00FF41] font-bold">${leftover.toFixed(0)}</span>
        </div>
      </div>

      {/* Per week callout */}
      <div className="mt-4 p-3 bg-[rgba(0,255,65,0.06)] border border-[rgba(0,255,65,0.3)] rounded-sm">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-xs text-[#00FF41] font-medium">That{"'"}s per week</p>
            <p className="text-[10px] text-[#555] mt-0.5">Spend under this and your goals stay on track</p>
          </div>
          <p className="text-2xl font-bold font-mono text-[#00FF41]">${perWeek.toFixed(0)}</p>
        </div>
      </div>

      {/* Goal progress bars */}
      <div className="mt-4 pt-3 border-t border-[rgba(0,255,65,0.1)]">
        <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider mb-2">Goal progress</p>
        <div className="space-y-2.5">
          {goals.map(g => {
            const pct = g.target > 0 ? (g.saved / g.target) * 100 : 0;
            return (
              <div key={g.id}>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs text-[#8a8a8a]">{g.name}</span>
                  <span className="text-[10px] font-mono text-[#555]">
                    ${g.saved.toLocaleString()} / ${g.target.toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 bg-[#111] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${Math.max(1, pct)}%`, backgroundColor: g.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
