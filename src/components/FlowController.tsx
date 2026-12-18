"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { sessionId, track, visitContext } from "@/lib/track";
import { pixelCustom, pixelLead } from "@/lib/pixel";
import { socialEmbed } from "@/lib/social";
import { pickShareUrl, shareTarget, type ShareChannel } from "@/lib/share";
import { youtubeEmbed } from "@/lib/youtube";
import { isValidVisitorWa, normalizeWa, waLink } from "@/lib/wa";
import { PATH_EVENT, type PathKey, type Paths, type Screen, type StepItem } from "@/lib/paths";

type Answers = {
  nama: string;
  wa: string;
  agama: string | null;
  extra: Record<string, string>; // usia, kota, isian lain, pilihan ganda, persetujuan
  cerita: string;
  media: File | null;
};
const EMPTY: Answers = { nama: "", wa: "", agama: null, extra: {}, cerita: "", media: null };
const INPUT_KINDS = new Set(["nama", "wa", "usia", "kota", "isian", "pilihan", "agama", "persetujuan"]);

/** Nama kolom penyimpanan untuk item isian (dipakai sebagai judul kolom di tabel leads). */
const fieldKey = (it: StepItem) =>
  it.jenis === "usia" ? "Usia" : it.jenis === "kota" ? "Kota" : it.jenis === "persetujuan" ? "Persetujuan" : (it.teks || "Isian").slice(0, 40);

/**
 * Menjalankan alur setelah tombol utama (YA / BELUM / MAU NGOBROL DULU) di halaman publik.
 * Tombol di halaman memakai data-cbn-action; klik ditangani di sini.
 */
