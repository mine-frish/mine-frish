import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Locale, SkinRarity } from "@/db/schema";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCoins(amount: number): string {
  return new Intl.NumberFormat("en-US").format(Math.max(0, Math.round(amount)));
}

export function formatCountdown(targetIso: string | Date | null, nowMs: number): string | null {
  if (!targetIso) return null;
  const target = typeof targetIso === "string" ? new Date(targetIso).getTime() : targetIso.getTime();
  const diff = target - nowMs;
  if (diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function isCaseCurrentlyOpen(c: {
  isOpen: boolean;
  isWinterEvent: boolean;
  eventClosesAt: string | Date | null;
}): boolean {
  if (!c.isOpen) return false;
  if (c.eventClosesAt) {
    const closes =
      typeof c.eventClosesAt === "string"
        ? new Date(c.eventClosesAt).getTime()
        : c.eventClosesAt.getTime();
    if (closes <= Date.now()) return false;
  }
  return true;
}

export interface RarityStyle {
  label: Record<Locale, string>;
  color: string;
  bg: string;
  border: string;
  glow: string;
  badgeBg: string;
  gradient: string;
  order: number;
}

export const RARITY_STYLES: Record<SkinRarity, RarityStyle> = {
  common: {
    label: { en: "Common", ru: "Обычный", uk: "Звичайний" },
    color: "#94A3B8",
    bg: "rgba(148, 163, 184, 0.08)",
    border: "rgba(148, 163, 184, 0.28)",
    glow: "0 0 22px rgba(148, 163, 184, 0.22)",
    badgeBg: "rgba(148, 163, 184, 0.16)",
    gradient: "linear-gradient(180deg, rgba(148,163,184,0.03) 0%, rgba(148,163,184,0.18) 100%)",
    order: 1,
  },
  uncommon: {
    label: { en: "Uncommon", ru: "Необычный", uk: "Незвичайний" },
    color: "#38BDF8",
    bg: "rgba(56, 189, 248, 0.09)",
    border: "rgba(56, 189, 248, 0.34)",
    glow: "0 0 24px rgba(56, 189, 248, 0.28)",
    badgeBg: "rgba(56, 189, 248, 0.18)",
    gradient: "linear-gradient(180deg, rgba(56,189,248,0.03) 0%, rgba(56,189,248,0.22) 100%)",
    order: 2,
  },
  rare: {
    label: { en: "Rare", ru: "Редкий", uk: "Рідкісний" },
    color: "#60A5FA",
    bg: "rgba(96, 165, 250, 0.1)",
    border: "rgba(96, 165, 250, 0.42)",
    glow: "0 0 26px rgba(96, 165, 250, 0.35)",
    badgeBg: "rgba(96, 165, 250, 0.2)",
    gradient: "linear-gradient(180deg, rgba(96,165,250,0.04) 0%, rgba(96,165,250,0.26) 100%)",
    order: 3,
  },
  epic: {
    label: { en: "Epic", ru: "Эпический", uk: "Епічний" },
    color: "#A78BFA",
    bg: "rgba(167, 139, 250, 0.11)",
    border: "rgba(167, 139, 250, 0.46)",
    glow: "0 0 30px rgba(167, 139, 250, 0.42)",
    badgeBg: "rgba(167, 139, 250, 0.22)",
    gradient: "linear-gradient(180deg, rgba(167,139,250,0.05) 0%, rgba(167,139,250,0.3) 100%)",
    order: 4,
  },
  legendary: {
    label: { en: "Legendary", ru: "Легендарный", uk: "Легендарний" },
    color: "#F472B6",
    bg: "rgba(244, 114, 182, 0.12)",
    border: "rgba(244, 114, 182, 0.5)",
    glow: "0 0 34px rgba(244, 114, 182, 0.48)",
    badgeBg: "rgba(244, 114, 182, 0.24)",
    gradient: "linear-gradient(180deg, rgba(244,114,182,0.06) 0%, rgba(244,114,182,0.34) 100%)",
    order: 5,
  },
  mythic: {
    label: { en: "Mythic", ru: "Мифический", uk: "Міфічний" },
    color: "#FBBF24",
    bg: "rgba(251, 191, 36, 0.14)",
    border: "rgba(251, 191, 36, 0.58)",
    glow: "0 0 40px rgba(251, 191, 36, 0.58)",
    badgeBg: "rgba(251, 191, 36, 0.26)",
    gradient: "linear-gradient(180deg, rgba(251,191,36,0.07) 0%, rgba(251,191,36,0.38) 100%)",
    order: 6,
  },
};

export function getRarityStyle(rarity: string): RarityStyle {
  return RARITY_STYLES[(rarity as SkinRarity) ?? "common"] ?? RARITY_STYLES.common;
}

export function getLocalizedField(
  item: { name: string; nameRu?: string | null; nameUk?: string | null },
  locale: Locale
): string {
  if (locale === "uk" && item.nameUk) return item.nameUk;
  if (locale === "ru" && item.nameRu) return item.nameRu;
  return item.name;
}

export function getLocalizedDesc(
  item: { description?: string | null; descriptionRu?: string | null; descriptionUk?: string | null },
  locale: Locale
): string {
  if (locale === "uk" && item.descriptionUk) return item.descriptionUk;
  if (locale === "ru" && item.descriptionRu) return item.descriptionRu;
  return item.description ?? "";
}

export const XP_PER_TIER = 500;
export const MAX_BP_TIER = 20;
export const BP_PREMIUM_PRICE = 12000;
export const BP_TIER_SKIP_PRICE = 1200;

export function getTierFromXp(xp: number): {
  tier: number;
  currentTierXp: number;
  nextTierXp: number;
  progress: number;
} {
  const safeXp = Math.max(0, xp);
  const rawTier = Math.floor(safeXp / XP_PER_TIER);
  const tier = Math.min(MAX_BP_TIER, rawTier);
  const currentTierXp = tier >= MAX_BP_TIER ? XP_PER_TIER : safeXp % XP_PER_TIER;
  return {
    tier,
    currentTierXp,
    nextTierXp: XP_PER_TIER,
    progress: tier >= MAX_BP_TIER ? 100 : Math.min(100, (currentTierXp / XP_PER_TIER) * 100),
  };
}

export function formatRelativeTime(iso: string, locale: Locale): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return locale === "uk" ? "щойно" : locale === "ru" ? "только что" : "just now";
  if (diffSec < 60) return `${diffSec}${locale === "en" ? "s" : "с"}`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}${locale === "en" ? "m" : locale === "uk" ? "хв" : "м"}`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}${locale === "en" ? "h" : locale === "uk" ? "год" : "ч"}`;
  const day = Math.floor(hr / 24);
  return `${day}${locale === "en" ? "d" : "д"}`;
}
