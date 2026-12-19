import { Megaphone, Tag, TrendingUp, ArrowRight } from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";

interface AnnouncementsSectionProps {
  announcements: SiteContent["announcements"];
}

export function AnnouncementsSection({
  announcements,
}: AnnouncementsSectionProps) {
  const activeBanners = announcements.promotionalBanners.filter((b) => b.active);
  const activeItems = announcements.items.filter((i) => i.active);

  return (
    <section
      id="announcements"
      className="bg-[#0B1120] py-20 text-white sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/25 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
              <Megaphone className="h-3.5 w-3.5" />
              Announcements &amp; Insights
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {announcements.heading}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-300">
              {announcements.subheading}
            </p>
          </div>
        </div>

        {/* Promotional Banners */}
        {activeBanners.length > 0 && (
          <div className="mt-10 space-y-6">
            {activeBanners.map((banner) => (
              <div
                key={banner.id}
                className="overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-r from-[#131C38] via-[#171E3E] to-[#231546] shadow-2xl"
              >
                <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <span className="inline-flex items-center rounded-full bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-200 ring-1 ring-violet-400/30">
                      {banner.badgeText}
                    </span>
                    <h3 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl">
                      {banner.title}
                    </h3>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                      {banner.subtitle}
                    </p>
                    <a
                      href={banner.ctaHref}
                      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-violet-100"
                    >
                      {banner.ctaText}
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </div>
                  <div className="lg:col-span-5">
                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#060B18]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={banner.imageUrl}
                        alt={banner.title}
                        className="h-52 w-full object-cover sm:h-56"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Latest Offers & Financial Updates */}
        {activeItems.length > 0 && (
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {activeItems.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#060B18]/80 p-6 transition hover:border-violet-400/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        item.type === "offer"
                          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                          : "bg-violet-500/15 text-violet-300 ring-1 ring-violet-400/30"
                      }`}
                    >
                      {item.type === "offer" ? (
                        <Tag className="h-3 w-3" />
                      ) : (
                        <TrendingUp className="h-3 w-3" />
                      )}
                      {item.tag}
                    </span>
                    <time className="font-mono text-xs text-slate-400">
                      {item.date}
                    </time>
                  </div>

                  {item.imageUrl && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-36 w-full object-cover"
                      />
                    </div>
                  )}

                  <h3 className="mt-4 font-display text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {item.summary}
                  </p>
                </div>

                {item.ctaText && (
                  <a
                    href={item.ctaHref || "#contact"}
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 hover:text-violet-200"
                  >
                    {item.ctaText}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
