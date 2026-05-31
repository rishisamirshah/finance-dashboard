'use client';

import { useMemo, useRef, useState, useEffect } from 'react';
import { Sankey, Tooltip, ResponsiveContainer } from 'recharts';
import type { Transaction } from '../../lib/data';
import { getCashFlowData } from '../../lib/data';

interface CashFlowSankeyProps {
  transactions: Transaction[];
}

function CustomNode({ x, y, width, height, payload, containerWidth }: any) {
  const name = payload?.name || '';
  const color = payload?.color || '#8a8a8a';

  // Determine position: left third, middle third, right third
  const chartW = containerWidth || 600;
  const isLeft = x < chartW * 0.3;
  const isRight = x > chartW * 0.6;

  const labelX = isRight ? x + width + 6 : isLeft ? x - 6 : x + width + 6;
  const anchor = isLeft ? 'end' : 'start';

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={Math.max(height, 2)}
        fill={color}
        fillOpacity={0.9}
        rx={1}
      />
      <text
        x={labelX}
        y={y + Math.max(height, 2) / 2}
        textAnchor={anchor}
        dominantBaseline="central"
        fill={color === '#8a8a8a' ? '#666' : color}
        fontSize={10}
        fontFamily="monospace"
      >
        {name}
      </text>
    </g>
  );
}

function CustomLink({ sourceX, sourceY, sourceControlX, targetX, targetY, targetControlX, linkWidth, payload }: any) {
  const color = payload?.color || '#00FF41';
  return (
    <path
      d={`M${sourceX},${sourceY}C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke={color}
      strokeWidth={Math.max(linkWidth, 0.5)}
      strokeOpacity={0.2}
    />
  );
}

export default function CashFlowSankey({ transactions }: CashFlowSankeyProps) {
  const data = useMemo(() => getCashFlowData(transactions), [transactions]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(800);

  useEffect(() => {
    if (containerRef.current) {
      setContainerWidth(containerRef.current.offsetWidth);
      const observer = new ResizeObserver(entries => {
        setContainerWidth(entries[0].contentRect.width);
      });
      observer.observe(containerRef.current);
      return () => observer.disconnect();
    }
  }, []);

  if (data.nodes.length === 0) return null;

  const height = 600;
  // Pass inner chart width (minus margins) to CustomNode for position detection
  const innerWidth = containerWidth - 300; // 150 left + 150 right margin

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-[#8a8a8a] font-mono">CASH_FLOW // SINCE FEB 16</h3>
        <span className="text-[10px] text-[#555] font-mono">Feb 16 – Present</span>
      </div>
      <div ref={containerRef} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <Sankey
            data={data}
            nodeWidth={8}
            nodePadding={10}
            linkCurvature={0.5}
            node={<CustomNode containerWidth={innerWidth} />}
            link={<CustomLink />}
            margin={{ top: 10, right: 150, bottom: 10, left: 150 }}
          >
            <Tooltip
              content={({ payload }) => {
                if (!payload || payload.length === 0) return null;
                const item = payload[0]?.payload;
                if (!item) return null;

                // Link tooltip
                if (item.source !== undefined && item.target !== undefined) {
                  const srcName = data.nodes[item.source]?.name || '';
                  const tgtName = data.nodes[item.target]?.name || '';
                  const value = item.value || 0;
                  return (
                    <div style={{
                      background: '#0a0a0a',
                      border: '1px solid rgba(0,255,65,0.4)',
                      borderRadius: 4,
                      padding: '8px 12px',
                      fontFamily: 'monospace',
                      fontSize: 11,
                      boxShadow: '0 0 15px rgba(0,255,65,0.15)',
                    }}>
                      <div style={{ color: '#00FF41', marginBottom: 4 }}>{srcName} → {tgtName}</div>
                      <div style={{ color: '#fff', fontSize: 14, fontWeight: 'bold' }}>${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                    </div>
                  );
                }

                // Node tooltip
                const name = item.name || '';
                const value = item.value || 0;
                return (
                  <div style={{
                    background: '#0a0a0a',
                    border: '1px solid rgba(0,255,65,0.4)',
                    borderRadius: 4,
                    padding: '8px 12px',
                    fontFamily: 'monospace',
                    fontSize: 11,
                    boxShadow: '0 0 15px rgba(0,255,65,0.15)',
                  }}>
                    <div style={{ color: item.color || '#00FF41', marginBottom: 4 }}>{name}</div>
                    <div style={{ color: '#fff', fontSize: 14, fontWeight: 'bold' }}>${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}</div>
                  </div>
                );
              }}
            />
          </Sankey>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
