"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "./AppProvider";
import { CoinIcon, MineFrishLogo } from "./CoinIcon";
import { MinecraftAvatar } from "./MinecraftSkin3D";
import { RoleBadge } from "./RoleBadge";
import { cn, formatCoins } from "@/lib/utils";
import {
  ArrowLeftRight,
  Award,
  Crown,
  Gift,
  LogOut,
  Menu,
  Package,
  Plus,
  ShieldCheck,
  Snowflake,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const {
    user,
    locale,
    setLocale,
    dict,
    snowEnabled,
    toggleSnow,
    muted,
    toggleMute,
    openAuthModal,
    setPromoModalOpen,
    logout,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isStaff = user?.role === "owner" || user?.role === "admin";
  const isOwner = user?.role === "owner";

  const navLinks = [
    { href: "/", label: dict.nav.cases, icon: Package },
    { href: "/upgrader", label: dict.nav.upgrader, icon: TrendingUp },
    { href: "/battlepass", label: dict.nav.battlepass, icon: Award },
    { href: "/trade", label: dict.nav.trade, icon: ArrowLeftRight },
    ...(isStaff ? [{ href: "/admin", label: dict.nav.admin, icon: ShieldCheck }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 h-16 border-b border-sky-200/12 bg-[#080e1a]/88 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-3 px-4 lg:px-6">
        {/* Left: Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0 group whitespace-nowrap"
        >
          <MineFrishLogo className="w-8 h-8 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3" />
          <div className="flex flex-col leading-none">
            <span className="font-display text-base font-extrabold tracking-wide text-white">
              MINE <span className="text-sky-400">FRISH</span>
            </span>
            <span className="text-[9px] font-semibold tracking-[0.2em] text-sky-300/80 uppercase mt-0.5">
              WINTER &apos;26
            </span>
          </div>
        </Link>

        {/* Center: Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 rounded-xl bg-slate-900/60 border border-white/8 p-1">
          {navLinks.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/cases/")
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-2.5 xl:px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0",
                  active
                    ? item.href === "/admin"
                      ? "bg-amber-400/20 text-amber-200 border border-amber-400/35"
                      : "bg-sky-400/18 text-white border border-sky-300/30 shadow-[0_0_16px_rgba(56,189,248,0.18)]"
                    : "text-slate-300 hover:text-white hover:bg-white/6 border border-transparent"
                )}
              >
                <Icon
                  className={cn(
                    "w-3.5 h-3.5",
                    active
                      ? item.href === "/admin"
                        ? "text-amber-300"
                        : "text-sky-300"
                      : "text-slate-400"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Utilities & Account */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Snow & Sound toggles */}
          <button
            type="button"
            onClick={toggleSnow}
            title={snowEnabled ? dict.common.snowOn : dict.common.snowOff}
            className={cn(
              "hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer shrink-0",
              snowEnabled
                ? "bg-sky-400/15 border-sky-300/30 text-sky-300"
                : "bg-slate-900/60 border-white/10 text-slate-500 hover:text-slate-300"
            )}
          >
            <Snowflake className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            title={muted ? "Sound Off" : "Sound On"}
            className={cn(
              "hidden sm:flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer shrink-0",
              !muted
                ? "bg-slate-900/60 border-white/10 text-slate-300 hover:text-white"
                : "bg-slate-900/60 border-white/10 text-slate-500"
            )}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Language Switcher — UA strictly exclusive to Owner! */}
          <div className="flex items-center rounded-lg bg-slate-900/75 border border-white/10 p-0.5 text-[11px] font-bold shrink-0">
            <button
              type="button"
              onClick={() => setLocale("ru")}
              className={cn(
                "px-2 py-1 rounded-md transition cursor-pointer whitespace-nowrap",
                locale === "ru"
                  ? "bg-sky-500/25 text-sky-200"
                  : "text-slate-400 hover:text-white"
              )}
            >
              RU
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={cn(
                "px-2 py-1 rounded-md transition cursor-pointer whitespace-nowrap",
                locale === "en"
                  ? "bg-sky-500/25 text-sky-200"
                  : "text-slate-400 hover:text-white"
              )}
            >
              EN
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => setLocale("uk")}
                title="Українська (Власник)"
                className={cn(
                  "px-2 py-1 rounded-md transition cursor-pointer flex items-center gap-1 whitespace-nowrap",
                  locale === "uk"
                    ? "bg-amber-400/25 text-amber-200 border border-amber-400/40"
                    : "text-amber-300/75 hover:text-amber-200"
                )}
              >
                <Crown className="w-3 h-3 text-amber-400" />
                UA
              </button>
            )}
          </div>

          {user ? (
            <>
              {/* Balance + Promo trigger */}
              <button
                type="button"
                onClick={() => setPromoModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl bg-slate-900/85 border border-sky-300/25 hover:border-sky-300/50 pl-2.5 pr-1.5 py-1 transition cursor-pointer shrink-0 whitespace-nowrap"
                title={dict.virtualNote}
              >
                <CoinIcon className="w-4 h-4" />
                <span className="font-display text-xs font-bold text-white tabular-nums">
                  {formatCoins(user.balance)}
                </span>
                <span className="text-[10px] text-sky-300 font-semibold hidden sm:inline">
                  {dict.currency}
                </span>
                <span className="ml-0.5 flex h-5 w-5 items-center justify-center rounded-lg bg-sky-400/20 text-sky-200">
                  <Plus className="w-3 h-3" />
                </span>
              </button>

              {/* Profile Link */}
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-xl bg-slate-900/75 border border-white/10 hover:border-sky-300/35 pl-1 pr-2.5 py-1 transition shrink-0 whitespace-nowrap"
              >
                <MinecraftAvatar slug={user.avatarSkinSlug} size={26} />
                <span className="hidden md:inline text-xs font-semibold text-white max-w-[96px] truncate">
                  {user.username}
                </span>
                {(user.role === "owner" || user.role === "admin") && (
                  <RoleBadge role={user.role} compact />
                )}
              </Link>

              <button
                type="button"
                onClick={logout}
                title={dict.nav.logout}
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900/60 border border-white/10 text-slate-400 hover:text-rose-300 hover:border-rose-400/30 transition cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="hidden sm:inline-flex rounded-xl border border-white/15 bg-slate-900/70 hover:bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-100 transition cursor-pointer whitespace-nowrap"
              >
                {dict.nav.signIn}
              </button>
              <button
                type="button"
                onClick={() => openAuthModal("register")}
                className="btn-arctic rounded-xl px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                {dict.nav.register}
              </button>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex lg:hidden h-8 w-8 items-center justify-center rounded-lg bg-slate-900/70 border border-white/10 text-slate-200 cursor-pointer shrink-0"
            aria-label="Menu"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-b border-sky-200/15 bg-[#080e1a]/98 backdrop-blur-xl px-4 py-3 space-y-1.5">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/cases/")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  active
                    ? "bg-sky-400/20 text-white border border-sky-300/30"
                    : "text-slate-300 hover:bg-white/5"
                )}
              >
                <Icon className="w-4 h-4 text-sky-300" />
                {item.label}
              </Link>
            );
          })}
          <div className="pt-2 border-t border-white/10 flex items-center gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setPromoModalOpen(true);
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-sky-500/20 border border-sky-400/30 py-2 text-xs font-bold text-sky-200"
                >
                  <Gift className="w-3.5 h-3.5" />
                  {dict.nav.promo} / {dict.nav.daily}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs font-semibold text-rose-200"
                >
                  {dict.nav.logout}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  openAuthModal("login");
                }}
                className="flex-1 rounded-xl border border-white/15 py-2 text-xs font-semibold text-white"
              >
                {dict.nav.signIn}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
