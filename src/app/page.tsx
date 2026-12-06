import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, Bell, Globe, ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { SitevoLogo } from "@/components/brand/SitevoLogo";

export default async function HomePage() {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen sitevo-hero-gradient flex flex-col justify-between px-6 py-10 text-white">
      <div className="max-w-md mx-auto w-full flex-1 flex flex-col items-center justify-center text-center">
        <SitevoLogo variant="splash" size="lg" showTagline />

        <p className="mt-6 text-sm sm:text-base text-white/80 max-w-xs leading-relaxed">
          Track domain expiration dates, receive 3-day renewal reminders, and
          monitor your websites 24/7.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-3 w-full max-w-xs">
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-3 flex items-center gap-2.5 text-left">
            <Globe className="w-4 h-4 text-[#D8CBFF] shrink-0" />
            <span className="text-xs font-semibold">Domain Expiry</span>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-3 flex items-center gap-2.5 text-left">
            <Bell className="w-4 h-4 text-[#D8CBFF] shrink-0" />
            <span className="text-xs font-semibold">3-Day Alerts</span>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-3 flex items-center gap-2.5 text-left">
            <Activity className="w-4 h-4 text-[#D8CBFF] shrink-0" />
            <span className="text-xs font-semibold">Uptime Checks</span>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 px-3.5 py-3 flex items-center gap-2.5 text-left">
            <ShieldCheck className="w-4 h-4 text-[#D8CBFF] shrink-0" />
            <span className="text-xs font-semibold">Outage Alerts</span>
          </div>
        </div>

        <div className="mt-10 w-full max-w-xs space-y-3">
          <Link
            href="/login"
            className="block w-full rounded-2xl bg-white text-[#5122D0] py-3.5 text-sm font-bold shadow-card hover:bg-[#F4F1FF] transition"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className="block w-full rounded-2xl bg-white/15 border border-white/25 text-white py-3.5 text-sm font-semibold hover:bg-white/20 transition"
          >
            Create Account
          </Link>
        </div>
      </div>

      <p className="text-center text-xs text-white/50 mt-8">
        Sitevo &bull; Domain &amp; Uptime Monitoring
      </p>
    </div>
  );
}
