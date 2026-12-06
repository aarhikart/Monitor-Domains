import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PwaProvider } from "@/components/pwa/PwaProvider";

export const metadata: Metadata = {
  title: {
    default: "Sitevo — Domain & Website Monitoring",
    template: "%s | Sitevo",
  },
  description:
    "Monitor domain expiration dates, receive 3-day renewal reminders, and track website uptime continuously.",
  applicationName: "Sitevo",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/favicon-64x64.png", sizes: "64x64", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Sitevo",
  },
};

export const viewport: Viewport = {
  themeColor: "#6332EB",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-[#F6F5FB] text-[#1B1630] min-h-screen">
        <PwaProvider>{children}</PwaProvider>
      </body>
    </html>
  );
}