export default function FlowController({ pageId, paths, waNumber, pageBg }: {
  pageId: string; paths: Paths; waNumber: string; pageBg: string;
}) {
  const [path, setPath] = useState<PathKey | null>(null);
  const [lastPath, setLastPath] = useState<PathKey | null>(null);
  const [idx, setIdx] = useState(0);
  const [ans, setAns] = useState<Answers>(EMPTY);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null); // pesan dari tombol custom

  const screens: Screen[] = path ? paths[path] : [];
  const screen = screens[idx];

  const open = (p: PathKey) => {
    track(pageId, PATH_EVENT[p]);
    if (!paths[p]?.length) return;
    if (p !== lastPath) setAns(EMPTY); // jalur lain = mulai dari kosong
    setLastPath(p);
    setPath(p);
    setIdx(0);
    setErr(null);
    setMessage(null);
  };
  const close = () => { setPath(null); setMessage(null); };

  // Klik tombol utama di halaman.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-cbn-action]");
      if (!el) return;
      const action = el.dataset.cbnAction;
      if (action === "ya" || action === "belum" || action === "ngobrol") {
        e.preventDefault();
        open(action);
      } else if (action === "wa") {
        track(pageId, "ask_wa");
        if (el.getAttribute("href") === "#") {
          e.preventDefault();
          if (normalizeWa(waNumber).length >= 10) window.open(waLink(waNumber, el.dataset.cbnWaMsg || ""), "_blank", "noopener");
        }
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId, waNumber, paths]);

  // "Sampai ke doa" = tombol utama pertama terlihat di layar.
  useEffect(() => {
    const target = document.querySelector('[data-cbn-action="ya"], [data-cbn-action="belum"], [data-cbn-action="ngobrol"]');
    if (!target || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        track(pageId, "reach_prayer");
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(target);
    return () => io.disconnect();
  }, [pageId]);

  // Catat setiap layar yang dilihat (untuk dashboard per jalur).
  useEffect(() => {
    if (path && screen) track(pageId, "step", `${path}_${idx + 1}`);
  }, [pageId, path, idx, screen]);

  // Kunci scroll halaman di belakang saat alur terbuka.
  useEffect(() => {
    if (!path) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [path]);

  const setExtra = (k: string, v: string) => setAns((a) => ({ ...a, extra: { ...a.extra, [k]: v } }));

  /** Cek isian wajib di layar ini. */
  const validate = (s: Screen): string | null => {
    for (const it of s.items) {
      const req = it.wajib !== "tidak";
      if (it.jenis === "nama" && ans.nama.trim().length < 2) return "Mohon isi nama.";
      if (it.jenis === "wa" && !isValidVisitorWa(ans.wa)) return "Nomor WhatsApp belum benar. Contoh: 0812 3456 7890";
      if (it.jenis === "agama" && req && !ans.agama) return "Silakan pilih salah satu.";
      if (["usia", "kota", "isian", "pilihan"].includes(it.jenis) && req && !(ans.extra[fieldKey(it)] ?? "").trim()) {
        return it.jenis === "pilihan" ? "Silakan pilih salah satu." : `Mohon isi ${fieldKey(it)}.`;
      }
      if (it.jenis === "persetujuan" && req && ans.extra.Persetujuan !== "Setuju") return "Mohon centang persetujuan terlebih dahulu.";
      if (it.jenis === "kesaksian" && req && ans.cerita.trim().length < 3 && !ans.media) return "Tuliskan ceritamu terlebih dahulu.";
    }
    return null;
  };

  /** Simpan data yang terkumpul (lead) dan kesaksian di layar ini. */
  const persist = async (s: Screen) => {
    if (s.items.some((it) => it.jenis === "agama") && ans.agama) track(pageId, "religion", ans.agama);
    const hasInput = s.items.some((it) => INPUT_KINDS.has(it.jenis));
    if (hasInput && (ans.nama.trim() || isValidVisitorWa(ans.wa))) {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pageId, nama: ans.nama.trim(), wa: ans.wa, answer: path === "ya" ? "YA" : path === "belum" ? "BELUM" : "NGOBROL",
          agama: ans.agama, extra: Object.fromEntries(Object.entries(ans.extra).filter(([, v]) => v.trim())), ...visitContext(),
        }),
      });
      if (!res.ok) throw new Error("lead");
      pixelLead(pageId); // sama dengan hitungan "Isi form" di dashboard
    }
    if (s.items.some((it) => it.jenis === "kesaksian") && (ans.cerita.trim().length >= 3 || ans.media)) {
      let mediaPath: string | null = null;
      if (ans.media) {
        const [{ auth, storage }, { signInAnonymously }, { ref, uploadBytes }] = await Promise.all([
          import("@/lib/firebase-client"), import("firebase/auth"), import("firebase/storage"),
        ]);
        if (!auth.currentUser) await signInAnonymously(auth);
        const ext = (ans.media.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
        mediaPath = `testimonies/${pageId}/${sessionId()}-${ans.media.lastModified}-${ans.media.size}.${ext}`;
        await uploadBytes(ref(storage, mediaPath), ans.media, { contentType: ans.media.type });
      }
      const res = await fetch("/api/testimony", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pageId, cerita: ans.cerita.trim(), nama: ans.nama.trim(), mediaPath, ...visitContext() }),
      });
      if (!res.ok) throw new Error("testimony");
    }
  };

  /** Pindah layar: next = nomor layar tujuan (1-based); 0 atau melewati akhir = tutup. */
  const go = async (next: number) => {
    if (!screen) return;
    setErr(null);
    const problem = validate(screen);
    if (problem) return setErr(problem);
    setBusy(true);
    try {
      await persist(screen);
    } catch {
      setBusy(false);
      return setErr("Gagal mengirim. Periksa koneksi lalu coba lagi.");
    }
    setBusy(false);
    if (next < 1 || next > screens.length) return close();
    setIdx(next - 1);
  };

  const answerYesNo = (it: StepItem, yes: boolean) => {
    track(pageId, yes ? "willing_yes" : "willing_no");
    if (yes) return void go(idx + 2);
    // TIDAK: tanpa validasi isian, langsung lompat.
    setErr(null);
    const n = Number(it.lompat) || 0;
    if (n < 1 || n > screens.length) return close();
    setIdx(n - 1);
  };

  /** Tombol custom di dalam layar. */
  const customButton = (it: StepItem) => {
    // Dicatat per jalur, layar, dan urutan tombol custom di layar itu: mis. button_belum_2_1.
    const nth = screen.items.filter((x) => x.jenis === "tombol").indexOf(it) + 1;
    track(pageId, "button", `${path}_${idx + 1}_${nth}`);
    pixelCustom(it.pixel);
    setErr(null);
    switch (it.aksi) {
      case "lanjut": return void go(idx + 2);
      case "layar": {
        const n = Number(it.lompat) || 0;
        if (n < 1 || n > screens.length) return close();
        return setIdx(n - 1);
      }
      case "pesan": return setMessage(it.pesan || "Terima kasih.");
      case "wa": {
        const num = it.url || waNumber;
        track(pageId, "ask_wa"); // ikut terhitung di TANYA WA
        if (normalizeWa(num).length >= 10) window.open(waLink(num, it.pesan), "_blank", "noopener");
        return;
      }
      case "link": if (it.url) window.open(it.url, "_blank", "noopener"); return;
      default: return close();
    }
  };

  const share = async (channel: ShareChannel, caption: string, custom?: string) => {
    track(pageId, "share", channel);
    if (channel === "salin") {
      const link = pickShareUrl("salin", custom);
      try {
        await navigator.clipboard.writeText(caption ? `${caption}\n${link}` : link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch { /* clipboard ditolak */ }
      return;
    }
    if (channel === "lainnya") {
      try { await navigator.share({ title: document.title, text: caption, url: pickShareUrl("lainnya", custom) }); } catch { /* batal */ }
      return;
    }
    window.open(shareTarget(channel, caption, custom), "_blank", "noopener");
  };

  if (!path || !screen) return null;

  const yesNo = screen.items.find((it) => it.jenis === "yatidak");
  const isLast = idx === screens.length - 1;
  const hasInputs = screen.items.some((it) => INPUT_KINDS.has(it.jenis) || it.jenis === "kesaksian");
  const nextLabel = screen.tombolLanjut || (hasInputs ? "Kirim" : isLast ? "Tutup" : "Lanjut");
  const showNext = !yesNo && screen.tampilLanjut !== "tidak";
  // Tombol custom yang berada paling bawah tampil SETELAH tombol utama (mis. Kirim, lalu "Tidak, saya belum siap").
  let tailStart = screen.items.length;
  while (tailStart > 0 && screen.items[tailStart - 1].jenis === "tombol") tailStart--;
  const body = screen.items.slice(0, tailStart);
  const tail = screen.items.slice(tailStart);
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const renderItem = (it: StepItem, i: number) => {
    const key = `${idx}-${i}`;
    const opsional = it.wajib === "tidak" ? <span style={{ fontWeight: 400, color: "#4B5567" }}> (opsional)</span> : null;
    switch (it.jenis) {
      case "teks":
        if (!it.teks) return null;
        if (it.gaya === "kotak") return <div key={key} style={S.box}>{it.teks}</div>;
        if (it.gaya === "judul") return <h2 key={key} style={S.h}>{it.teks}</h2>;
        return <p key={key} style={{ ...S.p, whiteSpace: "pre-line" }}>{it.teks}</p>;
      case "gambar": {
        const v = youtubeEmbed(it.url);
        if (v) return <div key={key} style={S.video}><iframe src={v} title="Video" style={{ width: "100%", height: "100%", border: 0 }} allowFullScreen /></div>;
        // eslint-disable-next-line @next/next/no-img-element
        return it.url ? <img key={key} src={it.url} alt={it.teks} style={{ width: "100%", borderRadius: 12, display: "block" }} /> : null;
      }
      case "agama":
      case "pilihan": {
        const opts = (it.pilihan || (it.jenis === "agama" ? "Kristen, Katolik, Islam, Hindu, Buddha, Lainnya" : "")).split(",").map((o) => o.trim()).filter(Boolean);
        const cur = it.jenis === "agama" ? ans.agama : ans.extra[fieldKey(it)];
        const pick = (o: string) => (it.jenis === "agama" ? setAns((a) => ({ ...a, agama: o })) : setExtra(fieldKey(it), o));
        return (
          <div key={key} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {it.teks && <p style={S.q}>{it.teks}</p>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
              {opts.map((o) => (
                <button key={o} type="button" aria-pressed={cur === o} onClick={() => pick(o)} style={{ ...S.choice, ...(cur === o ? S.choiceOn : {}) }}>{o}</button>
              ))}
            </div>
          </div>
        );
      }
      case "nama":
        return (
          <label key={key} style={S.label}>{it.teks || "Nama"}
            <input value={ans.nama} onChange={(e) => setAns((a) => ({ ...a, nama: e.target.value }))} autoComplete="name" maxLength={80} placeholder="Nama lengkap" style={S.input} />
          </label>
        );
      case "wa":
        return (
          <label key={key} style={S.label}>{it.teks || "No. WhatsApp"}
            <input value={ans.wa} onChange={(e) => setAns((a) => ({ ...a, wa: e.target.value }))} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="08xx xxxx xxxx" style={S.input} />
          </label>
        );
      case "usia":
      case "kota":
      case "isian": {
        const k = fieldKey(it);
        const v = ans.extra[k] ?? "";
        const opts = it.pilihan.split(",").map((o) => o.trim()).filter(Boolean);
        return (
          <label key={key} style={S.label}><span>{it.jenis === "isian" ? it.teks || "Isian" : it.teks || k}{opsional}</span>
            {opts.length ? (
              <select value={v} onChange={(e) => setExtra(k, e.target.value)} style={S.input}>
                <option value="">Pilih…</option>
                {opts.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <input value={v} onChange={(e) => setExtra(k, e.target.value)} maxLength={it.jenis === "usia" ? 3 : 120}
                type={it.jenis === "usia" ? "number" : "text"} inputMode={it.jenis === "usia" ? "numeric" : undefined}
                autoComplete={it.jenis === "kota" ? "address-level2" : undefined} style={S.input} />
            )}
          </label>
        );
      }
      case "persetujuan":
        return (
          <label key={key} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, lineHeight: 1.5 }}>
            <input type="checkbox" checked={ans.extra.Persetujuan === "Setuju"} onChange={(e) => setExtra("Persetujuan", e.target.checked ? "Setuju" : "")}
              style={{ width: 22, height: 22, marginTop: 1, accentColor: "var(--c-text)", flex: "none" }} />
            <span>{it.teks || "Saya setuju data saya dipakai tim CBN untuk follow up."}</span>
          </label>
        );
      case "kesaksian":
        return (
          <div key={key} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <label style={S.label}><span>{it.teks || "Ceritamu"}{opsional}</span>
              <textarea value={ans.cerita} onChange={(e) => setAns((a) => ({ ...a, cerita: e.target.value }))} rows={6} maxLength={5000}
                placeholder="Tuliskan apa yang kamu rasakan…" style={{ ...S.input, height: "auto", padding: "12px 14px", resize: "vertical" }} />
            </label>
            <label style={{ ...S.secondary, minHeight: 48, borderStyle: "dashed", fontSize: 14, cursor: "pointer" }}>
              {ans.media ? `Terpilih: ${ans.media.name.slice(0, 28)}` : "Tambah foto / video (opsional)"}
              <input type="file" accept="image/*,video/*" style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  if (f && f.size > 50 * 1024 * 1024) return setErr("File maksimal 50 MB.");
                  setAns((a) => ({ ...a, media: f }));
                }} />
            </label>
          </div>
        );
      case "yatidak":
        return (
          <div key={key} style={S.card}>
            {it.teks && <p style={{ ...S.q, fontWeight: 700 }}>{it.teks}</p>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              <button type="button" disabled={busy} style={{ ...S.primary, borderRadius: 10 }} data-cbn-btn={it.tombol || "YA"} onClick={() => answerYesNo(it, true)}>{it.tombol || "YA"}</button>
              <button type="button" disabled={busy} style={{ ...S.secondary, borderRadius: 10 }} data-cbn-btn={it.tombol2 || "TIDAK"} onClick={() => answerYesNo(it, false)}>{it.tombol2 || "TIDAK"}</button>
            </div>
          </div>
        );
      case "share": {
        const v = youtubeEmbed(it.url);
        // Link FB/IG (di kolom gambar atau "Link yang dibagikan") ditampilkan sebagai postingan, bukan gambar.
        const social = v ? null : socialEmbed(it.url) ?? (it.url ? null : socialEmbed(it.bagikan));
        return (
          <div key={key} style={{ ...S.card, gap: 14 }}>
            {it.teks && <h3 style={{ ...S.h, fontSize: 19 }}>{it.teks}</h3>}
            {it.tombol && <p style={S.p}>{it.tombol}</p>}
            {v ? (
              <div style={S.video}><iframe src={v} title="Video" style={{ width: "100%", height: "100%", border: 0 }} allowFullScreen /></div>
            ) : it.url && !social ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={it.url} alt="" style={{ width: "100%", borderRadius: 12, display: "block" }} />
            ) : social ? (
              <div style={{ borderRadius: 12, overflow: "hidden", background: "#F1F5F9", height: social.kind === "fb-video" ? undefined : 560, aspectRatio: social.kind === "fb-video" ? "4 / 5" : undefined }}>
                <iframe src={social.src} title="Postingan" style={{ width: "100%", height: "100%", border: 0, display: "block" }}
                  scrolling="no" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen loading="lazy" />
              </div>
            ) : null}
            {it.pesan && <p style={{ ...S.p, fontSize: 14, fontStyle: "italic" }}>{it.pesan}</p>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              <button type="button" style={{ ...S.shareBtn, background: "#17753F", color: "#fff", border: 0 }} onClick={() => share("whatsapp", it.pesan, it.bagikan)}>WhatsApp</button>
              <button type="button" style={{ ...S.shareBtn, background: "#1B4DB1", color: "#fff", border: 0 }} onClick={() => share("facebook", it.pesan, it.bagikan)}>Facebook</button>
              <button type="button" style={{ ...S.shareBtn, background: "#1D6FA5", color: "#fff", border: 0 }} onClick={() => share("telegram", it.pesan, it.bagikan)}>Telegram</button>
              <button type="button" style={{ ...S.shareBtn, background: "#14213D", color: "#fff", border: 0 }} onClick={() => share("x", it.pesan, it.bagikan)}>X</button>
              <button type="button" style={S.shareBtn} onClick={() => share("salin", it.pesan, it.bagikan)}>{copied ? "Tersalin ✓" : "Salin link"}</button>
              {canNativeShare ? (
                <button type="button" style={S.shareBtn} onClick={() => share("lainnya", it.pesan, it.bagikan)}>Lainnya…</button>
              ) : it.url && !v && !social ? (
                <a href={it.url} target="_blank" rel="noreferrer" style={{ ...S.shareBtn, textDecoration: "none" }}>Simpan gambar</a>
              ) : <span />}
            </div>
          </div>
        );
      }
      case "tombolwa": {
        const num = it.url || waNumber;
        if (normalizeWa(num).length < 10) return null;
        return (
          <a key={key} data-cbn-btn={it.tombol || "Chat via WhatsApp"} href={waLink(num, it.pesan)} target="_blank" rel="noreferrer" style={{ ...S.base, background: "#17753F", color: "#fff" }}
            onClick={() => track(pageId, "ask_wa")}>{it.tombol || "Chat via WhatsApp"}</a>
        );
      }
      case "pdf":
        return it.url ? (
          <a key={key} data-cbn-btn={it.tombol || "Download PDF"} href={it.url} target="_blank" rel="noreferrer" download style={{ ...S.base, background: "var(--c-dark)", color: "#fff" }}
            onClick={() => track(pageId, "download")}>{it.tombol || "Download PDF"}</a>
        ) : null;
      case "tombol": {
        const look = it.bentuk === "garis"
          ? { border: "2px solid var(--c-text)", color: "var(--c-text)", background: "#fff" }
          : it.bentuk === "hijau" ? { border: 0, background: "#17753F", color: "#fff" } : { border: 0, background: "var(--c-primary)", color: "#fff" };
        return (
          <button key={key} type="button" disabled={busy} data-cbn-btn={it.tombol || "Tombol"} onClick={() => customButton(it)} style={{ ...S.base, ...look }}>
            {it.tombol || "Tombol"}
          </button>
        );
      }
      case "link":
        return it.url ? (
          <a key={key} data-cbn-btn={it.tombol || "Buka link"} href={it.url} target="_blank" rel="noreferrer" style={{ ...S.base, border: "2px solid var(--c-text)", color: "var(--c-text)", background: "#fff" }}
            onClick={() => track(pageId, "link")}>{it.tombol || "Buka link"}</a>
        ) : null;
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Langkah selanjutnya" style={S.backdrop}>
      <div style={{ ...S.panel, background: pageBg }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 6 }} aria-hidden="true">
            {screens.length > 1 && screens.map((_, i) => (
              <span key={i} style={{ width: 22, height: 6, borderRadius: 999, background: i <= idx ? "var(--c-text)" : "rgba(20,33,61,0.15)" }} />
            ))}
          </div>
          <button type="button" aria-label="Tutup" onClick={close} style={S.close}>×</button>
        </div>

        {message ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18, paddingTop: 24 }}>
            <p style={{ ...S.box, fontWeight: 600, margin: 0 }}>{message}</p>
            <button type="button" onClick={close} style={S.primary}>Tutup</button>
          </div>
        ) : (
          <>
            {screen.judul && <h2 style={S.h}>{screen.judul}</h2>}
            {body.map(renderItem)}
          </>
        )}

        {err && !message && <p role="alert" style={{ margin: 0, color: "#B42318", fontSize: 14 }}>{err}</p>}

        {/* Layar dengan YA/TIDAK berpindah lewat jawaban itu; layar lain lewat tombol utama (bisa disembunyikan). */}
        {showNext && !message && (
          <button type="button" disabled={busy} data-cbn-btn={nextLabel} onClick={() => void go(idx + 2)} style={{ ...S.primary, opacity: busy ? 0.6 : 1 }}>
            {busy ? "Mengirim…" : nextLabel}
          </button>
        )}

        {!message && tail.map((it, i) => renderItem(it, tailStart + i))}
      </div>
    </div>
  );
}

