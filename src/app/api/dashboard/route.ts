import { connectDB } from "@/lib/db/connect";
import { Domain, Notification, Website } from "@/lib/db/models";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import {
  computeDaysRemaining,
  computeDomainStatus,
} from "@/lib/monitoring/domain-lookup";
import { handleApiError, jsonOk } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    await connectDB();

    const [domains, websites, recentNotifications, unreadNotifications] =
      await Promise.all([
        Domain.find({ userId: user._id }).sort({ expirationDate: 1 }),
        Website.find({ userId: user._id }).sort({ lastCheckedAt: -1 }),
        Notification.find({ userId: user._id }).sort({ createdAt: -1 }).limit(6),
        Notification.countDocuments({ userId: user._id, read: false }),
      ]);

    const enrichedDomains = domains.map((d) => ({
      id: d._id.toString(),
      domainName: d.domainName,
      registrar: d.registrar || "",
      expirationDate: d.expirationDate,
      needsManualExpiration: d.needsManualExpiration,
      status: computeDomainStatus(d.expirationDate, d.needsManualExpiration),
      daysRemaining: computeDaysRemaining(d.expirationDate),
      nextReminderAt: d.nextReminderAt,
      lastCheckedAt: d.lastCheckedAt,
    }));

    const totalDomains = enrichedDomains.length;
    const activeDomains = enrichedDomains.filter((d) => d.status === "active").length;
    const expiringSoonDomains = enrichedDomains.filter(
      (d) => d.status === "expiring_soon"
    ).length;
    const expiredDomains = enrichedDomains.filter((d) => d.status === "expired").length;

    const totalWebsites = websites.length;
    const onlineWebsites = websites.filter(
      (w) => w.monitoringEnabled && (w.status === "online" || w.status === "slow")
    ).length;
    const downWebsites = websites.filter(
      (w) => w.monitoringEnabled && (w.status === "down" || w.status === "error")
    ).length;
    const pausedWebsites = websites.filter((w) => !w.monitoringEnabled).length;

    const upcomingExpirations = enrichedDomains
      .filter((d) => d.expirationDate && d.daysRemaining !== null && d.daysRemaining >= 0)
      .sort((a, b) => (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999))
      .slice(0, 5);

    const recentWebsites = websites.slice(0, 5).map((w) => ({
      id: w._id.toString(),
      name: w.name,
      url: w.url,
      status: w.monitoringEnabled ? w.status : "paused",
      lastResponseTimeMs: w.lastResponseTimeMs,
      lastHttpStatus: w.lastHttpStatus,
      lastCheckedAt: w.lastCheckedAt,
      monitoringEnabled: w.monitoringEnabled,
    }));

    return jsonOk({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
      },
      summary: {
        totalDomains,
        activeDomains,
        expiringSoonDomains,
        expiredDomains,
        totalWebsites,
        onlineWebsites,
        downWebsites,
        pausedWebsites,
        unreadNotifications,
      },
      upcomingExpirations,
      recentWebsites,
      recentNotifications: recentNotifications.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        message: n.message,
        read: n.read,
        createdAt: n.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
