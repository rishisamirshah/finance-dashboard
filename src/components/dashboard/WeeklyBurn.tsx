'use client';

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

interface WeeklyBurnProps {
  data: { week: string; amount: number }[];
}

export default function WeeklyBurn({ data }: WeeklyBurnProps) {
  const avg = data.reduce((s, d) => s + d.amount, 0) / data.length;

  return (
    <div>
      <div className="flex justify-between items-baseline mb-3">
        <h3 className="text-sm font-medium text-[#8a8a8a]">Weekly Spending</h3>
        <span className="text-xs text-[#555] font-mono">avg ${avg.toFixed(0)}/wk</span>
      </div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,255,65,0.1)" vertical={false} />
            <XAxis dataKey="week" tick={{ fill: '#555', fontSize: 11 }} />
            <YAxis tick={{ fill: '#555', fontSize: 11 }} tickFormatter={v => `$${v}`} />
            <Tooltip
              contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(0,255,65,0.15)', borderRadius: 8, fontSize: 12 }}
              formatter={(v) => [`$${Number(v).toFixed(2)}`, 'Spent']}
            />
            <Bar dataKey="amount" fill="#00FF41" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
