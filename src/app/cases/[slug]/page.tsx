"use client";

import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { CaseDetailDTO, SkinDTO } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { MinecraftAvatar, MinecraftSkin3D } from "@/components/MinecraftSkin3D";
import { SkinInspectModal } from "@/components/SkinInspectModal";
import { CoinIcon } from "@/components/CoinIcon";
import {
  cn,
  formatCoins,
  formatCountdown,
  getLocalizedDesc,
  getLocalizedField,
  getRarityStyle,
} from "@/lib/utils";
import { playCoin, playReveal, playTick } from "@/lib/sound";
import {
  ArrowLeft,
  Check,
  Clock,
  Lock,
  Move,
  RotateCcw,
  Snowflake,
  Sparkles,
  Zap,
} from "lucide-react";

const CARD_W = 136;
const CARD_GAP = 10;
const STEP = CARD_W + CARD_GAP;
const REEL_LENGTH = 56;
const WIN_INDEX = 44;

interface WinItem {
  inventoryId: number;
  skin: SkinDTO;
}

interface ReelState {
  id: number;
  items: SkinDTO[];
  offset: number;
  transitionMs: number;
  winner: WinItem | null;
}

function buildRandomReel(pool: Array<{ skin: SkinDTO; weight: number }>): SkinDTO[] {
  if (pool.length === 0) return [];
  const total = pool.reduce((s, p) => s + p.weight, 0);
  const out: SkinDTO[] = [];
  for (let i = 0; i < REEL_LENGTH; i++) {
    let r = Math.random() * total;
    let pick = pool[0].skin;
    for (const p of pool) {
      r -= p.weight;
      if (r <= 0) {
        pick = p.skin;
        break;
      }
    }
    out.push(pick);
  }
  return out;
}

