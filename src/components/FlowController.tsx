"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { sessionId, track, visitContext } from "@/lib/track";
import { shareTarget, shareUrl, type ShareChannel } from "@/lib/share";
import { youtubeEmbed } from "@/lib/youtube";
import { isValidVisitorWa, normalizeWa, waLink } from "@/lib/wa";
import type { FlowTexts } from "@/lib/flow";

type Step = "agama" | "followup" | "kontak" | "kesaksian" | "selesai" | "belum";
type Answer = "YA" | "BELUM";

/**
 * Menjalankan alur salvation di halaman publik.
 * Tombol dengan data-cbn-action="ya" | "belum" | "wa" ditangani di sini (event delegation).
 */
export default function FlowController({ pageId, texts, waNumber, pageBg }: {
  pageId: string; texts: FlowTexts; waNumber: string; pageBg: string;
}) {
  const [step, setStep] = useState<Step | null>(null);
  const [answer, setAnswer] = useState<Answer>("YA");
  const [agama, setAgama] = useState<string | null>(null);
  const [nama, setNama] = useState("");
  const [wa, setWa] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [cerita, setCerita] = useState("");
  const [media, setMedia] = useState<File | null>(null);
  const [copied, setCopied] = useState(false);
  const religions = texts.religions.split(",").map((r) => r.trim()).filter(Boolean);
  const hasWa = normalizeWa(waNumber).length >= 10;
  const askWaUrl = waLink(waNumber, texts.waMessage);

  // Klik tombol di halaman.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-cbn-action]");
      if (!el) return;
      const action = el.dataset.cbnAction;
      if (action === "ya") {
        e.preventDefault();
        track(pageId, "answer_yes");
        setAnswer("YA");
        setStep("agama");
      } else if (action === "belum") {
        e.preventDefault();
        track(pageId, "answer_notyet");
        setAnswer("BELUM");
        setStep("belum");
      } else if (action === "wa") {
        track(pageId, "ask_wa");
        // Tombol WA tanpa nomor sendiri memakai nomor tim dari Pengaturan halaman.
        if (el.getAttribute("href") === "#") {
          e.preventDefault();
          if (normalizeWa(waNumber).length >= 10) {
            window.open(waLink(waNumber, el.dataset.cbnWaMsg || texts.waMessage), "_blank", "noopener");
          }
        }
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [pageId, waNumber, texts.waMessage]);

  // "Sampai ke doa" = tombol jawaban pertama terlihat di layar.
  useEffect(() => {
    const target = document.querySelector('[data-cbn-action="ya"], [data-cbn-action="belum"]');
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

  // Kunci scroll halaman di belakang saat alur terbuka.
  useEffect(() => {
    if (!step) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [step]);

  const chooseWilling = (yes: boolean) => {
    track(pageId, yes ? "willing_yes" : "willing_no");
    setStep(yes ? "kontak" : "kesaksian");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (nama.trim().length < 2) return setErr("Mohon isi nama Anda.");
    if (!isValidVisitorWa(wa)) return setErr("Nomor WhatsApp belum benar. Contoh: 0812 3456 7890");
    setSending(true);
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pageId, nama: nama.trim(), wa, answer, agama, ...visitContext() }),
      });
      if (!res.ok) throw new Error();
      setStep(answer === "YA" ? "kesaksian" : "selesai");
    } catch {
      setErr("Gagal mengirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setSending(false);
    }
  };

  const sendTestimony = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (cerita.trim().length < 3 && !media) return setErr("Tuliskan ceritamu terlebih dahulu.");
    if (media && media.size > 50 * 1024 * 1024) return setErr("File maksimal 50 MB.");
    setSending(true);
    try {
      let mediaPath: string | null = null;
      if (media) {
        // Firebase hanya dimuat saat ada file yang diunggah.
        const [{ auth, storage }, { signInAnonymously }, { ref, uploadBytes }] = await Promise.all([
          import("@/lib/firebase-client"), import("firebase/auth"), import("firebase/storage"),
        ]);
        if (!auth.currentUser) await signInAnonymously(auth);
        const ext = (media.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
        mediaPath = `testimonies/${pageId}/${sessionId()}-${Date.now()}.${ext}`;
        await uploadBytes(ref(storage, mediaPath), media, { contentType: media.type });
      }
      const res = await fetch("/api/testimony", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pageId, cerita: cerita.trim(), nama: nama.trim(), mediaPath, ...visitContext() }),
      });
      if (!res.ok) throw new Error();
      setStep("selesai");
    } catch {
      setErr("Gagal mengirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setSending(false);
    }
  };

  const share = async (channel: ShareChannel) => {
    track(pageId, "share", channel);
    if (channel === "salin") {
      try {
        await navigator.clipboard.writeText(texts.shareCaption ? `${texts.shareCaption}\n${shareUrl("salin")}` : shareUrl("salin"));
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch { /* clipboard ditolak */ }
      return;
    }
    if (channel === "lainnya") {
      try {
        await navigator.share({ title: document.title, text: texts.shareCaption, url: shareUrl("lainnya") });
      } catch { /* dibatalkan */ }
      return;
    }
    window.open(shareTarget(channel, texts.shareCaption), "_blank", "noopener");
  };

  if (!step) return null;

  const dots = step === "belum" ? 1 : step === "agama" ? 2 : step === "followup" ? 3 : 4;
  const video = youtubeEmbed(texts.shareVideo);
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div role="dialog" aria-modal="true" aria-label="Langkah selanjutnya" style={S.backdrop}>
      <div style={{ ...S.panel, background: pageBg }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 6 }} aria-hidden="true">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} style={{ width: 22, height: 6, borderRadius: 999, background: i <= dots ? "var(--c-text)" : "rgba(20,33,61,0.15)" }} />
            ))}
          </div>
          <button type="button" aria-label="Tutup" onClick={() => setStep(null)} style={S.close}>×</button>
        </div>

        {step === "agama" && (
          <>
            <div style={S.congrats}>{texts.congrats}</div>
            <p style={S.q}>{texts.religionQuestion}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
              {religions.map((r) => (
                <button key={r} type="button" onClick={() => setAgama(r)} aria-pressed={agama === r}
                  style={{ ...S.choice, ...(agama === r ? S.choiceOn : {}) }}>
                  {r}
                </button>
              ))}
            </div>
            <button type="button" disabled={!agama} style={{ ...S.primary, opacity: agama ? 1 : 0.45 }}
              onClick={() => { if (agama) { track(pageId, "religion", agama); setStep("followup"); } }}>
              Lanjut
            </button>
          </>
        )}

        {step === "followup" && (
          <div style={S.card}>
            <p style={{ ...S.q, fontWeight: 700 }}>{texts.followupQuestion}</p>
            {texts.followupNote && <p style={S.p}>{texts.followupNote}</p>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              <button type="button" style={{ ...S.primary, borderRadius: 10, letterSpacing: "0.04em" }} onClick={() => chooseWilling(true)}>
                {texts.followupYes}
              </button>
              <button type="button" style={{ ...S.secondary, borderRadius: 10, letterSpacing: "0.04em" }} onClick={() => chooseWilling(false)}>
                {texts.followupNo}
              </button>
            </div>
          </div>
        )}

        {step === "belum" && (
          <>
            <h2 style={S.h}>{texts.notyetTitle}</h2>
            <p style={S.p}>{texts.notyetText}</p>
            <p style={S.q}>Bolehkah tim kami menghubungi Anda untuk ngobrol dan mendoakan Anda?</p>
            <button type="button" style={S.primary} onClick={() => { track(pageId, "willing_yes"); setStep("kontak"); }}>
              Ya, boleh hubungi saya
            </button>
            {hasWa && (
              <a href={askWaUrl} target="_blank" rel="noreferrer" style={S.wa} onClick={() => track(pageId, "ask_wa")}>
                Mau tanya dulu via WhatsApp
              </a>
            )}
            <button type="button" style={S.link} onClick={() => setStep(null)}>Kembali ke halaman</button>
          </>
        )}

        {step === "kontak" && (
          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2 style={S.h}>{texts.contactTitle}</h2>
            <label style={S.label}>
              Nama
              <input value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" maxLength={80}
                placeholder="Nama lengkap" style={S.input} />
            </label>
            <label style={S.label}>
              No. WhatsApp
              <input value={wa} onChange={(e) => setWa(e.target.value)} type="tel" inputMode="tel" autoComplete="tel"
                maxLength={20} placeholder="08xx xxxx xxxx" style={S.input} />
            </label>
            <p style={{ ...S.p, fontSize: 13 }}>{texts.privacyNote}</p>
            {err && <p role="alert" style={{ margin: 0, color: "#B42318", fontSize: 14 }}>{err}</p>}
            <button type="submit" disabled={sending} style={{ ...S.primary, opacity: sending ? 0.6 : 1 }}>
              {sending ? "Mengirim…" : "Kirim"}
            </button>
          </form>
        )}

        {step === "kesaksian" && (
          <form onSubmit={sendTestimony} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <h2 style={S.h}>{texts.testimonyQuestion}</h2>
            {texts.testimonyNote && <p style={{ ...S.p, fontSize: 14 }}>{texts.testimonyNote}</p>}
            <label style={S.label}>
              Ceritamu
              <textarea value={cerita} onChange={(e) => setCerita(e.target.value)} rows={7} maxLength={5000}
                placeholder="Tuliskan apa yang kamu rasakan…" style={{ ...S.input, height: "auto", padding: "12px 14px", resize: "vertical" }} />
            </label>
            <label style={S.label}>
              <span>Nama <span style={{ fontWeight: 400, color: "#4B5567" }}>(boleh dikosongkan)</span></span>
              <input value={nama} onChange={(e) => setNama(e.target.value)} maxLength={80} placeholder="Nama atau inisial" style={S.input} />
            </label>
            <label style={{ ...S.secondary, minHeight: 48, borderStyle: "dashed", fontSize: 14, cursor: "pointer" }}>
              {media ? `Terpilih: ${media.name.slice(0, 28)}` : "Tambah foto / video (opsional)"}
              <input type="file" accept="image/*,video/*" style={{ display: "none" }}
                onChange={(e) => setMedia(e.target.files?.[0] ?? null)} />
            </label>
            {err && <p role="alert" style={{ margin: 0, color: "#B42318", fontSize: 14 }}>{err}</p>}
            <button type="submit" disabled={sending} style={{ ...S.primary, opacity: sending ? 0.6 : 1 }}>
              {sending ? "Mengirim…" : "Kirim cerita"}
            </button>
            <button type="button" style={S.link} onClick={() => { setErr(null); setStep("selesai"); }}>Lewati</button>
          </form>
        )}

        {step === "selesai" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, textAlign: "center", paddingTop: 8 }}>
              <div aria-hidden="true" style={S.check}>✓</div>
              <h2 style={S.h}>{texts.thanksTitle}</h2>
              <p style={S.p}>{texts.thanksText}</p>
            </div>
            <div style={{ ...S.card, marginTop: 4, gap: 14 }}>
              <h3 style={{ ...S.h, fontSize: 19 }}>{texts.shareTitle}</h3>
              {texts.shareText && <p style={S.p}>{texts.shareText}</p>}
              {video ? (
                <div style={{ aspectRatio: "16 / 9", borderRadius: 12, overflow: "hidden" }}>
                  <iframe src={video} title="Video" style={{ width: "100%", height: "100%", border: 0 }} allowFullScreen />
                </div>
              ) : texts.shareImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={texts.shareImage} alt="" style={{ width: "100%", borderRadius: 12, display: "block" }} />
              ) : null}
              {texts.shareCaption && <p style={{ ...S.p, fontSize: 14, fontStyle: "italic" }}>{texts.shareCaption}</p>}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
                <button type="button" style={{ ...S.shareBtn, background: "#17753F", color: "#fff", border: 0 }} onClick={() => share("whatsapp")}>WhatsApp</button>
                <button type="button" style={{ ...S.shareBtn, background: "#1B4DB1", color: "#fff", border: 0 }} onClick={() => share("facebook")}>Facebook</button>
                <button type="button" style={{ ...S.shareBtn, background: "#1D6FA5", color: "#fff", border: 0 }} onClick={() => share("telegram")}>Telegram</button>
                <button type="button" style={{ ...S.shareBtn, background: "#14213D", color: "#fff", border: 0 }} onClick={() => share("x")}>X</button>
                <button type="button" style={S.shareBtn} onClick={() => share("salin")}>{copied ? "Tersalin ✓" : "Salin link"}</button>
                {canNativeShare ? (
                  <button type="button" style={S.shareBtn} onClick={() => share("lainnya")}>Lainnya…</button>
                ) : texts.shareImage ? (
                  <a href={texts.shareImage} target="_blank" rel="noreferrer" style={{ ...S.shareBtn, textDecoration: "none" }}>Simpan gambar</a>
                ) : <span />}
              </div>
              {texts.shareImage && (
                <p style={{ ...S.p, fontSize: 13 }}>
                  Untuk Story Instagram / TikTok: <a href={texts.shareImage} target="_blank" rel="noreferrer" style={{ color: "var(--c-text)" }}>buka gambar</a>, simpan, lalu unggah dari galeri.
                </p>
              )}
            </div>
            <button type="button" style={S.link} onClick={() => setStep(null)}>Kembali ke halaman</button>
          </div>
        )}
      </div>
    </div>
  );
}

