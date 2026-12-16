"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "./AppProvider";
import { CoinIcon } from "./CoinIcon";
import { Gift, Snowflake, Ticket, X } from "lucide-react";
import { formatCountdown } from "@/lib/utils";
import { playCoin } from "@/lib/sound";

const DAILY_COOLDOWN_MS = 20 * 60 * 60 * 1000;

export function PromoModal() {
  const {
    promoModalOpen,
    setPromoModalOpen,
    user,
    setUser,
    dict,
    notify,
    openAuthModal,
  } = useApp();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [dailyBusy, setDailyBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!promoModalOpen) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [promoModalOpen]);

  if (!promoModalOpen) return null;

  const nextDailyIso = user?.lastDailyClaimAt
    ? new Date(new Date(user.lastDailyClaimAt).getTime() + DAILY_COOLDOWN_MS).toISOString()
    : null;
  const dailyCountdown = nextDailyIso ? formatCountdown(nextDailyIso, nowMs) : null;

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setPromoModalOpen(false);
      openAuthModal("login");
      return;
    }
    if (!code.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/promo/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setUser(data.user);
      setCode("");
      playCoin();
      if (data.kind === "owner") {
        notify(dict.profile.ownerUnlocked, "owner");
        setPromoModalOpen(false);
      } else {
        notify(
          dict.profile.promoSuccess.replace("{amount}", String(data.bonusCoins)),
          "success"
        );
      }
    } catch {
      notify(dict.common.error, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDaily = async () => {
    if (!user) {
      setPromoModalOpen(false);
      openAuthModal("register");
      return;
    }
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
    } catch {
      notify(dict.common.error, "error");
    } finally {
      setDailyBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
      <div className="frost-panel relative w-full max-w-md rounded-2xl p-6 animate-pop-reveal space-y-5">
        <button
          type="button"
          onClick={() => setPromoModalOpen(false)}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Daily Bonus */}
        <div className="rounded-xl bg-gradient-to-br from-sky-500/15 via-indigo-500/10 to-slate-900/80 border border-sky-400/25 p-4">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-lg bg-sky-400/20 border border-sky-300/30 flex items-center justify-center">
              <Gift className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h3 className="font-display font-bold text-white text-sm">
                {dict.profile.dailyTitle}
              </h3>
              <p className="text-[11px] text-slate-400">{dict.virtualNote}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={dailyBusy || Boolean(dailyCountdown)}
            onClick={handleDaily}
            className="btn-arctic w-full mt-2 rounded-xl py-2.5 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <Snowflake className="w-3.5 h-3.5" />
            {dailyCountdown
              ? `${dict.profile.dailyClaimed} ${dailyCountdown}`
              : dict.profile.dailyReady}
          </button>
        </div>

        {/* Promo Code */}
        <form onSubmit={handleRedeem} className="space-y-3">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-amber-400" />
            <h3 className="font-display font-bold text-white text-sm">
              {dict.profile.promoTitle}
            </h3>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={dict.profile.promoPlaceholder}
              className="flex-1 rounded-xl bg-slate-950/75 border border-sky-300/20 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              disabled={busy || !code.trim()}
              className="rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-45 px-4 py-2.5 text-xs font-bold text-slate-950 transition cursor-pointer whitespace-nowrap"
            >
              {busy ? "..." : dict.profile.promoBtn}
            </button>
          </div>
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <CoinIcon className="w-3.5 h-3.5" />
            <span>
              {dict.currencyFull} ({dict.currency})
            </span>
          </p>
        </form>
      </div>
    </div>
  );
}
