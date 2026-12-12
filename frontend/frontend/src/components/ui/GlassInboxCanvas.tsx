import React, { useEffect, useRef } from 'react';

interface GlassInboxCanvasProps {
  className?: string;
}

export const GlassInboxCanvas: React.FC<GlassInboxCanvasProps> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, parent.clientWidth);
      const h = Math.max(220, parent.clientHeight);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    const cards = [
      { ox: 34, oy: -82, w: 122, h: 36, bar: '#84CC16', dot2: '#4F46E5', phase: 0.2, tilt: -0.04 },
      { ox: -16, oy: -56, w: 128, h: 38, bar: '#84CC16', dot2: '#4F46E5', phase: 1.4, tilt: -0.05 },
      { ox: 28, oy: -32, w: 120, h: 34, bar: '#4F46E5', dot2: '#84CC16', phase: 2.3, tilt: -0.03 },
      { ox: -28, oy: -18, w: 126, h: 36, bar: '#4F46E5', dot2: '#84CC16', phase: 3.4, tilt: -0.04 },
      { ox: 8, oy: 4, w: 118, h: 32, bar: '#84CC16', dot2: '#4F46E5', phase: 4.5, tilt: -0.03 },
    ];

    const render = () => {
      t += 0.022;
      const w = canvas.clientWidth || 400;
      const h = canvas.clientHeight || 280;
      const cx = w * 0.5;
      const cy = h * 0.58;
      const s = Math.min(w / 380, h / 260) * 1.05;

      // Warm studio backdrop matching #FAF6F0 / #FAF9F7
      const bg = ctx.createRadialGradient(cx, cy - 20, 10, cx, cy, Math.max(w, h) * 0.7);
      bg.addColorStop(0, '#FFFFFF');
      bg.addColorStop(1, '#F6F1E9');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);

      // Tray ground shadow
      ctx.fillStyle = 'rgba(30, 24, 19, 0.11)';
      ctx.beginPath();
      ctx.ellipse(2, 68, 126, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Back frosted tray wall
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.4;
      drawRoundedRect(-116, -2, 232, 62, 16);
      ctx.fill();
      ctx.stroke();

      // Side floating frosted tabs (left & right)
      [
        { x: -102, y: -54 + Math.sin(t + 0.6) * 5, rot: -0.14 },
        { x: 74, y: -48 + Math.cos(t + 1.1) * 5, rot: 0.14 },
      ].forEach((tab) => {
        ctx.save();
        ctx.translate(tab.x, tab.y);
        ctx.rotate(tab.rot);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.2;
        drawRoundedRect(0, 0, 34, 34, 7);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      // Floating animated white message cards rising & hovering cleanly
      cards.forEach((c) => {
        const floatY = Math.sin(t * 1.25 + c.phase) * 6;
        const floatX = Math.cos(t * 0.8 + c.phase) * 2.5;
        ctx.save();
        ctx.translate(c.ox + floatX, c.oy + floatY);
        ctx.rotate(c.tilt + Math.sin(t * 0.7 + c.phase) * 0.012);

        ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 5;

        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(-c.w / 2, -c.h / 2, c.w, c.h, 8);
        ctx.fill();

        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.85)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Priority vertical accent bar
        ctx.fillStyle = c.bar;
        drawRoundedRect(-c.w / 2 + 8, -c.h / 2 + 8, 5, c.h - 16, 2.5);
        ctx.fill();

        // Clean message skeleton lines
        ctx.fillStyle = '#CBD5E1';
        drawRoundedRect(-c.w / 2 + 20, -c.h / 2 + 9, c.w - 58, 4.5, 2);
        ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        drawRoundedRect(-c.w / 2 + 20, -c.h / 2 + 18, c.w - 46, 4, 2);
        ctx.fill();

        // Status dots top-right
        ctx.fillStyle = c.bar;
        ctx.beginPath();
        ctx.arc(c.w / 2 - 20, -c.h / 2 + 11, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c.dot2;
        ctx.beginPath();
        ctx.arc(c.w / 2 - 11, -c.h / 2 + 11, 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });

      // Frosted translucent glass envelope in front slot
      ctx.save();
      const envFloat = Math.sin(t * 0.9) * 2;
      ctx.translate(-12, 8 + envFloat);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = 1.4;
      drawRoundedRect(-64, -22, 128, 64, 9);
      ctx.fill();
      ctx.stroke();

      // Glass V-flap crease
      ctx.beginPath();
      ctx.moveTo(-62, -19);
      ctx.lineTo(0, 14);
      ctx.lineTo(62, -19);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.stroke();

      // Subtle diagonal glass sheen sweep
      const sweepX = ((t * 48) % 220) - 110;
      const sheen = ctx.createLinearGradient(sweepX - 24, -22, sweepX + 24, 42);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.42)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      drawRoundedRect(-64, -22, 128, 64, 9);
      ctx.fill();
      ctx.restore();

      // Front frosted tray lip & white base rim
      ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.4;
      drawRoundedRect(-120, 26, 240, 36, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#E2E8F0';
      drawRoundedRect(-118, 56, 236, 10, 5);
      ctx.fill();

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className={`block h-full w-full ${className}`} />;
};
