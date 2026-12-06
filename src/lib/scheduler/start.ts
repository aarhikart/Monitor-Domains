import { connectDB } from "@/lib/db/connect";
import { runDueWebsiteChecks } from "@/lib/monitoring/uptime-runner";
import { runDomainExpirationCycle } from "@/lib/monitoring/domain-runner";

declare global {
  // eslint-disable-next-line no-var
  var _sitevoSchedulerStarted: boolean | undefined;
}

export function startBackgroundScheduler() {
  if (process.env.ENABLE_INTERNAL_SCHEDULER === "false") {
    return;
  }

  if (globalThis._sitevoSchedulerStarted) {
    return;
  }
  globalThis._sitevoSchedulerStarted = true;

  setTimeout(async () => {
    try {
      await connectDB();
      await runDueWebsiteChecks();
      await runDomainExpirationCycle();
    } catch (err) {
      console.error("[Sitevo Scheduler] Initial cycle error:", err);
    }
  }, 15_000);

  const uptimeInterval = setInterval(async () => {
    try {
      await connectDB();
      await runDueWebsiteChecks();
    } catch (err) {
      console.error("[Sitevo Scheduler] Uptime check cycle error:", err);
    }
  }, 60_000);
  uptimeInterval.unref?.();

  const domainInterval = setInterval(async () => {
    try {
      await connectDB();
      await runDomainExpirationCycle();
    } catch (err) {
      console.error("[Sitevo Scheduler] Domain expiration cycle error:", err);
    }
  }, 30 * 60_000);
  domainInterval.unref?.();
}
