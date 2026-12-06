import dns from "node:dns/promises";
import net from "node:net";
import { HttpError } from "@/lib/api/response";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map((n) => parseInt(n, 10));
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function inCidr4(ip: string, base: string, maskBits: number): boolean {
  const ipInt = ipv4ToInt(ip);
  const baseInt = ipv4ToInt(base);
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = ip.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();

  if (net.isIPv4(cleaned)) {
    return (
      inCidr4(cleaned, "0.0.0.0", 8) || // Current network
      inCidr4(cleaned, "10.0.0.0", 8) || // Private RFC1918
      inCidr4(cleaned, "100.64.0.0", 10) || // Carrier-grade NAT
      inCidr4(cleaned, "127.0.0.0", 8) || // Loopback
      inCidr4(cleaned, "169.254.0.0", 16) || // Link-local / Cloud metadata
      inCidr4(cleaned, "172.16.0.0", 12) || // Private RFC1918
      inCidr4(cleaned, "192.0.0.0", 24) || // IETF protocol assignments
      inCidr4(cleaned, "192.0.2.0", 24) || // TEST-NET-1
      inCidr4(cleaned, "192.168.0.0", 16) || // Private RFC1918
      inCidr4(cleaned, "198.18.0.0", 15) || // Benchmarking
      inCidr4(cleaned, "198.51.100.0", 24) || // TEST-NET-2
      inCidr4(cleaned, "203.0.113.0", 24) || // TEST-NET-3
      inCidr4(cleaned, "224.0.0.0", 4) || // Multicast
      inCidr4(cleaned, "240.0.0.0", 4) // Reserved / Broadcast
    );
  }

  if (net.isIPv6(cleaned)) {
    // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
    if (cleaned.startsWith("::ffff:")) {
      const mapped = cleaned.slice(7);
      if (net.isIPv4(mapped)) {
        return isPrivateOrReservedIp(mapped);
      }
    }
    if (cleaned === "::" || cleaned === "::1") return true; // Unspecified / Loopback
    if (cleaned.startsWith("fc") || cleaned.startsWith("fd")) return true; // Unique local fc00::/7
    if (
      cleaned.startsWith("fe8") ||
      cleaned.startsWith("fe9") ||
      cleaned.startsWith("fea") ||
      cleaned.startsWith("feb")
    ) {
      return true; // Link-local fe80::/10
    }
    if (cleaned.startsWith("ff")) return true; // Multicast
    return false;
  }

  return true;
}

export function normalizeDomainName(input: string): string {
  let d = input.trim().toLowerCase();
  d = d.replace(/^https?:\/\//, "");
  d = d.split("/")[0].split("?")[0].split("#")[0];
  d = d.split(":")[0];
  d = d.replace(/\.+$/, "");
  if (d.startsWith("www.")) {
    d = d.slice(4);
  }
  return d;
}

export function isValidDomainName(domain: string): boolean {
  if (!domain || domain.length > 253) return false;
  if (net.isIP(domain)) return false;
  if (BLOCKED_HOSTNAMES.has(domain)) return false;
  if (domain.endsWith(".local") || domain.endsWith(".internal") || domain.endsWith(".localhost")) {
    return false;
  }
  const domainRegex = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;
  return domainRegex.test(domain);
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new HttpError(400, "Invalid URL format. Use https://example.com");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new HttpError(400, "Only http:// and https:// URLs are allowed.");
  }

  if (parsed.username || parsed.password) {
    throw new HttpError(400, "URLs with embedded credentials are not allowed.");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname || BLOCKED_HOSTNAMES.has(hostname)) {
    throw new HttpError(400, "Local or internal hostnames cannot be monitored.");
  }

  if (
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".arpa")
  ) {
    throw new HttpError(400, "Internal network hostnames cannot be monitored.");
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new HttpError(
        400,
        "Private, loopback, or reserved IP addresses cannot be monitored."
      );
    }
    return parsed;
  }

  // Resolve DNS records and ensure none resolve to private/internal IPs
  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    if (!isValidDomainName(hostname)) {
      throw new HttpError(400, "Please enter a valid public domain URL.");
    }
    return parsed;
  }

  if (!records || records.length === 0) {
    throw new HttpError(400, "Unable to resolve hostname.");
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new HttpError(
        400,
        "Target URL resolves to a private or restricted IP address."
      );
    }
  }

  return parsed;
}

export async function resolveAndVerifyPublicHost(hostname: string): Promise<string> {
  const cleanHost = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !cleanHost ||
    BLOCKED_HOSTNAMES.has(cleanHost) ||
    cleanHost.endsWith(".local") ||
    cleanHost.endsWith(".internal")
  ) {
    throw new Error("Blocked internal hostname.");
  }

  if (net.isIP(cleanHost)) {
    if (isPrivateOrReservedIp(cleanHost)) {
      throw new Error("Blocked private or reserved IP address.");
    }
    return cleanHost;
  }

  const records = await dns.lookup(cleanHost, { all: true, verbatim: true });
  if (!records || records.length === 0) {
    throw new Error("DNS resolution returned no addresses.");
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error("Host resolved to a restricted private IP address.");
    }
  }

  return records[0].address;
}
