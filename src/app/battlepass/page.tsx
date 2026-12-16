"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { BattlePassTierDTO, QuestDTO, SkinDTO } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { MinecraftAvatar, MinecraftSkin3D } from "@/components/MinecraftSkin3D";
import { SkinInspectModal } from "@/components/SkinInspectModal";
import { CoinIcon } from "@/components/CoinIcon";
import {
  BP_PREMIUM_PRICE,
  BP_TIER_SKIP_PRICE,
  MAX_BP_TIER,
  cn,
  formatCoins,
  getLocalizedField,
  getRarityStyle,
  getTierFromXp,
} from "@/lib/utils";
import { playCoin, playReveal } from "@/lib/sound";
import {
  Award,
  Check,
  Crown,
  FastForward,
  Lock,
  Snowflake,
  Sparkles,
  Target,
} from "lucide-react";

export default function BattlePassPage() {
  const {
    user,
    setUser,
    locale,
    dict,
    openAuthModal,
    notify,
    triggerDropsRefresh,
  } = useApp();

  const [tiers, setTiers] = useState<BattlePassTierDTO[]>([]);
  const [quests, setQuests] = useState<QuestDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [inspectSkin, setInspectSkin] = useState<SkinDTO | null>(null);

  const loadPass = useCallback(async () => {
    try {
      const res = await fetch("/api/battlepass", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setTiers(data.tiers ?? []);
      setQuests(data.quests ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPass();
  }, [loadPass, user?.id]);

  const progress = getTierFromXp(user?.xp ?? 0);

  const handleClaim = async (tier: number, track: "free" | "premium") => {
    if (!user) {
      openAuthModal("login");
      return;
    }
    const key = `${tier}:${track}`;
    setBusyKey(key);
    try {
      const res = await fetch("/api/battlepass/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, track }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      if (data.rewardType === "coins") {
        playCoin();
        notify(`+${formatCoins(data.amount)} FC!`, "success");
      } else {
        playReveal(data.skin?.rarity ?? "rare");
        notify(`${getLocalizedField(data.skin, locale)}!`, "success");
        triggerDropsRefresh();
      }
      loadPass();
    } finally {
      setBusyKey(null);
    }
  };

  const handleBuyPremium = async () => {
    if (!user) {
      openAuthModal("register");
      return;
    }
    setBusyKey("premium");
    try {
      const res = await fetch("/api/battlepass/premium", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      playReveal("mythic");
      notify(dict.battlepass.premiumActive, "owner");
    } finally {
      setBusyKey(null);
    }
  };

  const handleBuyTier = async () => {
    if (!user) {
      openAuthModal("register");
      return;
    }
    setBusyKey("buy-tier");
    try {
      const res = await fetch("/api/battlepass/buy-tier", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      playCoin();
      notify("+1 Tier (+500 XP)!", "success");
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimQuest = async (questKey: string) => {
    if (!user) {
      openAuthModal("login");
      return;
    }
    setBusyKey(`q:${questKey}`);
    try {
      const res = await fetch("/api/battlepass/quest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      playCoin();
      notify(`+${data.xpReward} XP · +${formatCoins(data.coinsReward)} FC!`, "success");
      loadPass();
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 lg:px-6 py-6 space-y-8">
      {/* Season Header Banner */}
      <section className="frost-panel relative rounded-3xl p-6 sm:p-8 overflow-hidden border-amber-300/25">
        <div className="pointer-events-none absolute -right-24 -top-24 w-96 h-96 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 -bottom-24 w-96 h-96 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-300/40 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-amber-200">
              <Snowflake className="w-3.5 h-3.5" />
              SEASON 1 · WINTER 2026
            </div>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
                {dict.battlepass.title}
              </h1>
              <p className="text-sm text-slate-300 mt-1">{dict.battlepass.subtitle}</p>
            </div>

            {/* XP Progress */}
            <div className="max-w-xl space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5 text-white">
                  <Award className="w-4 h-4 text-sky-300" />
                  {dict.battlepass.tier}{" "}
                  <span className="font-display text-lg text-sky-300 tabular-nums">
                    {progress.tier}
                  </span>{" "}
                  / {MAX_BP_TIER}
                </span>
                <span className="text-slate-300 tabular-nums">
                  {progress.tier >= MAX_BP_TIER
                    ? dict.battlepass.maxTier
                    : `${formatCoins(progress.currentTierXp)} / ${formatCoins(
                        progress.nextTierXp
                      )} ${dict.battlepass.xp}`}
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-950/90 border border-white/10 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 transition-all duration-500 shadow-[0_0_12px_rgba(56,189,248,0.6)]"
                  style={{ width: `${progress.progress}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">{dict.battlepass.howXp}</p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {user?.battlePassPremium ? (
                <span className="inline-flex items-center gap-2 rounded-xl bg-amber-400/20 border border-amber-400/50 px-5 py-3 text-xs font-extrabold text-amber-200">
                  <Crown className="w-4 h-4 text-amber-400" />
                  {dict.battlepass.premiumActive}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busyKey === "premium"}
                  onClick={handleBuyPremium}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 px-5 py-3 text-xs font-extrabold text-slate-950 shadow-[0_6px_22px_rgba(251,191,36,0.35)] transition cursor-pointer tabular-nums"
                >
                  <Crown className="w-4 h-4" />
                  {dict.battlepass.unlockPremium} · {formatCoins(BP_PREMIUM_PRICE)} FC
                </button>
              )}

              {progress.tier < MAX_BP_TIER && (
                <button
                  type="button"
                  disabled={busyKey === "buy-tier"}
                  onClick={handleBuyTier}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900/80 border border-sky-300/30 hover:border-sky-300/60 px-4 py-3 text-xs font-bold text-white transition cursor-pointer tabular-nums"
                >
                  <FastForward className="w-4 h-4 text-sky-300" />
                  {dict.battlepass.buyTier} ({formatCoins(BP_TIER_SKIP_PRICE)} FC)
                </button>
              )}
            </div>
          </div>

          {/* Right: Tier 20 Grand Prize 3D Showcase */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-2xl bg-slate-950/60 border border-amber-400/30 p-4">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/45 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300 uppercase tracking-widest">
              <Crown className="w-3 h-3" />
              TIER 20 REWARD
            </span>
            <MinecraftSkin3D
              slug="frostbite-king"
              scale={1.15}
              interactive
              spin="turntable"
              animate
              showPedestal
              glowColor="#FBBF24"
            />
            <p className="font-display text-base font-extrabold text-white -mt-1">
              {locale === "uk"
                ? "Король морозу"
                : locale === "ru"
                ? "Король мороза"
                : "Frostbite King"}
            </p>
            <p className="text-xs font-bold text-amber-300 tabular-nums">
              28,000 {dict.currency}
            </p>
          </div>
        </div>
      </section>

      {/* Dual-Track Horizontal 20-Tier Roadmap */}
      <section className="space-y-3">
        <div className="flex items-center gap-4 text-xs font-extrabold uppercase tracking-wider">
          <span className="inline-flex items-center gap-1.5 text-sky-300">
            <Sparkles className="w-3.5 h-3.5" />
            {dict.battlepass.freeTrack}
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <Crown className="w-3.5 h-3.5" />
            {dict.battlepass.premiumTrack}
          </span>
        </div>

        {loading ? (
          <div className="h-80 rounded-2xl frost-panel animate-pulse" />
        ) : (
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-3 min-w-max">
              {tiers.map((t) => {
                const unlocked = (user?.xp ?? 0) >= t.xpRequired;
                return (
                  <div
                    key={t.tier}
                    className={cn(
                      "w-[168px] shrink-0 flex flex-col gap-2.5 rounded-2xl p-3 border transition",
                      unlocked
                        ? "frost-card border-sky-300/35"
                        : "bg-slate-950/65 border-white/8 opacity-85"
                    )}
                  >
                    {/* Tier Pill */}
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span
                        className={cn(
                          "rounded-lg px-2 py-0.5 tabular-nums",
                          unlocked
                            ? "bg-sky-400 text-slate-950"
                            : "bg-slate-800 text-slate-400"
                        )}
                      >
                        {t.tier}
                      </span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {formatCoins(t.xpRequired)} XP
                      </span>
                    </div>

                    {/* FREE TRACK SLOT */}
                    <RewardSlot
                      label={dict.battlepass.freeTrack}
                      isPremium={false}
                      rewardType={t.freeRewardType}
                      rewardValue={t.freeRewardValue}
                      skin={t.freeSkin}
                      unlocked={unlocked}
                      hasPass
                      claimed={t.freeClaimed}
                      busy={busyKey === `${t.tier}:free`}
                      onClaim={() => handleClaim(t.tier, "free")}
                      onInspect={setInspectSkin}
                    />

                    {/* PREMIUM TRACK SLOT */}
                    <RewardSlot
                      label={dict.battlepass.premiumTrack}
                      isPremium
                      rewardType={t.premiumRewardType}
                      rewardValue={t.premiumRewardValue}
                      skin={t.premiumSkin}
                      unlocked={unlocked}
                      hasPass={Boolean(user?.battlePassPremium)}
                      claimed={t.premiumClaimed}
                      busy={busyKey === `${t.tier}:premium`}
                      onClaim={() => handleClaim(t.tier, "premium")}
                      onInspect={setInspectSkin}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Winter Quests */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-sky-300" />
          <h2 className="font-display text-2xl font-extrabold text-white">
            {dict.battlepass.questsTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quests.map((q) => {
            const pct = Math.min(100, (q.progress / q.target) * 100);
            return (
              <div
                key={q.key}
                className={cn(
                  "frost-card rounded-2xl p-4 flex flex-col justify-between gap-3 border",
                  q.completed && !q.claimed
                    ? "border-emerald-400/45"
                    : "border-white/10"
                )}
              >
                <div>
                  <p className="font-display text-sm font-bold text-white">
                    {q.title[locale]}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5 text-[11px] font-bold">
                    <span className="rounded bg-indigo-500/20 border border-indigo-400/35 px-2 py-0.5 text-indigo-200">
                      +{q.xpReward} XP
                    </span>
                    <span className="rounded bg-sky-500/20 border border-sky-400/35 px-2 py-0.5 text-sky-200 flex items-center gap-1">
                      <CoinIcon className="w-3 h-3" />+{formatCoins(q.coinsReward)} FC
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>
                      {q.progress} / {q.target}
                    </span>
                    <span>{Math.round(pct)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        q.completed ? "bg-emerald-400" : "bg-sky-400"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!q.completed || q.claimed || busyKey === `q:${q.key}`}
                    onClick={() => handleClaimQuest(q.key)}
                    className={cn(
                      "w-full rounded-xl py-2 text-xs font-extrabold transition cursor-pointer disabled:cursor-not-allowed",
                      q.claimed
                        ? "bg-slate-800/80 text-slate-400"
                        : q.completed
                        ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                        : "bg-slate-900/70 border border-white/10 text-slate-500"
                    )}
                  >
                    {q.claimed
                      ? dict.battlepass.questDone
                      : busyKey === `q:${q.key}`
                      ? "..."
                      : dict.battlepass.questClaim}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <SkinInspectModal skin={inspectSkin} onClose={() => setInspectSkin(null)} />
    </div>
  );
}

function RewardSlot({
  label,
  isPremium,
  rewardType,
  rewardValue,
  skin,
  unlocked,
  hasPass,
  claimed,
  busy,
  onClaim,
  onInspect,
}: {
  label: string;
  isPremium: boolean;
  rewardType: "coins" | "skin";
  rewardValue: number;
  skin: SkinDTO | null;
  unlocked: boolean;
  hasPass: boolean;
  claimed: boolean;
  busy: boolean;
  onClaim: () => void;
  onInspect: (s: SkinDTO) => void;
}) {
  const { locale, dict } = useApp();
  const rs = skin ? getRarityStyle(skin.rarity) : null;
  const canClaim = unlocked && hasPass && !claimed;

  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-between rounded-xl border p-2.5 h-[146px] text-center overflow-hidden",
        isPremium
          ? "bg-gradient-to-b from-amber-500/12 to-slate-950/90 border-amber-400/35"
          : "bg-slate-950/70 border-sky-300/20"
      )}
      style={
        rs && skin
          ? { background: rs.gradient, borderColor: isPremium ? "#FBBF2488" : rs.border }
          : undefined
      }
    >
      <span
        className={cn(
          "text-[9px] font-extrabold uppercase tracking-wider flex items-center gap-0.5",
          isPremium ? "text-amber-300" : "text-sky-300"
        )}
      >
        {isPremium && <Crown className="w-2.5 h-2.5" />}
        {label}
      </span>

      {rewardType === "skin" && skin ? (
        <button
          type="button"
          onClick={() => onInspect(skin)}
          className="flex flex-col items-center cursor-pointer group"
        >
          <MinecraftAvatar
            slug={skin.slug}
            size={48}
            isometric
            className="group-hover:scale-110 transition-transform"
          />
          <p className="text-[11px] font-bold text-white truncate max-w-[130px] mt-0.5">
            {getLocalizedField(skin, locale)}
          </p>
        </button>
      ) : (
        <div className="flex flex-col items-center justify-center">
          <div className="w-11 h-11 rounded-xl bg-sky-400/15 border border-sky-300/30 flex items-center justify-center mb-1">
            <CoinIcon className="w-6 h-6" />
          </div>
          <p className="font-display text-xs font-extrabold text-white tabular-nums">
            +{formatCoins(rewardValue)} FC
          </p>
        </div>
      )}

      <button
        type="button"
        disabled={!canClaim || busy}
        onClick={onClaim}
        className={cn(
          "w-full rounded-lg py-1.5 text-[10px] font-extrabold flex items-center justify-center gap-1 transition",
          claimed
            ? "bg-emerald-500/20 text-emerald-300"
            : canClaim
            ? isPremium
              ? "bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer"
              : "bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer"
            : "bg-slate-900/80 text-slate-500 cursor-not-allowed"
        )}
      >
        {claimed ? (
          <>
            <Check className="w-3 h-3" />
            {dict.battlepass.claimed}
          </>
        ) : !canClaim ? (
          <>
            <Lock className="w-2.5 h-2.5" />
            {dict.battlepass.locked}
          </>
        ) : busy ? (
          "..."
        ) : (
          dict.battlepass.claim
        )}
      </button>
    </div>
  );
}
