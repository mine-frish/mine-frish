"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { LiveDropDTO } from "@/lib/types";
import { useApp } from "./AppProvider";
import { MinecraftAvatar } from "./MinecraftSkin3D";
import { CoinIcon } from "./CoinIcon";
import {
  cn,
  formatCoins,
  formatRelativeTime,
  getLocalizedField,
  getRarityStyle,
} from "@/lib/utils";
import { Award, Crown, Flame, Package, TrendingUp } from "lucide-react";

export function LiveDropStrip() {
  const { locale, dict, dropTick } = useApp();
  const [mode, setMode] = useState<"all" | "top">("all");
  const [drops, setDrops] = useState<LiveDropDTO[]>([]);
  const [hovered, setHovered] = useState<LiveDropDTO | null>(null);
  const seenIdsRef = useRef<Set<number>>(new Set());

  const loadDrops = useCallback(async () => {
    try {
      const res = await fetch(`/api/drops?mode=${mode}&limit=20`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const incoming: LiveDropDTO[] = data.drops ?? [];
      setDrops(incoming);
      incoming.forEach((d) => seenIdsRef.current.add(d.id));
    } catch {
      // ignore transient errors
    }
  }, [mode]);

  useEffect(() => {
    const initial = window.setTimeout(() => {
      void loadDrops();
    }, 0);
    const id = window.setInterval(() => {
      void loadDrops();
    }, 3200);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(id);
    };
  }, [loadDrops, dropTick]);

  return (
    <div className="relative z-40 border-b border-sky-200/10 bg-[#070c17]/90 backdrop-blur-md">
      <div className="mx-auto flex h-[74px] max-w-[1440px] items-center gap-2.5 px-3 lg:px-5">
        {/* Live Control Pill */}
        <div className="flex flex-col justify-center gap-1 shrink-0 pr-2.5 border-r border-white/10">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="font-display text-[10px] font-extrabold tracking-widest text-slate-200 whitespace-nowrap">
              {dict.drops.live}
            </span>
          </div>
          <div className="flex items-center rounded-md bg-slate-900 border border-white/10 p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setMode("all")}
              className={cn(
                "px-2 py-0.5 rounded transition cursor-pointer",
                mode === "all"
                  ? "bg-sky-500/25 text-sky-200"
                  : "text-slate-400 hover:text-white"
              )}
            >
              {dict.drops.all}
            </button>
            <button
              type="button"
              onClick={() => setMode("top")}
              className={cn(
                "px-2 py-0.5 rounded transition cursor-pointer flex items-center gap-0.5",
                mode === "top"
                  ? "bg-amber-400/25 text-amber-200"
                  : "text-slate-400 hover:text-white"
              )}
            >
              <Flame className="w-2.5 h-2.5" />
              {dict.drops.top}
            </button>
          </div>
        </div>

        {/* Drops Strip */}
        <div className="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar py-1.5">
          {drops.length === 0 ? (
            <span className="text-xs text-slate-500 px-2">{dict.drops.empty}</span>
          ) : (
            drops.map((drop) => {
              const rs = getRarityStyle(drop.skin.rarity);
              return (
                <div
                  key={`${mode}-${drop.id}`}
                  onMouseEnter={() => setHovered(drop)}
                  onMouseLeave={() =>
                    setHovered((cur) => (cur?.id === drop.id ? null : cur))
                  }
                  className="animate-drop-in group relative flex items-center gap-2 rounded-xl px-2.5 py-1.5 shrink-0 w-[166px] border transition-transform duration-200 hover:-translate-y-0.5 cursor-default overflow-hidden"
                  style={{
                    background: rs.gradient,
                    borderColor: rs.border,
                  }}
                >
                  {/* Top/bottom rarity accent line */}
                  <div
                    className="absolute inset-x-0 bottom-0 h-[2.5px]"
                    style={{ backgroundColor: rs.color, boxShadow: `0 0 10px ${rs.color}` }}
                  />
                  <MinecraftAvatar slug={drop.skin.slug} size={36} isometric />
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-[11px] font-bold text-white">
                        {getLocalizedField(drop.skin, locale)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      {drop.userRole === "owner" && (
                        <Crown className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                      )}
                      <span className="truncate text-[10px] text-slate-300">
                        {drop.username}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-0.5">
                      <span
                        className="inline-flex items-center gap-0.5 text-[9px] font-semibold uppercase tracking-wide"
                        style={{ color: rs.color }}
                      >
                        {drop.source === "upgrade" ? (
                          <>
                            <TrendingUp className="w-2.5 h-2.5" />
                            {drop.multiplier ? `x${drop.multiplier}` : dict.drops.fromUpgrade}
                          </>
                        ) : drop.source === "battlepass" ? (
                          <>
                            <Award className="w-2.5 h-2.5" />
                            {dict.drops.fromBp}
                          </>
                        ) : (
                          <>
                            <Package className="w-2.5 h-2.5" />
                            {dict.drops.fromCase}
                          </>
                        )}
                      </span>
                      <span className="text-[10px] font-bold text-slate-200 tabular-nums">
                        {formatCoins(drop.skin.price)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Subtle Floating Inspector Tooltip */}
      {hovered && (
        <div className="pointer-events-none hidden md:flex items-center gap-3 absolute left-1/2 -translate-x-1/2 top-[76px] rounded-xl frost-panel px-4 py-2 text-xs z-50 border-sky-300/30">
          <MinecraftAvatar slug={hovered.skin.slug} size={28} />
          <span className="font-bold text-white">
            {getLocalizedField(hovered.skin, locale)}
          </span>
          <span
            className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
            style={{
              background: getRarityStyle(hovered.skin.rarity).badgeBg,
              color: getRarityStyle(hovered.skin.rarity).color,
            }}
          >
            {getRarityStyle(hovered.skin.rarity).label[locale]}
          </span>
          <span className="flex items-center gap-1 font-bold text-sky-200 tabular-nums">
            <CoinIcon className="w-3.5 h-3.5" />
            {formatCoins(hovered.skin.price)}
          </span>
          <span className="text-slate-400">
            · {hovered.username} · {hovered.caseName ?? hovered.source} ·{" "}
            {formatRelativeTime(hovered.createdAt, locale)}
          </span>
        </div>
      )}
    </div>
  );
}
