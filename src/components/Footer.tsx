"use client";

import Link from "next/link";
import { useApp } from "./AppProvider";
import { MineFrishLogo } from "./CoinIcon";
import { Snowflake } from "lucide-react";

export function Footer() {
  const { dict } = useApp();
  return (
    <footer className="relative z-10 mt-16 border-t border-sky-200/10 bg-[#060b14]/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 lg:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex items-center gap-2.5">
          <MineFrishLogo className="w-6 h-6" />
          <span className="font-display font-bold text-slate-200 tracking-wide">
            MINE FRISH
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/10 border border-sky-300/20 px-2 py-0.5 text-[10px] text-sky-300">
            <Snowflake className="w-2.5 h-2.5" />
            {dict.seasonBadge}
          </span>
        </div>

        <div className="flex items-center gap-5">
          <Link href="/" className="hover:text-white transition">
            {dict.nav.cases}
          </Link>
          <Link href="/upgrader" className="hover:text-white transition">
            {dict.nav.upgrader}
          </Link>
          <Link href="/battlepass" className="hover:text-white transition">
            {dict.nav.battlepass}
          </Link>
          <Link href="/trade" className="hover:text-white transition">
            {dict.nav.trade}
          </Link>
        </div>

        <p className="text-[11px] text-slate-500 text-center sm:text-right">
          {dict.virtualNote}
        </p>
      </div>
    </footer>
  );
}
