'use client';

import { getCategoryInfo, type Category } from '../../lib/categories';

interface CategoryTotalsProps {
  totals: Record<Category, number>;
  title?: string;
}

export default function CategoryTotals({ totals, title = 'Expense Totals by Category' }: CategoryTotalsProps) {
  const entries = Object.entries(totals)
    .filter(([, v]) => v > 0)
    .sort(([, a], [, b]) => b - a) as [Category, number][];

  const grandTotal = entries.reduce((s, [, v]) => s + v, 0);

  // Group by parent group
  const groups: Record<string, { categories: { cat: Category; amount: number }[]; total: number }> = {};
  for (const [cat, amount] of entries) {
    const info = getCategoryInfo(cat);
    if (!groups[info.group]) groups[info.group] = { categories: [], total: 0 };
    groups[info.group].categories.push({ cat, amount });
    groups[info.group].total += amount;
  }

  const sortedGroups = Object.entries(groups).sort(([, a], [, b]) => b.total - a.total);

  return (
    <div className="card">
      <h3 className="text-sm font-medium text-[#8a8a8a] mb-4">{title}</h3>
      <div className="space-y-4">
        {sortedGroups.map(([groupName, group]) => (
          <div key={groupName}>
            {/* Group header */}
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-xs text-[#555] uppercase tracking-wider">{groupName}</span>
              <span className="text-sm font-mono font-bold text-[#8a8a8a]">${group.total.toFixed(2)}</span>
            </div>
            {/* Category rows */}
            <div className="space-y-1.5 pl-1">
              {group.categories.map(({ cat, amount }) => {
                const info = getCategoryInfo(cat);
                const pct = grandTotal > 0 ? (amount / grandTotal) * 100 : 0;
                const isGas = cat === 'gas';

                return (
                  <div
                    key={cat}
                    className={`flex items-center gap-2 ${isGas ? 'bg-[rgba(0,255,204,0.04)] -mx-2 px-2 py-1.5 rounded-sm border border-[rgba(0,255,204,0.2)]' : 'py-0.5'}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: info.color }} />
                    <span className={`text-xs flex-1 ${isGas ? 'text-[#00FFCC] font-medium' : 'text-[#8a8a8a]'}`}>
                      {info.label}
                      {isGas && <span className="ml-2 text-[9px] bg-[rgba(0,255,204,0.2)] text-[#00FFCC] px-1.5 py-0.5 rounded">120mi/day</span>}
                    </span>
                    <span className={`text-xs font-mono ${isGas ? 'text-[#00FFCC] font-bold' : 'text-[#8a8a8a]'}`}>
                      ${amount.toFixed(2)}
                    </span>
                    <div className="w-16 h-1.5 bg-[#111] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: info.color }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-[#555] w-8 text-right">{pct.toFixed(0)}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {/* Grand total */}
      <div className="mt-4 pt-3 border-t border-[rgba(0,255,65,0.1)] flex justify-between items-baseline">
        <span className="text-sm text-[#8a8a8a] font-medium">Total Expenses</span>
        <span className="text-lg font-mono font-bold text-[#FF0033]">${grandTotal.toFixed(2)}</span>
      </div>
    </div>
  );
}
