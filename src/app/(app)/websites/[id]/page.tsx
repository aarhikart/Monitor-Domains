"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { StatusRing } from "@/components/ui/StatusRing";

interface WebsiteDetailResponse {
  website: {
    id: string;
    name: string;
    url: string;
    monitoringEnabled: boolean;
    intervalMinutes: number;
    slowThresholdMs: number;
    status: string;
    lastCheckedAt: string | null;
    lastSuccessfulCheckAt: string | null;
    lastFailedCheckAt: string | null;
    lastResponseTimeMs: number | null;
    lastHttpStatus: number | null;
    lastError: string | null;
  };
  stats: {
    uptimePercent: number | null;
    avgResponseMs: number | null;
    totalChecks: number;
  };
  history: Array<{
    id: string;
    checkedAt: string;
    status: "online" | "slow" | "http_error" | "timeout" | "unreachable";
    responseTimeMs: number | null;
    httpStatus: number | null;
    errorMessage: string | null;
    confirmed: boolean;
  }>;
  outages: Array<{
    id: string;
    startedAt: string;
    endedAt: string | null;
    durationSeconds: number | null;
    isOngoing: boolean;
    reason: string;
  }>;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(sec?: number | null): string {
  if (!sec && sec !== 0) return "Ongoing";
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export default function WebsiteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<WebsiteDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [tab, setTab] = useState<"history" | "outages">("history");

  const loadDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/websites/${id}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleCheckNow() {
    setChecking(true);
    try {
      await fetch(`/api/websites/${id}/check`, { method: "POST" });
      await loadDetail();
    } finally {
      setChecking(false);
    }
  }

  async function handleTogglePause() {
    if (!data) return;
    await fetch(`/api/websites/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        monitoringEnabled: !data.website.monitoringEnabled,
      }),
    });
    await loadDetail();
  }

  if (loading) {
    return <div className="h-72 bg-white rounded-3xl animate-pulse" />;
  }

  if (!data) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center shadow-card">
        <p className="text-sm font-semibold text-rose-600">
          Website not found.
        </p>
        <Link
          href="/websites"
          className="mt-4 inline-block text-xs font-bold text-[#6332EB]"
        >
          Back to Websites
        </Link>
      </div>
    );
  }

  const { website, stats, history, outages } = data;
  const uptimeVal = stats.uptimePercent ?? 100;

  return (
    <div className="space-y-5">
      <Link
        href="/websites"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7D7993] hover:text-[#1B1630]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Websites
      </Link>

      {/* Atmospheric Purple Ring Hero matching Screen 05 */}
      <div className="sitevo-hero-gradient rounded-3xl p-6 sm:p-8 text-white shadow-card">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="text-center sm:text-left">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wide">
              {website.status}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold">{website.name}</h1>
            <p className="text-xs sm:text-sm text-white/75 break-all mt-1">
              {website.url}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <button
                type="button"
                disabled={!website.monitoringEnabled || checking}
                onClick={handleCheckNow}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white text-[#5122D0] px-4 py-2.5 text-xs font-bold shadow-soft disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`}
                />
                {checking ? "Checking..." : "Check Now"}
              </button>
              <button
                type="button"
                onClick={handleTogglePause}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/15 border border-white/25 text-white px-4 py-2.5 text-xs font-bold"
              >
                {website.monitoringEnabled ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Resume
                  </>
                )}
              </button>
            </div>
          </div>

          <StatusRing
            value={uptimeVal}
            label={
              stats.uptimePercent !== null ? `${stats.uptimePercent}%` : "—"
            }
            sublabel={
              stats.avgResponseMs ? `Avg ${stats.avgResponseMs} ms` : "Uptime"
            }
          />
        </div>

        <div className="mt-6 pt-5 border-t border-white/15 grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-[11px] text-white/65">Last Response</p>
            <p className="text-sm font-bold mt-0.5">
              {website.lastResponseTimeMs ? `${website.lastResponseTimeMs} ms` : "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/65">HTTP Code</p>
            <p className="text-sm font-bold mt-0.5">
              {website.lastHttpStatus ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/65">Interval</p>
            <p className="text-sm font-bold mt-0.5">
              Every {website.intervalMinutes}m
            </p>
          </div>
        </div>
      </div>

      {/* Last Success / Failure Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#7D7993]">Last Successful Check</p>
            <p className="text-sm font-bold text-[#1B1630]">
              {formatDateTime(website.lastSuccessfulCheckAt)}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 shadow-soft border border-[#EAE8F2] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-[#7D7993]">Last Failed Check</p>
            <p className="text-sm font-bold text-[#1B1630]">
              {formatDateTime(website.lastFailedCheckAt)}
            </p>
          </div>
        </div>
      </div>

      {/* Segmented Toggle Pill matching Screen 07/08 */}
      <div className="bg-white rounded-full p-1.5 shadow-soft border border-[#EAE8F2] flex">
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`flex-1 rounded-full py-2 text-xs font-bold transition ${
            tab === "history"
              ? "bg-[#6332EB] text-white"
              : "text-[#6E6A85] hover:text-[#1B1630]"
          }`}
        >
          Check History ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("outages")}
          className={`flex-1 rounded-full py-2 text-xs font-bold transition ${
            tab === "outages"
              ? "bg-[#6332EB] text-white"
              : "text-[#6E6A85] hover:text-[#1B1630]"
          }`}
        >
          Outage Records ({outages.length})
        </button>
      </div>

      {/* Tab Content */}
      <div className="bg-white rounded-3xl p-5 shadow-card border border-[#EAE8F2]">
        {tab === "history" ? (
          history.length === 0 ? (
            <p className="text-xs text-[#7D7993] text-center py-8">
              No monitoring checks recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {history.map((h) => {
                const ok = h.status === "online";
                const slow = h.status === "slow";
                return (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 py-2 border-b border-[#F3F2F8] last:border-b-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          ok
                            ? "bg-emerald-100 text-emerald-600"
                            : slow
                            ? "bg-amber-100 text-amber-600"
                            : "bg-rose-100 text-rose-600"
                        }`}
                      >
                        {ok ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : slow ? (
                          <AlertTriangle className="w-4 h-4" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1B1630] capitalize">
                          {h.status.replace("_", " ")}
                          {h.httpStatus ? ` • HTTP ${h.httpStatus}` : ""}
                          {!h.confirmed ? " (Transient glitch)" : ""}
                        </p>
                        <p className="text-[11px] text-[#7D7993] truncate">
                          {formatDateTime(h.checkedAt)}
                          {h.errorMessage ? ` • ${h.errorMessage}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#6332EB] shrink-0">
                      {h.responseTimeMs !== null ? `${h.responseTimeMs} ms` : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          )
        ) : outages.length === 0 ? (
          <p className="text-xs text-[#7D7993] text-center py-8">
            No outages recorded. Your website has been healthy!
          </p>
        ) : (
          <div className="space-y-3">
            {outages.map((o) => (
              <div
                key={o.id}
                className="rounded-2xl bg-[#F8F7FC] p-4 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#1B1630]">
                      {o.isOngoing ? "Ongoing Outage" : "Resolved Outage"}
                    </p>
                    <p className="text-xs text-[#6E6A85] mt-0.5">{o.reason}</p>
                    <p className="text-[11px] text-[#8A85A0] mt-1">
                      Started: {formatDateTime(o.startedAt)}
                      {o.endedAt ? ` • Ended: ${formatDateTime(o.endedAt)}` : ""}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    o.isOngoing
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {formatDuration(o.durationSeconds)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