export default function CaseOpeningPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const {
    user,
    setUser,
    locale,
    dict,
    openAuthModal,
    notify,
    triggerDropsRefresh,
  } = useApp();

  const [caseData, setCaseData] = useState<CaseDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [count, setCount] = useState<1 | 2 | 3>(1);
  const [fastMode, setFastMode] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [reels, setReels] = useState<ReelState[]>([]);
  const [revealedWins, setRevealedWins] = useState<WinItem[] | null>(null);
  const [lastXp, setLastXp] = useState(0);
  const [sellingBusy, setSellingBusy] = useState(false);
  const [inspectItem, setInspectItem] = useState<{
    skin: SkinDTO;
    chance?: number;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const stageRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const loadCase = useCallback(async () => {
    try {
      const res = await fetch(`/api/cases/${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setCaseData(data.case);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadCase();
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    const poll = window.setInterval(loadCase, 12000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
      clearTimers();
    };
  }, [loadCase]);

  const countdown = caseData?.eventClosesAt
    ? formatCountdown(caseData.eventClosesAt, nowMs)
    : null;
  const isOpen = Boolean(
    caseData && caseData.isOpen && (!caseData.eventClosesAt || countdown)
  );

  const totalCost = (caseData?.price ?? 0) * count;
  const canAfford = user ? user.balance >= totalCost : true;

  const scheduleTicks = (durationMs: number) => {
    const start = performance.now();
    let step = fastMode ? 48 : 36;
    const loop = () => {
      const elapsed = performance.now() - start;
      if (elapsed >= durationMs - 140) return;
      const progress = elapsed / durationMs;
      playTick(560 + (1 - progress) * 260);
      step = fastMode
        ? 45 + Math.pow(progress, 2.2) * 190
        : 40 + Math.pow(progress, 2.6) * 320;
      const id = window.setTimeout(loop, step);
      timersRef.current.push(id);
    };
    const first = window.setTimeout(loop, 80);
    timersRef.current.push(first);
  };

  const handleOpen = async () => {
    if (!caseData || spinning) return;
    if (!user) {
      openAuthModal("register");
      return;
    }
    if (!isOpen) {
      notify(dict.cases.caseClosedError, "error");
      return;
    }
    if (user.balance < totalCost) {
      notify(dict.cases.insufficientFunds, "error");
      return;
    }

    clearTimers();
    setRevealedWins(null);
    setSpinning(true);

    try {
      const res = await fetch(`/api/cases/${encodeURIComponent(caseData.slug)}/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        setSpinning(false);
        loadCase();
        return;
      }

      const wins: WinItem[] = data.wins;
      const xpEarned: number = data.xpEarned ?? 0;
      setLastXp(xpEarned);

      // Update balance immediately
      setUser(data.user);

      const stageWidth = stageRef.current?.clientWidth ?? 900;
      const centerX = stageWidth / 2;
      const durationMs = fastMode ? 1550 : 4800;

      const initialReels: ReelState[] = wins.map((win, idx) => {
        const items = buildRandomReel(caseData.items);
        items[WIN_INDEX] = win.skin;
        return {
          id: Date.now() + idx,
          items,
          offset: -(Math.random() * 140 + 40),
          transitionMs: 0,
          winner: win,
        };
      });

      setReels(initialReels);

      // Kick off smooth decelerating transition on next frame
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setReels((prev) =>
            prev.map((reel) => {
              const jitter = (Math.random() - 0.5) * (CARD_W * 0.62);
              const targetOffset =
                centerX - (WIN_INDEX * STEP + CARD_W / 2) + jitter;
              return {
                ...reel,
                offset: targetOffset,
                transitionMs: durationMs,
              };
            })
          );
          scheduleTicks(durationMs);
        });
      });

      const endTimer = window.setTimeout(() => {
        setSpinning(false);
        setRevealedWins(wins);
        triggerDropsRefresh();
        const bestRarity = wins.reduce((best, w) => {
          const bOrder = getRarityStyle(best).order;
          const wOrder = getRarityStyle(w.skin.rarity).order;
          return wOrder > bOrder ? w.skin.rarity : best;
        }, "common");
        playReveal(bestRarity);
      }, durationMs + 180);
      timersRef.current.push(endTimer);
    } catch {
      notify(dict.common.error, "error");
      setSpinning(false);
    }
  };

  const handleSellWins = async (ids: number[]) => {
    if (!revealedWins || ids.length === 0 || sellingBusy) return;
    setSellingBusy(true);
    try {
      const res = await fetch("/api/inventory/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inventoryIds: ids }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      playCoin();
      notify(
        dict.cases.soldToast.replace("{amount}", formatCoins(data.earned)),
        "success"
      );
      const remaining = revealedWins.filter((w) => !ids.includes(w.inventoryId));
      setRevealedWins(remaining.length > 0 ? remaining : null);
    } finally {
      setSellingBusy(false);
    }
  };

  const totalRevealValue = useMemo(
    () => (revealedWins ?? []).reduce((s, w) => s + w.skin.price, 0),
    [revealedWins]
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 space-y-6">
        <div className="h-80 rounded-3xl frost-panel animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-44 rounded-2xl frost-card animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (notFound || !caseData) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-white">Case not found</h1>
        <Link
          href="/"
          className="btn-arctic inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          {dict.cases.backToCases}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 lg:px-6 py-6 space-y-10">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900/75 border border-white/10 hover:border-sky-300/40 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
          {dict.cases.backToCases}
        </Link>

        <div className="flex items-center gap-2">
          {caseData.isWinterEvent && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 border border-sky-300/35 px-3 py-1 text-xs font-bold text-sky-200">
              <Snowflake className="w-3.5 h-3.5" />
              {dict.admin.winterTag}
            </span>
          )}
          {countdown && isOpen && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/45 px-3 py-1 text-xs font-bold text-rose-200 tabular-nums">
              <Clock className="w-3.5 h-3.5 animate-pulse" />
              {dict.cases.endsIn}: {countdown}
            </span>
          )}
          {!isOpen && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 border border-slate-600/50 px-3 py-1 text-xs font-bold text-slate-300">
              <Lock className="w-3.5 h-3.5" />
              {dict.cases.closed}
            </span>
          )}
        </div>
      </div>

      {/* Main Opening Stage */}
      <section
        className="frost-panel relative rounded-3xl p-5 sm:p-8 overflow-hidden text-center"
        style={{
          borderColor: `${caseData.accentColor}45`,
        }}
      >
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-64 rounded-full blur-3xl opacity-25"
          style={{ background: caseData.accentColor }}
        />

        <div className="relative z-10 max-w-xl mx-auto mb-6">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            {getLocalizedField(caseData, locale)}
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            {getLocalizedDesc(caseData, locale)}
          </p>
        </div>

        {/* Roulette Stage OR Idle Floating Chest */}
        <div ref={stageRef} className="relative z-10 w-full">
          {reels.length > 0 ? (
            <div className="space-y-3">
              {reels.map((reel) => (
                <div
                  key={reel.id}
                  className="relative h-[168px] w-full overflow-hidden rounded-2xl bg-slate-950/90 border border-sky-300/25 shadow-inner"
                >
                  {/* Side fade masks */}
                  <div className="pointer-events-none absolute inset-y-0 left-0 w-24 z-20 bg-gradient-to-r from-[#060b16] to-transparent" />
                  <div className="pointer-events-none absolute inset-y-0 right-0 w-24 z-20 bg-gradient-to-l from-[#060b16] to-transparent" />

                  {/* Center Frost Needle */}
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
                    <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-t-[10px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-[0_0_8px_#fbbf24]" />
                    <div className="flex-1 w-[2px] bg-gradient-to-b from-amber-400 via-sky-300 to-amber-400 shadow-[0_0_12px_#38bdf8]" />
                    <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-b-[10px] border-l-transparent border-r-transparent border-b-amber-400 drop-shadow-[0_0_8px_#fbbf24]" />
                  </div>

                  {/* Moving Track */}
                  <div
                    className="flex items-center h-full will-change-transform"
                    style={{
                      gap: CARD_GAP,
                      transform: `translate3d(${reel.offset}px, 0, 0)`,
                      transition:
                        reel.transitionMs > 0
                          ? `transform ${reel.transitionMs}ms cubic-bezier(0.11, 0.85, 0.16, 1)`
                          : "none",
                    }}
                  >
                    {reel.items.map((sk, i) => {
                      const rs = getRarityStyle(sk.rarity);
                      return (
                        <div
                          key={i}
                          className="shrink-0 h-[142px] rounded-xl border flex flex-col items-center justify-between p-2.5 relative overflow-hidden"
                          style={{
                            width: CARD_W,
                            background: rs.gradient,
                            borderColor: rs.border,
                          }}
                        >
                          <div
                            className="absolute inset-x-0 bottom-0 h-1"
                            style={{ background: rs.color }}
                          />
                          <span
                            className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded"
                            style={{ color: rs.color, background: rs.badgeBg }}
                          >
                            {rs.label[locale]}
                          </span>
                          <MinecraftAvatar slug={sk.slug} size={58} isometric />
                          <div className="w-full text-center leading-tight">
                            <p className="text-[11px] font-bold text-white truncate">
                              {getLocalizedField(sk, locale)}
                            </p>
                            <p className="text-[10px] font-semibold text-sky-200 tabular-nums">
                              {formatCoins(sk.price)} FC
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="relative flex items-center justify-center h-[220px]">
              <div
                className="pointer-events-none absolute w-56 h-56 rounded-full blur-3xl opacity-45 animate-pulse-glow"
                style={{ background: caseData.accentColor }}
              />
              <div
                className="pointer-events-none absolute w-52 h-52 rounded-full border border-dashed opacity-25 animate-spin-slow"
                style={{ borderColor: caseData.accentColor }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={caseData.imageUrl}
                alt={getLocalizedField(caseData, locale)}
                className={cn(
                  "relative z-10 h-52 w-52 object-contain chest-mask",
                  isOpen ? "animate-float-med" : "grayscale brightness-50"
                )}
                style={{
                  filter: isOpen
                    ? `${caseData.imageFilter ? caseData.imageFilter + " " : ""}drop-shadow(0 18px 30px ${caseData.accentColor}60)`
                    : "grayscale(1) brightness(0.45)",
                }}
              />
              {!isOpen && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center">
                  <div className="rounded-2xl bg-slate-950/85 border border-sky-300/30 px-6 py-4 backdrop-blur-md">
                    <Lock className="w-6 h-6 text-sky-300 mx-auto mb-1.5" />
                    <p className="font-display text-sm font-extrabold text-white">
                      {dict.cases.closed}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {dict.cases.closedHint}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="relative z-10 mt-7 flex flex-wrap items-center justify-center gap-3">
          {/* Count selector x1 / x2 / x3 */}
          <div className="flex items-center rounded-xl bg-slate-950/75 border border-white/12 p-1 text-xs font-bold">
            {([1, 2, 3] as const).map((n) => (
              <button
                key={n}
                type="button"
                disabled={spinning}
                onClick={() => setCount(n)}
                className={cn(
                  "px-3.5 py-2 rounded-lg transition cursor-pointer disabled:opacity-50",
                  count === n
                    ? "bg-sky-400/25 text-white border border-sky-300/40"
                    : "text-slate-400 hover:text-white border border-transparent"
                )}
              >
                x{n}
              </button>
            ))}
          </div>

          {/* Open CTA */}
          <button
            type="button"
            disabled={spinning || !isOpen || (Boolean(user) && !canAfford)}
            onClick={handleOpen}
            className="btn-arctic min-w-[240px] rounded-xl px-7 py-3.5 text-sm font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer tabular-nums"
          >
            {spinning ? (
              <>
                <Sparkles className="w-4 h-4 animate-spin" />
                {dict.cases.spinning}
              </>
            ) : !isOpen ? (
              <>
                <Lock className="w-4 h-4" />
                {dict.cases.closed}
              </>
            ) : !user ? (
              dict.cases.signInToOpen
            ) : !canAfford ? (
              dict.cases.insufficientFunds
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {dict.cases.openFor}
                <CoinIcon className="w-4 h-4 ml-0.5" />
                {formatCoins(totalCost)} {dict.currency}
              </>
            )}
          </button>

          {/* Fast mode toggle */}
          <button
            type="button"
            disabled={spinning}
            onClick={() => setFastMode((f) => !f)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition cursor-pointer disabled:opacity-50",
              fastMode
                ? "bg-amber-400/20 border-amber-400/45 text-amber-200"
                : "bg-slate-950/75 border-white/12 text-slate-400 hover:text-white"
            )}
          >
            <Zap className="w-3.5 h-3.5" />
            {dict.cases.fastMode}
          </button>
        </div>
      </section>

      {/* Case Contents Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
            {dict.cases.contains}{" "}
            <span className="text-slate-400 text-base font-medium">
              ({caseData.items.length})
            </span>
          </h2>
          <span className="text-xs text-slate-400 inline-flex items-center gap-1">
            <Move className="w-3.5 h-3.5 text-sky-300" />
            {dict.cases.dragToRotate}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4">
          {caseData.items.map((entry) => {
            const rs = getRarityStyle(entry.skin.rarity);
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() =>
                  setInspectItem({ skin: entry.skin, chance: entry.chance })
                }
                className="group relative flex flex-col items-center rounded-2xl border p-4 text-center transition-all duration-300 hover:-translate-y-1 cursor-pointer overflow-hidden"
                style={{
                  background: rs.gradient,
                  borderColor: rs.border,
                }}
              >
                <div
                  className="absolute inset-x-0 bottom-0 h-1"
                  style={{ background: rs.color, boxShadow: `0 0 12px ${rs.color}` }}
                />
                <div className="w-full flex items-center justify-between text-[10px] font-bold">
                  <span
                    className="uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{ background: rs.badgeBg, color: rs.color }}
                  >
                    {rs.label[locale]}
                  </span>
                  <span className="text-slate-300 tabular-nums">
                    {entry.chance.toFixed(1)}%
                  </span>
                </div>

                <div className="my-2 transition-transform duration-300 group-hover:scale-105">
                  <MinecraftSkin3D
                    slug={entry.skin.slug}
                    scale={0.86}
                    spin="sway"
                    animate={false}
                    glowColor={rs.color}
                  />
                </div>

                <p className="font-display text-sm font-bold text-white truncate w-full">
                  {getLocalizedField(entry.skin, locale)}
                </p>
                <p className="text-xs font-bold text-sky-200 flex items-center justify-center gap-1 mt-0.5 tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {formatCoins(entry.skin.price)} {dict.currency}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Winning Reveal Overlay */}
      {revealedWins && revealedWins.length > 0 && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-lg overflow-y-auto">
          <div className="frost-panel relative w-full max-w-3xl rounded-3xl p-6 sm:p-8 text-center animate-pop-reveal border-sky-300/35">
            <div className="flex items-center justify-center gap-2 mb-1">
              <span className="font-display text-xs font-extrabold uppercase tracking-[0.25em] text-sky-300">
                {dict.cases.wonTitle}
              </span>
              {lastXp > 0 && (
                <span className="rounded-full bg-indigo-500/25 border border-indigo-400/40 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                  {dict.cases.xpEarned.replace("{xp}", String(lastXp))}
                </span>
              )}
            </div>

            <div
              className={cn(
                "grid gap-5 my-5",
                revealedWins.length === 1
                  ? "grid-cols-1 max-w-xs mx-auto"
                  : revealedWins.length === 2
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "grid-cols-1 sm:grid-cols-3"
              )}
            >
              {revealedWins.map((win) => {
                const rs = getRarityStyle(win.skin.rarity);
                return (
                  <div
                    key={win.inventoryId}
                    className="relative flex flex-col items-center rounded-2xl border p-4 overflow-hidden"
                    style={{
                      background: rs.gradient,
                      borderColor: rs.border,
                      boxShadow: rs.glow,
                    }}
                  >
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider border"
                      style={{
                        background: rs.badgeBg,
                        borderColor: rs.border,
                        color: rs.color,
                      }}
                    >
                      {rs.label[locale]}
                    </span>
                    <div className="my-2">
                      <MinecraftSkin3D
                        slug={win.skin.slug}
                        scale={revealedWins.length === 1 ? 1.45 : 1.05}
                        interactive
                        spin="turntable"
                        animate
                        showPedestal
                        glowColor={rs.color}
                      />
                    </div>
                    <h3 className="font-display text-lg font-extrabold text-white">
                      {getLocalizedField(win.skin, locale)}
                    </h3>
                    <p className="text-sm font-bold text-sky-200 flex items-center gap-1 mt-0.5 tabular-nums">
                      <CoinIcon className="w-4 h-4" />
                      {formatCoins(win.skin.price)} {dict.currency}
                    </p>
                    {revealedWins.length > 1 && (
                      <button
                        type="button"
                        disabled={sellingBusy}
                        onClick={() => handleSellWins([win.inventoryId])}
                        className="mt-3 w-full rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 py-1.5 text-[11px] font-bold text-amber-200 transition cursor-pointer"
                      >
                        {dict.cases.sellFor} {formatCoins(win.skin.price)}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
              <button
                type="button"
                onClick={() => {
                  setRevealedWins(null);
                  notify(dict.cases.keptToast, "info");
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 px-5 py-3 text-xs font-extrabold text-emerald-200 transition cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {dict.cases.keep}
              </button>

              <button
                type="button"
                disabled={sellingBusy}
                onClick={() =>
                  handleSellWins(revealedWins.map((w) => w.inventoryId))
                }
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 px-5 py-3 text-xs font-extrabold text-amber-200 transition cursor-pointer tabular-nums"
              >
                <CoinIcon className="w-4 h-4" />
                {revealedWins.length > 1
                  ? `${dict.cases.sellAll} (+${formatCoins(totalRevealValue)})`
                  : `${dict.cases.sellFor} ${formatCoins(totalRevealValue)}`}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRevealedWins(null);
                  handleOpen();
                }}
                className="btn-arctic inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-extrabold text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {dict.cases.openAgain}
              </button>
            </div>
          </div>
        </div>
      )}

      <SkinInspectModal
        skin={inspectItem?.skin ?? null}
        chance={inspectItem?.chance}
        onClose={() => setInspectItem(null)}
      />
    </div>
  );
}
