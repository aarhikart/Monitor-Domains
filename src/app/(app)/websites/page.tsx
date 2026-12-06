"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Edit3,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import {
  createInitialWebsiteFormState,
  formStateFromWebsite,
  resolveIntervalMinutes,
  WebsiteFormFields,
  type WebsiteFormState,
  type WebsiteScheduleState,
} from "@/components/websites/WebsiteFormFields";

interface WebsiteItem {
  id: string;
  name: string;
  url: string;
  monitoringEnabled: boolean;
  intervalMinutes: number;
  slowThresholdMs: number;
  schedule?: WebsiteScheduleState;
  status: "online" | "down" | "slow" | "error" | "paused" | "pending";
  lastCheckedAt: string | null;
  lastSuccessfulCheckAt: string | null;
  lastFailedCheckAt: string | null;
  lastResponseTimeMs: number | null;
  lastHttpStatus: number | null;
  lastError: string | null;
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "online", label: "Online" },
  { key: "slow", label: "Slow" },
  { key: "down", label: "Down" },
  { key: "error", label: "HTTP Error" },
  { key: "paused", label: "Paused" },
];

function formatTime(iso?: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatScheduleLabel(site: WebsiteItem): string {
  if (site.schedule?.dailyChecksEnabled) {
    return `${site.schedule.checksPerDay}x/day`;
  }
  if (site.intervalMinutes >= 60 && site.intervalMinutes % 60 === 0) {
    const hrs = site.intervalMinutes / 60;
    return `Every ${hrs}h`;
  }
  return `Every ${site.intervalMinutes}m`;
}

function WebsitesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [websites, setWebsites] = useState<WebsiteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");

  // Add modal
  const [addOpen, setAddOpen] = useState(searchParams.get("add") === "1");
  const [addForm, setAddForm] = useState<WebsiteFormState>(() =>
    createInitialWebsiteFormState()
  );
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  // Edit modal
  const [editing, setEditing] = useState<WebsiteItem | null>(null);
  const [editForm, setEditForm] = useState<WebsiteFormState>(() =>
    createInitialWebsiteFormState()
  );

  // Delete modal
  const [deleting, setDeleting] = useState<WebsiteItem | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const closeAddModal = useCallback(() => {
    setAddOpen(false);
    if (searchParams.get("add") === "1") {
      router.replace("/websites", { scroll: false });
    }
  }, [router, searchParams]);

  useEffect(() => {
    if (searchParams.get("add") === "1") {
      setModalError("");
      setAddOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    const onOpen = () => {
      setModalError("");
      setAddOpen(true);
    };
    window.addEventListener("sitevo:open-add-website", onOpen);
    return () => window.removeEventListener("sitevo:open-add-website", onOpen);
  }, []);

  const loadWebsites = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/websites?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load websites.");
        return;
      }
      setWebsites(json.websites || []);
      setError("");
    } catch {
      setError("Network error while loading websites.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadWebsites();
  }, [loadWebsites]);

  async function handleAddWebsite(e: React.FormEvent) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/websites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: addForm.name,
          url: addForm.url,
          intervalMinutes: resolveIntervalMinutes(addForm),
          slowThresholdMs: Number(addForm.slowThresholdMs),
          monitoringEnabled: true,
          schedule: addForm.schedule,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setModalError(json.error || "Failed to add website.");
        return;
      }
      closeAddModal();
      setAddForm(createInitialWebsiteFormState());
      await loadWebsites();
    } catch {
      setModalError("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(site: WebsiteItem) {
    setEditing(site);
    setEditForm(formStateFromWebsite(site));
    setModalError("");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    setModalError("");
    try {
      const res = await fetch(`/api/websites/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editForm.name,
          url: editForm.url,
          intervalMinutes: resolveIntervalMinutes(editForm),
          slowThresholdMs: Number(editForm.slowThresholdMs),
          schedule: editForm.schedule,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setModalError(json.error || "Failed to update website.");
        return;
      }
      setEditing(null);
      await loadWebsites();
    } catch {
      setModalError("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleMonitoring(site: WebsiteItem) {
    await fetch(`/api/websites/${site.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monitoringEnabled: !site.monitoringEnabled }),
    });
    await loadWebsites();
  }

  async function handleCheckNow(site: WebsiteItem) {
    setCheckingId(site.id);
    try {
      await fetch(`/api/websites/${site.id}/check`, { method: "POST" });
      await loadWebsites();
    } finally {
      setCheckingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleting) return;
    setSubmitting(true);
    try {
      await fetch(`/api/websites/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      await loadWebsites();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1B1630]">Websites</h1>
          <p className="text-xs sm:text-sm text-[#7D7993]">
            Automated uptime, response time, and outage alerts
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setModalError("");
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-2xl sitevo-gradient px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-soft hover:opacity-95 transition"
        >
          <Plus className="w-4 h-4" />
          Add Website
        </button>
      </div>

      {/* Search & Filter Pills */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search websites or URLs..."
            className="w-full rounded-2xl bg-white pl-11 pr-4 py-3 text-sm text-[#1B1630] placeholder:text-[#8A85A0] border border-[#EAE8F2] shadow-soft focus:outline-none focus:ring-2 focus:ring-[#6332EB]/25"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FILTERS.map((f) => {
            const active = statusFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStatusFilter(f.key)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#6332EB] text-white shadow-soft"
                    : "bg-white text-[#6E6A85] border border-[#EAE8F2] hover:bg-[#F4F1FF]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Website Cards */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-28 bg-white rounded-3xl" />
          <div className="h-28 bg-white rounded-3xl" />
        </div>
      ) : websites.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center shadow-card border border-[#EAE8F2]">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <Activity className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-[#1B1630]">
            No websites monitored
          </h2>
          <p className="text-xs text-[#7D7993] mt-1 max-w-xs mx-auto">
            Add a website URL to start checking availability every few minutes.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {websites.map((site) => {
            const isUp = site.status === "online";
            const isSlow = site.status === "slow";
            const isDown = site.status === "down" || site.status === "error";

            return (
              <div
                key={site.id}
                className="bg-white rounded-3xl p-4 sm:p-5 shadow-card border border-[#EAE8F2]"
              >
                <div className="flex items-start justify-between gap-3">
                  <Link
                    href={`/websites/${site.id}`}
                    className="flex items-start gap-3.5 min-w-0 flex-1 group"
                  >
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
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
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#1B1630] group-hover:text-[#6332EB] transition truncate">
                          {site.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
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
                      </div>
                      <p className="text-xs text-[#7D7993] truncate mt-0.5">
                        {site.url}
                      </p>
                      {site.lastError && isDown && (
                        <p className="text-xs font-medium text-rose-600 mt-1">
                          {site.lastError}
                        </p>
                      )}
                    </div>
                  </Link>

                  <Link
                    href={`/websites/${site.id}`}
                    className="w-8 h-8 rounded-full bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center shrink-0"
                    aria-label="Open website details"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* Metrics */}
                <div className="mt-4 pt-3.5 border-t border-[#F0EEF6] grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <span className="text-[#8A85A0]">Response</span>
                    <p className="font-semibold text-[#1B1630] mt-0.5">
                      {site.lastResponseTimeMs !== null
                        ? `${site.lastResponseTimeMs} ms`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8A85A0]">HTTP Status</span>
                    <p className="font-semibold text-[#1B1630] mt-0.5">
                      {site.lastHttpStatus ?? "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8A85A0]">Last Success</span>
                    <p className="font-semibold text-[#1B1630] mt-0.5">
                      {formatTime(site.lastSuccessfulCheckAt)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8A85A0]">Schedule</span>
                    <p className="font-semibold text-[#1B1630] mt-0.5">
                      {formatScheduleLabel(site)}
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!site.monitoringEnabled || checkingId === site.id}
                    onClick={() => handleCheckNow(site)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F2F8] hover:bg-[#EAE3FF] text-[#1B1630] px-3 py-1.5 text-xs font-semibold disabled:opacity-50 transition"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        checkingId === site.id ? "animate-spin" : ""
                      }`}
                    />
                    Check Now
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleMonitoring(site)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F2F8] hover:bg-[#EAE3FF] text-[#1B1630] px-3 py-1.5 text-xs font-semibold transition"
                  >
                    {site.monitoringEnabled ? (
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
                  <button
                    type="button"
                    onClick={() => openEdit(site)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F2F8] hover:bg-[#EAE3FF] text-[#1B1630] px-3 py-1.5 text-xs font-semibold transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(site)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 px-3 py-1.5 text-xs font-semibold transition ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Website Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-card max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#1B1630]">Add Website</h2>
              <button
                type="button"
                onClick={closeAddModal}
                className="w-8 h-8 rounded-full bg-[#F3F2F8] text-[#7D7993] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium">
                {modalError}
              </div>
            )}

            <form onSubmit={handleAddWebsite} className="space-y-4">
              <WebsiteFormFields value={addForm} onChange={setAddForm} />

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl sitevo-gradient py-3.5 text-sm font-bold text-white shadow-soft disabled:opacity-60"
              >
                {submitting ? "Running Initial Check..." : "Start Monitoring"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Website Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-card max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#1B1630]">Edit Website</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="w-8 h-8 rounded-full bg-[#F3F2F8] text-[#7D7993] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <WebsiteFormFields value={editForm} onChange={setEditForm} />

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl sitevo-gradient py-3.5 text-sm font-bold text-white shadow-soft"
              >
                {submitting ? "Saving..." : "Save Changes"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-card">
            <h2 className="text-lg font-bold text-[#1B1630]">Delete Website?</h2>
            <p className="mt-2 text-sm text-[#6E6A85]">
              Remove{" "}
              <span className="font-bold text-[#1B1630]">{deleting.name}</span>{" "}
              and all its monitoring history?
            </p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="flex-1 rounded-2xl bg-[#F3F2F8] py-3 text-sm font-semibold text-[#1B1630]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDelete}
                className="flex-1 rounded-2xl bg-rose-600 py-3 text-sm font-bold text-white"
              >
                {submitting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function WebsitesPage() {
  return (
    <Suspense fallback={<div className="h-40 bg-white rounded-3xl animate-pulse" />}>
      <WebsitesContent />
    </Suspense>
  );
}
