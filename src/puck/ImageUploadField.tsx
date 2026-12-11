"use client";

import { useState } from "react";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/lib/firebase-client";

/** Gambar maks 8 MB; PDF maks 20 MB. */
const maxMb = (f: File) => (f.type === "application/pdf" ? 20 : 8);

/** Field gambar di editor: upload ke Storage `public/{pageId}/…` atau tempel URL. */
export function ImageUploadField({ pageId, value, onChange, allowPdf = false }: {
  pageId: string; value: string; onChange: (v: string) => void; allowPdf?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const upload = async (file: File) => {
    setErr(null);
    const okType = file.type.startsWith("image/") || (allowPdf && file.type === "application/pdf");
    if (!okType) return setErr(allowPdf ? "File harus gambar atau PDF." : "File harus berupa gambar.");
    if (file.size > maxMb(file) * 1024 * 1024) return setErr(`Maksimal ${maxMb(file)} MB.`);
    setBusy(true);
    try {
      const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-");
      const r = ref(storage, `public/${pageId}/${Date.now()}-${safe}`);
      await uploadBytes(r, file, { contentType: file.type, cacheControl: "public, max-age=31536000" });
      onChange(await getDownloadURL(r));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload gagal");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {value && /^https?:\/\//.test(value) && !/\.pdf|youtu\.?be|wa\.me/i.test(value) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} onError={(e) => { e.currentTarget.style.display = "none"; }} alt="" style={{ width: "100%", maxHeight: 140, objectFit: "cover", borderRadius: 6, border: "1px solid #DDE2EA" }} />
      )}
      <label style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 40, borderRadius: 6,
        border: "1px dashed #8A94A6", cursor: busy ? "wait" : "pointer", fontSize: 14, fontWeight: 600, background: "#fff" }}>
        {busy ? "Mengunggah…" : value ? "Ganti file" : allowPdf ? "Upload gambar / PDF" : "Upload gambar"}
        <input type="file" accept={allowPdf ? "image/*,application/pdf" : "image/*"} disabled={busy} style={{ display: "none" }}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
      </label>
      <input value={value ?? ""} placeholder={allowPdf ? "atau tempel link (gambar, YouTube, PDF, website, nomor WA)" : "atau tempel URL gambar"} onChange={(e) => onChange(e.target.value)}
        style={{ height: 36, padding: "0 8px", border: "1px solid #C9D0DB", borderRadius: 6, fontSize: 13 }} />
      {err && <p style={{ margin: 0, color: "#B42318", fontSize: 12 }}>{err}</p>}
    </div>
  );
}
