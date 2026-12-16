"use client";

import type { SkinDTO } from "@/lib/types";
import { useApp } from "./AppProvider";
import { MinecraftSkin3D } from "./MinecraftSkin3D";
import { CoinIcon } from "./CoinIcon";
import { formatCoins, getLocalizedField, getRarityStyle } from "@/lib/utils";
import { Move, Snowflake, X } from "lucide-react";

export function SkinInspectModal({
  skin,
  chance,
  onClose,
}: {
  skin: SkinDTO | null;
  chance?: number;
  onClose: () => void;
}) {
  const { locale, dict } = useApp();
  if (!skin) return null;
  const rs = getRarityStyle(skin.rarity);

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="frost-panel relative w-full max-w-sm rounded-3xl p-6 text-center animate-pop-reveal overflow-hidden"
        style={{ borderColor: rs.border, boxShadow: rs.glow }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full blur-3xl opacity-35"
          style={{ background: rs.color }}
        />

        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 rounded-xl p-1.5 bg-slate-900/70 text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative z-10 flex items-center justify-center gap-2 mb-1">
          <span
            className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest border"
            style={{
              background: rs.badgeBg,
              borderColor: rs.border,
              color: rs.color,
            }}
          >
            {rs.label[locale]}
          </span>
          {skin.isWinter && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/15 border border-sky-300/30 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
              <Snowflake className="w-2.5 h-2.5" />
              {skin.collection}
            </span>
          )}
        </div>

        <h3 className="relative z-10 font-display text-2xl font-bold text-white mt-2">
          {getLocalizedField(skin, locale)}
        </h3>

        <div className="relative z-10 flex justify-center my-4">
          <MinecraftSkin3D
            slug={skin.slug}
            scale={1.45}
            interactive
            spin="turntable"
            animate
            showPedestal
            glowColor={rs.color}
          />
        </div>

        <p className="relative z-10 inline-flex items-center gap-1.5 text-[11px] text-slate-400 mb-4">
          <Move className="w-3 h-3 text-sky-300" />
          {dict.cases.dragToRotate}
        </p>

        <div className="relative z-10 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-950/70 border border-white/10 py-2.5 px-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">
              {dict.currencyFull}
            </p>
            <p className="font-display text-base font-extrabold text-white flex items-center justify-center gap-1 mt-0.5 tabular-nums">
              <CoinIcon className="w-4 h-4" />
              {formatCoins(skin.price)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-950/70 border border-white/10 py-2.5 px-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">
              {chance !== undefined ? dict.cases.chance : "Collection"}
            </p>
            <p className="font-display text-base font-extrabold text-sky-200 mt-0.5 tabular-nums">
              {chance !== undefined ? `${chance.toFixed(2)}%` : skin.collection}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
