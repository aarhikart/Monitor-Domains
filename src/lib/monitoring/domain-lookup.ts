import net from "node:net";
import { isValidDomainName, normalizeDomainName } from "@/lib/security/ssrf";
import type { DomainStatus, ExpirationSource } from "@/lib/db/models/Domain";

export interface DomainLookupResult {
  found: boolean;
  domainName: string;
  expirationDate: Date | null;
  registrationDate: Date | null;
  registrar: string;
  source: ExpirationSource;
  message: string;
}

interface RdapBootstrapCache {
  fetchedAt: number;
  services: Array<[string[], string[]]>;
}

let rdapCache: RdapBootstrapCache | null = null;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

async function getRdapBaseUrlForDomain(domainName: string): Promise<string | null> {
  const now = Date.now();
  if (!rdapCache || now - rdapCache.fetchedAt > CACHE_TTL_MS) {
    try {
      const res = await fetch("https://data.iana.org/rdap/dns.json", {
        signal: AbortSignal.timeout(6000),
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const data = (await res.json()) as { services?: Array<[string[], string[]]> };
        if (Array.isArray(data.services)) {
          rdapCache = { fetchedAt: now, services: data.services };
        }
      }
    } catch {
      // Fallback to rdap.org below
    }
  }

  if (!rdapCache) return null;

  const parts = domainName.split(".");
  const tld = parts[parts.length - 1];
  const secondLevel = parts.length >= 2 ? `${parts[parts.length - 2]}.${tld}` : tld;

  for (const [tlds, urls] of rdapCache.services) {
    if (tlds.includes(secondLevel) && urls.length > 0) {
      return urls[0].endsWith("/") ? urls[0] : `${urls[0]}/`;
    }
  }
  for (const [tlds, urls] of rdapCache.services) {
    if (tlds.includes(tld) && urls.length > 0) {
      return urls[0].endsWith("/") ? urls[0] : `${urls[0]}/`;
    }
  }
  return null;
}

function extractRegistrarFromRdap(data: Record<string, unknown>): string {
  const entities = data.entities;
  if (!Array.isArray(entities)) return "";
  for (const entity of entities) {
    if (typeof entity !== "object" || entity === null) continue;
    const e = entity as Record<string, unknown>;
    const roles = Array.isArray(e.roles) ? e.roles : [];
    if (!roles.includes("registrar")) continue;
    const vcard = e.vcardArray;
    if (Array.isArray(vcard) && Array.isArray(vcard[1])) {
      for (const prop of vcard[1]) {
        if (Array.isArray(prop) && prop[0] === "fn" && typeof prop[3] === "string") {
          return prop[3].trim();
        }
      }
    }
    if (typeof e.handle === "string") return e.handle;
  }
  return "";
}

async function queryRdap(domainName: string): Promise<DomainLookupResult | null> {
  const baseUrl = await getRdapBaseUrlForDomain(domainName);
  const candidates = [
    baseUrl ? `${baseUrl}domain/${encodeURIComponent(domainName)}` : null,
    `https://rdap.org/domain/${encodeURIComponent(domainName)}`,
  ].filter((u): u is string => Boolean(u));

  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(7000),
        headers: {
          Accept: "application/rdap+json, application/json",
          "User-Agent": "Sitevo-DomainMonitor/1.0",
        },
      });
      if (!res.ok) continue;

      const data = (await res.json()) as Record<string, unknown>;
      const events = Array.isArray(data.events) ? data.events : [];

      let expirationDate: Date | null = null;
      let registrationDate: Date | null = null;

      for (const ev of events) {
        if (typeof ev !== "object" || ev === null) continue;
        const item = ev as Record<string, unknown>;
        const action = typeof item.eventAction === "string" ? item.eventAction.toLowerCase() : "";
        const dateStr = typeof item.eventDate === "string" ? item.eventDate : "";
        if (!dateStr) continue;
        const parsed = new Date(dateStr);
        if (Number.isNaN(parsed.getTime())) continue;

        if (action === "expiration" || action === "soft expiration") {
          expirationDate = parsed;
        } else if (action === "registration") {
          registrationDate = parsed;
        }
      }

      const registrar = extractRegistrarFromRdap(data);

      if (expirationDate) {
        return {
          found: true,
          domainName,
          expirationDate,
          registrationDate,
          registrar,
          source: "rdap",
          message: "Expiration date detected via RDAP.",
        };
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function queryWhoisSocket(host: string, query: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Only allow valid public hostnames for WHOIS servers
    if (!/^[a-z0-9.-]+$/i.test(host)) {
      reject(new Error("Invalid WHOIS host"));
      return;
    }
    const socket = net.createConnection({ host, port: 43, timeout: 6000 });
    let buffer = "";

    socket.on("connect", () => {
      socket.write(`${query}\r\n`);
    });
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      if (buffer.length > 64000) {
        socket.destroy();
        resolve(buffer);
      }
    });
    socket.on("timeout", () => {
      socket.destroy();
      reject(new Error("WHOIS timeout"));
    });
    socket.on("error", (err) => {
      socket.destroy();
      reject(err);
    });
    socket.on("end", () => {
      resolve(buffer);
    });
  });
}

