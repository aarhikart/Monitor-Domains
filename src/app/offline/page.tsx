import Link from "next/link";
import { WifiOff } from "lucide-react";
import { SitevoLogo } from "@/components/brand/SitevoLogo";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#F6F5FB] flex flex-col items-center justify-center px-6 text-center">
      <div className="w-full max-w-sm bg-white rounded-3xl p-8 shadow-card border border-[#EAE8F2]">
        <div className="flex justify-center mb-6">
          <SitevoLogo size="md" />
        </div>
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F4F1FF] text-[#6332EB] flex items-center justify-center mb-4">
          <WifiOff className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-[#1B1630]">You are offline</h1>
        <p className="mt-2 text-sm text-[#7D7993] leading-relaxed">
          Your device lost internet connectivity. Background server monitoring
          for your domains and websites continues running automatically.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-gradient-to-r from-[#7546F6] to-[#5122D0] px-5 py-3.5 text-sm font-semibold text-white shadow-soft"
        >
          Try Again
        </Link>
      </div>
    </div>
  );
}
