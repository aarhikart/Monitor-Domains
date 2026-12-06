"use client";

import React from "react";
import { Clock } from "lucide-react";

export interface WebsiteScheduleState {
  timeWindowEnabled: boolean;
  windowStart: string;
  windowEnd: string;
  dailyChecksEnabled: boolean;
  checksPerDay: number;
  preferredTimes: string[];
  timezone: string;
}

export interface WebsiteFormState {
  name: string;
  url: string;
  intervalChoice: string; // "1" | "5" | "10" | "15" | "30" | "60" | "custom"
  customHours: number;
  slowThresholdMs: number;
  schedule: WebsiteScheduleState;
}

const PRESET_INTERVALS = new Set([1, 5, 10, 15, 30, 60]);

function parseHhmm(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return Math.max(0, Math.min(1439, h * 60 + m));
}

function toHhmm(mins: number): string {
  const norm = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function buildEvenPreferredTimes(
  count: number,
  windowEnabled: boolean,
  windowStart: string,
  windowEnd: string
): string[] {
  const n = Math.max(1, Math.min(24, count));
  const start = windowEnabled ? parseHhmm(windowStart) : 8 * 60;
  const end = windowEnabled ? parseHhmm(windowEnd) : 22 * 60;
  const span = end > start ? end - start : 1440 - start + end;
  if (n === 1) return [toHhmm(start)];
  const step = Math.floor(span / (n - 1));
  return Array.from({ length: n }, (_, i) => toHhmm(start + i * step));
}

export function createInitialWebsiteFormState(): WebsiteFormState {
  const tz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC";

  return {
    name: "",
    url: "",
    intervalChoice: "5",
    customHours: 2,
    slowThresholdMs: 3000,
    schedule: {
      timeWindowEnabled: false,
      windowStart: "09:00",
      windowEnd: "21:00",
      dailyChecksEnabled: false,
      checksPerDay: 5,
      preferredTimes: ["08:00", "11:30", "15:00", "18:30", "22:00"],
      timezone: tz,
    },
  };
}

export function formStateFromWebsite(site: {
  name: string;
  url: string;
  intervalMinutes: number;
  slowThresholdMs: number;
  schedule?: WebsiteScheduleState;
}): WebsiteFormState {
  const isPreset = PRESET_INTERVALS.has(site.intervalMinutes);
  const tz =
    site.schedule?.timezone ||
    (typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC");

  return {
    name: site.name,
    url: site.url,
    intervalChoice: isPreset ? String(site.intervalMinutes) : "custom",
    customHours: isPreset
      ? 2
      : Math.max(1, Math.round(site.intervalMinutes / 60)),
    slowThresholdMs: site.slowThresholdMs,
    schedule: {
      timeWindowEnabled: Boolean(site.schedule?.timeWindowEnabled),
      windowStart: site.schedule?.windowStart || "09:00",
      windowEnd: site.schedule?.windowEnd || "21:00",
      dailyChecksEnabled: Boolean(site.schedule?.dailyChecksEnabled),
      checksPerDay: site.schedule?.checksPerDay || 5,
      preferredTimes:
        site.schedule?.preferredTimes && site.schedule.preferredTimes.length > 0
          ? site.schedule.preferredTimes
          : ["08:00", "11:30", "15:00", "18:30", "22:00"],
      timezone: tz,
    },
  };
}

export function resolveIntervalMinutes(form: WebsiteFormState): number {
  if (form.intervalChoice === "custom") {
    const hrs = Math.max(1, Math.min(168, Number(form.customHours) || 1));
    return Math.round(hrs * 60);
  }
  return Number(form.intervalChoice) || 5;
}

interface WebsiteFormFieldsProps {
  value: WebsiteFormState;
  onChange: (next: WebsiteFormState) => void;
}

export function WebsiteFormFields({ value, onChange }: WebsiteFormFieldsProps) {
  const { schedule } = value;

  function updateSchedule(patch: Partial<WebsiteScheduleState>) {
    onChange({
      ...value,
      schedule: { ...schedule, ...patch },
    });
  }

  function handleChecksPerDayChange(nextCount: number) {
    const clamped = Math.max(1, Math.min(24, nextCount || 1));
    const current = schedule.preferredTimes;
    let nextTimes: string[];

    if (clamped <= current.length) {
      nextTimes = current.slice(0, clamped);
    } else {
      const generated = buildEvenPreferredTimes(
        clamped,
        schedule.timeWindowEnabled,
        schedule.windowStart,
        schedule.windowEnd
      );
      nextTimes = generated.map((t, idx) => current[idx] || t);
    }

    updateSchedule({
      checksPerDay: clamped,
      preferredTimes: nextTimes,
    });
  }

  function handlePreferredTimeChange(idx: number, timeVal: string) {
    const nextTimes = [...schedule.preferredTimes];
    nextTimes[idx] = timeVal;
    updateSchedule({ preferredTimes: nextTimes });
  }

  return (
    <div className="space-y-3.5">
      <div>
        <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
          Display Name
        </label>
        <input
          type="text"
          required
          placeholder="My Storefront"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
          Website URL
        </label>
        <input
          type="text"
          required
          placeholder="https://example.com"
          value={value.url}
          onChange={(e) => onChange({ ...value, url: e.target.value })}
          className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
            Check Interval
          </label>
          <select
            value={value.intervalChoice}
            disabled={schedule.dailyChecksEnabled}
            onChange={(e) =>
              onChange({ ...value, intervalChoice: e.target.value })
            }
            className="w-full rounded-2xl bg-[#F3F2F8] px-3 py-3 text-sm text-[#1B1630] focus:outline-none disabled:opacity-50"
          >
            <option value="1">Every 1 min</option>
            <option value="5">Every 5 min</option>
            <option value="10">Every 10 min</option>
            <option value="15">Every 15 min</option>
            <option value="30">Every 30 min</option>
            <option value="60">Every 60 min</option>
            <option value="custom">Custom</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
            Slow Threshold (ms)
          </label>
          <input
            type="number"
            min={500}
            max={30000}
            step={250}
            value={value.slowThresholdMs}
            onChange={(e) =>
              onChange({ ...value, slowThresholdMs: Number(e.target.value) })
            }
            className="w-full rounded-2xl bg-[#F3F2F8] px-3 py-3 text-sm text-[#1B1630] focus:outline-none"
          />
        </div>
      </div>

      {value.intervalChoice === "custom" && !schedule.dailyChecksEnabled && (
        <div>
          <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
            Custom Interval (hours)
          </label>
          <input
            type="number"
            min={1}
            max={168}
            required
            placeholder="e.g. 2 or 5"
            value={value.customHours}
            onChange={(e) =>
              onChange({
                ...value,
                customHours: Math.max(1, Number(e.target.value) || 1),
              })
            }
            className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/30"
          />
          <p className="text-[11px] text-[#7D7993] mt-1">
            Checks every {value.customHours} hour
            {value.customHours === 1 ? "" : "s"}.
          </p>
        </div>
      )}

      {/* Check Schedule Section */}
      <div className="rounded-2xl bg-[#F8F7FC] border border-[#EAE8F2] p-3.5 space-y-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#6332EB]" />
          <span className="text-xs font-bold text-[#1B1630]">
            Check Schedule
          </span>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#6E6A85] mb-1">
            Time Period
          </label>
          <select
            value={schedule.timeWindowEnabled ? "window" : "always"}
            onChange={(e) => {
              const enabled = e.target.value === "window";
              updateSchedule({ timeWindowEnabled: enabled });
            }}
            className="w-full rounded-xl bg-white border border-[#EAE8F2] px-3 py-2 text-xs font-medium text-[#1B1630] focus:outline-none"
          >
            <option value="always">All Day (24/7)</option>
            <option value="window">Custom Time Period</option>
          </select>
        </div>

        {schedule.timeWindowEnabled && (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#6E6A85] mb-1">
                From
              </label>
              <input
                type="time"
                value={schedule.windowStart}
                onChange={(e) =>
                  updateSchedule({ windowStart: e.target.value })
                }
                className="w-full rounded-xl bg-white border border-[#EAE8F2] px-3 py-2 text-xs text-[#1B1630]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#6E6A85] mb-1">
                To
              </label>
              <input
                type="time"
                value={schedule.windowEnd}
                onChange={(e) => updateSchedule({ windowEnd: e.target.value })}
                className="w-full rounded-xl bg-white border border-[#EAE8F2] px-3 py-2 text-xs text-[#1B1630]"
              />
            </div>
          </div>
        )}

        <label className="flex items-center justify-between pt-1 cursor-pointer">
          <span className="text-xs font-semibold text-[#4B4660]">
            Multiple checks per day
          </span>
          <input
            type="checkbox"
            checked={schedule.dailyChecksEnabled}
            onChange={(e) => {
              const enabled = e.target.checked;
              const count = Math.max(2, schedule.checksPerDay || 5);
              updateSchedule({
                dailyChecksEnabled: enabled,
                checksPerDay: count,
                preferredTimes:
                  schedule.preferredTimes.length === count
                    ? schedule.preferredTimes
                    : buildEvenPreferredTimes(
                        count,
                        schedule.timeWindowEnabled,
                        schedule.windowStart,
                        schedule.windowEnd
                      ),
              });
            }}
            className="w-4 h-4 accent-[#6332EB]"
          />
        </label>

        {schedule.dailyChecksEnabled && (
          <div className="space-y-2.5 pt-1">
            <div>
              <label className="block text-[11px] font-semibold text-[#6E6A85] mb-1">
                Checks per day
              </label>
              <input
                type="number"
                min={2}
                max={24}
                value={schedule.checksPerDay}
                onChange={(e) =>
                  handleChecksPerDayChange(Number(e.target.value))
                }
                className="w-full rounded-xl bg-white border border-[#EAE8F2] px-3 py-2 text-xs text-[#1B1630]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#6E6A85] mb-1.5">
                Preferred Check Times
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {schedule.preferredTimes.map((timeVal, idx) => (
                  <input
                    key={idx}
                    type="time"
                    value={timeVal}
                    onChange={(e) =>
                      handlePreferredTimeChange(idx, e.target.value)
                    }
                    aria-label={`Preferred check time ${idx + 1}`}
                    className="w-full rounded-xl bg-white border border-[#EAE8F2] px-2.5 py-1.5 text-xs text-[#1B1630]"
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
