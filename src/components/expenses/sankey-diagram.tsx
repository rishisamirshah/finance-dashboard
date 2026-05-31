import { useEffect, useRef, useState, useMemo } from "react";
import { motion } from "framer-motion";
import type { SankeyData } from "../../lib/data";

const W = 660; // narrower chart area, labels go outside
const NW = 14;
const GAP = 4;
const LX = 0;
const RX = W - NW;

interface NodeEntry { name: string; value: number; color: string }

const MIN_NODE_H = 22; // minimum height so labels don't overlap

function computePositions(nodes: NodeEntry[], total: number, height: number, gap: number) {
  // First pass: compute proportional heights with minimum
  const raw = nodes.map(n => Math.max(MIN_NODE_H, (n.value / total) * height));
  const totalRaw = raw.reduce((s, h) => s + h, 0) + gap * (nodes.length - 1);
  // Scale to fit
  const scale = totalRaw > height ? (height - gap * (nodes.length - 1)) / raw.reduce((s, h) => s + h, 0) : 1;
  let y = 0;
  return raw.map(h => {
    const finalH = Math.max(MIN_NODE_H, h * scale);
    const pos = { y, h: finalH };
    y += finalH + gap;
    return pos;
  });
}

function makePath(
  lx: number, ly0: number, ly1: number,
  rx: number, ry0: number, ry1: number
) {
  const cx = (lx + rx) / 2;
  return [
    `M ${lx + NW} ${ly0}`,
    `C ${cx} ${ly0}, ${cx} ${ry0}, ${rx} ${ry0}`,
    `L ${rx} ${ry1}`,
    `C ${cx} ${ry1}, ${cx} ${ly1}, ${lx + NW} ${ly1}`,
    `Z`,
  ].join(" ");
}

interface SankeyDiagramProps {
  data?: SankeyData;
}

