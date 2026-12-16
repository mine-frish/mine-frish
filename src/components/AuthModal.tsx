"use client";

import React, { useState } from "react";
import { useApp } from "./AppProvider";
import { MineFrishLogo } from "./CoinIcon";
import { Lock, Sparkles, User, X } from "lucide-react";

export function AuthModal() {
  const { authModal, closeAuthModal, openAuthModal, setUser, dict, notify } = useApp();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!authModal) return null;

  const isRegister = authModal === "register";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? dict.common.error);
        return;
      }
      setUser(data.user);
      setUsername("");
      setPassword("");
      closeAuthModal();
      notify(
        isRegister
          ? `${dict.brand} · +5,000 FC!`
          : `${dict.auth.loginTitle}, ${data.user.username}!`,
        "success"
      );
    } catch {
      setError(dict.common.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
      <div className="frost-panel relative w-full max-w-md rounded-2xl p-6 sm:p-7 animate-pop-reveal">
        <button
          type="button"
          onClick={() => {
            setError("");
            closeAuthModal();
          }}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <MineFrishLogo className="w-10 h-10" />
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {isRegister ? dict.auth.registerTitle : dict.auth.loginTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isRegister ? dict.auth.registerSub : dict.auth.loginSub}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              {dict.auth.username}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-sky-400/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                minLength={3}
                maxLength={24}
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={dict.auth.usernamePlaceholder}
                className="w-full rounded-xl bg-slate-950/70 border border-sky-300/20 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              {dict.auth.password}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-sky-400/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={4}
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={dict.auth.passwordPlaceholder}
                className="w-full rounded-xl bg-slate-950/70 border border-sky-300/20 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-arctic w-full rounded-xl py-3 text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            {isRegister && <Sparkles className="w-4 h-4" />}
            {loading
              ? dict.common.loading
              : isRegister
              ? dict.auth.submitRegister
              : dict.auth.submitLogin}
          </button>
        </form>

        <div className="mt-4 pt-4 border-t border-white/10 text-center space-y-2">
          <button
            type="button"
            onClick={() => {
              setError("");
              openAuthModal(isRegister ? "login" : "register");
            }}
            className="text-xs font-medium text-sky-300 hover:text-sky-200 transition cursor-pointer"
          >
            {isRegister ? dict.auth.switchToLogin : dict.auth.switchToRegister}
          </button>
          <p className="text-[11px] text-slate-500">{dict.auth.noEmailNote}</p>
        </div>
      </div>
    </div>
  );
}
