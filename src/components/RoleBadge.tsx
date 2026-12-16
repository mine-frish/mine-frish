"use client";

import type { UserRole } from "@/db/schema";
import { Crown, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "./AppProvider";

export function RoleBadge({
  role,
  compact = false,
  className,
}: {
  role: UserRole;
  compact?: boolean;
  className?: string;
}) {
  const { dict } = useApp();

  if (role === "owner") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 font-semibold uppercase tracking-wider whitespace-nowrap",
          compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]",
          className
        )}
      >
        <Crown className={compact ? "w-2.5 h-2.5" : "w-3 h-3"} />
        {!compact && dict.profile.roleOwner}
      </span>
    );
  }

  if (role === "admin") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full bg-sky-400/20 border border-sky-400/45 text-sky-300 font-semibold uppercase tracking-wider whitespace-nowrap",
          compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]",
          className
        )}
      >
        <ShieldCheck className={compact ? "w-2.5 h-2.5" : "w-3 h-3"} />
        {!compact && dict.profile.roleAdmin}
      </span>
    );
  }

  if (compact) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-slate-700/50 border border-slate-600/40 text-slate-300 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        className
      )}
    >
      {dict.profile.roleUser}
    </span>
  );
}
