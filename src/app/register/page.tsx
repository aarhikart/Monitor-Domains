"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import { SitevoLogo } from "@/components/brand/SitevoLogo";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      router.push("/dashboard");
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
        <div className="flex flex-col items-center text-center mb-7">
          <SitevoLogo size="md" />
          <h1 className="mt-5 text-2xl font-extrabold text-[#1B1630]">
            Create Your Account
          </h1>
          <p className="mt-1.5 text-sm text-[#7D7993]">
            Start monitoring your domains and websites
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <User className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              minLength={2}
              autoComplete="name"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-4 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
            />
          </div>

          <div className="relative">
            <Phone className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              required
              autoComplete="tel"
              placeholder="Phone number (e.g. +1 555 234 5678)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-4 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
            />
          </div>

          <div className="relative">
            <Mail className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl bg-[#F3F2F8] pl-12 pr-4 py-3.5 text-sm text-[#1B1630] placeholder:text-[#8A85A0] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30 focus:bg-white transition"
            />
          </div>

          <div className="relative">
            <Lock className="w-5 h-5 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Password (min. 8 characters)"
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

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl sitevo-gradient py-3.5 text-sm font-bold text-white shadow-soft hover:opacity-95 disabled:opacity-60 transition mt-2"
          >
            {loading ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <p className="mt-7 text-center text-sm text-[#7D7993]">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-[#6332EB] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
