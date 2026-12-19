export interface NavLink {
  id: string;
  label: string;
  href: string;
}

export interface SocialLink {
  id: string;
  label: string;
  url: string;
}

export interface CtaLink {
  label: string;
  href: string;
}

export interface StatItem {
  id: string;
  value: string;
  label: string;
}

export interface ReasonItem {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface ServiceItem {
  id: string;
  title: string;
  tag?: string;
  icon?: string;
  description: string;
  features?: string[];
}

export interface PackageItem {
  id: string;
  name: string;
  price: number;
  badge?: string;
  featured?: boolean;
  description?: string;
  features: string[];
  ctaLabel: string;
}

export interface PromotionItem {
  id: string;
  title: string;
  subtitle?: string;
  discountBadge: string;
  code?: string;
  description: string;
  validUntil?: string;
  theme?: string;
  ctaLabel?: string;
  active?: boolean;
}

export interface AnnouncementItem {
  id: string;
  badge?: string;
  message: string;
  linkText?: string;
  linkTarget?: string;
  active?: boolean;
}

export interface PortfolioMetric {
  label: string;
  value: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  client: string;
  category: string;
  isDemo?: boolean;
  accentColor?: string;
  summary: string;
  challenge?: string;
  strategy?: string;
  metrics?: PortfolioMetric[];
  tags?: string[];
}

export interface MarketingPlanItem {
  id: string;
  title: string;
  channel: string;
  status: string;
  timeline: string;
  objective: string;
  owner?: string;
  steps: string[];
  createdAt?: string;
}

export interface SiteContent {
  siteId: string;
  agency: {
    name: string;
    logoMark?: string;
    tagline: string;
    description: string;
    founded?: string;
    footerNote?: string;
    copyright?: string;
    socialLinks?: SocialLink[];
  };
  navigation?: {
    links: NavLink[];
    ctaLabel?: string;
    ctaHref?: string;
  };
  campaignAnnouncements?: AnnouncementItem[];
  hero: {
    badge?: string;
    heading: string;
    description: string;
    primaryCta: CtaLink;
    secondaryCta?: CtaLink;
    visualCaption?: string;
    visualMetric?: string;
    visualSubLabel?: string;
    stats?: StatItem[];
  };
  about: {
    eyebrow?: string;
    heading: string;
    introduction: string;
    missionTitle?: string;
    mission: string;
    whyChooseTitle?: string;
    reasons?: ReasonItem[];
  };
  services: {
    eyebrow?: string;
    heading: string;
    description?: string;
    items: ServiceItem[];
  };
  packages: {
    eyebrow?: string;
    heading: string;
    description?: string;
    currency?: string;
    currencySymbol: string;
    billingPeriod: string;
    items: PackageItem[];
  };
  marketingPlans?: {
    eyebrow?: string;
    heading?: string;
    description?: string;
    items: MarketingPlanItem[];
  };
  promotions: {
    eyebrow?: string;
    heading?: string;
    description?: string;
    items: PromotionItem[];
  };
  portfolio: {
    eyebrow?: string;
    heading?: string;
    description?: string;
    demoNotice?: string;
    items: PortfolioItem[];
  };
  contact: {
    eyebrow?: string;
    heading?: string;
    description?: string;
    email: string;
    phone: string;
    address: string;
    officeHours?: string;
    formTitle?: string;
    formSubtitle?: string;
    submitLabel?: string;
  };
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface HistoryEntry {
  id: string;
  version: number;
  timestamp: string;
  actor: string;
  action: string;
  note: string;
  changedPaths: string[];
  rolledBackFromVersion?: number;
  rolledBackToVersion?: number;
  rolledBackToHistoryId?: string;
  snapshot: SiteContent;
}

export interface InquiryRecord {
  id: string;
  siteId: string;
  timestamp: string;
  name: string;
  email: string;
  phone: string;
  package: string;
  promoCode: string;
  message: string;
}

export interface SiteRecord {
  siteId: string;
  version: number;
  updatedAt: string;
  publishedAt: string;
  published: SiteContent;
  draft: SiteContent | null;
  draftUpdatedAt: string | null;
  history: HistoryEntry[];
  inquiries: InquiryRecord[];
}

export interface StoreSchema {
  sites: Record<string, SiteRecord>;
}