function parseDateMatch(raw: string): Date | null {
  const cleaned = raw.trim().replace(/\s*\(.*?\)\s*$/, "");
  const d = new Date(cleaned);
  if (!Number.isNaN(d.getTime())) return d;

  // Handle DD-MMM-YYYY (e.g. 15-Dec-2026)
  const dmy = cleaned.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (dmy) {
    const parsed = new Date(`${dmy[2]} ${dmy[1]}, ${dmy[3]} UTC`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

async function queryWhoisFallback(domainName: string): Promise<DomainLookupResult | null> {
  try {
    const tld = domainName.split(".").pop() || "";
    const ianaResp = await queryWhoisSocket("whois.iana.org", tld);
    const referMatch = ianaResp.match(/^refer:\s*(\S+)/im);
    const whoisServer = referMatch?.[1]?.trim();
    if (!whoisServer) return null;

    const raw = await queryWhoisSocket(whoisServer, domainName);
    const expMatch = raw.match(
      /(?:Registry Expiry Date|Registrar Registration Expiration Date|Expiration Date|Expiry Date|Expires On|paid-till|Renewal Date):\s*(.+)/i
    );
    const regMatch = raw.match(/(?:Creation Date|Created On|Registered On|Registration Date):\s*(.+)/i);
    const registrarMatch = raw.match(/Registrar:\s*(.+)/i);

    const expirationDate = expMatch ? parseDateMatch(expMatch[1]) : null;
    const registrationDate = regMatch ? parseDateMatch(regMatch[1]) : null;
    const registrar = registrarMatch ? registrarMatch[1].trim() : "";

    if (expirationDate) {
      return {
        found: true,
        domainName,
        expirationDate,
        registrationDate,
        registrar,
        source: "whois",
        message: "Expiration date detected via WHOIS.",
      };
    }
  } catch {
    // Fallback exhausted
  }
  return null;
}

export async function lookupDomainRegistration(
  rawDomain: string
): Promise<DomainLookupResult> {
  const domainName = normalizeDomainName(rawDomain);
  if (!isValidDomainName(domainName)) {
    return {
      found: false,
      domainName,
      expirationDate: null,
      registrationDate: null,
      registrar: "",
      source: "manual",
      message: "Invalid domain name.",
    };
  }

  const rdapResult = await queryRdap(domainName);
  if (rdapResult) return rdapResult;

  const whoisResult = await queryWhoisFallback(domainName);
  if (whoisResult) return whoisResult;

  return {
    found: false,
    domainName,
    expirationDate: null,
    registrationDate: null,
    registrar: "",
    source: "manual",
    message:
      "Automatic expiration detection is unavailable for this domain. Please enter the expiration date manually.",
  };
}

export function computeDaysRemaining(expirationDate?: Date | string | null): number | null {
  if (!expirationDate) return null;
  const exp = new Date(expirationDate);
  if (Number.isNaN(exp.getTime())) return null;

  const now = new Date();
  const expUtc = Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate());
  const nowUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((expUtc - nowUtc) / 86_400_000);
}

export function computeDomainStatus(
  expirationDate?: Date | string | null,
  needsManual?: boolean
): DomainStatus {
  if (!expirationDate || needsManual) {
    if (!expirationDate) return "manual_required";
  }
  const days = computeDaysRemaining(expirationDate);
  if (days === null) return "manual_required";
  if (days < 0) return "expired";
  if (days <= 30) return "expiring_soon";
  return "active";
}

export function computeNextReminderAt(expirationDate?: Date | string | null): Date | null {
  if (!expirationDate) return null;
  const exp = new Date(expirationDate);
  if (Number.isNaN(exp.getTime())) return null;
  return new Date(
    Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate() - 3, 0, 0, 0)
  );
}

export function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}
