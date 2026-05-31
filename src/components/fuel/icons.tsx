// Custom duotone icon set — ported from the Fuel design
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const base: P = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };

export const Ic = {
  Dashboard: (p: P) => (
    <svg {...base} {...p}>
      <rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/>
      <rect x="14" y="11" width="7" height="10" rx="2"/><rect x="3" y="15" width="7" height="6" rx="2"/>
    </svg>
  ),
  Chart: (p: P) => (<svg {...base} {...p}><path d="M3 21V5"/><path d="M3 21h18"/><path d="M7 15l4-4 3 3 6-7"/></svg>),
  Home: (p: P) => (<svg {...base} {...p}><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/></svg>),
  Building: (p: P) => (<svg {...base} {...p}><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2"/></svg>),
  Card: (p: P) => (<svg {...base} {...p}><rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M6 15h4"/></svg>),
  Receipt: (p: P) => (<svg {...base} {...p}><path d="M5 3h14v18l-2.5-1.5L14 21l-2.5-1.5L9 21l-2.5-1.5L5 21V3z"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>),
  Gear: (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>),
  Bell: (p: P) => (<svg {...base} {...p}><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>),
  Search: (p: P) => (<svg {...base} {...p}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>),
  ArrowUp: (p: P) => (<svg {...base} strokeWidth={2} {...p}><path d="M7 14l5-5 5 5"/></svg>),
  ArrowDown: (p: P) => (<svg {...base} strokeWidth={2} {...p}><path d="M7 10l5 5 5-5"/></svg>),
  ArrowRight: (p: P) => (<svg {...base} {...p}><path d="M5 12h14M13 6l6 6-6 6"/></svg>),
  Plus: (p: P) => (<svg {...base} {...p}><path d="M12 5v14M5 12h14"/></svg>),
  Clock: (p: P) => (<svg {...base} {...p}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>),
  Spark: (p: P) => (<svg {...base} {...p}><path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z"/></svg>),
  Fuel: (p: P) => (<svg {...base} {...p}><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M3 21h14"/><path d="M16 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V7l-2-2"/><path d="M7 7h6v4H7z"/></svg>),
  Bolt: (p: P) => (<svg {...base} {...p}><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/></svg>),
  Coffee: (p: P) => (<svg {...base} {...p}><path d="M3 8h14v7a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8z"/><path d="M17 10h2a3 3 0 0 1 0 6h-2"/><path d="M7 4v2M11 3v3M15 4v2"/></svg>),
  Cart: (p: P) => (<svg {...base} {...p}><path d="M2 4h2l2 13h13l2-9H6"/><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/></svg>),
  Music: (p: P) => (<svg {...base} {...p}><path d="M9 18V6l12-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>),
  Flame: (p: P) => (<svg {...base} {...p}><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3 1-5 1-9z"/></svg>),
  Check: (p: P) => (<svg {...base} strokeWidth={2} {...p}><path d="M4 12l5 5L20 6"/></svg>),
  AI: (p: P) => (<svg {...base} {...p}><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="4"/></svg>),
  Dumbbell: (p: P) => (<svg {...base} {...p}><path d="M3 9v6M6 7v10M9 10v4h6v-4M18 7v10M21 9v6"/></svg>),
  Film: (p: P) => (<svg {...base} {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 15h18M8 4v16M16 4v16"/></svg>),
};

export type IconName = keyof typeof Ic;
