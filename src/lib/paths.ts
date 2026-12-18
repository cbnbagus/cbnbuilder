import { DEFAULT_FLOW, type FlowTexts, type FormField } from "./flow";

/** Jalur = alur setelah salah satu tombol utama diklik. */
export type PathKey = "ya" | "belum" | "ngobrol";
export const PATH_LABEL: Record<PathKey, string> = { ya: "YA", belum: "BELUM", ngobrol: "MAU NGOBROL DULU" };
export const PATH_EVENT: Record<PathKey, "answer_yes" | "answer_notyet" | "answer_talk"> = {
  ya: "answer_yes",
  belum: "answer_notyet",
  ngobrol: "answer_talk",
};

export type ItemKind =
  | "teks" | "gambar" | "agama" | "pilihan" | "nama" | "wa" | "usia" | "kota" | "isian"
  | "persetujuan" | "kesaksian" | "yatidak" | "share" | "tombolwa" | "pdf" | "link" | "tombol";

export const ITEM_KINDS: { value: ItemKind; label: string }[] = [
  { value: "teks", label: "Teks (tulisan dari tim)" },
  { value: "gambar", label: "Gambar / video" },
  { value: "agama", label: "Pilihan agama" },
  { value: "pilihan", label: "Pilihan ganda (bebas)" },
  { value: "nama", label: "Form: Nama" },
  { value: "wa", label: "Form: No. WhatsApp" },
  { value: "usia", label: "Form: Usia" },
  { value: "kota", label: "Form: Kota" },
  { value: "isian", label: "Form: isian lain" },
  { value: "persetujuan", label: "Persetujuan data (centang)" },
  { value: "kesaksian", label: "Kolom kesaksian" },
  { value: "yatidak", label: "Pertanyaan YA / TIDAK (bisa bercabang)" },
  { value: "share", label: "Tombol share konten" },
  { value: "tombolwa", label: "Tombol kirim WA" },
  { value: "pdf", label: "Download PDF" },
  { value: "link", label: "Tombol link (website / grup WA)" },
  { value: "tombol", label: "Tombol custom (aksi bebas)" },
];

/** Satu item di dalam layar. Tidak semua kolom dipakai oleh setiap jenis. */
export type StepItem = {
  jenis: ItemKind;
  teks: string; // isi teks / pertanyaan / label kolom
  pilihan: string; // pilihan dipisah koma (agama, pilihan ganda, isian jenis pilihan)
  wajib: "ya" | "tidak";
  url: string; // gambar, video YouTube, PDF, link, atau nomor WA khusus
  tombol: string; // tulisan tombol (YA, WA, PDF, link)
  tombol2: string; // tulisan tombol TIDAK
  lompat: number; // YA/TIDAK: bila TIDAK, lompat ke layar nomor ini (0 = tutup)
  pesan: string; // pesan awal WA / caption share
  gaya: "biasa" | "judul" | "kotak"; // tampilan teks
  /** Tombol custom: apa yang terjadi saat diklik. */
  aksi: "lanjut" | "layar" | "pesan" | "wa" | "link" | "tutup";
  bentuk: "penuh" | "garis" | "hijau";
  /** Nama event pixel custom saat tombol diklik (opsional). */
  pixel?: string;
  /** Tombol share: link yang dibagikan (mis. link postingan iklan FB/IG). Kosong = link halaman ini. */
  bagikan?: string;
};

export const BUTTON_ACTIONS: { value: StepItem["aksi"]; label: string }[] = [
  { value: "lanjut", label: "Kirim isian & lanjut ke layar berikutnya" },
  { value: "layar", label: "Lompat ke layar nomor…" },
  { value: "pesan", label: "Tampilkan pesan (lalu tutup)" },
  { value: "wa", label: "Buka WhatsApp (nomor & pesan)" },
  { value: "link", label: "Buka link / website" },
  { value: "tutup", label: "Tutup alur" },
];

export type Screen = { judul: string; tombolLanjut: string; tampilLanjut?: "ya" | "tidak"; items: StepItem[] };
export type Paths = Record<PathKey, Screen[]>;

