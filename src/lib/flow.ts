/** Teks alur salvation yang bisa diubah dari editor (Pengaturan halaman → Teks alur salvation). */
export type FlowTexts = {
  congrats: string;
  religionQuestion: string;
  religions: string;
  followupQuestion: string;
  followupNote: string;
  followupYes: string;
  followupNo: string;
  notyetTitle: string;
  notyetText: string;
  contactTitle: string;
  privacyNote: string;
  thanksTitle: string;
  thanksText: string;
  waMessage: string;
};

export const DEFAULT_FLOW: FlowTexts = {
  congrats: "SELAMAT! ANDA TELAH MEMBUAT PILIHAN YANG AKAN MENGUBAH HIDUP ANDA SELAMANYA.",
  religionQuestion: "Apa agama Anda sekarang?",
  religions: "Kristen, Katolik, Islam, Hindu, Buddha, Lainnya",
  followupQuestion: 'Apakah kamu bersedia berbagi data agar kami bisa kirimkan ebook "Panduan Bertumbuh dalam Yesus"?',
  followupNote: "",
  followupYes: "YA",
  followupNo: "TIDAK",
  notyetTitle: "Belum siap? Tidak apa-apa",
  notyetText: "Terima kasih sudah membaca sampai sini. Kapan pun Anda ingin bertanya atau didoakan, tim kami siap menemani.",
  contactTitle: "Data untuk follow up",
  privacyNote: "Data Anda hanya dipakai tim CBN untuk follow up rohani.",
  thanksTitle: "Terima kasih!",
  thanksText: "Tuhan memberkati langkah baru Anda.",
  waMessage: "Halo, saya ingin bertanya.",
};

export const withFlowDefaults = (f?: Partial<FlowTexts>): FlowTexts => {
  const out = { ...DEFAULT_FLOW };
  for (const k of Object.keys(DEFAULT_FLOW) as (keyof FlowTexts)[]) {
    const v = f?.[k];
    if (typeof v === "string" && v.trim()) out[k] = v;
  }
  return out;
};