const base: CSSProperties = {
  minHeight: 50, borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
  display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", width: "100%",
  boxSizing: "border-box", textAlign: "center", padding: "8px 16px",
};
const S: Record<string, CSSProperties> = {
  base,
  backdrop: { position: "fixed", inset: 0, zIndex: 50, display: "flex", justifyContent: "center", background: "rgba(20,33,61,0.35)" },
  panel: {
    width: "100%", maxWidth: 480, height: "100%", overflowY: "auto", boxSizing: "border-box", padding: "20px 22px 32px",
    display: "flex", flexDirection: "column", gap: 18, color: "#14213D",
  },
  close: { width: 44, height: 44, border: 0, background: "transparent", fontSize: 28, lineHeight: 1, cursor: "pointer", color: "#14213D" },
  box: {
    padding: "22px 18px", borderRadius: 14, background: "var(--c-dark)", color: "#fff", textAlign: "center",
    fontWeight: 700, fontSize: 19, lineHeight: 1.35, whiteSpace: "pre-line",
  },
  video: { aspectRatio: "16 / 9", borderRadius: 12, overflow: "hidden" },
  h: { margin: 0, fontSize: 22, lineHeight: 1.3, fontWeight: 700 },
  q: { margin: 0, fontSize: 17, fontWeight: 600, lineHeight: 1.4 },
  p: { margin: 0, fontSize: 15, lineHeight: 1.55, color: "#2B3548" },
  choice: { ...base, minHeight: 48, fontSize: 15, border: "1px solid #C9D0DB", background: "#fff", color: "#14213D" },
  choiceOn: { border: "2px solid var(--c-text)", background: "var(--c-panel)", color: "var(--c-text)" },
  primary: { ...base, border: 0, background: "var(--c-primary)", color: "#fff" },
  secondary: { ...base, border: "1px solid #C9D0DB", background: "#fff", color: "#14213D" },
  label: { display: "flex", flexDirection: "column", gap: 6, fontSize: 14, fontWeight: 600 },
  input: { height: 48, padding: "0 14px", border: "1px solid #C9D0DB", borderRadius: 10, fontSize: 16, fontFamily: "inherit", background: "#fff" },
  shareBtn: {
    minHeight: 44, borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
    border: "1px solid #C9D0DB", background: "#fff", color: "#14213D", display: "flex", alignItems: "center", justifyContent: "center",
  },
  card: {
    display: "flex", flexDirection: "column", gap: 18, padding: 22, borderRadius: 14,
    background: "rgba(255,255,255,0.85)", border: "1px solid rgba(20,33,61,0.12)",
  },
};
