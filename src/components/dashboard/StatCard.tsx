interface StatCardProps {
  label: string;
  value: string;
  subtitle?: string;
  color?: 'green' | 'red' | 'blue' | 'zinc' | 'amber' | 'purple' | 'cyan';
}

const colorMap = {
  green: 'text-[#00FF41]',
  red: 'text-[#FF0033]',
  blue: 'text-[#00FF41]',
  zinc: 'text-zinc-200',
  amber: 'text-[#FFB800]',
  purple: 'text-purple-400',
  cyan: 'text-[#00FFCC]',
};

const cardColorMap = {
  green: 'card card-success',
  red: 'card card-danger',
  blue: 'card card-primary',
  zinc: 'card',
  amber: 'card card-warning',
  purple: 'card',
  cyan: 'card card-cyan',
};

export default function StatCard({ label, value, subtitle, color = 'zinc' }: StatCardProps) {
  return (
    <div className={cardColorMap[color]}>
      <p className="text-[11px] text-[#8a8a8a] uppercase tracking-wider font-medium mb-2 font-mono">{label}</p>
      <p className={`text-2xl font-bold font-mono ${colorMap[color]}`}>{value}</p>
      {subtitle && <p className="text-[11px] text-[#555] mt-1.5 font-mono">{subtitle}</p>}
    </div>
  );
}