const base: CSSProperties = {
  minHeight: 50, borderRadius: 12, fontSize: 16, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
  display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", width: "100%",
};
const S: Record<string, CSSProperties> = {
  backdrop: { position: "fixed", inset: 0, zIndex: 50, display: "flex", justifyContent: "center", background: "rgba(20,33,61,0.35)" },
  panel: {
    width: "100%", maxWidth: 480, height: "100%", overflowY: "auto", boxSizing: "border-box", padding: "20px 22px 32px",
    display: "flex", flexDirection: "column", gap: 18, color: "#14213D",
  },
  close: { width: 44, height: 44, border: 0, background: "transparent", fontSize: 28, lineHeight: 1, cursor: "pointer", color: "#14213D" },
  congrats: {
    padding: "22px 18px", borderRadius: 14, background: "var(--c-dark)", color: "#fff", textAlign: "center",
    fontWeight: 700, fontSize: 19, lineHeight: 1.35,
  },
  h: { margin: 0, fontSize: 22, lineHeight: 1.3, fontWeight: 700 },
  q: { margin: 0, fontSize: 17, fontWeight: 600, lineHeight: 1.4 },
  p: { margin: 0, fontSize: 15, lineHeight: 1.55, color: "#2B3548" },
  choice: { ...base, minHeight: 48, fontSize: 15, border: "1px solid #C9D0DB", background: "#fff", color: "#14213D" },
  choiceOn: { border: "2px solid var(--c-text)", background: "var(--c-panel)", color: "var(--c-text)" },
  primary: { ...base, border: 0, background: "var(--c-primary)", color: "#fff" },
  secondary: { ...base, border: "1px solid #C9D0DB", background: "#fff", color: "#14213D" },
  wa: { ...base, background: "#E7F6EC", color: "#14532D" },
  link: { ...base, minHeight: 44, border: 0, background: "transparent", color: "var(--c-text)", fontSize: 15 },
  label: { display: "flex", flexDirection: "column", gap: 6, fontSize: 14, fontWeight: 600 },
  input: { height: 48, padding: "0 14px", border: "1px solid #C9D0DB", borderRadius: 10, fontSize: 16, fontFamily: "inherit", background: "#fff" },
  shareBtn: {
    minHeight: 44, borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
    border: "1px solid #C9D0DB", background: "#fff", color: "#14213D", display: "flex", alignItems: "center", justifyContent: "center",
  },
  card: {
    display: "flex", flexDirection: "column", gap: 18, padding: 22, borderRadius: 14, marginTop: 24,
    background: "rgba(255,255,255,0.85)", border: "1px solid rgba(20,33,61,0.12)",
  },
  check: {
    width: 72, height: 72, borderRadius: 999, background: "#E7F6EC", color: "#15803D", fontSize: 36,
    display: "flex", alignItems: "center", justifyContent: "center",
  },
};
