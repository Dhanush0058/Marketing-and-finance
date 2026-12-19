import Link from "next/link";
import { getActiveContent } from "@/lib/cms/store";
import { Navbar } from "@/components/finedge/Navbar";
import { HeroSection } from "@/components/finedge/HeroSection";
import { AboutSection } from "@/components/finedge/AboutSection";
import { ServicesSection } from "@/components/finedge/ServicesSection";
import { PricingSection } from "@/components/finedge/PricingSection";
import { AnnouncementsSection } from "@/components/finedge/AnnouncementsSection";
import { ContactSection } from "@/components/finedge/ContactSection";
import { Footer } from "@/components/finedge/Footer";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ preview?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  const wantPreview = params.preview === "true";
  const { content, isPreview, version, updatedAt } =
    await getActiveContent(wantPreview);

  return (
    <div className="min-h-screen flex flex-col">
      {isPreview && (
        <div className="bg-amber-500 px-4 py-2 text-center text-xs font-semibold text-slate-950">
          Preview Mode Active — Viewing unpublished Syncora draft.{" "}
          <Link href="/" className="underline ml-2">
            Exit Preview
          </Link>
        </div>
      )}

      <Navbar
        companyName={content.company.name}
        primaryCtaText={content.hero.secondaryCtaText}
      />

      <main className="flex-1">
        <HeroSection hero={content.hero} companyName={content.company.name} />
        <AboutSection about={content.about} company={content.company} />
        <ServicesSection services={content.services} />
        <PricingSection pricing={content.pricing} />
        <AnnouncementsSection announcements={content.announcements} />
        <ContactSection
          contact={content.contact}
          serviceTitles={content.services.items.map((s) => s.title)}
        />
      </main>

      <Footer
        company={content.company}
        version={version}
        updatedAt={updatedAt}
      />
    </div>
  );
}
