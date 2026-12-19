import React, { Suspense } from "react";
import GrowthXSite from "@/components/GrowthXSite";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="loading-state" role="status" aria-live="polite">
          <div className="container loading-inner">
            <div className="spinner" />
            <p>Fetching live website content…</p>
          </div>
        </div>
      }
    >
      <GrowthXSite />
    </Suspense>
  );
}
