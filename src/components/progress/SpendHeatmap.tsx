'use client';

interface SpendHeatmapProps {
  last30: boolean[]; // true = no-spend day, oldest first
}

export default function SpendHeatmap({ last30 }: SpendHeatmapProps) {
  const today = new Date();

  return (
    <div>
      <div className="grid grid-cols-10 gap-1">
        {last30.map((noSpend, i) => {
          const d = new Date(today);
          d.setDate(d.getDate() - (29 - i));
          const isFuture = d > today;
          const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          return (
            <div
              key={i}
              title={`${label}: ${isFuture ? 'future' : noSpend ? 'No spend' : 'Spent'}`}
              className={`w-full aspect-square rounded-sm ${
                isFuture
                  ? 'bg-[#1a1d30]'
                  : noSpend
                  ? 'bg-[#19C2A8]'
                  : 'bg-[#FF6870]/70'
              }`}
            />
          );
        })}
      </div>
      <div className="flex items-center gap-3 mt-2 text-[10px] text-[#777]">
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm bg-[#19C2A8]" />
          No spend
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm bg-[#FF6870]/70" />
          Spent
        </div>
      </div>
    </div>
  );
}
