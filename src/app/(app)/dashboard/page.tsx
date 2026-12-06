"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Globe,
  Plus,
  XCircle,
} from "lucide-react";

interface DashboardData {
  user: { id: string; name: string; email: string };
  summary: {
    totalDomains: number;
    activeDomains: number;
    expiringSoonDomains: number;
    expiredDomains: number;
    totalWebsites: number;
    onlineWebsites: number;
    downWebsites: number;
    pausedWebsites: number;
    unreadNotifications: number;
  };
  upcomingExpirations: Array<{
    id: string;
    domainName: string;
    expirationDate: string;
    daysRemaining: number;
    status: string;
    nextReminderAt: string | null;
  }>;
  recentWebsites: Array<{
    id: string;
    name: string;
    url: string;
    status: string;
    lastResponseTimeMs: number | null;
    lastHttpStatus: number | null;
    lastCheckedAt: string | null;
    monitoringEnabled: boolean;
  }>;
  recentNotifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    read: boolean;
    createdAt: string;
  }>;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function formatToday(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load dashboard.");
        return;
      }
      setData(json);
    } catch {
      setError("Unable to reach server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-12 bg-white rounded-2xl w-2/3" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="h-24 bg-white rounded-2xl" />
          <div className="h-24 bg-white rounded-2xl" />
          <div className="h-24 bg-white rounded-2xl col-span-2 sm:col-span-1" />
        </div>
        <div className="h-56 bg-white rounded-3xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white rounded-3xl p-6 shadow-card border border-[#EAE8F2] text-center">
        <p className="text-sm font-semibold text-rose-600">
          {error || "Could not load dashboard."}
        </p>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-4 rounded-2xl sitevo-gradient px-5 py-2.5 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const { user, summary, upcomingExpirations, recentWebsites, recentNotifications } =
    data;
  const firstName = user.name.split(" ")[0] || user.name;

  return (
    <div className="space-y-5">
      {/* Top Greeting Header matching Screen 04 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1B1630] tracking-tight">
            {getGreeting()}, {firstName}!
          </h1>
          <p className="text-xs sm:text-sm text-[#7D7993] mt-0.5">
            {formatToday()}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/notifications"
            aria-label="View Notifications"
            className="relative w-10 h-10 rounded-full bg-white shadow-soft border border-[#EAE8F2] flex items-center justify-center text-[#5122D0] hover:bg-[#F4F1FF] transition"
          >
            <Bell className="w-5 h-5" />
            {summary.unreadNotifications > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#6332EB] text-white text-[10px] font-bold flex items-center justify-center">
                {summary.unreadNotifications > 9
                  ? "9+"
                  : summary.unreadNotifications}
              </span>
            )}
          </Link>
          <Link
            href="/profile"
            aria-label="Profile"
            className="w-10 h-10 rounded-full sitevo-gradient text-white font-bold text-sm flex items-center justify-center shadow-soft"
          >
            {firstName.slice(0, 1).toUpperCase()}
          </Link>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="flex flex-wrap gap-2.5">
        <Link
          href="/domains?add=1"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#6332EB] text-white px-4 py-2 text-xs font-bold shadow-soft hover:opacity-95 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Domain
        </Link>
        <Link
          href="/websites?add=1"
          className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#1B1630] border border-[#EAE8F2] px-4 py-2 text-xs font-bold shadow-soft hover:bg-[#F4F1FF] transition"
        >
          <Plus className="w-3.5 h-3.5 text-[#6332EB]" />
          Add Website
        </Link>
        <Link
          href="/notifications"
          className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#6E6A85] border border-[#EAE8F2] px-4 py-2 text-xs font-semibold hover:bg-[#F4F1FF] transition"
        >
          <Bell className="w-3.5 h-3.5 text-[#6332EB]" />
          Notifications ({summary.unreadNotifications})
        </Link>
      </div>

      {/* Compact Overview Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2]">
          <p className="text-xs font-medium text-[#7D7993]">Total Domains</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#1B1630]">
            {summary.totalDomains}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2]">
          <p className="text-xs font-medium text-[#7D7993]">Active Domains</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#6332EB]">
            {summary.activeDomains}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2]">
          <p className="text-xs font-medium text-[#7D7993]">Expiring Soon</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-600">
            {summary.expiringSoonDomains}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2]">
          <p className="text-xs font-medium text-[#7D7993]">Websites</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#1B1630]">
            {summary.totalWebsites}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2]">
          <p className="text-xs font-medium text-[#7D7993]">Online</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-600">
            {summary.onlineWebsites}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2]">
          <p className="text-xs font-medium text-[#7D7993]">Down</p>
          <p className="mt-1.5 text-2xl font-extrabold text-rose-600">
            {summary.downWebsites}
          </p>
        </div>
      </div>

      {/* Main Content Two-Column Grid on Desktop, Clean Stacked Cards on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Upcoming Domain Expirations Card (Screen 04 list card style) */}
        <section className="bg-white rounded-3xl p-5 shadow-card border border-[#EAE8F2]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#1B1630]">
              Upcoming Expirations
            </h2>
            <Link
              href="/domains"
              className="inline-flex items-center gap-0.5 text-xs font-bold text-[#6332EB] hover:underline"
            >
              See All
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingExpirations.length === 0 ? (
            <div className="py-8 text-center">
              <div className="mx-auto w-11 h-11 rounded-2xl bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center mb-2.5">
                <Globe className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1B1630]">
                No upcoming expirations yet
              </p>
              <p className="text-xs text-[#7D7993] mt-1">
                Add your domains to track renewal dates &amp; 3-day reminders.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcomingExpirations.map((d) => {
                const urgent = d.daysRemaining <= 3;
                const soon = d.daysRemaining <= 30;
                return (
                  <Link
                    key={d.id}
                    href="/domains"
                    className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-[#F8F7FC] transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          urgent
                            ? "bg-rose-100 text-rose-600"
                            : soon
                            ? "bg-amber-100 text-amber-600"
                            : "bg-[#EAE3FF] text-[#6332EB]"
                        }`}
                      >
                        <CalendarClock className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1B1630] truncate">
                          {d.domainName}
                        </p>
                        <p className="text-xs text-[#7D7993]">
                          Expires {formatShortDate(d.expirationDate)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                        urgent
                          ? "bg-rose-100 text-rose-700"
                          : soon
                          ? "bg-amber-100 text-amber-700"
                          : "bg-[#F4F1FF] text-[#6332EB]"
                      }`}
                    >
                      {d.daysRemaining}d left
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Monitored Websites Card */}
        <section className="bg-white rounded-3xl p-5 shadow-card border border-[#EAE8F2]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#1B1630]">
              Website Uptime
            </h2>
            <Link
              href="/websites"
              className="inline-flex items-center gap-0.5 text-xs font-bold text-[#6332EB] hover:underline"
            >
              See All
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentWebsites.length === 0 ? (
            <div className="py-8 text-center">
              <div className="mx-auto w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5">
                <Activity className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1B1630]">
                No websites monitored yet
              </p>
              <p className="text-xs text-[#7D7993] mt-1">
                Add a URL to monitor uptime and receive instant outage alerts.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentWebsites.map((site) => {
                const isUp = site.status === "online";
                const isSlow = site.status === "slow";
                const isDown = site.status === "down" || site.status === "error";
                return (
                  <Link
                    key={site.id}
                    href={`/websites/${site.id}`}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-[#F8F7FC] transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          isUp
                            ? "bg-emerald-100 text-emerald-600"
                            : isSlow
                            ? "bg-amber-100 text-amber-600"
                            : isDown
                            ? "bg-rose-100 text-rose-600"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {isUp ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : isDown ? (
                          <XCircle className="w-5 h-5" />
                        ) : (
                          <AlertTriangle className="w-5 h-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1B1630] truncate">
                          {site.name}
                        </p>
                        <p className="text-xs text-[#7D7993] truncate">
                          {site.lastResponseTimeMs
                            ? `${site.lastResponseTimeMs} ms`
                            : "Pending check"}{" "}
                          {site.lastHttpStatus ? `• HTTP ${site.lastHttpStatus}` : ""}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
                        isUp
                          ? "bg-emerald-100 text-emerald-700"
                          : isSlow
                          ? "bg-amber-100 text-amber-700"
                          : isDown
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {site.status}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Atmospheric Purple Card + Recent Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <div className="lg:col-span-2 sitevo-hero-gradient rounded-3xl p-6 text-white shadow-card flex flex-col justify-between min-h-[160px]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/70">
              Background Monitor
            </p>
            <h3 className="mt-2 text-lg font-bold leading-snug">
              {summary.downWebsites > 0
                ? `${summary.downWebsites} website${summary.downWebsites > 1 ? "s" : ""} currently experiencing downtime.`
                : summary.expiringSoonDomains > 0
                ? `${summary.expiringSoonDomains} domain${summary.expiringSoonDomains > 1 ? "s" : ""} expiring within 30 days.`
                : "Continuous server-side monitoring active 24/7."}
            </h3>
          </div>
          <div className="mt-5 flex items-center justify-between">
            <span className="text-xs text-white/80">
              3-day domain alerts &amp; uptime checks
            </span>
            <Link
              href={summary.downWebsites > 0 ? "/websites" : "/domains"}
              aria-label="Open monitoring details"
              className="w-10 h-10 rounded-full bg-white text-[#5122D0] flex items-center justify-center shadow-soft hover:scale-105 transition"
            >
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <section className="lg:col-span-3 bg-white rounded-3xl p-5 shadow-card border border-[#EAE8F2]">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-base font-bold text-[#1B1630]">
              Recent Notifications
            </h2>
            <Link
              href="/notifications"
              className="inline-flex items-center gap-0.5 text-xs font-bold text-[#6332EB] hover:underline"
            >
              See All
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentNotifications.length === 0 ? (
            <p className="text-xs text-[#7D7993] py-6 text-center">
              No notifications yet. Alerts will appear here automatically.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentNotifications.slice(0, 4).map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-3 rounded-2xl bg-[#F8F7FC] px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1B1630] flex items-center gap-1.5">
                      {!n.read && (
                        <span className="w-2 h-2 rounded-full bg-[#6332EB] shrink-0" />
                      )}
                      <span className="truncate">{n.title}</span>
                    </p>
                    <p className="text-xs text-[#6E6A85] mt-0.5 line-clamp-2">
                      {n.message}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#8A85A0] shrink-0">
                    {new Date(n.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
