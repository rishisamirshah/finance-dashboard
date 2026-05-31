'use client';

import type { Goal } from '../../lib/data';

interface MilestoneTimelineProps {
  goals: Goal[];
}

const MILESTONES = [1000, 2000, 5000, 10000];

export default function MilestoneTimeline({ goals }: MilestoneTimelineProps) {
  return (
    <div className="space-y-6">
      {goals.map(goal => {
        const applicableMilestones = MILESTONES.filter(m => m <= goal.target);
        const percent = (goal.saved / goal.target) * 100;

        return (
          <div key={goal.id}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-[#8a8a8a]">{goal.name}</p>
              <p className="text-xs font-mono text-[#555]">
                ${goal.saved.toLocaleString()} / ${goal.target.toLocaleString()}
              </p>
            </div>
            <div className="relative">
              {/* Track */}
              <div className="h-3 bg-[#111] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, percent)}%`,
                    background: `linear-gradient(90deg, #00FF4188, #00FF41)`,
                  }}
                />
              </div>
              {/* Milestone markers */}
              <div className="relative h-6 mt-1">
                {applicableMilestones.map(ms => {
                  const pos = (ms / goal.target) * 100;
                  const reached = goal.saved >= ms;
                  return (
                    <div
                      key={ms}
                      className="absolute -translate-x-1/2 flex flex-col items-center"
                      style={{ left: `${pos}%` }}
                    >
                      <div
                        className={`w-3 h-3 rounded-full border-2 ${
                          reached
                            ? 'border-[#00FF41] bg-[#00FF41]'
                            : 'border-[#33FF66] bg-[#0B0D1A]'
                        }`}
                      />
                      <span className={`text-[9px] mt-0.5 ${reached ? 'text-[#00FF41]' : 'text-[#555]'}`}>
                        ${(ms / 1000).toFixed(0)}k
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
