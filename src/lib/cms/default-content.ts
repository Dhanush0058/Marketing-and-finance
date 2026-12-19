import { SiteContent } from "./schema";

export const DEFAULT_FINEDGE_CONTENT: SiteContent = {
  siteId: "finedge",
  company: {
    name: "FinEdge",
    tagline: "Intelligent Wealth, Tax & Business Finance Platform",
    description:
      "FinEdge empowers individuals, high-growth startups, and established enterprises with unified financial planning, advisory, accounting, and tax intelligence.",
    foundedYear: 2019,
    sebiRegistrationNote:
      "SEBI-Aligned Advisory Standards • ISO 27001 Certified Infrastructure",
  },
  hero: {
    badge: "Trusted by 14,500+ Businesses & Investors",
    heading: "Make Smarter Financial Decisions.",
    subtitle:
      "Simplify wealth management, automate business accounting, and optimize your tax strategy from one intelligent financial command center.",
    primaryCtaText: "Explore Services",
    secondaryCtaText: "Get Started",
    heroImageUrl: "/images/finedge-hero-dashboard.svg",
    dashboardMetrics: [
      {
        id: "aum",
        label: "Portfolio Value",
        value: "₹48,92,400",
        change: "+18.4% YoY",
        positive: true,
      },
      {
        id: "tax-saved",
        label: "Tax Optimized",
        value: "₹2,84,500",
        change: "FY 2026-27",
        positive: true,
      },
      {
        id: "cashflow",
        label: "Net Monthly Surplus",
        value: "₹1,64,200",
        change: "+12.1% MoM",
        positive: true,
      },
    ],
  },
  about: {
    heading: "Built for Clarity, Precision, and Long-Term Wealth",
    intro:
      "Founded in 2019, FinEdge bridges institutional-grade financial advisory with modern automation. Our team of chartered accountants, CFA charterholders, and quantitative analysts delivers transparent, conflict-free guidance tailored to India's evolving financial landscape.",
    mission:
      "To make institutional-quality financial planning, tax optimization, and real-time accounting accessible and effortless for every ambitious household and business.",
    vision:
      "To become India's most trusted financial operating system where every rupee is tracked, protected, and compounded with confidence.",
    trustIndicators: [
      {
        id: "advised",
        label: "Assets Under Advisory",
        value: "₹2,400 Cr+",
        detail: "Across equity, fixed income, and treasury portfolios",
      },
      {
        id: "clients",
        label: "Active Clients",
        value: "14,500+",
        detail: "Founders, salaried professionals, and SMEs across 28 cities",
      },
      {
        id: "retention",
        label: "Client Retention",
        value: "97.4%",
        detail: "Annual advisory renewal rate backed by dedicated specialists",
      },
      {
        id: "security",
        label: "Bank-Grade Security",
        value: "256-Bit",
        detail: "ISO 27001 compliant encryption & zero-data-sharing guarantee",
      },
    ],
  },
  services: {
    heading: "Comprehensive Financial Services",
    subheading:
      "End-to-end advisory and execution designed to protect capital, streamline compliance, and accelerate compounding.",
    items: [
      {
        id: "financial-planning",
        title: "Financial Planning",
        description:
          "Goal-based roadmaps covering cash-flow architecture, emergency reserves, insurance adequacy, retirement corpus, and milestone funding.",
        highlights: [
          "Personalized 5–20 year wealth blueprint",
          "Risk & liquidity stress-testing",
          "Quarterly goal-tracking reviews",
        ],
        icon: "Compass",
        badge: "Core Advisory",
      },
      {
        id: "investment-consulting",
        title: "Investment Consulting",
        description:
          "Research-driven asset allocation across mutual funds, direct equities, bonds, and alternative fixed-income instruments.",
        highlights: [
          "Zero-commission direct plan execution",
          "Automated portfolio rebalancing",
          "Downside-protected core-satellite strategy",
        ],
        icon: "TrendingUp",
        badge: "Wealth Growth",
      },
      {
        id: "business-accounting",
        title: "Business Accounting",
        description:
          "Full-stack bookkeeping, GST reconciliation, payroll compliance, and monthly MIS reporting built for founders and SMEs.",
        highlights: [
          "Monthly P&L, balance sheet & cash-flow",
          "Automated GST & TDS filings",
          "Dedicated CA account manager",
        ],
        icon: "Briefcase",
        badge: "For Businesses",
      },
      {
        id: "tax-planning",
        title: "Tax Planning",
        description:
          "Proactive year-round tax structuring for individuals, HUFs, and corporations to legally minimize liabilities and eliminate last-minute surprises.",
        highlights: [
          "Old vs. New regime optimization",
          "Capital gains harvesting & set-off",
          "Advance tax & ITR filing support",
        ],
        icon: "ShieldCheck",
        badge: "High Impact",
      },
      {
        id: "financial-analysis",
        title: "Financial Analysis",
        description:
          "Deep-dive unit economics, burn-rate modeling, valuation readiness, and scenario forecasting for strategic capital decisions.",
        highlights: [
          "3-statement financial modeling",
          "Board & investor-ready KPI decks",
          "Margin & working-capital diagnostics",
        ],
        icon: "BarChart3",
        badge: "Intelligence",
      },
    ],
  },
  pricing: {
    heading: "Transparent Plans for Every Stage",
    subheading:
      "Start with structured personal wealth tools or scale into full-service corporate advisory. No hidden commissions.",
    currency: "₹",
    plans: [
      {
        id: "starter",
        name: "Starter",
        price: 499,
        period: "month",
        description:
          "Essential financial planning and automated tax tracking for young professionals.",
        features: [
          "Personal cash-flow & budget dashboard",
          "Annual tax regime comparison",
          "Goal-based SIP & emergency fund tracker",
          "Quarterly automated portfolio health check",
          "Email support within 24 hours",
        ],
        ctaText: "Choose Starter",
        highlighted: false,
      },
      {
        id: "professional",
        name: "Professional",
        price: 999,
        period: "month",
        description:
          "Active wealth advisory, tax harvesting, and dedicated specialist reviews.",
        features: [
          "Everything in Starter",
          "Dedicated CFP & Tax Advisor",
          "Zero-commission direct mutual fund rebalancing",
          "Capital gains harvesting & advance tax alerts",
          "ITR filing for salaried & F&O / capital gains",
          "Priority WhatsApp & video consultations",
        ],
        ctaText: "Get Professional",
        highlighted: true,
        badge: "Most Popular",
      },
      {
        id: "enterprise",
        name: "Enterprise",
        price: 1999,
        period: "month",
        description:
          "Complete business accounting, CFO-level financial analysis, and multi-entity tax.",
        features: [
          "Everything in Professional",
          "Full-stack bookkeeping, GST & TDS compliance",
          "Monthly MIS, P&L & cash-flow statements",
          "Custom 3-statement financial modeling",
          "Board & investor-ready financial reporting",
          "Dedicated CA + CFA advisory pod",
        ],
        ctaText: "Scale with Enterprise",
        highlighted: false,
        badge: "For Teams & SMEs",
      },
    ],
  },
  announcements: {
    heading: "Latest Offers & Financial Updates",
    subheading:
      "Stay ahead with regulatory updates, seasonal tax-saving windows, and exclusive FinEdge member privileges.",
    items: [
      {
        id: "offer-fy26-tax",
        type: "offer",
        title: "Complimentary FY 2026-27 Tax Diagnostic for New Members",
        summary:
          "Subscribe to Professional or Enterprise before March 31 and receive a 1-on-1 capital gains & deduction audit worth ₹3,500 at zero cost.",
        tag: "Limited Offer",
        date: "Dec 18, 2026",
        ctaText: "Claim Offer",
        ctaHref: "#pricing",
        active: true,
      },
      {
        id: "update-rbi-rates",
        type: "update",
        title: "Q4 Fixed-Income & RBI Rate Outlook: Locking in Yields",
        summary:
          "Our Investment Committee breaks down how to ladder corporate bonds and gilt funds ahead of the upcoming MPC policy review.",
        tag: "Market Update",
        date: "Dec 14, 2026",
        ctaText: "Request Brief",
        ctaHref: "#contact",
        active: true,
      },
      {
        id: "update-gst-automation",
        type: "update",
        title: "Automated GSTR-2B Reconciliation Now Live for SMEs",
        summary:
          "Enterprise accounts now feature real-time vendor ITC mismatch alerts, cutting monthly closing cycles by up to 60%.",
        tag: "Product Release",
        date: "Dec 09, 2026",
        ctaText: "Explore Accounting",
        ctaHref: "#services",
        active: true,
      },
    ],
    promotionalBanners: [
      {
        id: "promo-year-end-wealth",
        title: "Year-End Wealth & Tax Optimization Sprint",
        subtitle:
          "Book a 30-minute portfolio & tax-loss harvesting review with a FinEdge CFA & CA pod before the quarter closes.",
        badgeText: "2026 Advisory Spotlight",
        ctaText: "Book Your Review",
        ctaHref: "#contact",
        imageUrl: "/images/promo-wealth-banner.svg",
        active: true,
      },
    ],
  },
  contact: {
    heading: "Speak with a FinEdge Advisor",
    subheading:
      "Have questions about wealth planning, corporate accounting, or custom enterprise mandates? Our team responds within 4 business hours.",
    email: "advisory@finedge.in",
    phone: "+91 22 4890 7200",
    address:
      "Level 14, One BKC, C-Wing, Bandra Kurla Complex, Mumbai, Maharashtra 400051",
    businessHours: "Mon – Sat, 9:30 AM – 7:00 PM IST",
  },
};
