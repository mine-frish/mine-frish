"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { CaseDTO, SiteStatsDTO } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { CaseCard } from "@/components/CaseCard";
import { MinecraftSkin3D } from "@/components/MinecraftSkin3D";
import { CoinIcon } from "@/components/CoinIcon";
import { formatCoins, formatCountdown } from "@/lib/utils";
import {
  ArrowRight,
  Award,
  Clock,
  Crown,
  Flame,
  Gift,
  Package,
  Snowflake,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";

const HERO_SKINS = [
  { slug: "winter-sovereign", name: "Winter Sovereign", nameRu: "Владыка зимы", nameUk: "Володар зими", price: 45000, color: "#FBBF24" },
  { slug: "frostbite-king", name: "Frostbite King", nameRu: "Король мороза", nameUk: "Король морозу", price: 28000, color: "#38BDF8" },
  { slug: "ice-phoenix", name: "Ice Phoenix", nameRu: "Ледяной феникс", nameUk: "Крижаний фенікс", price: 14500, color: "#F472B6" },
  { slug: "aurora-archer", name: "Aurora Archer", nameRu: "Лучник Авроры", nameUk: "Лучник Аврори", price: 7800, color: "#A78BFA" },
];

export default function HomePage() {
  const { locale, dict, user, setPromoModalOpen, openAuthModal } = useApp();
  const [casesList, setCasesList] = useState<CaseDTO[]>([]);
  const [stats, setStats] = useState<SiteStatsDTO>({
    totalUsers: 0,
    totalCasesOpened: 0,
    activeEvents: 0,
    totalTrades: 0,
  });
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [heroSkinIdx, setHeroSkinIdx] = useState(0);

  const loadData = useCallback(async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        fetch("/api/cases", { cache: "no-store" }),
        fetch("/api/stats", { cache: "no-store" }),
      ]);
      if (cRes.ok) {
        const cData = await cRes.json();
        setCasesList(cData.cases ?? []);
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData.stats) setStats(sData.stats);
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = window.setTimeout(() => {
      void loadData();
    }, 0);
    const poll = window.setInterval(() => {
      void loadData();
    }, 10000);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    const rotate = window.setInterval(
      () => setHeroSkinIdx((i) => (i + 1) % HERO_SKINS.length),
      7000
    );
    return () => {
      window.clearTimeout(init);
      window.clearInterval(poll);
      window.clearInterval(tick);
      window.clearInterval(rotate);
    };
  }, [loadData]);

  const winterCases = casesList.filter((c) => c.category === "winter_event");
  const classicCases = casesList.filter((c) => c.category === "classic");
  const mythicCases = casesList.filter((c) => c.category === "mythic");

  const activeWinterCases = winterCases.filter(
    (c) =>
      c.isOpen &&
      (!c.eventClosesAt || new Date(c.eventClosesAt).getTime() > nowMs)
  );
  const nextClosing = activeWinterCases
    .filter((c) => c.eventClosesAt)
    .sort(
      (a, b) =>
        new Date(a.eventClosesAt!).getTime() - new Date(b.eventClosesAt!).getTime()
    )[0];
  const heroCountdown = nextClosing?.eventClosesAt
    ? formatCountdown(nextClosing.eventClosesAt, nowMs)
    : null;

  const featured = HERO_SKINS[heroSkinIdx];
  const featuredTitle =
    locale === "uk"
      ? featured.nameUk
      : locale === "ru"
      ? featured.nameRu
      : featured.name;

  return (
    <div className="mx-auto max-w-[1440px] px-4 lg:px-6 pt-5 pb-12 space-y-12">
      {/* HERO BANNER */}
      <section className="relative overflow-hidden rounded-3xl border border-sky-300/20 shadow-[0_24px_60px_rgba(2,6,23,0.7)]">
        {/* Background Panoramic Image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-winter.png"
          alt="Mine Frish Winter Update"
          className="absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(95deg, rgba(8,14,26,0.95) 0%, rgba(8,14,26,0.82) 48%, rgba(8,14,26,0.52) 100%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(8,14,26,0.15) 0%, rgba(8,14,26,0.85) 100%)",
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 px-6 py-8 sm:px-10 sm:py-10 lg:py-11">
          {/* Left Copy */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-400/18 border border-sky-300/40 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sky-200 backdrop-blur-md">
                <Snowflake className="w-3.5 h-3.5 text-sky-300 animate-spin-slow" />
                {dict.seasonBadge}
              </span>
              {heroCountdown && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/45 px-3 py-1 text-[11px] font-bold text-rose-200 backdrop-blur-md tabular-nums">
                  <Clock className="w-3.5 h-3.5 animate-pulse" />
                  {dict.hero.eventClosesIn}: {heroCountdown}
                </span>
              )}
            </div>

            <div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.02]">
                MINE{" "}
                <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-indigo-300 bg-clip-text text-transparent">
                  FRISH
                </span>
              </h1>
              <p className="mt-3 max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
                {dict.hero.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#winter-cases"
                className="btn-arctic inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
              >
                <Snowflake className="w-4 h-4" />
                {dict.hero.ctaCases}
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                href="/upgrader"
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900/80 border border-sky-300/30 hover:border-sky-300/60 hover:bg-slate-800/80 px-5 py-3 text-sm font-bold text-white backdrop-blur-md transition"
              >
                <TrendingUp className="w-4 h-4 text-sky-300" />
                {dict.hero.ctaUpgrader}
              </Link>
              <Link
                href="/battlepass"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400/12 border border-amber-300/35 hover:bg-amber-400/20 px-4 py-3 text-sm font-bold text-amber-200 backdrop-blur-md transition"
              >
                <Award className="w-4 h-4 text-amber-300" />
                {dict.hero.ctaPass}
              </Link>
              <button
                type="button"
                onClick={() =>
                  user ? setPromoModalOpen(true) : openAuthModal("register")
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/8 border border-white/15 hover:bg-white/14 px-4 py-3 text-xs font-bold text-slate-100 backdrop-blur-md transition cursor-pointer"
              >
                <Gift className="w-4 h-4 text-emerald-300" />
                {dict.nav.daily}
              </button>
            </div>

            {/* Compact Live Stats */}
            <div className="grid grid-cols-3 gap-3 pt-2 max-w-md">
              <div className="rounded-xl bg-slate-950/65 border border-white/10 px-3 py-2.5 backdrop-blur-md">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Users className="w-3 h-3 text-sky-400" />
                  {dict.hero.statPlayers}
                </p>
                <p className="font-display text-lg font-extrabold text-white tabular-nums mt-0.5">
                  {formatCoins(stats.totalUsers)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-950/65 border border-white/10 px-3 py-2.5 backdrop-blur-md">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Package className="w-3 h-3 text-indigo-400" />
                  {dict.hero.statCases}
                </p>
                <p className="font-display text-lg font-extrabold text-white tabular-nums mt-0.5">
                  {formatCoins(stats.totalCasesOpened)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-950/65 border border-white/10 px-3 py-2.5 backdrop-blur-md">
                <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Flame className="w-3 h-3 text-rose-400" />
                  {dict.hero.statEvents}
                </p>
                <p className="font-display text-lg font-extrabold text-emerald-300 tabular-nums mt-0.5">
                  {activeWinterCases.length}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Interactive 3D Minecraft Featured Skin Stage */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
            <div
              className="pointer-events-none absolute w-72 h-72 rounded-full blur-3xl opacity-35 transition-colors duration-700"
              style={{ background: featured.color }}
            />
            <div className="relative z-10 flex flex-col items-center rounded-3xl bg-slate-950/45 border border-sky-200/20 backdrop-blur-md px-8 py-5 shadow-2xl">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest border mb-1"
                style={{
                  background: `${featured.color}22`,
                  borderColor: `${featured.color}60`,
                  color: featured.color,
                }}
              >
                <Crown className="w-3 h-3" />
                {dict.hero.featuredSkin}
              </span>

              <MinecraftSkin3D
                key={featured.slug}
                slug={featured.slug}
                scale={1.38}
                interactive
                spin="turntable"
                animate
                showPedestal
                glowColor={featured.color}
              />

              <div className="text-center -mt-1">
                <p className="font-display text-lg font-extrabold text-white">
                  {featuredTitle}
                </p>
                <p className="text-xs font-bold text-amber-300 flex items-center justify-center gap-1 tabular-nums">
                  <CoinIcon className="w-3.5 h-3.5" />
                  {formatCoins(featured.price)} {dict.currency}
                </p>
              </div>

              {/* Dots selector */}
              <div className="flex items-center gap-1.5 mt-3">
                {HERO_SKINS.map((s, idx) => (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => setHeroSkinIdx(idx)}
                    aria-label={s.name}
                    className="h-1.5 rounded-full transition-all cursor-pointer"
                    style={{
                      width: idx === heroSkinIdx ? 22 : 7,
                      background:
                        idx === heroSkinIdx ? s.color : "rgba(148,163,184,0.35)",
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WINTER EVENT CASES */}
      <section id="winter-cases" className="scroll-mt-36 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-sky-300 text-xs font-extrabold uppercase tracking-widest mb-1">
              <Snowflake className="w-4 h-4" />
              LIMITED EVENT
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              {dict.cases.winterTitle}
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">{dict.cases.winterSub}</p>
          </div>
          {activeWinterCases.length > 0 && (
            <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-1.5 text-xs font-bold text-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              {dict.cases.eventBannerActive.replace(
                "{count}",
                String(activeWinterCases.length)
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-72 rounded-2xl frost-card animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {winterCases.map((c, idx) => (
              <CaseCard key={c.id} item={c} nowMs={nowMs} index={idx} />
            ))}
          </div>
        )}
      </section>

      {/* SIGNATURE CLASSIC CASES */}
      <section className="space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-cyan-300 text-xs font-extrabold uppercase tracking-widest mb-1">
            <Package className="w-4 h-4" />
            24/7 VAULT
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            {dict.cases.classicTitle}
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">{dict.cases.classicSub}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {classicCases.map((c, idx) => (
            <CaseCard key={c.id} item={c} nowMs={nowMs} index={idx + 2} />
          ))}
        </div>
      </section>

      {/* MYTHIC VAULTS */}
      <section className="space-y-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-extrabold uppercase tracking-widest mb-1">
            <Sparkles className="w-4 h-4" />
            HIGH TIER
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            {dict.cases.mythicTitle}
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">{dict.cases.mythicSub}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {mythicCases.map((c, idx) => (
            <CaseCard key={c.id} item={c} nowMs={nowMs} index={idx + 1} />
          ))}
        </div>
      </section>
    </div>
  );
}
