import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { connectDB } from "@/lib/db/connect";
import { Notification } from "@/lib/db/models";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  await connectDB();
  const unreadCount = await Notification.countDocuments({
    userId: user._id,
    read: false,
  });

  return (
    <AppShell unreadCount={unreadCount} userName={user.name}>
      {children}
    </AppShell>
  );
}
