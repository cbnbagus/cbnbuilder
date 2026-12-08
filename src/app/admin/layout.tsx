import { Suspense } from "react";
import AdminShell from "@/components/AdminShell";

export const metadata = { title: "Admin · CBN Page Builder", robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500">Memuat…</div>}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
