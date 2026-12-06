import { z } from "zod";

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((val) => /^\+?\d{7,15}$/.test(val), "Enter a valid phone number (7–15 digits)"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your email or phone number"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional().default(true),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  otp: z.string().trim().optional(),
  token: z.string().trim().optional(),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((val) => /^\+?\d{7,15}$/.test(val), "Enter a valid phone number"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const domainCreateSchema = z.object({
  domainName: z.string().trim().min(3, "Enter a valid domain name"),
  expirationDate: z.string().nullable().optional(),
  notes: z.string().max(1000).optional().default(""),
  labels: z.array(z.string().trim().max(32)).max(10).optional().default([]),
});

export const domainUpdateSchema = z.object({
  expirationDate: z.string().nullable().optional(),
  registrar: z.string().trim().max(120).optional(),
  notes: z.string().max(1000).optional(),
  labels: z.array(z.string().trim().max(32)).max(10).optional(),
  refreshAuto: z.boolean().optional(),
});

const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const websiteScheduleSchema = z.object({
  timeWindowEnabled: z.boolean().default(false),
  windowStart: z
    .string()
    .regex(hhmmRegex, "Start time must be HH:MM")
    .default("09:00"),
  windowEnd: z
    .string()
    .regex(hhmmRegex, "End time must be HH:MM")
    .default("21:00"),
  dailyChecksEnabled: z.boolean().default(false),
  checksPerDay: z.number().int().min(1).max(24).default(1),
  preferredTimes: z
    .array(z.string().regex(hhmmRegex, "Each preferred check time must be HH:MM"))
    .max(24)
    .default([]),
  timezone: z.string().trim().max(80).default("UTC"),
});

export const websiteCreateSchema = z.object({
  name: z.string().trim().min(1, "Website name is required").max(100),
  url: z.string().trim().min(4, "Website URL is required").max(500),
  intervalMinutes: z.number().int().min(1).max(10080).optional().default(5),
  slowThresholdMs: z.number().int().min(500).max(30000).optional().default(3000),
  monitoringEnabled: z.boolean().optional().default(true),
  schedule: websiteScheduleSchema.optional(),
});

export const websiteUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  url: z.string().trim().min(4).max(500).optional(),
  intervalMinutes: z.number().int().min(1).max(10080).optional(),
  slowThresholdMs: z.number().int().min(500).max(30000).optional(),
  monitoringEnabled: z.boolean().optional(),
  schedule: websiteScheduleSchema.optional(),
});

export const notificationPrefsSchema = z.object({
  emailEnabled: z.boolean().optional(),
  alertEmail: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Enter a valid alert email address"
    )
    .optional(),
  pushEnabled: z.boolean().optional(),
  inAppEnabled: z.boolean().optional(),
  domainExpirationAlerts: z.boolean().optional(),
  websiteDownAlerts: z.boolean().optional(),
  websiteRecoveryAlerts: z.boolean().optional(),
});
