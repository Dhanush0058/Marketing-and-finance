import { getActiveContent } from "@/lib/cms/store";
import { FinEdgeLiveView } from "@/components/finedge/FinEdgeLiveView";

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
    <FinEdgeLiveView
      initialContent={content}
      initialVersion={version}
      initialUpdatedAt={updatedAt}
      isPreview={isPreview}
    />
  );
}
