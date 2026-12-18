"use client";

import type { CSSProperties, ReactNode } from "react";
import { BUTTON_ACTIONS, ITEM_KINDS, blankItem, type ItemKind, type StepItem } from "@/lib/paths";
import { ImageUploadField } from "./ImageUploadField";

/** Urutan yang ditawarkan di daftar centang (dari atas ke bawah layar). */
const ORDER: ItemKind[] = [
  "teks", "gambar", "agama", "pilihan", "nama", "usia", "kota", "isian", "wa",
  "persetujuan", "kesaksian", "yatidak", "pdf", "tombolwa", "link", "share", "tombol",
];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const LABEL = Object.fromEntries(ITEM_KINDS.map((k) => [k.value, cap(k.label.replace("Form: ", ""))])) as Record<ItemKind, string>;

/** Isi awal yang masuk akal saat sebuah item dicentang. */
const STARTER: Partial<Record<ItemKind, Partial<StepItem>>> = {
  agama: { teks: "Apa agama kamu sekarang?", pilihan: "Kristen, Katolik, Islam, Hindu, Buddha, Lainnya" },
  pilihan: { teks: "Pertanyaan", pilihan: "Pilihan 1, Pilihan 2" },
  usia: { wajib: "tidak" },
  kota: { wajib: "tidak" },
  isian: { teks: "Nama kolom", wajib: "tidak" },
  persetujuan: { teks: "Saya setuju data saya dipakai tim CBN untuk follow up." },
  kesaksian: { teks: "Ceritamu", wajib: "tidak" },
  yatidak: { teks: "Pertanyaan?", tombol: "YA", tombol2: "TIDAK", lompat: 0 },
  pdf: { tombol: "Download PDF" },
  tombolwa: { tombol: "Chat via WhatsApp", pesan: "Halo, saya ingin bertanya." },
  link: { tombol: "Buka link" },
  share: { teks: "Jadilah berkat hari ini", tombol: "Bagikan ke teman dan keluargamu." },
  tombol: { tombol: "Tulisan tombol", aksi: "pesan", bentuk: "garis", pesan: "Tuhan memberkati perjalanan iman Anda." },
};

/**
 * Isi satu layar alur: centang item yang mau ditampilkan,
 * lalu atur hanya kolom yang dipakai item itu.
 */
export function ScreenItemsField({ pageId, value, onChange }: {
  pageId: string; value: StepItem[] | undefined; onChange: (v: StepItem[]) => void;
}) {
  const items = Array.isArray(value) ? value : [];
  const has = (k: ItemKind) => items.some((it) => it.jenis === k);

  const toggle = (k: ItemKind) =>
    onChange(has(k) ? items.filter((it) => it.jenis !== k) : [...items, blankItem(k, STARTER[k])]);
  const update = (i: number, patch: Partial<StepItem>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const addText = () => onChange([...items, blankItem("teks")]);
  const addButton = () => onChange([...items, blankItem("tombol", STARTER.tombol)]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <fieldset style={{ border: "1px solid #DDE2EA", borderRadius: 8, padding: "10px 12px", margin: 0 }}>
        <legend style={{ fontSize: 13, fontWeight: 600, padding: "0 4px" }}>Tampilkan di layar ini</legend>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "6px 10px" }}>
          {ORDER.map((k) => (
            <label key={k} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer", minHeight: 28 }}>
              <input type="checkbox" checked={has(k)} onChange={() => toggle(k)} style={{ width: 16, height: 16, flex: "none" }} />
              {LABEL[k].split(" (")[0]}
            </label>
          ))}
        </div>
      </fieldset>

      {items.length > 0 && <p style={{ margin: 0, fontSize: 12, color: "#4B5567" }}>Urutan tampil (pakai ↑ ↓ untuk memindah):</p>}

      {items.map((it, i) => (
        <div key={i} style={{ border: "1px solid #C9D0DB", borderRadius: 8, background: "#fff" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 8px", borderBottom: "1px solid #EEF1F5", background: "#F6F7F9", borderRadius: "8px 8px 0 0" }}>
            <strong style={{ flex: 1, fontSize: 13 }}>{i + 1}. {LABEL[it.jenis]}</strong>
            <SmallBtn label="Naik" onClick={() => move(i, -1)} disabled={i === 0}>↑</SmallBtn>
            <SmallBtn label="Turun" onClick={() => move(i, 1)} disabled={i === items.length - 1}>↓</SmallBtn>
            <SmallBtn label="Hapus" onClick={() => onChange(items.filter((_, j) => j !== i))}>✕</SmallBtn>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 10 }}>
            <ItemSettings pageId={pageId} it={it} set={(p) => update(i, p)} />
          </div>
        </div>
      ))}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <button type="button" onClick={addText} style={{ ...ctl, height: 34, cursor: "pointer", fontWeight: 600 }}>+ Tambah teks</button>
        <button type="button" onClick={addButton} style={{ ...ctl, height: 34, cursor: "pointer", fontWeight: 600 }}>+ Tambah tombol</button>
      </div>
    </div>
  );
}

