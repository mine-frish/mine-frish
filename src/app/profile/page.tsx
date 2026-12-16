"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { InventoryItemDTO, SkinDTO } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { MinecraftSkin3D } from "@/components/MinecraftSkin3D";
import { SkinInspectModal } from "@/components/SkinInspectModal";
import { RoleBadge } from "@/components/RoleBadge";
import { CoinIcon } from "@/components/CoinIcon";
import {
  cn,
  formatCoins,
  formatCountdown,
  getLocalizedField,
  getRarityStyle,
  getTierFromXp,
} from "@/lib/utils";
import { playCoin } from "@/lib/sound";
import {
  ArrowLeftRight,
  Check,
  Gift,
  Lock,
  Package,
  Snowflake,
  Ticket,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";

const DAILY_COOLDOWN_MS = 20 * 60 * 60 * 1000;

export default function ProfilePage() {
  const { user, setUser, authLoading, locale, dict, openAuthModal, notify } =
    useApp();

  const [inventory, setInventory] = useState<InventoryItemDTO[]>([]);
  const [loadingInv, setLoadingInv] = useState(true);
  const [sort, setSort] = useState<"newest" | "price_desc" | "price_asc">("newest");
  const [promoCode, setPromoCode] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [dailyBusy, setDailyBusy] = useState(false);
  const [sellBusyId, setSellBusyId] = useState<number | "all" | null>(null);
  const [inspectSkin, setInspectSkin] = useState<SkinDTO | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadInventory = useCallback(async () => {
    if (!user) {
      setInventory([]);
      setLoadingInv(false);
      return;
    }
    try {
      const res = await fetch("/api/inventory", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setInventory(data.items ?? []);
      }
    } finally {
      setLoadingInv(false);
    }
  }, [user]);

  useEffect(() => {
    const init = window.setTimeout(() => {
      void loadInventory();
    }, 0);
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(t);
    };
  }, [loadInventory]);

  const sortedInv = useMemo(() => {
    const arr = [...inventory];
    if (sort === "price_desc") arr.sort((a, b) => b.skin.price - a.skin.price);
    else if (sort === "price_asc") arr.sort((a, b) => a.skin.price - b.skin.price);
    return arr;
  }, [inventory, sort]);

  const unlockedInv = useMemo(
    () => inventory.filter((i) => i.lockedInTradeId === null),
    [inventory]
  );

  const vaultValue = useMemo(
    () => inventory.reduce((s, i) => s + i.skin.price, 0),
    [inventory]
  );

  const handleSell = async (ids: number[], marker: number | "all") => {
    if (ids.length === 0 || sellBusyId !== null) return;
    setSellBusyId(marker);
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
      loadInventory();
    } finally {
      setSellBusyId(null);
    }
  };

  const handleEquipAvatar = async (slug: string) => {
    try {
      const res = await fetch("/api/user/avatar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skinSlug: slug }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      notify(dict.profile.equipped, "success");
    } catch {
      notify(dict.common.error, "error");
    }
  };

  const handleRedeemPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim() || promoBusy) return;
    setPromoBusy(true);
    try {
      const res = await fetch("/api/promo/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      setPromoCode("");
      playCoin();
      if (data.kind === "owner") {
        notify(dict.profile.ownerUnlocked, "owner");
      } else {
        notify(
          dict.profile.promoSuccess.replace("{amount}", String(data.bonusCoins)),
          "success"
        );
      }
    } finally {
      setPromoBusy(false);
    }
  };

  const handleDaily = async () => {
    setDailyBusy(true);
    try {
      const res = await fetch("/api/user/daily", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      playCoin();
      notify("+500 FC · +150 XP!", "success");
    } finally {
      setDailyBusy(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-64 rounded-3xl frost-panel animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
        <div className="frost-panel rounded-3xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-white">
            {dict.profile.title}
          </h1>
          <p className="text-sm text-slate-400">{dict.profile.signInPrompt}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="rounded-xl border border-white/15 px-5 py-2.5 text-xs font-bold text-white hover:bg-white/10 transition cursor-pointer"
            >
              {dict.nav.signIn}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal("register")}
              className="btn-arctic rounded-xl px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {dict.nav.register}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tierInfo = getTierFromXp(user.xp);
  const nextDailyIso = user.lastDailyClaimAt
    ? new Date(new Date(user.lastDailyClaimAt).getTime() + DAILY_COOLDOWN_MS).toISOString()
    : null;
  const dailyCountdown = nextDailyIso ? formatCountdown(nextDailyIso, nowMs) : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 lg:px-6 py-6 space-y-8">
      {/* Top Profile Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 frost-panel rounded-3xl p-6 flex flex-col sm:flex-row items-center gap-6">
          <div className="rounded-2xl bg-slate-950/70 border border-sky-300/20 px-5 py-2 shrink-0">
            <MinecraftSkin3D
              slug={user.avatarSkinSlug}
              scale={1.15}
              interactive
              spin="sway"
              animate
              showPedestal
            />
          </div>

          <div className="flex-1 w-full space-y-4 text-center sm:text-left">
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <h1 className="font-display text-3xl font-extrabold text-white">
                  {user.username}
                </h1>
                <RoleBadge role={user.role} />
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {dict.battlepass.tier} {tierInfo.tier} · {formatCoins(user.xp)} XP ·{" "}
                {dict.currencyFull}:{" "}
                <span className="text-sky-200 font-bold tabular-nums">
                  {formatCoins(user.balance)} FC
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatTile
                icon={Package}
                label={dict.profile.statsOpened}
                value={formatCoins(user.casesOpenedCount)}
              />
              <StatTile
                icon={TrendingUp}
                label={dict.profile.statsUpgrades}
                value={formatCoins(user.upgradesWonCount)}
              />
              <StatTile
                icon={ArrowLeftRight}
                label={dict.profile.statsTrades}
                value={formatCoins(user.tradesCompletedCount)}
              />
              <StatTile
                icon={Wallet}
                label={dict.profile.statsInvValue}
                value={`${formatCoins(vaultValue)}`}
                accent
              />
            </div>
          </div>
        </div>

        {/* Right: Promo Code & Daily Bonus */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <form
            onSubmit={handleRedeemPromo}
            className="frost-panel rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Ticket className="w-4 h-4 text-amber-400" />
              <h2 className="font-display text-sm font-bold text-white">
                {dict.profile.promoTitle}
              </h2>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder={dict.profile.promoPlaceholder}
                className="flex-1 rounded-xl bg-slate-950/75 border border-sky-300/20 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                disabled={promoBusy || !promoCode.trim()}
                className="rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-45 px-4 py-2 text-xs font-extrabold text-slate-950 transition cursor-pointer whitespace-nowrap"
              >
                {promoBusy ? "..." : dict.profile.promoBtn}
              </button>
            </div>
          </form>

          <div className="frost-panel rounded-2xl p-5 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-emerald-400" />
              <h2 className="font-display text-sm font-bold text-white">
                {dict.profile.dailyTitle}
              </h2>
            </div>
            <button
              type="button"
              disabled={dailyBusy || Boolean(dailyCountdown)}
              onClick={handleDaily}
              className="btn-arctic w-full rounded-xl py-2.5 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
            >
              <Snowflake className="w-3.5 h-3.5" />
              {dailyCountdown
                ? `${dict.profile.dailyClaimed} ${dailyCountdown}`
                : dict.profile.dailyReady}
            </button>
          </div>
        </div>
      </section>

      {/* Inventory Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold text-white">
            {dict.profile.inventory}{" "}
            <span className="text-base text-slate-400 font-medium">
              ({inventory.length})
            </span>
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl bg-slate-900/80 border border-white/10 p-1 text-[11px] font-bold">
              {(
                [
                  ["newest", dict.profile.sortNewest],
                  ["price_desc", dict.profile.sortPriceDesc],
                  ["price_asc", dict.profile.sortPriceAsc],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSort(key)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg transition cursor-pointer",
                    sort === key
                      ? "bg-sky-400/20 text-white"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {unlockedInv.length > 0 && (
              <button
                type="button"
                disabled={sellBusyId !== null}
                onClick={() =>
                  handleSell(
                    unlockedInv.map((i) => i.id),
                    "all"
                  )
                }
                className="rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 px-4 py-2 text-xs font-extrabold text-amber-200 transition cursor-pointer tabular-nums"
              >
                {dict.profile.sellAll} (+
                {formatCoins(unlockedInv.reduce((s, i) => s + i.skin.price, 0))} FC)
              </button>
            )}
          </div>
        </div>

        {loadingInv ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-56 rounded-2xl frost-card animate-pulse" />
            ))}
          </div>
        ) : sortedInv.length === 0 ? (
          <div className="frost-panel rounded-3xl p-12 text-center space-y-4">
            <p className="text-sm text-slate-400">{dict.profile.emptyInv}</p>
            <Link
              href="/"
              className="btn-arctic inline-flex rounded-xl px-6 py-3 text-xs font-extrabold text-white"
            >
              {dict.hero.ctaCases}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {sortedInv.map((item) => {
              const rs = getRarityStyle(item.skin.rarity);
              const locked = item.lockedInTradeId !== null;
              const isEquipped = user.avatarSkinSlug === item.skin.slug;
              return (
                <div
                  key={item.id}
                  className="relative flex flex-col items-center rounded-2xl border p-3.5 text-center overflow-hidden"
                  style={{
                    background: rs.gradient,
                    borderColor: rs.border,
                  }}
                >
                  <div className="w-full flex items-center justify-between text-[9px] font-extrabold">
                    <span
                      className="uppercase px-1.5 py-0.5 rounded"
                      style={{ background: rs.badgeBg, color: rs.color }}
                    >
                      {rs.label[locale]}
                    </span>
                    {locked && (
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Lock className="w-2.5 h-2.5" />
                        {dict.profile.inTrade}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectSkin(item.skin)}
                    className="my-1 cursor-pointer"
                  >
                    <MinecraftSkin3D
                      slug={item.skin.slug}
                      scale={0.78}
                      spin="none"
                      animate={false}
                      initialYaw={-24}
                    />
                  </button>

                  <p className="font-display text-xs font-bold text-white truncate w-full">
                    {getLocalizedField(item.skin, locale)}
                  </p>
                  <p className="text-xs font-extrabold text-sky-200 flex items-center gap-1 mt-0.5 tabular-nums">
                    <CoinIcon className="w-3 h-3" />
                    {formatCoins(item.skin.price)}
                  </p>

                  <div className="grid grid-cols-2 gap-1.5 w-full mt-2.5">
                    <button
                      type="button"
                      disabled={isEquipped}
                      onClick={() => handleEquipAvatar(item.skin.slug)}
                      className={cn(
                        "rounded-lg py-1.5 text-[10px] font-bold flex items-center justify-center gap-1 transition",
                        isEquipped
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-950/75 border border-white/10 text-slate-200 hover:border-sky-300/40 cursor-pointer"
                      )}
                    >
                      {isEquipped ? (
                        <>
                          <Check className="w-2.5 h-2.5" />
                          {dict.profile.equipped}
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-2.5 h-2.5" />
                          Avatar
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={locked || sellBusyId !== null}
                      onClick={() => handleSell([item.id], item.id)}
                      className="rounded-lg bg-amber-400/20 hover:bg-amber-400/35 disabled:opacity-40 border border-amber-400/40 py-1.5 text-[10px] font-extrabold text-amber-200 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      {sellBusyId === item.id ? "..." : dict.profile.sell}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <SkinInspectModal skin={inspectSkin} onClose={() => setInspectSkin(null)} />
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  accent = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl bg-slate-950/70 border border-white/10 p-3">
      <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
        <Icon className="w-3 h-3 text-sky-400 shrink-0" />
        <span className="truncate">{label}</span>
      </p>
      <p
        className={cn(
          "font-display text-lg font-extrabold mt-0.5 tabular-nums",
          accent ? "text-amber-300" : "text-white"
        )}
      >
        {value}
      </p>
    </div>
  );
}
