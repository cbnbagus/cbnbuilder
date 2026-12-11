"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { deleteTemplate, listTemplates, saveTemplate, type Template, type TemplateScope } from "@/lib/templates";
import type { PageData } from "@/puck/config";

/** Jendela template di editor: simpan halaman/alur sebagai template, atau pakai template yang ada. */
export default function TemplateDialog({ current, userEmail, onApply, onClose }: {
  current: PageData;
  userEmail: string;
  onApply: (tpl: Template, mode: TemplateScope) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"simpan" | "pakai">("simpan");
  const [name, setName] = useState("");
  const [scope, setScope] = useState<TemplateScope>("alur");
  const [list, setList] = useState<Template[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => listTemplates().then(setList).catch((e) => setMsg(e.message));
  useEffect(() => { void load(); }, []);

  const save = async () => {
    if (!name.trim()) return setMsg("Beri nama template terlebih dahulu.");
    setBusy(true);
    setMsg(null);
    try {
      await saveTemplate(name, scope, current, userEmail);
      setMsg(`Template "${name.trim()}" tersimpan. Bisa dipakai di halaman lain.`);
      setName("");
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Gagal menyimpan template");
    } finally {
      setBusy(false);
    }
  };

  const apply = (tpl: Template, mode: TemplateScope) => {
    const what = mode === "alur" ? "alur setelah tombol" : "SELURUH isi halaman (blok, tema, dan alur)";
    if (!window.confirm(`Ganti ${what} halaman ini dengan template "${tpl.name}"? Belum tersimpan sampai Anda klik Simpan.`)) return;
    onApply(tpl, mode);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Template" style={S.backdrop} onClick={onClose}>
      <div style={S.panel} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>Template</h2>
          <button type="button" aria-label="Tutup" onClick={onClose} style={S.x}>×</button>
        </div>
        <div style={{ display: "flex", border: "1px solid #C9D0DB", borderRadius: 8, overflow: "hidden", width: "fit-content" }}>
          {(["simpan", "pakai"] as const).map((t) => (
            <button key={t} type="button" onClick={() => { setTab(t); setMsg(null); }}
              style={{ ...S.tab, ...(tab === t ? { background: "#14213D", color: "#fff", fontWeight: 600 } : {}) }}>
              {t === "simpan" ? "Simpan sebagai template" : "Pakai template"}
            </button>
          ))}
        </div>

        {tab === "simpan" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <label style={S.label}>Nama template
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Alur Salvation Standar" style={S.input} />
            </label>
            <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Yang disimpan</legend>
              <label style={S.radio}>
                <input type="radio" checked={scope === "alur"} onChange={() => setScope("alur")} />
                <span><strong>Hanya alur setelah tombol</strong> (YA / BELUM / MAU NGOBROL DULU). Cocok untuk campaign baru dengan isi halaman berbeda.</span>
              </label>
              <label style={S.radio}>
                <input type="radio" checked={scope === "halaman"} onChange={() => setScope("halaman")} />
                <span><strong>Seluruh halaman</strong>: semua blok, tema, dan alur. Domain tidak ikut.</span>
              </label>
            </fieldset>
            <button type="button" disabled={busy} onClick={() => void save()} style={S.primary}>{busy ? "Menyimpan…" : "Simpan template"}</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {list === null && <p style={S.muted}>Memuat…</p>}
            {list?.length === 0 && <p style={S.muted}>Belum ada template. Simpan dulu dari halaman yang sudah jadi.</p>}
            {list?.map((t) => (
              <div key={t.id} style={S.row}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 600 }}>{t.name}</p>
                  <p style={{ ...S.muted, fontSize: 12 }}>{t.scope === "alur" ? "Alur setelah tombol" : "Seluruh halaman"} · {t.createdBy}</p>
                </div>
                <button type="button" onClick={() => apply(t, "alur")} style={S.small}>Pakai alurnya</button>
                {t.scope === "halaman" && <button type="button" onClick={() => apply(t, "halaman")} style={S.small}>Pakai semua</button>}
                <button type="button" aria-label={`Hapus template ${t.name}`} title="Hapus template"
                  onClick={async () => { if (window.confirm(`Hapus template "${t.name}"?`)) { await deleteTemplate(t.id); await load(); } }}
                  style={{ ...S.small, color: "#B42318" }}>Hapus</button>
              </div>
            ))}
          </div>
        )}
        {msg && <p role="status" style={{ margin: 0, fontSize: 14, color: "#14532D" }}>{msg}</p>}
      </div>
    </div>
  );
}

const S: Record<string, CSSProperties> = {
  backdrop: { position: "fixed", inset: 0, zIndex: 1000, background: "rgba(20,33,61,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 },
  panel: { width: "100%", maxWidth: 560, maxHeight: "90vh", overflowY: "auto", background: "#fff", borderRadius: 12, padding: 24, display: "flex", flexDirection: "column", gap: 16, color: "#14213D", fontFamily: "inherit" },
  x: { width: 40, height: 40, border: 0, background: "transparent", fontSize: 26, cursor: "pointer" },
  tab: { height: 38, padding: "0 14px", border: 0, background: "#fff", cursor: "pointer", fontSize: 14 },
  label: { display: "flex", flexDirection: "column", gap: 6, fontSize: 14, fontWeight: 600 },
  input: { height: 42, padding: "0 12px", border: "1px solid #C9D0DB", borderRadius: 8, fontSize: 15, fontFamily: "inherit" },
  radio: { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14, lineHeight: 1.45, cursor: "pointer" },
  primary: { height: 42, border: 0, borderRadius: 8, background: "#1D4ED8", color: "#fff", fontWeight: 600, fontSize: 15, cursor: "pointer" },
  row: { display: "flex", alignItems: "center", gap: 8, padding: 12, border: "1px solid #DDE2EA", borderRadius: 8, flexWrap: "wrap" },
  small: { height: 34, padding: "0 10px", border: "1px solid #C9D0DB", borderRadius: 6, background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 },
  muted: { margin: 0, fontSize: 14, color: "#4B5567" },
};