export const blankItem = (jenis: ItemKind, over: Partial<StepItem> = {}): StepItem => ({
  jenis, teks: "", pilihan: "", wajib: "ya", url: "", tombol: "", tombol2: "", lompat: 0, pesan: "", gaya: "biasa",
  aksi: "lanjut", bentuk: "penuh", pixel: "", ...over,
});

const KIND_SET = new Set(ITEM_KINDS.map((k) => k.value));

/** Rapikan data dari editor/Firestore supaya aman dipakai. */
export function cleanPaths(p: unknown): Paths | null {
  if (!p || typeof p !== "object") return null;
  const src = p as Partial<Record<PathKey, unknown>>;
  const out: Paths = { ya: [], belum: [], ngobrol: [] };
  let any = false;
  for (const key of ["ya", "belum", "ngobrol"] as PathKey[]) {
    const screens = Array.isArray(src[key]) ? (src[key] as Partial<Screen>[]) : [];
    out[key] = screens.slice(0, 20).map((s) => ({
      judul: typeof s?.judul === "string" ? s.judul : "",
      tombolLanjut: typeof s?.tombolLanjut === "string" ? s.tombolLanjut : "",
      tampilLanjut: s?.tampilLanjut === "tidak" ? "tidak" : "ya",
      items: (Array.isArray(s?.items) ? s.items : [])
        .filter((it) => it && KIND_SET.has((it as StepItem).jenis))
        .slice(0, 20)
        .map((it) => ({ ...blankItem((it as StepItem).jenis), ...(it as Partial<StepItem>), lompat: Number((it as StepItem).lompat) || 0 })),
    }));
    if (out[key].length) any = true;
  }
  return any ? out : null;
}

/** Alur lama (sebelum ada pengaturan per tombol) diubah menjadi jalur, supaya halaman lama tetap berjalan sama. */
export function legacyPaths(f: FlowTexts = DEFAULT_FLOW, fields: FormField[] = []): Paths {
  const extra = fields.map((x) =>
    blankItem("isian", { teks: x.label, pilihan: x.type === "select" ? x.options : "", wajib: x.required === "ya" ? "ya" : "tidak" }),
  );
  const share = blankItem("share", { teks: f.shareTitle, pesan: f.shareCaption, url: f.shareVideo || f.shareImage, tombol: f.shareText });
  return {
    ya: [
      { judul: "", tombolLanjut: "Lanjut", items: [blankItem("teks", { teks: f.congrats, gaya: "kotak" }), blankItem("agama", { teks: f.religionQuestion, pilihan: f.religions })] },
      { judul: "", tombolLanjut: "", items: [blankItem("yatidak", { teks: f.followupQuestion, tombol: f.followupYes, tombol2: f.followupNo, lompat: 4 })] },
      { judul: f.contactTitle, tombolLanjut: "Kirim", items: [blankItem("nama"), ...extra, blankItem("wa"), blankItem("teks", { teks: f.privacyNote })] },
      { judul: f.testimonyQuestion, tombolLanjut: "Kirim cerita", items: [blankItem("teks", { teks: f.testimonyNote }), blankItem("kesaksian", { wajib: "tidak" })] },
      { judul: f.thanksTitle, tombolLanjut: "Tutup", items: [blankItem("teks", { teks: f.thanksText }), share] },
    ],
    belum: [
      {
        judul: f.notyetTitle, tombolLanjut: "",
        items: [blankItem("teks", { teks: f.notyetText }), blankItem("yatidak", { teks: f.notyetQuestion, tombol: f.notyetYes, tombol2: "Tidak sekarang", lompat: 3 })],
      },
      { judul: f.contactTitle, tombolLanjut: "Kirim", items: [blankItem("nama"), ...extra, blankItem("wa"), blankItem("teks", { teks: f.privacyNote })] },
      { judul: f.thanksTitle, tombolLanjut: "Tutup", items: [blankItem("teks", { teks: f.thanksText }), blankItem("tombolwa", { tombol: f.notyetWa, pesan: f.waMessage }), share] },
    ],
    ngobrol: [
      {
        judul: "Yuk ngobrol dulu",
        tombolLanjut: "Tutup",
        items: [blankItem("teks", { teks: "Tim kami siap mendengarkan dan mendoakan kamu." }), blankItem("tombolwa", { tombol: "Chat via WhatsApp", pesan: f.waMessage })],
      },
    ],
  };
}
