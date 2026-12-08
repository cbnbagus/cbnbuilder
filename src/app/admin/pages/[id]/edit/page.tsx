"use client";

import "@puckeditor/core/puck.css";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Puck, type Config } from "@puckeditor/core";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import { baseConfig, initialData, type PageData, type RootProps } from "@/puck/config";
import { ImageUploadField } from "@/puck/ImageUploadField";
import type { PageDoc } from "@/lib/types";

const VIEWPORTS = [
  { width: 390, height: "auto" as const, label: "HP", icon: "Smartphone" as const },
  { width: 1280, height: "auto" as const, label: "Desktop", icon: "Monitor" as const },
];

const parseDomains = (s: string) =>
  [...new Set((s ?? "").split(/[\s,]+/).map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter(Boolean))];

export default function EditPage() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState<PageDoc | null>(null);
  const [data, setData] = useState<PageData | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    getDoc(doc(db, "pages", id)).then((snap) => {
      if (!snap.exists()) return setStatus("Halaman tidak ditemukan.");
      const p = snap.data() as PageDoc;
      setPage(p);
      setData((p.puck as PageData | undefined) ?? initialData(p));
    });
  }, [id]);

  // Field gambar memakai upload ke Storage (hanya di editor).
  const config = useMemo(() => {
    const c = baseConfig as Config;
    return {
      ...c,
      components: {
        ...c.components,
        Gambar: {
          ...c.components.Gambar,
          fields: {
            ...c.components.Gambar.fields,
            src: {
              type: "custom",
              label: "Gambar",
              render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
                <ImageUploadField pageId={id} value={value} onChange={onChange} />
              ),
            },
          },
        },
      },
    } as Config;
  }, [id]);

  const save = async (next: PageData | import("@puckeditor/core").Data) => {
    if (!page) return;
    setStatus("Menyimpan…");
    try {
      const root = (next.root.props ?? {}) as RootProps;
      const domains = parseDomains(root.domains);
      const clean = JSON.parse(JSON.stringify(next)); // Firestore tidak menerima undefined
      const batch = writeBatch(db);
      batch.update(doc(db, "pages", id), {
        puck: clean,
        title: root.title || page.title,
        theme: root.theme,
        background: root.background,
        showLogo: root.showLogo !== "tidak",
        waNumber: root.waNumber ?? "",
        domains,
        updatedAt: serverTimestamp(),
      });
      for (const d of domains) batch.set(doc(db, "domains", d), { pageId: id });
      for (const d of page.domains ?? []) if (!domains.includes(d)) batch.delete(doc(db, "domains", d));
      await batch.commit();
      setPage({ ...page, domains, puck: clean });
      setStatus(`Tersimpan ${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`);
    } catch (e) {
      setStatus(e instanceof Error ? `Gagal menyimpan: ${e.message}` : "Gagal menyimpan");
    }
  };

  if (!data || !page) {
    return <div style={{ padding: 32 }}>{status ?? "Memuat editor…"}</div>;
  }

  return (
    <Puck
      config={config}
      data={data}
      onPublish={save}
      viewports={VIEWPORTS}
      headerTitle={page.title}
      headerPath={`/${page.slug}`}
      height="100vh"
      renderHeaderActions={() => (
        <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
          {status && <span style={{ color: "#4B5567" }}>{status}</span>}
          <Link href="/admin" style={{ padding: "8px 12px", border: "1px solid #C9D0DB", borderRadius: 6 }}>Kembali</Link>
          <a href={`/${page.slug}`} target="_blank" rel="noreferrer" style={{ padding: "8px 12px", border: "1px solid #C9D0DB", borderRadius: 6 }}>
            Lihat halaman
          </a>
        </div>
      )}
    />
  );
}
