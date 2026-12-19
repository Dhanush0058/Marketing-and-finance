/* ============================================================
   GrowthX Dynamic Website Renderer & Syncora Live Sync Client
   All visible website copy, prices, banners, services, portfolio,
   and contact info are fetched dynamically from /api/sites/growthx.
   ============================================================ */

(() => {
  const SITE_ID = "growthx";
  const POLL_INTERVAL_MS = 4000;
  const params = new URLSearchParams(window.location.search);
  const IS_PREVIEW = params.get("preview") === "true";

  let state = {
    version: null,
    updatedAt: null,
    content: null,
    activeCategory: "All",
    pollTimer: null,
    observer: null,
  };

  /* -------------------- Security & Formatting Helpers -------------------- */

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHref(url, fallback = "#") {
    const raw = String(url ?? "").trim();
    if (/^(#[A-Za-z0-9_-]*|\/[A-Za-z0-9_./-]*|https?:\/\/.+|mailto:.+|tel:.+)$/i.test(raw)) {
      return raw;
    }
    return fallback;
  }

  function formatPrice(amount, symbol = "₹", currency = "INR") {
    const num = Number(amount);
    if (!Number.isFinite(num)) return `${symbol}${amount}`;
    const locale = currency === "INR" ? "en-IN" : "en-US";
    return `${symbol}${num.toLocaleString(locale)}`;
  }

  function formatTimestamp(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function getIconSvg(name) {
    const attrs = 'width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    const icons = {
      share: `<svg ${attrs}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`,
      search: `<svg ${attrs}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
      target: `<svg ${attrs}><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>`,
      pen: `<svg ${attrs}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
      sparkles: `<svg ${attrs}><path d="m12 3-1.9 5.8L4.3 10.7l5.8 1.9L12 18.4l1.9-5.8 5.8-1.9-5.8-1.9Z"/><path d="M19 3v4M21 5h-4"/></svg>`,
      code: `<svg ${attrs}><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
      chart: `<svg ${attrs}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
      layers: `<svg ${attrs}><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
      bolt: `<svg ${attrs}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
      shield: `<svg ${attrs}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>`,
      mail: `<svg ${attrs}><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/></svg>`,
      phone: `<svg ${attrs}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z"/></svg>`,
      mapPin: `<svg ${attrs}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
      clock: `<svg ${attrs}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    };
    return icons[name] || icons.sparkles;
  }

  /* -------------------- Toast -------------------- */

  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3600);
  }

  /* -------------------- Render Functions -------------------- */

  function renderHeader(content) {
    const { agency, navigation } = content;
    document.title = `${agency.name} — ${agency.tagline}`;

    document.getElementById("brand-mark").textContent = agency.logoMark || agency.name.slice(0, 2).toUpperCase();
    document.getElementById("brand-name").textContent = agency.name;

    const linksHtml = (navigation?.links || [])
      .map((l) => `<a href="${esc(safeHref(l.href))}">${esc(l.label)}</a>`)
      .join("");
    document.getElementById("desktop-nav").innerHTML = linksHtml;
    document.getElementById("mobile-nav").innerHTML =
      linksHtml + `<a href="/syncora">Syncora Console</a>`;

    const ctaEl = document.getElementById("header-cta");
    ctaEl.textContent = navigation?.ctaLabel || "Get Started";
    ctaEl.href = safeHref(navigation?.ctaHref || "#contact");
  }

  function renderAnnouncements(content) {
    const bar = document.getElementById("announcement-bar");
    const active = (content.campaignAnnouncements || []).filter((a) => a && a.active !== false);
    if (!active.length) {
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }
    const item = active[0];
    bar.innerHTML = `
      <div class="container announcement-inner">
        ${item.badge ? `<span class="announcement-badge">${esc(item.badge)}</span>` : ""}
        <span>${esc(item.message)}</span>
        ${
          item.linkText
            ? `<a class="announcement-link" href="${esc(safeHref(item.linkTarget || "#promotions"))}">${esc(item.linkText)} →</a>`
            : ""
        }
      </div>
    `;
    bar.hidden = false;
  }

  function renderHero(content) {
    const { hero } = content;
    const words = hero.heading.split(". ").filter(Boolean);
    const headingHtml =
      words.length >= 2
        ? `${esc(words[0])}. <span class="accent">${esc(words.slice(1).join(". "))}</span>`
        : esc(hero.heading);

    const statsHtml = (hero.stats || [])
      .map(
        (s) => `
        <div class="stat-item">
          <div class="stat-value">${esc(s.value)}</div>
          <div class="stat-label">${esc(s.label)}</div>
        </div>
      `
      )
      .join("");

    document.getElementById("top").innerHTML = `
      <div class="container">
        <div class="hero-grid">
          <div class="reveal is-visible">
            ${
              hero.badge
                ? `<div class="hero-badge"><span class="hero-badge-dot"></span><span>${esc(hero.badge)}</span></div>`
                : ""
            }
            <h1 class="hero-title">${headingHtml}</h1>
            <p class="hero-description">${esc(hero.description)}</p>
            <div class="hero-actions">
              <a href="${esc(safeHref(hero.primaryCta?.href || "#services"))}" class="btn btn--orange">
                ${esc(hero.primaryCta?.label || "Explore Our Services")}
                <span aria-hidden="true">→</span>
              </a>
              ${
                hero.secondaryCta?.label
                  ? `<a href="${esc(safeHref(hero.secondaryCta.href || "#packages"))}" class="btn btn--outline-light">
                      ${esc(hero.secondaryCta.label)}
                    </a>`
                  : ""
              }
            </div>
          </div>

          <div class="hero-visual reveal is-visible">
            <div class="floating-pill floating-pill--top">
              <span class="floating-icon">${getIconSvg("bolt")}</span>
              <span>Full-Funnel Growth</span>
            </div>

            <div class="visual-card" aria-label="Marketing performance visualization">
              <div class="visual-top">
                <div>
                  <div class="visual-metric-label">${esc(hero.visualCaption || "Average ROAS")}</div>
                  <div class="visual-metric-value">${esc(hero.visualMetric || "4.6x")}</div>
                </div>
                <span class="visual-chip">▲ Live Growth</span>
              </div>

              <svg class="visual-chart" viewBox="0 0 380 160" fill="none" role="img" aria-label="Ascending growth curve">
                <defs>
                  <linearGradient id="gxLine" x1="0" y1="0" x2="380" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#a855f7" />
                    <stop offset="60%" stop-color="#ec4899" />
                    <stop offset="100%" stop-color="#f97316" />
                  </linearGradient>
                  <linearGradient id="gxArea" x1="0" y1="0" x2="0" y2="160" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#a855f7" stop-opacity="0.45" />
                    <stop offset="100%" stop-color="#0d0c1a" stop-opacity="0" />
                  </linearGradient>
                </defs>
                <line x1="0" y1="40" x2="380" y2="40" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 6"/>
                <line x1="0" y1="85" x2="380" y2="85" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 6"/>
                <line x1="0" y1="130" x2="380" y2="130" stroke="rgba(255,255,255,0.08)" stroke-dasharray="4 6"/>
                <path d="M10 132 C70 124, 95 96, 145 92 C195 88, 225 58, 275 48 C318 39, 344 26, 370 18 L370 155 L10 155 Z" fill="url(#gxArea)"/>
                <path d="M10 132 C70 124, 95 96, 145 92 C195 88, 225 58, 275 48 C318 39, 344 26, 370 18" stroke="url(#gxLine)" stroke-width="4" stroke-linecap="round"/>
                <circle cx="145" cy="92" r="5" fill="#c084fc"/>
                <circle cx="275" cy="48" r="5" fill="#fb923c"/>
                <circle cx="370" cy="18" r="7" fill="#ffffff" stroke="#f97316" stroke-width="3"/>
              </svg>

              <div class="visual-bars" aria-hidden="true">
                <div class="visual-bar" style="height: 36%; animation-delay: 0s"></div>
                <div class="visual-bar" style="height: 52%; animation-delay: 0.25s"></div>
                <div class="visual-bar visual-bar--orange" style="height: 44%; animation-delay: 0.5s"></div>
                <div class="visual-bar" style="height: 68%; animation-delay: 0.75s"></div>
                <div class="visual-bar visual-bar--orange" style="height: 82%; animation-delay: 1s"></div>
                <div class="visual-bar visual-bar--orange" style="height: 98%; animation-delay: 1.25s"></div>
              </div>

              ${hero.visualSubLabel ? `<div class="visual-footnote">${esc(hero.visualSubLabel)}</div>` : ""}
            </div>

            <div class="floating-pill floating-pill--bottom">
              <span class="floating-icon floating-icon--purple">${getIconSvg("sparkles")}</span>
              <span>Synced via Syncora</span>
            </div>
          </div>
        </div>

        ${statsHtml ? `<div class="hero-stats reveal">${statsHtml}</div>` : ""}
      </div>
    `;
  }

  function renderAbout(content) {
    const { about } = content;
    const reasonsHtml = (about.reasons || [])
      .map(
        (r, i) => `
        <article class="reason-card reveal">
          <div class="icon-box ${i % 2 === 1 ? "icon-box--orange" : ""}">${getIconSvg(r.icon)}</div>
          <h4>${esc(r.title)}</h4>
          <p>${esc(r.description)}</p>
        </article>
      `
      )
      .join("");

    document.getElementById("about").innerHTML = `
      <div class="container">
        <div class="about-top">
          <div class="about-intro reveal">
            <span class="eyebrow eyebrow--purple">${esc(about.eyebrow || "About Us")}</span>
            <h2 class="section-title">${esc(about.heading)}</h2>
            <p>${esc(about.introduction)}</p>
          </div>
          <aside class="mission-card reveal">
            <h3>${esc(about.missionTitle || "Our Mission")}</h3>
            <p>${esc(about.mission)}</p>
          </aside>
        </div>

        ${about.whyChooseTitle ? `<h3 class="why-title reveal">${esc(about.whyChooseTitle)}</h3>` : ""}
        <div class="reasons-grid">${reasonsHtml}</div>
      </div>
    `;
  }

  function renderServices(content) {
    const { services } = content;
    const cardsHtml = (services.items || [])
      .map(
        (svc) => `
        <article class="service-card reveal">
          <div class="service-card__top">
            <div class="icon-box icon-box--dark">${getIconSvg(svc.icon)}</div>
            ${svc.tag ? `<span class="service-tag">${esc(svc.tag)}</span>` : ""}
          </div>
          <h3>${esc(svc.title)}</h3>
          <p>${esc(svc.description)}</p>
          ${
            (svc.features || []).length
              ? `<ul class="service-features">
                  ${svc.features.map((f) => `<li><span class="check-dot">✓</span><span>${esc(f)}</span></li>`).join("")}
                </ul>`
              : ""
          }
        </article>
      `
      )
      .join("");

    document.getElementById("services").innerHTML = `
      <div class="container">
        <div class="section-header reveal">
          <span class="eyebrow eyebrow--dark">${esc(services.eyebrow || "Marketing Services")}</span>
          <h2 class="section-title">${esc(services.heading)}</h2>
          <p class="section-subtitle">${esc(services.description || "")}</p>
        </div>
        <div class="services-grid">${cardsHtml}</div>
      </div>
    `;
  }

  function renderPackages(content, changedPackageIds = new Set()) {
    const { packages } = content;
    const symbol = packages.currencySymbol || "₹";
    const period = packages.billingPeriod || "month";
    const currency = packages.currency || "INR";

    const cardsHtml = (packages.items || [])
      .map((pkg) => {
        const isUpdated = changedPackageIds.has(pkg.id);
        const btnClass = pkg.featured ? "btn--orange" : "btn--purple";
        return `
          <article class="package-card ${pkg.featured ? "package-card--featured" : ""} ${isUpdated ? "sync-updated" : ""} reveal" data-package-id="${esc(pkg.id)}">
            ${pkg.badge ? `<span class="package-badge">${esc(pkg.badge)}</span>` : ""}
            <h3 class="package-name">${esc(pkg.name)}</h3>
            <div class="package-price-row">
              <span class="package-price">${esc(formatPrice(pkg.price, symbol, currency))}</span>
              <span class="package-period">/${esc(period)}</span>
            </div>
            <p class="package-desc">${esc(pkg.description || "")}</p>
            <ul class="package-features">
              ${(pkg.features || [])
                .map((f) => `<li><span class="package-check">✓</span><span>${esc(f)}</span></li>`)
                .join("")}
            </ul>
            <button type="button" class="btn ${btnClass} btn--block" data-select-package="${esc(pkg.name)} (${esc(formatPrice(pkg.price, symbol, currency))}/${esc(period)})">
              ${esc(pkg.ctaLabel || `Choose ${pkg.name}`)}
            </button>
          </article>
        `;
      })
      .join("");

    document.getElementById("packages").innerHTML = `
      <div class="container">
        <div class="section-header reveal">
          <span class="eyebrow eyebrow--purple">${esc(packages.eyebrow || "Marketing Packages")}</span>
          <h2 class="section-title">${esc(packages.heading)}</h2>
          <p class="section-subtitle">${esc(packages.description || "")}</p>
        </div>
        <div class="packages-grid">${cardsHtml}</div>
      </div>
    `;
  }

  function renderPromotions(content) {
    const { promotions } = content;
    const activePromos = (promotions.items || []).filter((p) => p && p.active !== false);
    const section = document.getElementById("promotions");
    if (!activePromos.length) {
      section.hidden = true;
      return;
    }
    section.hidden = false;

    const cardsHtml = activePromos
      .map((promo) => {
        const theme = ["orange", "purple", "dark"].includes(promo.theme) ? promo.theme : "purple";
        return `
          <article class="promo-card promo-card--${theme} reveal">
            <div class="promo-top">
              <span class="promo-subtitle">${esc(promo.subtitle || "Special Offer")}</span>
              <span class="promo-discount">${esc(promo.discountBadge)}</span>
            </div>
            <h3>${esc(promo.title)}</h3>
            <p>${esc(promo.description)}</p>
            <div class="promo-footer">
              <div class="promo-meta">
                ${
                  promo.code
                    ? `<button type="button" class="promo-code-btn" data-copy-code="${esc(promo.code)}" title="Click to copy promo code">
                        <span>CODE: ${esc(promo.code)}</span>
                        <span aria-hidden="true">⧉</span>
                      </button>`
                    : ""
                }
                ${promo.validUntil ? `<span class="promo-expiry">Valid until ${esc(promo.validUntil)}</span>` : ""}
              </div>
              <button type="button" class="promo-cta" data-claim-promo="${esc(promo.code || "")}" data-claim-title="${esc(promo.title)}">
                ${esc(promo.ctaLabel || "Claim Offer")} →
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    section.innerHTML = `
      <div class="container">
        <div class="section-header reveal">
          <span class="eyebrow eyebrow--orange">${esc(promotions.eyebrow || "Active Promotions")}</span>
          <h2 class="section-title">${esc(promotions.heading || "Seasonal Campaigns & Offers")}</h2>
          <p class="section-subtitle">${esc(promotions.description || "")}</p>
        </div>
        <div class="promotions-grid">${cardsHtml}</div>
      </div>
    `;
  }

  function renderPortfolio(content) {
    const { portfolio } = content;
    const allItems = portfolio.items || [];
    const categories = ["All", ...Array.from(new Set(allItems.map((i) => i.category).filter(Boolean)))];
    if (!categories.includes(state.activeCategory)) state.activeCategory = "All";

    const filtered =
      state.activeCategory === "All"
        ? allItems
        : allItems.filter((item) => item.category === state.activeCategory);

    const filtersHtml = categories
      .map(
        (cat) => `
        <button type="button" class="filter-btn ${cat === state.activeCategory ? "active" : ""}" data-filter-category="${esc(cat)}">
          ${esc(cat)}
        </button>
      `
      )
      .join("");

    const cardsHtml = filtered
      .map((item) => {
        const accent = item.accentColor === "orange" ? "orange" : "purple";
        return `
          <article class="case-card reveal">
            <div class="case-visual case-visual--${accent}">
              <div class="case-badges">
                <span class="case-category">${esc(item.category)}</span>
                ${item.isDemo !== false ? `<span class="demo-pill">Demo Case Study</span>` : ""}
              </div>
              <div class="case-client">${esc(item.client)}</div>
            </div>
            <div class="case-body">
              <h3>${esc(item.title)}</h3>
              <p>${esc(item.summary)}</p>
              ${
                (item.metrics || []).length
                  ? `<div class="case-metrics">
                      ${item.metrics
                        .map(
                          (m) => `
                          <div>
                            <div class="case-metric-val">${esc(m.value)}</div>
                            <div class="case-metric-lbl">${esc(m.label)}</div>
                          </div>
                        `
                        )
                        .join("")}
                    </div>`
                  : ""
              }
              <div class="case-bottom">
                <div class="tag-list">
                  ${(item.tags || []).map((t) => `<span class="tag-chip">${esc(t)}</span>`).join("")}
                </div>
                <button type="button" class="case-open-btn" data-open-case="${esc(item.id)}">
                  Read Case Study →
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    document.getElementById("portfolio").innerHTML = `
      <div class="container">
        <div class="section-header reveal">
          <span class="eyebrow eyebrow--purple">${esc(portfolio.eyebrow || "Portfolio")}</span>
          <h2 class="section-title">${esc(portfolio.heading || "Case Studies")}</h2>
          <p class="section-subtitle">${esc(portfolio.description || "")}</p>
        </div>

        ${
          portfolio.demoNotice
            ? `<div class="demo-notice-banner reveal"><span>ⓘ</span><span>${esc(portfolio.demoNotice)}</span></div>`
            : ""
        }

        <div class="portfolio-filters reveal">${filtersHtml}</div>
        <div class="portfolio-grid">${cardsHtml}</div>
      </div>
    `;
  }

  function renderContact(content) {
    const { contact, packages } = content;
    const symbol = packages?.currencySymbol || "₹";
    const period = packages?.billingPeriod || "month";
    const currency = packages?.currency || "INR";

    const pkgOptions = (packages?.items || [])
      .map((p) => {
        const label = `${p.name} (${formatPrice(p.price, symbol, currency)}/${period})`;
        return `<option value="${esc(label)}">${esc(label)}</option>`;
      })
      .join("");

    document.getElementById("contact").innerHTML = `
      <div class="container">
        <div class="contact-grid">
          <div class="reveal">
            <span class="eyebrow eyebrow--dark">${esc(contact.eyebrow || "Contact Us")}</span>
            <h2 class="section-title">${esc(contact.heading)}</h2>
            <p class="section-subtitle">${esc(contact.description || "")}</p>

            <div class="contact-cards">
              <div class="contact-info-card">
                <div class="icon-box icon-box--dark">${getIconSvg("mail")}</div>
                <div>
                  <div class="contact-info-label">Email</div>
                  <div class="contact-info-value"><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></div>
                </div>
              </div>
              <div class="contact-info-card">
                <div class="icon-box icon-box--dark">${getIconSvg("phone")}</div>
                <div>
                  <div class="contact-info-label">Phone</div>
                  <div class="contact-info-value"><a href="tel:${esc(contact.phone)}">${esc(contact.phone)}</a></div>
                </div>
              </div>
              <div class="contact-info-card">
                <div class="icon-box icon-box--dark">${getIconSvg("mapPin")}</div>
                <div>
                  <div class="contact-info-label">Office Address</div>
                  <div class="contact-info-value">${esc(contact.address)}</div>
                </div>
              </div>
              ${
                contact.officeHours
                  ? `<div class="contact-info-card">
                      <div class="icon-box icon-box--dark">${getIconSvg("clock")}</div>
                      <div>
                        <div class="contact-info-label">Hours</div>
                        <div class="contact-info-value">${esc(contact.officeHours)}</div>
                      </div>
                    </div>`
                  : ""
              }
            </div>
          </div>

          <div class="contact-form-card reveal">
            <h3>${esc(contact.formTitle || "Send an Inquiry")}</h3>
            <p class="contact-form-subtitle">${esc(contact.formSubtitle || "")}</p>
            <form id="inquiry-form" novalidate>
              <div class="form-grid">
                <div class="form-field">
                  <label for="inq-name">Full Name *</label>
                  <input id="inq-name" name="name" type="text" required placeholder="Priya Sharma" />
                </div>
                <div class="form-field">
                  <label for="inq-email">Email Address *</label>
                  <input id="inq-email" name="email" type="email" required placeholder="priya@brand.in" />
                </div>
              </div>
              <div class="form-grid">
                <div class="form-field">
                  <label for="inq-phone">Phone Number</label>
                  <input id="inq-phone" name="phone" type="tel" placeholder="+91 98765 00000" />
                </div>
                <div class="form-field">
                  <label for="inq-package">Interested Package</label>
                  <select id="inq-package" name="package">
                    <option value="Custom Strategy">Custom Strategy</option>
                    ${pkgOptions}
                  </select>
                </div>
              </div>
              <div class="form-field">
                <label for="inq-promo">Promo Code (Optional)</label>
                <input id="inq-promo" name="promoCode" type="text" placeholder="GROWTH20" />
              </div>
              <div class="form-field">
                <label for="inq-message">Tell us about your goals *</label>
                <textarea id="inq-message" name="message" rows="4" required placeholder="Share your brand, target audience, and growth objectives..."></textarea>
              </div>
              <button type="submit" id="inq-submit-btn" class="btn btn--brand btn--block">
                ${esc(contact.submitLabel || "Send Inquiry")}
              </button>
              <div id="inq-feedback" class="form-feedback" hidden></div>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  function renderFooter(content) {
    const { agency, navigation, services } = content;
    const footer = document.getElementById("site-footer");
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="#top" class="brand">
              <span class="brand-mark">${esc(agency.logoMark || agency.name.slice(0, 2).toUpperCase())}</span>
              <span class="brand-name">${esc(agency.name)}</span>
            </a>
            <p class="footer-desc">${esc(agency.description)}</p>
            <a href="/syncora" class="sync-status-card" title="Manage content in Syncora Demo Console">
              <span class="status-dot"></span>
              <span>siteId: ${esc(SITE_ID)} • v${esc(state.version ?? 1)}</span>
            </a>
          </div>

          <div class="footer-col">
            <h4>Quick Links</h4>
            <ul class="footer-links">
              ${(navigation?.links || [])
                .map((l) => `<li><a href="${esc(safeHref(l.href))}">${esc(l.label)}</a></li>`)
                .join("")}
            </ul>
          </div>

          <div class="footer-col">
            <h4>Services</h4>
            <ul class="footer-links">
              ${(services?.items || [])
                .map((s) => `<li><a href="#services">${esc(s.title)}</a></li>`)
                .join("")}
            </ul>
          </div>

          <div class="footer-col">
            <h4>Connect</h4>
            <ul class="footer-links">
              ${(agency.socialLinks || [])
                .map(
                  (s) =>
                    `<li><a href="${esc(safeHref(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a></li>`
                )
                .join("")}
              <li><a href="/syncora">Open Syncora Console →</a></li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <span>${esc(agency.copyright || `© ${agency.name}`)}</span>
          <span>Last synced: ${esc(formatTimestamp(state.updatedAt))} • ${esc(agency.footerNote || "")}</span>
        </div>
      </div>
    `;
    footer.hidden = false;
  }

  function renderAll(content, changedPackageIds = new Set()) {
    renderHeader(content);
    renderAnnouncements(content);
    renderHero(content);
    renderAbout(content);
    renderServices(content);
    renderPackages(content, changedPackageIds);
    renderPromotions(content);
    renderPortfolio(content);
    renderContact(content);
    renderFooter(content);
    setupRevealObserver();
  }

  /* -------------------- Scroll Reveal Observer -------------------- */

  function setupRevealObserver() {
    if (state.observer) state.observer.disconnect();
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    state.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            state.observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => state.observer.observe(el));
  }

  /* -------------------- Case Study Modal -------------------- */

  function openCaseModal(caseId) {
    const item = (state.content?.portfolio?.items || []).find((i) => i.id === caseId);
    if (!item) return;
    const modal = document.getElementById("case-modal");
    const body = document.getElementById("case-modal-body");
    body.innerHTML = `
      <div class="case-badges" style="margin-bottom: 0.85rem;">
        <span class="eyebrow eyebrow--purple" style="margin:0">${esc(item.category)}</span>
        ${item.isDemo !== false ? `<span class="demo-pill">Demo Case Study</span>` : ""}
      </div>
      <h2 id="case-modal-title" style="margin:0 0 0.25rem; font-family:var(--font-display);">${esc(item.title)}</h2>
      <p style="margin:0 0 1rem; color:var(--slate-500); font-weight:600;">${esc(item.client)}</p>
      <p style="margin:0 0 1.2rem; color:var(--slate-700);">${esc(item.summary)}</p>
      ${
        (item.metrics || []).length
          ? `<div class="case-metrics">
              ${item.metrics
                .map(
                  (m) => `
                  <div>
                    <div class="case-metric-val">${esc(m.value)}</div>
                    <div class="case-metric-lbl">${esc(m.label)}</div>
                  </div>
                `
                )
                .join("")}
            </div>`
          : ""
      }
      ${item.challenge ? `<div class="modal-block"><h4>Challenge</h4><p>${esc(item.challenge)}</p></div>` : ""}
      ${item.strategy ? `<div class="modal-block"><h4>GrowthX Strategy</h4><p>${esc(item.strategy)}</p></div>` : ""}
      <div style="margin-top: 1.5rem; display:flex; gap:0.75rem; flex-wrap:wrap;">
        <button type="button" class="btn btn--orange" data-modal-inquire="${esc(item.category)}">Build a Similar Campaign</button>
      </div>
    `;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeCaseModal() {
    const modal = document.getElementById("case-modal");
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  /* -------------------- Contact Form Submission -------------------- */

  async function handleInquirySubmit(form) {
    const feedback = document.getElementById("inq-feedback");
    const submitBtn = document.getElementById("inq-submit-btn");
    feedback.hidden = true;

    const payload = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      phone: form.phone.value.trim(),
      package: form.package.value,
      promoCode: form.promoCode.value.trim(),
      message: form.message.value.trim(),
    };

    submitBtn.disabled = true;
    const origText = submitBtn.textContent;
    submitBtn.textContent = "Sending…";

    try {
      const res = await fetch(`/api/sites/${SITE_ID}/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.errors?.map((e) => e.message).join(" ") || data.error || "Unable to submit inquiry.";
        feedback.className = "form-feedback form-feedback--error";
        feedback.textContent = msg;
        feedback.hidden = false;
        return;
      }
      feedback.className = "form-feedback form-feedback--success";
      feedback.textContent = data.message || "Inquiry submitted successfully!";
      feedback.hidden = false;
      form.reset();
      showToast("Inquiry received by GrowthX!");
    } catch {
      feedback.className = "form-feedback form-feedback--error";
      feedback.textContent = "Network error while sending inquiry. Please try again.";
      feedback.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = origText;
    }
  }

  /* -------------------- API Fetch & Live Sync -------------------- */

  function detectChangedPackages(prevContent, nextContent) {
    const changed = new Set();
    const prevList = prevContent?.packages?.items || [];
    const nextList = nextContent?.packages?.items || [];
    const prevMap = new Map(prevList.map((p) => [p.id, p]));
    nextList.forEach((p) => {
      const old = prevMap.get(p.id);
      if (!old || old.price !== p.price || old.name !== p.name) {
        changed.add(p.id);
      }
    });
    return changed;
  }

  async function fetchContent({ isLiveUpdate = false } = {}) {
    const loadingEl = document.getElementById("loading-state");
    const errorEl = document.getElementById("error-state");
    const mainEl = document.getElementById("app-main");

    let url = `/api/sites/${SITE_ID}`;
    const headers = {};

    if (IS_PREVIEW) {
      url += "?preview=true";
      const key = sessionStorage.getItem("syncora_api_key") || "";
      if (key) headers["X-API-Key"] = key;
    }

    try {
      const res = await fetch(url, { headers, cache: "no-store" });
      if (res.status === 401 && IS_PREVIEW) {
        setupPreviewBanner(true);
        throw new Error("Preview mode requires a valid Syncora API key. Click 'Enter API Key' above.");
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with HTTP ${res.status}`);
      }
      const data = await res.json();
      const prevContent = state.content;
      const changedPackages = isLiveUpdate ? detectChangedPackages(prevContent, data.content) : new Set();

      state.version = data.version;
      state.updatedAt = data.updatedAt;
      state.content = data.content;

      if (IS_PREVIEW) {
        setupPreviewBanner(false, data.mode);
      }

      renderAll(data.content, changedPackages);
      loadingEl.hidden = true;
      errorEl.hidden = true;
      mainEl.hidden = false;

      if (isLiveUpdate) {
        showToast(`Synced live from Syncora • v${data.version}`);
      }
    } catch (err) {
      loadingEl.hidden = true;
      if (!state.content) {
        mainEl.hidden = true;
        document.getElementById("error-message").textContent = err.message;
        errorEl.hidden = false;
      }
    }
  }

  function setupPreviewBanner(needsKey, mode = "preview") {
    const banner = document.getElementById("preview-banner");
    const textEl = document.getElementById("preview-banner-text");
    banner.hidden = false;
    if (needsKey) {
      textEl.textContent = "Preview mode requires your Syncora API key to load draft content.";
    } else if (mode === "preview") {
      textEl.textContent = "Viewing unpublished draft content via Syncora. Live visitors still see the published site.";
    } else {
      textEl.textContent = "No unpublished draft found — currently displaying live published content.";
    }
  }

  function startLiveSyncPolling() {
    if (IS_PREVIEW) return;
    clearInterval(state.pollTimer);
    state.pollTimer = setInterval(async () => {
      if (document.hidden || !state.version) return;
      try {
        const res = await fetch(`/api/sites/${SITE_ID}/meta`, { cache: "no-store" });
        if (!res.ok) return;
        const meta = await res.json();
        if (meta.version && meta.version !== state.version) {
          await fetchContent({ isLiveUpdate: true });
        }
      } catch {
        // Silent retry on next interval
      }
    }, POLL_INTERVAL_MS);
  }

  /* -------------------- Event Listeners -------------------- */

  document.addEventListener("click", (e) => {
    const target = e.target;

    // Select package -> jump to contact form with package pre-selected
    const pkgBtn = target.closest("[data-select-package]");
    if (pkgBtn) {
      const pkgVal = pkgBtn.getAttribute("data-select-package");
      const select = document.getElementById("inq-package");
      if (select) select.value = pkgVal;
      document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => document.getElementById("inq-name")?.focus(), 450);
      return;
    }

    // Copy promo code
    const copyBtn = target.closest("[data-copy-code]");
    if (copyBtn) {
      const code = copyBtn.getAttribute("data-copy-code");
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
      showToast(`Promo code "${code}" copied!`);
      return;
    }

    // Claim promo -> fill contact form promo code and scroll
    const claimBtn = target.closest("[data-claim-promo]");
    if (claimBtn) {
      const code = claimBtn.getAttribute("data-claim-promo");
      const title = claimBtn.getAttribute("data-claim-title");
      const promoInput = document.getElementById("inq-promo");
      const msgInput = document.getElementById("inq-message");
      if (promoInput && code) promoInput.value = code;
      if (msgInput && !msgInput.value.trim()) {
        msgInput.value = `Hi GrowthX, I'd like to claim the "${title}" offer.`;
      }
      document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    // Portfolio category filter
    const filterBtn = target.closest("[data-filter-category]");
    if (filterBtn) {
      state.activeCategory = filterBtn.getAttribute("data-filter-category");
      if (state.content) {
        renderPortfolio(state.content);
        setupRevealObserver();
      }
      return;
    }

    // Open case study modal
    const caseBtn = target.closest("[data-open-case]");
    if (caseBtn) {
      openCaseModal(caseBtn.getAttribute("data-open-case"));
      return;
    }

    // Modal CTA
    const modalInq = target.closest("[data-modal-inquire]");
    if (modalInq) {
      const cat = modalInq.getAttribute("data-modal-inquire");
      closeCaseModal();
      const msgInput = document.getElementById("inq-message");
      if (msgInput) msgInput.value = `I'd like to discuss a ${cat} campaign similar to your case study.`;
      document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    // Close modal
    if (target.closest("[data-close-modal]")) {
      closeCaseModal();
      return;
    }

    // Mobile nav link click closes menu
    if (target.closest("#mobile-nav a")) {
      document.getElementById("mobile-nav").hidden = true;
      document.getElementById("mobile-menu-toggle").setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target && e.target.id === "inquiry-form") {
      e.preventDefault();
      handleInquirySubmit(e.target);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCaseModal();
  });

  document.getElementById("mobile-menu-toggle").addEventListener("click", (e) => {
    const nav = document.getElementById("mobile-nav");
    const expanded = nav.hidden;
    nav.hidden = !expanded;
    e.currentTarget.setAttribute("aria-expanded", String(expanded));
  });

  document.getElementById("retry-btn").addEventListener("click", () => fetchContent());

  document.getElementById("preview-key-btn").addEventListener("click", () => {
    const entered = window.prompt("Enter your Syncora API Key to preview draft content:");
    if (entered && entered.trim()) {
      sessionStorage.setItem("syncora_api_key", entered.trim());
      fetchContent();
    }
  });

  window.addEventListener("scroll", () => {
    document.getElementById("site-header").classList.toggle("scrolled", window.scrollY > 24);
  });

  /* -------------------- Boot -------------------- */
  fetchContent().then(() => startLiveSyncPolling());
})();
