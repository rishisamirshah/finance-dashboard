'use client';

import type { Goal } from '../../lib/data';

interface GoalProgressProps {
  goal: Goal;
  mini?: boolean;
}

export default function GoalProgress({ goal, mini = false }: GoalProgressProps) {
  const pct = Math.min(100, (goal.saved / goal.target) * 100);
  const remaining = goal.target - goal.saved;

  if (mini) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="flex justify-between items-baseline mb-1">
            <span className="text-xs text-[#8a8a8a]">{goal.name}</span>
            <span className="text-xs font-mono text-[#555]">{pct.toFixed(0)}%</span>
          </div>
          <div className="h-1.5 bg-[#111] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, backgroundColor: goal.color }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-sm font-medium text-white">{goal.name}</h3>
          <p className="text-xs text-[#555] mt-0.5">{goal.notes}</p>
        </div>
        <span
          className="text-xs font-mono px-2 py-0.5 rounded-full border"
          style={{ backgroundColor: goal.color + '15', color: goal.color, borderColor: goal.color + '30' }}
        >
          #{goal.priority}
        </span>
      </div>

      {/* Progress ring */}
      <div className="flex items-center gap-5">
        <div className="relative w-20 h-20">
          <svg className="w-20 h-20 -rotate-90" viewBox="0 0 72 72">
            <circle cx="36" cy="36" r="30" fill="none" stroke="#111" strokeWidth="6" />
            <circle
              cx="36"
              cy="36"
              r="30"
              fill="none"
              stroke={goal.color}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={`${pct * 1.885} 188.5`}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold font-mono text-white">
            {pct.toFixed(0)}%
          </span>
        </div>
        <div className="flex-1 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-[#8a8a8a]">Saved</span>
            <span className="font-mono text-[#00FF41]">${goal.saved.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#8a8a8a]">Remaining</span>
            <span className="font-mono text-[#8a8a8a]">${remaining.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#8a8a8a]">Target</span>
            <span className="font-mono text-[#8a8a8a]">${goal.target.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-[#8a8a8a]">Per paycheck</span>
            <span className="font-mono text-[#33FF66]">${goal.perPaycheckAllocation}</span>
          </div>
        </div>
      </div>

      {goal.deadline && (
        <div className="mt-3 pt-3 border-t border-[rgba(0,255,65,0.1)]">
          <p className="text-xs text-[#555]">
            Deadline: {new Date(goal.deadline).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </p>
        </div>
      )}
    </div>
  );
}
