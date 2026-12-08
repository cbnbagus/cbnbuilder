import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CBN Page Builder",
  description: "Landing page campaign CBN",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
