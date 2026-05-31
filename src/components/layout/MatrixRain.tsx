'use client';

import { useEffect, useRef } from 'react';

const CHARS = '0123456789$¢€£¥₿%+-=<>{}[]|/\\'.split('');
const FONT_SIZE = 14;
const FADE_SPEED = 0.03;
const DROP_SPEED = 0.6;

export default function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let columns: number;
    let drops: number[];

    function resize() {
      canvas!.width = window.innerWidth;
      canvas!.height = window.innerHeight;
      columns = Math.floor(canvas!.width / FONT_SIZE);
      drops = Array.from({ length: columns }, () => Math.random() * -100);
    }

    resize();
    window.addEventListener('resize', resize);

    function draw() {
      ctx!.fillStyle = 'rgba(5, 5, 5, 0.08)';
      ctx!.fillRect(0, 0, canvas!.width, canvas!.height);

      for (let i = 0; i < columns; i++) {
        const char = CHARS[Math.floor(Math.random() * CHARS.length)];
        const x = i * FONT_SIZE;
        const y = drops[i] * FONT_SIZE;

        // Head character — bright green
        ctx!.font = `${FONT_SIZE}px monospace`;
        ctx!.fillStyle = 'rgba(0, 255, 65, 0.35)';
        ctx!.fillText(char, x, y);

        // Trail characters — dimmer
        const trailChar = CHARS[Math.floor(Math.random() * CHARS.length)];
        ctx!.fillStyle = 'rgba(0, 255, 65, 0.08)';
        ctx!.fillText(trailChar, x, y - FONT_SIZE);

        drops[i] += DROP_SPEED;

        // Reset drop to top with randomness
        if (y > canvas!.height && Math.random() > 0.98) {
          drops[i] = 0;
        }
      }

      animationId = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
}
