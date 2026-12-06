"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Globe,
  Home,
  LogOut,
  Plus,
  User,
  X,
} from "lucide-react";
import { SitevoLogo } from "@/components/brand/SitevoLogo";

interface AppShellProps {
  children: React.ReactNode;
  unreadCount?: number;
  userName?: string;
}

export function AppShell({
  children,
  unreadCount = 0,
  userName = "User",
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [quickOpen, setQuickOpen] = useState(false);

  const navItems = [
    { href: "/dashboard", label: "Home", icon: Home },
    { href: "/domains", label: "Domains", icon: Globe },
    { href: "/websites", label: "Websites", icon: Activity },
    { href: "/notifications", label: "Alerts", icon: Bell },
    { href: "/profile", label: "Profile", icon: User },
  ];

  const mobileLeft = [
    { href: "/dashboard", label: "Home", icon: Home },
    { href: "/domains", label: "Domains", icon: Globe },
  ];

  const mobileRight = [
    { href: "/websites", label: "Websites", icon: Activity },
    { href: "/profile", label: "Profile", icon: User },
  ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F6F5FB] flex flex-col md:flex-row">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#EAE8F2] px-4 py-6 z-30">
        <Link href="/dashboard" className="px-2 mb-8">
          <SitevoLogo size="sm" showTagline />
        </Link>

        <button
          type="button"
          onClick={() => setQuickOpen(true)}
          className="mb-6 w-full flex items-center justify-center gap-2 rounded-2xl sitevo-gradient px-4 py-3 text-sm font-semibold text-white shadow-soft hover:opacity-95 transition"
        >
          <Plus className="w-4 h-4" />
          Quick Add
        </button>

        <nav className="flex-1 space-y-1.5">
          {navItems.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? "bg-[#F4F1FF] text-[#6332EB]"
                    : "text-[#6E6A85] hover:bg-[#F8F7FC] hover:text-[#1B1630]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5" />
                  {item.label}
                </span>
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#6332EB] text-white text-[11px] font-bold">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#EAE8F2] space-y-2">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-9 h-9 rounded-full sitevo-gradient text-white flex items-center justify-center text-sm font-bold shrink-0">
              {userName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#1B1630] truncate">
                {userName}
              </p>
              <p className="text-xs text-[#7D7993]">Sitevo Account</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium text-[#7D7993] hover:bg-rose-50 hover:text-rose-600 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar matching reference layout */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EAE8F2] safe-bottom"
      >
        <div className="max-w-lg mx-auto px-3 h-16 flex items-center justify-around relative">
          {mobileLeft.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 min-w-[56px] py-1 text-[11px] font-semibold transition ${
                  active ? "text-[#6332EB]" : "text-[#8A85A0]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Center Elevated + FAB */}
          <div className="-mt-7">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              aria-label="Quick Add Domain or Website"
              className="w-14 h-14 rounded-full sitevo-gradient text-white shadow-fab flex items-center justify-center border-4 border-[#F6F5FB] active:scale-95 transition"
            >
              <Plus className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>

          {mobileRight.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 min-w-[56px] py-1 text-[11px] font-semibold transition ${
                  active ? "text-[#6332EB]" : "text-[#8A85A0]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Quick Add Sheet / Modal */}
      {quickOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-card animate-in">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#1B1630]">Quick Add</h2>
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                className="w-8 h-8 rounded-full bg-[#F3F2F8] text-[#7D7993] flex items-center justify-center hover:text-[#1B1630]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  if (pathname === "/domains") {
                    window.dispatchEvent(new CustomEvent("sitevo:open-add-domain"));
                  } else {
                    router.push("/domains?add=1");
                  }
                }}
                className="w-full flex items-center gap-3.5 p-4 rounded-2xl bg-[#F8F7FC] hover:bg-[#F4F1FF] border border-[#EAE8F2] text-left transition"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#EAE3FF] text-[#6332EB] flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1B1630]">Add Domain</p>
                  <p className="text-xs text-[#7D7993]">
                    Auto-detect expiration &amp; set 3-day alert
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setQuickOpen(false);
                  if (pathname === "/websites") {
                    window.dispatchEvent(new CustomEvent("sitevo:open-add-website"));
                  } else {
                    router.push("/websites?add=1");
                  }
                }}
                className="w-full flex items-center gap-3.5 p-4 rounded-2xl bg-[#F8F7FC] hover:bg-[#F4F1FF] border border-[#EAE8F2] text-left transition"
              >
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#1B1630]">Add Website</p>
                  <p className="text-xs text-[#7D7993]">
                    Monitor uptime, speed &amp; outage alerts
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
