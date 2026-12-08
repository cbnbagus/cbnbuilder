import { Suspense } from "react";
import { notFound } from "next/navigation";
import PageRenderer from "@/components/PageRenderer";
import { findPage } from "@/lib/pages-server";

async function SlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await findPage("", slug);
  if (!found) notFound();
  return <PageRenderer id={found.id} page={found.data} />;
}

export default function CampaignPage(props: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <SlugPage params={props.params} />
    </Suspense>
  );
}
