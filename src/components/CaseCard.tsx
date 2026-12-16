"use client";

import React from "react";
import Link from "next/link";
import type { CaseDTO } from "@/lib/types";
import { useApp } from "./AppProvider";
import { CoinIcon } from "./CoinIcon";
import {
  cn,
  formatCoins,
  formatCountdown,
  getLocalizedField,
} from "@/lib/utils";
import { Clock, Flame, Lock, Snowflake, Sparkles } from "lucide-react";

export function CaseCard({
  item,
  nowMs,
  index = 0,
}: {
  item: CaseDTO;
  nowMs: number;
  index?: number;
}) {
  const { locale, dict } = useApp();
  const countdown = item.eventClosesAt
    ? formatCountdown(item.eventClosesAt, nowMs)
    : null;
  const isOpen =
    item.isOpen && (!item.eventClosesAt || Boolean(countdown));

  return (
    <Link
      href={`/cases/${item.slug}`}
      className={cn(
        "group relative flex flex-col rounded-2xl overflow-hidden transition-all duration-300 shimmer-overlay border",
        isOpen
          ? "frost-card hover:-translate-y-1.5 hover:shadow-[0_18px_40px_rgba(2,6,23,0.65)]"
          : "bg-slate-950/70 border-slate-700/40 opacity-80 hover:opacity-95"
      )}
      style={{
        borderColor: isOpen
          ? item.isWinterEvent
            ? `${item.accentColor}55`
            : "rgba(148,210,255,0.16)"
          : "rgba(100,116,139,0.3)",
      }}
    >
      {/* Top Glow Bar */}
      <div
        className="h-1 w-full transition-opacity"
        style={{
          background: isOpen
            ? `linear-gradient(90deg, transparent, ${item.accentColor}, transparent)`
            : "linear-gradient(90deg, transparent, #475569, transparent)",
        }}
      />

      {/* Top Badges Row */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 z-10 min-h-[28px]">
        {item.isWinterEvent ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider border",
              isOpen
                ? "bg-sky-400/20 border-sky-300/45 text-sky-200"
                : "bg-slate-800/90 border-slate-600/50 text-slate-400"
            )}
          >
            <Snowflake className="w-2.5 h-2.5" />
            {item.badge ?? "EVENT"}
          </span>
        ) : item.badge ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider border"
            style={{
              background: `${item.accentColor}22`,
              borderColor: `${item.accentColor}55`,
              color: item.accentColor,
            }}
          >
            {item.badge === "HOT" ? (
              <Flame className="w-2.5 h-2.5" />
            ) : (
              <Sparkles className="w-2.5 h-2.5" />
            )}
            {item.badge}
          </span>
        ) : (
          <span />
        )}

        {countdown && isOpen && (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-400/45 px-2 py-0.5 text-[10px] font-bold text-rose-200 tabular-nums">
            <Clock className="w-2.5 h-2.5 animate-pulse" />
            {countdown}
          </span>
        )}
      </div>

      {/* Case Visual Area */}
      <div className="relative flex items-center justify-center h-44 sm:h-48 px-4">
        {/* Radial energy backdrop */}
        <div
          className={cn(
            "pointer-events-none absolute w-36 h-36 rounded-full blur-2xl transition-all duration-500",
            isOpen
              ? "opacity-45 group-hover:opacity-80 group-hover:scale-125"
              : "opacity-15"
          )}
          style={{ background: item.accentColor }}
        />

        {/* Rotating subtle halo ring for winter events & mythic */}
        {isOpen && (item.isWinterEvent || item.category === "mythic") && (
          <div
            className="pointer-events-none absolute w-36 h-36 rounded-full border border-dashed opacity-20 group-hover:opacity-45 animate-spin-slow"
            style={{ borderColor: item.accentColor }}
          />
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.imageUrl}
          alt={getLocalizedField(item, locale)}
          className={cn(
            "relative z-10 h-40 w-40 sm:h-44 sm:w-44 object-contain chest-mask transition-transform duration-500",
            isOpen
              ? "animate-float-slow group-hover:scale-110"
              : "grayscale brightness-50"
          )}
          style={{
            filter: isOpen
              ? `${item.imageFilter ? item.imageFilter + " " : ""}drop-shadow(0 12px 24px ${item.accentColor}55)`
              : "grayscale(0.95) brightness(0.45)",
            animationDelay: `${(index % 4) * 0.45}s`,
          }}
        />

        {/* Closed Frosted Overlay */}
        {!isOpen && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/55 backdrop-blur-[2px] px-3 text-center">
            <div className="w-11 h-11 rounded-2xl bg-slate-900/90 border border-sky-300/25 flex items-center justify-center mb-2 shadow-lg">
              <Lock className="w-5 h-5 text-sky-300/80" />
            </div>
            <span className="font-display text-xs font-extrabold tracking-widest text-slate-100 uppercase">
              {dict.cases.closed}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Metadata */}
      <div className="relative z-10 px-4 pb-4 pt-1 flex flex-col gap-2">
        <div className="text-center">
          <h3 className="font-display text-sm sm:text-base font-bold text-white truncate group-hover:text-sky-200 transition">
            {getLocalizedField(item, locale)}
          </h3>
          {item.maxPrice ? (
            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
              {item.itemsCount} {dict.cases.skinsCount} · max {formatCoins(item.maxPrice)}{" "}
              {dict.currency}
            </p>
          ) : null}
        </div>

        <div
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition tabular-nums",
            isOpen
              ? "bg-sky-500/15 border border-sky-300/30 text-white group-hover:bg-sky-400 group-hover:text-slate-950 group-hover:border-sky-300"
              : "bg-slate-800/70 border border-slate-700/50 text-slate-400"
          )}
        >
          {isOpen ? (
            <>
              <CoinIcon className="w-3.5 h-3.5" />
              {item.price === 0 ? dict.cases.free : `${formatCoins(item.price)} ${dict.currency}`}
            </>
          ) : (
            <span>{dict.cases.closed}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
