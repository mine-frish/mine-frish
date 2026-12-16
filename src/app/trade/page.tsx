"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { InventoryItemDTO, PlayerSummaryDTO, TradeDTO } from "@/lib/types";
import { useApp } from "@/components/AppProvider";
import { MinecraftAvatar } from "@/components/MinecraftSkin3D";
import { RoleBadge } from "@/components/RoleBadge";
import { CoinIcon } from "@/components/CoinIcon";
import {
  cn,
  formatCoins,
  formatRelativeTime,
  getLocalizedField,
  getRarityStyle,
} from "@/lib/utils";
import { playCoin } from "@/lib/sound";
import {
  ArrowLeftRight,
  Check,
  Clock,
  Inbox,
  Lock,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";

type Tab = "create" | "incoming" | "outgoing" | "history";

export default function TradePage() {
  const { user, refreshUser, locale, dict, openAuthModal, notify } = useApp();
  const [tab, setTab] = useState<Tab>("create");
  const [players, setPlayers] = useState<PlayerSummaryDTO[]>([]);
  const [playerQuery, setPlayerQuery] = useState("");
  const [selectedPartner, setSelectedPartner] = useState<PlayerSummaryDTO | null>(null);
  const [myInv, setMyInv] = useState<InventoryItemDTO[]>([]);
  const [partnerInv, setPartnerInv] = useState<InventoryItemDTO[]>([]);
  const [mySelected, setMySelected] = useState<number[]>([]);
  const [partnerSelected, setPartnerSelected] = useState<number[]>([]);
  const [senderCoins, setSenderCoins] = useState(0);
  const [receiverCoins, setReceiverCoins] = useState(0);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [trades, setTrades] = useState<TradeDTO[]>([]);
  const [busyTradeId, setBusyTradeId] = useState<number | null>(null);

  const loadPlayers = useCallback(async (q: string) => {
    const res = await fetch(`/api/players?q=${encodeURIComponent(q)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setPlayers(data.players ?? []);
    }
  }, []);

  const loadMyData = useCallback(async () => {
    if (!user) return;
    const [iRes, tRes] = await Promise.all([
      fetch("/api/inventory", { cache: "no-store" }),
      fetch("/api/trades", { cache: "no-store" }),
    ]);
    if (iRes.ok) {
      const id = await iRes.json();
      setMyInv(id.items ?? []);
    }
    if (tRes.ok) {
      const td = await tRes.json();
      setTrades(td.trades ?? []);
    }
  }, [user]);

  const loadPartnerInv = useCallback(async (partnerId: number) => {
    const res = await fetch(`/api/players/${partnerId}/inventory`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setPartnerInv(data.items ?? []);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadPlayers(playerQuery);
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadPlayers, playerQuery, user?.id]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadMyData();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadMyData]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (selectedPartner) {
        setPartnerSelected([]);
        void loadPartnerInv(selectedPartner.id);
      } else {
        setPartnerInv([]);
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [selectedPartner, loadPartnerInv]);

  const incoming = useMemo(
    () => trades.filter((t) => t.status === "pending" && t.receiverId === user?.id),
    [trades, user?.id]
  );
  const outgoing = useMemo(
    () => trades.filter((t) => t.status === "pending" && t.senderId === user?.id),
    [trades, user?.id]
  );
  const history = useMemo(
    () => trades.filter((t) => t.status !== "pending"),
    [trades]
  );

  const myOfferTotal = useMemo(() => {
    const skinsSum = myInv
      .filter((i) => mySelected.includes(i.id))
      .reduce((s, i) => s + i.skin.price, 0);
    return skinsSum + Math.max(0, senderCoins || 0);
  }, [myInv, mySelected, senderCoins]);

  const theirOfferTotal = useMemo(() => {
    const skinsSum = partnerInv
      .filter((i) => partnerSelected.includes(i.id))
      .reduce((s, i) => s + i.skin.price, 0);
    return skinsSum + Math.max(0, receiverCoins || 0);
  }, [partnerInv, partnerSelected, receiverCoins]);

  const handleSendTrade = async () => {
    if (!user || !selectedPartner || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/trades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: selectedPartner.id,
          senderInventoryIds: mySelected,
          receiverInventoryIds: partnerSelected,
          senderCoins: Math.max(0, Math.floor(senderCoins || 0)),
          receiverCoins: Math.max(0, Math.floor(receiverCoins || 0)),
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      notify(dict.trade.sentToast, "success");
      setMySelected([]);
      setPartnerSelected([]);
      setSenderCoins(0);
      setReceiverCoins(0);
      setNote("");
      await loadMyData();
      setTab("outgoing");
    } finally {
      setSending(false);
    }
  };

  const handleRespond = async (
    tradeId: number,
    action: "accept" | "decline" | "cancel"
  ) => {
    setBusyTradeId(tradeId);
    try {
      const res = await fetch(`/api/trades/${tradeId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error ?? dict.common.error, "error");
        return;
      }
      if (action === "accept") {
        playCoin();
        notify(dict.trade.acceptedToast, "success");
      } else if (action === "decline") {
        notify(dict.trade.declinedToast, "info");
      } else {
        notify(dict.trade.cancelledToast, "info");
      }
      await Promise.all([loadMyData(), refreshUser()]);
    } finally {
      setBusyTradeId(null);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="frost-panel rounded-3xl p-8 space-y-4">
          <ArrowLeftRight className="w-10 h-10 text-sky-300 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-white">
            {dict.trade.title}
          </h1>
          <p className="text-sm text-slate-400">{dict.trade.signInPrompt}</p>
          <button
            type="button"
            onClick={() => openAuthModal("login")}
            className="btn-arctic rounded-xl px-6 py-3 text-xs font-extrabold text-white cursor-pointer"
          >
            {dict.nav.signIn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 lg:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-sky-300 text-xs font-extrabold uppercase tracking-widest mb-1">
            <ArrowLeftRight className="w-4 h-4" />
            P2P CLOUD EXCHANGE
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            {dict.trade.title}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">{dict.trade.subtitle}</p>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-900/80 border border-white/10 p-1 text-xs font-bold self-start">
          <TabBtn
            active={tab === "create"}
            onClick={() => setTab("create")}
            icon={Send}
            label={dict.trade.createTab}
          />
          <TabBtn
            active={tab === "incoming"}
            onClick={() => setTab("incoming")}
            icon={Inbox}
            label={dict.trade.incomingTab}
            badge={incoming.length}
          />
          <TabBtn
            active={tab === "outgoing"}
            onClick={() => setTab("outgoing")}
            icon={ArrowLeftRight}
            label={dict.trade.outgoingTab}
            badge={outgoing.length}
          />
          <TabBtn
            active={tab === "history"}
            onClick={() => setTab("history")}
            icon={Clock}
            label={dict.trade.historyTab}
          />
        </div>
      </div>

      {/* CREATE TRADE */}
      {tab === "create" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Player Roster */}
          <div className="lg:col-span-3 frost-panel rounded-2xl p-4 space-y-3 h-fit">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
              <Users className="w-4 h-4 text-sky-300" />
              {dict.trade.selectPartner}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                placeholder={dict.trade.searchPlayer}
                className="w-full rounded-xl bg-slate-950/75 border border-white/10 pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
              {players.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  {dict.trade.noPlayers}
                </p>
              ) : (
                players.map((p) => {
                  const active = selectedPartner?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPartner(p)}
                      className={cn(
                        "w-full flex items-center gap-2.5 rounded-xl p-2.5 text-left border transition cursor-pointer",
                        active
                          ? "bg-sky-400/20 border-sky-300/50"
                          : "bg-slate-950/60 border-white/8 hover:border-sky-300/25"
                      )}
                    >
                      <MinecraftAvatar slug={p.avatarSkinSlug} size={32} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <p className="text-xs font-bold text-white truncate">
                            {p.username}
                          </p>
                          {(p.role === "owner" || p.role === "admin") && (
                            <RoleBadge role={p.role} compact />
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          {p.inventoryCount} {dict.trade.items}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Two Vaults Composer */}
          <div className="lg:col-span-9 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Your Offer */}
              <div className="frost-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-sky-300">
                    {dict.trade.yourOffer} ({user.username})
                  </span>
                  <span className="text-xs font-bold text-white flex items-center gap-1 tabular-nums">
                    <CoinIcon className="w-3.5 h-3.5" />
                    {formatCoins(myOfferTotal)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 max-h-[290px] overflow-y-auto pr-1 min-h-[160px]">
                  {myInv.length === 0 ? (
                    <p className="col-span-3 text-xs text-slate-500 text-center py-10">
                      {dict.upgrader.emptyInventory}
                    </p>
                  ) : (
                    myInv.map((item) => {
                      const rs = getRarityStyle(item.skin.rarity);
                      const locked = item.lockedInTradeId !== null;
                      const sel = mySelected.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={locked}
                          onClick={() =>
                            setMySelected((prev) =>
                              prev.includes(item.id)
                                ? prev.filter((x) => x !== item.id)
                                : [...prev.slice(-11), item.id]
                            )
                          }
                          className={cn(
                            "relative flex flex-col items-center rounded-xl border p-2 text-center transition cursor-pointer disabled:opacity-40",
                            sel && "ring-2 ring-sky-300"
                          )}
                          style={{
                            background: rs.gradient,
                            borderColor: sel ? "#38BDF8" : rs.border,
                          }}
                        >
                          {sel && (
                            <span className="absolute right-1 top-1 w-4 h-4 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                          {locked && (
                            <Lock className="w-3 h-3 text-amber-300 absolute right-1 top-1" />
                          )}
                          <MinecraftAvatar slug={item.skin.slug} size={38} isometric />
                          <p className="text-[10px] font-bold text-white truncate w-full mt-1">
                            {getLocalizedField(item.skin, locale)}
                          </p>
                          <p className="text-[10px] text-sky-200 tabular-nums">
                            {formatCoins(item.skin.price)}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2">
                  <CoinIcon className="w-4 h-4" />
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    {dict.trade.addCoins}:
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={user.balance}
                    value={senderCoins || ""}
                    onChange={(e) =>
                      setSenderCoins(
                        Math.max(0, Math.min(user.balance, Number(e.target.value) || 0))
                      )
                    }
                    placeholder="0"
                    className="w-full bg-transparent text-right text-xs font-bold text-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              {/* Partner Offer */}
              <div className="frost-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-emerald-300">
                    {dict.trade.theirOffer}
                    {selectedPartner ? ` (${selectedPartner.username})` : ""}
                  </span>
                  <span className="text-xs font-bold text-white flex items-center gap-1 tabular-nums">
                    <CoinIcon className="w-3.5 h-3.5" />
                    {formatCoins(theirOfferTotal)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 max-h-[290px] overflow-y-auto pr-1 min-h-[160px]">
                  {!selectedPartner ? (
                    <p className="col-span-3 text-xs text-slate-500 text-center py-10">
                      {dict.trade.selectPartner}
                    </p>
                  ) : partnerInv.length === 0 ? (
                    <p className="col-span-3 text-xs text-slate-500 text-center py-10">
                      {dict.trade.emptyPartnerInv}
                    </p>
                  ) : (
                    partnerInv.map((item) => {
                      const rs = getRarityStyle(item.skin.rarity);
                      const sel = partnerSelected.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setPartnerSelected((prev) =>
                              prev.includes(item.id)
                                ? prev.filter((x) => x !== item.id)
                                : [...prev.slice(-11), item.id]
                            )
                          }
                          className={cn(
                            "relative flex flex-col items-center rounded-xl border p-2 text-center transition cursor-pointer",
                            sel && "ring-2 ring-emerald-400"
                          )}
                          style={{
                            background: rs.gradient,
                            borderColor: sel ? "#34D399" : rs.border,
                          }}
                        >
                          {sel && (
                            <span className="absolute right-1 top-1 w-4 h-4 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                          <MinecraftAvatar slug={item.skin.slug} size={38} isometric />
                          <p className="text-[10px] font-bold text-white truncate w-full mt-1">
                            {getLocalizedField(item.skin, locale)}
                          </p>
                          <p className="text-[10px] text-emerald-200 tabular-nums">
                            {formatCoins(item.skin.price)}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-slate-950/75 border border-white/10 px-3 py-2">
                  <CoinIcon className="w-4 h-4" />
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    {dict.trade.addCoins}:
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    disabled={!selectedPartner}
                    value={receiverCoins || ""}
                    onChange={(e) =>
                      setReceiverCoins(Math.max(0, Number(e.target.value) || 0))
                    }
                    placeholder="0"
                    className="w-full bg-transparent text-right text-xs font-bold text-white focus:outline-none tabular-nums disabled:opacity-40"
                  />
                </div>
              </div>
            </div>

            {/* Submit Bar */}
            <div className="frost-panel rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-3">
              <input
                type="text"
                maxLength={160}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={dict.trade.notePlaceholder}
                className="w-full flex-1 rounded-xl bg-slate-950/75 border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <button
                type="button"
                disabled={
                  !selectedPartner ||
                  sending ||
                  (mySelected.length === 0 &&
                    partnerSelected.length === 0 &&
                    senderCoins === 0 &&
                    receiverCoins === 0)
                }
                onClick={handleSendTrade}
                className="btn-arctic w-full sm:w-auto rounded-xl px-6 py-2.5 text-xs font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? dict.trade.sending : dict.trade.sendTrade}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TRADE LISTS */}
      {tab !== "create" && (
        <TradeList
          items={
            tab === "incoming"
              ? incoming
              : tab === "outgoing"
              ? outgoing
              : history
          }
          currentUserId={user.id}
          busyTradeId={busyTradeId}
          onRespond={handleRespond}
        />
      )}
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  icon: Icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition cursor-pointer whitespace-nowrap",
        active
          ? "bg-sky-400/20 text-white border border-sky-300/35"
          : "text-slate-400 hover:text-white border border-transparent"
      )}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
      {badge && badge > 0 ? (
        <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-extrabold text-white tabular-nums">
          {badge}
        </span>
      ) : null}
    </button>
  );
}

function TradeList({
  items,
  currentUserId,
  busyTradeId,
  onRespond,
}: {
  items: TradeDTO[];
  currentUserId: number;
  busyTradeId: number | null;
  onRespond: (id: number, action: "accept" | "decline" | "cancel") => void;
}) {
  const { locale, dict } = useApp();

  if (items.length === 0) {
    return (
      <div className="frost-panel rounded-3xl p-12 text-center text-sm text-slate-400">
        {dict.trade.noTrades}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((tr) => {
        const isIncoming = tr.receiverId === currentUserId;
        const senderItems = tr.items.filter((i) => i.side === "sender");
        const receiverItems = tr.items.filter((i) => i.side === "receiver");
        const statusMap = {
          pending: { label: dict.trade.statusPending, cls: "bg-amber-400/20 text-amber-200 border-amber-400/40" },
          accepted: { label: dict.trade.statusAccepted, cls: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40" },
          declined: { label: dict.trade.statusDeclined, cls: "bg-rose-500/20 text-rose-200 border-rose-400/40" },
          cancelled: { label: dict.trade.statusCancelled, cls: "bg-slate-700/60 text-slate-300 border-slate-500/40" },
        };
        const st = statusMap[tr.status];

        return (
          <div key={tr.id} className="frost-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">#{tr.id}</span>
                <MinecraftAvatar slug={tr.senderAvatar} size={24} />
                <span className="font-bold text-white">{tr.senderUsername}</span>
                <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
                <MinecraftAvatar slug={tr.receiverAvatar} size={24} />
                <span className="font-bold text-white">{tr.receiverUsername}</span>
                <span className="text-slate-500">
                  · {formatRelativeTime(tr.createdAt, locale)}
                </span>
              </div>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                  st.cls
                )}
              >
                {st.label}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TradeSideBox
                title={`${tr.senderUsername}`}
                items={senderItems}
                coins={tr.senderCoins}
                highlight="sky"
              />
              <TradeSideBox
                title={`${tr.receiverUsername}`}
                items={receiverItems}
                coins={tr.receiverCoins}
                highlight="emerald"
              />
            </div>

            {tr.note && (
              <p className="rounded-xl bg-slate-950/60 border border-white/8 px-3 py-2 text-xs text-slate-300 italic">
                &ldquo;{tr.note}&rdquo;
              </p>
            )}

            {tr.status === "pending" && (
              <div className="flex flex-wrap justify-end gap-2">
                {isIncoming ? (
                  <>
                    <button
                      type="button"
                      disabled={busyTradeId === tr.id}
                      onClick={() => onRespond(tr.id, "decline")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 px-4 py-2 text-xs font-bold text-rose-200 transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      {dict.trade.decline}
                    </button>
                    <button
                      type="button"
                      disabled={busyTradeId === tr.id}
                      onClick={() => onRespond(tr.id, "accept")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-5 py-2 text-xs font-extrabold text-slate-950 transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      {busyTradeId === tr.id ? "..." : dict.trade.accept}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busyTradeId === tr.id}
                    onClick={() => onRespond(tr.id, "cancel")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 px-4 py-2 text-xs font-bold text-slate-200 transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    {dict.trade.cancel}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TradeSideBox({
  title,
  items,
  coins,
  highlight,
}: {
  title: string;
  items: TradeDTO["items"];
  coins: number;
  highlight: "sky" | "emerald";
}) {
  const { locale } = useApp();
  const total = items.reduce((s, i) => s + i.skin.price, 0) + coins;
  return (
    <div className="rounded-xl bg-slate-950/60 border border-white/10 p-3 space-y-2">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className={highlight === "sky" ? "text-sky-300" : "text-emerald-300"}>
          {title}
        </span>
        <span className="text-white tabular-nums flex items-center gap-1">
          <CoinIcon className="w-3.5 h-3.5" />
          {formatCoins(total)} FC
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((it) => {
          const rs = getRarityStyle(it.skin.rarity);
          return (
            <div
              key={it.id}
              className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px]"
              style={{ background: rs.bg, borderColor: rs.border }}
            >
              <MinecraftAvatar slug={it.skin.slug} size={22} />
              <span className="font-semibold text-white">
                {getLocalizedField(it.skin, locale)}
              </span>
              <span className="text-[10px] text-slate-300 tabular-nums">
                {formatCoins(it.skin.price)}
              </span>
            </div>
          );
        })}
        {coins > 0 && (
          <div className="flex items-center gap-1 rounded-lg bg-sky-400/15 border border-sky-300/35 px-2.5 py-1 text-[11px] font-bold text-sky-200 tabular-nums">
            <CoinIcon className="w-3.5 h-3.5" />+{formatCoins(coins)} FC
          </div>
        )}
        {items.length === 0 && coins === 0 && (
          <span className="text-[11px] text-slate-500">—</span>
        )}
      </div>
    </div>
  );
}
