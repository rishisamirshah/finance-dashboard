'use client';

import { useState, useMemo } from 'react';
import type { Transaction } from '../../lib/data';
import { getCategoryInfo } from '../../lib/categories';

interface TransactionTableProps {
  transactions: Transaction[];
  showSearch?: boolean;
  limit?: number;
}

export default function TransactionTable({ transactions, showSearch = true, limit }: TransactionTableProps) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    let list = transactions;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(t => t.description.toLowerCase().includes(q) || t.category.includes(q));
    }
    if (categoryFilter !== 'all') {
      list = list.filter(t => t.category === categoryFilter);
    }
    list = [...list].sort((a, b) => {
      if (sortKey === 'date') {
        const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
        return sortDir === 'desc' ? -diff : diff;
      }
      return sortDir === 'desc' ? b.amount - a.amount : a.amount - b.amount;
    });
    if (limit) list = list.slice(0, limit);
    return list;
  }, [transactions, search, sortKey, sortDir, categoryFilter, limit]);

  const categories = useMemo(() => {
    const cats = new Set(transactions.map(t => t.category));
    return Array.from(cats).sort();
  }, [transactions]);

  const toggleSort = (key: 'date' | 'amount') => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  return (
    <div>
      {showSearch && (
        <div className="flex gap-2 mb-3">
          <input
            type="text"
            placeholder="Search transactions..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 bg-[#0a0a0a] border border-[rgba(0,255,65,0.15)] rounded-sm px-3 py-1.5 text-sm text-white placeholder:text-[#555] focus:outline-none focus:border-[#00FF41]"
          />
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="bg-[#0a0a0a] border border-[rgba(0,255,65,0.15)] rounded-sm px-3 py-1.5 text-sm text-[#8a8a8a] focus:outline-none focus:border-[#00FF41]"
          >
            <option value="all">All categories</option>
            {categories.map(c => (
              <option key={c} value={c}>{getCategoryInfo(c).label}</option>
            ))}
          </select>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[rgba(0,255,65,0.1)]">
              <th
                className="text-left py-2 px-2 text-[11px] text-[#8a8a8a] uppercase tracking-wider cursor-pointer hover:text-white"
                onClick={() => toggleSort('date')}
              >
                Date {sortKey === 'date' && (sortDir === 'desc' ? '↓' : '↑')}
              </th>
              <th className="text-left py-2 px-2 text-[11px] text-[#8a8a8a] uppercase tracking-wider">Description</th>
              <th className="text-left py-2 px-2 text-[11px] text-[#8a8a8a] uppercase tracking-wider">Category</th>
              <th
                className="text-right py-2 px-2 text-[11px] text-[#8a8a8a] uppercase tracking-wider cursor-pointer hover:text-white"
                onClick={() => toggleSort('amount')}
              >
                Amount {sortKey === 'amount' && (sortDir === 'desc' ? '↓' : '↑')}
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((t, i) => {
              const cat = getCategoryInfo(t.category);
              const isExpense = t.amount < 0;
              return (
                <tr key={i} className="border-b border-[rgba(0,255,65,0.06)] hover:bg-[rgba(0,255,65,0.04)]">
                  <td className="py-2 px-2 font-mono text-xs text-[#555] whitespace-nowrap">
                    {new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    {t.pending && <span className="ml-1 text-[#FFB800] text-[10px]">PENDING</span>}
                  </td>
                  <td className="py-2 px-2 text-[#8a8a8a] truncate max-w-xs">{t.description}</td>
                  <td className="py-2 px-2">
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded-full font-medium border"
                      style={{ backgroundColor: cat.color + '15', color: cat.color, borderColor: cat.color + '30' }}
                    >
                      {cat.label}
                    </span>
                  </td>
                  <td className={`py-2 px-2 font-mono text-right whitespace-nowrap ${isExpense ? 'text-[#FF0033]' : 'text-[#00FF41]'}`}>
                    {isExpense ? '-' : '+'}${Math.abs(t.amount).toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && (
        <p className="text-center text-[#555] py-6 text-sm">No transactions found</p>
      )}
    </div>
  );
}
