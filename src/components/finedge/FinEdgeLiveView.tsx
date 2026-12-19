"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { SiteContent } from "@/lib/cms/schema";
import { Navbar } from "./Navbar";
import { HeroSection } from "./HeroSection";
import { AboutSection } from "./AboutSection";
import { ServicesSection } from "./ServicesSection";
import { PricingSection } from "./PricingSection";
import { AnnouncementsSection } from "./AnnouncementsSection";
import { ContactSection } from "./ContactSection";
import { Footer } from "./Footer";

interface FinEdgeLiveViewProps {
  initialContent: SiteContent;
  initialVersion: number;
  initialUpdatedAt: string;
  isPreview: boolean;
}

export function FinEdgeLiveView({
  initialContent,
  initialVersion,
  initialUpdatedAt,
  isPreview,
}: FinEdgeLiveViewProps) {
  const [content, setContent] = useState<SiteContent>(initialContent);
  const [version, setVersion] = useState<number>(initialVersion);
  const [updatedAt, setUpdatedAt] = useState<string>(initialUpdatedAt);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const versionRef = useRef(initialVersion);
  const updatedAtRef = useRef(initialUpdatedAt);

  useEffect(() => {
    versionRef.current = version;
    updatedAtRef.current = updatedAt;
  }, [version, updatedAt]);

  useEffect(() => {
    if (isPreview) return;

    let active = true;
    let noticeTimer: ReturnType<typeof setTimeout> | null = null;

    async function checkForUpdates() {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch("/api/sites/finedge/content", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          version: number;
          updatedAt: string;
          content: SiteContent;
        };
        if (
          active &&
          (data.version !== versionRef.current ||
            data.updatedAt !== updatedAtRef.current)
        ) {
          setContent(data.content);
          setVersion(data.version);
          setUpdatedAt(data.updatedAt);
          setSyncNotice(`Synced live update (v${data.version})`);
          if (noticeTimer) clearTimeout(noticeTimer);
          noticeTimer = setTimeout(() => {
            if (active) setSyncNotice(null);
          }, 4000);
        }
      } catch {
        // Ignore transient polling errors
      }
    }

    const interval = setInterval(checkForUpdates, 2500);
    window.addEventListener("focus", checkForUpdates);
    document.addEventListener("visibilitychange", checkForUpdates);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("finedge-syncora-updates");
      channel.onmessage = () => {
        checkForUpdates();
      };
    }

    let eventSource: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      eventSource = new EventSource("/api/sites/finedge/events");
      eventSource.addEventListener("update", () => {
        checkForUpdates();
      });
    }

    return () => {
      active = false;
      clearInterval(interval);
      if (noticeTimer) clearTimeout(noticeTimer);
      window.removeEventListener("focus", checkForUpdates);
      document.removeEventListener("visibilitychange", checkForUpdates);
      channel?.close();
      eventSource?.close();
    };
  }, [isPreview]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {isPreview && (
        <div className="bg-orange-600 px-4 py-2 text-center text-xs font-semibold text-white">
          Preview Mode Active — Viewing unpublished Syncora draft.{" "}
          <Link href="/" className="underline ml-2 text-orange-100">
            Exit Preview
          </Link>
        </div>
      )}

      {syncNotice && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full border border-orange-200 bg-white px-4 py-2 text-xs font-semibold text-orange-700 shadow-lg shadow-orange-500/15"
        >
          <RefreshCw className="h-3.5 w-3.5 text-orange-600" />
          <span>{syncNotice}</span>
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
