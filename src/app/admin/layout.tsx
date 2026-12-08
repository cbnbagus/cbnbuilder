import AdminShell from "@/components/AdminShell";

export const metadata = { title: "Admin · CBN Page Builder", robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
