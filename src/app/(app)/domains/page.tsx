"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CalendarClock,
  Edit3,
  Globe,
  History,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";

interface DomainItem {
  id: string;
  domainName: string;
  registrar: string;
  registrationDate: string | null;
  expirationDate: string | null;
  expirationSource: "rdap" | "whois" | "manual";
  needsManualExpiration: boolean;
  status: "active" | "expiring_soon" | "expired" | "manual_required";
  daysRemaining: number | null;
  notes: string;
  labels: string[];
  lastCheckedAt: string | null;
  lastCheckError: string | null;
  nextReminderAt: string | null;
}

interface ExpirationRecordItem {
  id: string;
  detectedExpirationDate: string | null;
  registrar: string;
  source: string;
  status: string;
  message: string;
  checkedAt: string;
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "expiring_soon", label: "Expiring" },
  { key: "expired", label: "Expired" },
  { key: "manual_required", label: "Manual Date" },
];

function formatDate(iso?: string | null): string {
  if (!iso) return "Not set";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function DomainsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");

  // Add modal
  const [addOpen, setAddOpen] = useState(searchParams.get("add") === "1");
  const [newDomain, setNewDomain] = useState("");
  const [newManualExpiry, setNewManualExpiry] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newLabels, setNewLabels] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  // Edit modal
  const [editing, setEditing] = useState<DomainItem | null>(null);
  const [editExpiry, setEditExpiry] = useState("");
  const [editRegistrar, setEditRegistrar] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editLabels, setEditLabels] = useState("");

  // Delete confirmation
  const [deleting, setDeleting] = useState<DomainItem | null>(null);

  // History modal
  const [historyDomain, setHistoryDomain] = useState<DomainItem | null>(null);
  const [records, setRecords] = useState<ExpirationRecordItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const loadDomains = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/domains?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to load domains.");
        return;
      }
      setDomains(json.domains || []);
      setError("");
    } catch {
      setError("Network error while loading domains.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadDomains();
  }, [loadDomains]);

  const closeAddModal = useCallback(() => {
    setAddOpen(false);
    if (searchParams.get("add") === "1") {
      router.replace("/domains", { scroll: false });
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
    window.addEventListener("sitevo:open-add-domain", onOpen);
    return () => window.removeEventListener("sitevo:open-add-domain", onOpen);
  }, []);

  async function handleAddDomain(e: React.FormEvent) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const labels = newLabels
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domainName: newDomain,
          expirationDate: newManualExpiry ? `${newManualExpiry}T00:00:00.000Z` : null,
          notes: newNotes,
          labels,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setModalError(json.error || "Failed to add domain.");
        return;
      }
      closeAddModal();
      setNewDomain("");
      setNewManualExpiry("");
      setNewNotes("");
      setNewLabels("");
      await loadDomains();
    } catch {
      setModalError("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(d: DomainItem) {
    setEditing(d);
    setEditExpiry(
      d.expirationDate ? new Date(d.expirationDate).toISOString().slice(0, 10) : ""
    );
    setEditRegistrar(d.registrar || "");
    setEditNotes(d.notes || "");
    setEditLabels((d.labels || []).join(", "));
    setModalError("");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    setModalError("");
    try {
      const labels = editLabels
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch(`/api/domains/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expirationDate: editExpiry ? `${editExpiry}T00:00:00.000Z` : null,
          registrar: editRegistrar,
          notes: editNotes,
          labels,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setModalError(json.error || "Update failed.");
        return;
      }
      setEditing(null);
      await loadDomains();
    } catch {
      setModalError("Network error.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRefreshDomain(d: DomainItem) {
    setRefreshingId(d.id);
    try {
      await fetch(`/api/domains/${d.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshAuto: true }),
      });
      await loadDomains();
    } finally {
      setRefreshingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleting) return;
    setSubmitting(true);
    try {
      await fetch(`/api/domains/${deleting.id}`, { method: "DELETE" });
      setDeleting(null);
      await loadDomains();
    } finally {
      setSubmitting(false);
    }
  }

  async function openHistory(d: DomainItem) {
    setHistoryDomain(d);
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/domains/${d.id}`, { cache: "no-store" });
      const json = await res.json();
      setRecords(json.records || []);
    } finally {
      setHistoryLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1B1630]">Domains</h1>
          <p className="text-xs sm:text-sm text-[#7D7993]">
            Expiration tracking with automatic 3-day reminders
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
          Add Domain
        </button>
      </div>

      {/* Search + Filter Pills matching Screen 06 */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8A85A0] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search domains, registrar, or notes..."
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

      {/* Domain List */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-24 bg-white rounded-3xl" />
          <div className="h-24 bg-white rounded-3xl" />
        </div>
      ) : domains.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center shadow-card border border-[#EAE8F2]">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center mb-3">
            <Globe className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-[#1B1630]">No domains found</h2>
          <p className="text-xs text-[#7D7993] mt-1 max-w-xs mx-auto">
            Add your first domain to automatically detect expiration dates and
            schedule 3-day renewal alerts.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {domains.map((d) => {
            const isExpired = d.status === "expired";
            const isExpiring = d.status === "expiring_soon";
            const needsManual = d.status === "manual_required";

            return (
              <div
                key={d.id}
                className="bg-white rounded-3xl p-4 sm:p-5 shadow-card border border-[#EAE8F2]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isExpired
                          ? "bg-rose-100 text-rose-600"
                          : isExpiring
                          ? "bg-amber-100 text-amber-600"
                          : needsManual
                          ? "bg-purple-100 text-[#6332EB]"
                          : "bg-emerald-100 text-emerald-600"
                      }`}
                    >
                      <Globe className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#1B1630] truncate">
                          {d.domainName}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isExpired
                              ? "bg-rose-100 text-rose-700"
                              : isExpiring
                              ? "bg-amber-100 text-amber-700"
                              : needsManual
                              ? "bg-[#EAE3FF] text-[#5122D0]"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {isExpired
                            ? "Expired"
                            : isExpiring
                            ? "Expiring Soon"
                            : needsManual
                            ? "Manual Date Needed"
                            : "Active"}
                        </span>
                      </div>

                      {d.registrar && (
                        <p className="text-xs text-[#7D7993] mt-0.5">
                          Registrar: {d.registrar}
                        </p>
                      )}

                      {needsManual && (
                        <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#5122D0] bg-[#F4F1FF] rounded-xl px-3 py-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Automatic lookup unavailable — tap Edit to enter
                            expiration date manually.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Days Badge */}
                  <div className="text-right shrink-0">
                    {d.daysRemaining !== null ? (
                      <>
                        <p
                          className={`text-lg font-extrabold leading-none ${
                            d.daysRemaining < 0
                              ? "text-rose-600"
                              : d.daysRemaining <= 3
                              ? "text-amber-600"
                              : "text-[#6332EB]"
                          }`}
                        >
                          {d.daysRemaining < 0
                            ? `${Math.abs(d.daysRemaining)}d ago`
                            : `${d.daysRemaining}d`}
                        </p>
                        <p className="text-[11px] text-[#7D7993] mt-1">
                          {d.daysRemaining < 0 ? "Expired" : "Remaining"}
                        </p>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-[#7D7993]">
                        —
                      </span>
                    )}
                  </div>
                </div>

                {/* Metadata grid */}
                <div className="mt-4 pt-3.5 border-t border-[#F0EEF6] grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <span className="text-[#8A85A0]">Expiration</span>
                    <p className="font-semibold text-[#1B1630] mt-0.5">
                      {formatDate(d.expirationDate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8A85A0]">3-Day Reminder</span>
                    <p className="font-semibold text-[#1B1630] mt-0.5">
                      {d.nextReminderAt ? formatDate(d.nextReminderAt) : "—"}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-[#8A85A0]">Last Checked</span>
                    <p className="font-semibold text-[#1B1630] mt-0.5">
                      {formatDate(d.lastCheckedAt)} ({d.expirationSource.toUpperCase()})
                    </p>
                  </div>
                </div>

                {(d.labels.length > 0 || d.notes) && (
                  <div className="mt-3 space-y-1.5">
                    {d.labels.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {d.labels.map((lbl) => (
                          <span
                            key={lbl}
                            className="inline-flex items-center gap-1 rounded-full bg-[#F4F1FF] text-[#6332EB] px-2.5 py-0.5 text-[11px] font-semibold"
                          >
                            <Tag className="w-3 h-3" />
                            {lbl}
                          </span>
                        ))}
                      </div>
                    )}
                    {d.notes && (
                      <p className="text-xs text-[#6E6A85]">{d.notes}</p>
                    )}
                  </div>
                )}

                {/* Action buttons */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleRefreshDomain(d)}
                    disabled={refreshingId === d.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F2F8] hover:bg-[#EAE3FF] text-[#1B1630] px-3 py-1.5 text-xs font-semibold transition"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        refreshingId === d.id ? "animate-spin" : ""
                      }`}
                    />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(d)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F2F8] hover:bg-[#EAE3FF] text-[#1B1630] px-3 py-1.5 text-xs font-semibold transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => openHistory(d)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F2F8] hover:bg-[#EAE3FF] text-[#1B1630] px-3 py-1.5 text-xs font-semibold transition"
                  >
                    <History className="w-3.5 h-3.5" />
                    Records
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(d)}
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

      {/* Add Domain Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#1B1630]">Add Domain</h2>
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

            <form onSubmit={handleAddDomain} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Domain Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="example.com"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
                <p className="text-[11px] text-[#7D7993] mt-1">
                  Sitevo will automatically check RDAP/WHOIS for the expiration date.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Fallback Expiration Date (Optional)
                </label>
                <input
                  type="date"
                  value={newManualExpiry}
                  onChange={(e) => setNewManualExpiry(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
                <p className="text-[11px] text-[#7D7993] mt-1">
                  Used only if automatic expiration detection is unavailable.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Labels (comma-separated)
                </label>
                <input
                  type="text"
                  placeholder="client, production, primary"
                  value={newLabels}
                  onChange={(e) => setNewLabels(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Registrar account or renewal notes..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl sitevo-gradient py-3.5 text-sm font-bold text-white shadow-soft disabled:opacity-60"
              >
                {submitting ? "Checking & Saving..." : "Add Domain"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Domain Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#1B1630]">
                Edit {editing.domainName}
              </h2>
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

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Expiration Date
                </label>
                <input
                  type="date"
                  value={editExpiry}
                  onChange={(e) => setEditExpiry(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Registrar
                </label>
                <input
                  type="text"
                  value={editRegistrar}
                  onChange={(e) => setEditRegistrar(e.target.value)}
                  placeholder="e.g. Cloudflare, Namecheap, GoDaddy"
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Labels (comma-separated)
                </label>
                <input
                  type="text"
                  value={editLabels}
                  onChange={(e) => setEditLabels(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl sitevo-gradient py-3.5 text-sm font-bold text-white shadow-soft disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save Changes"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-card">
            <h2 className="text-lg font-bold text-[#1B1630]">Delete Domain?</h2>
            <p className="mt-2 text-sm text-[#6E6A85]">
              Are you sure you want to remove{" "}
              <span className="font-bold text-[#1B1630]">
                {deleting.domainName}
              </span>{" "}
              and its scheduled expiration reminders?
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

      {/* Expiration Records Modal */}
      {historyDomain && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1B1630]/40 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-card max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#1B1630]">
                  Expiration Records
                </h2>
                <p className="text-xs text-[#7D7993]">
                  {historyDomain.domainName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryDomain(null)}
                className="w-8 h-8 rounded-full bg-[#F3F2F8] text-[#7D7993] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {historyLoading ? (
              <p className="text-xs text-[#7D7993] py-6 text-center">
                Loading records...
              </p>
            ) : records.length === 0 ? (
              <p className="text-xs text-[#7D7993] py-6 text-center">
                No check records found.
              </p>
            ) : (
              <div className="space-y-2.5">
                {records.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl bg-[#F8F7FC] p-3.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1B1630] uppercase">
                        {r.source} • {r.status.replace("_", " ")}
                      </span>
                      <span className="text-[#8A85A0]">
                        {formatDate(r.checkedAt)}
                      </span>
                    </div>
                    <p className="text-[#6E6A85]">{r.message}</p>
                    {r.detectedExpirationDate && (
                      <p className="text-[#6332EB] font-semibold flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5" />
                        Expiry: {formatDate(r.detectedExpirationDate)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DomainsPage() {
  return (
    <Suspense fallback={<div className="h-40 bg-white rounded-3xl animate-pulse" />}>
      <DomainsContent />
    </Suspense>
  );
}
