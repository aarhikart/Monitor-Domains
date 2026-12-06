"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  Mail,
  Smartphone,
  XCircle,
} from "lucide-react";

interface NotificationItem {
  id: string;
  type: "domain_expiration" | "website_down" | "website_recovery" | "system";
  title: string;
  message: string;
  read: boolean;
  channels: {
    inApp: boolean;
    email: { sent: boolean; status: string; error?: string };
    push: { sent: boolean; status: string; error?: string };
  };
  createdAt: string;
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "domain_expiration", label: "Domain Expiry" },
  { key: "website_down", label: "Downtime" },
  { key: "website_recovery", label: "Recovered" },
];

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filter !== "all") params.set("type", filter);
      const res = await fetch(`/api/notifications?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      setItems(json.notifications || []);
      setUnreadCount(json.unreadCount || 0);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    await loadNotifications();
  }

  async function markOneRead(id: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationIds: [id] }),
    });
    await loadNotifications();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1B1630]">
            Notifications
          </h1>
          <p className="text-xs sm:text-sm text-[#7D7993]">
            {unreadCount} unread alert{unreadCount === 1 ? "" : "s"}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-white border border-[#EAE8F2] px-3.5 py-2 text-xs font-bold text-[#6332EB] shadow-soft hover:bg-[#F4F1FF]"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
              filter === f.key
                ? "bg-[#6332EB] text-white shadow-soft"
                : "bg-white text-[#6E6A85] border border-[#EAE8F2]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-24 bg-white rounded-3xl" />
          <div className="h-24 bg-white rounded-3xl" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center shadow-card border border-[#EAE8F2]">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center mb-3">
            <Bell className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-[#1B1630]">
            No notifications yet
          </h2>
          <p className="text-xs text-[#7D7993] mt-1">
            Domain 3-day reminders and website outage alerts will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            const isExpiry = n.type === "domain_expiration";
            const isDown = n.type === "website_down";
            const isRecovery = n.type === "website_recovery";

            return (
              <div
                key={n.id}
                onClick={() => !n.read && markOneRead(n.id)}
                className={`bg-white rounded-3xl p-4 sm:p-5 shadow-card border transition cursor-pointer ${
                  n.read ? "border-[#EAE8F2]" : "border-[#6332EB]/40 bg-[#FDFCFF]"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isExpiry
                        ? "bg-amber-100 text-amber-600"
                        : isDown
                        ? "bg-rose-100 text-rose-600"
                        : isRecovery
                        ? "bg-emerald-100 text-emerald-600"
                        : "bg-[#EAE3FF] text-[#6332EB]"
                    }`}
                  >
                    {isExpiry ? (
                      <CalendarClock className="w-5 h-5" />
                    ) : isDown ? (
                      <XCircle className="w-5 h-5" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#1B1630] flex items-center gap-2">
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-[#6332EB] shrink-0" />
                        )}
                        {n.title}
                      </h3>
                      <span className="text-[11px] text-[#8A85A0] shrink-0">
                        {new Date(n.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-[#4B4660] mt-1 leading-relaxed">
                      {n.message}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F2F8] text-[#6E6A85] px-2.5 py-0.5 font-semibold">
                        <Mail className="w-3 h-3" />
                        Email:{" "}
                        {n.channels.email.status === "sent"
                          ? "Sent"
                          : n.channels.email.status === "failed"
                          ? "Failed"
                          : n.channels.email.status}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F2F8] text-[#6E6A85] px-2.5 py-0.5 font-semibold">
                        <Smartphone className="w-3 h-3" />
                        Push: {n.channels.push.status}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
