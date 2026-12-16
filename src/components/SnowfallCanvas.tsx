"use client";

import { useEffect, useRef } from "react";
import { useApp } from "./AppProvider";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  opacity: number;
  wobble: number;
  wobbleSpeed: number;
  sparkle: boolean;
}

export function SnowfallCanvas() {
  const { snowEnabled } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!snowEnabled) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const count = Math.min(95, Math.max(45, Math.floor((width * height) / 18000)));
    const flakes: Flake[] = Array.from({ length: count }, (_, i) => {
      const layer = i % 3; // 0 far, 1 mid, 2 near
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: layer === 0 ? 1 + Math.random() * 1 : layer === 1 ? 1.8 + Math.random() * 1.4 : 2.8 + Math.random() * 1.8,
        vy: layer === 0 ? 0.35 + Math.random() * 0.3 : layer === 1 ? 0.65 + Math.random() * 0.5 : 1.05 + Math.random() * 0.65,
        vx: (Math.random() - 0.35) * 0.45,
        opacity: layer === 0 ? 0.22 + Math.random() * 0.18 : layer === 1 ? 0.38 + Math.random() * 0.22 : 0.52 + Math.random() * 0.25,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.008 + Math.random() * 0.015,
        sparkle: i % 9 === 0,
      };
    });

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.wobble += f.wobbleSpeed;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.wobble) * 0.38;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.sparkle
          ? `rgba(186, 230, 253, ${f.opacity})`
          : `rgba(240, 249, 255, ${f.opacity})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [snowEnabled]);

  if (!snowEnabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30"
    />
  );
}
