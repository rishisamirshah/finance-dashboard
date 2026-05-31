'use client';

import { daysUntilPayday } from '../../lib/calculations';
import { getProjectedPaycheckNet, getNextPayday } from '../../lib/data';
import type { Profile } from '../../lib/data';

interface PaycheckCountdownProps {
  profile: Profile;
}

export default function PaycheckCountdown({ profile }: PaycheckCountdownProps) {
  const nextPayday = getNextPayday(profile);
  const days = daysUntilPayday(nextPayday);
  const projectedNet = getProjectedPaycheckNet(profile);
  const isProjected = profile.nextPaycheckProjection?.estimatedNet === projectedNet;

  return (
    <div className="card card-primary">
      <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider font-medium mb-2">Next Paycheck</p>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold font-mono text-[#33FF66]">{days}</span>
        <span className="text-sm text-[#555]">days</span>
      </div>
      <p className="text-[11px] text-[#555] mt-1.5">
        ~${projectedNet.toFixed(0)} take-home {isProjected && <span className="text-[#33FF66]">(new $90K rate)</span>}
      </p>
      <p className="text-[11px] text-[#555] mt-0.5">
        {new Date(nextPayday).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
      </p>
    </div>
  );
}
