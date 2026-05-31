'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { CATEGORIES, type Category } from '../../lib/categories';

interface SpendingChartProps {
  data: Record<Category, number>;
  type?: 'pie' | 'bar';
}

export default function SpendingChart({ data, type = 'pie' }: SpendingChartProps) {
  const chartData = Object.entries(data)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({
      name: CATEGORIES[k as Category]?.label || k,
      value: parseFloat(v.toFixed(2)),
      color: CATEGORIES[k as Category]?.color || '#94a3b8',
    }))
    .sort((a, b) => b.value - a.value);

  const total = chartData.reduce((s, d) => s + d.value, 0);

  if (type === 'bar') {
    return (
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ left: 90, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(92,121,227,0.1)" />
            <XAxis type="number" tick={{ fill: '#777', fontSize: 11 }} tickFormatter={v => `$${v}`} />
            <YAxis type="category" dataKey="name" tick={{ fill: '#CECECE', fontSize: 11 }} width={85} />
            <Tooltip
              contentStyle={{ background: '#131525', border: '1px solid rgba(92,121,227,0.15)', borderRadius: 8, fontSize: 12 }}
              formatter={(v) => [`$${Number(v).toFixed(2)}`, 'Spent']}
            />
            <Bar dataKey="value" radius={[0, 4, 4, 0]}>
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-6">
      <div className="w-48 h-48">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={75}
              dataKey="value"
              strokeWidth={2}
              stroke="#0B0D1A"
            >
              {chartData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ background: '#131525', border: '1px solid rgba(92,121,227,0.15)', borderRadius: 8, fontSize: 12 }}
              formatter={(v) => [`$${Number(v).toFixed(2)}`, 'Spent']}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex-1 space-y-1.5 max-h-48 overflow-y-auto">
        {chartData.map((d) => (
          <div key={d.name} className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
            <span className="text-[#CECECE] flex-1">{d.name}</span>
            <span className="font-mono text-[#CECECE]">${d.value.toFixed(0)}</span>
            <span className="font-mono text-[#777] w-10 text-right">{((d.value / total) * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
