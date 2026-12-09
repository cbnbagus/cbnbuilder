"use client";

import "@puckeditor/core/puck.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Puck, type Config } from "@puckeditor/core";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase-client";
import { baseConfig, initialData, type PageData, type RootProps } from "@/puck/config";
import { ImageUploadField } from "@/puck/ImageUploadField";
import { ColorField } from "@/puck/ColorField";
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
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const latest = useRef<PageData | null>(null);

  // Peringatan bila menutup tab sebelum menyimpan.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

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
        Kotak: {
          ...c.components.Kotak,
          fields: {
            ...c.components.Kotak.fields,
            bg: {
              type: "custom",
              label: "Warna latar kotak",
              render: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
                <ColorField value={value} onChange={onChange} />
              ),
            },
          },
        },
      },
    } as Config;
  }, [id]);

  const save = async (next: PageData | import("@puckeditor/core").Data) => {
    if (!page || saving) return;
    setSaving(true);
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
      setDirty(false);
      setStatus(`Tersimpan ${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`);
    } catch (e) {
      setStatus(e instanceof Error ? `Gagal menyimpan: ${e.message}` : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  // Ctrl+S / Cmd+S untuk menyimpan.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (latest.current) void save(latest.current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!data || !page) {
    return <div style={{ padding: 32 }}>{status ?? "Memuat editor…"}</div>;
  }

  return (
    <Puck
      config={config}
      data={data}
      onPublish={save}
      onChange={(d) => { latest.current = d as PageData; setDirty(true); setStatus("Belum disimpan"); }}
      viewports={VIEWPORTS}
      headerTitle={page.title}
      headerPath={`/${page.slug}`}
      height="100vh"
      ui={{ viewports: { current: { width: 390, height: "auto" }, controlsVisible: true, options: [] } }}
      renderHeaderActions={({ state }) => (
        <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
          {status && <span style={{ color: dirty ? "#9A3412" : "#4B5567" }}>{status}</span>}
          <button
            type="button"
            onClick={() => void save(state.data as PageData)}
            disabled={saving}
            style={{ padding: "8px 16px", borderRadius: 6, border: 0, background: "#1D4ED8", color: "#fff", fontWeight: 600,
              cursor: saving ? "wait" : "pointer", opacity: saving ? 0.7 : 1 }}
          >
            {saving ? "Menyimpan…" : "Simpan"}
          </button>
          <Link href="/admin" style={{ padding: "8px 12px", border: "1px solid #C9D0DB", borderRadius: 6 }}>Kembali</Link>
          <a href={`/${page.slug}`} target="_blank" rel="noreferrer" style={{ padding: "8px 12px", border: "1px solid #C9D0DB", borderRadius: 6 }}>
            Lihat halaman
          </a>
        </div>
      )}
    />
  );
}
