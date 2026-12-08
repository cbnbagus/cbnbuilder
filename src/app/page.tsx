import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import PageRenderer from "@/components/PageRenderer";
import { findPage } from "@/lib/pages-server";

async function HostPage() {
  const host = (await headers()).get("host") ?? "";
  const found = await findPage(host).catch(() => null);
  if (found) return <PageRenderer id={found.id} page={found.data} />;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-bold">CBN Page Builder</h1>
      <p className="text-slate-600">Belum ada campaign untuk alamat ini.</p>
      <Link href="/admin" className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
        Masuk ke admin
      </Link>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<main className="min-h-screen" />}>
      <HostPage />
    </Suspense>
  );
}
