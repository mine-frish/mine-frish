"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { InventoryItemDTO, SkinDTO } from "@/lib/types";
import type { SkinRarity } from "@/db/schema";
import { useApp } from "@/components/AppProvider";
import { MinecraftAvatar, MinecraftSkin3D } from "@/components/MinecraftSkin3D";
import { CoinIcon } from "@/components/CoinIcon";
import {
  cn,
  formatCoins,
  getLocalizedField,
  getRarityStyle,
} from "@/lib/utils";
import { playTick, playUpgradeLose, playUpgradeWin } from "@/lib/sound";
import {
  ArrowLeftRight,
  Check,
  Lock,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";

const RARITIES: Array<"all" | SkinRarity> = [
  "all",
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
  "mythic",
];

interface UpgradeOutcome {
  won: boolean;
  roll: number;
  chance: number;
  multiplier: number;
  xpEarned: number;
  targetSkin: SkinDTO;
}

export default function UpgraderPage() {
  const {
    user,
    setUser,
    locale,
    dict,
    openAuthModal,
    notify,
    triggerDropsRefresh,
  } = useApp();

  const [inventory, setInventory] = useState<InventoryItemDTO[]>([]);
  const [allSkins, setAllSkins] = useState<SkinDTO[]>([]);
  const [selectedSourceIds, setSelectedSourceIds] = useState<number[]>([]);
  const [targetSkinId, setTargetSkinId] = useState<number | null>(null);
  const [coinBoost, setCoinBoost] = useState<number>(0);
  const [direction, setDirection] = useState<"under" | "over">("under");
  const [search, setSearch] = useState("");
  const [rarityFilter, setRarityFilter] = useState<"all" | SkinRarity>("all");
  const [rolling, setRolling] = useState(false);
  const [pointerDeg, setPointerDeg] = useState(0);
  const [outcome, setOutcome] = useState<UpgradeOutcome | null>(null);
  const [loading, setLoading] = useState(true);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const loadData = useCallback(async () => {
    try {
      const skinRes = await fetch("/api/skins", { cache: "no-store" });
      if (skinRes.ok) {
        const sd = await skinRes.json();
        setAllSkins(sd.skins ?? []);
      }
      if (user) {
        const invRes = await fetch("/api/inventory", { cache: "no-store" });
        if (invRes.ok) {
          const idata = await invRes.json();
          setInventory(idata.items ?? []);
        }
      } else {
        setInventory([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
    return () => clearTimers();
  }, [loadData]);

  const unlockedInv = useMemo(
    () => inventory.filter((i) => i.lockedInTradeId === null),
    [inventory]
  );

  const selectedSources = useMemo(
    () => unlockedInv.filter((i) => selectedSourceIds.includes(i.id)),
    [unlockedInv, selectedSourceIds]
  );

  const sourceSkinValue = useMemo(
    () => selectedSources.reduce((s, i) => s + i.skin.price, 0),
    [selectedSources]
  );

  const safeBoost = Math.max(0, Math.min(user?.balance ?? 0, Math.floor(coinBoost || 0)));
  const offerValue = sourceSkinValue + safeBoost;

  const targetSkin = useMemo(
    () => allSkins.find((s) => s.id === targetSkinId) ?? null,
    [allSkins, targetSkinId]
  );

  const rawChance =
    offerValue > 0 && targetSkin && targetSkin.price > offerValue
      ? Math.round((offerValue / targetSkin.price) * 95 * 100) / 100
      : 0;
  const chanceValid = rawChance >= 1 && rawChance <= 85;
  const multiplier =
    offerValue > 0 && targetSkin && targetSkin.price > offerValue
      ? Math.round((targetSkin.price / offerValue) * 100) / 100
      : 0;

  const filteredTargets = useMemo(() => {
    return allSkins.filter((s) => {
      if (rarityFilter !== "all" && s.rarity !== rarityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          s.name.toLowerCase().includes(q) ||
          s.nameRu.toLowerCase().includes(q) ||
          s.nameUk.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (offerValue > 0 && s.price <= offerValue) return false;
      return true;
    });
  }, [allSkins, rarityFilter, search, offerValue]);

  const toggleSource = (id: number) => {
    if (rolling) return;
    setOutcome(null);
    setSelectedSourceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev.slice(-11), id]
    );
  };

  const applyQuickMultiplier = (mult: number) => {
    if (rolling) return;
    const base = offerValue > 0 ? offerValue : 300;
    const desired = base * mult;
    let best: SkinDTO | null = null;
    let bestDiff = Infinity;
    for (const s of allSkins) {
      if (s.price <= base) continue;
      const ch = (base / s.price) * 95;
      if (ch < 1 || ch > 85) continue;
      const diff = Math.abs(s.price - desired);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = s;
      }
    }
    if (best) setTargetSkinId(best.id);
  };

  const handleUpgrade = async () => {
    if (rolling) return;
    if (!user) {
      openAuthModal("register");
      return;
    }
    if (!targetSkin || !chanceValid) {
      notify(dict.upgrader.minChance, "error");
      return;
    }

    clearTimers();
    setOutcome(null);
    setRolling(true);

    try {
      const res = await fetch("/api/upgrader/roll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceInventoryIds: selectedSourceIds,
          coinBoost: safeBoost,
          targetSkinId: targetSkin.id,
          direction,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        setRolling(false);
        return;
      }

      // roll is 0..100 mapped clockwise from 12 o'clock (0..360 deg)
      const targetAngle = (data.roll / 100) * 360;
      const currentMod = ((pointerDeg % 360) + 360) % 360;
      const delta = (targetAngle - currentMod + 360) % 360;
      const nextDeg = pointerDeg + 360 * 5 + delta;
      setPointerDeg(nextDeg);

      // Tick sound schedule
      const duration = 4200;
      const start = performance.now();
      const loop = () => {
        const elapsed = performance.now() - start;
        if (elapsed >= duration - 120) return;
        const p = elapsed / duration;
        playTick(500 + (1 - p) * 340);
        const wait = 38 + Math.pow(p, 2.5) * 290;
        timersRef.current.push(window.setTimeout(loop, wait));
      };
      timersRef.current.push(window.setTimeout(loop, 70));

      timersRef.current.push(
        window.setTimeout(() => {
          setRolling(false);
          setUser(data.user);
          setSelectedSourceIds([]);
          setCoinBoost(0);
          setOutcome({
            won: data.won,
            roll: data.roll,
            chance: data.chance,
            multiplier: data.multiplier,
            xpEarned: data.xpEarned,
            targetSkin: data.targetSkin,
          });
          loadData();
          if (data.won) {
            playUpgradeWin();
            triggerDropsRefresh();
          } else {
            playUpgradeLose();
          }
        }, duration + 160)
      );
    } catch {
      notify(dict.common.error, "error");
      setRolling(false);
    }
  };

  // SVG gauge geometry
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const clampedArc = Math.min(85, Math.max(0, chanceValid ? rawChance : 0));
  const dashLength = (clampedArc / 100) * circumference;

  const leadSource = selectedSources[selectedSources.length - 1]?.skin ?? null;
  const sourceRs = leadSource ? getRarityStyle(leadSource.rarity) : null;
  const targetRs = targetSkin ? getRarityStyle(targetSkin.rarity) : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 lg:px-6 py-6 space-y-8">
      {/* Page Header */}
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/15 border border-sky-300/35 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sky-200 mb-2">
          <TrendingUp className="w-3.5 h-3.5" />
          MINE FRISH
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
          {dict.upgrader.title}
        </h1>
        <p className="text-sm text-slate-400 mt-1">{dict.upgrader.subtitle}</p>
      </div>

      {/* Main area: Left Pedestal — Center Gauge — Right Pedestal */}
      <section className="frost-panel rounded-3xl p-5 sm:p-8 relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
          {/* LEFT: Source Offer Pedestal */}
          <div
            className="lg:col-span-4 rounded-2xl border p-5 flex flex-col items-center justify-between min-h-[290px] relative overflow-hidden"
            style={{
              background: sourceRs
                ? sourceRs.gradient
                : "linear-gradient(180deg, rgba(15,23,42,0.5), rgba(14,23,41,0.9))",
              borderColor: sourceRs ? sourceRs.border : "rgba(148,210,255,0.16)",
            }}
          >
            <div className="w-full flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-slate-300">
                {dict.upgrader.yourSkins}
              </span>
              {selectedSources.length > 0 && (
                <button
                  type="button"
                  disabled={rolling}
                  onClick={() => {
                    setSelectedSourceIds([]);
                    setCoinBoost(0);
                  }}
                  className="text-[11px] text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  {dict.upgrader.clearOffer}
                </button>
              )}
            </div>

            {leadSource ? (
              <div className="flex flex-col items-center my-1">
                <MinecraftSkin3D
                  key={leadSource.slug}
                  slug={leadSource.slug}
                  scale={1.08}
                  spin="sway"
                  animate={!rolling}
                  showPedestal
                  glowColor={sourceRs?.color}
                />
                <p className="font-display text-base font-bold text-white -mt-1">
                  {getLocalizedField(leadSource, locale)}
                  {selectedSources.length > 1 && (
                    <span className="ml-1.5 text-xs text-sky-300">
                      +{selectedSources.length - 1}
                    </span>
                  )}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-10 px-4">
                <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-sky-300/30 flex items-center justify-center mb-3 text-sky-300/50">
                  <Sparkles className="w-7 h-7" />
                </div>
                <p className="text-xs text-slate-400 max-w-[200px]">
                  {dict.upgrader.selectSource}
                </p>
              </div>
            )}

            <div className="w-full space-y-2">
              {/* Optional Coin Boost */}
              {user && (
                <div className="flex items-center gap-2 rounded-xl bg-slate-950/75 border border-white/10 px-3 py-1.5">
                  <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                    {dict.upgrader.balanceBoost}:
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={user.balance}
                    step={50}
                    disabled={rolling}
                    value={coinBoost || ""}
                    onChange={(e) =>
                      setCoinBoost(Math.max(0, Math.min(user.balance, Number(e.target.value) || 0)))
                    }
                    placeholder="0"
                    className="w-full bg-transparent text-right text-xs font-bold text-sky-200 focus:outline-none tabular-nums"
                  />
                  <CoinIcon className="w-3.5 h-3.5" />
                </div>
              )}
              <div className="flex items-center justify-between rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2 text-xs">
                <span className="text-slate-400 font-semibold">
                  {dict.upgrader.offerValue}
                </span>
                <span className="font-display font-extrabold text-white flex items-center gap-1 tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {formatCoins(offerValue)} {dict.currency}
                </span>
              </div>
            </div>
          </div>

          {/* CENTER: Circular Roulette Gauge */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center gap-4">
            <div className="relative w-[256px] h-[256px] flex items-center justify-center">
              {/* Ambient glow */}
              <div
                className="pointer-events-none absolute inset-4 rounded-full blur-2xl opacity-35 transition-colors duration-500"
                style={{
                  background: outcome
                    ? outcome.won
                      ? "#34D399"
                      : "#FB7185"
                    : chanceValid
                    ? "#38BDF8"
                    : "#334155",
                }}
              />

              <svg viewBox="0 0 240 240" className="w-full h-full relative z-10">
                {/* Outer decorative ticks ring */}
                <circle
                  cx="120"
                  cy="120"
                  r="116"
                  fill="rgba(8,14,26,0.85)"
                  stroke="rgba(148,210,255,0.16)"
                  strokeWidth="1.5"
                  strokeDasharray="3 5"
                />
                {/* Track background */}
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="rgba(51,65,85,0.55)"
                  strokeWidth="16"
                />
                {/* Active Win Probability Arc */}
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="url(#upg_arc_grad)"
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={`${dashLength} ${circumference}`}
                  transform={
                    direction === "under"
                      ? "rotate(-90 120 120)"
                      : "translate(240, 0) scale(-1, 1) rotate(-90 120 120)"
                  }
                  className="transition-all duration-300"
                  style={{ filter: "drop-shadow(0 0 10px rgba(56,189,248,0.7))" }}
                />
                {/* Inner glass core */}
                <circle
                  cx="120"
                  cy="120"
                  r="82"
                  fill="rgba(11,19,34,0.95)"
                  stroke="rgba(125,211,252,0.22)"
                  strokeWidth="1.5"
                />
                <defs>
                  <linearGradient id="upg_arc_grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#34D399" />
                    <stop offset="50%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#A78BFA" />
                  </linearGradient>
                </defs>
              </svg>

              {/* Rotating Needle */}
              <div
                className="pointer-events-none absolute inset-0 z-20 will-change-transform"
                style={{
                  transform: `rotate(${pointerDeg}deg)`,
                  transition: rolling
                    ? "transform 4200ms cubic-bezier(0.12, 0.88, 0.16, 1)"
                    : "transform 400ms ease-out",
                }}
              >
                <div className="absolute left-1/2 -translate-x-1/2 top-[2px] flex flex-col items-center">
                  <div className="w-0 h-0 border-l-[9px] border-r-[9px] border-t-[16px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-[0_0_10px_#fbbf24]" />
                  <div className="w-1 h-4 rounded-full bg-white shadow-[0_0_8px_#fff]" />
                </div>
              </div>

              {/* Center Readout */}
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                  {dict.upgrader.chance}
                </span>
                <span
                  className={cn(
                    "font-display text-4xl font-extrabold tabular-nums leading-none mt-1",
                    chanceValid ? "text-white" : "text-slate-500"
                  )}
                >
                  {chanceValid ? `${rawChance.toFixed(1)}%` : "0.0%"}
                </span>
                <span className="mt-1.5 rounded-full bg-sky-400/15 border border-sky-300/30 px-2.5 py-0.5 text-xs font-extrabold text-sky-200 tabular-nums">
                  {multiplier > 0 ? `x${multiplier.toFixed(2)}` : "x1.00"}
                </span>
              </div>
            </div>

            {/* Direction Toggle & Quick Multipliers */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={rolling}
                onClick={() =>
                  setDirection((d) => (d === "under" ? "over" : "under"))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 border border-white/15 hover:border-sky-300/40 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 transition cursor-pointer"
              >
                <ArrowLeftRight className="w-3 h-3 text-sky-300" />
                {direction === "under"
                  ? dict.upgrader.rollUnder
                  : dict.upgrader.rollOver}
              </button>
              {[1.5, 2, 3, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={rolling}
                  onClick={() => applyQuickMultiplier(m)}
                  className="rounded-lg bg-slate-900/80 border border-white/10 hover:border-sky-300/40 hover:text-sky-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 transition cursor-pointer tabular-nums"
                >
                  x{m}
                </button>
              ))}
            </div>

            {/* Primary Upgrade Button */}
            <button
              type="button"
              disabled={rolling || (Boolean(user) && (!targetSkin || !chanceValid))}
              onClick={handleUpgrade}
              className="btn-arctic w-full max-w-[260px] rounded-xl py-3.5 text-sm font-extrabold text-white tracking-wide flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className={cn("w-4 h-4", rolling && "animate-spin")} />
              {rolling
                ? dict.upgrader.upgrading
                : !user
                ? dict.nav.signIn
                : dict.upgrader.upgradeBtn}
            </button>
            {offerValue > 0 && targetSkin && !chanceValid && (
              <p className="text-[11px] text-rose-300 text-center">
                {dict.upgrader.minChance}
              </p>
            )}
          </div>

          {/* RIGHT: Target Skin Pedestal */}
          <div
            className="lg:col-span-4 rounded-2xl border p-5 flex flex-col items-center justify-between min-h-[290px] relative overflow-hidden"
            style={{
              background: targetRs
                ? targetRs.gradient
                : "linear-gradient(180deg, rgba(15,23,42,0.5), rgba(14,23,41,0.9))",
              borderColor: targetRs ? targetRs.border : "rgba(148,210,255,0.16)",
            }}
          >
            <div className="w-full flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-slate-300">
                {dict.upgrader.targetSkins}
              </span>
              {targetRs && (
                <span
                  className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full"
                  style={{ background: targetRs.badgeBg, color: targetRs.color }}
                >
                  {targetRs.label[locale]}
                </span>
              )}
            </div>

            {targetSkin ? (
              <div className="flex flex-col items-center my-1">
                <MinecraftSkin3D
                  key={targetSkin.slug}
                  slug={targetSkin.slug}
                  scale={1.08}
                  interactive
                  spin="turntable"
                  animate={!rolling}
                  showPedestal
                  glowColor={targetRs?.color}
                />
                <p className="font-display text-base font-bold text-white -mt-1">
                  {getLocalizedField(targetSkin, locale)}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-10 px-4">
                <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-indigo-300/30 flex items-center justify-center mb-3 text-indigo-300/50">
                  <TrendingUp className="w-7 h-7" />
                </div>
                <p className="text-xs text-slate-400 max-w-[200px]">
                  {dict.upgrader.selectTarget}
                </p>
              </div>
            )}

            <div className="w-full flex items-center justify-between rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2 text-xs">
              <span className="text-slate-400 font-semibold">
                {dict.upgrader.targetValue}
              </span>
              <span className="font-display font-extrabold text-amber-300 flex items-center gap-1 tabular-nums">
                <CoinIcon className="w-3.5 h-3.5" />
                {formatCoins(targetSkin?.price ?? 0)} {dict.currency}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Selector Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Your Inventory */}
        <section className="frost-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">
              {dict.upgrader.yourSkins}{" "}
              <span className="text-sm text-slate-400 font-medium">
                ({unlockedInv.length})
              </span>
            </h2>
          </div>

          {!user ? (
            <div className="rounded-xl bg-slate-950/60 border border-white/10 p-10 text-center space-y-3">
              <p className="text-sm text-slate-300">{dict.upgrader.signInPrompt}</p>
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="btn-arctic rounded-xl px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                {dict.nav.signIn}
              </button>
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-28 rounded-xl bg-slate-900/70 animate-pulse" />
              ))}
            </div>
          ) : unlockedInv.length === 0 ? (
            <div className="rounded-xl bg-slate-950/60 border border-white/10 p-10 text-center space-y-3">
              <p className="text-sm text-slate-400">{dict.upgrader.emptyInventory}</p>
              <Link
                href="/"
                className="btn-arctic inline-flex rounded-xl px-5 py-2.5 text-xs font-bold text-white"
              >
                {dict.upgrader.goCases}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {inventory.map((item) => {
                const rs = getRarityStyle(item.skin.rarity);
                const locked = item.lockedInTradeId !== null;
                const selected = selectedSourceIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={locked || rolling}
                    onClick={() => toggleSource(item.id)}
                    className={cn(
                      "relative flex flex-col items-center rounded-xl border p-3 text-center transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed",
                      selected && "ring-2 ring-sky-300 scale-[0.98]"
                    )}
                    style={{
                      background: rs.gradient,
                      borderColor: selected ? "#38BDF8" : rs.border,
                    }}
                  >
                    {selected && (
                      <span className="absolute right-2 top-2 w-4 h-4 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    {locked && (
                      <span className="absolute right-2 top-2 text-amber-300">
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <MinecraftAvatar slug={item.skin.slug} size={46} isometric />
                    <p className="text-[11px] font-bold text-white truncate w-full mt-1">
                      {getLocalizedField(item.skin, locale)}
                    </p>
                    <p className="text-[11px] font-bold text-sky-200 tabular-nums">
                      {formatCoins(item.skin.price)} FC
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Target Skins Catalog */}
        <section className="frost-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-white">
              {dict.upgrader.targetSkins}{" "}
              <span className="text-sm text-slate-400 font-medium">
                ({filteredTargets.length})
              </span>
            </h2>
            <div className="relative flex-1 min-w-[160px] max-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={dict.upgrader.searchPlaceholder}
                className="w-full rounded-lg bg-slate-950/75 border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {RARITIES.map((r) => {
              const active = rarityFilter === r;
              const rs = r === "all" ? null : getRarityStyle(r);
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRarityFilter(r)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border transition cursor-pointer",
                    active
                      ? "bg-sky-400/20 border-sky-300/50 text-white"
                      : "bg-slate-900/70 border-white/10 text-slate-400 hover:text-white"
                  )}
                  style={
                    active && rs
                      ? { background: rs.badgeBg, borderColor: rs.border, color: rs.color }
                      : undefined
                  }
                >
                  {r === "all" ? dict.upgrader.allRarities : rs!.label[locale]}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[370px] overflow-y-auto pr-1">
            {filteredTargets.map((sk) => {
              const rs = getRarityStyle(sk.rarity);
              const selected = targetSkinId === sk.id;
              const previewChance =
                offerValue > 0 && sk.price > offerValue
                  ? Math.round((offerValue / sk.price) * 95 * 10) / 10
                  : null;
              return (
                <button
                  key={sk.id}
                  type="button"
                  disabled={rolling}
                  onClick={() => {
                    setOutcome(null);
                    setTargetSkinId(sk.id);
                  }}
                  className={cn(
                    "relative flex flex-col items-center rounded-xl border p-3 text-center transition cursor-pointer",
                    selected && "ring-2 ring-amber-400 scale-[0.98]"
                  )}
                  style={{
                    background: rs.gradient,
                    borderColor: selected ? "#FBBF24" : rs.border,
                  }}
                >
                  {previewChance !== null && previewChance >= 1 && previewChance <= 85 && (
                    <span className="absolute right-1.5 top-1.5 rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 tabular-nums">
                      {previewChance}%
                    </span>
                  )}
                  <MinecraftAvatar slug={sk.slug} size={46} isometric />
                  <p className="text-[11px] font-bold text-white truncate w-full mt-1">
                    {getLocalizedField(sk, locale)}
                  </p>
                  <p className="text-[11px] font-bold text-amber-200 tabular-nums">
                    {formatCoins(sk.price)} FC
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Win / Lose Result Modal */}
      {outcome && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
          onClick={() => setOutcome(null)}
        >
          <div
            className={cn(
              "frost-panel relative w-full max-w-sm rounded-3xl p-6 text-center",
              outcome.won ? "animate-pop-reveal border-emerald-400/55" : "animate-shake-lose border-rose-400/55"
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              className={cn(
                "font-display text-2xl font-extrabold",
                outcome.won ? "text-emerald-300" : "text-rose-300"
              )}
            >
              {outcome.won ? dict.upgrader.winTitle : dict.upgrader.loseTitle}
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              {outcome.won ? dict.upgrader.winDesc : dict.upgrader.loseDesc}
            </p>
            <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
              Roll: {outcome.roll.toFixed(2)} · {outcome.chance.toFixed(2)}% · +{outcome.xpEarned} XP
            </p>

            {outcome.won && (
              <div className="my-4 flex flex-col items-center">
                <MinecraftSkin3D
                  slug={outcome.targetSkin.slug}
                  scale={1.35}
                  interactive
                  spin="turntable"
                  animate
                  showPedestal
                  glowColor={getRarityStyle(outcome.targetSkin.rarity).color}
                />
                <p className="font-display text-lg font-extrabold text-white">
                  {getLocalizedField(outcome.targetSkin, locale)}
                </p>
                <p className="text-sm font-bold text-amber-300 flex items-center gap-1 tabular-nums">
                  <CoinIcon className="w-4 h-4" />
                  {formatCoins(outcome.targetSkin.price)} FC
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setOutcome(null)}
              className="btn-arctic w-full mt-4 rounded-xl py-3 text-xs font-extrabold text-white cursor-pointer"
            >
              {dict.upgrader.claimResult}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
