"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  Download,
  Lock,
  LogOut,
  Mail,
  Phone,
  Share,
  Shield,
  Smartphone,
  User,
} from "lucide-react";
import { usePwa } from "@/components/pwa/PwaProvider";

interface Prefs {
  emailEnabled: boolean;
  alertEmail: string;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  domainExpirationAlerts: boolean;
  websiteDownAlerts: boolean;
  websiteRecoveryAlerts: boolean;
  pushDeviceCount: number;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function ProfilePage() {
  const router = useRouter();
  const { isStandalone, platform, canPromptInstall, promptInstall, swReady } =
    usePwa();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [alertEmailMode, setAlertEmailMode] = useState<"registered" | "custom">(
    "registered"
  );
  const [customAlertEmail, setCustomAlertEmail] = useState("");
  const [alertEmailMsg, setAlertEmailMsg] = useState("");
  const [alertEmailErr, setAlertEmailErr] = useState("");
  const [smtpConfigured, setSmtpConfigured] = useState(true);
  const [vapidPublicKey, setVapidPublicKey] = useState("");
  const [pushStatusMsg, setPushStatusMsg] = useState("");
  const [pushSupported, setPushSupported] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [passErr, setPassErr] = useState("");

  const [installMsg, setInstallMsg] = useState("");

  const loadData = useCallback(async () => {
    const [pRes, nRes] = await Promise.all([
      fetch("/api/profile", { cache: "no-store" }),
      fetch("/api/notifications/preferences", { cache: "no-store" }),
    ]);

    if (pRes.ok) {
      const pJson = await pRes.json();
      setName(pJson.user.name || "");
      setEmail(pJson.user.email || "");
      setPhone(pJson.user.phone || "");
    }

    if (nRes.ok) {
      const nJson = await nRes.json();
      setPrefs(nJson.preferences);
      const regEmail = nJson.registeredEmail || "";
      const savedAlert = nJson.preferences?.alertEmail || "";
      setRegisteredEmail(regEmail);
      if (savedAlert && savedAlert !== regEmail) {
        setAlertEmailMode("custom");
        setCustomAlertEmail(savedAlert);
      } else {
        setAlertEmailMode("registered");
        setCustomAlertEmail("");
      }
      setSmtpConfigured(Boolean(nJson.smtpConfigured));
      setVapidPublicKey(nJson.vapidPublicKey || "");
    }
  }, []);

  useEffect(() => {
    loadData();
    const supported =
      typeof window !== "undefined" &&
      "Notification" in window &&
      "PushManager" in window &&
      "serviceWorker" in navigator;
    setPushSupported(supported);
  }, [loadData]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone }),
    });
    const json = await res.json();
    if (!res.ok) {
      setProfileErr(json.error || "Failed to update profile.");
      return;
    }
    setProfileMsg("Profile updated successfully.");
  }

  async function updatePref(patch: Partial<Prefs>) {
    if (!prefs) return;
    const next = { ...prefs, ...patch };
    setPrefs(next);
    await fetch("/api/notifications/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  }

  async function handleAlertEmailModeChange(mode: "registered" | "custom") {
    setAlertEmailMode(mode);
    setAlertEmailMsg("");
    setAlertEmailErr("");
    if (mode === "registered") {
      setCustomAlertEmail("");
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertEmail: "" }),
      });
      if (res.ok) {
        const json = await res.json();
        setPrefs(json.preferences);
        setAlertEmailMsg(`Alerts will be sent to ${registeredEmail || email}.`);
      }
    }
  }

  async function handleSaveAlertEmail(e: React.FormEvent) {
    e.preventDefault();
    setAlertEmailMsg("");
    setAlertEmailErr("");
    const target =
      alertEmailMode === "registered" ? "" : customAlertEmail.trim();
    const res = await fetch("/api/notifications/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alertEmail: target }),
    });
    const json = await res.json();
    if (!res.ok) {
      setAlertEmailErr(json.error || "Failed to save alert email.");
      return;
    }
    setPrefs(json.preferences);
    setAlertEmailMsg(
      target
        ? `Website alerts will be sent to ${target}.`
        : `Website alerts will be sent to ${registeredEmail || email}.`
    );
  }

  async function handleEnablePush() {
    setPushStatusMsg("");
    if (!pushSupported || !swReady) {
      setPushStatusMsg(
        platform === "ios" && !isStandalone
          ? "On iPhone/iPad, install Sitevo to your Home Screen first (Share -> Add to Home Screen), then open the installed app to enable push alerts."
          : "Push notifications are not supported by this browser."
      );
      return;
    }

    if (!vapidPublicKey) {
      setPushStatusMsg("VAPID push keys are not configured on the server.");
      return;
    }

    const permission = await window.Notification.requestPermission();
    if (permission !== "granted") {
      setPushStatusMsg(
        "Notification permission was denied. Allow notifications in browser settings."
      );
      return;
    }

    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
            .buffer as ArrayBuffer,
        });
      }

      const subJson = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        }),
      });
      if (res.ok) {
        setPushStatusMsg("Push notifications enabled for this device.");
        await loadData();
      } else {
        setPushStatusMsg("Could not register push subscription.");
      }
    } catch {
      setPushStatusMsg(
        "Failed to subscribe to push notifications in this browser."
      );
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassMsg("");
    setPassErr("");
    const res = await fetch("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = await res.json();
    if (!res.ok) {
      setPassErr(json.error || "Password update failed.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setPassMsg("Password changed successfully.");
  }

  async function handleInstallApp() {
    const outcome = await promptInstall();
    if (outcome === "accepted") {
      setInstallMsg("Sitevo installation started!");
    } else if (outcome === "dismissed") {
      setInstallMsg("Installation prompt dismissed. You can install anytime.");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#1B1630]">
          Profile &amp; Settings
        </h1>
        <p className="text-xs sm:text-sm text-[#7D7993]">
          Manage your account, alert channels, and app installation
        </p>
      </div>

      {/* Profile Details Card */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-card border border-[#EAE8F2]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1B1630]">
              Account Information
            </h2>
            <p className="text-xs text-[#7D7993]">{email}</p>
          </div>
        </div>

        {profileErr && (
          <div className="mb-3 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
            {profileErr}
          </div>
        )}
        {profileMsg && (
          <div className="mb-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-700">
            {profileMsg}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-2xl bg-[#F3F2F8] px-4 py-3 text-sm text-[#1B1630]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E6A85] mb-1">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#8A85A0] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-2xl bg-[#F3F2F8] pl-10 pr-4 py-3 text-sm text-[#1B1630]"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="rounded-2xl sitevo-gradient px-5 py-2.5 text-xs font-bold text-white shadow-soft"
          >
            Save Profile
          </button>
        </form>
      </section>

      {/* Notification Preferences Card */}
      {prefs && (
        <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-card border border-[#EAE8F2] space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#1B1630]">
                Notification Preferences
              </h2>
              <p className="text-xs text-[#7D7993]">
                Choose how Sitevo sends expiration and uptime alerts
              </p>
            </div>
          </div>

          {!smtpConfigured && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800">
              Email SMTP credentials are not configured on the server yet. Add{" "}
              <code>SMTP_HOST</code>, <code>SMTP_USER</code>, and{" "}
              <code>SMTP_PASS</code> in environment variables to enable outbound
              alert emails.
            </div>
          )}

          <div className="space-y-3 divide-y divide-[#F0EEF6]">
            <div className="pt-2 space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2.5 text-sm font-semibold text-[#1B1630]">
                  <Mail className="w-4 h-4 text-[#6332EB]" />
                  Email Notifications
                </span>
                <input
                  type="checkbox"
                  checked={prefs.emailEnabled}
                  onChange={(e) => updatePref({ emailEnabled: e.target.checked })}
                  className="w-5 h-5 accent-[#6332EB]"
                />
              </label>

              <div className="rounded-2xl bg-[#F8F7FC] border border-[#EAE8F2] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#1B1630]">
                  Alert Email Address
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#4B4660] cursor-pointer">
                    <input
                      type="radio"
                      name="alertEmailMode"
                      checked={alertEmailMode === "registered"}
                      onChange={() => handleAlertEmailModeChange("registered")}
                      className="accent-[#6332EB]"
                    />
                    <span className="truncate">
                      Registered ({registeredEmail || email})
                    </span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-[#4B4660] cursor-pointer">
                    <input
                      type="radio"
                      name="alertEmailMode"
                      checked={alertEmailMode === "custom"}
                      onChange={() => handleAlertEmailModeChange("custom")}
                      className="accent-[#6332EB]"
                    />
                    <span>Different email</span>
                  </label>
                </div>

                {alertEmailMode === "custom" ? (
                  <form
                    onSubmit={handleSaveAlertEmail}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="email"
                      required
                      placeholder="alerts@yourdomain.com"
                      value={customAlertEmail}
                      onChange={(e) => setCustomAlertEmail(e.target.value)}
                      className="flex-1 rounded-xl bg-white border border-[#EAE8F2] px-3 py-2 text-xs text-[#1B1630] focus:outline-none focus:ring-2 focus:ring-[#6332EB]/25"
                    />
                    <button
                      type="submit"
                      className="rounded-xl sitevo-gradient px-3.5 py-2 text-xs font-bold text-white shrink-0"
                    >
                      Save
                    </button>
                  </form>
                ) : (
                  <p className="text-[11px] text-[#7D7993]">
                    Alerts are sent to{" "}
                    <span className="font-semibold text-[#1B1630]">
                      {registeredEmail || email}
                    </span>
                  </p>
                )}

                {alertEmailErr && (
                  <p className="text-xs font-medium text-rose-600">
                    {alertEmailErr}
                  </p>
                )}
                {alertEmailMsg && (
                  <p className="text-xs font-medium text-emerald-700">
                    {alertEmailMsg}
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-center justify-between pt-3 cursor-pointer">
              <span className="flex items-center gap-2.5 text-sm font-semibold text-[#1B1630]">
                <Bell className="w-4 h-4 text-[#6332EB]" />
                In-App Notifications
              </span>
              <input
                type="checkbox"
                checked={prefs.inAppEnabled}
                onChange={(e) => updatePref({ inAppEnabled: e.target.checked })}
                className="w-5 h-5 accent-[#6332EB]"
              />
            </label>

            <div className="pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2.5 text-sm font-semibold text-[#1B1630]">
                  <Smartphone className="w-4 h-4 text-[#6332EB]" />
                  Push Notifications ({prefs.pushDeviceCount} device
                  {prefs.pushDeviceCount === 1 ? "" : "s"})
                </span>
                <input
                  type="checkbox"
                  checked={prefs.pushEnabled}
                  onChange={(e) => updatePref({ pushEnabled: e.target.checked })}
                  className="w-5 h-5 accent-[#6332EB]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleEnablePush}
                  className="rounded-xl bg-[#F4F1FF] text-[#6332EB] px-3.5 py-2 text-xs font-bold hover:bg-[#EAE3FF] transition"
                >
                  Enable Push on This Device
                </button>
                <span className="text-[11px] text-[#7D7993]">
                  {platform === "ios"
                    ? "iOS 16.4+ requires installing Sitevo to Home Screen first."
                    : "Supported in modern Chrome, Edge, Firefox & Android."}
                </span>
              </div>

              {pushStatusMsg && (
                <p className="text-xs font-medium text-[#5122D0]">
                  {pushStatusMsg}
                </p>
              )}
            </div>

            <label className="flex items-center justify-between pt-3 cursor-pointer">
              <span className="text-sm font-medium text-[#4B4660]">
                3-Day Domain Expiration Alerts
              </span>
              <input
                type="checkbox"
                checked={prefs.domainExpirationAlerts}
                onChange={(e) =>
                  updatePref({ domainExpirationAlerts: e.target.checked })
                }
                className="w-5 h-5 accent-[#6332EB]"
              />
            </label>

            <label className="flex items-center justify-between pt-3 cursor-pointer">
              <span className="text-sm font-medium text-[#4B4660]">
                Website Downtime Alerts
              </span>
              <input
                type="checkbox"
                checked={prefs.websiteDownAlerts}
                onChange={(e) =>
                  updatePref({ websiteDownAlerts: e.target.checked })
                }
                className="w-5 h-5 accent-[#6332EB]"
              />
            </label>

            <label className="flex items-center justify-between pt-3 cursor-pointer">
              <span className="text-sm font-medium text-[#4B4660]">
                Website Recovery Alerts
              </span>
              <input
                type="checkbox"
                checked={prefs.websiteRecoveryAlerts}
                onChange={(e) =>
                  updatePref({ websiteRecoveryAlerts: e.target.checked })
                }
                className="w-5 h-5 accent-[#6332EB]"
              />
            </label>
          </div>
        </section>
      )}

      {/* Install App (PWA) Section */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-card border border-[#EAE8F2]">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1B1630]">
              Install Sitevo App
            </h2>
            <p className="text-xs text-[#7D7993]">
              Install on Android, iPhone, or Desktop for quick access
            </p>
          </div>
        </div>

        {isStandalone ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            Sitevo is installed and running in standalone app mode.
          </div>
        ) : canPromptInstall ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleInstallApp}
              className="inline-flex items-center gap-2 rounded-2xl sitevo-gradient px-5 py-3 text-xs font-bold text-white shadow-soft"
            >
              <Download className="w-4 h-4" />
              Install Sitevo App
            </button>
            {installMsg && (
              <p className="text-xs text-[#6332EB] font-medium">{installMsg}</p>
            )}
          </div>
        ) : platform === "ios" ? (
          <div className="rounded-2xl bg-[#F8F7FC] border border-[#EAE8F2] p-4 text-xs text-[#4B4660] space-y-1.5">
            <p className="font-bold text-[#1B1630] flex items-center gap-1.5">
              <Share className="w-4 h-4 text-[#6332EB]" />
              Install on iPhone / iPad (Safari):
            </p>
            <p>1. Open this page in Safari.</p>
            <p>2. Tap the Share button at the bottom of the screen.</p>
            <p>3. Scroll and tap &ldquo;Add to Home Screen&rdquo;, then tap Add.</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#F8F7FC] border border-[#EAE8F2] p-4 text-xs text-[#4B4660] space-y-1">
            <p className="font-bold text-[#1B1630]">
              Install via Browser Menu:
            </p>
            <p>
              Open your browser menu (&vellip;) and select{" "}
              <span className="font-semibold">Install app</span> or{" "}
              <span className="font-semibold">Add to Home screen</span> when
              supported by your browser.
            </p>
          </div>
        )}
      </section>

      {/* Change Password Card */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 shadow-card border border-[#EAE8F2]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1B1630]">
              Change Password
            </h2>
            <p className="text-xs text-[#7D7993]">
              Keep your account protected with a strong password
            </p>
          </div>
        </div>

        {passErr && (
          <div className="mb-3 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
            {passErr}
          </div>
        )}
        {passMsg && (
          <div className="mb-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-700">
            {passMsg}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A85A0] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-2xl bg-[#F3F2F8] pl-10 pr-4 py-3 text-sm text-[#1B1630]"
              />
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A85A0] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={8}
                placeholder="New password (min. 8 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-2xl bg-[#F3F2F8] pl-10 pr-4 py-3 text-sm text-[#1B1630]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="rounded-2xl bg-[#1B1630] px-5 py-2.5 text-xs font-bold text-white"
          >
            Update Password
          </button>
        </form>
      </section>

      {/* Sign Out (especially useful on Mobile where Sidebar is hidden) */}
      <button
        type="button"
        onClick={handleLogout}
        className="w-full rounded-2xl bg-white border border-rose-200 py-3.5 text-sm font-bold text-rose-600 shadow-soft flex items-center justify-center gap-2 hover:bg-rose-50 transition"
      >
        <LogOut className="w-4 h-4" />
        Sign Out
      </button>
    </div>
  );
}
