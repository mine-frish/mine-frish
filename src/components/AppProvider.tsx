"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Locale } from "@/db/schema";
import type { PublicUser } from "@/lib/auth";
import { getDict, type Dictionary } from "@/lib/i18n";
import { isSoundMuted, setSoundMuted } from "@/lib/sound";
import { CheckCircle2, Crown, Info, X, XCircle } from "lucide-react";

interface Toast {
  id: number;
  message: string;
  type: "info" | "success" | "error" | "owner";
}

interface AppContextValue {
  user: PublicUser | null;
  setUser: React.Dispatch<React.SetStateAction<PublicUser | null>>;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  locale: Locale;
  setLocale: (loc: Locale) => Promise<void>;
  dict: Dictionary;
  snowEnabled: boolean;
  toggleSnow: () => void;
  muted: boolean;
  toggleMute: () => void;
  authModal: "login" | "register" | null;
  openAuthModal: (mode: "login" | "register") => void;
  closeAuthModal: () => void;
  promoModalOpen: boolean;
  setPromoModalOpen: (open: boolean) => void;
  notify: (message: string, type?: Toast["type"]) => void;
  dropTick: number;
  triggerDropsRefresh: () => void;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function enforceLocale(loc: string | null | undefined, isOwner: boolean): Locale {
  if (loc === "uk" && isOwner) return "uk";
  if (loc === "en") return "en";
  return "ru";
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [localeState, setLocaleState] = useState<Locale>("ru");
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [muted, setMuted] = useState(false);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dropTick, setDropTick] = useState(0);

  const isOwner = user?.role === "owner";

  const notify = useCallback((message: string, type: Toast["type"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === "owner" ? 6500 : 3800);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const fetched: PublicUser | null = data.user ?? null;
      setUser(fetched);
      if (fetched) {
        const allowed = enforceLocale(fetched.locale, fetched.role === "owner");
        setLocaleState(allowed);
        window.localStorage.setItem("mf_locale", allowed);
      } else {
        const saved = window.localStorage.getItem("mf_locale");
        setLocaleState(enforceLocale(saved, false));
      }
    } catch {
      // ignore network hiccup
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const savedSnow = window.localStorage.getItem("mf_snow");
      if (savedSnow === "0") setSnowEnabled(false);
      setMuted(isSoundMuted());
      const savedLoc = window.localStorage.getItem("mf_locale");
      setLocaleState(enforceLocale(savedLoc, false));
      void refreshUser();
    }, 0);
    return () => window.clearTimeout(t);
  }, [refreshUser]);

  const effectiveLocale: Locale = enforceLocale(localeState, isOwner);

  useEffect(() => {
    document.documentElement.lang = effectiveLocale;
    if (!isOwner && window.localStorage.getItem("mf_locale") === "uk") {
      window.localStorage.setItem("mf_locale", "ru");
    }
  }, [effectiveLocale, isOwner]);

  const setLocale = useCallback(
    async (loc: Locale) => {
      if (loc === "uk" && user?.role !== "owner") {
        return;
      }
      setLocaleState(loc);
      window.localStorage.setItem("mf_locale", loc);
      if (user) {
        try {
          const res = await fetch("/api/user/locale", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ locale: loc }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.user) setUser(data.user);
          } else {
            const fallback = enforceLocale(user.locale, user.role === "owner");
            setLocaleState(fallback);
          }
        } catch {
          // ignore
        }
      }
    },
    [user]
  );

  const toggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      window.localStorage.setItem("mf_snow", next ? "1" : "0");
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      return next;
    });
  }, []);

  const triggerDropsRefresh = useCallback(() => {
    setDropTick((t) => t + 1);
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setLocaleState((prev) => (prev === "uk" ? "ru" : prev));
    window.localStorage.setItem(
      "mf_locale",
      localeState === "uk" ? "ru" : localeState
    );
  }, [localeState]);

  const dict = useMemo(() => getDict(effectiveLocale), [effectiveLocale]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      setUser,
      authLoading,
      refreshUser,
      locale: effectiveLocale,
      setLocale,
      dict,
      snowEnabled,
      toggleSnow,
      muted,
      toggleMute,
      authModal,
      openAuthModal: (mode) => setAuthModal(mode),
      closeAuthModal: () => setAuthModal(null),
      promoModalOpen,
      setPromoModalOpen,
      notify,
      dropTick,
      triggerDropsRefresh,
      logout,
    }),
    [
      user,
      authLoading,
      refreshUser,
      effectiveLocale,
      setLocale,
      dict,
      snowEnabled,
      toggleSnow,
      muted,
      toggleMute,
      authModal,
      promoModalOpen,
      notify,
      dropTick,
      triggerDropsRefresh,
      logout,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {/* Frost Toast Stack */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto animate-drop-in flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-2xl border backdrop-blur-xl"
            style={{
              background:
                t.type === "owner"
                  ? "linear-gradient(135deg, rgba(120,53,15,0.92), rgba(20,34,59,0.95))"
                  : t.type === "error"
                  ? "rgba(69, 10, 26, 0.94)"
                  : t.type === "success"
                  ? "rgba(6, 55, 45, 0.94)"
                  : "rgba(14, 23, 41, 0.94)",
              borderColor:
                t.type === "owner"
                  ? "rgba(251, 191, 36, 0.65)"
                  : t.type === "error"
                  ? "rgba(251, 113, 133, 0.5)"
                  : t.type === "success"
                  ? "rgba(52, 211, 153, 0.5)"
                  : "rgba(125, 211, 252, 0.35)",
            }}
          >
            {t.type === "owner" && (
              <Crown className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            )}
            {t.type === "success" && (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            )}
            {t.type === "error" && (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            {t.type === "info" && (
              <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 text-slate-100 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
