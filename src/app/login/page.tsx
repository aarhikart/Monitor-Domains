"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { SitevoLogo } from "@/components/brand/SitevoLogo";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      router.push(nextPath.startsWith("/") ? nextPath : "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F5FB] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl p-7 sm:p-9 shadow-card border border-[#EAE8F2]">
        <div className="flex flex-col items-center text-center mb-8">
          <SitevoLogo size="md" />
          <h1 className="mt-6 text-2xl font-extrabold text-[#1B1630]">
            Welcome Back!
          </h1>
          <p className="mt-1.5 text-sm text-[#7D7993]">
            Sign in to monitor your domains &amp; websites
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="sr-only" htmlFor="identifier">
              Email or Phone Number
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="identifier"
                type="text"
                required
                autoComplete="username"
                placeholder="Email or phone number"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-4 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
              />
            </div>
          </div>

          <div>
            <label className="sr-only" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-12 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8A85A0] hover:text-[#1B1630]"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#6E6A85] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-[#D8CBFF] text-[#6332EB] focus:ring-[#6332EB]"
              />
              Remember me
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-semibold text-[#6332EB] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl sitevo-gradient py-3.5 text-sm font-bold text-white shadow-soft hover:opacity-95 disabled:opacity-60 transition mt-2"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-7 text-center text-sm text-[#7D7993]">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-bold text-[#6332EB] hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F5FB]" />}>
      <LoginForm />
    </Suspense>
  );
}
