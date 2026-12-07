"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, Coffee, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SHOW_DEMO_LOGIN =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal");
        setShakeKey((k) => k + 1);
        setLoading(false);
        return;
      }

      if (data.user.role === "OWNER") {
        router.push("/owner/dashboard");
      } else {
        router.push("/pos");
      }
      router.refresh();
    } catch {
      setError("Koneksi terputus, coba lagi");
      setShakeKey((k) => k + 1);
      setLoading(false);
    }
  }

  function fillDemo(role: "CASHIER" | "OWNER") {
    if (role === "OWNER") {
      setUsername("owner");
      setPassword("owner123");
    } else {
      setUsername("brian");
      setPassword("kasir123");
    }
    setError(null);
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center px-4 py-12">
      <motion.div
        key={shakeKey}
        initial={{ opacity: 0, y: 10 }}
        animate={
          error
            ? { opacity: 1, y: 0, x: [0, -6, 6, -4, 4, 0] }
            : { opacity: 1, y: 0, x: 0 }
        }
        transition={{ duration: error ? 0.28 : 0.3, ease: EASE_OUT }}
        className="floating-glass-modal w-full max-w-[410px] rounded-[28px] p-7 text-white sm:p-8"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/monokrom-logo-full.png"
            alt="Monokrom Coffee Space"
            width={192}
            height={101}
            className="mb-2 h-auto w-44 select-none drop-shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
          />
          <p className="mt-1 text-xs text-white/65">
            Jl. Perwira No. 7, Cilacap Tengah
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="mb-1.5 block text-xs font-medium text-white/80"
            >
              Username
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50"
                strokeWidth={1.6}
              />
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                autoComplete="username"
                required
                className="h-11 w-full rounded-xl border border-white/20 bg-white/[0.09] pl-10 pr-3 text-sm text-white placeholder-white/45 outline-none transition-colors focus:border-amber-400/80 focus:bg-white/[0.14]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-medium text-white/80"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50"
                strokeWidth={1.6}
              />
              <input
                id="login-password"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                required
                className="h-11 w-full rounded-xl border border-white/20 bg-white/[0.09] pl-10 pr-10 text-sm text-white placeholder-white/45 outline-none transition-colors focus:border-amber-400/80 focus:bg-white/[0.14]"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label="Tampilkan atau sembunyikan password"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-white/55 transition-colors hover:text-white"
              >
                {showPass ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.6} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.6} />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-400/35 bg-red-500/20 px-3 py-2 text-xs font-medium text-red-200">
              {error}
            </div>
          )}

          <button
            disabled={loading}
            type="submit"
            className="ethereal-hero-mint flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition-transform duration-150 active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#1c1306] border-t-transparent" />
            ) : (
              <>
                Masuk
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </>
            )}
          </button>
        </form>

        {SHOW_DEMO_LOGIN && (
          <div className="mt-6 border-t border-white/15 pt-4">
            <p className="mb-2.5 text-center text-xs text-white/55">Akun demo</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("CASHIER")}
                className="flex h-9 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/[0.16] active:scale-[0.98]"
              >
                <Coffee className="h-3.5 w-3.5 text-amber-300" strokeWidth={1.6} />
                <span>Kasir (Brian)</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("OWNER")}
                className="flex h-9 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 text-xs font-medium text-white/90 transition-colors hover:bg-white/[0.16] active:scale-[0.98]"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" strokeWidth={1.6} />
                <span>Owner</span>
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </main>
  );
}
