"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { track, visitContext } from "@/lib/track";
import { isValidVisitorWa, normalizeWa, waLink } from "@/lib/wa";
import type { FlowTexts } from "@/lib/flow";

type Step = "agama" | "followup" | "kontak" | "selesai" | "belum";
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
    setStep(yes ? "kontak" : "selesai");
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
      setStep("selesai");
    } catch {
      setErr("Gagal mengirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setSending(false);
    }
  };

  if (!step) return null;

  const dots = step === "belum" ? 1 : step === "agama" ? 2 : step === "followup" ? 3 : 4;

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

        {step === "selesai" && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center", paddingTop: 40 }}>
            <div aria-hidden="true" style={S.check}>✓</div>
            <h2 style={S.h}>{texts.thanksTitle}</h2>
            <p style={S.p}>{texts.thanksText}</p>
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
  card: {
    display: "flex", flexDirection: "column", gap: 18, padding: 22, borderRadius: 14, marginTop: 24,
    background: "rgba(255,255,255,0.85)", border: "1px solid rgba(20,33,61,0.12)",
  },
  check: {
    width: 72, height: 72, borderRadius: 999, background: "#E7F6EC", color: "#15803D", fontSize: 36,
    display: "flex", alignItems: "center", justifyContent: "center",
  },
};