function ItemSettings({ pageId, it, set }: { pageId: string; it: StepItem; set: (p: Partial<StepItem>) => void }) {
  const t = (label: string, key: keyof StepItem, multi = false, ph = "") => (
    <Row label={label}>
      {multi ? (
        <textarea value={String(it[key] ?? "")} onChange={(e) => set({ [key]: e.target.value })} rows={3} placeholder={ph} style={{ ...ctl, height: "auto", padding: 8 }} />
      ) : (
        <input value={String(it[key] ?? "")} onChange={(e) => set({ [key]: e.target.value })} placeholder={ph} style={ctl} />
      )}
    </Row>
  );
  const wajib = (
    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
      <input type="checkbox" checked={it.wajib !== "tidak"} onChange={(e) => set({ wajib: e.target.checked ? "ya" : "tidak" })} /> Wajib diisi
    </label>
  );
  const file = (label: string) => (
    <Row label={label}><ImageUploadField pageId={pageId} value={it.url} onChange={(v) => set({ url: v })} allowPdf /></Row>
  );

  switch (it.jenis) {
    case "teks":
      return (
        <>
          {t("Isi teks", "teks", true)}
          <Row label="Tampilan">
            <select value={it.gaya} onChange={(e) => set({ gaya: e.target.value as StepItem["gaya"] })} style={ctl}>
              <option value="biasa">Biasa</option>
              <option value="judul">Judul</option>
              <option value="kotak">Kotak warna</option>
            </select>
          </Row>
        </>
      );
    case "gambar":
      return file("Gambar atau link video YouTube");
    case "agama":
    case "pilihan":
      return (<>{t("Pertanyaan", "teks")}{t("Pilihan (pisahkan koma)", "pilihan")}{wajib}</>);
    case "nama":
      return t("Label kolom", "teks", false, "Nama");
    case "wa":
      return t("Label kolom", "teks", false, "No. WhatsApp");
    case "usia":
      return (<>{t("Label kolom", "teks", false, "Usia")}{wajib}</>);
    case "kota":
      return (<>{t("Label kolom", "teks", false, "Kota")}{t("Pilihan kota (kosong = diketik bebas)", "pilihan")}{wajib}</>);
    case "isian":
      return (<>{t("Nama kolom", "teks")}{t("Pilihan (kosong = diketik bebas)", "pilihan")}{wajib}</>);
    case "persetujuan":
      return (<>{t("Kalimat persetujuan", "teks", true)}{wajib}</>);
    case "kesaksian":
      return (<>{t("Label kolom cerita", "teks")}{wajib}</>);
    case "yatidak":
      return (
        <>
          {t("Pertanyaan", "teks", true)}
          {t("Tulisan tombol YA", "tombol")}
          {t("Tulisan tombol TIDAK", "tombol2")}
          <Row label="Jika TIDAK, lompat ke layar nomor (0 = tutup)">
            <input type="number" min={0} max={20} value={it.lompat ?? 0} onChange={(e) => set({ lompat: Number(e.target.value) || 0 })} style={ctl} />
          </Row>
          <p style={{ margin: 0, fontSize: 12, color: "#4B5567" }}>Jika YA, lanjut ke layar berikutnya.</p>
        </>
      );
    case "pdf":
      return (<>{t("Tulisan tombol", "tombol")}{file("File PDF")}</>);
    case "tombolwa":
      return (<>{t("Tulisan tombol", "tombol")}{t("Pesan awal WA", "pesan", true)}{t("Nomor khusus (kosong = nomor tim)", "url")}</>);
    case "link":
      return (<>{t("Tulisan tombol", "tombol")}{t("Alamat link", "url", false, "https://…")}</>);
    case "tombol":
      return (
        <>
          {t("Tulisan tombol", "tombol")}
          <Row label="Bentuk">
            <select value={it.bentuk} onChange={(e) => set({ bentuk: e.target.value as StepItem["bentuk"] })} style={ctl}>
              <option value="penuh">Penuh (warna tema)</option>
              <option value="garis">Garis</option>
              <option value="hijau">Hijau (WhatsApp)</option>
            </select>
          </Row>
          <Row label="Saat diklik">
            <select value={it.aksi} onChange={(e) => set({ aksi: e.target.value as StepItem["aksi"] })} style={ctl}>
              {BUTTON_ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </Row>
          {it.aksi === "layar" && (
            <Row label="Lompat ke layar nomor">
              <input type="number" min={1} max={20} value={it.lompat || 1} onChange={(e) => set({ lompat: Number(e.target.value) || 1 })} style={ctl} />
            </Row>
          )}
          {it.aksi === "pesan" && t("Pesan yang muncul", "pesan", true)}
          {it.aksi === "wa" && (<>{t("Nomor WA (kosong = nomor tim)", "url", false, "62812…")}{t("Pesan awal WA", "pesan", true)}</>)}
          {it.aksi === "link" && t("Alamat link", "url", false, "https://…")}
          {t("Event pixel (opsional)", "pixel", false, "mis. KlikDidoakan")}
        </>
      );
    case "share":
      return (
        <>
          {t("Judul ajakan", "teks")}
          {t("Teks ajakan", "tombol", true)}
          {file("Gambar atau link video YouTube untuk dibagikan")}
          {t("Caption yang ikut terkirim", "pesan", true)}
          {t("Link yang dibagikan (opsional): link postingan iklan FB/IG. Kosongkan = link halaman ini", "bagikan", false, "https://www.facebook.com/… atau https://www.instagram.com/p/…")}
        </>
      );
  }
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, fontWeight: 600, color: "#2B3548" }}>
      {label}
      {children}
    </label>
  );
}

function SmallBtn({ children, label, onClick, disabled }: { children: ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      style={{ width: 28, height: 28, border: "1px solid #C9D0DB", borderRadius: 6, background: "#fff", cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.4 : 1 }}>
      {children}
    </button>
  );
}

const ctl: CSSProperties = {
  height: 34, padding: "0 8px", border: "1px solid #C9D0DB", borderRadius: 6, fontSize: 13, fontFamily: "inherit", background: "#fff", color: "#14213D",
};
