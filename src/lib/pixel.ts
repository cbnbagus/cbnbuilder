"use client";

/**
 * Pixel iklan (Meta, TikTok, Google). ID diatur per halaman di editor → PixelLoader.
 * Yang dikirim hanya NAMA event. Nama, nomor WA, dan agama pengunjung tidak pernah dikirim ke pixel.
 */
type W = Window & {
  fbq?: (...a: unknown[]) => void;
  ttq?: { track: (name: string, p?: unknown) => void; page: () => void };
  gtag?: (...a: unknown[]) => void;
};

/** Event dari pencatatan dashboard → event pixel. [Meta, TikTok, Google]; standar Meta ditandai "std:". */
const MAP: Record<string, [string, string, string]> = {
  reach_prayer: ["SampaiDoa", "SampaiDoa", "sampai_doa"],
  answer_yes: ["JawabYA", "JawabYA", "jawab_ya"],
  answer_notyet: ["JawabBELUM", "JawabBELUM", "jawab_belum"],
  answer_talk: ["JawabNGOBROL", "JawabNGOBROL", "jawab_ngobrol"],
  willing_yes: ["BersediaDihubungi", "BersediaDihubungi", "bersedia_dihubungi"],
  submit_form: ["std:Lead", "SubmitForm", "generate_lead"],
  ask_wa: ["std:Contact", "Contact", "contact"],
  download: ["Download", "Download", "file_download"],
  share: ["Bagikan", "Bagikan", "share"],
};

function send(meta: string, tiktok: string, google: string) {
  const w = window as W;
  try {
    if (w.fbq) {
      if (meta.startsWith("std:")) w.fbq("track", meta.slice(4));
      else w.fbq("trackCustom", meta);
    }
    w.ttq?.track(tiktok);
    w.gtag?.("event", google);
  } catch {
    /* pixel diblokir / gagal: abaikan */
  }
}

/** Dipanggil dari track(): kirim event pixel yang sepadan (sekali per sesi, ikut aturan dashboard). */
export function pixelFromTrack(type: string) {
  const m = MAP[type];
  if (m) send(...m);
}

/**
 * Setiap klik tombol → event umum "KlikTombol" berisi tulisan tombolnya.
 * Sekali per tulisan tombol per sesi. Pilihan jawaban (agama, pilihan ganda) sengaja tidak dikirim.
 */
export function pixelButton(label?: string) {
  const text = (label ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!text) return;
  try {
    const key = "cbn_px_btn";
    const sent = new Set<string>(JSON.parse(sessionStorage.getItem(key) ?? "[]"));
    if (sent.has(text)) return;
    sent.add(text);
    sessionStorage.setItem(key, JSON.stringify([...sent]));
  } catch {
    /* tetap kirim */
  }
  const w = window as W;
  try {
    w.fbq?.("trackCustom", "KlikTombol", { tombol: text });
    w.ttq?.track("KlikTombol", { content_name: text });
    w.gtag?.("event", "klik_tombol", { button_text: text });
  } catch {
    /* abaikan */
  }
}

/**
 * Lead: form tersimpan di server (/api/lead) sehingga tidak lewat track().
 * Dipanggil setelah form berhasil terkirim; sekali per halaman per sesi.
 */
export function pixelLead(pageId: string) {
  try {
    const key = `cbn_px_lead_${pageId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    /* tetap kirim */
  }
  pixelFromTrack("submit_form");
}

/** Nama event custom dari tombol (mis. "KlikDidoakan"). */
export function pixelCustom(name?: string) {
  const n = (name ?? "").trim().replace(/[^A-Za-z0-9_]/g, "").slice(0, 40);
  if (n) send(n, n, n.toLowerCase());
}
