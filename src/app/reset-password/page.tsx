"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail } from "lucide-react";
import { SitevoLogo } from "@/components/brand/SitevoLogo";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const urlToken = searchParams.get("token") || "";

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          otp: urlToken ? undefined : otp,
          token: urlToken || undefined,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Password reset failed.");
        return;
      }
      setSuccess(data.message);
      setTimeout(() => router.push("/login"), 1400);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F5FB] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl p-7 sm:p-9 shadow-card border border-[#EAE8F2]">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D7993] hover:text-[#1B1630] mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>

        <div className="flex flex-col items-center text-center mb-7">
          <SitevoLogo size="md" />
          <h1 className="mt-5 text-2xl font-extrabold text-[#1B1630]">
            Reset Password
          </h1>
          <p className="mt-1.5 text-sm text-[#7D7993]">
            {urlToken
              ? "Choose a strong new password for your account"
              : "Enter the 6-digit code sent to your email"}
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <Mail className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-4 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
            />
          </div>

          {!urlToken && (
            <div className="relative">
              <KeyRound className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit OTP code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-4 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] tracking-widest focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
              />
            </div>
          )}

          <div className="relative">
            <Lock className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              placeholder="New password (min. 8 characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-12 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8A85A0]"
            >
              {showPassword ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl sitevo-gradient py-3.5 text-sm font-bold text-white shadow-soft hover:opacity-95 disabled:opacity-60 transition"
          >
            {loading ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F6F5FB]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