export function SankeyDiagram({ data }: SankeyDiagramProps) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.2 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  // Convert SankeyData into left/right node arrays
  // Left = income sources, Right = individual spending categories (skip group layer)
  const { leftNodes, rightNodes, total } = useMemo(() => {
    if (!data || data.nodes.length === 0) {
      return { leftNodes: [] as NodeEntry[], rightNodes: [] as NodeEntry[], total: 0 };
    }

    const incomeNodeIdx = data.nodes.findIndex(n => n.name === 'Income');
    if (incomeNodeIdx === -1) {
      return { leftNodes: [] as NodeEntry[], rightNodes: [] as NodeEntry[], total: 0 };
    }

    // Left nodes = income sources (link INTO Income)
    const leftLinks = data.links.filter(l => l.target === incomeNodeIdx);
    const left: NodeEntry[] = leftLinks.map(l => ({
      name: data.nodes[l.source].name,
      value: l.value,
      color: data.nodes[l.source].color || '#f97316',
    }));

    // Right nodes = final leaf nodes (individual categories + savings)
    // These are nodes that are targets but never sources of another link
    const sourceSet = new Set(data.links.map(l => l.source));
    const right: NodeEntry[] = [];

    for (const link of data.links) {
      const targetNode = data.nodes[link.target];
      if (!targetNode) continue;
      // If this target is never a source → it's a leaf node
      if (!sourceSet.has(link.target)) {
        right.push({
          name: targetNode.name,
          value: link.value,
          color: targetNode.color || '#94a3b8',
        });
      }
    }

    // Also add savings (it's a direct link from Income and is a leaf)
    // Sort by value descending
    right.sort((a, b) => b.value - a.value);

    const t = left.reduce((s, n) => s + n.value, 0);
    return { leftNodes: left, rightNodes: right, total: t };
  }, [data]);

  if (leftNodes.length === 0 || rightNodes.length === 0) {
    return <div className="text-sm text-muted-foreground text-center py-8">No cash flow data</div>;
  }

  // Height = enough for all right-side nodes at minimum height + gaps
  const rightH = rightNodes.length * (MIN_NODE_H + GAP) + 40;
  const leftH = leftNodes.length * (MIN_NODE_H + GAP) + 40;
  const H = Math.max(rightH, leftH, 400);

  const leftPos = computePositions(leftNodes, total, H, GAP);
  const rightPos = computePositions(rightNodes, total, H, GAP);

  // Actual height after positioning (may exceed H due to min heights)
  const actualH = Math.max(
    leftPos.length > 0 ? leftPos[leftPos.length - 1].y + leftPos[leftPos.length - 1].h : 0,
    rightPos.length > 0 ? rightPos[rightPos.length - 1].y + rightPos[rightPos.length - 1].h : 0,
  ) + 20; // padding

  // For each right node, calculate what band of the left column it draws from
  let leftCursor = 0;
  const flows = rightNodes.map((rn, i) => {
    const rp = rightPos[i];
    const leftTotalH = leftPos.reduce((s, p) => s + p.h, 0);
    const bandH = (rn.value / total) * leftTotalH;
    const ly0 = leftCursor;
    const ly1 = leftCursor + bandH;
    leftCursor += bandH;
    const path = makePath(LX, ly0, ly1, RX, rp.y, rp.y + rp.h);
    return { path, color: rn.color, name: rn.name, value: rn.value };
  });

  return (
    <svg
      ref={ref}
      viewBox={`-140 0 ${W + 300} ${actualH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      height="100%"
      style={{ overflow: "hidden", display: "block" }}
    >
      <defs>
        {flows.map((f, i) => (
          <linearGradient key={i} id={`flow-grad-${i}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={leftNodes[0]?.color || '#8b5cf6'} stopOpacity={0.25} />
            <stop offset="100%" stopColor={f.color} stopOpacity={0.2} />
          </linearGradient>
        ))}
      </defs>

      {/* Flow paths */}
      {flows.map((f, i) => (
        <motion.path
          key={i}
          d={f.path}
          fill={`url(#flow-grad-${i})`}
          stroke={f.color}
          strokeWidth={0.5}
          strokeOpacity={0.3}
          initial={{ opacity: 0 }}
          animate={visible ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.6, delay: 0.1 + i * 0.06, ease: "easeOut" }}
        />
      ))}

      {/* Left nodes */}
      {leftNodes.map((n, i) => {
        const p = leftPos[i];
        return (
          <motion.g key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={visible ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.05 * i }}
          >
            <rect x={LX} y={p.y} width={NW} height={p.h} fill={n.color} rx={3} />
            <text
              x={LX - 10}
              y={p.y + p.h / 2 + 4}
              textAnchor="end"
              fontSize={11}
              fontWeight={600}
              fill="#374151"
              fontFamily="Inter, sans-serif"
            >
              {n.name}
            </text>
            <text
              x={LX - 10}
              y={p.y + p.h / 2 + 17}
              textAnchor="end"
              fontSize={10}
              fill="#9ca3af"
              fontFamily="Inter, sans-serif"
            >
              ${n.value.toLocaleString()}
            </text>
          </motion.g>
        );
      })}

      {/* Right nodes */}
      {rightNodes.map((n, i) => {
        const p = rightPos[i];
        const midY = p.y + p.h / 2;
        return (
          <motion.g key={i}
            initial={{ opacity: 0, x: 10 }}
            animate={visible ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.5, delay: 0.05 + i * 0.06 }}
          >
            <rect x={RX} y={p.y} width={NW} height={p.h} fill={n.color} rx={3} />
            <text
              x={RX + NW + 10}
              y={midY + (p.h > 14 ? 0 : 4)}
              textAnchor="start"
              fontSize={11}
              fontWeight={600}
              fill="#374151"
              fontFamily="Inter, sans-serif"
            >
              {n.name}
            </text>
            {p.h > 12 && (
              <text
                x={RX + NW + 10}
                y={midY + 14}
                textAnchor="start"
                fontSize={10}
                fill="#9ca3af"
                fontFamily="Inter, sans-serif"
              >
                ${n.value.toLocaleString()}
              </text>
            )}
          </motion.g>
        );
      })}
    </svg>
  );
}
