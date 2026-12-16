"use client";

import React, { useCallback, useEffect, useState } from "react";
import type {
  AdminPromoDTO,
  AdminUserDTO,
  AuditLogDTO,
  CaseDTO,
  SiteStatsDTO,
} from "@/lib/types";
import type { AdminPermissions } from "@/db/schema";
import { useApp } from "@/components/AppProvider";
import { MinecraftAvatar } from "@/components/MinecraftSkin3D";
import { RoleBadge } from "@/components/RoleBadge";
import { CoinIcon } from "@/components/CoinIcon";
import {
  cn,
  formatCoins,
  formatCountdown,
  formatRelativeTime,
  getLocalizedField,
} from "@/lib/utils";
import {
  Ban,
  Check,
  Clock,
  Crown,
  Flame,
  Lock,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Snowflake,
  Ticket,
  Unlock,
  Users,
} from "lucide-react";

type AdminTab = "cases" | "players" | "staff" | "promos" | "logs";

const PERM_KEYS: Array<keyof AdminPermissions> = [
  "can_manage_cases",
  "can_edit_balance",
  "can_manage_promos",
  "can_view_logs",
  "can_manage_users",
];

export default function AdminPage() {
  const { user, authLoading, refreshUser, locale, dict, notify } = useApp();
  const [tab, setTab] = useState<AdminTab>("cases");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [stats, setStats] = useState<SiteStatsDTO>({
    totalUsers: 0,
    totalCasesOpened: 0,
    activeEvents: 0,
    totalTrades: 0,
  });
  const [casesList, setCasesList] = useState<CaseDTO[]>([]);
  const [usersList, setUsersList] = useState<AdminUserDTO[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [promos, setPromos] = useState<AdminPromoDTO[]>([]);
  const [logs, setLogs] = useState<AuditLogDTO[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Balance editor state
  const [editTarget, setEditTarget] = useState<AdminUserDTO | null>(null);
  const [balMode, setBalMode] = useState<"deduct" | "add" | "set">("deduct");
  const [balAmount, setBalAmount] = useState("500");
  const [balReason, setBalReason] = useState("");

  // New promo form
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoReward, setNewPromoReward] = useState("1000");
  const [newPromoMax, setNewPromoMax] = useState("100");

  // Local permission drafts for staff editor
  const [permDrafts, setPermDrafts] = useState<Record<number, AdminPermissions>>({});

  const isOwner = user?.role === "owner";
  const isStaff = isOwner || user?.role === "admin";
  const canCases = isOwner || Boolean(user?.permissions.can_manage_cases);
  const canBalance = isOwner || Boolean(user?.permissions.can_edit_balance);
  const canPromos = isOwner || Boolean(user?.permissions.can_manage_promos);
  const canLogs = isOwner || Boolean(user?.permissions.can_view_logs);
  const canBan = isOwner || Boolean(user?.permissions.can_manage_users);

  const loadCore = useCallback(async () => {
    if (!isStaff) return;
    const [cRes, sRes] = await Promise.all([
      fetch("/api/cases", { cache: "no-store" }),
      fetch("/api/stats", { cache: "no-store" }),
    ]);
    if (cRes.ok) {
      const cd = await cRes.json();
      setCasesList(cd.cases ?? []);
    }
    if (sRes.ok) {
      const sd = await sRes.json();
      if (sd.stats) setStats(sd.stats);
    }
  }, [isStaff]);

  const loadUsers = useCallback(async () => {
    if (!isStaff) return;
    const res = await fetch(
      `/api/admin/users?q=${encodeURIComponent(userSearch)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = await res.json();
      const list: AdminUserDTO[] = data.users ?? [];
      setUsersList(list);
      const drafts: Record<number, AdminPermissions> = {};
      for (const u of list) {
        drafts[u.id] = { ...u.permissions };
      }
      setPermDrafts(drafts);
    }
  }, [isStaff, userSearch]);

  const loadPromos = useCallback(async () => {
    if (!canPromos) return;
    const res = await fetch("/api/admin/promos", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setPromos(data.promos ?? []);
    }
  }, [canPromos]);

  const loadLogs = useCallback(async () => {
    if (!canLogs) return;
    const res = await fetch("/api/admin/logs", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs ?? []);
    }
  }, [canLogs]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadCore();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadCore]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (tab === "players" || tab === "staff") void loadUsers();
      if (tab === "promos") void loadPromos();
      if (tab === "logs") void loadLogs();
    }, 0);
    return () => window.clearTimeout(t);
  }, [tab, loadUsers, loadPromos, loadLogs]);

  const handleCaseAction = async (
    caseId: number,
    action: "open_1h" | "open_2h" | "open_always" | "close"
  ) => {
    setBusyKey(`case:${caseId}:${action}`);
    try {
      const res = await fetch(`/api/admin/cases/${caseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      notify(`${data.case.name}: ${action.replace("_", " ").toUpperCase()}`, "success");
      loadCore();
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const amount = Math.max(0, Math.floor(Number(balAmount) || 0));
    setBusyKey(`bal:${editTarget.id}`);
    try {
      const res = await fetch(`/api/admin/users/${editTarget.id}/balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: balMode, amount, reason: balReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      notify(
        `${editTarget.username}: ${formatCoins(data.previousBalance)} → ${formatCoins(
          data.balance
        )} FC`,
        "success"
      );
      setEditTarget(null);
      setBalReason("");
      loadUsers();
      if (editTarget.id === user?.id) refreshUser();
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleBan = async (target: AdminUserDTO) => {
    setBusyKey(`ban:${target.id}`);
    try {
      const res = await fetch(`/api/admin/users/${target.id}/ban`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isBanned: !target.isBanned }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      notify(
        `${target.username}: ${data.isBanned ? dict.admin.banned : "OK"}`,
        "info"
      );
      loadUsers();
    } finally {
      setBusyKey(null);
    }
  };

  const handleUpdateRole = async (
    target: AdminUserDTO,
    role: "user" | "admin",
    permissions?: AdminPermissions
  ) => {
    setBusyKey(`role:${target.id}`);
    try {
      const res = await fetch(`/api/admin/users/${target.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, permissions }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      notify(
        `${target.username} → ${role.toUpperCase()}`,
        "success"
      );
      loadUsers();
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoCode.trim()) return;
    setBusyKey("new-promo");
    try {
      const res = await fetch("/api/admin/promos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newPromoCode.trim(),
          rewardValue: Math.max(10, Math.floor(Number(newPromoReward) || 500)),
          maxUses: Math.max(1, Math.floor(Number(newPromoMax) || 100)),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      setNewPromoCode("");
      notify(`Promo ${data.promo.code.toUpperCase()} created!`, "success");
      loadPromos();
    } finally {
      setBusyKey(null);
    }
  };

  const handleTogglePromo = async (p: AdminPromoDTO) => {
    setBusyKey(`promo:${p.id}`);
    try {
      const res = await fetch(`/api/admin/promos/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !p.isActive }),
      });
      if (res.ok) loadPromos();
    } finally {
      setBusyKey(null);
    }
  };

  const permLabel = (k: keyof AdminPermissions) => {
    switch (k) {
      case "can_manage_cases":
        return dict.admin.permManageCases;
      case "can_edit_balance":
        return dict.admin.permEditBalance;
      case "can_manage_promos":
        return dict.admin.permManagePromos;
      case "can_view_logs":
        return dict.admin.permViewLogs;
      case "can_manage_users":
        return dict.admin.permManageUsers;
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-64 rounded-3xl frost-panel animate-pulse" />
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="frost-panel rounded-3xl p-8 space-y-3 border-rose-400/30">
          <Lock className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-white">403</h1>
          <p className="text-sm text-slate-300">{dict.admin.accessDenied}</p>
        </div>
      </div>
    );
  }

  const tabs: Array<{
    key: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
    ownerOnly?: boolean;
  }> = [
    { key: "cases", label: dict.admin.tabCases, icon: Snowflake, visible: true },
    { key: "players", label: dict.admin.tabPlayers, icon: Users, visible: true },
    { key: "staff", label: dict.admin.tabStaff, icon: Crown, visible: isOwner, ownerOnly: true },
    { key: "promos", label: dict.admin.tabPromos, icon: Ticket, visible: true },
    { key: "logs", label: dict.admin.tabLogs, icon: ScrollText, visible: true },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 lg:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
              MINE FRISH STAFF
            </span>
            {user && <RoleBadge role={user.role} />}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            {dict.admin.title}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">{dict.admin.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            loadCore();
            if (tab === "players" || tab === "staff") loadUsers();
            if (tab === "promos") loadPromos();
            if (tab === "logs") loadLogs();
          }}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-slate-900/80 border border-white/15 hover:border-sky-300/40 px-3.5 py-2 text-xs font-bold text-slate-200 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {dict.common.refresh}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard icon={Users} label={dict.admin.statsUsers} value={formatCoins(stats.totalUsers)} color="sky" />
        <KpiCard icon={Package} label={dict.admin.statsOpened} value={formatCoins(stats.totalCasesOpened)} color="indigo" />
        <KpiCard icon={Flame} label={dict.admin.statsActiveEvents} value={String(stats.activeEvents)} color="rose" />
        <KpiCard icon={Check} label={dict.admin.statsTrades} value={formatCoins(stats.totalTrades)} color="emerald" />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-900/80 border border-white/10 p-1.5">
        {tabs
          .filter((t) => t.visible)
          .map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap",
                  active
                    ? t.ownerOnly
                      ? "bg-amber-400/20 text-amber-200 border border-amber-400/45"
                      : "bg-sky-400/20 text-white border border-sky-300/40"
                    : "text-slate-400 hover:text-white border border-transparent"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
      </div>

      {/* TAB 1: WINTER CASES & 1-HOUR EVENTS */}
      {tab === "cases" && (
        canCases ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {casesList.map((c) => {
              const countdown = c.eventClosesAt
                ? formatCountdown(c.eventClosesAt, nowMs)
                : null;
              const isOpen = c.isOpen && (!c.eventClosesAt || Boolean(countdown));
              return (
                <div
                  key={c.id}
                  className={cn(
                    "frost-panel rounded-2xl p-4 flex flex-col gap-3 border",
                    isOpen && countdown
                      ? "border-emerald-400/40"
                      : isOpen
                      ? "border-sky-300/20"
                      : "border-rose-400/25 opacity-90"
                  )}
                >
                  <div className="flex items-center gap-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.imageUrl}
                      alt={c.name}
                      className={cn(
                        "w-16 h-16 rounded-xl object-contain bg-slate-950/70 p-1.5 border border-white/10 shrink-0",
                        !isOpen && "grayscale opacity-60"
                      )}
                      style={{ filter: isOpen ? c.imageFilter : undefined }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display text-base font-bold text-white truncate">
                          {getLocalizedField(c, locale)}
                        </h3>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase",
                            c.isWinterEvent
                              ? "bg-sky-400/20 text-sky-200 border border-sky-300/35"
                              : "bg-slate-800 text-slate-300"
                          )}
                        >
                          {c.isWinterEvent ? dict.admin.winterTag : dict.admin.classicTag}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 font-extrabold text-[11px]",
                            isOpen ? "text-emerald-300" : "text-rose-300"
                          )}
                        >
                          {isOpen ? (
                            <Unlock className="w-3 h-3" />
                          ) : (
                            <Lock className="w-3 h-3" />
                          )}
                          {isOpen
                            ? countdown
                              ? `${dict.admin.statusEvent} · ${countdown}`
                              : dict.admin.statusOpen
                            : dict.admin.statusClosed}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          · {formatCoins(c.price)} FC
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCaseAction(c.id, "open_1h")}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-sky-400 hover:bg-sky-300 px-2.5 py-2 text-[11px] font-extrabold text-slate-950 transition cursor-pointer whitespace-nowrap"
                    >
                      <Clock className="w-3 h-3" />
                      {dict.admin.open1h}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCaseAction(c.id, "open_2h")}
                      className="rounded-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/40 px-2.5 py-2 text-[11px] font-bold text-indigo-200 transition cursor-pointer whitespace-nowrap"
                    >
                      {dict.admin.open2h}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCaseAction(c.id, "open_always")}
                      className="rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 px-2.5 py-2 text-[11px] font-bold text-emerald-200 transition cursor-pointer whitespace-nowrap"
                    >
                      {dict.admin.openAlways}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleCaseAction(c.id, "close")}
                      className="rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 px-2.5 py-2 text-[11px] font-bold text-rose-200 transition cursor-pointer whitespace-nowrap"
                    >
                      {dict.admin.closeNow}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <NoPermNotice text={dict.admin.noPermission} />
        )
      )}

      {/* TAB 2: PLAYERS & VIRTUAL COINS */}
      {tab === "players" && (
        canBalance || canBan ? (
          <div className="frost-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder={dict.admin.searchUsers}
                  className="w-full rounded-xl bg-slate-950/75 border border-white/10 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
              <p className="text-[11px] text-sky-300/85 bg-sky-400/10 border border-sky-300/20 rounded-xl px-3 py-1.5">
                {dict.admin.virtualWarning}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3">Player</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Balance (FC)</th>
                    <th className="py-2.5 px-3">Skins</th>
                    <th className="py-2.5 px-3">Opened</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <MinecraftAvatar slug={u.avatarSkinSlug} size={28} />
                          <div>
                            <p className="font-bold text-white flex items-center gap-1.5">
                              {u.username}
                              {u.isBanned && (
                                <span className="rounded bg-rose-500/25 border border-rose-400/40 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-200">
                                  {dict.admin.banned}
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] text-slate-500">ID #{u.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="py-3 px-3 font-display font-extrabold text-sky-200 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <CoinIcon className="w-3.5 h-3.5" />
                          {formatCoins(u.balance)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-300 tabular-nums">
                        {u.inventoryCount}
                      </td>
                      <td className="py-3 px-3 text-slate-300 tabular-nums">
                        {u.casesOpenedCount}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canBalance && (u.role !== "owner" || isOwner) && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditTarget(u);
                                  setBalMode("deduct");
                                  setBalAmount("500");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 cursor-pointer whitespace-nowrap"
                              >
                                <Minus className="w-3 h-3" />
                                {dict.admin.deduct}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditTarget(u);
                                  setBalMode("add");
                                  setBalAmount("1000");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="w-3 h-3" />
                                {dict.admin.add}
                              </button>
                            </>
                          )}
                          {canBan &&
                            u.id !== user?.id &&
                            u.role !== "owner" &&
                            (u.role !== "admin" || isOwner) && (
                              <button
                                type="button"
                                disabled={busyKey === `ban:${u.id}`}
                                onClick={() => handleToggleBan(u)}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                              >
                                <Ban className="w-3 h-3" />
                                {u.isBanned ? dict.admin.unban : dict.admin.ban}
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <NoPermNotice text={dict.admin.noPermission} />
        )
      )}

      {/* TAB 3: STAFF & GRANULAR PERMISSIONS (OWNER ONLY) */}
      {tab === "staff" && isOwner && (
        <div className="frost-panel rounded-2xl p-5 space-y-4 border-amber-400/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/45 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                <Crown className="w-3 h-3" />
                {dict.admin.ownerOnlyBadge}
              </span>
              <span className="text-xs text-slate-300">
                {dict.admin.ownerLangNote}
              </span>
            </div>
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={dict.admin.searchUsers}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="space-y-3">
            {usersList
              .filter((u) => u.id !== user?.id)
              .map((u) => {
                const draft = permDrafts[u.id] ?? u.permissions;
                const isAdm = u.role === "admin";
                return (
                  <div
                    key={u.id}
                    className={cn(
                      "rounded-2xl border p-4 space-y-3",
                      isAdm
                        ? "bg-sky-500/10 border-sky-400/35"
                        : "bg-slate-950/60 border-white/10"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <MinecraftAvatar slug={u.avatarSkinSlug} size={32} />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-white text-sm">
                              {u.username}
                            </span>
                            <RoleBadge role={u.role} />
                          </div>
                          <p className="text-[11px] text-slate-400 tabular-nums">
                            {formatCoins(u.balance)} FC · ID #{u.id}
                          </p>
                        </div>
                      </div>

                      {u.role !== "owner" && (
                        <div className="flex items-center gap-2">
                          {isAdm ? (
                            <>
                              <button
                                type="button"
                                disabled={busyKey === `role:${u.id}`}
                                onClick={() => handleUpdateRole(u, "admin", draft)}
                                className="rounded-xl bg-sky-400 hover:bg-sky-300 px-3.5 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                              >
                                {dict.admin.savePerms}
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `role:${u.id}`}
                                onClick={() => handleUpdateRole(u, "user")}
                                className="rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 px-3.5 py-2 text-xs font-bold text-rose-200 cursor-pointer"
                              >
                                {dict.admin.demoteUser}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={busyKey === `role:${u.id}`}
                              onClick={() =>
                                handleUpdateRole(u, "admin", {
                                  can_manage_cases: true,
                                  can_edit_balance: false,
                                  can_manage_promos: false,
                                  can_view_logs: true,
                                  can_manage_users: false,
                                })
                              }
                              className="rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-2 text-xs font-extrabold text-slate-950 cursor-pointer"
                            >
                              {dict.admin.promoteAdmin}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isAdm && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-white/10">
                        {PERM_KEYS.map((pk) => {
                          const enabled = Boolean(draft[pk]);
                          return (
                            <label
                              key={pk}
                              className={cn(
                                "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer transition select-none",
                                enabled
                                  ? "bg-sky-400/15 border-sky-300/40 text-white"
                                  : "bg-slate-950/70 border-white/8 text-slate-400"
                              )}
                            >
                              <span className="font-medium leading-tight">
                                {permLabel(pk)}
                              </span>
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={(e) =>
                                  setPermDrafts((prev) => ({
                                    ...prev,
                                    [u.id]: {
                                      ...draft,
                                      [pk]: e.target.checked,
                                    },
                                  }))
                                }
                                className="accent-sky-400 w-4 h-4 cursor-pointer shrink-0"
                              />
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 4: PROMO CODES */}
      {tab === "promos" && (
        canPromos ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreatePromo}
              className="lg:col-span-4 frost-panel rounded-2xl p-5 space-y-3 h-fit"
            >
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Ticket className="w-4 h-4 text-amber-400" />
                {dict.admin.createPromo}
              </h2>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  {dict.admin.promoCode}
                </label>
                <input
                  type="text"
                  required
                  value={newPromoCode}
                  onChange={(e) => setNewPromoCode(e.target.value)}
                  placeholder="SNOWBONUS"
                  className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2 text-xs text-white uppercase focus:outline-none focus:border-sky-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    {dict.admin.promoReward}
                  </label>
                  <input
                    type="number"
                    required
                    min={10}
                    max={500000}
                    value={newPromoReward}
                    onChange={(e) => setNewPromoReward(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    {dict.admin.promoMaxUses}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={100000}
                    value={newPromoMax}
                    onChange={(e) => setNewPromoMax(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400 tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busyKey === "new-promo"}
                className="btn-arctic w-full rounded-xl py-2.5 text-xs font-extrabold text-white cursor-pointer"
              >
                {dict.admin.createPromo}
              </button>
            </form>

            <div className="lg:col-span-8 frost-panel rounded-2xl p-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 uppercase text-[10px]">
                    <th className="py-2 px-3">{dict.admin.promoCode}</th>
                    <th className="py-2 px-3">{dict.admin.promoReward}</th>
                    <th className="py-2 px-3">{dict.admin.promoUses}</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">{dict.admin.toggle}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {promos.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-display font-extrabold text-amber-300 uppercase">
                        {p.code}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-white tabular-nums">
                        +{formatCoins(p.rewardValue)} FC
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 tabular-nums">
                        {p.usesCount} / {p.maxUses}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold",
                            p.isActive
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-slate-800 text-slate-400"
                          )}
                        >
                          {p.isActive ? dict.admin.promoActive : dict.admin.promoInactive}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          disabled={busyKey === `promo:${p.id}`}
                          onClick={() => handleTogglePromo(p)}
                          className="rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 px-3 py-1 text-[11px] font-bold text-slate-200 cursor-pointer"
                        >
                          {dict.admin.toggle}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <NoPermNotice text={dict.admin.noPermission} />
        )
      )}

      {/* TAB 5: AUDIT LOGS */}
      {tab === "logs" && (
        canLogs ? (
          <div className="frost-panel rounded-2xl p-5 overflow-x-auto">
            {logs.length === 0 ? (
              <p className="text-center text-sm text-slate-400 py-8">
                {dict.admin.noLogs}
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 uppercase text-[10px]">
                    <th className="py-2 px-3">{dict.admin.logActor}</th>
                    <th className="py-2 px-3">{dict.admin.logAction}</th>
                    <th className="py-2 px-3">{dict.admin.logTarget}</th>
                    <th className="py-2 px-3">{dict.admin.logDetails}</th>
                    <th className="py-2 px-3 text-right">{dict.admin.logTime}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 px-3 font-bold text-sky-200">
                        {l.actorUsername}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-amber-200">
                        {l.action}
                      </td>
                      <td className="py-2.5 px-3 text-white">
                        {l.targetLabel || `${l.targetType} #${l.targetId}`}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{l.details}</td>
                      <td className="py-2.5 px-3 text-right text-slate-400 tabular-nums whitespace-nowrap">
                        {formatRelativeTime(l.createdAt, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <NoPermNotice text={dict.admin.noPermission} />
        )
      )}

      {/* Balance Adjustment Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md"
          onClick={() => setEditTarget(null)}
        >
          <form
            onSubmit={handleApplyBalance}
            onClick={(e) => e.stopPropagation()}
            className="frost-panel w-full max-w-md rounded-2xl p-6 space-y-4 animate-pop-reveal"
          >
            <div className="flex items-center gap-3">
              <MinecraftAvatar slug={editTarget.avatarSkinSlug} size={36} />
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {editTarget.username}
                </h3>
                <p className="text-xs text-sky-200 tabular-nums">
                  {formatCoins(editTarget.balance)} FC
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950/80 p-1 text-xs font-bold">
              {(
                [
                  ["deduct", dict.admin.deduct],
                  ["add", dict.admin.add],
                  ["set", dict.admin.set],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBalMode(m)}
                  className={cn(
                    "rounded-lg py-2 transition cursor-pointer",
                    balMode === m
                      ? m === "deduct"
                        ? "bg-rose-500 text-white"
                        : m === "add"
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-sky-400 text-slate-950"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {dict.admin.amount}
              </label>
              <input
                type="number"
                required
                min={balMode === "set" ? 0 : 1}
                max={10000000}
                value={balAmount}
                onChange={(e) => setBalAmount(e.target.value)}
                className="w-full rounded-xl bg-slate-950/75 border border-sky-300/20 px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-sky-400 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                {dict.admin.reason}
              </label>
              <input
                type="text"
                maxLength={200}
                value={balReason}
                onChange={(e) => setBalReason(e.target.value)}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                {dict.common.cancel}
              </button>
              <button
                type="submit"
                disabled={busyKey === `bal:${editTarget.id}`}
                className="btn-arctic rounded-xl px-5 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                {dict.admin.apply}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: "sky" | "indigo" | "rose" | "emerald";
}) {
  const cls = {
    sky: "text-sky-300 bg-sky-400/15 border-sky-300/25",
    indigo: "text-indigo-300 bg-indigo-400/15 border-indigo-300/25",
    rose: "text-rose-300 bg-rose-400/15 border-rose-300/25",
    emerald: "text-emerald-300 bg-emerald-400/15 border-emerald-300/25",
  }[color];

  return (
    <div className="frost-card rounded-2xl p-4 flex items-center gap-3.5">
      <div className={cn("w-10 h-10 rounded-xl border flex items-center justify-center shrink-0", cls)}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-[11px] text-slate-400 font-medium">{label}</p>
        <p className="font-display text-2xl font-extrabold text-white tabular-nums">
          {value}
        </p>
      </div>
    </div>
  );
}

function NoPermNotice({ text }: { text: string }) {
  return (
    <div className="frost-panel rounded-2xl p-10 text-center space-y-2 border-amber-400/20">
      <Lock className="w-7 h-7 text-amber-300 mx-auto" />
      <p className="text-sm text-slate-300">{text}</p>
    </div>
  );
}
