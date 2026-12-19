import { z } from "zod";

const imageUrlSchema = z
  .string()
  .trim()
  .min(1, "Image URL cannot be empty")
  .refine(
    (val) =>
      val.startsWith("/") ||
      val.startsWith("https://") ||
      val.startsWith("http://"),
    "Image URL must be a relative path (/...) or http(s) URL"
  );

export const dashboardMetricSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(60),
  value: z.string().min(1).max(40),
  change: z.string().min(1).max(30),
  positive: z.boolean(),
});

export const trustIndicatorSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(60),
  value: z.string().min(1).max(40),
  detail: z.string().min(1).max(120),
});

export const serviceItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2, "Service title must be at least 2 characters").max(80),
  description: z
    .string()
    .min(10, "Service description must be at least 10 characters")
    .max(400),
  highlights: z.array(z.string().min(2).max(100)).min(1).max(6),
  icon: z.string().min(1).max(40),
  badge: z.string().max(40).optional(),
});

export const pricingPlanSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2, "Plan name must be at least 2 characters").max(60),
  price: z
    .number({ message: "Plan price must be a number" })
    .finite()
    .min(0, "Plan price cannot be negative")
    .max(10_000_000, "Plan price exceeds maximum limit"),
  period: z.string().min(1).max(30),
  description: z.string().min(5).max(200),
  features: z.array(z.string().min(2).max(120)).min(1).max(12),
  ctaText: z.string().min(2).max(40),
  highlighted: z.boolean().optional(),
  badge: z.string().max(40).optional(),
});

export const announcementItemSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["offer", "update", "banner"]),
  title: z.string().min(3).max(120),
  summary: z.string().min(8).max(320),
  tag: z.string().min(2).max(40),
  date: z.string().min(4).max(40),
  ctaText: z.string().max(40).optional(),
  ctaHref: z.string().max(200).optional(),
  imageUrl: imageUrlSchema.optional(),
  active: z.boolean(),
});

export const promotionalBannerSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3).max(120),
  subtitle: z.string().min(5).max(260),
  badgeText: z.string().min(2).max(40),
  ctaText: z.string().min(2).max(40),
  ctaHref: z.string().min(1).max(200),
  imageUrl: imageUrlSchema,
  active: z.boolean(),
});

export const siteContentSchema = z.object({
  siteId: z.literal("finedge"),
  company: z.object({
    name: z.string().min(2, "Company name must be at least 2 characters").max(60),
    tagline: z.string().min(4).max(140),
    description: z.string().min(10).max(400),
    foundedYear: z.number().int().min(1900).max(2100),
    sebiRegistrationNote: z.string().min(4).max(160),
  }),
  hero: z.object({
    badge: z.string().min(2).max(80),
    heading: z.string().min(4, "Hero heading is required").max(160),
    subtitle: z.string().min(10, "Hero subtitle is required").max(400),
    primaryCtaText: z.string().min(2).max(40),
    secondaryCtaText: z.string().min(2).max(40),
    heroImageUrl: imageUrlSchema.optional(),
    dashboardMetrics: z.array(dashboardMetricSchema).min(1).max(6),
  }),
  about: z.object({
    heading: z.string().min(3).max(120),
    intro: z.string().min(15).max(600),
    mission: z.string().min(10).max(400),
    vision: z.string().min(10).max(400),
    trustIndicators: z.array(trustIndicatorSchema).min(1).max(6),
  }),
  services: z.object({
    heading: z.string().min(3).max(120),
    subheading: z.string().min(8).max(300),
    items: z.array(serviceItemSchema).min(1).max(12),
  }),
  pricing: z.object({
    heading: z.string().min(3).max(120),
    subheading: z.string().min(8).max(300),
    currency: z.string().min(1).max(8),
    plans: z.array(pricingPlanSchema).min(1).max(8),
  }),
  announcements: z.object({
    heading: z.string().min(3).max(120),
    subheading: z.string().min(8).max(300),
    items: z.array(announcementItemSchema).max(12),
    promotionalBanners: z.array(promotionalBannerSchema).max(6),
  }),
  contact: z.object({
    heading: z.string().min(3).max(120),
    subheading: z.string().min(8).max(300),
    email: z.string().email("Contact email must be a valid email address"),
    phone: z.string().min(6, "Phone number is too short").max(40),
    address: z.string().min(8, "Office address is too short").max(260),
    businessHours: z.string().min(4).max(120),
  }),
});

export type SiteContent = z.infer<typeof siteContentSchema>;
export type PricingPlan = z.infer<typeof pricingPlanSchema>;
export type ServiceItem = z.infer<typeof serviceItemSchema>;
export type AnnouncementItem = z.infer<typeof announcementItemSchema>;
export type PromotionalBanner = z.infer<typeof promotionalBannerSchema>;

export interface ChangeHistoryEntry {
  versionId: string;
  version: number;
  timestamp: string;
  actor: string;
  action: "init" | "publish" | "preview" | "rollback";
  summary: string;
  changedPaths: string[];
  snapshot: SiteContent;
}

export interface CmsStoreState {
  siteId: "finedge";
  currentVersion: number;
  updatedAt: string;
  published: SiteContent;
  preview: SiteContent | null;
  previewUpdatedAt: string | null;
  history: ChangeHistoryEntry[];
}
